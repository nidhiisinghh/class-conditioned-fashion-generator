"""
Weave Pydantic Data Transfer Objects (Schemas)
Strictly adheres to API contracts in PRD Document 7.
"""

from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, EmailStr, Field, ConfigDict


# --- Auth Schemas ---
class UserBase(BaseModel):
    email: EmailStr
    display_name: str
    role: str = "designer"

class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    display_name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    display_name: str
    role: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    user: UserResponse
    access_token: str
    expires_in: int
    refresh_token: Optional[str] = None

class TokenRefreshRequest(BaseModel):
    refresh_token: Optional[str] = None


# --- Generation & Brief Schemas ---
class StructuredBrief(BaseModel):
    category: str
    style: Optional[str] = "contemporary"
    color: Optional[str] = "terracotta"
    fabric: Optional[str] = "silk organza"
    mood: Optional[str] = "studio"

class GenerationCreate(BaseModel):
    brief_text: str
    batch_size: int = Field(default=4, ge=1, le=8)

class ConceptImageResponse(BaseModel):
    concept_image_id: str
    url: str
    seed: Optional[int] = None
    category_consistency_prob: float
    predicted_category: str
    diversity_score: float
    style_alignment_score: float

    model_config = ConfigDict(from_attributes=True)

class GenerationResponse(BaseModel):
    generation_id: str
    structured_brief: Dict[str, Any]
    raw_brief_text: Optional[str] = None
    clarifying_question: Optional[str] = None
    operation_type: str = "generate"
    parent_generation_id: Optional[str] = None
    sketch_url: Optional[str] = None
    reference_url: Optional[str] = None
    created_at: Optional[datetime] = None
    concepts: List[ConceptImageResponse] = []

    model_config = ConfigDict(from_attributes=True)


# --- Editing & Feedback Schemas ---
class ClarifyRequest(BaseModel):
    answer_text: str = Field(..., min_length=1)
    batch_size: int = Field(default=4, ge=1, le=8)

class FeedbackRequest(BaseModel):
    feedback_text: str = Field(..., min_length=1)
    concept_image_id: Optional[str] = None

class FeedbackResponse(BaseModel):
    routed_operation: str  # inpaint | generate | variation
    reasoning_summary: str
    target_region: Optional[str] = None
    new_generation_id: str
    concepts: List[ConceptImageResponse]

class LineageStepResponse(BaseModel):
    generation_id: str
    operation_type: str
    raw_brief_text: Optional[str] = None
    structured_brief: Dict[str, Any]
    created_at: datetime

class GenerationLineageResponse(BaseModel):
    generation_id: str
    lineage: List[LineageStepResponse]

class InpaintRequest(BaseModel):
    feedback_text: Optional[str] = "refine this masked region"

class VariationRequest(BaseModel):
    strength: float = Field(default=0.35, ge=0.1, le=0.9)
    count: int = Field(default=4, ge=1, le=8)


# --- Board Schemas ---
class BoardCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)

class BoardUpdate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)

class BoardItemCreate(BaseModel):
    concept_image_id: str
    position_x: float = 120.0
    position_y: float = 140.0
    annotation: Optional[str] = None

class BoardItemUpdate(BaseModel):
    position_x: Optional[float] = None
    position_y: Optional[float] = None
    annotation: Optional[str] = None

class BoardItemResponse(BaseModel):
    id: str
    board_id: str
    concept_image_id: str
    position_x: float
    position_y: float
    annotation: Optional[str] = None
    concept_image: Optional[ConceptImageResponse] = None
    added_at: datetime

    model_config = ConfigDict(from_attributes=True)

class BoardResponse(BaseModel):
    id: str
    title: str
    owner_id: str
    created_at: datetime
    item_count: int = 0
    items: Optional[List[BoardItemResponse]] = None

    model_config = ConfigDict(from_attributes=True)


# --- Export Schemas ---
class ExportResponse(BaseModel):
    export_id: str
    pdf_url: str
    structured_brief: Dict[str, Any]
    prompt_lineage: List[str]


class StylingFolioResponse(BaseModel):
    concept_id: str
    look_index: int = 1
    look_title: str
    garment_specs: Dict[str, Any]
    palette: List[Dict[str, Any]]
    jewelry: Dict[str, Any]
    footwear: Dict[str, Any]
    bag: Dict[str, Any]
    beauty: Dict[str, Any]
    salon_context: Dict[str, Any]


class StylingFolioExportResponse(BaseModel):
    export_id: str
    pdf_url: str
    folio: Dict[str, Any]


# --- 3D Cloth & Virtual Try-On Schemas ---
class Cloth3DAngle(BaseModel):
    angle: int
    name: str
    image_url: str
    notes: str

class Cloth3DResponse(BaseModel):
    concept_id: str
    look_title: str
    category: str
    fabric: str
    angles: List[Cloth3DAngle]
    garment_specs: Dict[str, Any] = {}

class TryOnResponse(BaseModel):
    concept_id: str
    original_person_url: str
    fitted_image_url: str
    fit_confidence: float = 0.94
    drape_notes: str
    mannequin_preset: Optional[str] = None
    created_at: datetime

