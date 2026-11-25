import { ConceptImage, CoutureStylingFolio, StructuredBrief } from "@/types";

const COLORWAY_MAP: Record<
  string,
  {
    primary: { name: string; hex: string; role: string };
    metal: { name: string; hex: string; role: string };
    lining: { name: string; hex: string; role: string };
    leather: { name: string; hex: string; role: string };
    gem: string;
  }
> = {
  crimson: {
    primary: { name: "Deep Crimson", hex: "#8B1E2D", role: "Primary Fabric" },
    metal: { name: "Burnished 22k Gold", hex: "#D4AF37", role: "Fine Metalwork" },
    lining: { name: "Antique Bronze Silk", hex: "#6E4720", role: "Lining & Trims" },
    leather: { name: "Cabernet Box Calf", hex: "#4A121A", role: "Leather Accent" },
    gem: "Burmese Rubies & Uncut Polki Diamonds",
  },
  burgundy: {
    primary: { name: "Grand Cru Burgundy", hex: "#581825", role: "Primary Fabric" },
    metal: { name: "Fairmined Yellow Gold", hex: "#C5A059", role: "Fine Metalwork" },
    lining: { name: "Mulberry Habotai", hex: "#3E121B", role: "Lining & Trims" },
    leather: { name: "Bordeaux Suede", hex: "#351218", role: "Leather Accent" },
    gem: "Garnet & Pavé Diamond Accents",
  },
  emerald: {
    primary: { name: "Imperial Emerald", hex: "#1B4D3E", role: "Primary Fabric" },
    metal: { name: "18k Polished Gold", hex: "#E6CA65", role: "Fine Metalwork" },
    lining: { name: "Mint Glaze Silk", hex: "#A8D5BA", role: "Lining & Trims" },
    leather: { name: "Malachite Gloss Calf", hex: "#0D281E", role: "Leather Accent" },
    gem: "Colombian Emeralds & Baguette Diamonds",
  },
  navy: {
    primary: { name: "Midnight Sapphire", hex: "#1A243D", role: "Primary Fabric" },
    metal: { name: "Cool Platinum", hex: "#E5E4E2", role: "Fine Metalwork" },
    lining: { name: "Celestial Powder Blue", hex: "#A2B8D1", role: "Lining & Trims" },
    leather: { name: "Obsidian Box Calf", hex: "#0F1420", role: "Leather Accent" },
    gem: "Ceylon Sapphires & Brilliant-cut Diamonds",
  },
  black: {
    primary: { name: "Obsidian Noir", hex: "#141414", role: "Primary Fabric" },
    metal: { name: "Gilded Brass & Ruthenium", hex: "#C5A059", role: "Fine Metalwork" },
    lining: { name: "Smoky Charcoal Organza", hex: "#3A3A3A", role: "Lining & Trims" },
    leather: { name: "Gloss Patent Calf", hex: "#080808", role: "Leather Accent" },
    gem: "Black Spinel & Diamond Chandelier Drops",
  },
  noir: {
    primary: { name: "Obsidian Noir", hex: "#141414", role: "Primary Fabric" },
    metal: { name: "Gilded Brass & Ruthenium", hex: "#C5A059", role: "Fine Metalwork" },
    lining: { name: "Smoky Charcoal Organza", hex: "#3A3A3A", role: "Lining & Trims" },
    leather: { name: "Gloss Patent Calf", hex: "#080808", role: "Leather Accent" },
    gem: "Black Spinel & Diamond Chandelier Drops",
  },
  ivory: {
    primary: { name: "Luminous Raw Ivory", hex: "#F8F6F0", role: "Primary Fabric" },
    metal: { name: "Champagne Warm Gold", hex: "#DFCFB2", role: "Fine Metalwork" },
    lining: { name: "Alabaster Silk Charmeuse", hex: "#EDE8DE", role: "Lining & Trims" },
    leather: { name: "Natural Vachetta Saddle", hex: "#C4B296", role: "Leather Accent" },
    gem: "South Sea Baroque Pearls & Yellow Diamonds",
  },
  white: {
    primary: { name: "Pure Chalk White", hex: "#FFFFFF", role: "Primary Fabric" },
    metal: { name: "Rhodium-Plated Platinum", hex: "#D8DCE0", role: "Fine Metalwork" },
    lining: { name: "Frost Tulle", hex: "#F2F4F7", role: "Lining & Trims" },
    leather: { name: "Blanc Craie Nappa", hex: "#EAEAE6", role: "Leather Accent" },
    gem: "D-Flawless Diamonds & White Agate",
  },
  gold: {
    primary: { name: "Burnished Gold Brocade", hex: "#D4AF37", role: "Primary Fabric" },
    metal: { name: "18k Yellow Gold", hex: "#E6CA65", role: "Fine Metalwork" },
    lining: { name: "Warm Bisque Organza", hex: "#F4E3B5", role: "Lining & Trims" },
    leather: { name: "Espresso Suede", hex: "#2B1B17", role: "Leather Accent" },
    gem: "Champagne Diamonds & Honey Topaz",
  },
  silver: {
    primary: { name: "Liquid Mercury Silver", hex: "#D1D5DB", role: "Primary Fabric" },
    metal: { name: "High-Polish Platinum", hex: "#E5E4E2", role: "Fine Metalwork" },
    lining: { name: "Slate Silk Georgette", hex: "#8B95A5", role: "Lining & Trims" },
    leather: { name: "Silver Mirrored Specchio", hex: "#F3F4F6", role: "Leather Accent" },
    gem: "Cushion-cut Diamonds & Moonstone",
  },
  pink: {
    primary: { name: "Petal Blush Satin", hex: "#E8B4B8", role: "Primary Fabric" },
    metal: { name: "18k Rose Gold", hex: "#B76E79", role: "Fine Metalwork" },
    lining: { name: "Cashmere Nude Habotai", hex: "#F3E3DD", role: "Lining & Trims" },
    leather: { name: "Muted Plum Leather", hex: "#5B3A49", role: "Leather Accent" },
    gem: "Morganite & Pink Tourmaline",
  },
};

const DEFAULT_COLORWAY = {
  primary: { name: "Atelier Couture Silk", hex: "#581825", role: "Primary Fabric" },
  metal: { name: "Fairmined Yellow Gold", hex: "#D4AF37", role: "Fine Metalwork" },
  lining: { name: "Warm Alabaster Habotai", hex: "#F4EBE1", role: "Lining & Trims" },
  leather: { name: "Espresso Calfskin", hex: "#2C1B18", role: "Leather Accent" },
  gem: "Emerald & Pavé Diamond Accents",
};

export function generateClientFolio(
  concept: ConceptImage,
  brief?: StructuredBrief | null,
  lookIndex: number = 1
): CoutureStylingFolio {
  const category = (brief?.category || concept.predicted_category || "Dress").trim();
  const fabric = (brief?.fabric || "Silk").trim();
  const rawColor = (
    brief?.concept_colors?.[lookIndex - 1] ||
    brief?.color ||
    "Burgundy"
  ).trim();
  const colorLower = rawColor.toLowerCase();
  const style = (brief?.style || "Haute Couture").trim();
  const mood = (brief?.mood || "Studio Editorial").trim();

  const colorKey = Object.keys(COLORWAY_MAP).find((k) => colorLower.includes(k));
  const paletteSpec = colorKey ? COLORWAY_MAP[colorKey] : DEFAULT_COLORWAY;
  const metal = paletteSpec.metal.name;
  const gem = paletteSpec.gem;

  const isPlungingOrGown = /dress|gown|anarkali|plunging|sweetheart/i.test(
    category + " " + (brief?.user_description || "")
  );
  const isHighNeckOrSuit = /suit|blazer|coat|high neck|collar|jacket|pants/i.test(
    category + " " + (brief?.user_description || "")
  );

  // Jewelry
  let jewelryHeadline = "";
  let placementGuide = "";
  let pieces: Array<{ type: string; name: string; materials: string; notes: string }> = [];

  if (isHighNeckOrSuit) {
    jewelryHeadline = `Sculptural Ear Cuffs & Architectural ${metal} Signet`;
    placementGuide =
      "Keep neckline unencumbered to let sharp tailoring and structured lapels breathe. Draw visual contrast to temples with sculptural ear clips and an artisanal index cocktail ring.";
    pieces = [
      {
        type: "Earrings",
        name: `Architectural Molten ${metal} Ear Cuffs`,
        materials: `${metal}, Bezel-set ${gem}`,
        notes: "Hugs the cartilage securely, adding asymmetric runway tension to tailored shoulders.",
      },
      {
        type: "Brooch / Lapel",
        name: `Geometric Faceted ${metal} Pin`,
        materials: `${metal} with baguette-cut emerald accents`,
        notes: "Affixed to left lapel at a 45-degree angle to catch directional spotlights.",
      },
      {
        type: "Ring",
        name: "Bespoke Sculpted Cocktail Ring",
        materials: `Brushed ${metal} with center cushion-cut stone`,
        notes: "Worn on the index finger for assertive salon poise.",
      },
    ];
  } else if (isPlungingOrGown) {
    jewelryHeadline = `Cascading Chandelier Pendants & Clavicle ${metal} Riviere`;
    placementGuide =
      "Allow bare collarbones to highlight the fluid silhouette drop. Cascade high-carat tiered chandelier ear pendants that reflect motion as the gown sweeps forward.";
    pieces = [
      {
        type: "Earrings",
        name: `Tiered Grand Chandelier Ear Pendants`,
        materials: `Handmade ${metal}, ${gem}`,
        notes: "Cascades 65mm down the neck with articulated joints that sway with stride.",
      },
      {
        type: "Necklace / Collar",
        name: `Flexible Clavicle Riviere Collar`,
        materials: `Articulated ${metal} setting with graduated stones`,
        notes: "Rests delicately on the hollow of the throat without cluttering the décolletage.",
      },
      {
        type: "Ring / Bracelet",
        name: `Bespoke Wrap Haathphool / Wrist Bangle`,
        materials: `Hammered ${metal} with pavé diamond edging`,
        notes: "Adds subtle sparkle when holding the skirt train or clutch.",
      },
    ];
  } else {
    jewelryHeadline = `Modernist Minimalist ${metal} Torque & Ear Wraps`;
    placementGuide =
      "Balance contemporary silhouette lines with brushed matte metals and crisp stone cuts.";
    pieces = [
      {
        type: "Earrings",
        name: `Minimalist Ribbon Ear Drops`,
        materials: `${metal} with floating pearl terminals`,
        notes: "Clean vertical lines that visually elongate the posture.",
      },
      {
        type: "Necklace",
        name: `Open Front Torque Choker`,
        materials: `Solid ${metal} with mirror polish finish`,
        notes: "Sits flush against the collarbone.",
      },
      {
        type: "Bracelet",
        name: `Hinged Cuff Bracelet`,
        materials: `Brushed ${metal} with flush-set stones`,
        notes: "Worn pushed slightly above the wrist bone.",
      },
    ];
  }

  // Footwear
  let footwearSilhouette = "Ankle-Strap D'Orsay Stiletto";
  let heelHeight = "105mm Fluted Gilded Stiletto";
  let footwearMaterial = `${paletteSpec.leather.name} Metallic Specchio Leather with ${metal} buckle`;
  let footwearNotes = "Elongates the vertical posture and harmonizes with the flared floor-length sweep.";

  if (/suit|blazer|pants/i.test(category)) {
    footwearSilhouette = "Pointed-Toe Razor Mule";
    heelHeight = "75mm Angular Kitten Heel";
    footwearMaterial = `Polished Box Calf in ${paletteSpec.leather.name} with ${metal} beveled welt`;
    footwearNotes = "Sharp architectural toe box anchoring tailored trouser break lines.";
  } else if (/linen|cotton/i.test(fabric)) {
    footwearSilhouette = "Architectural Chisel-Toe Slingback";
    heelHeight = "85mm Sculptural Block Heel";
    footwearMaterial = `Supple ${paletteSpec.leather.name} with Hand-Carved Walnut Heel`;
    footwearNotes = "Organic balance between raw weave and tailored footwear lines.";
  }

  // Bag
  let bagHeadline = "Sculptural Brass & Mother-of-Pearl Minaudière";
  let bagSilhouette = "Faceted Octagonal Evening Box";
  let bagMaterials = "Hand-carved Mother-of-Pearl marquetry on solid gilded brass frame";
  let bagHardware = `Concealed magnetic push-clasp in brushed ${metal}`;
  let bagNotes = "Petite proportions designed to be cupped in hand during salon presentations.";

  if (/suit|blazer|coat/i.test(category)) {
    bagHeadline = "Architectural Envelope Portfolio Clutch";
    bagSilhouette = "Sleek Gusseted Leather Folder";
    bagMaterials = `Full-grain ${paletteSpec.leather.name} with micro-suede lining`;
    bagHardware = `Brushed ${metal} monogram bar and secure magnetic snap`;
    bagNotes = "Underarm tuck styling that balances sharp structured tailoring.";
  }

  // Beauty
  let hair = "Architectural center-part chignon at the nape of the neck with soft delicate wisps framing temples.";
  let complexion = "Luminous velvet glass skin with micro-fine champagne highlighter on the orbital bone.";
  let lip = "Deep berry wine or bordeaux velvet satin lip with blurred romantic contour.";
  let runwayLighting = "3200K Golden Hour Tungsten spotlighting creating rich warm specular highlights across silk drape.";

  if (/suit|blazer|coat|pants/i.test(category)) {
    hair = "Sleek middle-part low ponytail with high-gloss mirror shine and tucked ear profile.";
    complexion = "Porcelain matte skin with soft sculpting under cheekbones and brushed natural boyish brows.";
    lip = "Satin nude balm with warm terracotta undertones and clean sharp vermilion border.";
    runwayLighting = "5500K Crisp Daylight Key Lights with high-contrast noir shadows highlighting fabric weave.";
  }

  // Salon Context
  let venue = "Haute Couture Runway Week · Grand Palais Salle d'Honneur (Salon Défilé)";
  let cadence = "Measured 45-second runway promenade with 3-second pivot pause at runway apex.";
  let musicTempo = "70 BPM Cinematic Neo-Classical Strings & Ambient Bass (Max Richter style)";

  if (/suit|blazer|coat/i.test(category)) {
    venue = "Private Salon Atelier · Salon Haute Couture Défilé";
    cadence = "Fast, assertive 30-second deliberate stride with sharp pivot and focused gaze.";
    musicTempo = "110 BPM Minimalist Electro-Acoustic Pulse (Philip Glass style)";
  }

  return {
    concept_id: concept.concept_image_id,
    look_index: lookIndex,
    look_title: `Look ${lookIndex}: ${rawColor} ${fabric} ${category}`,
    garment_specs: {
      category,
      fabric,
      color: rawColor,
      silhouette: style,
      mood,
      drape_note: `Weighted ${fabric} with fluid drape calibrated for salon runway motion.`,
    },
    palette: [
      paletteSpec.primary,
      paletteSpec.metal,
      paletteSpec.lining,
      paletteSpec.leather,
    ],
    jewelry: {
      headline: jewelryHeadline,
      placement_guide: placementGuide,
      pieces,
    },
    footwear: {
      headline: `Maison Artisanal · ${footwearSilhouette}`,
      silhouette: footwearSilhouette,
      heel_height: heelHeight,
      material: footwearMaterial,
      colorway: paletteSpec.leather.name,
      notes: footwearNotes,
    },
    bag: {
      headline: bagHeadline,
      silhouette: bagSilhouette,
      materials: bagMaterials,
      hardware: bagHardware,
      notes: bagNotes,
    },
    beauty: {
      hair,
      complexion,
      lip,
      runway_lighting: runwayLighting,
    },
    salon_context: {
      venue,
      cadence,
      music_tempo: musicTempo,
    },
  };
}

