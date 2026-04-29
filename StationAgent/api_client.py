import time
from typing import Any, Dict, List, Optional

import requests


class BackendClient:
    def __init__(self, base_url: str, token: str = "", timeout: int = 10) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.session = requests.Session()
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        self.session.headers.update(headers)

    def _url(self, path: str) -> str:
        return f"{self.base_url}{path}"

    def get_station_context(self, station_id: str) -> Dict[str, Any]:
        response = self.session.get(
            self._url(f"/api/hardware-bridge/stations/{station_id}/context"),
            timeout=self.timeout,
        )
        response.raise_for_status()
        return response.json()

    def send_telemetry(
        self,
        station_id: str,
        device_id: str,
        topic: str,
        payload: Dict[str, Any],
    ) -> Dict[str, Any]:
        response = self.session.post(
            self._url("/api/hardware-bridge/telemetry"),
            json={
                "station_id": station_id,
                "device_id": device_id,
                "topic": topic,
                "payload": payload,
            },
            timeout=self.timeout,
        )
        response.raise_for_status()
        return response.json()

    def verify_step(
        self,
        session_id: str,
        step_id: str,
        payload: Dict[str, Any],
    ) -> Dict[str, Any]:
        response = self.session.post(
            self._url(f"/api/hardware-bridge/sessions/{session_id}/steps/{step_id}/verify"),
            json=payload,
            timeout=self.timeout,
        )
        response.raise_for_status()
        return response.json()

    def get_pending_commands(self, station_id: str) -> List[Dict[str, Any]]:
        response = self.session.get(
            self._url(f"/api/hardware-bridge/stations/{station_id}/commands"),
            timeout=self.timeout,
        )
        response.raise_for_status()
        payload = response.json()
        return payload.get("data", [])

    def acknowledge_command(
        self,
        command_id: str,
        status: str,
        ack_payload: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        response = self.session.post(
            self._url(f"/api/hardware-bridge/commands/{command_id}/ack"),
            json={
                "status": status,
                "ack_payload": {
                    "executed_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                    **(ack_payload or {}),
                },
            },
            timeout=self.timeout,
        )
        response.raise_for_status()
        return response.json()
