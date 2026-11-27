import type { FashionLookId } from "@/components/landing/FashionArtwork";

// ==========================================
// User & Authentication Types
// ==========================================
export interface User {
  id: string;
  email: string;
  display_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
  studio_vibe?: FashionLookId;
  design_focus?: string;
}

export interface TokenResponse {
  user: User;
  access_token: string;
  expires_in: number;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignupPayload {
  email: string;
  password: string;
  display_name: string;
}

// ==========================================
// Engine Health & Model Telemetry
// ==========================================
export interface HealthStatus {
  status: string;
  project: string;
  version: string;
  database: string;
  device: string;
  mock_mode: boolean;
  inference_mode?: "colab_remote" | "local_diffusers" | "fallback_procedural" | string;
  remote_connected?: boolean;
  remote_inference_url?: string | null;
  remote_lora_loaded?: boolean;
  diffusers_available: boolean;
  llm_provider?: string | null;
  checkpoints_present?: {
    fashion_lora?: boolean;
    category_classifier?: boolean;
    baseline_acgan?: boolean;
  };
  media_storage?: string;
}

export interface RemoteConnectResponse {
  connected: boolean;
  inference_mode: string;
  remote_inference_url?: string | null;
  remote_status?: {
    status?: string;
    device?: string;
    base_model?: string;
    lora_loaded?: boolean;
    lora_path?: string | null;
  };
}

// ==========================================
// Generation, Brief & Feedback Types
// ==========================================
export interface StructuredBrief {
  category?: string | null;
  style?: string | null;
  color?: string | null;
  fabric?: string | null;
  mood?: string | null;
  user_description?: string | null;
  refined_prompt?: string | null;
  concept_colors?: string[];
  color_mode?: string | null;
  negative_constraints?: string[];
}

export interface ConceptImage {
  concept_image_id: string;
  url: string;
  seed?: number | null;
  category_consistency_prob: number;
  predicted_category: string;
  diversity_score: number;
  style_alignment_score: number;
}

export interface GenerationResponse {
  generation_id: string;
  structured_brief: StructuredBrief;
  raw_brief_text?: string | null;
  clarifying_question?: string | null;
  operation_type: "clarify" | "generate" | "inpaint" | "variation" | string;
  parent_generation_id?: string | null;
  sketch_url?: string | null;
  reference_url?: string | null;
  created_at?: string | null;
  concepts: ConceptImage[];
  // UI metadata tracking live vs offline sandbox response
  _response_source?: "live" | "sandbox";
  _latency_ms?: number;
  _reasoning_summary?: string | null;
  _target_region?: string | null;
}

export interface FeedbackResponse {
  routed_operation: "inpaint" | "variation" | "generate" | string;
  reasoning_summary: string;
  target_region?: string | null;
  new_generation_id: string;
  concepts: ConceptImage[];
}

export interface LineageStep {
  generation_id: string;
  operation_type: string;
  raw_brief_text?: string | null;
  structured_brief: StructuredBrief;
  created_at: string;
}

export interface GenerationLineageResponse {
  generation_id: string;
  lineage: LineageStep[];
}

// ==========================================
// Moodboard & Curation Types
// ==========================================
export interface BoardItem {
  id: string;
  board_id: string;
  concept_image_id: string;
  position_x: number;
  position_y: number;
  annotation?: string | null;
  concept_image?: ConceptImage | null;
  added_at: string;
}

export interface Board {
  id: string;
  title: string;
  owner_id: string;
  created_at: string;
  item_count: number;
  items?: BoardItem[] | null;
}

export interface ExportResponse {
  export_id: string;
  pdf_url: string;
  structured_brief: StructuredBrief;
  prompt_lineage: string[];
}

// ==========================================
// Haute Couture Styling Folio Types
// ==========================================
export interface FolioPaletteSwatch {
  name: string;
  hex: string;
  role: string;
}

export interface FolioJewelryPiece {
  type: string;
  name: string;
  materials: string;
  notes: string;
}

export interface FolioJewelry {
  headline: string;
  pieces: FolioJewelryPiece[];
  placement_guide: string;
}

export interface FolioFootwear {
  headline: string;
  silhouette: string;
  heel_height: string;
  material: string;
  colorway: string;
  notes: string;
}

export interface FolioBag {
  headline: string;
  silhouette: string;
  materials: string;
  hardware: string;
  notes: string;
}

export interface FolioBeauty {
  hair: string;
  complexion: string;
  lip: string;
  runway_lighting: string;
}

export interface FolioSalonContext {
  venue: string;
  cadence: string;
  music_tempo: string;
}

export interface CoutureStylingFolio {
  concept_id: string;
  look_index: number;
  look_title: string;
  garment_specs: {
    category: string;
    fabric: string;
    color: string;
    silhouette: string;
    mood: string;
    drape_note?: string;
  };
  palette: FolioPaletteSwatch[];
  jewelry: FolioJewelry;
  footwear: FolioFootwear;
  bag: FolioBag;
  beauty: FolioBeauty;
  salon_context: FolioSalonContext;
}

export interface StylingFolioExportResponse {
  export_id: string;
  pdf_url: string;
  folio: CoutureStylingFolio;
}

// ==========================================
// 3D Cloth & Virtual Try-On Types
// ==========================================
export interface Cloth3DAngle {
  angle: number;
  name: string;
  image_url: string;
  notes: string;
}

export interface Cloth3DResponse {
  concept_id: string;
  look_title: string;
  category: string;
  fabric: string;
  angles: Cloth3DAngle[];
  garment_specs: Record<string, string | number | undefined>;
}

export interface TryOnResponse {
  concept_id: string;
  original_person_url: string;
  fitted_image_url: string;
  fit_confidence: number;
  drape_notes: string;
  mannequin_preset?: string | null;
  created_at: string;
}

export interface SavedLookItem {
  id: string;
  concept_image_id: string;
  image_url: string;
  generation_id: string;
  notes?: string | null;
  created_at: string;
  category: string;
  color?: string | null;
  fabric?: string | null;
  style?: string | null;
  mood?: string | null;
  prompt?: string | null;
  brief_text?: string | null;
  structured_brief?: Record<string, any>;
}

// The 12 clothing categories understood directly by the model
export interface PromptChainImage {
  concept_image_id: string;
  url: string;
  seed?: number | null;
}

export interface SavedPromptStep {
  generation_id: string;
  step_number: number;
  prompt: string;
  operation_type: string;
  created_at: string;
  images: PromptChainImage[];
}

export interface SavedPromptChainItem {
  id: string;
  root_generation_id: string;
  title: string;
  category: string;
  fabric?: string | null;
  color?: string | null;
  created_at: string;
  notes?: string | null;
  total_steps: number;
  total_chain_steps: number;
  latest_generation_id: string;
  steps: SavedPromptStep[];
}

export const SUPPORTED_CATEGORIES = [
  "Dress",
  "Coat",
  "Suit",
  "Jacket",
  "Pants",
  "Shirt",
  "Top",
  "Skirt",
  "Sweater",
  "Jumpsuit",
  "Shorts",
  "Hoodie",
] as const;

export const SUPPORTED_FABRICS = [
  "Silk",
  "Linen",
  "Cotton Poplin",
  "Cashmere",
  "Wool",
  "Satin",
  "Chiffon",
  "Tweed",
  "Velvet",
  "Denim",
] as const;
