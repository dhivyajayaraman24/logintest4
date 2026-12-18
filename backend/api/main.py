"""Expose the ASGI application for backend preview."""

from typing import Literal

from fastapi import FastAPI, status
from pydantic import BaseModel
from pydantic_settings import BaseSettings


class PreviewSettings(BaseSettings):
    """Keep preview documentation disabled unless explicitly enabled."""

    preview_docs_enabled: bool = False


app = FastAPI(
    openapi_url=(
        "/openapi.json" if PreviewSettings().preview_docs_enabled else None
    ),
)


class HealthResponse(BaseModel):
    """Represent the public health status without configuration data."""

    status: Literal["ok"]


@app.get(
    "/api/health",
    response_model=HealthResponse,
    status_code=status.HTTP_200_OK,
    summary="Check service health",
    tags=["health"],
)
async def health() -> HealthResponse:
    """Report that the API is running."""
    return HealthResponse(status="ok")
