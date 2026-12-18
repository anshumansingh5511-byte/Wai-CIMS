"""Role-aware WebSocket connection manager for live Wai CIMS updates."""

import asyncio
from collections import defaultdict
from typing import Any
from fastapi import WebSocket


class ConnectionManager:
    """Tracks connected WebSocket clients by room (ops, citizen, user:<id>)."""

    def __init__(self) -> None:
        self._rooms: dict[str, set[WebSocket]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, rooms: list[str]) -> None:
        await websocket.accept()
        async with self._lock:
            for room in rooms:
                self._rooms[room].add(websocket)

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self._lock:
            for sockets in self._rooms.values():
                sockets.discard(websocket)

    async def broadcast(self, room: str, event_type: str, payload: dict[str, Any]) -> None:
        message = {"type": event_type, "payload": payload}
        async with self._lock:
            targets = list(self._rooms.get(room, set()))

        dead: list[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)

        if dead:
            async with self._lock:
                for ws in dead:
                    for sockets in self._rooms.values():
                        sockets.discard(ws)


ws_manager = ConnectionManager()
