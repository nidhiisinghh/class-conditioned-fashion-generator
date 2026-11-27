"""
Weave Application Configuration
Centralized configuration management using pydantic-settings.
"""

import os
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent.parent  # root /Users/nidhisingh/Desktop/ojt


class Settings(BaseSettings):
    PROJECT_NAME: str = "Weave Fashion AI"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    BASE_DIR: Path = BASE_DIR

    # Security & Auth
    SECRET_KEY: str = "weave-super-secret-production-jwt-key-2026-fashion-ideation"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    ALLOW_DEMO_USER: bool = False
    COOKIE_SECURE: bool = False

    # Database
    # Defaults to PostgreSQL, falls back to SQLite for local dev if Postgres is offline
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/weave_db"
    SQLITE_DB_PATH: Path = BASE_DIR / "weave_dev.db"

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]

    # Storage Paths & Uploads
    MEDIA_DIR: Path = BASE_DIR / "backend" / "media"
    CHECKPOINTS_DIR: Path = BASE_DIR / "ml" / "checkpoints"
    MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024  # 10 MB

    # Device & ML Inference
    DEVICE: str = "cuda" if os.environ.get("CUDA_VISIBLE_DEVICES") else "auto"
    USE_MOCK_DIFFUSION: bool = False
    REMOTE_INFERENCE_URL: str = ""
    EVAL_CALIBRATION: bool = False
    SD_BASE_MODEL_ID: str = "runwayml/stable-diffusion-v1-5"
    SD_INPAINT_MODEL_ID: str = "runwayml/stable-diffusion-inpainting"
    CONTROLNET_SCRIBBLE_MODEL_ID: str = "lllyasviel/control_v11p_sd15_scribble"
    IP_ADAPTER_REPO: str = "h94/IP-Adapter"

    # External LLM API (Optional; built-in heuristic orchestrator used when unset)
    LLM_PROVIDER: str = "auto"  # auto | openai | gemini | anthropic | openrouter | heuristic
    LLM_MODEL: str = ""
    OPENAI_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    OPENROUTER_API_KEY: str = ""
    OPENAI_BASE_URL: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    def ensure_media_dirs(self) -> None:
        """Creates required media subdirectories if absent."""
        for sub in ("generations", "uploads", "exports"):
            os.makedirs(self.MEDIA_DIR / sub, exist_ok=True)

    def resolve_media_path(self, media_url_or_path: str) -> Path:
        """
        Safely resolves a stored media URL (e.g. '/media/uploads/x.png')
        to an absolute disk path inside MEDIA_DIR.
        """
        cleaned = media_url_or_path.strip().lstrip("/")
        if cleaned.startswith("media/"):
            cleaned = cleaned[len("media/"):]
        base = self.MEDIA_DIR.resolve()
        candidate = (base / cleaned).resolve()
        if candidate != base and base not in candidate.parents:
            raise ValueError(f"Unsafe media path outside MEDIA_DIR: {media_url_or_path}")
        return candidate


settings = Settings()
settings.ensure_media_dirs()
