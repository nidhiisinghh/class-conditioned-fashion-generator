"""
Weave Saved Prompt Chains Endpoints (/api/v1/saved-prompt-chains)
Allows designers to save and curate entire multi-step prompt chains and selectively star/unstar individual generation steps within the prompt.
"""

from typing import Any, Dict, List, Optional, Set
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from backend.app.api.deps import get_current_user
from backend.app.core.database import get_db
from backend.app.models.models import ConceptImage, Generation, SavedLook, SavedPromptChain, User

router = APIRouter(prefix="/saved-prompt-chains", tags=["Saved Prompt Chains"])


class SavePromptChainPayload(BaseModel):
    generation_id: str
    concept_image_id: Optional[str] = None
    notes: Optional[str] = None


class PromptChainImage(BaseModel):
    concept_image_id: str
    url: str
    seed: Optional[int] = None
    is_saved: bool = True


class SavedPromptStep(BaseModel):
    generation_id: str
    step_number: int
    prompt: str
    operation_type: str
    created_at: str
    images: List[PromptChainImage] = []


class SavedPromptChainResponse(BaseModel):
    id: str
    root_generation_id: str
    title: str
    category: str
    fabric: Optional[str] = None
    color: Optional[str] = None
    created_at: str
    notes: Optional[str] = None
    total_steps: int
    total_chain_steps: int
    latest_generation_id: str
    steps: List[SavedPromptStep] = []


def _format_image_url(file_p: str) -> str:
    if not file_p:
        return ""
    if file_p.startswith("/") or file_p.startswith("http"):
        return file_p
    return f"/media/{file_p}"


def _get_root_id(gen: Generation, gen_map: Dict[str, Generation]) -> str:
    curr = gen
    visited = {curr.id}
    while curr.parent_generation_id and curr.parent_generation_id in gen_map:
        if curr.parent_generation_id in visited:
            break
        visited.add(curr.parent_generation_id)
        curr = gen_map[curr.parent_generation_id]
    return curr.id


@router.get("", response_model=List[SavedPromptChainResponse])
def list_saved_prompt_chains(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns all prompt groups that have saved steps/images.
    Within each prompt group, returns only the starred/kept generation steps.
    """
    # 1. Fetch all user saved looks (individual starred concept images)
    saved_looks = (
        db.query(SavedLook)
        .options(
            joinedload(SavedLook.concept_image).joinedload(ConceptImage.generation)
        )
        .filter(SavedLook.user_id == current_user.id)
        .all()
    )

    # 2. Fetch all user saved chains
    saved_chains = (
        db.query(SavedPromptChain)
        .filter(SavedPromptChain.user_id == current_user.id)
        .all()
    )

    # 3. Load all user generations to assemble lineage trees
    user_gens = (
        db.query(Generation)
        .options(joinedload(Generation.concepts))
        .filter(Generation.user_id == current_user.id)
        .all()
    )
    gen_map = {g.id: g for g in user_gens}

    # Set of saved concept IDs
    saved_concept_ids: Set[str] = {
        sl.concept_image_id for sl in saved_looks if sl.concept_image_id
    }

    # If any SavedPromptChain exists with no SavedLook records, seed its concepts
    for sc in saved_chains:
        root_id = sc.root_generation_id
        # Check if any concept under this root is in saved_concept_ids
        chain_concept_ids = [
            c.id
            for g in user_gens
            if _get_root_id(g, gen_map) == root_id
            for c in g.concepts
        ]
        has_any_saved = any(cid in saved_concept_ids for cid in chain_concept_ids)
        if not has_any_saved and chain_concept_ids:
            for cid in chain_concept_ids:
                db.add(SavedLook(user_id=current_user.id, concept_image_id=cid))
                saved_concept_ids.add(cid)
            db.commit()

    if not saved_concept_ids:
        return []

    # Map root_id -> set of saved concept_images
    root_to_saved_concepts: Dict[str, Set[str]] = {}
    for g in user_gens:
        root_id = _get_root_id(g, gen_map)
        for c in g.concepts:
            if c.id in saved_concept_ids:
                if root_id not in root_to_saved_concepts:
                    root_to_saved_concepts[root_id] = set()
                root_to_saved_concepts[root_id].add(c.id)

    chain_meta_map = {sc.root_generation_id: sc for sc in saved_chains}

    results: List[SavedPromptChainResponse] = []

    for root_id, concept_ids in root_to_saved_concepts.items():
        root_gen = gen_map.get(root_id)
        if not root_gen:
            continue

        # All generations in this lineage
        all_lineage = [g for g in user_gens if _get_root_id(g, gen_map) == root_id]
        all_lineage.sort(
            key=lambda g: g.created_at.timestamp() if g.created_at else 0.0
        )

        steps: List[SavedPromptStep] = []
        for idx, g in enumerate(all_lineage):
            # Only include saved concepts for this step
            kept_concepts = [c for c in g.concepts if c.id in concept_ids]
            if not kept_concepts:
                # User unstarred this step! Exclude from saved prompt results
                continue

            raw_prompt = g.raw_brief_text or (g.structured_brief or {}).get("user_description") or ""
            clean_p = raw_prompt.replace("inpaint:", "").strip()
            step_title = clean_p if clean_p else (f"Step {idx + 1}" if idx > 0 else "Initial Concept")

            step_images = [
                PromptChainImage(
                    concept_image_id=c.id,
                    url=_format_image_url(c.file_path),
                    seed=c.seed,
                    is_saved=True,
                )
                for c in kept_concepts
            ]

            steps.append(
                SavedPromptStep(
                    generation_id=g.id,
                    step_number=idx + 1,  # True chronological step in design lineage
                    prompt=step_title,
                    operation_type=g.operation_type or ("generate" if idx == 0 else "inpaint"),
                    created_at=g.created_at.isoformat() if g.created_at else "",
                    images=step_images,
                )
            )

        if not steps:
            continue

        brief = root_gen.structured_brief or {}
        raw_root_prompt = root_gen.raw_brief_text or brief.get("user_description") or "Fashion Outfit Brief"
        clean_title = raw_root_prompt.replace("inpaint:", "").strip()

        sc_entry = chain_meta_map.get(root_id)
        chain_id = sc_entry.id if sc_entry else f"chain-{root_id}"
        notes = sc_entry.notes if sc_entry else None
        created_at_str = (
            sc_entry.created_at.isoformat()
            if sc_entry and sc_entry.created_at
            else (root_gen.created_at.isoformat() if root_gen.created_at else "")
        )

        latest_gen_id = steps[-1].generation_id if steps else root_id

        results.append(
            SavedPromptChainResponse(
                id=chain_id,
                root_generation_id=root_id,
                title=clean_title,
                category=str(brief.get("category") or "Design"),
                fabric=brief.get("fabric"),
                color=brief.get("color"),
                created_at=created_at_str,
                notes=notes,
                total_steps=len(steps),
                total_chain_steps=len(all_lineage),
                latest_generation_id=latest_gen_id,
                steps=steps,
            )
        )

    # Sort prompt groups by created_at desc
    results.sort(key=lambda r: r.created_at, reverse=True)
    return results


@router.post("", response_model=SavedPromptChainResponse, status_code=status.HTTP_201_CREATED)
def save_prompt_chain(
    payload: SavePromptChainPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Saves an entire prompt chain, or a specific concept/step under the prompt chain.
    """
    target_gen = db.query(Generation).filter(Generation.id == payload.generation_id).first()
    if not target_gen:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Generation not found.",
        )

    # Load all user generations for lineage resolution
    user_gens = (
        db.query(Generation)
        .options(joinedload(Generation.concepts))
        .filter(Generation.user_id == current_user.id)
        .all()
    )
    gen_map = {g.id: g for g in user_gens}
    root_id = _get_root_id(target_gen, gen_map)

    # Ensure SavedPromptChain record exists
    existing_chain = (
        db.query(SavedPromptChain)
        .filter(
            SavedPromptChain.user_id == current_user.id,
            SavedPromptChain.root_generation_id == root_id,
        )
        .first()
    )
    if not existing_chain:
        existing_chain = SavedPromptChain(
            user_id=current_user.id,
            root_generation_id=root_id,
            notes=payload.notes,
        )
        db.add(existing_chain)
        db.commit()
        db.refresh(existing_chain)

    # Now star the concept(s)
    if payload.concept_image_id:
        # Save this specific concept
        existing_look = (
            db.query(SavedLook)
            .filter(
                SavedLook.user_id == current_user.id,
                SavedLook.concept_image_id == payload.concept_image_id,
            )
            .first()
        )
        if not existing_look:
            db.add(
                SavedLook(
                    user_id=current_user.id,
                    concept_image_id=payload.concept_image_id,
                    notes=payload.notes,
                )
            )
            db.commit()
    else:
        # Save all concepts across the chain
        lineage_gens = [g for g in user_gens if _get_root_id(g, gen_map) == root_id]
        for g in lineage_gens:
            for c in g.concepts:
                existing_look = (
                    db.query(SavedLook)
                    .filter(
                        SavedLook.user_id == current_user.id,
                        SavedLook.concept_image_id == c.id,
                    )
                    .first()
                )
                if not existing_look:
                    db.add(SavedLook(user_id=current_user.id, concept_image_id=c.id))
        db.commit()

    # Re-fetch chain response
    chains = list_saved_prompt_chains(current_user=current_user, db=db)
    for c in chains:
        if c.root_generation_id == root_id:
            return c

    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Failed to retrieve saved prompt chain.",
    )


@router.delete("/{root_or_concept_id}", status_code=status.HTTP_200_OK)
def unsave_prompt_chain(
    root_or_concept_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Unstars either:
    1. A single concept image (e.g. unstar step 2), OR
    2. An entire prompt chain (removes all saved steps in that prompt).
    """
    # Check if it is a single concept image in SavedLook
    saved_look = (
        db.query(SavedLook)
        .filter(
            SavedLook.user_id == current_user.id,
            SavedLook.concept_image_id == root_or_concept_id,
        )
        .first()
    )
    if saved_look:
        db.delete(saved_look)
        db.commit()
        return {
            "success": True,
            "type": "concept",
            "removed_id": root_or_concept_id,
        }

    # Otherwise check if it is a prompt chain (root_generation_id or chain id)
    chain = (
        db.query(SavedPromptChain)
        .filter(
            SavedPromptChain.user_id == current_user.id,
            (SavedPromptChain.root_generation_id == root_or_concept_id)
            | (SavedPromptChain.id == root_or_concept_id),
        )
        .first()
    )
    root_id = chain.root_generation_id if chain else root_or_concept_id

    # Remove all SavedLook concepts belonging to this prompt chain
    user_gens = (
        db.query(Generation)
        .options(joinedload(Generation.concepts))
        .filter(Generation.user_id == current_user.id)
        .all()
    )
    gen_map = {g.id: g for g in user_gens}
    chain_concept_ids = [
        c.id
        for g in user_gens
        if _get_root_id(g, gen_map) == root_id
        for c in g.concepts
    ]

    if chain_concept_ids:
        db.query(SavedLook).filter(
            SavedLook.user_id == current_user.id,
            SavedLook.concept_image_id.in_(chain_concept_ids),
        ).delete(synchronize_session=False)

    if chain:
        db.delete(chain)

    db.commit()
    return {
        "success": True,
        "type": "chain",
        "removed_root_id": root_id,
    }
