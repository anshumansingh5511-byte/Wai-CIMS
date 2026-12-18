"""Main FastAPI application for Wai CIMS Cloud Server (STPI)."""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware
from fastapi.staticfiles import StaticFiles
import jwt

from app.api.v1 import auth, complaints, ingest, ops, public
from app.core.config import MEDIA_DIR, get_settings
from app.core.security import decode_token
from app.seed import seed_database
from app.services.ws_manager import ws_manager


@asynccontextmanager
async def lifespan(_app: FastAPI):
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    seed_database()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        description="Wai Municipal Office Civic Issue & CCTV Monitoring System (CIMS) API",
        version="1.0.0",
        docs_url="/api/v1/docs",
        openapi_url="/api/v1/openapi.json",
        redoc_url="/api/v1/redoc",
        lifespan=lifespan,
    )

    if settings.HTTPS_REDIRECT:
        app.add_middleware(HTTPSRedirectMiddleware)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    app.mount("/media", StaticFiles(directory=str(MEDIA_DIR)), name="media")

    api_prefix = settings.API_V1_PREFIX
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(public.router, prefix=api_prefix)
    app.include_router(complaints.router, prefix=api_prefix)
    app.include_router(ops.router, prefix=api_prefix)
    app.include_router(ingest.router, prefix=api_prefix)

    @app.get("/health")
    def health():
        return {"status": "ok", "service": "cims-server"}

    @app.websocket("/ws")
    async def websocket_endpoint(websocket: WebSocket, token: str | None = Query(default=None)):
        rooms = ["citizen"]
        if token:
            try:
                payload = decode_token(token)
                if payload.get("type") == "access":
                    role = payload.get("role")
                    sub = payload.get("sub")
                    if role in {"operator", "admin"}:
                        rooms.append("ops")
                    if sub:
                        rooms.append(f"user:{sub}")
            except jwt.InvalidTokenError:
                pass

        await ws_manager.connect(websocket, rooms)
        try:
            while True:
                # Keep connection alive; ignore client messages or reply to ping
                msg = await websocket.receive_text()
                if msg == "ping":
                    await websocket.send_text("pong")
        except WebSocketDisconnect:
            await ws_manager.disconnect(websocket)
        except Exception:
            await ws_manager.disconnect(websocket)

    return app


app = create_app()
