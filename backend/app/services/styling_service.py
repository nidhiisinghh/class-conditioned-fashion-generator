"""
Weave Haute Couture Styling Folio Service
Generates haute couture runway styling packages (fine jewelry, footwear, minaudière, beauty direction,
and colorway harmonies) tailored to the generated garment's category, fabric, color, and silhouette.
"""

import logging
from typing import Any, Dict, List, Optional
from backend.app.models.models import ConceptImage, Generation

logger = logging.getLogger(__name__)

COLORWAY_DATABASE: Dict[str, Dict[str, Any]] = {
    "crimson": {
        "primary": {"name": "Deep Crimson", "hex": "#8B1E2D", "role": "Primary Fabric"},
        "metal": {"name": "Burnished 22k Gold", "hex": "#D4AF37", "role": "Fine Metalwork"},
        "lining": {"name": "Antique Bronze Silk", "hex": "#6E4720", "role": "Lining & Trims"},
        "leather": {"name": "Cabernet Box Calf", "hex": "#4A121A", "role": "Leather Accent"},
        "gem": "Burmese Rubies & Uncut Polki Diamonds",
    },
    "burgundy": {
        "primary": {"name": "Grand Cru Burgundy", "hex": "#581825", "role": "Primary Fabric"},
        "metal": {"name": "Fairmined Yellow Gold", "hex": "#C5A059", "role": "Fine Metalwork"},
        "lining": {"name": "Mulberry Habotai", "hex": "#3E121B", "role": "Lining & Trims"},
        "leather": {"name": "Bordeaux Suede", "hex": "#351218", "role": "Leather Accent"},
        "gem": "Garnet & Pavé Diamond Accents",
    },
    "emerald": {
        "primary": {"name": "Imperial Emerald", "hex": "#1B4D3E", "role": "Primary Fabric"},
        "metal": {"name": "18k Polished Gold", "hex": "#E6CA65", "role": "Fine Metalwork"},
        "lining": {"name": "Mint Glaze Silk", "hex": "#A8D5BA", "role": "Lining & Trims"},
        "leather": {"name": "Malachite Gloss Calf", "hex": "#0D281E", "role": "Leather Accent"},
        "gem": "Colombian Emeralds & Baguette Diamonds",
    },
    "navy": {
        "primary": {"name": "Midnight Sapphire", "hex": "#1A243D", "role": "Primary Fabric"},
        "metal": {"name": "Cool Platinum", "hex": "#E5E4E2", "role": "Fine Metalwork"},
        "lining": {"name": "Celestial Powder Blue", "hex": "#A2B8D1", "role": "Lining & Trims"},
        "leather": {"name": "Obsidian Box Calf", "hex": "#0F1420", "role": "Leather Accent"},
        "gem": "Ceylon Sapphires & Brilliant-cut Diamonds",
    },
    "black": {
        "primary": {"name": "Obsidian Noir", "hex": "#141414", "role": "Primary Fabric"},
        "metal": {"name": "Gilded Brass & Ruthenium", "hex": "#C5A059", "role": "Fine Metalwork"},
        "lining": {"name": "Smoky Charcoal Organza", "hex": "#3A3A3A", "role": "Lining & Trims"},
        "leather": {"name": "Gloss Patent Calf", "hex": "#080808", "role": "Leather Accent"},
        "gem": "Black Spinel & Diamond Chandelier Drops",
    },
    "noir": {
        "primary": {"name": "Obsidian Noir", "hex": "#141414", "role": "Primary Fabric"},
        "metal": {"name": "Gilded Brass & Ruthenium", "hex": "#C5A059", "role": "Fine Metalwork"},
        "lining": {"name": "Smoky Charcoal Organza", "hex": "#3A3A3A", "role": "Lining & Trims"},
        "leather": {"name": "Gloss Patent Calf", "hex": "#080808", "role": "Leather Accent"},
        "gem": "Black Spinel & Diamond Chandelier Drops",
    },
    "ivory": {
        "primary": {"name": "Luminous Raw Ivory", "hex": "#F8F6F0", "role": "Primary Fabric"},
        "metal": {"name": "Champagne Warm Gold", "hex": "#DFCFB2", "role": "Fine Metalwork"},
        "lining": {"name": "Alabaster Silk Charmeuse", "hex": "#EDE8DE", "role": "Lining & Trims"},
        "leather": {"name": "Natural Vachetta Saddle", "hex": "#C4B296", "role": "Leather Accent"},
        "gem": "South Sea Baroque Pearls & Yellow Diamonds",
    },
    "white": {
        "primary": {"name": "Pure Chalk White", "hex": "#FFFFFF", "role": "Primary Fabric"},
        "metal": {"name": "Rhodium-Plated Platinum", "hex": "#D8DCE0", "role": "Fine Metalwork"},
        "lining": {"name": "Frost Tulle", "hex": "#F2F4F7", "role": "Lining & Trims"},
        "leather": {"name": "Blanc Craie Nappa", "hex": "#EAEAE6", "role": "Leather Accent"},
        "gem": "D-Flawless Diamonds & White Agate",
    },
    "gold": {
        "primary": {"name": "Burnished Gold Brocade", "hex": "#D4AF37", "role": "Primary Fabric"},
        "metal": {"name": "18k Yellow Gold", "hex": "#E6CA65", "role": "Fine Metalwork"},
        "lining": {"name": "Warm Bisque Organza", "hex": "#F4E3B5", "role": "Lining & Trims"},
        "leather": {"name": "Espresso Suede", "hex": "#2B1B17", "role": "Leather Accent"},
        "gem": "Champagne Diamonds & Honey Topaz",
    },
    "silver": {
        "primary": {"name": "Liquid Mercury Silver", "hex": "#D1D5DB", "role": "Primary Fabric"},
        "metal": {"name": "High-Polish Platinum", "hex": "#E5E4E2", "role": "Fine Metalwork"},
        "lining": {"name": "Slate Silk Georgette", "hex": "#8B95A5", "role": "Lining & Trims"},
        "leather": {"name": "Silver Mirrored Specchio", "hex": "#F3F4F6", "role": "Leather Accent"},
        "gem": "Cushion-cut Diamonds & Moonstone",
    },
    "pink": {
        "primary": {"name": "Petal Blush Satin", "hex": "#E8B4B8", "role": "Primary Fabric"},
        "metal": {"name": "18k Rose Gold", "hex": "#B76E79", "role": "Fine Metalwork"},
        "lining": {"name": "Cashmere Nude Habotai", "hex": "#F3E3DD", "role": "Lining & Trims"},
        "leather": {"name": "Muted Plum Leather", "hex": "#5B3A49", "role": "Leather Accent"},
        "gem": "Morganite & Pink Tourmaline",
    },
}

DEFAULT_PALETTE = {
    "primary": {"name": "Atelier Couture Silk", "hex": "#581825", "role": "Primary Fabric"},
    "metal": {"name": "Fairmined Yellow Gold", "hex": "#D4AF37", "role": "Fine Metalwork"},
    "lining": {"name": "Warm Alabaster Habotai", "hex": "#F4EBE1", "role": "Lining & Trims"},
    "leather": {"name": "Espresso Calfskin", "hex": "#2C1B18", "role": "Leather Accent"},
    "gem": "Emerald & Pavé Diamond Accents",
}


class StylingFolioService:
    """Computes comprehensive haute couture styling packages for concept looks."""

    def build_folio(
        self,
        concept: ConceptImage,
        generation: Optional[Generation] = None,
        look_index: int = 1,
    ) -> Dict[str, Any]:
        """Generates the Head-to-Toe Couture Folio dictionary."""
        gen = generation or concept.generation
        structured_brief = dict((gen.structured_brief if gen else None) or {})

        # Pin concept-specific colorway if multi-colorway batch
        if isinstance(structured_brief.get("concept_colors"), list) and gen:
            colors_list = structured_brief["concept_colors"]
            idx = next((i for i, c in enumerate(gen.concepts or []) if c.id == concept.id), None)
            if idx is not None and idx < len(colors_list) and colors_list[idx]:
                structured_brief["color"] = colors_list[idx]

        category = (structured_brief.get("category") or "Dress").strip().capitalize()
        fabric = (structured_brief.get("fabric") or "Silk").strip().capitalize()
        color = (structured_brief.get("color") or "Burgundy").strip().lower()
        style = (structured_brief.get("style") or "Haute Couture").strip()
        mood = (structured_brief.get("mood") or "Studio Editorial").strip()
        raw_text = (gen.raw_brief_text if gen else None) or ""

        # Colorway Harmonies
        matched_color_key = next((k for k in COLORWAY_DATABASE if k in color), None)
        palette_spec = COLORWAY_DATABASE.get(matched_color_key, DEFAULT_PALETTE)
        palette_list = [
            palette_spec["primary"],
            palette_spec["metal"],
            palette_spec["lining"],
            palette_spec["leather"],
        ]

        # Look Title
        color_display = color.capitalize() if color else "Atelier"
        look_title = f"Look {look_index}: {color_display} {fabric} {category}"

        # Jewelry Curation
        jewelry = self._curate_jewelry(category, fabric, style, palette_spec, raw_text)

        # Footwear Curation
        footwear = self._curate_footwear(category, fabric, palette_spec)

        # Minaudière / Bag Curation
        bag = self._curate_bag(category, fabric, palette_spec)

        # Beauty Direction
        beauty = self._curate_beauty(category, style, mood, color)

        # Salon Context
        salon_context = self._curate_salon_context(category, style, mood)

        return {
            "concept_id": concept.id,
            "look_index": look_index,
            "look_title": look_title,
            "garment_specs": {
                "category": category,
                "fabric": fabric,
                "color": color_display,
                "silhouette": style,
                "mood": mood,
                "drape_note": f"Weighted {fabric} with fluid drape calibrated for salon runway motion.",
            },
            "palette": palette_list,
            "jewelry": jewelry,
            "footwear": footwear,
            "bag": bag,
            "beauty": beauty,
            "salon_context": salon_context,
        }

    def _curate_jewelry(
        self,
        category: str,
        fabric: str,
        style: str,
        palette_spec: Dict[str, Any],
        raw_text: str,
    ) -> Dict[str, Any]:
        metal = palette_spec["metal"]["name"]
        gem = palette_spec.get("gem", "Pavé Diamonds & South Sea Pearls")
        cat_lower = category.lower()
        text_lower = raw_text.lower()

        is_plunging_or_gown = any(w in cat_lower or w in text_lower for w in ["dress", "gown", "anarkali", "plunging", "sweetheart"])
        is_high_neck_or_suit = any(w in cat_lower or w in text_lower for w in ["suit", "blazer", "coat", "high neck", "collar", "jacket"])

        if is_high_neck_or_suit:
            headline = f"Sculptural Ear Cuffs & Architectural {metal} Signet"
            placement_guide = (
                "Keep neckline completely unencumbered to let the sharp tailoring speak. "
                "Draw high visual contrast to temples with sculptural ear clips and an artisanal index cocktail ring."
            )
            pieces = [
                {
                    "type": "Earrings",
                    "name": f"Architectural Molten {metal} Ear Cuffs",
                    "materials": f"{metal}, Bezel-set {gem}",
                    "notes": "Hugs the cartilage securely, adding asymmetric runway tension to tailored shoulders.",
                },
                {
                    "type": "Brooch / Lapel",
                    "name": f"Geometric Faceted {metal} Pin",
                    "materials": f"{metal} with baguette-cut emerald accents",
                    "notes": "Affixed to left lapel at a 45-degree angle to catch directional spotlights.",
                },
                {
                    "type": "Ring",
                    "name": "Bespoke Sculpted Cocktail Ring",
                    "materials": f"Brushed {metal} with center cushion-cut stone",
                    "notes": "Worn on the index finger for assertive salon poise.",
                },
            ]
        elif is_plunging_or_gown:
            headline = f"Cascading Chandelier Pendants & Clavicle {metal} Riviere"
            placement_guide = (
                "Allow bare collarbones to highlight the fluid silhouette drop. "
                "Cascade high-carat tiered chandelier ear pendants that reflect motion as the gown sweeps forward."
            )
            pieces = [
                {
                    "type": "Earrings",
                    "name": f"Tiered Grand Chandelier Ear Pendants",
                    "materials": f"Handmade {metal}, {gem}",
                    "notes": "Cascades 65mm down the neck with articulated articulated joints that sway with stride.",
                },
                {
                    "type": "Necklace / Collar",
                    "name": f"Flexible Clavicle Riviere Collar",
                    "materials": f"Articulated {metal} setting with graduated stones",
                    "notes": "Rests delicately on the hollow of the throat without cluttering the décolletage.",
                },
                {
                    "type": "Ring / Bracelet",
                    "name": f"Bespoke Wrap Haathphool / Wrist Bangle",
                    "materials": f"Hammered {metal} with pavé diamond edging",
                    "notes": "Adds subtle sparkle when holding the skirt train or clutch.",
                },
            ]
        else:
            headline = f"Modernist Minimalist {metal} Torque & Ear Wraps"
            placement_guide = (
                "Balance contemporary silhouette lines with brushed matte metals and crisp stone cuts."
            )
            pieces = [
                {
                    "type": "Earrings",
                    "name": f"Minimalist Ribbon Ear Drops",
                    "materials": f"{metal} with floating pearl terminals",
                    "notes": "Clean vertical lines that visually elongate the posture.",
                },
                {
                    "type": "Necklace",
                    "name": f"Open Front Torque Choker",
                    "materials": f"Solid {metal} with mirror polish finish",
                    "notes": "Sits flush against the collarbone.",
                },
                {
                    "type": "Bracelet",
                    "name": f"Hinged Cuff Bracelet",
                    "materials": f"Brushed {metal} with flush-set stones",
                    "notes": "Worn pushed slightly above the wrist bone.",
                },
            ]

        return {
            "headline": headline,
            "placement_guide": placement_guide,
            "pieces": pieces,
        }

    def _curate_footwear(self, category: str, fabric: str, palette_spec: Dict[str, Any]) -> Dict[str, Any]:
        leather_color = palette_spec["leather"]["name"]
        metal_accent = palette_spec["metal"]["name"]
        cat_lower = category.lower()
        fab_lower = fabric.lower()

        if any(w in cat_lower for w in ["dress", "gown", "skirt"]):
            if "linen" in fab_lower or "cotton" in fab_lower:
                silhouette = "Architectural Chisel-Toe Slingback"
                heel_height = "85mm Sculptural Block Heel"
                material = f"Supple {leather_color} with Hand-Carved Walnut Heel"
                notes = "Organic balance between raw weave and tailored footwear lines."
            else:
                silhouette = "Ankle-Strap D'Orsay Stiletto"
                heel_height = "105mm Fluted Gilded Stiletto"
                material = f"{leather_color} Metallic Specchio Leather with {metal_accent} buckle"
                notes = "Elongates the vertical posture and harmonizes with the flared floor-length sweep."
        elif any(w in cat_lower for w in ["suit", "blazer", "pants"]):
            silhouette = "Pointed-Toe Razor Mule"
            heel_height = "75mm Angular Kitten Heel"
            material = f"Polished Box Calf in {leather_color} with {metal_accent} beveled welt"
            notes = "Sharp architectural toe box anchoring tailored trouser break lines."
        else:
            silhouette = "Pointed-Toe Sculptural Pump"
            heel_height = "95mm Curved Cigarette Heel"
            material = f"Plush Velvet & Suede in {leather_color}"
            notes = "Classic salon proportions providing steady runway cadence."

        return {
            "headline": f"Maison Artisanal · {silhouette}",
            "silhouette": silhouette,
            "heel_height": heel_height,
            "material": material,
            "colorway": leather_color,
            "notes": notes,
        }

    def _curate_bag(self, category: str, fabric: str, palette_spec: Dict[str, Any]) -> Dict[str, Any]:
        metal = palette_spec["metal"]["name"]
        leather = palette_spec["leather"]["name"]
        cat_lower = category.lower()

        if any(w in cat_lower for w in ["dress", "gown"]):
            headline = f"Sculptural Brass & Mother-of-Pearl Minaudière"
            silhouette = "Faceted Octagonal Evening Box"
            materials = "Hand-carved Mother-of-Pearl marquetry on solid gilded brass frame"
            hardware = f"Concealed magnetic push-clasp in brushed {metal}"
            notes = "Petite proportions designed to be cupped in hand during salon presentations."
        elif any(w in cat_lower for w in ["suit", "blazer", "coat"]):
            headline = f"Architectural Envelope Portfolio Clutch"
            silhouette = "Sleek Gusseted Leather Folder"
            materials = f"Full-grain {leather} with micro-suede lining"
            hardware = f"Brushed {metal} monogram bar and secure magnetic snap"
            notes = "Underarm tuck styling that balances sharp structured tailoring."
        else:
            headline = f"Cylindrical Artisanal Vanity Minaudière"
            silhouette = "Micro Cylinder Box Case"
            materials = f"{leather} with {metal} cage accents"
            hardware = f"Interlocking clasp in {metal}"
            notes = "Wearable jewelry piece that swings with poise."

        return {
            "headline": headline,
            "silhouette": silhouette,
            "materials": materials,
            "hardware": hardware,
            "notes": notes,
        }

    def _curate_beauty(self, category: str, style: str, mood: str, color: str) -> Dict[str, Any]:
        cat_lower = category.lower()
        if any(w in cat_lower for w in ["suit", "blazer", "coat", "pants"]):
            hair = "Sleek middle-part low ponytail with high-gloss mirror shine and tucked ear profile."
            complexion = "Porcelain matte skin with soft sculpting under cheekbones and brushed natural boyish brows."
            lip = "Satin nude balm with warm terracotta undertones and clean sharp vermilion border."
            lighting = "5500K Crisp Daylight Key Lights with high-contrast noir shadows highlighting fabric weave."
        elif any(w in cat_lower for w in ["dress", "gown", "anarkali"]):
            hair = "Architectural center-part chignon at the nape of the neck with soft delicate wisps framing temples."
            complexion = "Luminous velvet glass skin with micro-fine champagne highlighter on the orbital bone."
            lip = "Deep berry wine or bordeaux velvet satin lip with blurred romantic contour."
            lighting = "3200K Golden Hour Tungsten spotlighting creating rich warm specular highlights across silk drape."
        else:
            hair = "Effortless brushed-back textured waves with wet-look root gloss."
            complexion = "Fresh dewy skin with peach cream blush dabbed across the bridge of the nose."
            lip = "Soft stained rose tint with glossy lacquer topcoat."
            lighting = "4500K Balanced Atelier Natural Light with soft diffused overhead bounce."

        return {
            "hair": hair,
            "complexion": complexion,
            "lip": lip,
            "runway_lighting": lighting,
        }

    def _curate_salon_context(self, category: str, style: str, mood: str) -> Dict[str, Any]:
        cat_lower = category.lower()
        if any(w in cat_lower for w in ["gown", "dress"]):
            venue = "Haute Couture Salon Week · Grand Palais Salle d'Honneur (Salon Défilé)"
            cadence = "Measured 45-second runway promenade with 3-second pivot pause at runway apex."
            music_tempo = "70 BPM Cinematic Neo-Classical Strings & Ambient Bass (Max Richter style)"
        elif any(w in cat_lower for w in ["suit", "blazer", "coat"]):
            venue = "Private Atelier Salon · Salon Haute Couture Défilé"
            cadence = "Fast, assertive 30-second deliberate stride with sharp pivot and focused gaze."
            music_tempo = "110 BPM Minimalist Electro-Acoustic Pulse (Philip Glass style)"
        else:
            venue = "Couture Nocturne Showcase"
            cadence = "Fluid, natural stride maintaining silhouette rhythm in motion."
            music_tempo = "85 BPM Atmospheric Modernist Downtempo"

        return {
            "venue": venue,
            "cadence": cadence,
            "music_tempo": music_tempo,
        }

