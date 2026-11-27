"""
Weave - Multimodal AI Fashion Ideation Assistant
Main FastAPI Application Entrypoint
"""

import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import init_db, get_db
from backend.app.api.v1.api import api_router
from backend.app.api.v1.generations import generator, orchestrator

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("weave.backend")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle startup and shutdown hooks."""
    logger.info("Initializing Weave Fashion AI Backend...")
    # Initialize relational database tables
    try:
        init_db()
        logger.info("Database schema initialized and validated.")

        # Seed initial studio designer account if not already present
        from backend.app.core.database import SessionLocal
        from backend.app.repositories.user_repository import UserRepository
        db = SessionLocal()
        try:
            user_repo = UserRepository(db)
            if not user_repo.get_by_email("maya@weave.studio"):
                user_repo.create(
                    email="maya@weave.studio",
                    password="atelierstudio26",
                    display_name="Maya Lin",
                    role="designer"
                )
                logger.info("Seeded default studio designer account: maya@weave.studio")
        finally:
            db.close()
    except Exception as e:
        logger.error(f"Database initialization error: {e}")

    # Ensure media directories exist
    os.makedirs(settings.MEDIA_DIR / "generations", exist_ok=True)
    os.makedirs(settings.MEDIA_DIR / "uploads", exist_ok=True)
    os.makedirs(settings.MEDIA_DIR / "exports", exist_ok=True)
    logger.info(f"Media directories verified at {settings.MEDIA_DIR}")

    yield

    logger.info("Weave Fashion AI Backend shutting down.")


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend services for Weave: Multimodal AI Fashion Ideation Assistant. "
                "Featuring fine-tuned Fashion LoRA diffusion, sketch ControlNet, "
                "automated category consistency scoring, and moodboard curation.",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Static Media Storage for Concept Images and Exports
app.mount(
    "/media",
    StaticFiles(directory=str(settings.MEDIA_DIR)),
    name="media"
)

# Include API v1 Router
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/")
def root():
    """Root health and welcome endpoint."""
    return {
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "docs": f"{settings.API_V1_STR}/docs",
        "device": settings.DEVICE,
    }


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    """System health check and database ping."""
    db_status = "connected"
    try:
        from sqlalchemy import text
        db.execute(text("SELECT 1"))
    except Exception as e:
        db_status = f"unhealthy: {e}"

    return {
        "status": "healthy" if db_status == "connected" else "degraded",
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "database": db_status,
        "device": generator.remote_status.get("device") if generator.remote_connected else generator.device,
        "mock_mode": generator.mock_mode,
        "inference_mode": generator.active_mode,
        "remote_connected": generator.remote_connected,
        "remote_inference_url": generator.remote_inference_url or None,
        "remote_lora_loaded": bool(generator.remote_status.get("lora_loaded", False)) if generator.remote_connected else False,
        "diffusers_available": generator.diffusers_available,
        "llm_provider": orchestrator.active_provider,
        "checkpoints_present": {
            "fashion_lora": (settings.CHECKPOINTS_DIR / "final_fashion_lora" / "adapter_model.safetensors").exists(),
            "category_classifier": (settings.CHECKPOINTS_DIR / "classifier" / "fashion_classifier_best.pt").exists(),
            "baseline_acgan": (settings.CHECKPOINTS_DIR / "baseline_acgan" / "acgan_baseline_final.pt").exists(),
        },
        "media_storage": str(settings.MEDIA_DIR),
    }


class RemoteInferencePayload(BaseModel):
    url: str


@app.post(f"{settings.API_V1_STR}/system/remote-inference")
def connect_remote_inference(payload: RemoteInferencePayload):
    """Connects local FastAPI backend to the user's Colab GPU model worker and uploads LoRA if needed."""
    try:
        info = generator.connect_remote(payload.url)
        return {
            "connected": True,
            "inference_mode": generator.active_mode,
            "remote_inference_url": generator.remote_inference_url,
            "remote_status": info,
        }
    except Exception as exc:
        logger.warning(f"Remote inference connection failed for '{payload.url}': {exc}")
        raise HTTPException(
            status_code=400,
            detail=f"Could not connect to Colab GPU server at '{payload.url}': {exc}",
        )


@app.delete(f"{settings.API_V1_STR}/system/remote-inference")
def disconnect_remote_inference():
    """Disconnects remote Colab GPU inference worker."""
    generator.disconnect_remote()
    return {
        "connected": False,
        "inference_mode": generator.active_mode,
    }


from fastapi import Request
from fastapi.responses import JSONResponse


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled server exception on {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal Server Error: {str(exc)}"},
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "backend.app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        reload_dirs=["backend/app"],
        reload_excludes=["*.db*", "*.sqlite*", "*.wal", "*.shm", "media/*", "storage/*", "backend/media/*"],
    )
