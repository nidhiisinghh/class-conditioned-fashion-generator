"""
Weave Saved Best Looks Endpoints (/api/v1/saved-looks)
Allows designers to bookmark and curate their finest generation results.
"""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from backend.app.api.deps import get_current_user
from backend.app.core.database import get_db
from backend.app.models.models import ConceptImage, Generation, SavedLook, User

router = APIRouter(prefix="/saved-looks", tags=["Saved Looks"])


class SaveLookPayload(BaseModel):
    concept_image_id: str
    notes: Optional[str] = None


class SavedLookResponse(BaseModel):
    id: str
    concept_image_id: str
    image_url: str
    generation_id: str
    notes: Optional[str] = None
    created_at: str
    category: str
    color: Optional[str] = None
    fabric: Optional[str] = None
    style: Optional[str] = None
    mood: Optional[str] = None
    prompt: Optional[str] = None
    brief_text: Optional[str] = None
    structured_brief: Dict[str, Any] = {}


def _serialize_saved_look(look: SavedLook) -> SavedLookResponse:
    concept = look.concept_image
    gen: Optional[Generation] = concept.generation if concept else None
    brief: Dict[str, Any] = (gen.structured_brief if gen and gen.structured_brief else {})
    
    file_p = concept.file_path if concept else ""
    url = f"/media/{file_p}" if not file_p.startswith("/") else file_p
    
    return SavedLookResponse(
        id=look.id,
        concept_image_id=look.concept_image_id,
        image_url=url,
        generation_id=concept.generation_id if concept else "",
        notes=look.notes,
        created_at=look.created_at.isoformat() if look.created_at else "",
        category=str(brief.get("category") or "Garment"),
        color=brief.get("color"),
        fabric=brief.get("fabric"),
        style=brief.get("style"),
        mood=brief.get("mood"),
        prompt=brief.get("refined_prompt") or (gen.raw_brief_text if gen else ""),
        brief_text=gen.raw_brief_text if gen else "",
        structured_brief=brief,
    )


@router.get("", response_model=List[SavedLookResponse])
def list_saved_looks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Returns all saved best results for the authenticated designer."""
    looks = (
        db.query(SavedLook)
        .options(
            joinedload(SavedLook.concept_image)
            .joinedload(ConceptImage.generation)
        )
        .filter(SavedLook.user_id == current_user.id)
        .order_by(SavedLook.created_at.desc())
        .all()
    )
    return [_serialize_saved_look(look) for look in looks if look.concept_image]


@router.post("", response_model=SavedLookResponse, status_code=status.HTTP_201_CREATED)
def save_best_look(
    payload: SaveLookPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Bookmarks a concept image as a best test result."""
    concept = db.query(ConceptImage).filter(ConceptImage.id == payload.concept_image_id).first()
    if not concept:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Concept image not found.",
        )

    # Check if already saved
    existing = (
        db.query(SavedLook)
        .filter(
            SavedLook.user_id == current_user.id,
            SavedLook.concept_image_id == payload.concept_image_id,
        )
        .first()
    )
    if existing:
        if payload.notes:
            existing.notes = payload.notes
            db.commit()
            db.refresh(existing)
        return _serialize_saved_look(existing)

    saved = SavedLook(
        user_id=current_user.id,
        concept_image_id=payload.concept_image_id,
        notes=payload.notes,
    )
    db.add(saved)
    db.commit()
    db.refresh(saved)
    return _serialize_saved_look(saved)


@router.delete("/{concept_image_id}", status_code=status.HTTP_200_OK)
def unsave_best_look(
    concept_image_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Removes a concept image from saved best results."""
    saved = (
        db.query(SavedLook)
        .filter(
            SavedLook.user_id == current_user.id,
            SavedLook.concept_image_id == concept_image_id,
        )
        .first()
    )
    if not saved:
        return {"success": True, "message": "Look was not saved."}

    db.delete(saved)
    db.commit()
    return {"success": True, "removed_concept_id": concept_image_id}
