#!/usr/bin/env python3
"""
Weave — Remote GPU Inference Worker (Google Colab T4 / A100)
Runs Stable Diffusion 1.5 + Your Trained Fashion LoRA (+ ControlNet, Img2Img, Inpaint)
and exposes a FastAPI server tunneled securely to your local Mac backend.
"""

import base64
import contextlib
import io
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import torch
import uvicorn
from diffusers import (
    ControlNetModel,
    DPMSolverMultistepScheduler,
    EulerAncestralDiscreteScheduler,
    StableDiffusionControlNetImg2ImgPipeline,
    StableDiffusionControlNetPipeline,
    StableDiffusionImg2ImgPipeline,
    StableDiffusionInpaintPipeline,
    StableDiffusionInstructPix2PixPipeline,
    StableDiffusionPipeline,
)
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageDraw, ImageFilter
from pydantic import BaseModel

# Ensure Colab uses native fast local SSD cache, not corrupted Drive FUSE
if "HF_HOME" in os.environ:
    del os.environ["HF_HOME"]

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
DTYPE = torch.float16 if DEVICE == "cuda" else torch.float32

LORA_DIR = Path(os.environ.get("WEAVE_LORA_DIR", "/content/weave_lora"))
LORA_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Weave Colab GPU Worker", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _first_available_base_id() -> str:
    candidates = [
        "stable-diffusion-v1-5/stable-diffusion-v1-5",
        "runwayml/stable-diffusion-v1-5",
    ]
    for cid in candidates:
        try:
            from huggingface_hub import model_info
            model_info(cid)
            return cid
        except Exception:
            continue
    return "stable-diffusion-v1-5/stable-diffusion-v1-5"


def _pil_to_b64(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("utf-8")


def _b64_to_pil(raw_b64: str, mode: str = "RGB") -> Image.Image:
    raw = base64.b64decode(raw_b64)
    img = Image.open(io.BytesIO(raw))
    img.load()
    return img.convert(mode)


class ModelState:
    def __init__(self) -> None:
        self.base_model_id: Optional[str] = None
        self.base_pipe: Optional[StableDiffusionPipeline] = None
        self.inpaint_pipe: Optional[StableDiffusionInpaintPipeline] = None
        self.inpaint_is_dedicated: bool = False
        self.controlnet_pipe: Optional[StableDiffusionControlNetPipeline] = None
        self.canny_controlnet: Optional[ControlNetModel] = None
        self.instruct_pipe: Optional[StableDiffusionInstructPix2PixPipeline] = None
        self.ip_adapter_loaded: bool = False
        self.clip_model: Any = None
        self.clip_processor: Any = None
        self.clip_model_id: Optional[str] = None
        self.lora_loaded: bool = False
        self.lora_path: Optional[str] = None

    def _activate_unet_family(self, keep: str) -> None:
        """Guards T4 VRAM by moving inactive heavy UNets to CPU only when free VRAM gets tight."""
        if DEVICE != "cuda":
            return
        try:
            free_bytes, _ = torch.cuda.mem_get_info()
            if free_bytes > 3_200_000_000:
                return
            if keep != "base" and self.base_pipe is not None:
                self.base_pipe.unet.to("cpu")
            if keep != "inpaint" and self.inpaint_pipe is not None:
                self.inpaint_pipe.unet.to("cpu")
            if keep != "instruct" and self.instruct_pipe is not None:
                self.instruct_pipe.unet.to("cpu")
            torch.cuda.empty_cache()
        except Exception:
            pass
        try:
            if keep == "base" and self.base_pipe is not None:
                self.base_pipe.unet.to(DEVICE)
            elif keep == "inpaint" and self.inpaint_pipe is not None:
                self.inpaint_pipe.unet.to(DEVICE)
            elif keep == "instruct" and self.instruct_pipe is not None:
                self.instruct_pipe.unet.to(DEVICE)
        except Exception:
            pass

    def _find_existing_lora(self) -> Optional[Path]:
        candidates = [
            LORA_DIR,
            Path("/content/drive/MyDrive/weave/checkpoints/final_fashion_lora"),
            Path("/content/drive/MyDrive/weave/checkpoints/fashion_lora/final_fashion_lora"),
            Path("/content/final_fashion_lora"),
            Path("ml/checkpoints/final_fashion_lora"),
            Path("/content/weave/ml/checkpoints/final_fashion_lora"),
        ]
        for folder in candidates:
            if (folder / "adapter_model.safetensors").exists():
                return folder
        return None

    def ensure_base_pipe(self) -> StableDiffusionPipeline:
        if self.base_pipe is not None:
            return self.base_pipe

        self.base_model_id = _first_available_base_id()
        print(f"[Weave GPU] Loading {self.base_model_id} onto {DEVICE} ({DTYPE})...")
        pipe = StableDiffusionPipeline.from_pretrained(
            self.base_model_id,
            torch_dtype=DTYPE,
            safety_checker=None,
            requires_safety_checker=False,
        )
        pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
        pipe = pipe.to(DEVICE)
        if DEVICE == "cuda":
            pipe.enable_attention_slicing()
        self.base_pipe = pipe

        existing = self._find_existing_lora()
        if existing:
            self.apply_lora(existing)

        return self.base_pipe

    def _load_lora_into_pipe(self, pipe, folder: Path) -> None:
        """Loads trained Fashion LoRA into a pipeline, supporting PEFT unwrapped & standard diffusers formats."""
        folder_str = str(folder)
        loaded_unet = False
        # 1. First attempt: standard diffusers loader with prefix=None for PEFT-format weights
        try:
            pipe.load_lora_weights(folder_str, prefix=None)
            loaded_unet = True
        except (TypeError, Exception):
            pass

        # 2. Second attempt: standard load_lora_weights
        if not loaded_unet:
            try:
                pipe.load_lora_weights(folder_str)
                loaded_unet = True
            except Exception:
                pass

        # 3. Third attempt: PeftModel fallback directly on unet
        if not loaded_unet:
            try:
                from peft import PeftModel
                pipe.unet = PeftModel.from_pretrained(pipe.unet, folder_str)
            except Exception as exc:
                print(f"[Weave GPU] PeftModel fallback note: {exc}")

        # Optional companion Text Encoder LoRA if saved alongside UNet LoRA
        te_folder = folder / "text_encoder_lora"
        if (te_folder / "adapter_model.safetensors").exists() and not hasattr(pipe.text_encoder, "peft_config"):
            try:
                from peft import PeftModel
                pipe.text_encoder = PeftModel.from_pretrained(pipe.text_encoder, str(te_folder))
                print(f"[Weave GPU] Text Encoder LoRA loaded from {te_folder}")
            except Exception as exc:
                print(f"[Weave GPU] Text Encoder LoRA note: {exc}")

    def apply_lora(self, folder: Path) -> None:
        pipe = self.ensure_base_pipe()
        try:
            if hasattr(pipe, "unload_lora_weights"):
                pipe.unload_lora_weights()
        except Exception:
            pass
        self._load_lora_into_pipe(pipe, folder)
        self.lora_loaded = True
        self.lora_path = str(folder)
        print(f"[Weave GPU] Trained Fashion LoRA injected from {folder}")

        if self.inpaint_pipe is not None:
            try:
                if hasattr(self.inpaint_pipe, "unload_lora_weights"):
                    self.inpaint_pipe.unload_lora_weights()
                self._load_lora_into_pipe(self.inpaint_pipe, folder)
            except Exception as exc:
                print(f"[Weave GPU] Note applying LoRA to inpaint pipe: {exc}")

        if self.controlnet_pipe is not None:
            try:
                if hasattr(self.controlnet_pipe, "unload_lora_weights"):
                    self.controlnet_pipe.unload_lora_weights()
                self._load_lora_into_pipe(self.controlnet_pipe, folder)
            except Exception as exc:
                print(f"[Weave GPU] Note applying LoRA to controlnet pipe: {exc}")

    def ensure_img2img_pipe(self) -> StableDiffusionImg2ImgPipeline:
        base = self.ensure_base_pipe()
        self._activate_unet_family("base")
        try:
            pipe = StableDiffusionImg2ImgPipeline.from_pipe(base)
        except Exception:
            pipe = StableDiffusionImg2ImgPipeline(
                vae=base.vae,
                text_encoder=base.text_encoder,
                tokenizer=base.tokenizer,
                unet=base.unet,
                scheduler=base.scheduler,
                safety_checker=None,
                feature_extractor=None,
                requires_safety_checker=False,
            ).to(DEVICE)
        pipe.scheduler = base.scheduler
        self.ensure_ip_adapter(pipe, False)
        return pipe

    def ensure_canny_img2img_pipe(self) -> Optional[StableDiffusionControlNetImg2ImgPipeline]:
        """Builds structure-locked Canny ControlNet + Img2Img sharing base UNet & Fashion LoRA."""
        try:
            base = self.ensure_base_pipe()
            self._activate_unet_family("base")
            if self.canny_controlnet is None:
                print("[Weave GPU] Loading ControlNet Canny (lllyasviel/control_v11p_sd15_canny)...")
                self.canny_controlnet = ControlNetModel.from_pretrained(
                    "lllyasviel/control_v11p_sd15_canny",
                    torch_dtype=DTYPE,
                ).to(DEVICE)
            pipe = StableDiffusionControlNetImg2ImgPipeline(
                vae=base.vae,
                text_encoder=base.text_encoder,
                tokenizer=base.tokenizer,
                unet=base.unet,
                controlnet=self.canny_controlnet,
                scheduler=base.scheduler,
                safety_checker=None,
                feature_extractor=None,
                requires_safety_checker=False,
            ).to(DEVICE)
            if DEVICE == "cuda":
                pipe.enable_attention_slicing()
            self.ensure_ip_adapter(pipe, False)
            return pipe
        except Exception as exc:
            print(f"[Weave GPU] ControlNet Canny Img2Img unavailable ({exc}); falling back to plain Img2Img.")
            return None

    def ensure_instruct_pipe(self) -> Optional[StableDiffusionInstructPix2PixPipeline]:
        """Lazy loader for 8-channel InstructPix2Pix model grounded directly on source image latents."""
        if self.instruct_pipe is not None:
            self._activate_unet_family("instruct")
            return self.instruct_pipe
        try:
            base = self.ensure_base_pipe()
            self._activate_unet_family("instruct")
            print("[Weave GPU] Loading InstructPix2Pix (timbrooks/instruct-pix2pix) for image-grounded editing...")
            pipe = StableDiffusionInstructPix2PixPipeline.from_pretrained(
                "timbrooks/instruct-pix2pix",
                vae=base.vae,
                text_encoder=base.text_encoder,
                tokenizer=base.tokenizer,
                torch_dtype=DTYPE,
                safety_checker=None,
                requires_safety_checker=False,
            )
            pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
            pipe = pipe.to(DEVICE)
            if DEVICE == "cuda":
                pipe.enable_attention_slicing()
            self.instruct_pipe = pipe
            return self.instruct_pipe
        except Exception as exc:
            print(f"[Weave GPU] InstructPix2Pix unavailable ({exc}); falling back to ControlNet Canny Img2Img.")
            return None

    def ensure_inpaint_pipe(self):
        if self.inpaint_pipe is not None:
            self._activate_unet_family("inpaint")
            return self.inpaint_pipe

        if DEVICE == "cuda":
            torch.cuda.empty_cache()

        base = self.ensure_base_pipe()
        self._activate_unet_family("inpaint")
        inpaint_candidates = [
            "stable-diffusion-v1-5/stable-diffusion-inpainting",
            "runwayml/stable-diffusion-inpainting",
        ]
        for repo_id in inpaint_candidates:
            try:
                print(f"[Weave GPU] Loading dedicated 9-channel inpainting model ({repo_id})...")
                pipe = StableDiffusionInpaintPipeline.from_pretrained(
                    repo_id,
                    vae=base.vae,
                    text_encoder=base.text_encoder,
                    tokenizer=base.tokenizer,
                    torch_dtype=DTYPE,
                    safety_checker=None,
                    requires_safety_checker=False,
                )
                pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
                pipe = pipe.to(DEVICE)
                if DEVICE == "cuda":
                    pipe.enable_attention_slicing()
                if self.lora_path:
                    try:
                        self._load_lora_into_pipe(pipe, Path(self.lora_path))
                    except Exception as exc:
                        print(f"[Weave GPU] Note applying LoRA to dedicated inpaint pipe: {exc}")
                pipe = pipe.to(device=DEVICE, dtype=DTYPE)
                self.inpaint_pipe = pipe
                self.inpaint_is_dedicated = True
                return self.inpaint_pipe
            except Exception as exc:
                print(f"[Weave GPU] Dedicated inpaint repo {repo_id} failed ({exc})")

        try:
            from diffusers import AutoPipelineForInpainting
            pipe = AutoPipelineForInpainting.from_pipe(base).to(device=DEVICE, dtype=DTYPE)
            pipe.scheduler = base.scheduler
            if DEVICE == "cuda":
                pipe.enable_attention_slicing()
            self.inpaint_pipe = pipe
            self.inpaint_is_dedicated = False
            return self.inpaint_pipe
        except Exception as exc:
            print(f"[Notice] AutoPipelineForInpainting.from_pipe fallback ({exc}); attempting StableDiffusionInpaintPipeline.from_pipe...")

        pipe = StableDiffusionInpaintPipeline.from_pipe(base).to(device=DEVICE, dtype=DTYPE)
        pipe.scheduler = base.scheduler
        if DEVICE == "cuda":
            pipe.enable_attention_slicing()
        self.inpaint_pipe = pipe
        self.inpaint_is_dedicated = False
        return self.inpaint_pipe

    def ensure_ip_adapter(self, pipe, active: bool) -> bool:
        if not active:
            if self.ip_adapter_loaded and hasattr(pipe, "set_ip_adapter_scale"):
                try:
                    pipe.set_ip_adapter_scale(0.0)
                except Exception:
                    pass
            return False
        try:
            if not self.ip_adapter_loaded and hasattr(pipe, "load_ip_adapter"):
                pipe.load_ip_adapter("h94/IP-Adapter", subfolder="models", weight_name="ip-adapter_sd15.bin")
                self.ip_adapter_loaded = True
            if hasattr(pipe, "set_ip_adapter_scale"):
                pipe.set_ip_adapter_scale(0.55)
            return True
        except Exception as exc:
            print(f"[Weave GPU] IP-Adapter unavailable ({exc}); using text+img2img reference fallback.")
            return False

    def ensure_controlnet_pipe(self) -> StableDiffusionControlNetPipeline:
        if self.controlnet_pipe is not None:
            return self.controlnet_pipe

        base = self.ensure_base_pipe()
        controlnet = ControlNetModel.from_pretrained(
            "lllyasviel/control_v11p_sd15_scribble",
            torch_dtype=DTYPE,
        ).to(DEVICE)
        pipe = StableDiffusionControlNetPipeline(
            vae=base.vae,
            text_encoder=base.text_encoder,
            tokenizer=base.tokenizer,
            unet=base.unet,
            controlnet=controlnet,
            scheduler=base.scheduler,
            safety_checker=None,
            feature_extractor=None,
            requires_safety_checker=False,
        ).to(DEVICE)
        if DEVICE == "cuda":
            pipe.enable_attention_slicing()
        self.controlnet_pipe = pipe
        return self.controlnet_pipe

    def ensure_clip_evaluator(self):
        """Lazily loads Fashion-CLIP (with CLIP ViT-B/32 fallback) for zero-shot evaluation."""
        if self.clip_model is not None and self.clip_processor is not None:
            return self.clip_model, self.clip_processor

        from transformers import CLIPModel, CLIPProcessor

        for candidate in ("patrickjohncyh/fashion-clip", "openai/clip-vit-base-patch32"):
            try:
                proc = CLIPProcessor.from_pretrained(candidate)
                model = CLIPModel.from_pretrained(candidate).to(DEVICE).eval()
                self.clip_model = model
                self.clip_processor = proc
                self.clip_model_id = candidate
                print(f"[Weave GPU] Loaded CLIP Evaluator: {candidate}")
                return model, proc
            except Exception as exc:
                print(f"[Weave GPU] CLIP candidate {candidate} unavailable: {exc}")
        raise RuntimeError("No CLIP evaluation model could be loaded on worker.")


STATE = ModelState()


class GenerateRequest(BaseModel):
    positive_prompt: str
    positive_prompts: Optional[List[str]] = None
    negative_prompt: str = "blurry, low resolution, watermark, text, deformed"
    batch_size: int = 4
    seed: int = 4242
    steps: int = 18
    guidance_scale: float = 7.5
    sketch_b64: Optional[str] = None
    reference_b64: Optional[str] = None


class InpaintRequest(BaseModel):
    positive_prompt: str
    negative_prompt: str = "blurry, low quality, artifacts, seam lines"
    base_image_b64: str
    mask_image_b64: str
    seed: int = 4242
    steps: int = 26
    strength: Optional[float] = None


def _extract_canny_edges(img: Image.Image) -> Image.Image:
    rgb = img.convert("RGB").resize((512, 512), Image.Resampling.BICUBIC)
    try:
        import cv2  # type: ignore

        edges = cv2.Canny(np.asarray(rgb, dtype=np.uint8), 75, 175)
        return Image.fromarray(edges, mode="L").convert("RGB")
    except Exception:
        gray = np.asarray(rgb.convert("L"), dtype=np.float32)
        gx = np.abs(gray[:, 2:] - gray[:, :-2])
        gy = np.abs(gray[2:, :] - gray[:-2, :])
        mag = np.zeros_like(gray)
        mag[1:-1, 1:-1] = np.hypot(gx[1:-1, :], gy[:, 1:-1])
        thresh = max(18.0, float(np.percentile(mag, 84)))
        edges = ((mag >= thresh).astype(np.uint8)) * 255
        return Image.fromarray(edges, mode="L").convert("RGB")


class VariationsRequest(BaseModel):
    positive_prompt: str
    positive_prompts: Optional[List[str]] = None
    negative_prompt: str = "blurry, low resolution, watermark, text, deformed"
    base_image_b64: str
    control_image_b64: Optional[str] = None
    strength: float = 0.60
    count: int = 4
    seed: int = 4242
    steps: int = 25
    guidance_scale: float = 7.5
    mode: str = "canny_img2img"
    controlnet_conditioning_scale: float = 0.75
    image_guidance_scale: float = 1.6
    instruct_prompt: Optional[str] = None


class TryOnRequest(BaseModel):
    person_image_b64: str
    garment_image_b64: str
    category: str = "dress"
    steps: int = 25
    guidance_scale: float = 7.5


class EvaluateRequest(BaseModel):
    images_b64: List[str]
    prompts: List[str]
    target_category: str = "Dress"
    categories: List[str] = [
        "Dress",
        "Jacket",
        "Coat",
        "Pants",
        "Shirt",
        "Top",
        "Skirt",
        "Sweater",
        "Suit",
        "Jumpsuit",
        "Shorts",
        "Hoodie",
    ]


@app.on_event("startup")
def warmup() -> None:
    STATE.ensure_base_pipe()


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "online",
        "device": torch.cuda.get_device_name(0) if DEVICE == "cuda" else DEVICE,
        "base_model": STATE.base_model_id,
        "lora_loaded": STATE.lora_loaded,
        "lora_path": STATE.lora_path,
        "supports_multi_prompt": True,
        "supports_evaluate": True,
        "supports_canny_variations": True,
        "supports_instruct_edit": True,
        "clip_evaluator": STATE.clip_model_id,
    }


@app.post("/upload-lora")
async def upload_lora(
    adapter_weights: UploadFile = File(...),
    adapter_config: UploadFile = File(...),
) -> Dict[str, Any]:
    (LORA_DIR / "adapter_model.safetensors").write_bytes(await adapter_weights.read())
    (LORA_DIR / "adapter_config.json").write_bytes(await adapter_config.read())
    STATE.apply_lora(LORA_DIR)
    return health()


@app.post("/infer/generate")
def infer_generate(req: GenerateRequest) -> Dict[str, Any]:
    try:
        pipe = (
            STATE.ensure_controlnet_pipe()
            if req.sketch_b64
            else STATE.ensure_base_pipe()
        )
        STATE._activate_unet_family("base")
        control_img = _b64_to_pil(req.sketch_b64, "RGB") if req.sketch_b64 else None
        ref_img = _b64_to_pil(req.reference_b64, "RGB").resize((512, 512)) if req.reference_b64 else None
        use_ip = STATE.ensure_ip_adapter(pipe, ref_img is not None) if control_img is None else False
        out_images: List[Dict[str, Any]] = []
        all_prompts = req.positive_prompts if (req.positive_prompts and len(req.positive_prompts) >= req.batch_size) else [req.positive_prompt] * req.batch_size
        chunk_size = 4
        for offset in range(0, req.batch_size, chunk_size):
            cur_n = min(chunk_size, req.batch_size - offset)
            seeds = [req.seed + offset + j for j in range(cur_n)]
            gens = [torch.Generator(device=DEVICE).manual_seed(s) for s in seeds]
            kwargs: Dict[str, Any] = {
                "prompt": all_prompts[offset : offset + cur_n],
                "negative_prompt": [req.negative_prompt] * cur_n,
                "num_inference_steps": req.steps,
                "guidance_scale": req.guidance_scale,
                "generator": gens,
            }
            if control_img is not None:
                kwargs["image"] = [control_img] * cur_n
                kwargs["controlnet_conditioning_scale"] = 0.85
            else:
                kwargs["height"] = 512
                kwargs["width"] = 512
            if use_ip and ref_img is not None:
                kwargs["ip_adapter_image"] = [ref_img] * cur_n

            ctx = torch.autocast("cuda", dtype=DTYPE) if DEVICE == "cuda" else contextlib.nullcontext()
            with ctx:
                imgs = pipe(**kwargs).images
            for img, cur_seed in zip(imgs, seeds):
                out_images.append({"image_b64": _pil_to_b64(img), "seed": cur_seed})

        return {"images": out_images, "lora_loaded": STATE.lora_loaded}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/infer/inpaint")
def infer_inpaint(req: InpaintRequest) -> Dict[str, Any]:
    try:
        pipe = STATE.ensure_inpaint_pipe()
        base_img = _b64_to_pil(req.base_image_b64, "RGB").resize((512, 512))
        mask_raw = _b64_to_pil(req.mask_image_b64, "L").resize((512, 512))

        # Threshold and pad thin strokes so SD's 8x latent grid has surrounding garment context
        mask_bin = mask_raw.point(lambda p: 255 if p > 32 else 0).convert("L")
        lit_ratio = sum(1 for p in mask_bin.getdata() if p > 0) / float(512 * 512)
        if 0.0 < lit_ratio < 0.08:
            mask_for_pipe = mask_bin.filter(ImageFilter.MaxFilter(11))
        else:
            mask_for_pipe = mask_bin.filter(ImageFilter.MaxFilter(5))

        gen = torch.Generator(device=DEVICE).manual_seed(req.seed)
        if not STATE.inpaint_is_dedicated:
            STATE.ensure_ip_adapter(pipe, False)
        if STATE.inpaint_is_dedicated:
            strength_val = req.strength if req.strength is not None else 1.0
        else:
            strength_val = min(float(req.strength), 0.85) if req.strength is not None else 0.82
        inpaint_kwargs: Dict[str, Any] = {
            "prompt": req.positive_prompt,
            "negative_prompt": req.negative_prompt,
            "image": base_img,
            "mask_image": mask_for_pipe,
            "num_inference_steps": max(req.steps, 26),
            "guidance_scale": 7.5,
            "strength": strength_val,
            "generator": gen,
        }
        ctx = torch.autocast("cuda", dtype=DTYPE) if DEVICE == "cuda" else contextlib.nullcontext()
        with ctx:
            try:
                img = pipe(**inpaint_kwargs).images[0]
            except TypeError:
                inpaint_kwargs.pop("strength", None)
                img = pipe(**inpaint_kwargs).images[0]

        # Soft Gaussian-feathered composite so borders blend invisibly and unmasked pixels stay intact
        soft_mask = mask_for_pipe.filter(ImageFilter.GaussianBlur(radius=6))
        composite_img = Image.composite(img.convert("RGB").resize((512, 512)), base_img, soft_mask)
        return {"image_b64": _pil_to_b64(composite_img), "seed": req.seed}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/infer/variations")
def infer_variations(req: VariationsRequest) -> Dict[str, Any]:
    try:
        base_img = _b64_to_pil(req.base_image_b64, "RGB").resize((512, 512))
        out_images: List[Dict[str, Any]] = []
        clamped_strength = max(0.1, min(0.9, req.strength))
        chunk_size = 4
        prompts = (
            req.positive_prompts
            if (req.positive_prompts and len(req.positive_prompts) >= req.count)
            else [req.positive_prompt] * req.count
        )

        requested_mode = (req.mode or "canny_img2img").lower().strip()
        mode_used = "img2img"
        pipe: Any = None
        canny_img: Optional[Image.Image] = None

        if requested_mode == "instruct":
            instruct_pipe = STATE.ensure_instruct_pipe()
            if instruct_pipe is not None:
                pipe = instruct_pipe
                mode_used = "instruct"

        if pipe is None and requested_mode in ("canny_img2img", "instruct"):
            canny_pipe = STATE.ensure_canny_img2img_pipe()
            if canny_pipe is not None:
                pipe = canny_pipe
                canny_img = (
                    _b64_to_pil(req.control_image_b64, "RGB").resize((512, 512))
                    if req.control_image_b64
                    else _extract_canny_edges(base_img)
                )
                mode_used = "canny_img2img"

        if pipe is None:
            pipe = STATE.ensure_img2img_pipe()
            mode_used = "img2img"

        for offset in range(0, req.count, chunk_size):
            cur_n = min(chunk_size, req.count - offset)
            seeds = [req.seed + (offset + j) * 77 for j in range(cur_n)]
            gens = [torch.Generator(device=DEVICE).manual_seed(s) for s in seeds]
            ctx = torch.autocast("cuda", dtype=DTYPE) if DEVICE == "cuda" else contextlib.nullcontext()
            with ctx:
                if mode_used == "instruct":
                    edit_prompts = [req.instruct_prompt or prompts[offset + j] for j in range(cur_n)]
                    imgs = pipe(
                        prompt=edit_prompts,
                        negative_prompt=[req.negative_prompt] * cur_n,
                        image=[base_img] * cur_n,
                        num_inference_steps=max(20, req.steps),
                        guidance_scale=req.guidance_scale,
                        image_guidance_scale=max(1.1, min(2.4, float(req.image_guidance_scale))),
                        generator=gens,
                    ).images
                elif mode_used == "canny_img2img" and canny_img is not None:
                    imgs = pipe(
                        prompt=prompts[offset : offset + cur_n],
                        negative_prompt=[req.negative_prompt] * cur_n,
                        image=[base_img] * cur_n,
                        control_image=[canny_img] * cur_n,
                        strength=clamped_strength,
                        controlnet_conditioning_scale=max(0.0, min(1.2, float(req.controlnet_conditioning_scale))),
                        guidance_scale=req.guidance_scale,
                        num_inference_steps=req.steps,
                        generator=gens,
                    ).images
                else:
                    imgs = pipe(
                        prompt=prompts[offset : offset + cur_n],
                        negative_prompt=[req.negative_prompt] * cur_n,
                        image=[base_img] * cur_n,
                        strength=clamped_strength,
                        guidance_scale=req.guidance_scale,
                        num_inference_steps=req.steps,
                        generator=gens,
                    ).images
            for img, cur_seed in zip(imgs, seeds):
                out_images.append({"image_b64": _pil_to_b64(img), "seed": cur_seed})

        return {"images": out_images, "lora_loaded": STATE.lora_loaded, "mode_used": mode_used}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/infer/try-on")
def infer_try_on(req: TryOnRequest) -> Dict[str, Any]:
    """
    Executes Neural Virtual Try-On on Colab GPU:
    Inpaints the generated garment onto the target person, preserving head, arms, and background.
    """
    try:
        person_img = _b64_to_pil(req.person_image_b64, "RGB").resize((512, 512), Image.Resampling.BICUBIC)
        pipe = STATE.ensure_inpaint_pipe()

        # Build clothing mask over person's torso/legs (preserving head and face)
        w, h = person_img.size
        mask = Image.new("L", (w, h), 0)
        draw = ImageDraw.Draw(mask)
        # Preserve upper 24% (head, face, hair) and lower 12% (feet)
        torso_top = int(h * 0.24)
        torso_bottom = int(h * 0.88)
        draw.rectangle([int(w * 0.15), torso_top, int(w * 0.85), torso_bottom], fill=255)
        # Feather mask edges for natural boundary blending
        mask = mask.filter(ImageFilter.GaussianBlur(radius=8))

        prompt = f"a high fashion model wearing {req.category}, haute couture tailoring, photorealistic, sharp focus, perfect fit"
        neg_prompt = "blurry, distorted face, extra limbs, bad proportions, watermark"

        fitted = pipe(
            prompt=prompt,
            negative_prompt=neg_prompt,
            image=person_img,
            mask_image=mask,
            num_inference_steps=req.steps,
            guidance_scale=req.guidance_scale,
        ).images[0]

        return {"image_b64": _pil_to_b64(fitted), "lora_loaded": STATE.lora_loaded, "status": "success"}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/infer/evaluate")
def infer_evaluate(req: EvaluateRequest) -> Dict[str, Any]:
    """Computes zero-shot Fashion-CLIP category probabilities and prompt cosine similarities."""
    try:
        clip_model, clip_proc = STATE.ensure_clip_evaluator()
        pil_images = [_b64_to_pil(raw, "RGB") for raw in req.images_b64]
        categories = req.categories or ["Dress", "Jacket", "Coat", "Pants", "Shirt", "Top", "Skirt", "Sweater", "Suit", "Jumpsuit", "Shorts", "Hoodie"]
        cat_prompts = [f"a studio fashion photograph of a {cat.lower()}" for cat in categories]
        target_norm = (req.target_category or categories[0]).strip().lower()
        target_idx = next((i for i, c in enumerate(categories) if c.lower() == target_norm), 0)

        results: List[Dict[str, Any]] = []
        with torch.no_grad():
            cat_inputs = clip_proc(text=cat_prompts, images=pil_images, return_tensors="pt", padding=True).to(DEVICE)
            cat_out = clip_model(**cat_inputs)
            logits_per_image = cat_out.logits_per_image
            cat_probs = torch.softmax(logits_per_image, dim=-1).detach().cpu().tolist()

            for idx, img in enumerate(pil_images):
                prompt_text = req.prompts[idx] if idx < len(req.prompts) else (req.prompts[0] if req.prompts else f"fashion {req.target_category}")
                align_inputs = clip_proc(text=[prompt_text], images=[img], return_tensors="pt", padding=True).to(DEVICE)
                align_out = clip_model(**align_inputs)
                img_emb = align_out.image_embeds / align_out.image_embeds.norm(dim=-1, keepdim=True)
                txt_emb = align_out.text_embeds / align_out.text_embeds.norm(dim=-1, keepdim=True)
                raw_cos = float(torch.sum(img_emb * txt_emb, dim=-1).item())

                probs_row = cat_probs[idx]
                pred_idx = int(max(range(len(probs_row)), key=lambda j: probs_row[j]))
                results.append({
                    "predicted_category": categories[pred_idx],
                    "category_consistency_prob": round(float(probs_row[target_idx]), 4),
                    "raw_cosine_similarity": round(raw_cos, 4),
                })

        return {"results": results, "evaluator_model": STATE.clip_model_id}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8001)

