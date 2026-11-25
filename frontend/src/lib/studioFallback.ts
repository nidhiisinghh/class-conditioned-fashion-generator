import {
  Board,
  BoardItem,
  ConceptImage,
  ExportResponse,
  FeedbackResponse,
  GenerationResponse,
  LineageStep,
  StructuredBrief,
} from "@/types";

const SANDBOX_GENS_KEY = "weave_sandbox_generations";
const SANDBOX_BOARDS_KEY = "weave_sandbox_boards";

const COLOR_HEX_MAP: Record<string, [string, string, string]> = {
  "dusty rose": ["#C89D9C", "#9A6F6E", "#664343"],
  rose: ["#C69896", "#966A68", "#FFF0D1"],
  olive: ["#7B6E52", "#594E37", "#FFF0D1"],
  cocoa: ["#795757", "#5C4040", "#FFF0D1"],
  espresso: ["#3B3030", "#261E1E", "#F5E5CC"],
  ivory: ["#FFF0D1", "#E5D2B5", "#664343"],
  cream: ["#FFFAF0", "#F5E5CC", "#664343"],
  emerald: ["#4A6B57", "#324A3B", "#FFF0D1"],
  terracotta: ["#B56E57", "#8B4D39", "#FFF0D1"],
  burgundy: ["#664343", "#492D2D", "#FFF0D1"],
  navy: ["#394A6D", "#23304C", "#FFF0D1"],
  black: ["#3B3030", "#221B1B", "#F5E5CC"],
  lavender: ["#B7A6C7", "#8B799E", "#FFFAF0"],
};

const CATEGORY_MAP: Record<string, string> = {
  dress: "Dress",
  gown: "Dress",
  sundress: "Dress",
  frock: "Dress",
  coat: "Coat",
  trench: "Coat",
  overcoat: "Coat",
  jacket: "Jacket",
  bomber: "Jacket",
  blazer: "Suit",
  suit: "Suit",
  pantsuit: "Suit",
  pants: "Pants",
  trousers: "Pants",
  trouser: "Pants",
  jeans: "Pants",
  skirt: "Skirt",
  shirt: "Shirt",
  blouse: "Top",
  top: "Top",
  sweater: "Sweater",
  cardigan: "Sweater",
  knit: "Sweater",
  jumpsuit: "Jumpsuit",
  romper: "Jumpsuit",
  shorts: "Shorts",
  hoodie: "Hoodie",
};

const FABRICS = [
  "silk organza",
  "cotton poplin",
  "silk",
  "linen",
  "cashmere",
  "wool",
  "satin",
  "chiffon",
  "velvet",
  "tweed",
  "denim",
];

const STYLES = [
  "minimalist",
  "tailored",
  "flowing",
  "relaxed",
  "pleated",
  "draped",
  "structured",
  "oversized",
  "streetwear",
  "couture",
];

export function parseBriefLocally(text: string): {
  brief: StructuredBrief;
  clarifyingQuestion: string | null;
} {
  const lower = text.toLowerCase();
  let category: string | null = null;

  for (const [alias, canonical] of Object.entries(CATEGORY_MAP)) {
    if (new RegExp(`\\b${alias}e?s?\\b`, "i").test(lower)) {
      category = canonical;
      break;
    }
  }

  let color = "burgundy";
  for (const col of Object.keys(COLOR_HEX_MAP)) {
    if (new RegExp(`\\b${col}\\b`, "i").test(lower)) {
      color = col;
      break;
    }
  }

  let fabric = "silk";
  for (const fab of FABRICS) {
    if (new RegExp(`\\b${fab}\\b`, "i").test(lower)) {
      fabric = fab;
      break;
    }
  }

  let style = "tailored";
  for (const sty of STYLES) {
    if (new RegExp(`\\b${sty}\\b`, "i").test(lower)) {
      style = sty;
      break;
    }
  }

  const mood =
    lower.includes("garden") || lower.includes("spring") || lower.includes("summer")
      ? "breezy botanical"
      : lower.includes("evening") || lower.includes("gala")
        ? "soft evening"
        : "studio editorial";

  const refinedPrompt = `Editorial fashion photograph of a ${style} ${color} ${fabric} ${
    category || "garment"
  }, ${mood} mood, clean studio lighting`;

  const brief: StructuredBrief = {
    category,
    color,
    fabric,
    style,
    mood,
    refined_prompt: refinedPrompt,
  };

  const clarifyingQuestion = category
    ? null
    : "Which garment type would you like me to focus on — for example, a Dress, Coat, Blazer/Suit, Jacket, Skirt, or Sweater?";

  return { brief, clarifyingQuestion };
}

function buildSvgDataUrl(
  brief: StructuredBrief,
  variantIndex: number,
  seed: number,
  highlightRegion?: string | null
): string {
  const paletteKey = (brief.color || "burgundy").toLowerCase();
  const [mainColor, shadowColor, trimColor] =
    COLOR_HEX_MAP[paletteKey] || COLOR_HEX_MAP.burgundy;
  const category = (brief.category || "Dress").toLowerCase();
  const bgTop = variantIndex % 2 === 0 ? "#FFFAF0" : "#FFF0D1";
  const bgBottom = variantIndex % 2 === 0 ? "#FFF0D1" : "#F5E5CC";

  const collarStyles = [
    "M136 86 L160 138 L184 86",
    "M134 84 Q160 112 186 84",
    "M130 88 L160 150 L190 88",
    "M140 82 Q160 94 180 82",
  ];
  const neckline = collarStyles[variantIndex % collarStyles.length];
  const sleeveWidth = variantIndex % 2 === 0 ? 22 : 30;
  const skirtFlare = variantIndex * 8;

  let garmentShapes = "";
  if (category === "coat" || category === "jacket" || category === "suit") {
    const hemY = category === "coat" ? 326 : 244;
    garmentShapes = `
      <path d="M110 90 L${80 - (variantIndex % 2) * 6} 214 L${104} 218 L124 128 Z" fill="${mainColor}" stroke="#3B3030" stroke-width="1.5" stroke-opacity="0.65"/>
      <path d="M210 90 L${240 + (variantIndex % 2) * 6} 214 L216 218 L196 128 Z" fill="${mainColor}" stroke="#3B3030" stroke-width="1.5" stroke-opacity="0.65"/>
      <path d="M110 90 Q160 80 210 90 L${218 + (variantIndex % 2) * 4} ${hemY} Q160 ${hemY + 12} ${102 - (variantIndex % 2) * 4} ${hemY} Z" fill="url(#g)" stroke="#3B3030" stroke-width="1.6" stroke-opacity="0.7"/>
      <path d="M138 86 L160 156 L124 134 Z M182 86 L160 156 L196 134 Z" fill="${shadowColor}" fill-opacity="0.65" stroke="#3B3030" stroke-width="1.2"/>
      ${
        category === "coat"
          ? `<rect x="112" y="176" width="96" height="12" rx="4" fill="${trimColor}" stroke="#3B3030" stroke-opacity="0.5"/>`
          : `<circle cx="160" cy="176" r="4" fill="${trimColor}" /><circle cx="160" cy="204" r="4" fill="${trimColor}" />`
      }
    `;
  } else if (category === "pants" || category === "shorts") {
    const legY = category === "shorts" ? 245 : 352;
    garmentShapes = `
      <path d="M122 140 L198 140 L214 ${legY} L172 ${legY} L160 220 L148 ${legY} L106 ${legY} Z" fill="url(#g)" stroke="#3B3030" stroke-width="1.6" stroke-opacity="0.7"/>
      <rect x="122" y="138" width="76" height="14" rx="4" fill="${trimColor}" stroke="#3B3030" stroke-opacity="0.5"/>
    `;
  } else if (category === "skirt") {
    garmentShapes = `
      <path d="M128 146 L192 146 L${232 + skirtFlare} 336 Q160 352 ${88 - skirtFlare} 336 Z" fill="url(#g)" stroke="#3B3030" stroke-width="1.6" stroke-opacity="0.7"/>
      <rect x="128" y="142" width="64" height="13" rx="4" fill="${trimColor}" stroke="#3B3030" stroke-opacity="0.5"/>
    `;
  } else {
    garmentShapes = `
      <path d="M122 88 C94 94 84 148 92 198 L${92 + sleeveWidth} 194 C110 156 118 118 126 104 Z" fill="${mainColor}" stroke="#3B3030" stroke-width="1.5" stroke-opacity="0.6"/>
      <path d="M198 88 C226 94 236 148 228 198 L${228 - sleeveWidth} 194 C210 156 202 118 194 104 Z" fill="${mainColor}" stroke="#3B3030" stroke-width="1.5" stroke-opacity="0.6"/>
      <path d="M122 88 Q160 98 198 88 L186 172 Q160 178 134 172 Z" fill="url(#g)" stroke="#3B3030" stroke-width="1.6" stroke-opacity="0.68"/>
      <path d="${neckline}" fill="none" stroke="#3B3030" stroke-width="1.4" stroke-opacity="0.6"/>
      <path d="M134 172 L${92 - skirtFlare / 2} 338 Q160 354 ${228 + skirtFlare / 2} 338 L186 172 Z" fill="url(#g)" stroke="#3B3030" stroke-width="1.6" stroke-opacity="0.68"/>
      <rect x="130" y="166" width="60" height="11" rx="4" fill="${trimColor}" stroke="#3B3030" stroke-opacity="0.5"/>
    `;
  }

  const spotIndicator = highlightRegion
    ? `<circle cx="160" cy="180" r="36" fill="none" stroke="#664343" stroke-width="2.5" stroke-dasharray="5 5" opacity="0.8"/>`
    : "";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400" width="512" height="640">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgTop}" />
          <stop offset="100%" stop-color="${bgBottom}" />
        </linearGradient>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${mainColor}" />
          <stop offset="100%" stop-color="${shadowColor}" />
        </linearGradient>
      </defs>
      <rect width="320" height="400" fill="url(#bg)"/>
      <ellipse cx="160" cy="200" rx="112" ry="140" fill="#FFFFFF" opacity="0.55"/>
      <line x1="160" y1="36" x2="160" y2="62" stroke="#3B3030" stroke-opacity="0.4" stroke-width="2"/>
      <circle cx="160" cy="34" r="5" fill="#3B3030" opacity="0.5"/>
      ${garmentShapes}
      ${spotIndicator}
      <text x="16" y="382" font-family="sans-serif" font-size="11" fill="#795757" opacity="0.85">Option ${variantIndex + 1} · Seed #${seed % 10000}</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildSandboxConcepts(
  brief: StructuredBrief,
  count: number,
  highlightRegion?: string | null
): ConceptImage[] {
  return Array.from({ length: count }).map((_, idx) => {
    const seed = Math.floor(10000 + Math.random() * 89999);
    return {
      concept_image_id: `sbx-img-${Date.now()}-${idx}-${seed}`,
      url: buildSvgDataUrl(brief, idx, seed, highlightRegion),
      seed,
      category_consistency_prob: Number((0.84 + (idx % 3) * 0.04).toFixed(2)),
      predicted_category: brief.category || "Dress",
      diversity_score: Number((0.28 + idx * 0.06).toFixed(2)),
      style_alignment_score: Number((0.86 - idx * 0.02).toFixed(2)),
    };
  });
}

function readStoredList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function saveStoredList<T>(key: string, items: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota restrictions
  }
}

export const sandboxApi = {
  listGenerations: (): GenerationResponse[] => {
    return readStoredList<GenerationResponse>(SANDBOX_GENS_KEY);
  },

  createGeneration: (
    briefText: string,
    batchSize: number
  ): GenerationResponse => {
    const { brief, clarifyingQuestion } = parseBriefLocally(briefText);
    const id = `sbx-gen-${Date.now()}`;
    const gen: GenerationResponse = {
      generation_id: id,
      structured_brief: brief,
      raw_brief_text: briefText,
      clarifying_question: clarifyingQuestion,
      operation_type: clarifyingQuestion ? "clarify" : "generate",
      created_at: new Date().toISOString(),
      concepts: clarifyingQuestion ? [] : buildSandboxConcepts(brief, batchSize),
      _response_source: "sandbox",
      _latency_ms: 340,
      _reasoning_summary: clarifyingQuestion
        ? "Garment category wasn't specified yet — paused cleanly to clarify before generating."
        : `Parsed ${brief.color} ${brief.fabric} ${brief.category} (${brief.style}) and generated ${batchSize} distinct options.`,
    };
    const existing = readStoredList<GenerationResponse>(SANDBOX_GENS_KEY);
    saveStoredList(SANDBOX_GENS_KEY, [gen, ...existing].slice(0, 20));
    return gen;
  },

  clarifyGeneration: (
    parentGen: GenerationResponse,
    answerText: string,
    batchSize: number
  ): GenerationResponse => {
    const combined = `${parentGen.raw_brief_text || ""} ${answerText}`.trim();
    const { brief, clarifyingQuestion } = parseBriefLocally(combined);
    const gen: GenerationResponse = {
      generation_id: `sbx-gen-${Date.now()}`,
      structured_brief: brief,
      raw_brief_text: `${parentGen.raw_brief_text || ""} (${answerText})`,
      clarifying_question: clarifyingQuestion,
      operation_type: clarifyingQuestion ? "clarify" : "generate",
      parent_generation_id: parentGen.generation_id,
      created_at: new Date().toISOString(),
      concepts: clarifyingQuestion ? [] : buildSandboxConcepts(brief, batchSize),
      _response_source: "sandbox",
      _latency_ms: 380,
      _reasoning_summary: clarifyingQuestion
        ? "Still needs a garment type to sketch your look."
        : `Merged your clarification (“${answerText}”) with earlier fabric & color notes.`,
    };
    const existing = readStoredList<GenerationResponse>(SANDBOX_GENS_KEY);
    saveStoredList(SANDBOX_GENS_KEY, [gen, ...existing].slice(0, 20));
    return gen;
  },

  submitFeedback: (
    parentGen: GenerationResponse,
    feedbackText: string
  ): { feedback: FeedbackResponse; generation: GenerationResponse } => {
    const lower = feedbackText.toLowerCase();
    const { brief: diffBrief } = parseBriefLocally(feedbackText);
    const merged: StructuredBrief = {
      ...parentGen.structured_brief,
      ...(lower.includes("color") || Object.keys(COLOR_HEX_MAP).some((c) => lower.includes(c))
        ? { color: diffBrief.color }
        : {}),
      ...(FABRICS.some((f) => lower.includes(f)) ? { fabric: diffBrief.fabric } : {}),
      ...(STYLES.some((s) => lower.includes(s)) ? { style: diffBrief.style } : {}),
    };

    let op: "inpaint" | "variation" | "generate" = "generate";
    let region = "full";
    let reasoning =
      "Updated the overall garment specification and re-synthesized fresh options.";

    if (/more like|variation|similar|options|angle/.test(lower)) {
      op = "variation";
      reasoning =
        "Detected variation intent — exploring 4 nuanced takes around your chosen look.";
    } else if (/sleeve|collar|waist|hem|pocket|neck|cuff|belt/.test(lower)) {
      op = "inpaint";
      region =
        ["sleeves", "collar", "waist", "hem", "pockets"].find((r) =>
          lower.includes(r.slice(0, -1))
        ) || "bodice";
      reasoning = `Localized detail tweak detected on ${region} — applying targeted spot refinement.`;
    }

    const concepts = buildSandboxConcepts(
      merged,
      op === "inpaint" ? 1 : 4,
      op === "inpaint" ? region : null
    );

    const newGen: GenerationResponse = {
      generation_id: `sbx-gen-${Date.now()}`,
      structured_brief: merged,
      raw_brief_text: feedbackText,
      operation_type: op,
      parent_generation_id: parentGen.generation_id,
      created_at: new Date().toISOString(),
      concepts,
      _response_source: "sandbox",
      _latency_ms: 410,
      _reasoning_summary: reasoning,
      _target_region: region,
    };

    const existing = readStoredList<GenerationResponse>(SANDBOX_GENS_KEY);
    saveStoredList(SANDBOX_GENS_KEY, [newGen, ...existing].slice(0, 20));

    return {
      feedback: {
        routed_operation: op,
        reasoning_summary: reasoning,
        target_region: region,
        new_generation_id: newGen.generation_id,
        concepts,
      },
      generation: newGen,
    };
  },

  inpaintConcept: (
    parentGen: GenerationResponse,
    instruction: string
  ): GenerationResponse => {
    const newGen: GenerationResponse = {
      generation_id: `sbx-gen-${Date.now()}`,
      structured_brief: parentGen.structured_brief,
      raw_brief_text: `Spot Edit: ${instruction}`,
      operation_type: "inpaint",
      parent_generation_id: parentGen.generation_id,
      created_at: new Date().toISOString(),
      concepts: buildSandboxConcepts(parentGen.structured_brief, 1, "custom brush area"),
      _response_source: "sandbox",
      _latency_ms: 390,
      _reasoning_summary: `Edited brushed selection with instruction: “${instruction}”.`,
      _target_region: "brushed area",
    };
    const existing = readStoredList<GenerationResponse>(SANDBOX_GENS_KEY);
    saveStoredList(SANDBOX_GENS_KEY, [newGen, ...existing].slice(0, 20));
    return newGen;
  },

  createVariations: (
    parentGen: GenerationResponse,
    strength: number,
    count: number
  ): GenerationResponse => {
    const newGen: GenerationResponse = {
      generation_id: `sbx-gen-${Date.now()}`,
      structured_brief: parentGen.structured_brief,
      raw_brief_text: `Variations (strength ${Math.round(strength * 100)}%)`,
      operation_type: "variation",
      parent_generation_id: parentGen.generation_id,
      created_at: new Date().toISOString(),
      concepts: buildSandboxConcepts(parentGen.structured_brief, count),
      _response_source: "sandbox",
      _latency_ms: 420,
      _reasoning_summary: `Explored ${count} variations with ${Math.round(
        strength * 100
      )}% creative divergence.`,
      _target_region: "full",
    };
    const existing = readStoredList<GenerationResponse>(SANDBOX_GENS_KEY);
    saveStoredList(SANDBOX_GENS_KEY, [newGen, ...existing].slice(0, 20));
    return newGen;
  },

  getLineage: (generationId: string): LineageStep[] => {
    const all = readStoredList<GenerationResponse>(SANDBOX_GENS_KEY);
    const map = new Map(all.map((g) => [g.generation_id, g]));
    const chain: LineageStep[] = [];
    let cur = map.get(generationId);
    while (cur) {
      chain.unshift({
        generation_id: cur.generation_id,
        operation_type: cur.operation_type,
        raw_brief_text: cur.raw_brief_text,
        structured_brief: cur.structured_brief,
        created_at: cur.created_at || new Date().toISOString(),
      });
      cur = cur.parent_generation_id
        ? map.get(cur.parent_generation_id)
        : undefined;
    }
    return chain;
  },

  deleteGeneration: (generationId: string) => {
    const all = readStoredList<GenerationResponse>(SANDBOX_GENS_KEY).filter(
      (g) => g.generation_id !== generationId
    );
    saveStoredList(SANDBOX_GENS_KEY, all);
  },

  // Sandbox Moodboards
  listBoards: (): Board[] => {
    return readStoredList<Board>(SANDBOX_BOARDS_KEY);
  },

  createBoard: (title: string): Board => {
    const board: Board = {
      id: `sbx-board-${Date.now()}`,
      title,
      owner_id: "preview-studio-user",
      created_at: new Date().toISOString(),
      item_count: 0,
      items: [],
    };
    const all = readStoredList<Board>(SANDBOX_BOARDS_KEY);
    saveStoredList(SANDBOX_BOARDS_KEY, [board, ...all]);
    return board;
  },

  getBoard: (boardId: string): Board | null => {
    return (
      readStoredList<Board>(SANDBOX_BOARDS_KEY).find((b) => b.id === boardId) ||
      null
    );
  },

  renameBoard: (boardId: string, title: string): Board | null => {
    const all = readStoredList<Board>(SANDBOX_BOARDS_KEY);
    const updated = all.map((b) => (b.id === boardId ? { ...b, title } : b));
    saveStoredList(SANDBOX_BOARDS_KEY, updated);
    return updated.find((b) => b.id === boardId) || null;
  },

  deleteBoard: (boardId: string) => {
    const all = readStoredList<Board>(SANDBOX_BOARDS_KEY).filter(
      (b) => b.id !== boardId
    );
    saveStoredList(SANDBOX_BOARDS_KEY, all);
  },

  pinConceptToBoard: (
    boardId: string,
    concept: ConceptImage,
    annotation?: string
  ): BoardItem => {
    const all = readStoredList<Board>(SANDBOX_BOARDS_KEY);
    const target = all.find((b) => b.id === boardId);
    const count = target?.items?.length || 0;
    const item: BoardItem = {
      id: `sbx-item-${Date.now()}`,
      board_id: boardId,
      concept_image_id: concept.concept_image_id,
      position_x: 36 + (count % 3) * 280,
      position_y: 36 + Math.floor(count / 3) * 340,
      annotation: annotation || "",
      concept_image: concept,
      added_at: new Date().toISOString(),
    };
    const updated = all.map((b) =>
      b.id === boardId
        ? {
            ...b,
            items: [...(b.items || []), item],
            item_count: (b.items?.length || 0) + 1,
          }
        : b
    );
    saveStoredList(SANDBOX_BOARDS_KEY, updated);
    return item;
  },

  updateBoardItem: (
    boardId: string,
    itemId: string,
    patch: { position_x?: number; position_y?: number; annotation?: string }
  ) => {
    const all = readStoredList<Board>(SANDBOX_BOARDS_KEY);
    const updated = all.map((b) => {
      if (b.id !== boardId) return b;
      return {
        ...b,
        items: (b.items || []).map((it) =>
          it.id === itemId ? { ...it, ...patch } : it
        ),
      };
    });
    saveStoredList(SANDBOX_BOARDS_KEY, updated);
  },

  deleteBoardItem: (boardId: string, itemId: string) => {
    const all = readStoredList<Board>(SANDBOX_BOARDS_KEY);
    const updated = all.map((b) => {
      if (b.id !== boardId) return b;
      const nextItems = (b.items || []).filter((it) => it.id !== itemId);
      return {
        ...b,
        items: nextItems,
        item_count: nextItems.length,
      };
    });
    saveStoredList(SANDBOX_BOARDS_KEY, updated);
  },

  exportConceptBrief: (
    concept: ConceptImage,
    gen?: GenerationResponse | null
  ): ExportResponse => {
    const lineage = gen ? sandboxApi.getLineage(gen.generation_id) : [];
    const fallbackBrief: StructuredBrief = {
      category: concept.predicted_category || "Garment",
      style: "Contemporary",
      color: "Signature Atelier",
      fabric: "Curated Fabric",
      mood: "Editorial",
      refined_prompt: `${concept.predicted_category || "Fashion"} studio design concept`,
    };
    return {
      export_id: `sbx-export-${Date.now()}`,
      pdf_url: concept.url,
      structured_brief: gen?.structured_brief || fallbackBrief,
      prompt_lineage:
        lineage.length > 0
          ? lineage.map(
              (step) =>
                `[${step.operation_type.toUpperCase()}] ${
                  step.raw_brief_text || step.structured_brief.category || ""
                }`
            )
          : [`[PINNED LOOK] ${concept.predicted_category || "Concept"}`],
    };
  },
};
