"""
Weave LLM Orchestrator Service
Two-sided control loop component:
1. Structures free-text user briefs into typed category/fabric/style/color objects.
   Triggers exactly one clarifying question if ambiguous (BR002, US-03).
2. Routes plain-language designer feedback to inpainting, variation, or regeneration (BR004, US-07, ADR-004/005).

Supports optional OpenAI, Google Gemini, and Anthropic REST APIs via httpx with automatic
deterministic heuristic fallback when no API key is configured.
"""

import json
import logging
import re
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple

import httpx

from backend.app.core.config import settings

logger = logging.getLogger(__name__)


class RoutedOperation(str, Enum):
    GENERATE = "generate"
    INPAINT = "inpaint"
    VARIATION = "variation"


KNOWN_CATEGORIES = [
    "Dress", "Jacket", "Coat", "Pants", "Shirt",
    "Top", "Skirt", "Sweater", "Suit", "Jumpsuit", "Shorts", "Hoodie"
]

CATEGORY_ALIASES = {
    "gown": "Dress",
    "frock": "Dress",
    "robe": "Dress",
    "sundress": "Dress",
    "kaftan": "Dress",
    "blazer": "Suit",
    "tuxedo": "Suit",
    "pantsuit": "Suit",
    "jeans": "Pants",
    "trouser": "Pants",
    "trousers": "Pants",
    "slacks": "Pants",
    "chinos": "Pants",
    "culottes": "Pants",
    "blouse": "Top",
    "tee": "Top",
    "t-shirt": "Top",
    "tshirt": "Top",
    "camisole": "Top",
    "corset": "Top",
    "tank": "Top",
    "overcoat": "Coat",
    "trench": "Coat",
    "parka": "Coat",
    "cardigan": "Sweater",
    "pullover": "Sweater",
    "knit": "Sweater",
    "turtleneck": "Sweater",
    "bomber": "Jacket",
    "anorak": "Jacket",
    "windbreaker": "Jacket",
    "romper": "Jumpsuit",
    "playsuit": "Jumpsuit",
    "sweatshirt": "Hoodie",
    "button-down": "Shirt",
}

KNOWN_FABRICS = [
    "silk organza", "cotton poplin", "heavy wool", "faux leather", "linen blend",
    "silk", "wool", "linen", "cashmere", "leather", "cotton",
    "denim", "chambray", "corduroy", "satin", "chiffon", "georgette",
    "velvet", "taffeta", "lace", "tweed", "organza", "jersey",
    "boucle", "crepe", "gabardine", "flannel", "tulle", "knit",
]

KNOWN_COLORS = [
    "midnight navy", "olive green", "emerald green", "forest green", "sage green", "mint green",
    "charcoal black", "obsidian black", "bone white", "warm ivory", "dusty rose", "hot pink",
    "burnt terracotta", "burnt orange", "sky blue", "light blue", "dark blue",
    "royal blue", "navy blue", "baby blue", "powder blue", "pastel blue",
    "grand cru", "terracotta", "emerald", "cobalt", "indigo", "teal", "turquoise", "cyan", "aqua", "blue",
    "lavender", "lilac", "violet", "plum", "mauve", "purple",
    "crimson", "burgundy", "wine", "maroon", "ruby", "red",
    "coral", "salmon", "peach", "rust", "orange",
    "forest", "olive", "sage", "mint", "green",
    "midnight", "charcoal", "obsidian", "slate", "grey", "gray", "silver", "black",
    "ivory", "cream", "ecru", "white",
    "blush", "rose", "pink",
    "camel", "beige", "khaki", "tan", "chocolate", "mocha", "espresso", "dark espresso", "cocoa", "taupe", "brown",
    "ochre", "mustard", "amber", "gold", "lemon", "yellow", "pastel",
]

COLOR_CANONICAL_ALIASES = {
    "grand cru": "burgundy",
    "forest": "forest green",
    "midnight": "midnight navy",
    "warm ivory": "ivory",
}

KNOWN_STYLES = [
    "avant-garde", "minimalist", "streetwear", "couture", "vintage",
    "structured", "flowing", "relaxed", "tailored", "oversized",
    "bohemian", "asymmetrical", "sculptural", "draped", "pleated",
]

REGION_KEYWORDS = {
    "collar": {"collar", "neckline", "lapel", "lapels", "hood"},
    "sleeves": {
        "sleeve", "sleeves", "sleeveless", "sleevesless",
        "cuff", "cuffs", "strap", "straps", "shoulder", "shoulders",
        "arm", "arms", "armhole", "armholes",
    },
    "waist": {"waist", "waistband", "belt", "cinch", "sash"},
    "hem": {"hem", "hemline", "slit", "train", "fringe", "length"},
    "pockets": {"pocket", "pockets", "zipper", "button", "buttons"},
    "bodice": {"bodice", "chest", "seam", "embroidery", "pleat", "pleats"},
}

LOCAL_EDIT_KEYWORDS = {
    kw for words in REGION_KEYWORDS.values() for kw in words
}

GLOBAL_EDIT_KEYWORDS = {
    "fabric", "material", "color", "colour", "colorway", "shade", "hue", "tone",
    "palette", "mood", "silhouette", "style", "fit", "vibe", "aesthetic",
    "pattern", "print", "texture", "overall", "entire", "look",
}


class LLMOrchestrator:
    """
    Core orchestrator that makes the LLM a control-loop decision maker,
    not just a one-shot prompt formatter.
    """

    LOCAL_EDIT_KEYWORDS = LOCAL_EDIT_KEYWORDS
    GLOBAL_EDIT_KEYWORDS = GLOBAL_EDIT_KEYWORDS

    def __init__(self, api_key: Optional[str] = None, provider: Optional[str] = None):
        self.provider = (provider or settings.LLM_PROVIDER or "auto").lower()
        self.openai_key = api_key or settings.OPENAI_API_KEY
        self.gemini_key = settings.GEMINI_API_KEY
        self.anthropic_key = settings.ANTHROPIC_API_KEY

    @property
    def active_provider(self) -> str:
        if self.provider == "heuristic":
            return "heuristic"
        if self.provider in ("openai", "gemini", "anthropic"):
            key_map = {
                "openai": self.openai_key,
                "gemini": self.gemini_key,
                "anthropic": self.anthropic_key,
            }
            return self.provider if key_map[self.provider] else "heuristic"
        # Auto-detect available provider
        if self.openai_key:
            return "openai"
        if self.gemini_key:
            return "gemini"
        if self.anthropic_key:
            return "anthropic"
        return "heuristic"

    def _call_external_llm_json(self, system_prompt: str, user_prompt: str) -> Optional[Dict[str, Any]]:
        """Calls configured external LLM provider and parses JSON response, or returns None."""
        provider = self.active_provider
        if provider == "heuristic":
            return None

        try:
            with httpx.Client(timeout=12.0) as client:
                if provider == "openai":
                    model = settings.LLM_MODEL or "gpt-4o-mini"
                    resp = client.post(
                        "https://api.openai.com/v1/chat/completions",
                        headers={"Authorization": f"Bearer {self.openai_key}"},
                        json={
                            "model": model,
                            "response_format": {"type": "json_object"},
                            "temperature": 0.2,
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                        },
                    )
                    resp.raise_for_status()
                    content = resp.json()["choices"][0]["message"]["content"]
                    return json.loads(content)

                if provider == "gemini":
                    model = settings.LLM_MODEL or "gemini-2.0-flash"
                    resp = client.post(
                        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                        params={"key": self.gemini_key},
                        json={
                            "contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}],
                            "generationConfig": {
                                "responseMimeType": "application/json",
                                "temperature": 0.2,
                            },
                        },
                    )
                    resp.raise_for_status()
                    text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                    return json.loads(text)

                if provider == "anthropic":
                    model = settings.LLM_MODEL or "claude-3-5-haiku-latest"
                    resp = client.post(
                        "https://api.anthropic.com/v1/messages",
                        headers={
                            "x-api-key": self.anthropic_key,
                            "anthropic-version": "2023-06-01",
                        },
                        json={
                            "model": model,
                            "max_tokens": 512,
                            "temperature": 0.2,
                            "system": system_prompt,
                            "messages": [{"role": "user", "content": user_prompt}],
                        },
                    )
                    resp.raise_for_status()
                    text = resp.json()["content"][0]["text"]
                    return json.loads(text)
        except Exception as exc:
            logger.warning(f"External LLM orchestration ({provider}) unavailable ({exc}); using heuristic fallback.")

        return None

    def _detect_category(self, lower_text: str) -> Optional[str]:
        for cat in KNOWN_CATEGORIES:
            if re.search(r"\b" + re.escape(cat.lower()) + r"e?s?\b", lower_text):
                return cat
        for alias, mapped_cat in CATEGORY_ALIASES.items():
            if re.search(r"\b" + re.escape(alias) + r"e?s?\b", lower_text):
                return mapped_cat
        return None

    def _extract_negative_constraints(self, lower_text: str) -> Tuple[str, List[str]]:
        """Separates 'no/without/not/remove <item>' phrases from positive prompt parsing."""
        exclusions: List[str] = []
        cleaned = lower_text

        def _capture(match: re.Match[str]) -> str:
            phrase = match.group(1).strip()
            exclusions.append(phrase)
            if phrase in {"sleeve", "sleeves"}:
                return "sleeveless"
            return " "

        cleaned = re.sub(
            r"\b(?:add\s+)?(?:no|without|not|avoid|exclude|excluding)\s+([a-z]+(?:\s+(?!(?:no|without|not|avoid|exclude|excluding|with|and|or|for|in|make|add)\b)[a-z]+)?)",
            _capture,
            cleaned,
        )
        cleaned = re.sub(
            r"\b(?:remove|drop|delete|skip)\s+(?:the\s+|any\s+)?(bow\s*tie|bowtie|bow|sleeves?|collar|belt|sash|pockets?|buttons?|lapels?|hood|ribbon)\b",
            _capture,
            cleaned,
        )
        # Normalize bow / sleeve aliases
        expanded: List[str] = []
        for item in exclusions:
            expanded.append(item)
            if item in {"bow", "bowtie", "bow tie"}:
                for b in ("bow", "bow tie", "bowtie"):
                    if b not in expanded:
                        expanded.append(b)
        # Deduplicate while preserving order
        seen = set()
        unique_exclusions = []
        for item in expanded:
            if item not in seen:
                seen.add(item)
                unique_exclusions.append(item)
        return re.sub(r"\s+", " ", cleaned).strip(), unique_exclusions

    @staticmethod
    def _normalize_color(raw_color: Optional[str]) -> Optional[str]:
        if not raw_color:
            return None
        c = raw_color.strip().lower()
        return COLOR_CANONICAL_ALIASES.get(c, c)

    def _detect_attributes(self, lower_text: str) -> Dict[str, Any]:
        positive_scan_text, exclusions = self._extract_negative_constraints(lower_text)

        detected_fabric: Optional[str] = None
        for fab in KNOWN_FABRICS:
            if re.search(r"\b" + re.escape(fab) + r"\b", positive_scan_text):
                detected_fabric = fab
                break

        detected_color: Optional[str] = None
        for col in KNOWN_COLORS:
            if re.search(r"\b" + re.escape(col) + r"\b", positive_scan_text):
                detected_color = self._normalize_color(col)
                break

        detected_style: Optional[str] = None
        for sty in KNOWN_STYLES:
            if re.search(r"\b" + re.escape(sty) + r"\b", positive_scan_text):
                detected_style = sty
                break

        detected_mood = "studio editorial"
        if any(w in positive_scan_text for w in ("breezy", "airy", "spring", "summer", "resort")):
            detected_mood = "breezy seasonal"
        elif any(w in positive_scan_text for w in ("dramatic", "bold", "dark", "evening", "gala")):
            detected_mood = "dramatic contrast"

        result: Dict[str, Any] = {
            "style": detected_style,
            "color": detected_color,
            "fabric": detected_fabric,
            "mood": detected_mood,
        }
        if exclusions:
            result["negative_constraints"] = exclusions
        return result

    def _build_refined_prompt(self, brief: Dict[str, Any]) -> str:
        category = (brief.get("category") or "garment").lower()
        attr_parts = [
            str(p).strip()
            for p in (brief.get("style"), brief.get("color"), brief.get("fabric"), category)
            if p and str(p).strip()
        ]
        attr_phrase = " ".join(attr_parts)
        mood = (brief.get("mood") or "studio editorial").strip()
        user_desc = (brief.get("user_description") or "").strip()
        if user_desc:
            if attr_phrase and attr_phrase.lower() != user_desc.lower():
                return f"{user_desc}, {attr_phrase}, garment-only product still life, {mood}"
            return f"{user_desc}, garment-only product still life, {mood}"
        return f"a single centered {attr_phrase}, garment-only still life, {mood}"

    def structure_brief(self, raw_text: str) -> Tuple[Dict[str, Any], Optional[str]]:
        """
        Structures a free-text brief into {category, style, color, fabric, mood}.
        If the garment category is completely missing or ambiguous, returns
        a single clarifying question without generating (BR002).
        """
        text = raw_text.strip()
        lower_text = text.lower()

        # Optional LLM path
        llm_data = self._call_external_llm_json(
            system_prompt=(
                "You are a fashion design brief parser. Return strict JSON with keys: "
                "category (one of Dress, Jacket, Coat, Pants, Shirt, Top, Skirt, Sweater, Suit, Jumpsuit, Shorts, Hoodie, or null if unclear), "
                "style, color, fabric, mood, clarifying_question (string if category is null else null)."
            ),
            user_prompt=f"Design brief: {text}",
        )
        if isinstance(llm_data, dict):
            raw_cat = llm_data.get("category")
            norm_cat = None
            if isinstance(raw_cat, str) and raw_cat.strip():
                norm_cat = self._detect_category(raw_cat.lower()) or (
                    raw_cat.strip().capitalize() if raw_cat.strip().capitalize() in KNOWN_CATEGORIES else None
                )
            if norm_cat:
                structured = {
                    "category": norm_cat,
                    "style": llm_data.get("style") or None,
                    "color": llm_data.get("color") or None,
                    "fabric": llm_data.get("fabric") or None,
                    "mood": str(llm_data.get("mood") or "studio editorial"),
                    "user_description": text,
                }
                structured["refined_prompt"] = self._build_refined_prompt(structured)
                return structured, None
            if llm_data.get("clarifying_question"):
                attrs = self._detect_attributes(lower_text)
                return {"category": None, "raw": raw_text, **attrs}, str(llm_data["clarifying_question"])

        # Deterministic Heuristic Parser
        attrs = self._detect_attributes(lower_text)
        detected_category = self._detect_category(lower_text)

        if not detected_category:
            clarifying_question = (
                "What type of garment would you like to design? "
                "(e.g. an evening dress, tailored jacket, coat, or relaxed trousers)"
            )
            return {"category": None, "raw": raw_text, **attrs}, clarifying_question

        structured = {
            "category": detected_category,
            **attrs,
            "user_description": text,
        }
        structured["refined_prompt"] = self._build_refined_prompt(structured)
        return structured, None

    extract_structured_brief = structure_brief

    def merge_clarification(
        self,
        original_brief_text: str,
        clarification_answer: str,
        prior_brief: Optional[Dict[str, Any]] = None,
    ) -> Tuple[Dict[str, Any], Optional[str]]:
        """Combines an ambiguous original brief with the designer's clarifying answer."""
        combined = f"{original_brief_text.strip()} {clarification_answer.strip()}".strip()
        structured, question = self.structure_brief(combined)
        if not structured.get("category"):
            # Try parsing just the answer if phrasing masked the noun
            ans_cat = self._detect_category(clarification_answer.lower())
            if ans_cat:
                base_attrs = {k: v for k, v in (prior_brief or {}).items() if k in ("style", "color", "fabric", "mood") and v}
                merged = {
                    "category": ans_cat,
                    "style": base_attrs.get("style") or structured.get("style"),
                    "color": base_attrs.get("color") or structured.get("color"),
                    "fabric": base_attrs.get("fabric") or structured.get("fabric"),
                    "mood": base_attrs.get("mood", structured.get("mood", "studio editorial")),
                    "user_description": combined,
                }
                merged["refined_prompt"] = self._build_refined_prompt(merged)
                return merged, None
        return structured, question

    def _detect_target_region(self, text: str) -> str:
        for region, keywords in REGION_KEYWORDS.items():
            if any(re.search(r"\b" + re.escape(kw) + r"\b", text) for kw in keywords):
                return region
        return "bodice"

    def route_feedback(
        self, feedback_text: str, current_brief: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Decides whether feedback is a local fix (Inpaint), exploration (Variation),
        or a global redesign (Regenerate). Satisfies PRD Document 8.2 and ADR-005.
        """
        text = feedback_text.lower()
        brief_copy = dict(current_brief or {})

        llm_route = self._call_external_llm_json(
            system_prompt=(
                "You route fashion design feedback to one operation: 'inpaint' (local detail like collar/sleeves/waist/hem/pockets), "
                "'variation' (explore similar options/angles), or 'generate' (global silhouette/fabric/color/mood change). "
                "Return strict JSON with keys: operation, reasoning, target_region (collar|sleeves|waist|hem|pockets|bodice|full), updated_brief."
            ),
            user_prompt=f"Current brief: {json.dumps(brief_copy)}\nDesigner feedback: {feedback_text}",
        )
        if isinstance(llm_route, dict) and llm_route.get("operation") in {op.value for op in RoutedOperation}:
            updated = llm_route.get("updated_brief")
            merged_brief = dict(brief_copy)
            if isinstance(updated, dict):
                merged_brief.update({k: v for k, v in updated.items() if v})

            requested_color = next(
                (
                    self._normalize_color(color)
                    for color in KNOWN_COLORS
                    if re.search(r"\b" + re.escape(color) + r"\b", text)
                ),
                None,
            )
            non_color_edit = re.search(
                r"\b(?:sleeves?|collar|neckline|waist|hem|pockets?|belt|fabric|material|"
                r"silhouette|style|pattern|print|embroidery|fit|length|shape)\b",
                text,
            )
            if requested_color and not non_color_edit and re.search(
                r"\b(?:color|colour|colorway|shade|hue|tone|make|change|turn|switch|to)\b",
                text,
            ):
                old_color = str(brief_copy.get("color") or "").strip()
                description = str(merged_brief.get("user_description") or "")
                if old_color and old_color.lower() != requested_color:
                    description = re.sub(
                        r"\b" + re.escape(old_color) + r"\b",
                        requested_color,
                        description,
                        flags=re.IGNORECASE,
                    )
                merged_brief["color"] = requested_color
                merged_brief.pop("concept_colors", None)
                merged_brief.pop("color_mode", None)
                if description:
                    merged_brief["user_description"] = description
                merged_brief["refined_prompt"] = self._build_refined_prompt(merged_brief)
                return {
                    "operation": RoutedOperation.VARIATION.value,
                    "reasoning": f"Model-guided colorway edit to {requested_color}; preserving the selected design and image composition.",
                    "target_region": "color_shift",
                    "updated_brief": merged_brief,
                }

            merged_brief["refined_prompt"] = self._build_refined_prompt(merged_brief)
            return {
                "operation": llm_route["operation"],
                "reasoning": str(llm_route.get("reasoning") or "LLM routed design feedback."),
                "target_region": str(llm_route.get("target_region") or "bodice"),
                "updated_brief": merged_brief,
            }

        # Clean leading conversational filler phrases
        clean_fb = re.sub(
            r"^(?:please\s+|can\s+you\s+|i\s+want\s+(?:you\s+)?to\s+|keep\s+everything\s+(?:the\s+same|else\s+the\s+same)\s+(?:but|and)\s+)+",
            "",
            text,
            flags=re.IGNORECASE,
        ).strip()
        positive_fb_text, fb_exclusions = self._extract_negative_constraints(clean_fb)
        if fb_exclusions:
            prior_excl = list(brief_copy.get("negative_constraints") or [])
            brief_copy["negative_constraints"] = list(dict.fromkeys([*prior_excl, *fb_exclusions]))

        mods: List[str] = list(brief_copy.get("design_modifications") or [])
        updated_desc = str(brief_copy.get("user_description") or "").strip()
        # Remove negated items (longest-first, e.g. 'bow tie' before 'bow') from prior description
        for excl in sorted(fb_exclusions, key=len, reverse=True):
            if excl not in {"sleeve", "sleeves"} and updated_desc:
                updated_desc = re.sub(
                    r"\b(?:with\s+(?:a\s+)?)?" + re.escape(excl) + r"s?\b",
                    "",
                    updated_desc,
                    flags=re.IGNORECASE,
                ).strip(" ,.")

        # Clear conflicting sleeve exclusions if the designer positively asks to add sleeves, or mark sleeveless cleanly
        if "sleeveless" in positive_fb_text:
            updated_desc = re.sub(
                r"\b(?:with\s+)?(?:long|short|half|cap|full|puffed|puff|bell)?\s*sleeves?\b",
                "",
                updated_desc,
                flags=re.IGNORECASE,
            ).strip(" ,.")
            if "sleeveless" not in updated_desc.lower():
                updated_desc = f"sleeveless {updated_desc}".strip()
            prior_excl = list(brief_copy.get("negative_constraints") or [])
            for sl in ("sleeve", "sleeves"):
                if sl not in prior_excl:
                    prior_excl.append(sl)
            brief_copy["negative_constraints"] = prior_excl
        elif re.search(r"\b(?:sleeve|sleeves)\b", positive_fb_text):
            if brief_copy.get("negative_constraints"):
                brief_copy["negative_constraints"] = [
                    e for e in brief_copy["negative_constraints"] if e not in {"sleeve", "sleeves"}
                ]
            updated_desc = re.sub(r"\bsleeveless\b", "", updated_desc, flags=re.IGNORECASE).strip(" ,.")
            if any(kw in positive_fb_text for kw in ("short", "shorter", "cap", "half", "crop")):
                brief_copy["style"] = "short cap sleeves"
                if "short cap sleeves" not in updated_desc.lower():
                    updated_desc = f"{updated_desc}, with short cap sleeves and bare forearms".strip(" ,.")

        matched_local = [kw for kw in sorted(self.LOCAL_EDIT_KEYWORDS) if re.search(r"\b" + re.escape(kw) + r"\b", text)]
        matched_global = [kw for kw in sorted(self.GLOBAL_EDIT_KEYWORDS) if re.search(r"\b" + re.escape(kw) + r"\b", text)]
        structural_globals = {
            "color", "colour", "colorway", "palette", "shade", "hue", "tone",
            "silhouette", "fabric", "material", "overall", "entire", "style", "look",
        }
        is_global_color_request = (not matched_local) or any(g in structural_globals for g in matched_global)

        new_color_applied: Optional[str] = None
        new_fabric_applied: Optional[str] = None
        new_style_applied: Optional[str] = None

        for col in KNOWN_COLORS:
            if re.search(r"\b" + re.escape(col) + r"\b", positive_fb_text):
                norm_col = self._normalize_color(col) or col
                if is_global_color_request:
                    old_col = brief_copy.get("color")
                    if old_col and old_col != norm_col and updated_desc:
                        updated_desc = re.sub(r"\b" + re.escape(str(old_col)) + r"\b", norm_col, updated_desc, flags=re.IGNORECASE)
                    # Strip any other leftover conflicting color words from old user_description
                    if updated_desc:
                        for stale_col in KNOWN_COLORS:
                            if stale_col != norm_col and stale_col != col:
                                updated_desc = re.sub(
                                    r"\b" + re.escape(stale_col) + r"\b",
                                    "",
                                    updated_desc,
                                    flags=re.IGNORECASE,
                                )
                        updated_desc = re.sub(r"\b(?:and|&)\s*,", ",", updated_desc)
                        updated_desc = re.sub(r"\s+\b(?:and|&)\b\s+", " ", updated_desc)
                        updated_desc = re.sub(r"^(?:and|&)\s+", "", updated_desc, flags=re.IGNORECASE)
                        updated_desc = re.sub(r"\s{2,}", " ", updated_desc).strip(" ,.&")
                    brief_copy["color"] = norm_col
                    brief_copy.pop("concept_colors", None)
                    brief_copy.pop("color_mode", None)
                new_color_applied = norm_col
                break
        for fab in KNOWN_FABRICS:
            if re.search(r"\b" + re.escape(fab) + r"\b", positive_fb_text):
                if is_global_color_request:
                    old_fab = brief_copy.get("fabric")
                    if old_fab and old_fab != fab and updated_desc:
                        updated_desc = re.sub(r"\b" + re.escape(str(old_fab)) + r"\b", fab, updated_desc, flags=re.IGNORECASE)
                    brief_copy["fabric"] = fab
                new_fabric_applied = fab
                break
        for sty in KNOWN_STYLES:
            if re.search(r"\b" + re.escape(sty) + r"\b", positive_fb_text):
                old_sty = brief_copy.get("style")
                if old_sty and old_sty != sty and updated_desc:
                    updated_desc = re.sub(r"\b" + re.escape(str(old_sty)) + r"\b", sty, updated_desc, flags=re.IGNORECASE)
                brief_copy["style"] = sty
                new_style_applied = sty
                break
        if updated_desc:
            brief_copy["user_description"] = re.sub(r"\s{2,}", " ", updated_desc).strip(" ,.")

        cur_desc_lower = str(brief_copy.get("user_description") or "").lower()
        has_back_orientation = any(
            kw in cur_desc_lower for kw in ("open back", "backless", "low back", "rear view", "back view", "from behind")
        )
        is_neckline_request = any(
            re.search(r"\b" + re.escape(w) + r"\b", text)
            for w in ("neckline", "neck", "v-neck", "plunge", "plunging", "sweetheart", "collar", "scoop neck", "collarbones", "cleavage")
        )

        # Camera perspective / angle change requests (cannot be handled by 2D inpainting!)
        # Also triggers if user requests a front neckline/collar on an open-back or rear-view silhouette!
        is_front_view = any(
            re.search(r"\b" + re.escape(w) + r"\b", text)
            for w in (
                "front", "front view", "from the front", "show front", "show the front",
                "facing front", "facing forward", "facing camera", "frontal", "turn around"
            )
        ) or (has_back_orientation and is_neckline_request)
        is_back_view = any(
            re.search(r"\b" + re.escape(w) + r"\b", text)
            for w in (
                "back view", "from the back", "from behind", "show back", "show the back", "rear view"
            )
        )
        is_side_view = any(
            re.search(r"\b" + re.escape(w) + r"\b", text)
            for w in (
                "side view", "side profile", "profile view", "from the side", "3/4 view"
            )
        )

        if is_front_view or is_back_view or is_side_view:
            angle_name = "front view" if is_front_view else ("back view" if is_back_view else "side view")
            angle_phrase = "symmetrical front view, facing camera, frontal studio portrait" if is_front_view else (
                "rear view from behind, back view studio portrait" if is_back_view else "side profile view studio portrait"
            )
            brief_copy["view_angle"] = angle_phrase
            cur_desc = str(brief_copy.get("user_description") or "").strip()
            cur_desc = re.sub(r",?\s*(?:front|back|rear|side|profile)\s*view\b[^,.]*", "", cur_desc, flags=re.IGNORECASE).strip(" ,.")

            neck_detail = ""
            if is_front_view:
                cur_desc = re.sub(r",?\s*(?:and\s+)?(?:an\s+)?(?:open\s*back|backless|low\s*back)\b[^,.]*", "", cur_desc, flags=re.IGNORECASE).strip(" ,.")
                if is_neckline_request:
                    neck_match = re.search(r"\b((?:deep|plunging|sweetheart|v-neck|scoop|halter|cowl|boat|square)\s*(?:neckline|neck|collar)?)\b", text)
                    neck_detail = neck_match.group(1).strip() if neck_match else "deep neckline"
                    if "neck" not in neck_detail and "collar" not in neck_detail:
                        neck_detail += " neckline"
                    cur_desc = f"{cur_desc}, with a {neck_detail}".strip(" ,.")

            brief_copy["user_description"] = f"{cur_desc}, {angle_phrase}".strip(" ,.")
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)

            reasoning_text = (
                f"Front neckline requested on rear-view silhouette. Switching camera perspective to front view and re-rendering with {neck_detail}."
                if (has_back_orientation and is_neckline_request and neck_detail)
                else f"Camera perspective change to {angle_name}. Re-rendering full garment from the requested angle."
            )
            return {
                "operation": RoutedOperation.GENERATE.value,
                "reasoning": reasoning_text,
                "target_region": "full",
                "updated_brief": brief_copy,
            }

        # Explicit variation requests
        if any(w in text for w in ("more like this", "variation", "variations", "options", "different angle", "similar")):
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            return {
                "operation": RoutedOperation.VARIATION.value,
                "reasoning": "Exploring aesthetic variations around current concept direction.",
                "target_region": "full",
                "updated_brief": brief_copy,
            }

        # Targeted border / trim / edging refinement
        is_border_request = bool(re.search(r"\b(?:border|borders|trim|trimming|piping|edging)\b", text))
        if is_border_request:
            if any(w in text for w in ("thinner", "narrow", "narrower", "delicate", "fine", "slim", "slender")):
                if re.search(r"\b(?:golden|gold)\s*borders?\b", updated_desc, re.IGNORECASE):
                    updated_desc = re.sub(r"\b(?:golden|gold)\s*borders?\b", "thinner refined golden borders", updated_desc, flags=re.IGNORECASE)
                elif re.search(r"\bborders?\b", updated_desc, re.IGNORECASE):
                    updated_desc = re.sub(r"\bborders?\b", "thinner delicate borders", updated_desc, flags=re.IGNORECASE)
                else:
                    updated_desc = f"{updated_desc}, with thinner refined borders".strip(" ,.")
                mods.append("Borders refined and made thinner")
            else:
                if re.search(r"\bborders?\b", updated_desc, re.IGNORECASE):
                    updated_desc = re.sub(r"\bborders?\b", "finely detailed refined borders", updated_desc, flags=re.IGNORECASE)
                else:
                    updated_desc = f"{updated_desc}, with finely detailed refined borders".strip(" ,.")
                mods.append("Borders refined with high-definition detailing")

            brief_copy["user_description"] = re.sub(r"\s{2,}", " ", updated_desc).strip(" ,.")
            brief_copy["design_modifications"] = mods
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            return {
                "operation": RoutedOperation.VARIATION.value,
                "reasoning": "Targeted border refinement. Preserving approved garment silhouette and composition.",
                "target_region": "borders",
                "updated_brief": brief_copy,
            }

        # Targeted embroidery / needlework / pattern refinement
        is_embroidery_request = bool(re.search(r"\b(?:embroidery|embroidered|needlework|threadwork|filigree|lace)\b", text))
        if is_embroidery_request:
            target_reg = "embroidery"
            if any(w in text for w in ("sleeve", "sleeves", "arm", "arms")):
                updated_desc = f"{updated_desc}, with subtle intricate embroidery detailing on the sleeves".strip(" ,.")
                mods.append("Subtle intricate embroidery added to sleeves")
                target_reg = "sleeves"
            else:
                updated_desc = f"{updated_desc}, with subtle refined intricate embroidery".strip(" ,.")
                mods.append("Subtle intricate embroidery refined")

            brief_copy["user_description"] = re.sub(r"\s{2,}", " ", updated_desc).strip(" ,.")
            brief_copy["design_modifications"] = mods
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            return {
                "operation": RoutedOperation.VARIATION.value,
                "reasoning": "Targeted embroidery refinement. Preserving existing garment structure and texture.",
                "target_region": target_reg,
                "updated_brief": brief_copy,
            }

        # Combined color and sleeve/sleeveless edits must stay one source-image
        # refinement. This prevents a color change from discarding the sleeve edit,
        # or vice versa, and keeps the approved pose and composition.
        is_sleeve_request = bool(re.search(r"\b(?:sleeve|sleeves|sleeveless)\b", text))
        if is_sleeve_request and new_color_applied:
            old_color = brief_copy.get("color")
            if old_color and old_color != new_color_applied:
                updated_desc = re.sub(
                    r"\b" + re.escape(str(old_color)) + r"\b",
                    new_color_applied,
                    updated_desc,
                    flags=re.IGNORECASE,
                )
            brief_copy["color"] = new_color_applied
            brief_copy.pop("concept_colors", None)
            brief_copy.pop("color_mode", None)
            mods.append(f"Garment color changed to {new_color_applied}")
            brief_copy["user_description"] = re.sub(r"\s{2,}", " ", updated_desc).strip(" ,.")
            brief_copy["design_modifications"] = mods
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            return {
                "operation": RoutedOperation.VARIATION.value,
                "reasoning": f"Combined color and sleeve refinement to {new_color_applied}. Regenerating the selected image while preserving its composition.",
                "target_region": "full",
                "updated_brief": brief_copy,
            }

        # Targeted sleeve modification (e.g. "make the sleeves longer", "full sleeves")
        is_sleeve_request = bool(re.search(r"\b(?:sleeve|sleeves)\b", text))
        if is_sleeve_request and any(w in text for w in ("longer", "long", "full", "full-length", "extend", "elongated", "length")):
            updated_desc = re.sub(r"\b(?:sleeveless|short\s+sleeves?|cap\s+sleeves?)\b", "", updated_desc, flags=re.IGNORECASE)
            updated_desc = f"{updated_desc}, with elongated full-length sleeves".strip(" ,.")
            mods.append("Sleeves extended to full length")
            brief_copy["style"] = "full sleeves"
            brief_copy["user_description"] = re.sub(r"\s{2,}", " ", updated_desc).strip(" ,.")
            brief_copy["design_modifications"] = mods
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            return {
                "operation": RoutedOperation.INPAINT.value,
                "reasoning": "Targeted sleeve elongation. Preserving approved garment silhouette and bodice.",
                "target_region": "sleeves",
                "updated_brief": brief_copy,
            }

        # Targeted neckline modification (excluding explicit collar / lapel local element requests)
        if is_neckline_request and not is_front_view and not any(w in text for w in ("collar", "lapel", "lapels")):
            neck_match = re.search(r"\b((?:deep|plunging|sweetheart|v-neck|scoop|halter|cowl|boat|square)\s*(?:neckline|neck|collar)?)\b", text)
            neck_name = neck_match.group(1).strip() if neck_match else "refined neckline"
            updated_desc = f"{updated_desc}, with a {neck_name}".strip(" ,.")
            mods.append(f"Neckline updated to {neck_name}")
            brief_copy["user_description"] = re.sub(r"\s{2,}", " ", updated_desc).strip(" ,.")
            brief_copy["design_modifications"] = mods
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            return {
                "operation": RoutedOperation.INPAINT.value,
                "reasoning": f"Targeted neckline refinement to {neck_name}. Preserving garment structure.",
                "target_region": "collar",
                "updated_brief": brief_copy,
            }

        # Pure color / colorway shift (no silhouette, sleeve, fabric-material, or local-part change):
        # keep the exact garment silhouette and shift its colorway via variations/recolor
        has_structural_change = (
            "sleeveless" in positive_fb_text
            or bool(fb_exclusions)
            or new_fabric_applied is not None
            or new_style_applied is not None
            or any(
                re.search(r"\b" + re.escape(w) + r"\b", text)
                for w in ("silhouette", "material", "overall", "entire", "style", "redesign", "flowy", "fitted", "oversized")
            )
        )
        if not has_structural_change and new_color_applied and not matched_local:
            brief_copy["color"] = new_color_applied
            mods.append(f"Garment color changed to {new_color_applied}")
            brief_copy["design_modifications"] = mods
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            return {
                "operation": RoutedOperation.VARIATION.value,
                "reasoning": f"Model-guided colorway edit to {new_color_applied}. Preserving the selected design and composition.",
                "target_region": "color_shift",
                "updated_brief": brief_copy,
            }

        # Global structural / palette / material / explicit color change takes precedence over local masks
        if (
            (matched_global and (not matched_local or any(g in structural_globals for g in matched_global)))
            or (not matched_local and (new_color_applied or new_fabric_applied or new_style_applied))
        ):
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            changed = ", ".join(matched_global) or ", ".join(
                x for x in (new_color_applied, new_fabric_applied, new_style_applied) if x
            )
            return {
                "operation": RoutedOperation.GENERATE.value,
                "reasoning": f"Broad structural change to garment ({changed}). Routing to full regeneration.",
                "target_region": "full",
                "updated_brief": brief_copy,
            }

        if matched_local:
            region = self._detect_target_region(text)
            brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
            return {
                "operation": RoutedOperation.INPAINT.value,
                "reasoning": f"Targeted adjustment to garment sub-element ({', '.join(matched_local)}). Routing to local inpainting.",
                "target_region": region,
                "updated_brief": brief_copy,
            }

        # Default localized refinement preserving silhouette via variation
        mods.append(clean_fb)
        brief_copy["design_modifications"] = mods
        brief_copy["refined_prompt"] = self._build_refined_prompt(brief_copy)
        return {
            "operation": RoutedOperation.VARIATION.value,
            "reasoning": "Instruction interpreted as localized refinement. Preserving approved silhouette.",
            "target_region": "detail",
            "updated_brief": brief_copy,
        }
