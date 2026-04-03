"""Async HTTP client for Pagga backend API."""

from typing import Any, Optional

import httpx

from bot.config import Config


class PaggaApiError(Exception):
    """Raised when the Pagga API returns an error."""

    def __init__(self, status_code: int, message: str):
        self.status_code = status_code
        self.message = message
        super().__init__(f"Pagga API error {status_code}: {message}")


class PaggaClient:
    """Async client for Pagga backend API, authenticated via API key."""

    def __init__(self, config: Config):
        self._client = httpx.AsyncClient(
            base_url=config.pagga_api_url,
            headers={"X-API-Key": config.pagga_api_key},
            timeout=httpx.Timeout(120.0, connect=10.0),
        )

    async def close(self):
        await self._client.aclose()

    async def _request(self, method: str, path: str, **kwargs) -> dict[str, Any]:
        resp = await self._client.request(method, path, **kwargs)
        if resp.status_code >= 400:
            try:
                body = resp.json()
                msg = body.get("error", resp.text[:200])
            except Exception:
                msg = resp.text[:200]
            raise PaggaApiError(resp.status_code, msg)
        return resp.json()

    # ── Reports ──────────────────────────────────────────────

    async def list_reports(
        self,
        report_type: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 10,
        offset: int = 0,
    ) -> dict:
        params: dict[str, Any] = {"limit": limit, "offset": offset}
        if report_type:
            params["type"] = report_type
        if status:
            params["status"] = status
        if search:
            params["search"] = search
        return await self._request("GET", "/reports", params=params)

    async def get_report(self, report_id: str) -> dict:
        return await self._request("GET", f"/reports/{report_id}")

    async def generate_report(
        self, template_slug: str, period_label: Optional[str] = None
    ) -> dict:
        body: dict[str, Any] = {"template_slug": template_slug}
        if period_label:
            body["period_label"] = period_label
        return await self._request("POST", "/reports/generate", json=body)

    async def list_templates(self) -> dict:
        return await self._request("GET", "/reports/templates")

    async def list_schedules(self) -> dict:
        return await self._request("GET", "/reports/schedules")

    # ── Agent Chat ───────────────────────────────────────────

    async def send_message(self, message: str) -> dict:
        return await self._request(
            "POST", "/x402/api/chat/message", json={"message": message}
        )

    # ── Formation ────────────────────────────────────────────

    async def start_incorporation(
        self,
        company_name: str,
        entity_type: str = "C-Corp",
        jurisdiction: str = "DE",
        members: list[dict] = None,
    ) -> dict:
        """Start incorporation workflow"""
        if members is None:
            # Default single member if none provided
            members = [
                {
                    "name": "Default Member",
                    "email": "member@example.com",
                    "role": "director",
                    "ownership_percentage": 100.0,
                }
            ]

        body = {
            "company_name": company_name,
            "entity_type": entity_type,
            "jurisdiction": jurisdiction,
            "members": members,
            "principal_address": {
                "street": "123 Main St",
                "city": "San Francisco",
                "state": "CA",
                "zip": "94102",
                "country": "US",
            },
        }
        return await self._request("POST", "/x402/api/formation/incorporate", json=body)

    async def get_workflow_status(self, workflow_id: str) -> dict:
        """Get formation workflow status"""
        return await self._request("GET", f"/x402/api/formation/workflow/{workflow_id}")
