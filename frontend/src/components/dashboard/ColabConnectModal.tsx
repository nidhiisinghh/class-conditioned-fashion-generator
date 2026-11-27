"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Cloud,
  Copy,
  Link2,
  Loader2,
  PlugZap,
  Unlink,
  X,
} from "lucide-react";
import { AtelierButton } from "@/components/ui/AtelierButton";
import { HealthStatus } from "@/types";

export const COLAB_SINGLE_CELL_CODE = `!fuser -k 8001/tcp || true
!pkill -9 -f uvicorn || true
!pkill -9 -f cloudflared || true
!pip install -q diffusers transformers accelerate peft safetensors python-multipart
!wget -q -O /usr/local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 && chmod +x /usr/local/bin/cloudflared

import base64, contextlib, io, re, subprocess, threading, time
from pathlib import Path
from typing import List, Optional
import torch, uvicorn
from PIL import Image, ImageDraw, ImageFilter
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from diffusers import (
    ControlNetModel, DPMSolverMultistepScheduler,
    StableDiffusionControlNetPipeline, StableDiffusionImg2ImgPipeline,
    StableDiffusionInpaintPipeline, StableDiffusionPipeline,
)

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
DTYPE = torch.float16 if DEVICE == "cuda" else torch.float32
LORA_DIR = Path("/content/weave_lora"); LORA_DIR.mkdir(parents=True, exist_ok=True)
BASE_ID = "stable-diffusion-v1-5/stable-diffusion-v1-5"

def _to_b64(img):
    b = io.BytesIO(); img.save(b, format="PNG")
    return base64.b64encode(b.getvalue()).decode("utf-8")

def _to_pil(raw, mode="RGB"):
    img = Image.open(io.BytesIO(base64.b64decode(raw))); img.load()
    return img.convert(mode)

print(f"[1/3] Loading Stable Diffusion 1.5 on {DEVICE} (first run takes ~60s)...", flush=True)
base_pipe = StableDiffusionPipeline.from_pretrained(
    BASE_ID, torch_dtype=DTYPE, safety_checker=None, requires_safety_checker=False
).to(DEVICE)
base_pipe.scheduler = DPMSolverMultistepScheduler.from_config(base_pipe.scheduler.config)
if DEVICE == "cuda": base_pipe.enable_attention_slicing()

state = {"lora_loaded": False, "lora_path": None, "inpaint": None, "inpaint_dedicated": False, "controlnet": None, "ip_loaded": False, "clip": None, "clip_proc": None, "clip_id": None}
CATEGORIES = ["Dress", "Jacket", "Coat", "Pants", "Shirt", "Top", "Skirt", "Sweater", "Suit", "Jumpsuit", "Shorts", "Hoodie"]
for cand in [LORA_DIR, Path("/content/drive/MyDrive/weave/checkpoints/final_fashion_lora"), Path("/content/drive/MyDrive/weave/checkpoints/fashion_lora/final_fashion_lora")]:
    if (cand / "adapter_model.safetensors").exists():
        base_pipe.load_lora_weights(str(cand))
        state["lora_loaded"] = True; state["lora_path"] = str(cand)
        print("Loaded Fashion LoRA from:", cand); break

def _get_clip():
    if state["clip"] is not None: return state["clip"], state["clip_proc"]
    from transformers import CLIPModel, CLIPProcessor
    for cid in ("patrickjohncyh/fashion-clip", "openai/clip-vit-base-patch32"):
        try:
            proc = CLIPProcessor.from_pretrained(cid)
            mod = CLIPModel.from_pretrained(cid).to(DEVICE).eval()
            state["clip"], state["clip_proc"], state["clip_id"] = mod, proc, cid
            return mod, proc
        except Exception: continue
    raise RuntimeError("CLIP evaluator unavailable")

gpu_app = FastAPI()
gpu_app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

class GenReq(BaseModel):
    positive_prompt: str; positive_prompts: Optional[List[str]] = None; negative_prompt: str = ""; batch_size: int = 4; seed: int = 42
    steps: int = 18; guidance_scale: float = 7.5; sketch_b64: Optional[str] = None; reference_b64: Optional[str] = None
class InpReq(BaseModel):
    positive_prompt: str; negative_prompt: str = ""; base_image_b64: str; mask_image_b64: str; seed: int = 42; steps: int = 26; strength: Optional[float] = None
class VarReq(BaseModel):
    positive_prompt: str; negative_prompt: str = ""; base_image_b64: str; strength: float = 0.35; count: int = 4; seed: int = 42; steps: int = 18; guidance_scale: float = 7.5
class TryReq(BaseModel):
    person_image_b64: str; garment_image_b64: str; category: str = "dress"; steps: int = 25; guidance_scale: float = 7.5
class EvalReq(BaseModel):
    images_b64: List[str]; prompts: List[str]; target_category: str = "Dress"; categories: List[str] = CATEGORIES

@gpu_app.get("/health")
def health():
    return {"status": "online", "device": torch.cuda.get_device_name(0) if DEVICE == "cuda" else DEVICE, "base_model": BASE_ID, "lora_loaded": state["lora_loaded"], "lora_path": state["lora_path"], "supports_multi_prompt": True, "supports_evaluate": True}

@gpu_app.post("/upload-lora")
async def upload_lora(adapter_weights: UploadFile = File(...), adapter_config: UploadFile = File(...)):
    (LORA_DIR / "adapter_model.safetensors").write_bytes(await adapter_weights.read())
    (LORA_DIR / "adapter_config.json").write_bytes(await adapter_config.read())
    if hasattr(base_pipe, "unload_lora_weights"):
        try: base_pipe.unload_lora_weights()
        except Exception: pass
    base_pipe.load_lora_weights(str(LORA_DIR))
    state["lora_loaded"] = True; state["lora_path"] = str(LORA_DIR)
    return health()

def _ensure_inpaint():
    if state.get("inpaint") is not None:
        return state["inpaint"]
    if DEVICE == "cuda": torch.cuda.empty_cache()
    for repo_id in ("stable-diffusion-v1-5/stable-diffusion-inpainting", "runwayml/stable-diffusion-inpainting"):
        try:
            ip = StableDiffusionInpaintPipeline.from_pretrained(
                repo_id,
                vae=base_pipe.vae,
                text_encoder=base_pipe.text_encoder,
                tokenizer=base_pipe.tokenizer,
                torch_dtype=DTYPE,
                safety_checker=None,
                requires_safety_checker=False,
            ).to(DEVICE)
            ip.scheduler = DPMSolverMultistepScheduler.from_config(ip.scheduler.config)
            if DEVICE == "cuda": ip.enable_attention_slicing()
            if state["lora_path"]:
                try: ip.load_lora_weights(state["lora_path"])
                except Exception: pass
            ip = ip.to(device=DEVICE, dtype=DTYPE)
            state["inpaint"] = ip; state["inpaint_dedicated"] = True
            return ip
        except Exception:
            continue
    from diffusers import AutoPipelineForInpainting
    ip = AutoPipelineForInpainting.from_pipe(base_pipe).to(device=DEVICE, dtype=DTYPE)
    ip.scheduler = base_pipe.scheduler
    state["inpaint"] = ip; state["inpaint_dedicated"] = False
    return ip

@gpu_app.post("/infer/generate")
def infer_generate(req: GenReq):
    pipe, ctrl = base_pipe, None
    if req.sketch_b64:
        if state["controlnet"] is None:
            cn = ControlNetModel.from_pretrained("lllyasviel/control_v11p_sd15_scribble", torch_dtype=DTYPE).to(DEVICE)
            state["controlnet"] = StableDiffusionControlNetPipeline(vae=base_pipe.vae, text_encoder=base_pipe.text_encoder, tokenizer=base_pipe.tokenizer, unet=base_pipe.unet, controlnet=cn, scheduler=base_pipe.scheduler, safety_checker=None, feature_extractor=None, requires_safety_checker=False).to(DEVICE)
        pipe = state["controlnet"]; ctrl = _to_pil(req.sketch_b64, "RGB")
    ref_img = _to_pil(req.reference_b64, "RGB").resize((512,512)) if req.reference_b64 else None
    use_ip = False
    if ref_img is not None and ctrl is None:
        try:
            if not state["ip_loaded"] and hasattr(pipe, "load_ip_adapter"):
                pipe.load_ip_adapter("h94/IP-Adapter", subfolder="models", weight_name="ip-adapter_sd15.bin")
                state["ip_loaded"] = True
            if hasattr(pipe, "set_ip_adapter_scale"):
                pipe.set_ip_adapter_scale(0.55); use_ip = True
        except Exception:
            use_ip = False
    elif state["ip_loaded"] and hasattr(pipe, "set_ip_adapter_scale"):
        try: pipe.set_ip_adapter_scale(0.0)
        except Exception: pass
    imgs = []
    prompts = req.positive_prompts if (req.positive_prompts and len(req.positive_prompts) >= req.batch_size) else [req.positive_prompt] * req.batch_size
    for offset in range(0, req.batch_size, 4):
        n = min(4, req.batch_size - offset)
        seeds = [req.seed + offset + j for j in range(n)]
        gens = [torch.Generator(device=DEVICE).manual_seed(s) for s in seeds]
        kw = {"prompt": prompts[offset : offset + n], "negative_prompt": [req.negative_prompt] * n, "num_inference_steps": req.steps, "guidance_scale": req.guidance_scale, "generator": gens}
        if ctrl is not None: kw["image"] = [ctrl] * n; kw["controlnet_conditioning_scale"] = 0.85
        else: kw["height"] = 512; kw["width"] = 512
        if use_ip and ref_img is not None: kw["ip_adapter_image"] = [ref_img] * n
        ctx = torch.autocast("cuda", dtype=DTYPE) if DEVICE == "cuda" else contextlib.nullcontext()
        with ctx:
            out_imgs = pipe(**kw).images
        for img, s in zip(out_imgs, seeds):
            imgs.append({"image_b64": _to_b64(img), "seed": s})
    return {"images": imgs, "lora_loaded": state["lora_loaded"]}

@gpu_app.post("/infer/inpaint")
def infer_inpaint(req: InpReq):
    vp = _ensure_inpaint()
    if not state["inpaint_dedicated"] and state["ip_loaded"] and hasattr(vp, "set_ip_adapter_scale"):
        try: vp.set_ip_adapter_scale(0.0)
        except Exception: pass
    base_img = _to_pil(req.base_image_b64).resize((512,512))
    mask_raw = _to_pil(req.mask_image_b64, "L").resize((512,512))
    mask_bin = mask_raw.point(lambda p: 255 if p > 32 else 0).convert("L")
    lit_ratio = sum(1 for p in mask_bin.getdata() if p > 0) / float(512 * 512)
    mask_for_pipe = mask_bin.filter(ImageFilter.MaxFilter(11 if 0.0 < lit_ratio < 0.08 else 5))
    gen = torch.Generator(device=DEVICE).manual_seed(req.seed)
    if state["inpaint_dedicated"]:
        strength_val = req.strength if req.strength is not None else 1.0
    else:
        strength_val = min(float(req.strength), 0.85) if req.strength is not None else 0.82
    ctx = torch.autocast("cuda", dtype=DTYPE) if DEVICE == "cuda" else contextlib.nullcontext()
    with ctx:
        try:
            edited = vp(prompt=req.positive_prompt, negative_prompt=req.negative_prompt, image=base_img, mask_image=mask_for_pipe, num_inference_steps=max(req.steps, 26), guidance_scale=7.5, strength=strength_val, generator=gen).images[0]
        except TypeError:
            edited = vp(prompt=req.positive_prompt, negative_prompt=req.negative_prompt, image=base_img, mask_image=mask_for_pipe, num_inference_steps=max(req.steps, 26), guidance_scale=7.5, generator=gen).images[0]
    soft_mask = mask_for_pipe.filter(ImageFilter.GaussianBlur(radius=6))
    return {"image_b64": _to_b64(Image.composite(edited.convert("RGB").resize((512,512)), base_img, soft_mask)), "seed": req.seed}

@gpu_app.post("/infer/variations")
def infer_variations(req: VarReq):
    if state.get("img2img") is None:
        try:
            state["img2img"] = StableDiffusionImg2ImgPipeline.from_pipe(base_pipe)
        except Exception:
            state["img2img"] = StableDiffusionImg2ImgPipeline(vae=base_pipe.vae, text_encoder=base_pipe.text_encoder, tokenizer=base_pipe.tokenizer, unet=base_pipe.unet, scheduler=base_pipe.scheduler, safety_checker=None, feature_extractor=None, requires_safety_checker=False).to(device=DEVICE, dtype=DTYPE)
    vp = state["img2img"]
    if state["ip_loaded"] and hasattr(vp, "set_ip_adapter_scale"):
        try: vp.set_ip_adapter_scale(0.0)
        except Exception: pass
    base_img = _to_pil(req.base_image_b64).resize((512,512)); imgs = []
    strength = max(0.1, min(0.9, req.strength))
    ctx = torch.autocast("cuda", dtype=DTYPE) if DEVICE == "cuda" else contextlib.nullcontext()
    for offset in range(0, req.count, 4):
        n = min(4, req.count - offset)
        seeds = [req.seed + (offset + j) * 77 for j in range(n)]
        gens = [torch.Generator(device=DEVICE).manual_seed(s) for s in seeds]
        with ctx:
            out_imgs = vp(prompt=[req.positive_prompt] * n, negative_prompt=[req.negative_prompt] * n, image=[base_img] * n, strength=strength, guidance_scale=req.guidance_scale, num_inference_steps=req.steps, generator=gens).images
        for img, s in zip(out_imgs, seeds):
            imgs.append({"image_b64": _to_b64(img), "seed": s})
    return {"images": imgs, "lora_loaded": state["lora_loaded"]}

@gpu_app.post("/infer/try-on")
def infer_try_on(req: TryReq):
    if state.get("inpaint") is None:
        try:
            from diffusers import AutoPipelineForInpainting
            state["inpaint"] = AutoPipelineForInpainting.from_pipe(base_pipe)
            state["inpaint"].scheduler = base_pipe.scheduler
        except Exception:
            state["inpaint"] = StableDiffusionImg2ImgPipeline(vae=base_pipe.vae, text_encoder=base_pipe.text_encoder, tokenizer=base_pipe.tokenizer, unet=base_pipe.unet, scheduler=DPMSolverMultistepScheduler.from_config(base_pipe.scheduler.config), safety_checker=None, feature_extractor=None, requires_safety_checker=False).to(DEVICE)
    vp = state["inpaint"]
    person_img = _to_pil(req.person_image_b64).resize((512,512))
    w, h = person_img.size
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    draw.rectangle([int(w * 0.15), int(h * 0.24), int(w * 0.85), int(h * 0.88)], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(radius=8))
    prompt = f"a high fashion model wearing {req.category}, haute couture tailoring, photorealistic, sharp focus"
    try:
        fitted = vp(prompt=prompt, negative_prompt="blurry, distorted, bad proportions", image=person_img, mask_image=mask, num_inference_steps=req.steps).images[0]
    except Exception:
        fitted = vp(prompt=prompt, negative_prompt="blurry, distorted", image=person_img, strength=0.88, guidance_scale=7.5, num_inference_steps=req.steps).images[0]
    return {"image_b64": _to_b64(fitted), "lora_loaded": state["lora_loaded"], "status": "success"}

@gpu_app.post("/infer/evaluate")
def infer_evaluate(req: EvalReq):
    mod, proc = _get_clip()
    pils = [_to_pil(r, "RGB") for r in req.images_b64]
    cats = req.categories or CATEGORIES
    cat_prompts = [f"a studio fashion photograph of a {c.lower()}" for c in cats]
    t_idx = next((i for i, c in enumerate(cats) if c.lower() == (req.target_category or cats[0]).strip().lower()), 0)
    res = []
    with torch.no_grad():
        c_in = proc(text=cat_prompts, images=pils, return_tensors="pt", padding=True).to(DEVICE)
        probs = torch.softmax(mod(**c_in).logits_per_image, dim=-1).detach().cpu().tolist()
        for idx, img in enumerate(pils):
            p_txt = req.prompts[idx] if idx < len(req.prompts) else (req.prompts[0] if req.prompts else f"fashion {req.target_category}")
            a_in = proc(text=[p_txt], images=[img], return_tensors="pt", padding=True).to(DEVICE)
            a_out = mod(**a_in)
            ie = a_out.image_embeds / a_out.image_embeds.norm(dim=-1, keepdim=True)
            te = a_out.text_embeds / a_out.text_embeds.norm(dim=-1, keepdim=True)
            cos = float(torch.sum(ie * te, dim=-1).item())
            row = probs[idx]; p_idx = max(range(len(row)), key=lambda j: row[j])
            res.append({"predicted_category": cats[p_idx], "category_consistency_prob": round(float(row[t_idx]), 4), "raw_cosine_similarity": round(cos, 4)})
    return {"results": res, "evaluator_model": state["clip_id"]}

print("[2/3] Starting GPU inference worker & opening tunnel...", flush=True)
threading.Thread(target=lambda: uvicorn.run(gpu_app, host="0.0.0.0", port=8001, log_level="warning"), daemon=True).start()
import urllib.request
for _ in range(30):
    try:
        with urllib.request.urlopen("http://127.0.0.1:8001/health", timeout=1) as _r:
            if _r.status == 200:
                break
    except Exception:
        time.sleep(0.5)
proc = subprocess.Popen(["cloudflared", "tunnel", "--url", "http://127.0.0.1:8001", "--no-autoupdate"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
printed_url = False
for line in proc.stdout:
    if not printed_url:
        m = re.search(r"https://[a-zA-Z0-9-]+\\.trycloudflare\\.com", line)
        if m:
            printed_url = True
            print("\\n====================================================", flush=True)
            print("[3/3] PASTE THIS URL INTO WEAVE STUDIO:", m.group(0), flush=True)
            print("====================================================\\n", flush=True)`;

interface ColabConnectModalProps {
  open: boolean;
  health: HealthStatus | null;
  onClose: () => void;
  onConnect: (url: string) => Promise<void>;
  onDisconnect: () => Promise<void>;
}

export const ColabConnectModal: React.FC<ColabConnectModalProps> = ({
  open,
  health,
  onClose,
  onConnect,
  onDisconnect,
}) => {
  const [urlInput, setUrlInput] = useState(
    health?.remote_inference_url || ""
  );
  const [copied, setCopied] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(COLAB_SINGLE_CELL_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setErrorMsg("Clipboard access denied — open ml/colab_inference_server.py to copy.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) return;
    setConnecting(true);
    setErrorMsg(null);
    try {
      await onConnect(cleaned);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not reach Colab GPU server. Make sure the cell is still running."
      );
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-xl rounded-3xl border border-atelier-border bg-luxury-card p-6 shadow-atelier-elevated space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-atelier-border-subtle pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-luxury-sidebar text-luxury-burgundy">
              <Cloud className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-luxury-espresso leading-none">
                Connect Trained Model (Colab GPU)
              </h2>
              <p className="text-xs text-luxury-cocoa mt-1">
                Runs your trained Fashion LoRA + Stable Diffusion 1.5 on free Colab T4 GPU
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-luxury-cocoa hover:bg-luxury-sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active connection status */}
        {health?.remote_connected && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-luxury-burgundy/35 bg-luxury-burgundy-soft px-4 py-3 text-xs">
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold text-luxury-espresso">
                Connected: {health.device}
              </p>
              <p className="text-luxury-cocoa truncate">
                {health.remote_inference_url} ·{" "}
                {health.remote_lora_loaded
                  ? "Fashion LoRA weights synced"
                  : "Base SD 1.5"}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await onDisconnect();
                setUrlInput("");
              }}
              className="inline-flex items-center gap-1 rounded-full border border-atelier-border bg-luxury-card px-3 py-1 font-medium text-luxury-burgundy hover:bg-luxury-sidebar"
            >
              <Unlink className="h-3 w-3" />
              Disconnect
            </button>
          </div>
        )}

        {/* Step 1: Copy Colab Code */}
        <div className="rounded-2xl border border-atelier-border bg-luxury-ivory p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy">
                Step 1 · Run on Google Colab (T4 GPU)
              </span>
              <p className="text-xs text-luxury-cocoa mt-0.5">
                Open Colab → Runtime → T4 GPU → paste this cell &amp; run (zero tokens or Drive setup needed).
              </p>
            </div>
            <AtelierButton
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopy}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 mr-1 text-luxury-burgundy" />
                  Copied Cell!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 mr-1" />
                  Copy Colab Cell
                </>
              )}
            </AtelierButton>
          </div>
        </div>

        {/* Step 2: Paste URL */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-luxury-burgundy">
              Step 2 · Paste Printed Tunnel Link
            </span>
            <p className="text-xs text-luxury-cocoa mt-0.5 mb-2">
              Colab will print a link ending in <code className="font-mono">.trycloudflare.com</code>. When you click Connect, Weave automatically uploads your local <code className="font-mono">final_fashion_lora</code> (12.8 MB) to Colab.
            </p>

            <div className="flex items-center gap-2 rounded-2xl border border-atelier-border bg-luxury-ivory px-3.5 py-2 focus-within:border-luxury-burgundy">
              <Link2 className="h-4 w-4 text-luxury-cocoa shrink-0" />
              <input
                type="url"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example-words.trycloudflare.com"
                className="flex-1 min-w-0 bg-transparent text-sm text-luxury-espresso placeholder:text-luxury-cocoa/60 focus:outline-none py-1"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-luxury-burgundy-soft px-3 py-2 text-xs text-luxury-burgundy">
              {errorMsg}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <AtelierButton type="button" variant="ghost" onClick={onClose}>
              Close
            </AtelierButton>
            <AtelierButton
              type="submit"
              variant="primary"
              disabled={!urlInput.trim() || connecting}
            >
              {connecting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Syncing Fashion LoRA...
                </>
              ) : (
                <>
                  <PlugZap className="h-4 w-4 mr-1.5" />
                  Connect &amp; Sync LoRA
                </>
              )}
            </AtelierButton>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

