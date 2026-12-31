from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .modules.executive.router import router as executive_router
from .modules.marketing.router import router as marketing_router
from .modules.operation_one.router import router as operation_one_router
from .shared.agent_router import router as agent_router
from .shared.router import router as shared_router

app = FastAPI(title="Green Diamond API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type", "apikey"],
)

app.include_router(shared_router)
app.include_router(agent_router)
app.include_router(marketing_router)
app.include_router(executive_router)
app.include_router(operation_one_router)


@app.get("/api/health")
def health():
    return {"status": "ok", "mode": "local_synthetic_demo"}
