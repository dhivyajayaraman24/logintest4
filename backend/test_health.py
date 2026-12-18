"""Verify the preview service health contract in process."""

from unittest import IsolatedAsyncioTestCase

from httpx import ASGITransport, AsyncClient

from api.main import app


class HealthTests(IsolatedAsyncioTestCase):
    """Exercise the health endpoint through the ASGI interface."""

    async def test_health_returns_only_status(self) -> None:
        """Run 7fc78c80271141869913a372dd4bab4d, TASK-001, AC-001.

        Verify the ASGI route returns HTTP 200 and only the status field.
        """
        transport = ASGITransport(app=app)
        async with AsyncClient(
            transport=transport,
            base_url="http://testserver",
        ) as client:
            response = await client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})
