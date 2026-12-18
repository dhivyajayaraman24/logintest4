"""Verify the credential-check contract through the ASGI interface."""

from collections.abc import AsyncIterator
from secrets import token_hex

import pytest
from httpx import ASGITransport, AsyncClient, Response

from api.main import app

_CHECK = "/api/credential-check"
_MARKER = "TEST_LOGIN_ENVIRONMENT"
_EMAIL = "TEST_LOGIN_EXPECTED_EMAIL"
_CREDENTIAL_BINDING = "TEST_LOGIN_EXPECTED_PASSWORD"
_EMPTY = ""
_TRIM_ONLY = "\ufeff\u00a0"

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    """Use the asyncio runtime used by the preview server."""
    return "asyncio"


@pytest.fixture
def configured_pair(monkeypatch: pytest.MonkeyPatch) -> tuple[str, str]:
    """Set an isolated test environment before the lifespan starts."""
    email = " Demo \u2603 "
    password = f" {token_hex(8)}\u2603 "
    monkeypatch.setenv(_MARKER, "internal-test")
    monkeypatch.setenv(_EMAIL, email)
    monkeypatch.setenv(_CREDENTIAL_BINDING, password)
    return email, password


@pytest.fixture
async def client(
    configured_pair: tuple[str, str],
) -> AsyncIterator[AsyncClient]:
    """Serve in-process requests while the explicit lifespan is active."""
    async with app.router.lifespan_context(app), AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://testserver",
    ) as test_client:
        yield test_client


def _assert_check_response(
    response: Response, status_code: int, body: dict[str, object]
) -> None:
    if response.status_code != status_code:
        pytest.fail(f"Expected HTTP {status_code}, got {response.status_code}")
    if response.json() != body:
        pytest.fail("Unexpected credential-check response body")
    if response.headers.get("cache-control") != "no-store":
        pytest.fail("Credential-check response is missing no-store")
    if "set-cookie" in response.headers or "location" in response.headers:
        pytest.fail("Credential-check response set a cookie or redirect")


async def test_valid_pairs_return_only_the_verdict(
    client: AsyncClient, configured_pair: tuple[str, str]
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-001, AC-001.

    Verify an exact match and independent email/password mismatches.
    """
    expected_email, expected_password = configured_pair
    cases = (
        (expected_email, expected_password, True),
        (expected_email.lower(), expected_password, False),
        (expected_email.strip(), expected_password, False),
        (expected_email, expected_password.strip(), False),
        ("\u0085", expected_password, False),
    )
    for email, password, matched in cases:
        response = await client.post(
            _CHECK,
            json={"email": email, "password": password, "extra": 42},
        )
        _assert_check_response(response, 200, {"matched": matched})


async def test_blank_fields_are_reported_in_order(
    client: AsyncClient, configured_pair: tuple[str, str]
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-001, AC-001.

    Verify missing, empty and JS-trimmable fields are named exactly.
    """
    email, password = configured_pair
    cases = (
        ({}, ["email", "password"]),
        ({"password": password}, ["email"]),
        ({"email": email, "password": _EMPTY}, ["password"]),
        ({"password": _TRIM_ONLY, "email": "\t\u2029"}, ["email", "password"]),
    )
    for payload, fields in cases:
        response = await client.post(_CHECK, json=payload)
        _assert_check_response(
            response, 400, {"code": "BLANK_FIELDS", "fields": fields}
        )


async def test_invalid_requests_have_no_input_details(
    client: AsyncClient,
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-001, AC-001.

    Verify syntax, content type and credential types precede blank checks.
    """
    cases = (
        (b'{"email": "incomplete"', "application/json"),
        (b'{"extra": NaN}', "application/json"),
        (b'{"extra": "\xff"}', "application/json"),
        (b"[]", "application/json"),
        (b"null", "application/json"),
        (b'{"email": "", "password": null}', "application/json"),
        (b'{"email": 1}', "application/json"),
        (b'{"email": "", "password": {}}', "application/json"),
        (b"{}", "text/plain"),
        (b"{}", None),
    )
    for content, media_type in cases:
        headers = {"content-type": media_type} if media_type else {}
        response = await client.post(_CHECK, content=content, headers=headers)
        _assert_check_response(response, 400, {"code": "INVALID_REQUEST"})


async def test_trailing_slash_rejects_without_redirecting(
    client: AsyncClient, configured_pair: tuple[str, str]
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-001, AC-001.

    Verify the alternate URL rejects a submission without a redirect.
    """
    email, password = configured_pair
    response = await client.post(
        f"{_CHECK}/", json={"email": email, "password": password}
    )
    _assert_check_response(response, 400, {"code": "INVALID_REQUEST"})


@pytest.mark.parametrize(
    ("setting", "value"),
    (
        (_MARKER, None),
        (_MARKER, " internal-test"),
        (_EMAIL, None),
        (_EMAIL, _EMPTY),
        (_CREDENTIAL_BINDING, None),
        (_CREDENTIAL_BINDING, _TRIM_ONLY),
    ),
)
@pytest.mark.usefixtures("configured_pair")
async def test_startup_refuses_missing_or_invalid_settings(
    monkeypatch: pytest.MonkeyPatch, setting: str, value: str | None
) -> None:
    """Run a1224dee1aa14ec5ab2e3e52d0060f8d, TASK-001.

    Verify the startup guard rejects bad settings without echoing values.
    """
    if value is None:
        monkeypatch.delenv(setting)
    else:
        monkeypatch.setenv(setting, value)

    with pytest.raises(RuntimeError) as error:
        async with app.router.lifespan_context(app):
            pytest.fail("Unsafe application startup")

    reason = "invalid" if setting == _MARKER else "blank"
    expected = f"Missing or {reason} runtime setting: {setting}"
    if str(error.value) != expected:
        pytest.fail("Unexpected runtime setting error")
