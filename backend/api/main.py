"""Expose the ASGI application for preview and internal deployment."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, status
from pydantic import BaseModel
from pydantic_settings import BaseSettings

from api.credential_check import router as credential_check_router
from api.runtime_config import RuntimeCredentials
from api.site import mount_built_site


class PreviewSettings(BaseSettings):
    """Keep preview documentation disabled unless explicitly enabled."""

    preview_docs_enabled: bool = False


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
    """Require trusted credential configuration before serving requests."""
    application.state._runtime_credentials = RuntimeCredentials.load()
    try:
        yield
    finally:
        del application.state._runtime_credentials


app = FastAPI(
    lifespan=lifespan,
    openapi_url=(
        "/openapi.json" if PreviewSettings().preview_docs_enabled else None
    ),
)
app.include_router(credential_check_router)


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


mount_built_site(app)
