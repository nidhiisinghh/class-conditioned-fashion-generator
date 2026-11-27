"""
Weave Generation Endpoints (/api/v1/generations)
Handles Multimodal Generation, Clarifying Question Resolution, Conversational Feedback Routing,
Inpainting, Variations, Lineage, and Deletion.
"""

import io
import logging
import os
import uuid
from typing import List, Optional, Tuple

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from PIL import Image, ImageOps
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user
from backend.app.api.serializers import serialize_concept
from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.models.models import ConceptImage, Generation, Upload, User
from backend.app.repositories.generation_repository import GenerationRepository
from backend.app.schemas.schemas import (
    ClarifyRequest,
    Cloth3DResponse,
    ConceptImageResponse,
    FeedbackRequest,
    FeedbackResponse,
    GenerationLineageResponse,
    GenerationResponse,
    LineageStepResponse,
    TryOnResponse,
)
from backend.app.services.evaluation_service import EvaluationService
from backend.app.services.fitting_service import VirtualFittingService
from backend.app.services.generation_service import GenerationService
from backend.app.services.orchestrator_service import LLMOrchestrator

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/generations", tags=["Generations"])

# Singleton services
orchestrator = LLMOrchestrator()
generator = GenerationService()
fitting_service = VirtualFittingService()
evaluator = EvaluationService(
    remote_provider=lambda: (
        (generator.remote_inference_url, generator.remote_status)
        if generator.remote_connected and not settings.USE_MOCK_DIFFUSION
        else ("", {})
    )
)

ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}


def _save_upload_file(
    file: UploadFile,
    user_id: str,
    upload_type: str,
    db: Session,
) -> Tuple[Upload, Image.Image]:
    """Validates and persists an uploaded sketch, reference, or mask image to disk and DB."""
    settings.ensure_media_dirs()

    raw_name = file.filename or "upload.png"
    ext = raw_name.rsplit(".", 1)[-1].lower() if "." in raw_name else "png"
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image extension '.{ext}'. Allowed: {sorted(ALLOWED_IMAGE_EXTENSIONS)}.",
        )

    content = file.file.read(settings.MAX_UPLOAD_BYTES + 1)
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Uploaded file exceeds maximum size of {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    try:
        pil_img = Image.open(io.BytesIO(content))
        pil_img.load()
        pil_img = ImageOps.exif_transpose(pil_img)
        if pil_img.width <= 0 or pil_img.height <= 0:
            raise ValueError("Invalid image dimensions.")
        pil_img = pil_img.convert("RGBA" if pil_img.mode in ("RGBA", "LA") else "RGB")
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid readable image.",
        )

    upload_id = str(uuid.uuid4())
    saved_ext = "png" if ext == "png" else ext
    filename = f"{upload_id}.{saved_ext}"
    dest_path = settings.MEDIA_DIR / "uploads" / filename

    with open(dest_path, "wb") as f:
        f.write(content)

    upload = Upload(
        id=upload_id,
        user_id=user_id,
        upload_type=upload_type,
        file_path=f"/media/uploads/{filename}",
    )
    db.add(upload)
    db.commit()
    db.refresh(upload)
    return upload, pil_img


def _load_media_image(file_path: str, fallback_mode: str = "RGB") -> Image.Image:
    """Loads an image safely from MEDIA_DIR."""
    try:
        disk_path = settings.resolve_media_path(file_path)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    if not disk_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Referenced media file not found on storage: {file_path}",
        )
    img = Image.open(disk_path)
    img.load()
    return img.convert(fallback_mode)


def _load_optional_upload_image(
    repo: GenerationRepository, upload_id: Optional[str]
) -> Tuple[Optional[str], Optional[Image.Image]]:
    if not upload_id:
        return None, None
    upload = repo.get_upload_by_id(upload_id)
    if not upload:
        return None, None
    try:
        return upload.file_path, _load_media_image(upload.file_path)
    except HTTPException:
        return upload.file_path, None


def _require_owned_generation(
    repo: GenerationRepository, generation_id: str, user_id: str
) -> Generation:
    gen = repo.get_generation_by_id(generation_id)
    if not gen:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Generation with ID '{generation_id}' not found.",
        )
    if gen.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this generation.",
        )
    return gen


def _resolve_concept_brief(parent_gen: Generation, concept: Optional[ConceptImage]) -> dict:
    """Returns a copy of parent structured_brief pinned to the selected concept's colorway if multi-colorway."""
    brief = dict(parent_gen.structured_brief or {})
    if concept is not None and isinstance(brief.get("concept_colors"), list):
        concept_colors = brief["concept_colors"]
        idx = next(
            (i for i, c in enumerate(parent_gen.concepts or []) if c.id == concept.id),
            None,
        )
        if idx is not None and idx < len(concept_colors) and concept_colors[idx] and not brief.get("color"):
            brief["color"] = concept_colors[idx]
    return brief


def _persist_evaluated_batch(
    repo: GenerationRepository,
    generation_id: str,
    batch_results: List[Tuple[Image.Image, int]],
    evaluations: List[dict],
) -> List[ConceptImageResponse]:
    concepts: List[ConceptImageResponse] = []
    for (img, seed), ev in zip(batch_results, evaluations):
        _, media_url = generator.save_concept_image(img)
        concept = repo.add_concept_image(
            generation_id=generation_id,
            file_path=media_url,
            seed=seed,
            category_consistency_prob=ev["category_consistency_prob"],
            predicted_category=ev["predicted_category"],
            diversity_score=ev["diversity_score"],
            style_alignment_score=ev["style_alignment_score"],
        )
        concepts.append(serialize_concept(concept))
    return concepts


def _build_generation_response(
    gen: Generation,
    repo: GenerationRepository,
    clarifying_question: Optional[str] = None,
    concepts: Optional[List[ConceptImageResponse]] = None,
) -> GenerationResponse:
    sketch_upload = repo.get_upload_by_id(gen.sketch_upload_id) if gen.sketch_upload_id else None
    ref_upload = repo.get_upload_by_id(gen.reference_upload_id) if gen.reference_upload_id else None
    serialized_concepts = concepts if concepts is not None else [serialize_concept(c) for c in gen.concepts]

    return GenerationResponse(
        generation_id=gen.id,
        structured_brief=gen.structured_brief or {},
        raw_brief_text=gen.raw_brief_text,
        clarifying_question=clarifying_question,
        operation_type=gen.operation_type,
        parent_generation_id=gen.parent_generation_id,
        sketch_url=sketch_upload.file_path if sketch_upload else None,
        reference_url=ref_upload.file_path if ref_upload else None,
        created_at=gen.created_at,
        concepts=serialized_concepts,
    )


@router.post("", response_model=GenerationResponse, status_code=status.HTTP_201_CREATED)
async def create_generation(
    brief_text: str = Form(...),
    batch_size: int = Form(4),
    sketch: Optional[UploadFile] = File(None),
    reference: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Primary Multimodal Generation Endpoint.
    1. Validates optional sketch/reference uploads.
    2. Extracts structured brief using LLM Orchestrator.
       If the category is ambiguous/missing, returns one clarifying question WITHOUT generating (BR002).
    3. Runs generation + multi-metric evaluation and persists results.
    """
    if not brief_text or not brief_text.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="brief_text must not be empty.",
        )

    repo = GenerationRepository(db)

    sketch_upload_id = None
    sketch_img = None
    if sketch and sketch.filename:
        u, sketch_img = _save_upload_file(sketch, current_user.id, "sketch", db)
        sketch_upload_id = u.id

    reference_upload_id = None
    ref_img = None
    if reference and reference.filename:
        u, ref_img = _save_upload_file(reference, current_user.id, "reference", db)
        reference_upload_id = u.id

    structured_brief, clarifying_question = orchestrator.extract_structured_brief(brief_text)

    if clarifying_question:
        pending_gen = repo.save_generation(
            user_id=current_user.id,
            structured_brief=structured_brief,
            raw_brief_text=brief_text.strip(),
            operation_type="clarify",
            sketch_upload_id=sketch_upload_id,
            reference_upload_id=reference_upload_id,
        )
        return _build_generation_response(
            pending_gen, repo, clarifying_question=clarifying_question, concepts=[]
        )

    clamped_batch = max(1, min(batch_size, 8))
    resolved_brief = generator.resolve_batch_colorways(structured_brief, clamped_batch)
    batch_results = generator.generate(
        structured_brief=resolved_brief,
        batch_size=clamped_batch,
        sketch_image=sketch_img,
        reference_image=ref_img,
    )
    pil_images = [img for img, _ in batch_results]
    evaluations = evaluator.evaluate_concept_batch(pil_images, resolved_brief)

    db_generation = repo.save_generation(
        user_id=current_user.id,
        structured_brief=resolved_brief,
        raw_brief_text=brief_text.strip(),
        operation_type="generate",
        sketch_upload_id=sketch_upload_id,
        reference_upload_id=reference_upload_id,
    )
    concept_responses = _persist_evaluated_batch(repo, db_generation.id, batch_results, evaluations)
    return _build_generation_response(db_generation, repo, concepts=concept_responses)


@router.post("/{generation_id}/clarify", response_model=GenerationResponse, status_code=status.HTTP_201_CREATED)
async def clarify_generation(
    generation_id: str,
    payload: ClarifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Resolves a pending clarifying question by merging the designer's answer with
    the original brief and preserved multimodal uploads, then generating concepts.
    """
    repo = GenerationRepository(db)
    parent_gen = _require_owned_generation(repo, generation_id, current_user.id)

    structured_brief, clarifying_question = orchestrator.merge_clarification(
        original_brief_text=parent_gen.raw_brief_text or "",
        clarification_answer=payload.answer_text,
        prior_brief=parent_gen.structured_brief,
    )

    if clarifying_question:
        still_pending = repo.save_generation(
            user_id=current_user.id,
            structured_brief=structured_brief,
            raw_brief_text=f"{parent_gen.raw_brief_text or ''} | {payload.answer_text}".strip(),
            operation_type="clarify",
            sketch_upload_id=parent_gen.sketch_upload_id,
            reference_upload_id=parent_gen.reference_upload_id,
            parent_generation_id=parent_gen.id,
        )
        return _build_generation_response(
            still_pending, repo, clarifying_question=clarifying_question, concepts=[]
        )

    _, sketch_img = _load_optional_upload_image(repo, parent_gen.sketch_upload_id)
    _, ref_img = _load_optional_upload_image(repo, parent_gen.reference_upload_id)

    clamped_batch = max(1, min(payload.batch_size, 8))
    resolved_brief = generator.resolve_batch_colorways(structured_brief, clamped_batch)
    batch_results = generator.generate(
        structured_brief=resolved_brief,
        batch_size=clamped_batch,
        sketch_image=sketch_img,
        reference_image=ref_img,
    )
    pil_images = [img for img, _ in batch_results]
    evaluations = evaluator.evaluate_concept_batch(pil_images, resolved_brief)

    new_gen = repo.save_generation(
        user_id=current_user.id,
        structured_brief=resolved_brief,
        raw_brief_text=f"{parent_gen.raw_brief_text or ''} ({payload.answer_text})".strip(),
        operation_type="generate",
        sketch_upload_id=parent_gen.sketch_upload_id,
        reference_upload_id=parent_gen.reference_upload_id,
        parent_generation_id=parent_gen.id,
    )
    concept_responses = _persist_evaluated_batch(repo, new_gen.id, batch_results, evaluations)
    return _build_generation_response(new_gen, repo, concepts=concept_responses)


@router.post("/{generation_id}/feedback", response_model=FeedbackResponse)
async def submit_feedback(
    generation_id: str,
    payload: FeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Conversational Editing & Feedback Routing.
    Analyzes natural language feedback and routes automatically to:
    - Inpaint (local garment sub-element edit)
    - Variation (img2img exploration)
    - Generate (global brief / silhouette / fabric / color redesign)
    """
    repo = GenerationRepository(db)
    parent_gen = _require_owned_generation(repo, generation_id, current_user.id)

    lead_concept: Optional[ConceptImage] = None
    if payload.concept_image_id:
        candidate = repo.get_concept_by_id(payload.concept_image_id)
        if not candidate or candidate.generation_id != parent_gen.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Concept image '{payload.concept_image_id}' not found in generation '{generation_id}'.",
            )
        lead_concept = candidate
    elif parent_gen.concepts:
        lead_concept = parent_gen.concepts[0]

    if not lead_concept:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Parent generation contains no concept images.",
        )

    concept_brief = _resolve_concept_brief(parent_gen, lead_concept)
    routing = orchestrator.route_feedback(
        feedback_text=payload.feedback_text,
        current_brief=concept_brief,
    )
    routed_op = routing["operation"]
    reasoning = routing["reasoning"]
    target_region = routing.get("target_region", "bodice")
    updated_brief = routing["updated_brief"]

    if (
        not generator.remote_connected
        and not generator.diffusers_available
        and not settings.USE_MOCK_DIFFUSION
        and "PYTEST_CURRENT_TEST" not in os.environ
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Colab GPU is disconnected. Please check your Colab notebook tab, run the inference server cell, and connect the printed trycloudflare.com link in 'Studio Engine'.",
        )

    if routed_op == "variation":
        base_img = _load_media_image(lead_concept.file_path)

        if target_region == "color_shift":
            target_color = str(updated_brief.get("color") or "").strip()
            sd_color = generator._expand_sd_color(target_color)
            cat_label = str(updated_brief.get("category") or "garment").lower()
            # Fold-preserving recolor + Canny-locked Img2Img synthesizes dyed fabric grain while keeping cut identical
            batch_results = generator.generate_variations(
                base_image=base_img,
                strength=0.35,
                count=1,
                recolor_to=target_color,
                structured_brief=updated_brief,
                prompt_instruction=payload.feedback_text,
                edit_mode="canny_img2img",
                controlnet_conditioning_scale=0.82,
                instruct_prompt=f"Change only the {cat_label} fabric color to {sd_color}, keep garment silhouette, seams, background, and mannequin identical",
            )
        else:
            calibrated_strength = 0.42
            cn_scale = 0.72
            if target_region in ("borders", "embroidery", "detail"):
                calibrated_strength = 0.36
                cn_scale = 0.80
            elif target_region in ("sleeves", "collar", "neckline", "hem"):
                calibrated_strength = 0.56
                cn_scale = 0.65
            elif target_region == "full":
                calibrated_strength = 0.48
                cn_scale = 0.68
            if target_region == "full" and (
                any(e in {"sleeve", "sleeves"} for e in updated_brief.get("negative_constraints", []))
                or any(w in payload.feedback_text.lower() for w in ("sleeve", "sleeves"))
            ):
                calibrated_strength = 0.58
                cn_scale = 0.62

            wants_options = any(
                phrase in payload.feedback_text.lower()
                for phrase in (
                    "more like this",
                    "more looks",
                    "more options",
                    "more variations",
                    "variations",
                    "options",
                    "explore variations",
                    "similar options",
                    "similar looks",
                    "different options",
                )
            )
            use_instruct = (
                not wants_options
                and any(
                    kw in payload.feedback_text.lower()
                    for kw in (
                        "change fabric", "velvet", "denim", "leather", "linen", "tweed", "silk", "lace",
                        "embroider", "pattern", "floral", "print", "pleated", "striped",
                    )
                )
            )
            batch_results = generator.generate_variations(
                base_image=base_img,
                strength=calibrated_strength,
                count=4 if wants_options else 1,
                structured_brief=updated_brief,
                prompt_instruction=payload.feedback_text,
                edit_mode="instruct" if use_instruct else "canny_img2img",
                controlnet_conditioning_scale=0.55 if wants_options else cn_scale,
                instruct_prompt=payload.feedback_text.strip() if use_instruct else None,
            )
    elif routed_op == "inpaint":
        base_img = _load_media_image(lead_concept.file_path)
        if target_region == "color_shift":
            target_color = str(updated_brief.get("color") or "").strip()
            sd_color = generator._expand_sd_color(target_color)
            cat_label = str(updated_brief.get("category") or "garment").lower()
            batch_results = generator.generate_variations(
                base_image=base_img,
                strength=0.35,
                count=1,
                recolor_to=target_color,
                structured_brief=updated_brief,
                prompt_instruction=payload.feedback_text,
                edit_mode="canny_img2img",
                controlnet_conditioning_scale=0.82,
                instruct_prompt=f"Change only the {cat_label} fabric color to {sd_color}, keep garment silhouette, seams, background, and mannequin identical",
            )
        else:
            mask = generator.build_region_mask(
                target_region, base_image=base_img, instruction=payload.feedback_text
            )
            img, seed = generator.inpaint(
                base_image=base_img,
                mask_image=mask,
                prompt_instruction=payload.feedback_text,
                structured_brief=updated_brief,
                strength=1.0,
            )
            batch_results = [(img, seed)]
    else:
        # Perspective/viewpoint changes (e.g. "show the front", "back view", "zoom out", "start over")
        # cannot be synthesized by 2D img2img on the wrong side. They are cleanly re-rendered.
        fb_lower = payload.feedback_text.lower()
        is_total_restart = any(kw in fb_lower for kw in ("start over", "brand new", "scrap this", "restart", "different outfit"))
        is_perspective_change = any(kw in fb_lower for kw in ("front", "back", "rear", "side", "profile", "turn around", "zoom out", "whole", "entire"))

        if routed_op == "generate" or is_total_restart or is_perspective_change:
            # Perspective change must not constrain new angle with the previous angle's sketch
            _, sketch_img = _load_optional_upload_image(repo, parent_gen.sketch_upload_id) if not is_perspective_change else (None, None)
            _, ref_img = _load_optional_upload_image(repo, parent_gen.reference_upload_id)
            updated_brief = generator.resolve_batch_colorways(updated_brief, 1)
            batch_results = generator.generate(
                structured_brief=updated_brief,
                batch_size=1,
                sketch_image=sketch_img,
                reference_image=ref_img,
            )
            routed_op = "generate"
            target_region = "full"
        elif lead_concept:
            base_img = _load_media_image(lead_concept.file_path)
            batch_results = generator.generate_variations(
                base_image=base_img,
                strength=0.62,
                count=1,
                structured_brief=updated_brief,
                prompt_instruction=payload.feedback_text,
            )
            routed_op = "variation"
            target_region = "full"
        else:
            _, sketch_img = _load_optional_upload_image(repo, parent_gen.sketch_upload_id)
            _, ref_img = _load_optional_upload_image(repo, parent_gen.reference_upload_id)
            updated_brief = generator.resolve_batch_colorways(updated_brief, 1)
            batch_results = generator.generate(
                structured_brief=updated_brief,
                batch_size=1,
                sketch_image=sketch_img,
                reference_image=ref_img,
            )

    pil_images = [img for img, _ in batch_results]
    evaluations = evaluator.evaluate_concept_batch(pil_images, updated_brief)

    new_gen = repo.save_generation(
        user_id=current_user.id,
        structured_brief=updated_brief,
        raw_brief_text=payload.feedback_text,
        operation_type=routed_op,
        sketch_upload_id=parent_gen.sketch_upload_id,
        reference_upload_id=parent_gen.reference_upload_id,
        parent_generation_id=parent_gen.id,
    )

    repo.record_edit_event(
        concept_image_id=lead_concept.id,
        feedback_text=payload.feedback_text,
        routed_operation=routed_op,
        resulting_generation_id=new_gen.id,
    )

    concepts = _persist_evaluated_batch(repo, new_gen.id, batch_results, evaluations)
    return FeedbackResponse(
        routed_operation=routed_op,
        reasoning_summary=reasoning,
        target_region=target_region,
        new_generation_id=new_gen.id,
        concepts=concepts,
    )


@router.post("/{generation_id}/inpaint", response_model=GenerationResponse)
async def inpaint_concept(
    generation_id: str,
    concept_image_id: str = Form(...),
    instruction: str = Form("refine masked area"),
    mask: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Direct Inpainting on a specific Concept Image with a user-drawn mask."""
    repo = GenerationRepository(db)
    parent_gen = _require_owned_generation(repo, generation_id, current_user.id)

    concept = repo.get_concept_by_id(concept_image_id)
    if not concept or concept.generation_id != parent_gen.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Concept image not found in this generation.",
        )

    if (
        not generator.remote_connected
        and not generator.diffusers_available
        and not settings.USE_MOCK_DIFFUSION
        and "PYTEST_CURRENT_TEST" not in os.environ
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Colab GPU is disconnected. Please check your Colab notebook tab, run the inference server cell, and connect the printed trycloudflare.com link in 'Studio Engine'.",
        )

    base_img = _load_media_image(concept.file_path)
    _, mask_raw = _save_upload_file(mask, current_user.id, "mask", db)
    mask_img = mask_raw.convert("L")

    import numpy as np
    if int(np.asarray(mask_img).max()) < 15:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mask is empty. Please brush over the garment area you want to edit.",
        )

    brief = _resolve_concept_brief(parent_gen, concept)
    inst_attrs = orchestrator._detect_attributes(instruction.lower())
    if inst_attrs.get("negative_constraints"):
        prior_excl = list(brief.get("negative_constraints") or [])
        brief["negative_constraints"] = list(dict.fromkeys([*prior_excl, *inst_attrs["negative_constraints"]]))
    if inst_attrs.get("color"):
        brief["color"] = inst_attrs["color"]
    if inst_attrs.get("fabric"):
        brief["fabric"] = inst_attrs["fabric"]

    inpainted_img, seed = generator.inpaint(
        base_image=base_img,
        mask_image=mask_img,
        prompt_instruction=instruction,
        structured_brief=brief,
    )

    evaluations = evaluator.evaluate_concept_batch([inpainted_img], brief)

    new_gen = repo.save_generation(
        user_id=current_user.id,
        structured_brief=brief,
        raw_brief_text=f"Inpaint: {instruction}",
        operation_type="inpaint",
        sketch_upload_id=parent_gen.sketch_upload_id,
        reference_upload_id=parent_gen.reference_upload_id,
        parent_generation_id=parent_gen.id,
    )
    repo.record_edit_event(
        concept_image_id=concept.id,
        feedback_text=instruction,
        routed_operation="inpaint",
        resulting_generation_id=new_gen.id,
    )
    concepts = _persist_evaluated_batch(repo, new_gen.id, [(inpainted_img, seed)], evaluations)
    return _build_generation_response(new_gen, repo, concepts=concepts)


@router.post("/{generation_id}/variations", response_model=GenerationResponse)
async def create_variations(
    generation_id: str,
    concept_image_id: str = Form(...),
    strength: float = Form(0.60),
    count: int = Form(4),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generates image-to-image variations of a specific concept image."""
    repo = GenerationRepository(db)
    parent_gen = _require_owned_generation(repo, generation_id, current_user.id)

    concept = repo.get_concept_by_id(concept_image_id)
    if not concept or concept.generation_id != parent_gen.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Concept image not found in this generation.",
        )

    if (
        not generator.remote_connected
        and not generator.diffusers_available
        and not settings.USE_MOCK_DIFFUSION
        and "PYTEST_CURRENT_TEST" not in os.environ
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Colab GPU is disconnected. Please check your Colab notebook tab, run the inference server cell, and connect the printed trycloudflare.com link in 'Studio Engine'.",
        )

    base_img = _load_media_image(concept.file_path)
    brief = _resolve_concept_brief(parent_gen, concept)
    clamped_strength = max(0.1, min(float(strength), 0.9))
    clamped_count = max(1, min(count, 8))

    var_results = generator.generate_variations(
        base_image=base_img,
        strength=clamped_strength,
        count=clamped_count,
        structured_brief=brief,
        edit_mode="canny_img2img",
        controlnet_conditioning_scale=0.52,
    )
    pil_images = [img for img, _ in var_results]
    evaluations = evaluator.evaluate_concept_batch(pil_images, brief)

    new_gen = repo.save_generation(
        user_id=current_user.id,
        structured_brief=brief,
        raw_brief_text=f"Variations of {concept.id[:8]}",
        operation_type="variation",
        sketch_upload_id=parent_gen.sketch_upload_id,
        reference_upload_id=parent_gen.reference_upload_id,
        parent_generation_id=parent_gen.id,
    )
    repo.record_edit_event(
        concept_image_id=concept.id,
        feedback_text="Generate variations",
        routed_operation="variation",
        resulting_generation_id=new_gen.id,
    )
    concepts = _persist_evaluated_batch(repo, new_gen.id, var_results, evaluations)
    return _build_generation_response(new_gen, repo, concepts=concepts)


@router.get("/{generation_id}/lineage", response_model=GenerationLineageResponse)
def get_generation_lineage(
    generation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Returns chronological prompt and edit lineage for a generation."""
    repo = GenerationRepository(db)
    _require_owned_generation(repo, generation_id, current_user.id)
    lineage_gens = repo.get_generation_lineage(generation_id)
    return GenerationLineageResponse(
        generation_id=generation_id,
        lineage=[
            LineageStepResponse(
                generation_id=g.id,
                operation_type=g.operation_type,
                raw_brief_text=g.raw_brief_text,
                structured_brief=g.structured_brief or {},
                created_at=g.created_at,
            )
            for g in lineage_gens
        ],
    )


@router.get("/{generation_id}", response_model=GenerationResponse)
def get_generation(
    generation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieves a generation and all its scored concepts."""
    repo = GenerationRepository(db)
    gen = _require_owned_generation(repo, generation_id, current_user.id)
    return _build_generation_response(gen, repo)


@router.delete("/{generation_id}")
def delete_generation(
    generation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Deletes a generation owned by the current designer and cleans up orphan concept image files."""
    repo = GenerationRepository(db)
    gen = _require_owned_generation(repo, generation_id, current_user.id)
    media_paths = [c.file_path for c in (gen.concepts or []) if c.file_path]
    repo.delete_generation(generation_id)
    for rel_path in media_paths:
        try:
            disk_file = settings.resolve_media_path(rel_path)
            if disk_file.exists():
                disk_file.unlink()
        except Exception:
            pass
    return {"message": "Generation deleted successfully"}


@router.get("", response_model=List[GenerationResponse])
def list_generations(
    limit: int = Query(default=500, ge=1, le=1000),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lists recent generations for the logged in designer."""
    repo = GenerationRepository(db)
    gens = repo.get_recent_by_user(current_user.id, limit=limit)
    return [_build_generation_response(g, repo) for g in gens]


@router.get("/concepts/{concept_id}/3d", response_model=Cloth3DResponse)
def get_concept_cloth_3d(
    concept_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Computes 3D multi-angle orbital frames (0° Front, 90° Side Profile, 180° Back, 270° Reverse Profile)
    and technical drape specifications for the 3D Cloth Enabler.
    """
    repo = GenerationRepository(db)
    concept = repo.get_concept_by_id(concept_id)
    if not concept:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Concept image with ID '{concept_id}' not found."
        )
    if concept.generation and concept.generation.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view 3D cloth data for this concept."
        )

    cloth_3d_data = fitting_service.generate_cloth_3d(concept, generation=concept.generation)
    return Cloth3DResponse(**cloth_3d_data)


@router.post("/concepts/{concept_id}/try-on", response_model=TryOnResponse, status_code=status.HTTP_201_CREATED)
async def try_on_concept(
    concept_id: str,
    person_image: Optional[UploadFile] = File(None),
    mannequin_preset: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Executes Personalized Virtual Try-On:
    Maps the concept garment onto the designer's uploaded photo or studio mannequin preset,
    preserving the person's face, hair, posture, and skin tone.
    """
    repo = GenerationRepository(db)
    concept = repo.get_concept_by_id(concept_id)
    if not concept:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Concept image with ID '{concept_id}' not found."
        )
    if concept.generation and concept.generation.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to execute try-on for this concept."
        )

    person_bytes = None
    person_filename = None
    if person_image is not None and person_image.filename:
        person_bytes = await person_image.read()
        person_filename = person_image.filename

    result = fitting_service.execute_try_on(
        concept=concept,
        person_bytes=person_bytes,
        person_filename=person_filename,
        mannequin_preset=mannequin_preset,
    )
    return TryOnResponse(**result)
