"""Serve the built Vite page without claiming API paths."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

_BUILD_DIRECTORY = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def mount_built_site(
    app: FastAPI, build_directory: Path = _BUILD_DIRECTORY
) -> None:
    """Mount the built page and assets only when the site is packaged."""
    index = build_directory / "index.html"
    assets = build_directory / "assets"
    if not index.is_file() or not assets.is_dir():
        return

    @app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
    async def index_page() -> FileResponse:
        return FileResponse(index, media_type="text/html")

    app.mount("/assets", StaticFiles(directory=assets), name="site-assets")
