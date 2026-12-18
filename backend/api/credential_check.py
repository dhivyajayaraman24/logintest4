"""Handle credential checks without exposing request data or internals."""

import json
from typing import Literal

from fastapi import APIRouter, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, ValidationError

from api.runtime_config import is_blank

router = APIRouter()
_FIELDS = ("email", "password")
_MISSING_FIELD = ""


class CredentialSubmission(BaseModel):
    """Accept only strings for present credentials; ignore other fields."""

    model_config = ConfigDict(
        strict=True,
        extra="ignore",
        hide_input_in_errors=True,
    )
    email: str = _MISSING_FIELD
    password: str = _MISSING_FIELD


class CheckVerdict(BaseModel):
    """Represent the only result of a well-formed submission."""

    matched: bool


class InvalidRequest(BaseModel):
    """Describe invalid input without exposing it."""

    code: Literal["INVALID_REQUEST"] = "INVALID_REQUEST"


class BlankFields(BaseModel):
    """List only the names of missing or blank credentials."""

    code: Literal["BLANK_FIELDS"] = "BLANK_FIELDS"
    fields: list[Literal["email", "password"]]


class CheckUnavailable(BaseModel):
    """Represent an unexpected check failure without error details."""

    code: Literal["CHECK_UNAVAILABLE"] = "CHECK_UNAVAILABLE"


def _response(model: BaseModel, status_code: int) -> JSONResponse:
    return JSONResponse(
        content=model.model_dump(),
        status_code=status_code,
        headers={"Cache-Control": "no-store"},
    )


def _invalid_request() -> JSONResponse:
    return _response(InvalidRequest(), status.HTTP_400_BAD_REQUEST)


def _ignore_number(_token: str) -> None:
    """Skip number conversion; numbers cannot be credential strings."""


def _reject_non_json_constant(_token: str) -> None:
    raise ValueError("Invalid JSON constant")


async def _evaluate(request: Request) -> JSONResponse:
    media_type = request.headers.get("content-type", "").partition(";")[0]
    if media_type.strip().lower() != "application/json":
        return _invalid_request()

    body = b"".join([chunk async for chunk in request.stream()])
    try:
        payload = json.loads(
            body.decode("utf-8"),
            parse_int=_ignore_number,
            parse_float=_ignore_number,
            parse_constant=_reject_non_json_constant,
        )
    except (ValueError, RecursionError):
        return _invalid_request()

    if not isinstance(payload, dict):
        return _invalid_request()

    try:
        submission = CredentialSubmission.model_validate(payload)
    except ValidationError:
        return _invalid_request()

    blank_fields = [
        field
        for field in _FIELDS
        if is_blank(getattr(submission, field))
    ]
    if blank_fields:
        return _response(
            BlankFields(fields=blank_fields),
            status.HTTP_400_BAD_REQUEST,
        )

    matched = request.app.state._runtime_credentials.matches(
        submission.email, submission.password
    )
    return _response(CheckVerdict(matched=matched), status.HTTP_200_OK)


@router.post(
    "/api/credential-check",
    response_model=CheckVerdict,
    status_code=status.HTTP_200_OK,
    responses={
        400: {"model": InvalidRequest | BlankFields},
        500: {"model": CheckUnavailable},
    },
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "application/json": {
                    "schema": CredentialSubmission.model_json_schema(),
                },
            },
        },
    },
    summary="Check the internal test credential pair",
    tags=["credential-check"],
)
async def check_credentials(request: Request) -> JSONResponse:
    """Return only a verdict or sanitized error; do not log submissions."""
    try:
        return await _evaluate(request)
    except Exception:  # noqa: BLE001
        return _response(
            CheckUnavailable(),
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@router.post("/api/credential-check/", include_in_schema=False)
async def reject_trailing_slash() -> JSONResponse:
    """Reject the alternate path without reading or redirecting the body."""
    return _invalid_request()
