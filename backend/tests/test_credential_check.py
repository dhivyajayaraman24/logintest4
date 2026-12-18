"""Exercise the credential-check contract with isolated inputs."""

from collections.abc import AsyncIterator
from secrets import token_hex

import pytest
from httpx import ASGITransport, AsyncClient, Response

from api.main import app

_ROUTE = "/api/credential-check"
_BLANK = "\t\u00a0\u2028\ufeff"

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    """Use the asyncio runtime used by the preview server."""
    return "asyncio"


@pytest.fixture
def expected_pair(monkeypatch: pytest.MonkeyPatch) -> dict[str, str]:
    """Set a synthetic environment for each case before startup."""
    pair = {
        "email": " Mixed.Case@example.test ",
        "password": f" Mixed-{token_hex(8)} ",
    }
    monkeypatch.setenv("TEST_LOGIN_ENVIRONMENT", "internal-test")
    monkeypatch.setenv("TEST_LOGIN_EXPECTED_EMAIL", pair["email"])
    monkeypatch.setenv("TEST_LOGIN_EXPECTED_PASSWORD", pair["password"])
    return pair


@pytest.fixture
async def client(
    expected_pair: dict[str, str],
) -> AsyncIterator[AsyncClient]:
    """Send in-process requests with startup enabled and no redirects."""
    async with app.router.lifespan_context(app), AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://testserver",
        follow_redirects=False,
    ) as test_client:
        yield test_client


def _assert_safe_reply(
    response: Response, status: int, body: dict[str, object]
) -> None:
    if response.status_code != status or response.json() != body:
        pytest.fail("Unexpected credential-check status or body")
    if response.headers.get("cache-control") != "no-store":
        pytest.fail("Credential-check response is missing no-store")
    if {"set-cookie", "location"}.intersection(response.headers):
        pytest.fail("Credential check set a cookie or redirect")


@pytest.mark.parametrize(
    ("field", "change", "matched"),
    [
        ("email", "same", True),
        ("email", "different", False),
        ("password", "different", False),
        ("email", "lowercase", False),
        ("password", "lowercase", False),
        ("email", "strip", False),
        ("password", "strip", False),
        ("email", "non-js-whitespace", False),
    ],
)
async def test_compares_original_pair(
    client: AsyncClient,
    expected_pair: dict[str, str],
    field: str,
    change: str,
    matched: bool,
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-004, AC-005.

    Verify exact matches and independent mismatches without normalization.
    """
    original = expected_pair[field]
    candidate = {
        "same": original,
        "different": f"{original}changed",
        "lowercase": original.lower(),
        "strip": original.strip(),
        "non-js-whitespace": "\u0085",
    }[change]
    payload = {**expected_pair, field: candidate}
    response = await client.post(_ROUTE, json=payload)
    _assert_safe_reply(response, 200, {"matched": matched})
    if response.json()["matched"] is not matched:
        pytest.fail("Credential-check verdict is not a JSON boolean")


@pytest.mark.parametrize(
    "fields", [["email"], ["password"], ["email", "password"]]
)
@pytest.mark.parametrize(
    "blank", [None, "", _BLANK], ids=["omitted", "empty", "trim"]
)
async def test_reports_only_blank_field_names(
    client: AsyncClient,
    expected_pair: dict[str, str],
    fields: list[str],
    blank: str | None,
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-004, AC-005.

    Verify every combination of omitted, empty and JS-trimmable fields.
    """
    payload = expected_pair.copy()
    for field in fields:
        if blank is None:
            del payload[field]
        else:
            payload[field] = blank
    response = await client.post(_ROUTE, json=payload)
    body = {"code": "BLANK_FIELDS", "fields": fields}
    _assert_safe_reply(response, 400, body)


@pytest.mark.parametrize(
    "body",
    [
        b'{"email":"synthetic",',
        b'"synthetic"',
        b"[]",
        b"null",
        b'{"email":null,"password":"synthetic"}',
        b'{"email":"synthetic","password":null}',
        b'{"email":7,"password":""}',
        b'{"email":"","password":false}',
        b'{"password":[]}',
    ],
)
async def test_rejects_invalid_payloads(
    client: AsyncClient, body: bytes
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-004, AC-005.

    Verify malformed, non-object and invalid fields yield only a safe code.
    """
    response = await client.post(
        _ROUTE, content=body, headers={"Content-Type": "application/json"}
    )
    _assert_safe_reply(response, 400, {"code": "INVALID_REQUEST"})
