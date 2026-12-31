import os
from urllib.parse import urlsplit

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .modules.executive.router import router as executive_router
from .modules.marketing.router import router as marketing_router
from .modules.operation_one.router import router as operation_one_router
from .shared.agent_router import router as agent_router
from .shared.router import router as shared_router


LOCAL_DEVELOPMENT_ORIGINS = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
)


def _cors_allowed_origins() -> list[str]:
    configured = os.getenv("CORS_ALLOWED_ORIGINS")
    if configured is None:
        return list(LOCAL_DEVELOPMENT_ORIGINS)

    origins: list[str] = []
    for candidate in configured.split(","):
        origin = candidate.strip()
        if not origin:
            continue
        try:
            parsed = urlsplit(origin)
            parsed.port
            is_local_http = parsed.scheme == "http" and parsed.hostname in {
                "localhost",
                "127.0.0.1",
                "::1",
            }
            if (
                "*" in origin
                or not parsed.hostname
                or (parsed.scheme != "https" and not is_local_http)
                or parsed.username
                or parsed.password
                or parsed.path not in ("", "/")
                or parsed.query
                or parsed.fragment
            ):
                raise ValueError("Invalid CORS origin.")
        except ValueError as error:
            raise RuntimeError("CORS_ALLOWED_ORIGINS must contain exact HTTPS origins (HTTP is allowed only for localhost).") from error
        normalized_origin = f"{parsed.scheme}://{parsed.netloc}"
        if normalized_origin not in origins:
            origins.append(normalized_origin)
    return origins


app = FastAPI(title="Green Diamond API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_allowed_origins(),
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Authorization", "Content-Type", "apikey"],
)

app.include_router(shared_router)
app.include_router(agent_router)
app.include_router(marketing_router)
app.include_router(executive_router)
app.include_router(operation_one_router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
