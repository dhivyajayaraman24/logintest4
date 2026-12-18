"""Load the private credential pair from the trusted runtime environment."""

from dataclasses import dataclass
from hmac import compare_digest

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

_TRIM_CHARACTERS = (
    "\u0009\u000a\u000b\u000c\u000d\u0020\u00a0\u1680"
    "\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a"
    "\u2028\u2029\u202f\u205f\u3000\ufeff"
)
_ENVIRONMENT = "TEST_LOGIN_ENVIRONMENT"
_EXPECTED_EMAIL = "TEST_LOGIN_EXPECTED_EMAIL"
_CREDENTIAL_BINDING = "TEST_LOGIN_EXPECTED_PASSWORD"


class _RuntimeSettings(BaseSettings):
    model_config = SettingsConfigDict(
        case_sensitive=True,
        hide_input_in_errors=True,
    )

    environment: SecretStr | None = Field(None, validation_alias=_ENVIRONMENT)
    email: SecretStr | None = Field(None, validation_alias=_EXPECTED_EMAIL)
    password: SecretStr | None = Field(
        None, validation_alias=_CREDENTIAL_BINDING
    )


def is_blank(value: str) -> bool:
    """Check whether ECMAScript trim would leave an empty string."""
    return not value.strip(_TRIM_CHARACTERS)


def _required_secret(name: str, value: SecretStr | None) -> SecretStr:
    if value is None or is_blank(value.get_secret_value()):
        raise RuntimeError(f"Missing or blank runtime setting: {name}")
    return value


def _matches(submitted: str, expected: SecretStr) -> bool:
    return compare_digest(
        submitted.encode("utf-8", errors="surrogatepass"),
        expected.get_secret_value().encode("utf-8", errors="surrogatepass"),
    )


@dataclass(frozen=True, repr=False)
class RuntimeCredentials:
    """Hold the expected pair for this application lifespan only."""

    _email: SecretStr
    _password: SecretStr

    @classmethod
    def load(cls) -> "RuntimeCredentials":
        """Require the exact marker and both credentials."""
        settings = _RuntimeSettings()
        marker = settings.environment
        if marker is None or marker.get_secret_value() != "internal-test":
            raise RuntimeError(
                f"Missing or invalid runtime setting: {_ENVIRONMENT}"
            )

        return cls(
            _required_secret(_EXPECTED_EMAIL, settings.email),
            _required_secret(_CREDENTIAL_BINDING, settings.password),
        )

    def matches(self, email: str, password: str) -> bool:
        """Compare both original strings without normalization."""
        email_matches = _matches(email, self._email)
        password_matches = _matches(password, self._password)
        return email_matches and password_matches
