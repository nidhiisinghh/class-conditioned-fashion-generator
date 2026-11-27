"""
Weave Dataset Utilities for Fashion Multimodal Training
Supports:
1. Real Hugging Face Fashion Dataset (ashraq/fashion-product-images-small):
   ~44,000 real e-commerce fashion catalog photographs (filtered for real Apparel:
   Dresses, Jackets, Tops, Shirts, Pants, Skirts, Coats).
2. Local directory image-text datasets with metadata.jsonl / metadata.csv (Fashion-Gen / DeepFashion format)
3. Fallback procedural demo generator if offline
"""

import os
import json
import random
from typing import Dict, List, Optional, Tuple, Any
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import torch
from torch.utils.data import Dataset
from torchvision import transforms
try:
    from transformers import CLIPTokenizer
except ImportError:
    CLIPTokenizer = Any  # type: ignore

# Standard Fashion Taxonomy for Weave
FASHION_CATEGORIES = [
    "Dress",
    "Jacket",
    "Coat",
    "Pants",
    "Shirt",
    "Top",
    "Skirt",
    "Sweater",
    "Suit",
    "Jumpsuit",
    "Shorts",
    "Hoodie"
]

CATEGORY_TO_IDX = {cat: idx for idx, cat in enumerate(FASHION_CATEGORIES)}
IDX_TO_CATEGORY = {idx: cat for idx, cat in enumerate(FASHION_CATEGORIES)}

ARTICLE_TYPE_TO_CATEGORY = {
    "Dresses": "Dress",
    "Jackets": "Jacket",
    "Coats": "Coat",
    "Blazers": "Suit",
    "Suits": "Suit",
    "Shirts": "Shirt",
    "Tshirts": "Top",
    "Tops": "Top",
    "Tunics": "Top",
    "Skirts": "Skirt",
    "Sweaters": "Sweater",
    "Sweatshirts": "Hoodie",
    "Jeans": "Pants",
    "Trousers": "Pants",
    "Track Pants": "Pants",
    "Shorts": "Shorts",
    "Jumpsuit": "Jumpsuit",
    "Rompers": "Jumpsuit",
}


def map_article_type_to_category(article_type: str) -> Optional[str]:
    """Maps dataset articleType to one of the 12 Weave categories, or None if out-of-taxonomy."""
    return ARTICLE_TYPE_TO_CATEGORY.get((article_type or "").strip())


def stratified_train_val_split(
    items: List[Dict[str, Any]],
    val_split: float = 0.2,
    seed: int = 42,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Performs per-category stratified train/validation split to preserve all 12 classes."""
    rng = random.Random(seed)
    by_cat: Dict[int, List[Dict[str, Any]]] = {}
    for item in items:
        by_cat.setdefault(int(item["category_idx"]), []).append(item)

    train_items: List[Dict[str, Any]] = []
    val_items: List[Dict[str, Any]] = []
    for cat_idx in sorted(by_cat):
        bucket = list(by_cat[cat_idx])
        rng.shuffle(bucket)
        n_val = max(1, int(round(len(bucket) * val_split))) if len(bucket) > 1 else 0
        val_items.extend(bucket[:n_val])
        train_items.extend(bucket[n_val:])

    rng.shuffle(train_items)
    rng.shuffle(val_items)
    return train_items, val_items


def pad_to_square_studio(
    image: Image.Image,
    target_size: int = 512,
    fill: Tuple[int, int, int] = (244, 242, 238),
) -> Image.Image:
    """Resizes garment preserving aspect ratio and pads onto a clean studio canvas (no collar/hem cropping)."""
    rgb = image.convert("RGB")
    w, h = rgb.size
    if w == target_size and h == target_size:
        return rgb
    scale = target_size / float(max(w, h))
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    resized = rgb.resize((nw, nh), Image.Resampling.BICUBIC)
    canvas = Image.new("RGB", (target_size, target_size), fill)
    canvas.paste(resized, ((target_size - nw) // 2, (target_size - nh) // 2))
    return canvas


def estimate_has_human_subject(image: Image.Image) -> bool:
    """Distinguishes worn model photography from unworn flat-lay / ghost-mannequin product shots."""
    try:
        arr = np.asarray(image.convert("RGB").resize((128, 128)), dtype=np.float32)
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        skin = (
            (r > 85) & (g > 45) & (b > 30)
            & (r > g) & (g > b)
            & ((r - g) >= 12) & ((r - b) >= 20)
            & ((g - b) <= 58)
        )
        return float(skin.mean()) > 0.035 or float(skin[:28, 36:92].mean()) > 0.06
    except Exception:
        return False


class FashionDiffusionDataset(Dataset):
    """
    Dataset for Stable Diffusion 1.5 LoRA training.
    Loads fashion photographs from local directories or Hugging Face with:
    - Aspect-ratio-preserving square padding (prevents cropped collars/hems)
    - Disentangled unworn-product vs model-worn captions
    """
    def __init__(
        self,
        data_dir: Optional[str] = None,
        tokenizer: Optional[CLIPTokenizer] = None,
        size: int = 512,
        center_crop: bool = True,
        pad_to_square: bool = True,
        use_real_hf_dataset: bool = True,
        max_samples: Optional[int] = 12000,
        caption_dropout: float = 0.0,
        seed: int = 42,
    ):
        self.tokenizer = tokenizer
        self.size = size
        self.pad_to_square = pad_to_square
        self.caption_dropout = max(0.0, min(1.0, float(caption_dropout)))
        self.items: List[Dict[str, Any]] = []

        # Image preprocessing for Diffusion (values in [-1, 1])
        if pad_to_square:
            self.image_transforms = transforms.Compose([
                transforms.Lambda(lambda im: pad_to_square_studio(im, size)),
                transforms.ToTensor(),
                transforms.Normalize([0.5, 0.5, 0.5], [0.5, 0.5, 0.5]),
            ])
        else:
            crop_fn = transforms.CenterCrop(size) if center_crop else transforms.RandomCrop(size)
            self.image_transforms = transforms.Compose([
                transforms.Resize(size, interpolation=transforms.InterpolationMode.BICUBIC),
                crop_fn,
                transforms.ToTensor(),
                transforms.Normalize([0.5, 0.5, 0.5], [0.5, 0.5, 0.5]),
            ])

        # Priority 1: User's local dataset (e.g. high-res curated dataset in Google Drive)
        if data_dir and os.path.exists(data_dir):
            print(f"[Dataset] Loading from local directory: {data_dir}")
            self._load_from_directory(data_dir)

        # Priority 2: Hugging Face Fashion Dataset with unworn vs model-worn caption disentanglement
        if len(self.items) == 0 and use_real_hf_dataset:
            try:
                print("[Dataset] Loading REAL fashion photographs from Hugging Face: ashraq/fashion-product-images-small...")
                from datasets import load_dataset
                hf_ds = load_dataset("ashraq/fashion-product-images-small", split="train")
                print(f"[Dataset] Downloaded {len(hf_ds)} real fashion products. Filtering mapped Apparel across {len(FASHION_CATEGORIES)} classes...")

                buckets: Dict[str, List[Dict[str, Any]]] = {cat: [] for cat in FASHION_CATEGORIES}
                for row in hf_ds:
                    if row.get("masterCategory") != "Apparel":
                        continue
                    cat = map_article_type_to_category(row.get("articleType", ""))
                    if cat is None or row.get("image") is None:
                        continue
                    pil_img = row["image"]
                    col = (row.get("baseColour") or "").strip().lower()
                    name = (row.get("productDisplayName") or f"{col} {cat}").strip().lower()
                    usage = (row.get("usage") or "").strip().lower()
                    usage_part = f", {usage} style" if usage else ""
                    has_model = estimate_has_human_subject(pil_img)
                    if has_model:
                        prefix = "editorial studio photograph of model wearing"
                    elif cat.lower() in {"top", "shirt", "sweater", "hoodie", "pants", "shorts", "skirt"}:
                        prefix = "unworn garment only, flat lay studio product photograph of"
                    else:
                        prefix = "unworn garment only, ghost mannequin studio product photograph of"
                    prompt = f"{prefix} {col} {name}, full {cat.lower()} visible collar to hem{usage_part}, plain off-white studio backdrop".strip(", ")
                    buckets[cat].append({
                        "pil_image": pil_img,
                        "text": prompt,
                        "category_idx": CATEGORY_TO_IDX[cat],
                        "category": cat,
                        "is_unworn": not has_model,
                    })

                rng = random.Random(seed)
                for cat in FASHION_CATEGORIES:
                    # Prefer clean unworn garments first so model prioritizes unworn studio tailoring
                    unworn = [it for it in buckets[cat] if it.get("is_unworn")]
                    worn = [it for it in buckets[cat] if not it.get("is_unworn")]
                    rng.shuffle(unworn)
                    rng.shuffle(worn)
                    buckets[cat] = unworn + worn

                per_cat_cap = max(1, (max_samples // len(FASHION_CATEGORIES))) if max_samples else None
                for cat in FASHION_CATEGORIES:
                    selected = buckets[cat][:per_cat_cap] if per_cat_cap else buckets[cat]
                    self.items.extend(selected)
                rng.shuffle(self.items)

                counts = {cat: len(buckets[cat][:per_cat_cap] if per_cat_cap else buckets[cat]) for cat in FASHION_CATEGORIES}
                print(f"[Dataset] Loaded {len(self.items)} stratified fashion garments: {counts}")
            except Exception as e:
                print(f"[Dataset Warning] Could not load Hugging Face dataset: {e}")

        # Priority 3: Fallback procedural demo if offline
        if len(self.items) == 0:
            print("[Dataset] Fallback: Generating procedural fashion concept samples...")
            self._generate_demo_samples(num_samples=max_samples or 120)

    def _load_from_directory(self, data_dir: str):
        metadata_jsonl = os.path.join(data_dir, "metadata.jsonl")
        metadata_csv = os.path.join(data_dir, "metadata.csv")

        if os.path.exists(metadata_jsonl):
            with open(metadata_jsonl, "r", encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        entry = json.loads(line)
                        img_path = os.path.join(data_dir, entry.get("file_name", entry.get("image", "")))
                        if os.path.exists(img_path):
                            text = entry.get("text", entry.get("prompt", "a high fashion garment"))
                            category = entry.get("category", "Dress")
                            cat_idx = CATEGORY_TO_IDX.get(category, 0)
                            self.items.append({
                                "image_path": img_path,
                                "text": text,
                                "category_idx": cat_idx,
                                "category": category
                            })
        elif os.path.exists(metadata_csv):
            import pandas as pd
            df = pd.read_csv(metadata_csv)
            for _, row in df.iterrows():
                img_col = "file_name" if "file_name" in row else ("image" if "image" in row else df.columns[0])
                text_col = "text" if "text" in row else ("prompt" if "prompt" in row else df.columns[1])
                img_path = os.path.join(data_dir, str(row[img_col]))
                if os.path.exists(img_path):
                    text = str(row[text_col])
                    cat = row.get("category", "Dress") if "category" in row else "Dress"
                    cat_idx = CATEGORY_TO_IDX.get(cat, 0)
                    self.items.append({
                        "image_path": img_path,
                        "text": text,
                        "category_idx": cat_idx,
                        "category": cat
                    })

    def _generate_demo_samples(self, num_samples: int = 120):
        cache_dir = os.path.expanduser("~/.cache/weave_demo_data")
        os.makedirs(cache_dir, exist_ok=True)
        colors = [("terracotta", (196, 87, 59)), ("bone white", (235, 230, 220)), ("charcoal black", (33, 29, 24)), ("navy", (28, 38, 56))]
        for i in range(num_samples):
            cat = FASHION_CATEGORIES[i % len(FASHION_CATEGORIES)]
            col_name, col_rgb = random.choice(colors)
            p = os.path.join(cache_dir, f"sample_{i:04d}_{cat}.png")
            if not os.path.exists(p):
                img = Image.new("RGB", (self.size, self.size), color=(240, 236, 230))
                draw = ImageDraw.Draw(img)
                cx, cy = self.size // 2, self.size // 2
                draw.polygon([(cx - 70, cy - 90), (cx + 70, cy - 90), (cx + 120, cy + 180), (cx - 120, cy + 180)], fill=col_rgb)
                img.save(p)
            text = f"a high-end designer {col_name} {cat.lower()}, studio fashion photography"
            self.items.append({"image_path": p, "text": text, "category_idx": CATEGORY_TO_IDX[cat], "category": cat})

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, idx: int) -> Dict[str, Any]:
        item = self.items[idx]
        if "pil_image" in item:
            image = item["pil_image"].convert("RGB")
        else:
            image = Image.open(item["image_path"]).convert("RGB")

        pixel_values = self.image_transforms(image)

        caption_text = "" if (self.caption_dropout > 0.0 and random.random() < self.caption_dropout) else item["text"]
        result: Dict[str, Any] = {
            "pixel_values": pixel_values,
            "category_idx": torch.tensor(item["category_idx"], dtype=torch.long),
            "text": caption_text,
        }

        if self.tokenizer is not None:
            inputs = self.tokenizer(
                caption_text,
                max_length=self.tokenizer.model_max_length,
                padding="max_length",
                truncation=True,
                return_tensors="pt"
            )
            result["input_ids"] = inputs.input_ids[0]

        return result


class FashionClassifierDataset(Dataset):
    """Dataset for training/evaluating the Category Consistency Classifier on real fashion images."""
    def __init__(self, items_or_dataset: Any, is_train: bool = True):
        self.items = items_or_dataset.items if hasattr(items_or_dataset, "items") else list(items_or_dataset)
        if is_train:
            self.transform = transforms.Compose([
                transforms.RandomResizedCrop(224, scale=(0.75, 1.0)),
                transforms.RandomHorizontalFlip(),
                transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.15, hue=0.03),
                transforms.ToTensor(),
                transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ])
        else:
            self.transform = transforms.Compose([
                transforms.Resize(256),
                transforms.CenterCrop(224),
                transforms.ToTensor(),
                transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ])

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, int]:
        item = self.items[idx]
        if "pil_image" in item and item["pil_image"] is not None:
            img = item["pil_image"].convert("RGB")
        else:
            img = Image.open(item["image_path"]).convert("RGB")
        return self.transform(img), int(item["category_idx"])
