"""Exercise the ASGI startup guard with synthetic runtime bindings."""

from secrets import token_hex

import pytest
from httpx import ASGITransport, AsyncClient

from api.main import app

_MARKER = "TEST_LOGIN_ENVIRONMENT"
_EMAIL = "TEST_LOGIN_EXPECTED_EMAIL"
_CREDENTIAL_BINDING = "TEST_LOGIN_EXPECTED_PASSWORD"

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    """Use the asyncio runtime used by the preview server."""
    return "asyncio"


@pytest.fixture(autouse=True)
def configure_runtime(monkeypatch: pytest.MonkeyPatch) -> None:
    """Replace all inherited runtime bindings for each test."""
    monkeypatch.setenv(_MARKER, "internal-test")
    monkeypatch.setenv(_EMAIL, "synthetic@example.test")
    monkeypatch.setenv(_CREDENTIAL_BINDING, token_hex(8))


async def test_starts_with_internal_test_configuration() -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-004, AC-005.

    Verify valid configuration starts the app and serves health.
    """
    async with app.router.lifespan_context(app), AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        response = await client.get("/api/health")

    if response.status_code != 200 or response.json() != {"status": "ok"}:
        pytest.fail("Valid runtime did not return the expected health status")


@pytest.mark.parametrize(
    ("setting", "value", "reason"),
    [
        (_MARKER, None, "invalid"),
        (_MARKER, "production", "invalid"),
        (_MARKER, " internal-test ", "invalid"),
        (_EMAIL, None, "blank"),
        (_EMAIL, "", "blank"),
        (_EMAIL, "\u00a0\ufeff", "blank"),
        (_CREDENTIAL_BINDING, None, "blank"),
        (_CREDENTIAL_BINDING, "", "blank"),
        (_CREDENTIAL_BINDING, "\t\u2028\u3000", "blank"),
    ],
)
async def test_refuses_invalid_startup_configuration(
    monkeypatch: pytest.MonkeyPatch,
    setting: str,
    value: str | None,
    reason: str,
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-004, AC-005.

    Verify missing or blank credentials and bad identities fail safely.
    """
    if value is None:
        monkeypatch.delenv(setting)
    else:
        monkeypatch.setenv(setting, value)

    with pytest.raises(RuntimeError) as error:
        async with app.router.lifespan_context(app):
            pytest.fail("Application started without valid runtime bindings")

    if str(error.value) != f"Missing or {reason} runtime setting: {setting}":
        pytest.fail("Unexpected startup error message")
