"""
Weave Generation Service
Wires up Stable Diffusion 1.5 with:
- Trained Fashion LoRA (ml/checkpoints/final_fashion_lora)
- ControlNet (sketch conditioning via Scribble)
- IP-Adapter (reference image visual prompt conditioning)
- Inpainting (StableDiffusionInpaintPipeline)
- Variations (StableDiffusionImg2ImgPipeline)

Includes a deterministic procedural fashion synthesis fallback for offline or
CPU/memory-constrained environments where Diffusers weights are unavailable.
"""

import base64
import importlib.util
import io
import json
import logging
import os
import random
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx
import numpy as np
from fastapi import HTTPException
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

from backend.app.core.config import settings

logger = logging.getLogger(__name__)

# Extended fashion color palette map: primary RGB + shadow/trim RGB
FASHION_COLOR_PALETTES: Dict[str, Tuple[Tuple[int, int, int], Tuple[int, int, int]]] = {
    "terracotta": ((204, 78, 55), (150, 48, 30)),
    "burnt terracotta": ((196, 70, 42), (140, 42, 22)),
    "emerald": ((16, 124, 65), (8, 70, 35)),
    "emerald green": ((16, 124, 65), (8, 70, 35)),
    "cobalt": ((0, 71, 171), (0, 35, 100)),
    "lavender": ((176, 156, 214), (124, 104, 170)),
    "burgundy": ((118, 16, 36), (70, 8, 20)),
    "deep burgundy": ((104, 14, 32), (62, 8, 18)),
    "grand cru": ((118, 16, 36), (70, 8, 20)),
    "midnight": ((16, 24, 52), (8, 12, 32)),
    "warm ivory": ((248, 243, 232), (218, 210, 195)),
    "olive": ((107, 134, 48), (68, 88, 26)),
    "olive green": ((98, 126, 44), (62, 82, 24)),
    "charcoal": ((58, 58, 60), (28, 28, 30)),
    "charcoal black": ((42, 42, 45), (18, 18, 20)),
    "obsidian": ((28, 26, 28), (12, 12, 14)),
    "obsidian black": ((24, 22, 24), (10, 10, 12)),
    "cream": ((242, 235, 222), (210, 200, 185)),
    "ecru": ((235, 225, 206), (204, 192, 170)),
    "ivory": ((248, 243, 232), (218, 210, 195)),
    "bone white": ((238, 234, 224), (206, 200, 188)),
    "navy": ((22, 34, 66), (12, 18, 40)),
    "midnight navy": ((16, 24, 52), (8, 12, 32)),
    "blush": ((236, 186, 182), (200, 142, 138)),
    "dusty rose": ((198, 138, 142), (156, 98, 104)),
    "rose": ((212, 132, 144), (168, 92, 106)),
    "camel": ((193, 148, 104), (148, 106, 68)),
    "beige": ((218, 202, 178), (182, 164, 140)),
    "espresso": ((52, 38, 30), (30, 22, 16)),
    "dark espresso": ((42, 28, 22), (24, 16, 12)),
    "cocoa": ((84, 56, 42), (54, 34, 24)),
    "chocolate": ((62, 38, 28), (36, 20, 14)),
    "mocha": ((78, 54, 42), (48, 32, 24)),
    "brown": ((92, 58, 38), (56, 34, 20)),
    "ochre": ((204, 124, 38), (156, 88, 22)),
    "pastel": ((222, 208, 226), (188, 172, 194)),
    "black": ((30, 30, 32), (14, 14, 16)),
    "white": ((246, 246, 244), (214, 214, 210)),
    "sage": ((156, 178, 150), (112, 134, 108)),
    "sage green": ((132, 162, 126), (92, 120, 88)),
    "mint green": ((152, 212, 176), (108, 168, 134)),
    "forest green": ((24, 72, 46), (12, 44, 28)),
    "forest": ((24, 72, 46), (12, 44, 28)),
    "green": ((32, 118, 62), (16, 74, 38)),
    "blue": ((52, 104, 176), (30, 68, 126)),
    "royal blue": ((28, 72, 174), (16, 44, 120)),
    "navy blue": ((22, 34, 66), (12, 18, 40)),
    "sky blue": ((135, 184, 224), (92, 142, 186)),
    "teal": ((18, 122, 124), (10, 76, 78)),
    "indigo": ((46, 42, 116), (26, 22, 74)),
    "red": ((176, 28, 38), (118, 14, 22)),
    "crimson": ((142, 24, 42), (92, 12, 24)),
    "maroon": ((104, 20, 32), (64, 10, 18)),
    "wine": ((112, 22, 42), (68, 12, 24)),
    "purple": ((108, 52, 138), (68, 28, 92)),
    "violet": ((124, 72, 156), (82, 42, 108)),
    "plum": ((92, 36, 78), (58, 18, 48)),
    "pink": ((224, 138, 162), (178, 94, 120)),
    "hot pink": ((216, 56, 128), (164, 32, 92)),
    "orange": ((218, 106, 36), (166, 72, 18)),
    "coral": ((228, 114, 96), (182, 74, 60)),
    "yellow": ((224, 186, 54), (176, 140, 28)),
    "gold": ((212, 175, 55), (160, 126, 32)),
    "silver": ((196, 200, 206), (144, 148, 156)),
    "grey": ((124, 126, 130), (84, 86, 90)),
    "gray": ((124, 126, 130), (84, 86, 90)),
    "slate": ((112, 128, 144), (70, 80, 92)),
    "tan": ((210, 180, 140), (160, 130, 95)),
    "khaki": ((195, 176, 145), (145, 130, 105)),
    "mauve": ((224, 176, 255), (160, 120, 190)),
    "lilac": ((200, 162, 200), (150, 115, 150)),
    "turquoise": ((64, 224, 208), (30, 160, 150)),
    "cyan": ((0, 200, 200), (0, 140, 140)),
    "aqua": ((0, 255, 255), (0, 180, 180)),
    "salmon": ((250, 128, 114), (190, 85, 75)),
    "peach": ((255, 218, 185), (205, 165, 135)),
    "rust": ((183, 65, 14), (130, 42, 8)),
    "amber": ((255, 191, 0), (190, 140, 0)),
    "lemon": ((255, 247, 0), (195, 188, 0)),
    "mustard": ((225, 173, 1), (165, 125, 0)),
    "taupe": ((179, 139, 109), (130, 98, 75)),
    "mint": ((152, 255, 152), (105, 195, 105)),
    "baby blue": ((137, 207, 240), (95, 155, 185)),
    "powder blue": ((176, 224, 230), (125, 170, 175)),
    "dark blue": ((0, 0, 139), (0, 0, 80)),
    "light blue": ((173, 216, 230), (120, 165, 180)),
}


def _palette_for(key: Optional[str]) -> Tuple[Tuple[int, int, int], Tuple[int, int, int]]:
    """Safe fashion palette lookup with substring matching and ivory fallback."""
    raw = (key or "").lower().strip()
    if not raw:
        return FASHION_COLOR_PALETTES["ivory"]
    if raw in FASHION_COLOR_PALETTES:
        return FASHION_COLOR_PALETTES[raw]
    for candidate in sorted(FASHION_COLOR_PALETTES.keys(), key=len, reverse=True):
        if candidate in raw:
            return FASHION_COLOR_PALETTES[candidate]
    logger.warning(f"No palette for {key!r}; falling back to ivory")
    return FASHION_COLOR_PALETTES["ivory"]

EDITORIAL_COLORWAYS: Dict[str, List[str]] = {
    "breezy seasonal": ["ivory", "sage", "blush", "sky blue", "beige", "lavender", "cream", "olive"],
    "dramatic contrast": ["obsidian black", "burgundy", "emerald", "midnight navy", "charcoal", "ivory", "cobalt", "camel"],
    "default": ["ivory", "sage", "midnight navy", "terracotta", "charcoal", "camel", "burgundy", "blush"],
}

REGION_BBOX_MAP: Dict[str, Tuple[int, int, int, int]] = {
    "collar": (205, 108, 307, 178),
    "sleeves": (165, 130, 347, 250),
    "waist": (210, 185, 302, 240),
    "hem": (170, 355, 342, 435),
    "pockets": (205, 235, 307, 320),
    "bodice": (210, 145, 302, 260),
    "full": (160, 100, 352, 440),
}


class GenerationService:
    def __init__(self):
        self.device = self._detect_device()
        self.lora_dir = settings.CHECKPOINTS_DIR / "final_fashion_lora"
        self._pipe = None
        self._inpaint_pipe = None
        self._img2img_pipe = None
        self._controlnet_pipe = None
        self._ip_adapter_loaded = False
        self.diffusers_available = importlib.util.find_spec("diffusers") is not None
        self.remote_inference_url = (settings.REMOTE_INFERENCE_URL or "").strip().rstrip("/")
        self.remote_status: Dict[str, Any] = {}

        if not self.remote_inference_url and not settings.USE_MOCK_DIFFUSION and "PYTEST_CURRENT_TEST" not in os.environ:
            self._restore_remote_state()

        self.mock_mode = (
            settings.USE_MOCK_DIFFUSION
            or (not self.diffusers_available and not bool(self.remote_inference_url))
        )

        logger.info(
            f"GenerationService initialized. Device: {self.device}, "
            f"Diffusers Available: {self.diffusers_available}, "
            f"Remote URL: {self.remote_inference_url or 'none'}, Mock Mode: {self.mock_mode}"
        )
        logger.info(f"LoRA Checkpoint Path: {self.lora_dir} (Exists: {self.lora_dir.exists()})")

    @property
    def _remote_state_file(self) -> Path:
        return settings.MEDIA_DIR / ".remote_inference_state.json"

    def _save_remote_state(self, url: str) -> None:
        try:
            if url:
                self._remote_state_file.write_text(json.dumps({"remote_inference_url": url}))
            elif self._remote_state_file.exists():
                self._remote_state_file.unlink()
        except Exception as exc:
            logger.debug(f"Could not persist remote state file ({exc}).")

    def _restore_remote_state(self) -> None:
        try:
            if not self._remote_state_file.exists():
                return
            data = json.loads(self._remote_state_file.read_text())
            saved_url = str(data.get("remote_inference_url") or "").strip().rstrip("/")
            if not saved_url:
                return
            with httpx.Client(timeout=12.0) as client:
                resp = client.get(f"{saved_url}/health")
                resp.raise_for_status()
                self.remote_status = resp.json()
            self.remote_inference_url = saved_url
            settings.REMOTE_INFERENCE_URL = saved_url
            logger.info(f"Restored active remote Colab GPU connection: {saved_url}")
        except Exception as exc:
            logger.info(f"Saved remote GPU URL inactive at startup ({exc}); clearing stale state.")
            self._save_remote_state("")

    @property
    def remote_connected(self) -> bool:
        return bool(self.remote_inference_url)

    @property
    def active_mode(self) -> str:
        if self.remote_connected:
            return "colab_remote"
        if not self.mock_mode and self.diffusers_available:
            return "local_diffusers"
        return "fallback_procedural"

    @staticmethod
    def _pil_to_b64(img: Image.Image) -> str:
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return base64.b64encode(buf.getvalue()).decode("utf-8")

    @staticmethod
    def _b64_to_pil(encoded: str) -> Image.Image:
        raw = base64.b64decode(encoded)
        img = Image.open(io.BytesIO(raw))
        img.load()
        return img.convert("RGB")

    def connect_remote(self, url: str) -> Dict[str, Any]:
        """Verifies a Colab/GPU tunnel URL and pushes the trained Fashion LoRA adapter if needed."""
        import time
        from urllib.parse import urlparse

        raw_url = url.strip().rstrip("/")
        if not raw_url.startswith(("http://", "https://")):
            raise ValueError("Remote URL must start with https:// or http://")
        parsed = urlparse(raw_url)
        if not parsed.netloc:
            raise ValueError("Invalid remote URL: missing hostname.")
        clean_url = f"{parsed.scheme}://{parsed.netloc}"

        info: Dict[str, Any] = {}
        last_exc: Optional[Exception] = None
        with httpx.Client(timeout=30.0, follow_redirects=True) as client:
            for attempt in range(4):
                try:
                    health_resp = client.get(f"{clean_url}/health")
                    if health_resp.status_code in (502, 503, 504, 530) and attempt < 3:
                        time.sleep(1.5 * (attempt + 1))
                        continue
                    health_resp.raise_for_status()
                    info = health_resp.json()
                    last_exc = None
                    break
                except (httpx.HTTPError, ValueError) as exc:
                    last_exc = exc
                    if attempt < 3:
                        time.sleep(1.5 * (attempt + 1))
                        continue
            if last_exc is not None:
                raise last_exc

            # Automatically push local trained Fashion LoRA weights if the remote worker doesn't have them loaded yet
            if not info.get("lora_loaded") and (self.lora_dir / "adapter_model.safetensors").exists():
                logger.info("Pushing local final_fashion_lora weights to remote GPU worker...")
                try:
                    files = {
                        "adapter_weights": (
                            "adapter_model.safetensors",
                            (self.lora_dir / "adapter_model.safetensors").read_bytes(),
                            "application/octet-stream",
                        ),
                        "adapter_config": (
                            "adapter_config.json",
                            (self.lora_dir / "adapter_config.json").read_bytes(),
                            "application/json",
                        ),
                    }
                    with httpx.Client(timeout=120.0) as upload_client:
                        up_resp = upload_client.post(f"{clean_url}/upload-lora", files=files)
                        if up_resp.status_code == 200:
                            info = up_resp.json()
                            logger.info("Successfully uploaded LoRA to Colab GPU worker.")
                        else:
                            logger.warning(
                                f"Colab worker /upload-lora returned status {up_resp.status_code} "
                                f"(worker may already have LoRA loaded or uses custom weights). Proceeding."
                            )
                except Exception as upload_exc:
                    logger.warning(
                        f"Could not upload local LoRA to Colab worker ({upload_exc}). "
                        f"Proceeding with remote worker's existing models."
                    )

        self.remote_inference_url = clean_url
        self.remote_status = info
        self.mock_mode = False
        settings.REMOTE_INFERENCE_URL = clean_url
        self._save_remote_state(clean_url)
        return info

    def disconnect_remote(self) -> None:
        self.remote_inference_url = ""
        self.remote_status = {}
        settings.REMOTE_INFERENCE_URL = ""
        self._save_remote_state("")
        self.mock_mode = settings.USE_MOCK_DIFFUSION or not self.diffusers_available

    def _remote_post(self, path: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        if not self.remote_inference_url:
            raise HTTPException(status_code=503, detail="No remote GPU worker URL configured.")
        last_exc: Optional[Exception] = None
        for attempt in range(2):
            try:
                with httpx.Client(timeout=240.0) as client:
                    resp = client.post(f"{self.remote_inference_url}{path}", json=payload)
                    if resp.status_code in (500, 502, 503, 504) and attempt == 0:
                        logger.warning(f"Transient HTTP {resp.status_code} from Colab worker on {path}; retrying once...")
                        continue
                    if resp.status_code >= 400:
                        err_detail = resp.text[:300]
                        try:
                            err_json = resp.json()
                            if isinstance(err_json, dict) and "detail" in err_json:
                                err_detail = str(err_json["detail"])
                        except Exception:
                            pass
                        raise HTTPException(
                            status_code=502,
                            detail=f"Colab GPU worker error ({resp.status_code}): {err_detail}",
                        )
                    resp.raise_for_status()
                    return resp.json()
            except HTTPException:
                raise
            except httpx.TimeoutException as exc:
                last_exc = exc
                if attempt == 0:
                    continue
            except httpx.HTTPError as exc:
                last_exc = exc
                if attempt == 0:
                    logger.warning(f"Transient Colab GPU transport error on {path} ({exc}); retrying once...")
                    continue
        logger.error(f"Remote Colab GPU call to {path} failed: {last_exc}")
        raise HTTPException(
            status_code=502,
            detail=f"Remote Colab GPU server unreachable or timed out ({last_exc}). Re-check your tunnel URL.",
        )

    def _detect_device(self) -> str:
        """Determines best compute backend: CUDA > MPS > CPU."""
        if settings.DEVICE != "auto":
            return settings.DEVICE
        try:
            import torch
            if torch.cuda.is_available():
                return "cuda"
            if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
                return "mps"
        except Exception:
            pass
        return "cpu"

    def _torch_dtype(self):
        import torch
        return torch.float16 if self.device in ("cuda", "mps") else torch.float32

    def _make_generator(self, seed: int):
        import torch
        try:
            return torch.Generator(device=self.device).manual_seed(seed)
        except Exception:
            return torch.Generator(device="cpu").manual_seed(seed)

    def _inject_lora(self, pipe) -> None:
        if self.lora_dir.exists():
            try:
                logger.info(f"Injecting trained Fashion LoRA from {self.lora_dir}...")
                pipe.load_lora_weights(str(self.lora_dir))
                logger.info("Fashion LoRA weights injected successfully.")
            except Exception as exc:
                logger.warning(f"Could not inject Fashion LoRA into pipeline ({exc}); continuing with base UNet.")
            te_dir = self.lora_dir / "text_encoder_lora"
            if (te_dir / "adapter_model.safetensors").exists() and not hasattr(pipe.text_encoder, "peft_config"):
                try:
                    from peft import PeftModel
                    pipe.text_encoder = PeftModel.from_pretrained(pipe.text_encoder, str(te_dir))
                    logger.info(f"Text Encoder LoRA weights injected from {te_dir}.")
                except Exception as exc:
                    logger.warning(f"Could not inject Text Encoder LoRA ({exc}); continuing.")
        else:
            logger.warning(f"LoRA directory {self.lora_dir} not found. Running with base SD 1.5.")

    def _load_base_pipe(self):
        """Lazy loader for Stable Diffusion 1.5 + Fashion LoRA."""
        if self._pipe is not None:
            return self._pipe
        if not self.diffusers_available:
            self.mock_mode = True
            return None

        try:
            from diffusers import DPMSolverMultistepScheduler, StableDiffusionPipeline

            logger.info("Loading Stable Diffusion 1.5 base pipeline...")
            pipe = StableDiffusionPipeline.from_pretrained(
                settings.SD_BASE_MODEL_ID,
                torch_dtype=self._torch_dtype(),
                safety_checker=None,
                requires_safety_checker=False,
            )
            pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
            self._inject_lora(pipe)
            pipe = pipe.to(self.device)
            if self.device == "cuda":
                pipe.enable_attention_slicing()
            self._pipe = pipe
            return self._pipe
        except Exception as exc:
            logger.warning(f"Could not initialize Diffusers pipeline ({exc}). Falling back to procedural synthesis.")
            self.mock_mode = True
            return None

    def _load_controlnet_pipe(self):
        """Lazy loader for ControlNet (Scribble sketch conditioning) + Fashion LoRA."""
        if self._controlnet_pipe is not None:
            return self._controlnet_pipe
        if not self.diffusers_available:
            return None

        try:
            from diffusers import (
                ControlNetModel,
                DPMSolverMultistepScheduler,
                StableDiffusionControlNetPipeline,
            )

            logger.info("Loading ControlNet Scribble pipeline...")
            controlnet = ControlNetModel.from_pretrained(
                settings.CONTROLNET_SCRIBBLE_MODEL_ID,
                torch_dtype=self._torch_dtype(),
            )
            pipe = StableDiffusionControlNetPipeline.from_pretrained(
                settings.SD_BASE_MODEL_ID,
                controlnet=controlnet,
                torch_dtype=self._torch_dtype(),
                safety_checker=None,
                requires_safety_checker=False,
            )
            pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
            self._inject_lora(pipe)
            pipe = pipe.to(self.device)
            if self.device == "cuda":
                pipe.enable_attention_slicing()
            self._controlnet_pipe = pipe
            return self._controlnet_pipe
        except Exception as exc:
            logger.warning(f"Could not initialize ControlNet pipeline ({exc}).")
            return None

    def _load_img2img_pipe(self):
        """Lazy loader for Image-to-Image variations pipeline + Fashion LoRA."""
        if self._img2img_pipe is not None:
            return self._img2img_pipe
        if not self.diffusers_available:
            return None

        try:
            from diffusers import DPMSolverMultistepScheduler, StableDiffusionImg2ImgPipeline

            logger.info("Loading Stable Diffusion Img2Img pipeline...")
            pipe = StableDiffusionImg2ImgPipeline.from_pretrained(
                settings.SD_BASE_MODEL_ID,
                torch_dtype=self._torch_dtype(),
                safety_checker=None,
                requires_safety_checker=False,
            )
            pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
            self._inject_lora(pipe)
            pipe = pipe.to(self.device)
            if self.device == "cuda":
                pipe.enable_attention_slicing()
            self._img2img_pipe = pipe
            return self._img2img_pipe
        except Exception as exc:
            logger.warning(f"Could not initialize Img2Img pipeline ({exc}).")
            return None

    def _load_inpaint_pipe(self):
        """Lazy loader for Inpainting pipeline."""
        if self._inpaint_pipe is not None:
            return self._inpaint_pipe
        if not self.diffusers_available:
            return None

        try:
            from diffusers import StableDiffusionInpaintPipeline

            logger.info("Loading Stable Diffusion Inpaint pipeline...")
            pipe = StableDiffusionInpaintPipeline.from_pretrained(
                settings.SD_INPAINT_MODEL_ID,
                torch_dtype=self._torch_dtype(),
                safety_checker=None,
                requires_safety_checker=False,
            )
            self._inject_lora(pipe)
            pipe = pipe.to(self.device)
            if self.device == "cuda":
                pipe.enable_attention_slicing()
            self._inpaint_pipe = pipe
            return self._inpaint_pipe
        except Exception as exc:
            logger.warning(f"Could not initialize Inpaint pipeline ({exc}).")
            return None

    def _ensure_ip_adapter(self, pipe, active: bool) -> bool:
        """Loads or toggles IP-Adapter weights on a pipeline when a reference image is supplied."""
        if not active:
            if self._ip_adapter_loaded and hasattr(pipe, "set_ip_adapter_scale"):
                try:
                    pipe.set_ip_adapter_scale(0.0)
                except Exception:
                    pass
            return False

        try:
            if not self._ip_adapter_loaded and hasattr(pipe, "load_ip_adapter"):
                pipe.load_ip_adapter(
                    settings.IP_ADAPTER_REPO,
                    subfolder="models",
                    weight_name="ip-adapter_sd15.bin",
                )
                self._ip_adapter_loaded = True
            if hasattr(pipe, "set_ip_adapter_scale"):
                pipe.set_ip_adapter_scale(0.55)
            return True
        except Exception as exc:
            logger.warning(f"IP-Adapter conditioning unavailable ({exc}); continuing without IP-Adapter.")
            return False

    @staticmethod
    def _normalize_rgba_white(img: Image.Image) -> Image.Image:
        """Composites transparent RGBA/LA images onto a clean white studio paper background."""
        if img.mode in ("RGBA", "LA") or ("transparency" in img.info):
            rgba = img.convert("RGBA")
            bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
            return Image.alpha_composite(bg, rgba).convert("RGB")
        return img.convert("RGB")

    @classmethod
    def _is_blank_sketch(cls, sketch_image: Optional[Image.Image]) -> bool:
        """Returns True if the uploaded sketch bitmap has no meaningful drawn strokes."""
        if sketch_image is None:
            return True
        try:
            rgb = cls._normalize_rgba_white(sketch_image).resize((256, 256))
            gray = np.asarray(rgb.convert("L"), dtype=np.uint8)
            if float(np.median(gray)) > 160:
                ink_ratio = float((gray < 190).mean())
                return ink_ratio < 0.0012
            edge_std = float(np.std(gray))
            return edge_std < 3.0
        except Exception:
            return False

    @staticmethod
    def select_colorways(brief: Dict[str, Any], count: int) -> List[str]:
        """Selects distinct mood-matched editorial colorways when no specific color is requested."""
        mood = str(brief.get("mood") or "").lower().strip()
        palette = EDITORIAL_COLORWAYS.get(mood, EDITORIAL_COLORWAYS["default"])
        return [palette[i % len(palette)] for i in range(max(1, count))]

    def resolve_batch_colorways(self, structured_brief: Dict[str, Any], batch_size: int) -> Dict[str, Any]:
        """Populates per-look colorways when color was omitted so each look shows a distinct shade."""
        updated = dict(structured_brief or {})
        if not updated.get("color"):
            colorways = self.select_colorways(updated, batch_size)
            updated["concept_colors"] = colorways
            updated["color_mode"] = "multi" if batch_size > 1 else "auto"
        else:
            updated.pop("concept_colors", None)
            updated.pop("color_mode", None)
        return updated

    def _prepare_scribble_map(self, sketch_image: Image.Image) -> Image.Image:
        """Converts light/dark line sketches into crisp white-on-black ControlNet scribble contours."""
        rgb = self._normalize_rgba_white(sketch_image)
        gray = rgb.convert("L").resize((512, 512), Image.Resampling.BILINEAR)
        arr = np.asarray(gray, dtype=np.uint8)
        # Distinguish black-on-white paper sketches (median > 160) vs dark backgrounds
        if float(np.median(arr)) > 160:
            lines = ((arr < 185).astype(np.uint8)) * 255
            scribble = Image.fromarray(lines, mode="L").filter(ImageFilter.MaxFilter(3))
        else:
            edges = gray.filter(ImageFilter.FIND_EDGES)
            scribble = ImageEnhance.Contrast(edges).enhance(2.5)
        return scribble.convert("RGB")

    @staticmethod
    def _expand_sd_color(color: str) -> str:
        """Expands studio colorway names into unambiguous SD 1.5 color descriptors."""
        raw = (color or "").strip()
        if not raw:
            return ""
        low = raw.lower()
        mapping = {
            "forest": "dark forest green",
            "forest green": "dark forest green",
            "grand cru": "deep burgundy wine",
            "midnight": "midnight navy blue",
            "midnight navy": "midnight navy blue",
            "warm ivory": "warm ivory cream",
            "obsidian": "obsidian black",
            "camel": "warm camel tan",
        }
        return mapping.get(low, raw)

    def _build_prompt(
        self,
        brief: Dict[str, Any],
        base_image: Optional[Image.Image] = None,
    ) -> Tuple[str, str]:
        """Constructs concise, garment-focused prompts within SD 1.5 CLIP length."""
        category = str(brief.get("category") or "garment")
        cat_lower = category.lower().strip()
        style = str(brief.get("style") or "").strip()
        color_raw = str(brief.get("color") or "").strip()
        color = self._expand_sd_color(color_raw)
        fabric = str(brief.get("fabric") or "").strip()
        raw_desc = str(brief.get("user_description") or "").strip()

        clean_desc = re.sub(
            r"\b(?:no|without|not|avoid|excluding?)\s+(?:faces?|heads?|models?|people|humans?|[a-z]+)\b",
            "",
            raw_desc,
            flags=re.IGNORECASE,
        ).strip(" ,.")
        # Strip trailing clarification parentheticals like "(Top)" and conversational lead-ins
        clean_desc = re.sub(r"\s*\([a-zA-Z\s]+\)\s*$", "", clean_desc).strip(" ,.")
        clean_desc = re.sub(
            r"^(?:give\s+me|show\s+me|create|generate|design|make\s+me|looking\s+for|i\s+want|i\s+need)\s+",
            "",
            clean_desc,
            flags=re.IGNORECASE,
        ).strip(" ,.")
        # Strip non-visual occasion/location/audience tails ("for a summer evening rooftop", "for formals for men")
        clean_desc = re.sub(
            r",?\s*\bfor\s+(?:an?\s+|the\s+)?(?:[a-z]+\s+){0,3}?(?:evening|gallery|rooftop|summer|winter|spring|fall|celebration|party|wedding|dinner|gala|date|brunch|office|work|vacation|outing|occasion|event|night\s+out|birthday|reception|formals?|beach|men|women|man|woman|ladies|gentlemen)\b[^,.]*",
            "",
            clean_desc,
            flags=re.IGNORECASE,
        ).strip(" ,.")
        clean_desc = re.sub(r"\b(?:something)\s+", "", clean_desc, flags=re.IGNORECASE).strip(" ,.")
        # Replace standalone studio alias words inside user phrasing with explicit SD color descriptors
        for alias, expanded in (
            ("grand cru", "deep burgundy"),
            ("forest", "dark forest green"),
            ("midnight", "midnight navy blue"),
        ):
            if alias == "forest" and re.search(r"\bforest\s+green\b", clean_desc, flags=re.IGNORECASE):
                continue
            if alias == "midnight" and re.search(r"\bmidnight\s+navy\b", clean_desc, flags=re.IGNORECASE):
                continue
            clean_desc = re.sub(r"\b" + re.escape(alias) + r"\b", expanded, clean_desc, flags=re.IGNORECASE)

        exclusions = [str(e).strip().lower() for e in (brief.get("negative_constraints") or []) if str(e).strip()]
        if any(e in {"sleeve", "sleeves"} for e in exclusions) or "sleeveless" in clean_desc.lower():
            if "sleeveless" not in clean_desc.lower():
                clean_desc = f"{clean_desc}, sleeveless".strip(" ,.")
            for sleeve_neg in ("sleeves", "long sleeves", "short sleeves", "cap sleeves", "cuffs"):
                if sleeve_neg not in exclusions:
                    exclusions.append(sleeve_neg)
        if any(e in {"bow", "bow tie", "bowtie"} for e in exclusions):
            for bow_neg in ("bow", "bow tie", "bowtie", "neck bow", "ribbon"):
                if bow_neg not in exclusions:
                    exclusions.append(bow_neg)

        if color:
            color_lower = color.lower().strip()
            # Clean conflicting color tokens from user phrasing so prompt stays monochromatic
            conflicting_colors = [
                "obsidian", "black", "white", "ivory", "burgundy", "crimson", "red",
                "emerald", "forest", "green", "midnight", "navy", "blue", "camel",
                "beige", "tan", "brown", "cocoa", "terracotta", "pink", "yellow", "purple", "grey", "gray"
            ]
            for c_term in conflicting_colors:
                if c_term not in color_lower and c_term in clean_desc.lower():
                    clean_desc = re.sub(r"\b" + re.escape(c_term) + r"\b", "", clean_desc, flags=re.IGNORECASE)
            clean_desc = re.sub(r"\s+", " ", clean_desc).strip(" ,.")

        attr_tokens = [t for t in (style, color, fabric, cat_lower) if t]
        attr_phrase = " ".join(attr_tokens)
        if clean_desc:
            # Keep compact visual phrasing and ensure explicit color/fabric/category sit cleanly upfront
            missing = [t for t in (color, fabric, cat_lower) if t and t.lower() not in clean_desc.lower()]
            core_subject = f"{attr_phrase}, {clean_desc}" if (attr_phrase and cat_lower == "top" and "top" not in clean_desc.lower()) else (
                f"{clean_desc}, {' '.join(missing)}" if missing else clean_desc
            )
        else:
            core_subject = attr_phrase

        is_patterned = any(
            p in core_subject.lower()
            for p in (
                "floral", "print", "pattern", "striped", "plaid", "checkered",
                "polka", "embroidered", "graphic", "tie-dye", "botanical", "hawaiian"
            )
        )
        is_suit_or_set = any(
            s in cat_lower or s in core_subject.lower()
            for s in ("suit", "tuxedo", "two-piece", "set", "co-ord", "blazer and pant", "trouser suit")
        )
        if is_patterned:
            color_cue = f"{color} palette, " if color else ""
        elif is_suit_or_set and color:
            color_cue = f"monochromatic {color} colorway across all garments, matching {color} jacket and trousers, solid {color} tailoring, "
            neg_list = ["mismatched colors", "two-tone colors", "mismatched jacket and trousers"]
            if not any(b in color.lower() for b in ("black", "charcoal", "obsidian")):
                neg_list.append("black trousers")
            for neg_mismatch in neg_list:
                if neg_mismatch not in exclusions:
                    exclusions.append(neg_mismatch)
        else:
            color_cue = f"solid {color} colorway, " if color else ""
        sleeveless_cue = "sleeveless with open armholes, " if "sleeveless" in core_subject.lower() else ""

        # If reference image already has a human model, preserve the model editorial context
        has_model = self._has_model_subject(base_image) if base_image is not None else False
        view_angle_raw = str(brief.get("view_angle") or "").lower().strip()
        view_angle_cue = ""
        if "front" in view_angle_raw:
            view_angle_cue = "symmetrical front view, "
            if "back view" not in exclusions:
                exclusions.extend(["back view", "rear view", "back pockets", "from behind", "open back"])
        elif "back" in view_angle_raw or "rear" in view_angle_raw:
            view_angle_cue = "back view from behind, "
            if "front view" not in exclusions:
                exclusions.extend(["front view", "front fly", "front zipper", "front buttons"])
        elif "side" in view_angle_raw or "profile" in view_angle_raw:
            view_angle_cue = "side profile view, "

        extra_neg_prefix = (", ".join(exclusions) + ", ") if exclusions else ""

        if has_model:
            positive_prompt = (
                f"{view_angle_cue}high fashion editorial studio photograph of model wearing {core_subject}, "
                f"{color_cue}{sleeveless_cue}"
                f"haute couture tailoring, sharp focus, refined detailing, photorealistic"
            )
            negative_prompt = (
                f"{extra_neg_prefix}bad anatomy, distorted limbs, blurry, low resolution, multiple garments, cartoon, watermark"
            )
            return positive_prompt, negative_prompt

        person_scene_neg = (
            "human, person, model, woman, man, human face, head, skin, outdoor, trees, street"
        )

        if cat_lower in {"top", "shirt", "sweater", "hoodie"}:
            positive_prompt = (
                f"{view_angle_cue}unworn garment only flat lay studio product photograph of {core_subject}, "
                f"single waist-length upper-body {cat_lower} blouse ONLY, no skirt, no lower dress, "
                f"{color_cue}{sleeveless_cue}"
                f"full {cat_lower} centered on plain off-white studio backdrop, soft studio lighting, photorealistic"
            )
            negative_prompt = (
                f"{extra_neg_prefix}dress, gown, evening gown, long dress, maxi dress, skirt, jumpsuit, trousers, pants, "
                f"{person_scene_neg}, cropped collar, cut off sleeves, collage, blurry, text, watermark"
            )
            return positive_prompt, negative_prompt

        if cat_lower in {"pants", "shorts", "skirt"}:
            positive_prompt = (
                f"{view_angle_cue}unworn garment only flat lay studio product photograph of {core_subject}, "
                f"{color_cue}{sleeveless_cue}"
                f"full {cat_lower} centered on plain off-white studio backdrop, soft studio lighting, photorealistic"
            )
            negative_prompt = (
                f"{extra_neg_prefix}{person_scene_neg}, clothes rack, hanger, "
                "close up, cropped, cut off hem, folded cloth, napkin, multiple garments, collage, blurry, text, watermark"
            )
            return positive_prompt, negative_prompt

        positive_prompt = (
            f"{view_angle_cue}unworn garment only ghost mannequin studio product photograph of {core_subject}, "
            f"{color_cue}{sleeveless_cue}"
            f"full {cat_lower} on headless mannequin, plain off-white studio backdrop, soft daylight, photorealistic"
        )
        negative_prompt = (
            f"{extra_neg_prefix}{person_scene_neg}, visible mannequin head, clothes rack, multiple garments, "
            "close up, cropped, cut off hem, cut off sleeves, collage, blurry, text, watermark"
        )
        return positive_prompt, negative_prompt

    def generate(
        self,
        structured_brief: Dict[str, Any],
        batch_size: int = 4,
        sketch_image: Optional[Image.Image] = None,
        reference_image: Optional[Image.Image] = None,
        seed: Optional[int] = None,
    ) -> List[Tuple[Image.Image, int]]:
        """
        Executes multimodal generation:
        - Text conditioning via structured brief (expanding into distinct colorways when color is omitted)
        - Sketch conditioning (ControlNet Scribble) if non-blank sketch_image provided
        - Reference conditioning (IP-Adapter) if reference_image provided
        """
        effective_sketch = None if self._is_blank_sketch(sketch_image) else sketch_image
        resolved_brief = self.resolve_batch_colorways(structured_brief, batch_size)
        concept_colors: List[Optional[str]] = list(resolved_brief.get("concept_colors") or [])

        per_look_prompts: List[Tuple[str, str]] = []
        for i in range(batch_size):
            look_brief = dict(resolved_brief)
            if i < len(concept_colors) and concept_colors[i]:
                look_brief["color"] = concept_colors[i]
            per_look_prompts.append(self._build_prompt(look_brief))

        positive_prompt, negative_prompt = per_look_prompts[0]
        logger.info(f"Generating {batch_size} concepts for brief: {resolved_brief}")

        if seed is not None:
            base_seed = seed
        else:
            base_seed = random.randint(1000, 999999)

        # 0. Remote Colab GPU Worker (SD 1.5 + Trained Fashion LoRA)
        if self.remote_connected and not settings.USE_MOCK_DIFFUSION:
            sketch_b64 = (
                self._pil_to_b64(self._prepare_scribble_map(effective_sketch))
                if effective_sketch is not None
                else None
            )
            ref_b64 = (
                self._pil_to_b64(self._normalize_rgba_white(reference_image).resize((512, 512)))
                if reference_image is not None
                else None
            )
            all_pos = [p for p, _ in per_look_prompts]
            has_multi_color = len(set(all_pos)) > 1
            supports_multi = bool(self.remote_status.get("supports_multi_prompt"))

            if has_multi_color and not supports_multi:
                # Gracefully send one look per colorway to existing single-prompt Colab workers
                results_remote: List[Tuple[Image.Image, int]] = []
                for idx, (pos_i, neg_i) in enumerate(per_look_prompts):
                    single_payload: Dict[str, Any] = {
                        "positive_prompt": pos_i,
                        "negative_prompt": neg_i,
                        "batch_size": 1,
                        "seed": base_seed + idx,
                        "steps": 18,
                        "guidance_scale": 7.5,
                    }
                    if sketch_b64:
                        single_payload["sketch_b64"] = sketch_b64
                    if ref_b64:
                        single_payload["reference_b64"] = ref_b64
                    data = self._remote_post("/infer/generate", single_payload)
                    item = data["images"][0]
                    results_remote.append((self._b64_to_pil(item["image_b64"]), int(item["seed"])))
                return results_remote

            payload: Dict[str, Any] = {
                "positive_prompt": positive_prompt,
                "positive_prompts": all_pos,
                "negative_prompt": negative_prompt,
                "batch_size": batch_size,
                "seed": base_seed,
                "steps": 18,
                "guidance_scale": 7.5,
            }
            if sketch_b64:
                payload["sketch_b64"] = sketch_b64
            if ref_b64:
                payload["reference_b64"] = ref_b64
            data = self._remote_post("/infer/generate", payload)
            return [
                (self._b64_to_pil(item["image_b64"]), int(item["seed"]))
                for item in data["images"]
            ]

        # 1. Real Diffusers Path
        if not self.mock_mode:
            pipe = self._load_controlnet_pipe() if effective_sketch is not None else self._load_base_pipe()
            if pipe is None and effective_sketch is not None:
                pipe = self._load_base_pipe()

            if pipe is not None:
                try:
                    use_ip_adapter = self._ensure_ip_adapter(pipe, reference_image is not None)
                    control_img = self._prepare_scribble_map(effective_sketch) if effective_sketch is not None else None
                    ref_rgb = (
                        self._normalize_rgba_white(reference_image).resize((512, 512))
                        if reference_image is not None
                        else None
                    )

                    results: List[Tuple[Image.Image, int]] = []
                    for i in range(batch_size):
                        current_seed = base_seed + i
                        pos_i, neg_i = per_look_prompts[i]
                        kwargs: Dict[str, Any] = {
                            "prompt": pos_i,
                            "negative_prompt": neg_i,
                            "num_inference_steps": 18,
                            "guidance_scale": 7.5,
                            "generator": self._make_generator(current_seed),
                        }
                        if control_img is not None and self._controlnet_pipe is pipe:
                            kwargs["image"] = control_img
                            kwargs["controlnet_conditioning_scale"] = 0.85
                        else:
                            kwargs["height"] = 512
                            kwargs["width"] = 512

                        if use_ip_adapter and ref_rgb is not None:
                            kwargs["ip_adapter_image"] = ref_rgb

                        out = pipe(**kwargs)
                        results.append((out.images[0], current_seed))
                    return results
                except Exception as exc:
                    logger.error(f"Inference error during diffusion: {exc}. Falling back to procedural rendering.")

        # 2. Procedural Generator Fallback
        return self._generate_procedural_batch(
            resolved_brief, batch_size, base_seed, effective_sketch, reference_image
        )

    @staticmethod
    def _has_model_subject(base_image: Image.Image) -> bool:
        """Detects if an image depicts a human model (legs, arms, neck, shoulders, face) vs a flat garment on a hanger."""
        try:
            rgb = np.asarray(base_image.convert("RGB").resize((512, 512)), dtype=np.float32)
            r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
            skin_mask = (
                (r > 80) & (g > 45) & (b > 30) &
                (r > g) & (g > b) &
                ((r - g) >= 12) & ((r - b) >= 18) &
                ((g - b) <= 60)
            )
            upper_skin = float(skin_mask[20:140, 140:372].mean())
            lower_skin = float(skin_mask[300:500, 100:412].mean())
            outer_skin = float(skin_mask[140:380, :160].mean()) + float(skin_mask[140:380, 352:].mean())
            total_skin = float(skin_mask.mean())

            return (
                upper_skin > 0.04 or
                lower_skin > 0.03 or
                outer_skin > 0.03 or
                total_skin > 0.02
            )
        except Exception:
            return True

    def _build_inpaint_prompts(
        self,
        prompt_instruction: str,
        structured_brief: Dict[str, Any],
        base_image: Optional[Image.Image] = None,
    ) -> Tuple[str, str]:
        """Translates designer edit instructions into diffusion-friendly positive & negative prompts."""
        raw = (prompt_instruction or "").strip()
        lower = raw.lower()
        category = (structured_brief.get("category") or "garment").lower()
        color = (structured_brief.get("color") or "").lower().strip()
        fabric = (structured_brief.get("fabric") or "").lower().strip()
        has_model = self._has_model_subject(base_image) if base_image is not None else False

        # Extract explicit colors or fabrics from the prompt instruction if present
        for col_name in sorted(FASHION_COLOR_PALETTES.keys(), key=len, reverse=True):
            if re.search(r"\b" + re.escape(col_name) + r"\b", lower):
                color = col_name
                break

        for fab_name in (
            "silk organza", "cotton poplin", "heavy wool", "faux leather", "linen blend",
            "silk", "wool", "linen", "cashmere", "leather", "cotton", "denim", "satin",
            "chiffon", "velvet", "taffeta", "lace", "tweed", "organza", "jersey", "knit"
        ):
            if re.search(r"\b" + re.escape(fab_name) + r"\b", lower):
                fabric = fab_name
                break

        exclusions = [str(e).strip().lower() for e in (structured_brief.get("negative_constraints") or []) if str(e).strip()]
        for neg_m in re.finditer(r"\b(?:no|without|remove(?:\s+the)?)\s+([a-z]+(?:\s+[a-z]+)?)", lower):
            neg_item = neg_m.group(1).strip()
            if neg_item not in exclusions:
                exclusions.append(neg_item)
        if any(e in {"bow", "bow tie", "bowtie"} for e in exclusions):
            for b in ("bow", "bow tie", "bowtie", "ribbon"):
                if b not in exclusions:
                    exclusions.append(b)
        extra_neg = (", " + ", ".join(exclusions)) if exclusions else ""

        wants_sleeveless = any(
            kw in lower
            for kw in (
                "sleeveless",
                "sleevesless",
                "no sleeve",
                "no sleeves",
                "without sleeve",
                "without sleeves",
                "remove sleeve",
                "remove sleeves",
                "strapless",
                "spaghetti strap",
                "tank",
            )
        )
        wants_short_sleeves = (
            not wants_sleeveless
            and any(kw in lower for kw in ("sleeve", "sleeves", "cuff", "cuffs", "arm", "arms"))
            and any(kw in lower for kw in ("short", "shorter", "crop", "cropped", "cap", "half", "elbow", "above elbow"))
        )

        garment_desc = " ".join(t for t in (color, fabric, category) if t)

        if wants_sleeveless:
            exclusions = [e for e in exclusions if e not in {"sleeveless", "bare arms", "open armholes", "bare forearms"}]
            extra_neg = (", " + ", ".join(exclusions)) if exclusions else ""
            if has_model:
                positive = (
                    "bare arms, bare shoulders, smooth natural human skin on arms and shoulders, "
                    f"sleeveless {garment_desc} with clean open armholes, plain clean studio wall background, sharp focus, photorealistic"
                )
            else:
                positive = (
                    f"sleeveless {garment_desc} with clean open armholes, smooth white mannequin arms, "
                    "plain clean studio backdrop behind open armholes, haute couture tailoring, sharp focus, photorealistic"
                )
            negative = (
                "sleeves, long sleeves, short sleeves, suit sleeves, jacket sleeves, cap sleeves, cuffs, covered arms, "
                f"fabric on arms, cloth on shoulders, cloth on arms, blurry, artifacts{extra_neg}"
            )
            return positive, negative

        if wants_short_sleeves:
            if has_model:
                positive = (
                    "bare naked arms, smooth bare human skin on forearms and elbows, "
                    "plain clean studio wall background around bare arms, photorealistic"
                )
            else:
                positive = (
                    "plain clean studio backdrop below short sleeves, short cap sleeves ending at upper arms, "
                    "sharp tailoring, photorealistic"
                )
            negative = (
                "long sleeves, suit sleeves, jacket sleeves, full length sleeves, cuffs, shirt cuffs, "
                f"covered forearms, fabric on forearms, cloth on lower arms, blurry, artifacts, double arms{extra_neg}"
            )
            return positive, negative

        wants_long = (
            not wants_sleeveless
            and not wants_short_sleeves
            and any(
                k in lower
                for k in (
                    "add sleeve", "long sleeve", "longer sleeve",
                    "full sleeve", "full-length", "tailored sleeve",
                    "with sleeve", "with sleeves", "add tailored sleeves"
                )
            )
        )
        if wants_long:
            if has_model:
                positive = (
                    f"model wearing {garment_desc} with full-length tailored long sleeves covering arms down to buttoned wrists, "
                    "matching fabric and color, studio fashion photo, photorealistic"
                )
            else:
                positive = (
                    f"flat lay studio photo of {garment_desc} with full-length tailored long sleeves extending down to cuffs, "
                    "matching fabric and color, clean studio backdrop, photorealistic"
                )
            negative = f"short sleeves, sleeveless, bare arms, cut off sleeves, blurry{extra_neg}"
            return positive, negative

        is_hem_context = not any(w in lower for w in ("sleeve", "sleeves", "arm", "collar", "lapel", "neckline"))
        wants_full_length = is_hem_context and any(
            k in lower for k in ("full length", "floor length", "maxi", "floor-length", "ground length", "to the floor", "extend the hem", "longer skirt", "longer dress")
        )
        wants_short_length = is_hem_context and not wants_full_length and any(
            k in lower for k in ("short", "shorter", "shorten", "mini", "knee length", "above the knee", "crop the skirt", "cropped dress")
        )
        if wants_full_length:
            positive = (
                f"graceful full-length floor-sweeping maxi skirt on {garment_desc}, smooth matching {color} {fabric} drape and pleats "
                "extending seamlessly down to clean studio floor, no bare legs, photorealistic"
            )
            negative = (
                "short skirt, mini dress, knee length, bare legs, cut off hem, mismatched color, seam line, blurry, "
                f"artifacts{extra_neg}"
            )
            return positive, negative

        if wants_short_length:
            positive = (
                f"chic above-knee short hemline on {garment_desc}, clean tailored skirt edge above the knee, "
                "plain clean studio backdrop and mannequin stand visible below hemline, matching fabric, photorealistic"
            )
            negative = (
                "floor length, maxi dress, long trailing skirt, floor-sweeping fabric, cut off dress, harsh cutout, "
                f"seam line, blurry, artifacts{extra_neg}"
            )
            return positive, negative

        cleaned_detail = re.sub(
            r"^(?:please\s+)?(?:refine|edit|change|update|make)\s+(?:the\s+)?",
            "",
            raw,
            flags=re.IGNORECASE,
        ).strip(" .")
        cleaned_detail = re.sub(r"\s*/\s*", " and ", cleaned_detail)

        positive = (
            f"{cleaned_detail} on {garment_desc}, seamless matching fabric texture and tailoring, "
            "clean studio fashion photograph, sharp focus, photorealistic"
        )
        negative = (
            "different garment, changed silhouette, changed pose, different model, changed background, "
            f"white patch, blank area, harsh cutout, seam line, blurry, low quality, deformed, artifacts{extra_neg}"
        )
        return positive, negative

    def inpaint(
        self,
        base_image: Image.Image,
        mask_image: Image.Image,
        prompt_instruction: str,
        structured_brief: Dict[str, Any],
        seed: Optional[int] = None,
        strength: float = 1.0,
    ) -> Tuple[Image.Image, int]:
        """Executes inpainting on the masked region."""
        current_seed = seed if seed is not None else random.randint(1000, 999999)
        positive_prompt, negative_prompt = self._build_inpaint_prompts(
            prompt_instruction, structured_brief, base_image=base_image
        )

        inpainted_raw: Optional[Image.Image] = None
        res_seed: int = current_seed

        if self.remote_connected and not settings.USE_MOCK_DIFFUSION:
            data = self._remote_post(
                "/infer/inpaint",
                {
                    "positive_prompt": positive_prompt,
                    "negative_prompt": negative_prompt,
                    "base_image_b64": self._pil_to_b64(base_image.convert("RGB").resize((512, 512))),
                    "mask_image_b64": self._pil_to_b64(mask_image.convert("L").resize((512, 512))),
                    "seed": current_seed,
                    "steps": 30,
                    "strength": max(0.1, min(1.0, float(strength))),
                },
            )
            inpainted_raw = self._b64_to_pil(data["image_b64"])
            res_seed = int(data["seed"])
            return inpainted_raw.convert("RGB").resize((512, 512)), res_seed

        if inpainted_raw is None and not self.mock_mode:
            pipe = self._load_inpaint_pipe()
            if pipe is not None:
                try:
                    base_512 = base_image.convert("RGB").resize((512, 512))
                    mask_512 = mask_image.convert("L").resize((512, 512))
                    out = pipe(
                        prompt=positive_prompt,
                        negative_prompt=negative_prompt,
                        image=base_512,
                        mask_image=mask_512,
                        generator=self._make_generator(current_seed),
                        num_inference_steps=30,
                        strength=max(0.1, min(1.0, float(strength))),
                    )
                    inpainted_raw = out.images[0]
                    res_seed = current_seed
                except Exception as exc:
                    logger.error(f"Inpainting pipeline error ({exc}); using procedural inpaint.")

        if inpainted_raw is None:
            return self._inpaint_procedural(base_image, mask_image, prompt_instruction, structured_brief, current_seed)

        # Enforce feathered boundary composite so unmasked pixels remain identical
        base_512 = base_image.convert("RGB").resize((512, 512))
        mask_512 = mask_image.convert("L").resize((512, 512))
        mask_binary = mask_512.point(lambda p: 255 if p > 25 else 0)
        soft_mask = mask_binary.filter(ImageFilter.GaussianBlur(radius=6))
        final_img = Image.composite(inpainted_raw.convert("RGB").resize((512, 512)), base_512, soft_mask)
        return final_img, res_seed

    @staticmethod
    def _estimate_studio_background_mask(base_image: Image.Image) -> np.ndarray:
        """
        Estimates the connected studio backdrop/floor mask at 512x512 using edge-aware
        flood fill seeded from image borders (handles shaded walls & studio floor horizons).
        """
        from collections import deque

        small = base_image.convert("RGB").resize((256, 256), Image.Resampling.BILINEAR)
        arr = np.asarray(small, dtype=np.float32)
        h, w = arr.shape[:2]

        # Collect representative border samples (top wall, sides, bottom outer floor corners)
        strip_samples = [
            np.median(arr[0:6, :, :].reshape(-1, 3), axis=0),
            np.median(arr[:, 0:6, :].reshape(-1, 3), axis=0),
            np.median(arr[:, -6:, :].reshape(-1, 3), axis=0),
            np.median(arr[-6:, 0:max(8, w // 5), :].reshape(-1, 3), axis=0),
            np.median(arr[-6:, -max(8, w // 5):, :].reshape(-1, 3), axis=0),
        ]
        # Minimum L2 color distance of each pixel to any border strip median
        border_dists = np.stack(
            [np.linalg.norm(arr - ref[None, None, :], axis=-1) for ref in strip_samples],
            axis=0,
        )
        min_border_dist = border_dists.min(axis=0)
        in_bg_range = min_border_dist < 82.0

        bg_small = np.zeros((h, w), dtype=bool)
        q: deque[Tuple[int, int]] = deque()

        def _seed(y: int, x: int) -> None:
            if not bg_small[y, x] and min_border_dist[y, x] < 48.0:
                bg_small[y, x] = True
                q.append((y, x))

        for x in range(w):
            _seed(0, x)
        for y in range(1, h - 1):
            _seed(y, 0)
            _seed(y, w - 1)
        for x in list(range(0, w // 5)) + list(range((4 * w) // 5, w)):
            _seed(h - 1, x)

        while q:
            cy, cx = q.popleft()
            c_pix = arr[cy, cx]
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not bg_small[ny, nx] and in_bg_range[ny, nx]:
                    # Stop at crisp garment-to-background boundary edges
                    step = float(np.linalg.norm(arr[ny, nx] - c_pix))
                    if step <= 18.0:
                        bg_small[ny, nx] = True
                        q.append((ny, nx))

        bg_pil = Image.fromarray((bg_small.astype(np.uint8) * 255), mode="L").resize(
            (512, 512), Image.Resampling.BILINEAR
        )
        return np.asarray(bg_pil, dtype=np.uint8) >= 128

    @staticmethod
    def _recolor_garment_preserve_folds(
        base_image: Image.Image,
        target_color: str,
    ) -> Image.Image:
        """
        Shifts the garment's fabric color toward target_color while preserving
        drape folds, fabric grain, studio background, skin tones, and head/hair.
        """
        base = base_image.convert("RGB").resize((512, 512), Image.Resampling.BICUBIC)
        arr = np.asarray(base, dtype=np.float32)
        h, w = arr.shape[:2]

        # 1. Edge-aware flood-fill to isolate the studio background & floor
        bg_mask = GenerationService._estimate_studio_background_mask(base)

        # 2. Only protect exposed skin and head/hair when an actual human model is present
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        skin_cand = (
            (r > 95) & (g > 55) & (b > 40)
            & (r > g) & (g > b)
            & ((r - g) >= 15) & ((r - b) >= 22)
            & ((g - b) <= 50)
        )
        has_head_skin = float(skin_cand[: int(h * 0.14), int(w * 0.42) : int(w * 0.58)].mean()) > 0.08
        has_arm_skin = (
            float(skin_cand[int(h * 0.18) : int(h * 0.72), : int(w * 0.34)].mean())
            + float(skin_cand[int(h * 0.18) : int(h * 0.72), int(w * 0.68) :].mean())
        ) > 0.05
        skin_mask = np.zeros((h, w), dtype=bool)
        hair_protect = np.zeros((h, w), dtype=bool)
        if has_head_skin or has_arm_skin:
            skin_zone = np.zeros((h, w), dtype=bool)
            if has_head_skin:
                skin_zone[: int(h * 0.18), int(w * 0.42) : int(w * 0.58)] = True
                hair_protect[: int(h * 0.14), int(w * 0.38) : int(w * 0.62)] = True
            if has_arm_skin:
                skin_zone[int(h * 0.16) : int(h * 0.82), : int(w * 0.34)] = True
                skin_zone[int(h * 0.16) : int(h * 0.82), int(w * 0.68) :] = True
            skin_mask = skin_cand & skin_zone

        # The garment is everything on the subject that is neither background, skin, nor head
        garment_mask = (~bg_mask) & (~skin_mask) & (~hair_protect)

        # Sanity check: garment mask coverage (4% to 75% of canvas)
        garment_coverage = float(np.mean(garment_mask))
        if garment_coverage < 0.04 or garment_coverage > 0.75:
            logger.warning(
                f"Flood-fill garment mask suspicious (coverage={garment_coverage:.1%}); "
                "falling back to soft garment mask segmentation."
            )
            fallback_mask = GenerationService.build_garment_mask(base, source_color=None)
            garment_mask = (np.asarray(fallback_mask, dtype=np.float32) > 30.0) & (~bg_mask)

        # Protect metallic golden trims / borders / embroidery from being recolored when shifting garment body color
        is_gold_trim = (
            (r > 130) & (g > 95) & (b < 110)
            & (r > g) & (g > b)
        )
        if (target_color or "").lower() not in ("gold", "yellow", "amber"):
            garment_mask = garment_mask & (~is_gold_trim)

        # Feather garment mask smoothly
        mask_img = Image.fromarray((garment_mask.astype(np.uint8) * 255), mode="L").filter(
            ImageFilter.GaussianBlur(radius=2.5)
        )
        alpha = (np.asarray(mask_img, dtype=np.float32) / 255.0)[..., None]

        # 3. Preserve fabric fold shading & local texture detail while shifting hue/luminance to target_color
        primary_rgb, shadow_rgb = _palette_for(target_color)
        p_rgb = np.array(primary_rgb, dtype=np.float32)
        s_rgb = np.array(shadow_rgb, dtype=np.float32)

        lum = 0.299 * r + 0.587 * g + 0.114 * b
        g_lums = lum[garment_mask]
        if len(g_lums) > 50:
            lo = float(np.percentile(g_lums, 5))
            hi = max(lo + 12.0, float(np.percentile(g_lums, 95)))
            rel_shade = np.clip((lum - lo) / (hi - lo), 0.0, 1.0)[..., None]
        else:
            rel_shade = np.clip(lum / 255.0, 0.0, 1.0)[..., None]

        # Gamma lift so dark fabrics (like black velvet) retain clean midtone folds in bright shades
        target_lum = float(0.299 * p_rgb[0] + 0.587 * p_rgb[1] + 0.114 * p_rgb[2])
        if target_lum > 160.0:
            rel_shade = np.power(rel_shade, 0.72)

        # Preserve fine weave / seam micro-contrast on top of the target color ramp
        smooth_arr = np.asarray(base.filter(ImageFilter.GaussianBlur(radius=2.0)), dtype=np.float32)
        detail = np.clip(arr - smooth_arr, -24.0, 24.0)
        recolored = s_rgb[None, None, :] + rel_shade * (p_rgb - s_rgb)[None, None, :] + 0.45 * detail
        out_arr = np.clip(arr * (1.0 - alpha) + recolored * alpha, 0, 255).astype(np.uint8)
        return Image.fromarray(out_arr, mode="RGB")

    @staticmethod
    def build_garment_mask(base_image: Image.Image, source_color: Optional[str]) -> Image.Image:
        """Build a soft mask for the source garment so diffusion edits stay localized."""
        image = base_image.convert("RGB").resize((512, 512), Image.Resampling.BICUBIC)
        rgb = np.asarray(image, dtype=np.uint8)
        hsv = np.asarray(image.convert("HSV"), dtype=np.uint8)
        hue, saturation, value = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
        h, w = hue.shape

        # Generated model imagery is centered. This bounds the color mask so a
        # similarly colored studio backdrop cannot become part of the edit.
        subject = np.zeros((h, w), dtype=bool)
        subject[:, int(w * 0.22) : int(w * 0.78)] = True
        source_key = (source_color or "").lower().strip()
        palette = FASHION_COLOR_PALETTES.get(source_key)

        if palette:
            swatch = Image.new("RGB", (1, 1), palette[0]).convert("HSV")
            source_hue, source_sat, source_value = swatch.getpixel((0, 0))
            hue_delta = np.abs(hue.astype(np.int16) - int(source_hue))
            hue_delta = np.minimum(hue_delta, 256 - hue_delta)
            if source_sat >= 35:
                # Hue survives lighting changes better than RGB distance. The
                # saturation floor avoids including skin and neutral backdrops.
                mask = subject & (hue_delta <= 18) & (saturation >= 42) & (value >= 18)
            else:
                # Neutral source colorways have no stable hue; use brightness
                # relative to the source swatch inside the model's body corridor.
                expected_value = source_value / 255.0
                mask = subject & (np.abs(value.astype(np.float32) / 255.0 - expected_value) <= 0.20)
        else:
            mask = subject & (saturation >= 48)

        # Keep exposed skin and head/hair out of the mask.
        r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
        skin = (
            (r > 95) & (g > 55) & (b > 40)
            & (r > g) & (g > b)
            & ((r - g) >= 15) & ((r - b) >= 22)
            & ((g - b) <= 50)
        )
        skin_zone = np.zeros((h, w), dtype=bool)
        skin_zone[: int(h * 0.18), int(w * 0.38) : int(w * 0.62)] = True
        skin_zone[int(h * 0.16) : int(h * 0.82), : int(w * 0.34)] = True
        skin_zone[int(h * 0.16) : int(h * 0.82), int(w * 0.68) :] = True
        hair_zone = np.zeros((h, w), dtype=bool)
        hair_zone[: int(h * 0.12), int(w * 0.34) : int(w * 0.66)] = True
        mask &= ~(skin & skin_zone) & ~hair_zone

        mask_img = Image.fromarray((mask.astype(np.uint8) * 255), mode="L")
        if int(mask.sum()) < 400:
            # Foreground mask fallback for neutral or unrecognized source colors:
            # excludes studio backdrop/floor, detected skin, and head pixels.
            bg_mask = GenerationService._estimate_studio_background_mask(image)
            neutral_subject = (~bg_mask) & ~(skin & skin_zone) & ~hair_zone
            mask_img = Image.fromarray((neutral_subject.astype(np.uint8) * 255), mode="L")

        return mask_img.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(radius=2.0))

    @staticmethod
    def _prepare_canny_map(image: Image.Image) -> Image.Image:
        """Extracts crisp 512x512 garment contour edges for structure-locked Canny ControlNet edits."""
        rgb = image.convert("RGB").resize((512, 512), Image.Resampling.BICUBIC)
        try:
            import cv2  # type: ignore

            arr = np.asarray(rgb, dtype=np.uint8)
            edges = cv2.Canny(arr, 75, 175)
            return Image.fromarray(edges, mode="L").convert("RGB")
        except Exception:
            gray = np.asarray(rgb.convert("L"), dtype=np.float32)
            # Smooth slightly to suppress sensor noise while keeping garment folds & seams crisp
            gx = np.abs(gray[:, 2:] - gray[:, :-2])
            gy = np.abs(gray[2:, :] - gray[:-2, :])
            mag = np.zeros_like(gray)
            mag[1:-1, 1:-1] = np.hypot(gx[1:-1, :], gy[:, 1:-1])
            thresh = max(18.0, float(np.percentile(mag, 84)))
            edges = ((mag >= thresh).astype(np.uint8)) * 255
            return Image.fromarray(edges, mode="L").convert("RGB")

    def generate_variations(
        self,
        base_image: Image.Image,
        strength: float = 0.60,
        count: int = 4,
        structured_brief: Optional[Dict[str, Any]] = None,
        seed: Optional[int] = None,
        recolor_to: Optional[str] = None,
        prompt_instruction: Optional[str] = None,
        edit_mode: str = "canny_img2img",
        controlnet_conditioning_scale: float = 0.75,
        image_guidance_scale: float = 1.6,
        instruct_prompt: Optional[str] = None,
    ) -> List[Tuple[Image.Image, int]]:
        """Generates image-conditioned edits and variations preserving garment structure and context."""
        orig_512 = base_image.convert("RGB").resize((512, 512), Image.Resampling.BICUBIC)
        base_512 = orig_512
        if recolor_to:
            base_512 = self._recolor_garment_preserve_folds(orig_512, recolor_to)
        base_seed = seed if seed is not None else random.randint(1000, 999999)
        brief = structured_brief or {}

        positive_prompt, negative_prompt = self._build_prompt(brief, base_image=base_512)
        if prompt_instruction:
            edit_phrase = brief.get("refined_edit")
            if not edit_phrase and brief.get("design_modifications"):
                edit_phrase = str(brief["design_modifications"][-1])
            if not edit_phrase:
                edit_phrase = prompt_instruction.strip()
            positive_prompt = f"{edit_phrase}, {positive_prompt}" if edit_phrase else positive_prompt
            negative_prompt = (
                f"{negative_prompt}, low quality, blurry, distorted, deformed, artifacts, bad anatomy"
            )

        # High-fashion styling variation cues to ensure distinct complementary takes
        variation_cues = [
            "subtle architectural drape variations, fluid couture movement, balanced silhouette",
            "alternate neckline styling, sculpted waist proportions, refined tailored detailing",
            "dramatic asymmetric fold accents, elegant drape lines, high-fashion tailoring",
            "streamlined minimalist contouring, tailored hem proportions, clean modern cut",
            "delicate pleating variation, structured bodice refinement, editorial studio lighting",
            "alternate sleeve and cuff cut, nuanced silhouette styling, couture finish",
        ]
        if count > 1 and not prompt_instruction:
            positive_prompts = [
                f"{variation_cues[i % len(variation_cues)]}, {positive_prompt}"
                for i in range(count)
            ]
        else:
            positive_prompts = [positive_prompt] * count

        if recolor_to:
            # Pre-recolored image carries target colorway in fold luminance; gentle Canny-locked
            # diffusion refines natural weave/sheen without altering cut or mannequin geometry.
            strength = min(float(strength), 0.38)

        s = max(0.1, min(0.95, float(strength)))
        steps = min(50, max(20, round(20 / s)))

        if self.remote_connected and not settings.USE_MOCK_DIFFUSION:
            canny_img = self._prepare_canny_map(orig_512)
            remote_payload: Dict[str, Any] = {
                "positive_prompt": positive_prompts[0],
                "positive_prompts": positive_prompts,
                "negative_prompt": negative_prompt,
                "base_image_b64": self._pil_to_b64(base_512),
                "control_image_b64": self._pil_to_b64(canny_img),
                "strength": s,
                "count": count,
                "seed": base_seed,
                "steps": steps,
                "guidance_scale": 7.5,
                "mode": edit_mode,
                "controlnet_conditioning_scale": max(0.0, min(1.2, float(controlnet_conditioning_scale))),
                "image_guidance_scale": max(1.0, min(2.5, float(image_guidance_scale))),
            }
            if instruct_prompt:
                remote_payload["instruct_prompt"] = instruct_prompt
            data = self._remote_post("/infer/variations", remote_payload)
            return [
                (self._b64_to_pil(item["image_b64"]), int(item["seed"]))
                for item in data["images"]
            ]

        if not self.mock_mode:
            pipe = self._load_img2img_pipe()
            if pipe is not None:
                try:
                    results: List[Tuple[Image.Image, int]] = []
                    for i in range(count):
                        cur_seed = base_seed + i * 77
                        p_prompt = positive_prompts[i] if i < len(positive_prompts) else positive_prompt
                        out = pipe(
                            prompt=p_prompt,
                            negative_prompt=negative_prompt,
                            image=base_512,
                            strength=s,
                            guidance_scale=7.5,
                            num_inference_steps=steps,
                            generator=self._make_generator(cur_seed),
                        )
                        results.append((out.images[0], cur_seed))
                    return results
                except Exception as exc:
                    logger.error(f"Img2Img variation pipeline error ({exc}); using procedural variations.")

        if not self.remote_connected and not self.mock_mode:
            raise HTTPException(
                status_code=503,
                detail="Colab GPU is not connected! Please open Google Colab, run the inference cell, and click 'Connect Colab GPU' to connect your live trycloudflare.com tunnel."
            )

        # Procedural Variations Fallback: only used in explicit mock/testing mode
        results = []
        target_img = base_512.copy()
        if recolor_to:
            target_img = self._recolor_garment_preserve_folds(target_img, recolor_to)

        for i in range(count):
            cur_seed = base_seed + i * 77
            var_img = target_img.copy()
            contrast_delta = 1.0 + (i - (count - 1) / 2.0) * 0.04
            bright_delta = 1.0 + (0.02 if i % 2 == 0 else -0.02)
            var_img = ImageEnhance.Contrast(var_img).enhance(max(0.85, min(1.15, contrast_delta)))
            var_img = ImageEnhance.Brightness(var_img).enhance(max(0.88, min(1.12, bright_delta)))
            results.append((var_img, cur_seed))
        return results

    @staticmethod
    def _estimate_garment_bbox(base_image: Optional[Image.Image]) -> Optional[Tuple[int, int, int, int]]:
        """Estimates foreground garment bounding box (x0, y0, x1, y1) on a 512x512 canvas."""
        if base_image is None:
            return None
        try:
            bg_mask = GenerationService._estimate_studio_background_mask(base_image)
            fg = ~bg_mask
            if float(fg.mean()) < 0.03:
                return None
            ys, xs = np.where(fg)
            if len(xs) < 100:
                return None
            return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())
        except Exception:
            return None

    @staticmethod
    def _estimate_subject_arm_bounds(base_image: Optional[Image.Image]) -> Tuple[int, int, int]:
        """Estimates horizontal center and sleeve span of the garment on a 512x512 canvas."""
        if base_image is None:
            return 256, 170, 342
        try:
            gray = base_image.convert("L").resize((512, 512))
            arr = np.asarray(gray, dtype=np.float32)
            gx = np.abs(np.diff(arr, axis=1, prepend=arr[:, :1]))
            gy = np.abs(np.diff(arr, axis=0, prepend=arr[:1, :]))
            edge = np.clip(gx + gy - 8.0, 0, None)
            band = edge[120:330, 96:416].mean(axis=0)
            total = float(band.sum())
            if total <= 1e-4:
                return 256, 170, 342
            xs = np.arange(96, 416)
            cx = int(round(float((xs * band).sum() / total)))
            cx = max(210, min(302, cx))
            sm = np.convolve(band, np.ones(15) / 15.0, mode="same")
            nz = xs[sm > max(float(sm.max()) * 0.22, 1.5)]
            if len(nz) >= 2:
                return cx, int(nz[0]), int(nz[-1])
            return cx, max(96, cx - 86), min(416, cx + 86)
        except Exception:
            return 256, 170, 342

    @staticmethod
    def build_region_mask(
        target_region: str,
        size: Tuple[int, int] = (512, 512),
        base_image: Optional[Image.Image] = None,
        instruction: str = "",
    ) -> Image.Image:
        """Builds a soft Gaussian-feathered L-mode mask targeting a garment region."""
        w, h = size
        mask = Image.new("L", (w, h), 0)
        draw = ImageDraw.Draw(mask)
        sx, sy = w / 512.0, h / 512.0
        cx, ax0, ax1 = GenerationService._estimate_subject_arm_bounds(base_image)
        bbox = GenerationService._estimate_garment_bbox(base_image)

        if target_region == "sleeves":
            lower_inst = (instruction or "").lower()
            is_sleeveless = any(k in lower_inst for k in ("sleeveless", "strapless", "no sleeve", "without sleeve", "bare arms", "remove sleeve"))
            is_short = any(k in lower_inst for k in ("short", "cap", "half", "crop", "elbow", "forearm"))
            if bbox is not None:
                gx0, gy0, gx1, gy1 = bbox
                garment_h = max(120, gy1 - gy0)
                garment_w = max(100, gx1 - gx0)
                torso_half = max(56, min(105, int(garment_w * 0.24)))
                if is_sleeveless:
                    top_y = max(12, gy0 - 10)
                    bot_y = min(496, gy0 + int(garment_h * 0.52))
                elif is_short:
                    top_y = max(12, gy0 + int(garment_h * 0.22))
                    bot_y = min(496, gy0 + int(garment_h * 0.70))
                else:
                    top_y = max(12, gy0 + int(garment_h * 0.03))
                    bot_y = min(496, gy0 + int(garment_h * 0.75))
                lx0 = max(10, min(gx0 - 24, cx - torso_half - 90))
                lx1 = max(lx0 + 48, cx - torso_half)
                rx0 = min(502 - 48, cx + torso_half)
                rx1 = min(502, max(gx1 + 24, cx + torso_half + 90))
            else:
                top_y = 100 if is_sleeveless else (192 if is_short else 128)
                bot_y = 330 if is_sleeveless else 390
                lx0 = max(44, min(ax0 - 42, cx - 140))
                lx1 = max(lx0 + 48, cx - 54)
                rx0 = min(468 - 48, cx + 54)
                rx1 = min(468, max(ax1 + 42, cx + 140))
            draw.rounded_rectangle(
                [lx0 * sx, top_y * sy, lx1 * sx, bot_y * sy],
                radius=24 * min(sx, sy),
                fill=255,
            )
            draw.rounded_rectangle(
                [rx0 * sx, top_y * sy, rx1 * sx, bot_y * sy],
                radius=24 * min(sx, sy),
                fill=255,
            )
            return mask.filter(ImageFilter.GaussianBlur(radius=8))

        if target_region in ("hem", "hemline", "length"):
            # Lower garment / skirt mask extending from waistline down to bottom floor,
            # leaving upper bodice, neckline, shoulders, sleeves, and mannequin untouched.
            if bbox is not None:
                gx0, gy0, gx1, gy1 = bbox
                gh = max(120, gy1 - gy0)
                top_y = max(12, gy0 + int(gh * 0.36))
                bot_y = min(508, max(gy1 + 16, int(h * 0.98)))
                lx0 = max(8, gx0 - 24)
                rx1 = min(504, gx1 + 24)
            else:
                top_y = int(h * 0.40)
                bot_y = int(h * 0.98)
                lx0 = int(w * 0.12)
                rx1 = int(w * 0.88)

            draw.rounded_rectangle(
                [lx0 * sx, top_y * sy, rx1 * sx, bot_y * sy],
                radius=16 * min(sx, sy),
                fill=255,
            )
            return mask.filter(ImageFilter.GaussianBlur(radius=10))

        if bbox is not None and target_region in REGION_BBOX_MAP:
            gx0, gy0, gx1, gy1 = bbox
            gw = max(80, gx1 - gx0)
            gh = max(120, gy1 - gy0)
            rel_map = {
                "collar": (0.28, 0.00, 0.72, 0.24),
                "waist": (0.26, 0.34, 0.74, 0.54),
                "hem": (0.12, 0.76, 0.88, 1.02),
                "pockets": (0.24, 0.44, 0.76, 0.70),
                "bodice": (0.26, 0.14, 0.74, 0.50),
                "full": (0.00, 0.00, 1.00, 1.00),
            }
            rx0, ry0, rx1, ry1 = rel_map.get(target_region, rel_map["bodice"])
            x0 = max(8, gx0 + int(gw * rx0))
            y0 = max(8, gy0 + int(gh * ry0))
            x1 = min(504, gx0 + int(gw * rx1))
            y1 = min(504, gy0 + int(gh * ry1))
            draw.ellipse([x0 * sx, y0 * sy, x1 * sx, y1 * sy], fill=255)
            return mask.filter(ImageFilter.GaussianBlur(radius=12))

        x0, y0, x1, y1 = REGION_BBOX_MAP.get(target_region, REGION_BBOX_MAP["bodice"])
        dx = cx - 256
        draw.ellipse([(x0 + dx) * sx, y0 * sy, (x1 + dx) * sx, y1 * sy], fill=255)
        return mask.filter(ImageFilter.GaussianBlur(radius=12))

    def refine_sleeves(
        self,
        base_image: Image.Image,
        instruction: str,
        structured_brief: Dict[str, Any],
        seed: Optional[int] = None,
    ) -> Tuple[Image.Image, int]:
        """Refines sleeves via diffusion img2img variations / inpaint with calibrated strength."""
        current_seed = seed if seed is not None else random.randint(1000, 999999)
        base = base_image.convert("RGB").resize((512, 512), Image.Resampling.BICUBIC)

        variations = self.generate_variations(
            base_image=base,
            strength=0.68,
            count=1,
            structured_brief=structured_brief,
            prompt_instruction=f"{instruction}, seamless natural tailored sleeves matching garment fabric texture and color",
            seed=current_seed,
        )
        if variations:
            return variations[0]
        return base, current_seed

    def _resolve_color_palette(
        self,
        color_name: str,
        reference: Optional[Image.Image] = None,
    ) -> Tuple[Tuple[int, int, int], Tuple[int, int, int]]:
        key = (color_name or "terracotta").lower().strip()
        primary_rgb, secondary_rgb = FASHION_COLOR_PALETTES.get(
            key, FASHION_COLOR_PALETTES["terracotta"]
        )

        # Blend with dominant central color from reference image if supplied
        if reference is not None:
            try:
                ref_small = reference.convert("RGB").resize((32, 32))
                arr = np.array(ref_small, dtype=np.float32)
                center = arr[8:24, 8:24].mean(axis=(0, 1))
                blended = tuple(int(0.55 * primary_rgb[c] + 0.45 * center[c]) for c in range(3))
                shadow = tuple(max(0, c - 40) for c in blended)
                return blended, shadow  # type: ignore[return-value]
            except Exception:
                pass

        return primary_rgb, secondary_rgb

    # --- Procedural Fashion Synthesis Engine ---
    def _generate_procedural_batch(
        self,
        brief: Dict[str, Any],
        batch_size: int,
        base_seed: int,
        sketch: Optional[Image.Image] = None,
        reference: Optional[Image.Image] = None,
    ) -> List[Tuple[Image.Image, int]]:
        results: List[Tuple[Image.Image, int]] = []
        category = (brief.get("category") or "Dress").capitalize()
        concept_colors = list(brief.get("concept_colors") or [])
        default_color_name = (brief.get("color") or "terracotta").lower()
        fabric_name = (brief.get("fabric") or "silk").lower()

        for i in range(batch_size):
            look_color = (concept_colors[i] if i < len(concept_colors) else default_color_name).lower()
            primary_rgb, secondary_rgb = self._resolve_color_palette(look_color, reference)
            seed = base_seed + i
            rng = random.Random(seed)
            img = Image.new("RGB", (512, 512), (242, 241, 238))
            draw = ImageDraw.Draw(img)

            # 1. Studio Lighting Radial Gradient Background (varied softly per item)
            center_x = 256 + rng.randint(-14, 14)
            center_y = 228 + rng.randint(-10, 10)
            for r in range(256, 0, -8):
                alpha = int(242 - (r / 256.0) * (24 + i * 2))
                shade = (max(0, alpha), max(0, alpha), max(0, alpha - 3))
                draw.ellipse([center_x - r, center_y - r, center_x + r, center_y + r], fill=shade)

            # 2. Runway Podium / Floor Horizon
            draw.rectangle([0, 430, 512, 512], fill=(215, 212, 205))
            draw.line([0, 430, 512, 430], fill=(190, 187, 180), width=2)

            # 3. Garment Silhouette
            garment_layer = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
            g_draw = ImageDraw.Draw(garment_layer)

            jitter = (i * 15) % 36
            g_color = (
                max(0, min(255, primary_rgb[0] + jitter - 10)),
                max(0, min(255, primary_rgb[1] - jitter // 2 + 6)),
                max(0, min(255, primary_rgb[2] + jitter // 3)),
                245,
            )
            accent_color = (*secondary_rgb, 235)

            self._draw_fashion_garment(g_draw, category, g_color, accent_color, i, brief=brief)

            # 4. Fabric Grain Texture
            self._apply_fabric_texture(garment_layer, fabric_name, seed)

            img = Image.alpha_composite(img.convert("RGBA"), garment_layer).convert("RGB")

            # 5. If sketch provided, overlay crisp sketch contour lines
            if sketch is not None:
                try:
                    sk_resized = sketch.convert("L").resize((512, 512)).filter(ImageFilter.FIND_EDGES)
                    sk_inv = ImageOps.invert(sk_resized)
                    img = Image.blend(img, sk_inv.convert("RGB"), 0.22)
                except Exception:
                    pass

            # 6. If reference provided, embed subtle fabric mood swatch frame
            if reference is not None:
                try:
                    ref_swatch = reference.convert("RGB").resize((56, 56))
                    img.paste(ref_swatch, (440, 18))
                    ImageDraw.Draw(img).rectangle([440, 18, 496, 74], outline=(255, 255, 255), width=2)
                except Exception:
                    pass

            # 7. High-Fashion Editorial Border & Metadata Overlay
            img = self._stamp_editorial_badge(img, brief, seed)
            results.append((img, seed))

        return results

    def _draw_fashion_garment(
        self,
        draw: ImageDraw.ImageDraw,
        category: str,
        color: Tuple[int, int, int, int],
        accent: Tuple[int, int, int, int],
        variant: int,
        brief: Optional[Dict[str, Any]] = None,
    ) -> None:
        """Draws clean editorial vector silhouettes covering all 12 Weave categories."""
        c = category.lower()
        desc = (
            str((brief or {}).get("user_description") or "") + " " +
            str((brief or {}).get("refined_prompt") or "")
        ).lower()
        has_gold_borders = "border" in desc
        is_thin_border = any(w in desc for w in ("thinner", "delicate", "fine", "slim", "slender", "refined border"))
        border_w = 2 if is_thin_border else 5
        gold_color = (225, 185, 45, 255)
        has_embroidery = any(w in desc for w in ("embroidery", "embroidered", "needlework", "threadwork", "filigree"))
        is_long_sleeves = any(w in desc for w in ("long sleeves", "full sleeves", "full-length", "longer sleeves", "elongated full-length", "elongated sleeves"))

        # Mannequin neckline guide
        draw.ellipse([240, 70, 272, 110], fill=(230, 220, 210, 200))
        draw.polygon([(240, 105), (272, 105), (290, 130), (222, 130)], fill=(225, 215, 205, 220))

        if "skirt" in c:
            draw.rectangle([228, 180, 284, 200], fill=(32, 30, 28, 235))
            pts = [
                (228, 198),
                (284, 198),
                (328 + variant * 10, 410),
                (184 - variant * 10, 410),
            ]
            draw.polygon(pts, fill=color)
            draw.line([(246, 200), (226, 410)], fill=(0, 0, 0, 35), width=2)
            draw.line([(266, 200), (288, 410)], fill=(255, 255, 255, 40), width=2)

        elif "dress" in c:
            pts = [
                (225, 130),
                (287, 130),
                (275, 200),
                (330 + (variant * 10), 420),
                (182 - (variant * 10), 420),
                (237, 200),
            ]
            draw.polygon(pts, fill=color)
            draw.rectangle([235, 195, 277, 208], fill=(30, 30, 30, 220))
            draw.line([(245, 208), (220, 420)], fill=(0, 0, 0, 40), width=3)
            draw.line([(267, 208), (295, 420)], fill=(255, 255, 255, 40), width=3)

        elif "jacket" in c or "coat" in c or "suit" in c:
            hem_y = 405 if "coat" in c else 355
            pts = [(210, 130), (302, 130), (312, hem_y), (200, hem_y)]
            draw.polygon(pts, fill=color)
            # Sleeves
            draw.polygon([(210, 130), (176, 275), (200, 282), (218, 180)], fill=accent)
            draw.polygon([(302, 130), (336, 275), (312, 282), (294, 180)], fill=accent)
            # Peak lapels
            draw.polygon([(240, 130), (256, 210), (215, 170)], fill=(38, 36, 36, 230))
            draw.polygon([(272, 130), (256, 210), (297, 170)], fill=(38, 36, 36, 230))
            for y_btn in [240, 275, 310]:
                draw.ellipse([246, y_btn, 252, y_btn + 6], fill=(220, 190, 120, 255))
                draw.ellipse([260, y_btn, 266, y_btn + 6], fill=(220, 190, 120, 255))

        elif "jumpsuit" in c:
            draw.polygon([(222, 130), (290, 130), (282, 215), (230, 215)], fill=color)
            draw.rectangle([228, 205, 284, 218], fill=accent)
            draw.polygon([(230, 218), (254, 218), (242, 425), (214, 425)], fill=color)
            draw.polygon([(258, 218), (282, 218), (298, 425), (270, 425)], fill=color)

        elif "pants" in c or "shorts" in c:
            draw.polygon([(230, 180), (282, 180), (282, 220), (230, 220)], fill=accent)
            bottom_y = 300 if "shorts" in c else 425
            draw.polygon([(230, 215), (252, 215), (242, bottom_y), (218, bottom_y)], fill=color)
            draw.polygon([(260, 215), (282, 215), (294, bottom_y), (270, bottom_y)], fill=color)
            draw.line([(230, 225), (230, bottom_y)], fill=(255, 255, 255, 40), width=1)
            draw.line([(282, 225), (282, bottom_y)], fill=(255, 255, 255, 40), width=1)

        elif "hoodie" in c or "sweater" in c:
            draw.polygon([(214, 132), (298, 132), (292, 295), (220, 295)], fill=color)
            draw.polygon([(214, 132), (174, 255), (196, 265), (222, 175)], fill=color)
            draw.polygon([(298, 132), (338, 255), (316, 265), (290, 175)], fill=color)
            if "hoodie" in c:
                draw.ellipse([232, 92, 280, 140], fill=accent)
                draw.rectangle([232, 230, 280, 275], fill=accent)
            else:
                draw.rectangle([220, 280, 292, 295], fill=accent)

        else:  # Shirt / Top / Default
            # Torso
            draw.polygon([(220, 130), (292, 130), (286, 280), (226, 280)], fill=color)

            # Sleeves
            if is_long_sleeves:
                draw.polygon([(220, 130), (160, 310), (180, 322), (225, 170)], fill=color)
                draw.polygon([(292, 130), (352, 310), (332, 322), (287, 170)], fill=color)
            else:
                draw.polygon([(220, 130), (180, 215), (200, 228), (225, 170)], fill=color)
                draw.polygon([(292, 130), (332, 215), (312, 228), (287, 170)], fill=color)

            # Neckline cutout
            draw.polygon([(242, 130), (256, 155), (270, 130)], fill=(255, 255, 255, 230))

            # Golden borders
            if has_gold_borders:
                draw.line([(220, 130), (242, 130), (256, 155), (270, 130), (292, 130)], fill=gold_color, width=border_w)
                draw.line([(226, 280), (286, 280)], fill=gold_color, width=border_w)
                if is_long_sleeves:
                    draw.line([(160, 310), (180, 322)], fill=gold_color, width=border_w)
                    draw.line([(352, 310), (332, 322)], fill=gold_color, width=border_w)
                else:
                    draw.line([(180, 215), (200, 228)], fill=gold_color, width=border_w)
                    draw.line([(332, 215), (312, 228)], fill=gold_color, width=border_w)

            # Subtle embroidery on sleeves
            if has_embroidery:
                emb_col = (235, 195, 60, 225)
                pts_l = [(198, 170), (190, 190), (182, 210)] if not is_long_sleeves else [(200, 170), (185, 210), (175, 250), (168, 285)]
                for px, py in pts_l:
                    draw.ellipse([px - 3, py - 3, px + 3, py + 3], fill=emb_col)
                    draw.arc([px - 6, py - 6, px + 6, py + 6], start=30, end=210, fill=emb_col, width=1)
                pts_r = [(314, 170), (322, 190), (330, 210)] if not is_long_sleeves else [(312, 170), (327, 210), (337, 250), (344, 285)]
                for px, py in pts_r:
                    draw.ellipse([px - 3, py - 3, px + 3, py + 3], fill=emb_col)
                    draw.arc([px - 6, py - 6, px + 6, py + 6], start=330, end=510, fill=emb_col, width=1)

    def _apply_fabric_texture(self, layer: Image.Image, fabric: str, seed: int) -> None:
        draw = ImageDraw.Draw(layer)
        if "silk" in fabric or "satin" in fabric or "organza" in fabric:
            draw.line([(248, 140), (268, 380)], fill=(255, 255, 255, 55), width=8)
        elif "linen" in fabric or "tweed" in fabric or "wool" in fabric or "cotton" in fabric:
            for y in range(140, 420, 12):
                draw.line([(180, y), (330, y)], fill=(0, 0, 0, 15), width=1)
        elif "velvet" in fabric or "leather" in fabric:
            draw.line([(236, 150), (252, 360)], fill=(255, 255, 255, 35), width=14)

    def _stamp_editorial_badge(self, img: Image.Image, brief: Dict[str, Any], seed: int) -> Image.Image:
        draw = ImageDraw.Draw(img)
        category = (brief.get("category") or "Dress").upper()
        fabric = (brief.get("fabric") or "Silk").capitalize()
        color = (brief.get("color") or "Terracotta").capitalize()

        tag_text = f"WEAVE AI STUDIO | {category} • {fabric} • {color} | SEED #{seed}"
        draw.rectangle([10, 488, 502, 506], fill=(0, 0, 0, 150))
        draw.text((18, 492), tag_text, fill=(240, 240, 240))
        return img

    def _inpaint_procedural(
        self,
        base_image: Image.Image,
        mask_image: Image.Image,
        instruction: str,
        brief: Dict[str, Any],
        seed: int,
    ) -> Tuple[Image.Image, int]:
        """Modifies the masked region with instruction-guided color/texture and feathered blending."""
        base = base_image.convert("RGB").resize((512, 512))
        base_arr = np.asarray(base, dtype=np.float32)
        mask = mask_image.convert("L").resize((512, 512)).filter(ImageFilter.GaussianBlur(radius=6))

        lower_inst = instruction.lower()
        wants_sleeveless = any(kw in lower_inst for kw in ("sleeveless", "strapless", "tank", "no sleeve", "without sleeve"))
        wants_short_sleeves = any(kw in lower_inst for kw in ("short sleeve", "cap sleeve", "crop sleeve", "half sleeve", "bare forearm", "bare arm"))

        # Sample studio background color from corners
        c1 = base_arr[8:36, 8:36].mean(axis=(0, 1))
        c2 = base_arr[8:36, -36:-8].mean(axis=(0, 1))
        bg_col = (c1 + c2) / 2.0
        bg_rgb = tuple(np.round(bg_col).astype(int))

        # Sample skin color if model has visible skin, otherwise natural warm skin tone
        skin_rgb = (218, 168, 140)
        try:
            r, g, b = base_arr[:, :, 0], base_arr[:, :, 1], base_arr[:, :, 2]
            skin_pixels = (
                (r > 100) & (g > 60) & (b > 40) &
                (r > g) & (g > b) &
                ((r - g) >= 15) & ((r - b) >= 20) &
                ((g - b) <= 50)
            )
            if skin_pixels.sum() > 400:
                sampled_skin = base_arr[skin_pixels].mean(axis=0)
                skin_rgb = tuple(np.round(sampled_skin).astype(int))
        except Exception:
            pass

        target_color = brief.get("color") or "terracotta"
        for col_name in sorted(FASHION_COLOR_PALETTES.keys(), key=len, reverse=True):
            if re.search(r"\b" + re.escape(col_name) + r"\b", lower_inst):
                target_color = col_name
                break

        primary_rgb, secondary_rgb = self._resolve_color_palette(target_color)

        if wants_short_sleeves or wants_sleeveless:
            cutoff_y = 158 if wants_short_sleeves else 125
            patch = Image.new("RGBA", (512, 512), (*bg_rgb, 255))
            p_draw = ImageDraw.Draw(patch)

            if wants_short_sleeves:
                p_draw.rectangle([0, 0, 512, cutoff_y], fill=(*primary_rgb, 240))
                for y in range(0, cutoff_y, 8):
                    p_draw.line([(0, y), (512, y)], fill=(*secondary_rgb, 70), width=2)

            if self._has_model_subject(base):
                cx, ax0, ax1 = self._estimate_subject_arm_bounds(base)
                arm_w = max(24, min(42, int((ax1 - ax0) * 0.16)))
                p_draw.rounded_rectangle([ax0 - arm_w//2, cutoff_y, ax0 + arm_w//2, 360], radius=arm_w//2, fill=(*skin_rgb, 240))
                p_draw.rounded_rectangle([ax1 - arm_w//2, cutoff_y, ax1 + arm_w//2, 360], radius=arm_w//2, fill=(*skin_rgb, 240))
            patch = patch.filter(ImageFilter.GaussianBlur(radius=3))

            base_rgba = base.convert("RGBA")
            blended_patch = Image.blend(base_rgba, patch, 0.92)
            result = Image.composite(blended_patch, base_rgba, mask)
            return result.convert("RGB"), seed

        patch = Image.new("RGBA", (512, 512), (*primary_rgb, 240))
        p_draw = ImageDraw.Draw(patch)
        for y in range(0, 512, 10):
            p_draw.line([(0, y), (512, y)], fill=(*secondary_rgb, 95), width=2)
        p_draw.line([(220, 80), (290, 440)], fill=(255, 255, 255, 45), width=14)

        base_rgba = base.convert("RGBA")
        blended_patch = Image.blend(base_rgba, patch, 0.78)
        result = Image.composite(blended_patch, base_rgba, mask)
        return result.convert("RGB"), seed

    def save_concept_image(self, image: Image.Image) -> Tuple[str, str]:
        """
        Saves PIL image to settings.MEDIA_DIR / 'generations' / f'{concept_id}.png'.
        Returns: (concept_id, relative_media_url)
        """
        settings.ensure_media_dirs()
        concept_id = str(uuid.uuid4())
        filename = f"{concept_id}.png"
        filepath = settings.MEDIA_DIR / "generations" / filename
        image.save(filepath, format="PNG", optimize=True)
        media_url = f"/media/generations/{filename}"
        return concept_id, media_url
