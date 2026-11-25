"""
Shared API response serializers to avoid duplicating DTO mapping across routers.
"""

from typing import Optional

from backend.app.models.models import BoardItem, ConceptImage
from backend.app.schemas.schemas import BoardItemResponse, ConceptImageResponse


def serialize_concept(concept: ConceptImage) -> ConceptImageResponse:
    score = concept.score
    return ConceptImageResponse(
        concept_image_id=concept.id,
        url=concept.file_path,
        seed=concept.seed,
        category_consistency_prob=score.category_consistency_prob if score else 0.0,
        predicted_category=score.predicted_category if score else "Garment",
        diversity_score=score.diversity_score if score else 0.0,
        style_alignment_score=score.style_alignment_score if score else 0.0,
    )


def serialize_board_item(item: BoardItem) -> BoardItemResponse:
    concept_resp: Optional[ConceptImageResponse] = (
        serialize_concept(item.concept_image) if item.concept_image else None
    )
    return BoardItemResponse(
        id=item.id,
        board_id=item.board_id,
        concept_image_id=item.concept_image_id,
        position_x=item.position_x,
        position_y=item.position_y,
        annotation=item.annotation,
        concept_image=concept_resp,
        added_at=item.added_at,
    )

