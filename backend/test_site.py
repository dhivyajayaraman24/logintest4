"""Verify built-site routing independently of the frontend toolchain."""

import sys
from collections.abc import Iterator
from importlib import import_module
from pathlib import Path
from secrets import token_hex
from shutil import copytree, ignore_patterns

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient, Response

from api.site import mount_built_site

_PAGE = '<script type="module" src="/assets/app.js"></script>'
_SCRIPT = "export {};"


def _write_built_site(directory: Path) -> None:
    assets = directory / "assets"
    assets.mkdir(parents=True)
    (assets / "app.js").write_text(_SCRIPT, encoding="utf-8")
    (directory / "index.html").write_text(_PAGE, encoding="utf-8")


def _expect_status(response: Response, expected: int) -> None:
    if response.status_code != expected:
        pytest.fail(
            f"{response.request.url.path}: expected HTTP {expected}, "
            f"got {response.status_code}"
        )


def _expect_built_site(root: Response, asset: Response) -> None:
    _expect_status(root, 200)
    _expect_status(asset, 200)
    if not root.headers.get("content-type", "").startswith("text/html"):
        pytest.fail("The root was not served as HTML")
    if root.text != _PAGE or asset.text != _SCRIPT:
        pytest.fail("The root or asset did not serve the built file")


def _api_module_names() -> list[str]:
    return [
        name for name in sys.modules
        if name == "api" or name.startswith("api.")
    ]


@pytest.fixture
def archived_app(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> Iterator[FastAPI]:
    """Import the entry point from the documented archive layout."""
    backend = tmp_path / "backend"
    copytree(
        Path(__file__).resolve().parent / "api",
        backend / "api",
        ignore=ignore_patterns("__pycache__"),
    )
    _write_built_site(tmp_path / "frontend" / "dist")

    with monkeypatch.context() as archive:
        archive.syspath_prepend(str(backend))
        for name in _api_module_names():
            archive.delitem(sys.modules, name)
        try:
            yield import_module("api.main").app
        finally:
            for name in _api_module_names():
                del sys.modules[name]


@pytest.fixture
def anyio_backend() -> str:
    """Use the asyncio runtime used by the preview server."""
    return "asyncio"


@pytest.mark.anyio
@pytest.mark.parametrize("packaged", [True, False])
async def test_site_routes(tmp_path: Path, packaged: bool) -> None:
    """FEAT-001, TASK-003, AC-004: Verify built paths and API isolation.

    Without a build, the root and assets are absent but API paths work.
    """
    if packaged:
        _write_built_site(tmp_path)

    application = FastAPI()
    mount_built_site(application, tmp_path)

    @application.get("/api/health")
    @application.post("/api/credential-check")
    async def api_response() -> dict[str, str]:
        return {"route": "api"}

    async with AsyncClient(
        transport=ASGITransport(app=application), base_url="http://testserver"
    ) as client:
        root = await client.get("/")
        asset = await client.get("/assets/app.js")
        if packaged:
            _expect_built_site(root, asset)
        else:
            _expect_status(root, 404)
            _expect_status(asset, 404)

        health = await client.get("/api/health")
        check = await client.post("/api/credential-check")
        for response in (health, check):
            _expect_status(response, 200)
            if response.json() != {"route": "api"}:
                pytest.fail("The site intercepted an API route")

        missing_api = await client.get("/api/not-a-route")
        _expect_status(missing_api, 404)
        if missing_api.json() != {"detail": "Not Found"}:
            pytest.fail("The site intercepted the missing API route")


@pytest.mark.anyio
async def test_archived_entry_point(
    archived_app: FastAPI, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-003, AC-004.

    Verify the packaged entry point serves built files and the real API.
    """
    email = f"{token_hex(8)}@example.test"
    password = token_hex(16)
    monkeypatch.setenv("TEST_LOGIN_ENVIRONMENT", "internal-test")
    monkeypatch.setenv("TEST_LOGIN_EXPECTED_EMAIL", email)
    monkeypatch.setenv("TEST_LOGIN_EXPECTED_PASSWORD", password)

    async with archived_app.router.lifespan_context(archived_app), AsyncClient(
        transport=ASGITransport(app=archived_app),
        base_url="http://testserver",
    ) as client:
        _expect_built_site(
            await client.get("/"), await client.get("/assets/app.js")
        )
        health = await client.get("/api/health")
        _expect_status(health, 200)
        if health.json() != {"status": "ok"}:
            pytest.fail("Unexpected packaged health response")

        check = await client.post(
            "/api/credential-check",
            json={"email": email, "password": password},
        )
        _expect_status(check, 200)
        if check.json() != {"matched": True}:
            pytest.fail("Unexpected packaged credential-check response")
