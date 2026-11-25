#!/usr/bin/env python3
"""
Weave - Category Consistency Classifier Training
Trains a lightweight, high-accuracy fashion category classifier (ResNet50 / ConvNet)
on the fashion category taxonomy. Used by EvaluationService to score concept images
for category consistency (target >= 90% agreement).
"""

import os
import json
import argparse
import logging
from collections import Counter
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, WeightedRandomSampler
from torchvision import models
from tqdm.auto import tqdm

# Local dataset loader
try:
    from ml.training.dataset_utils import (
        FashionDiffusionDataset,
        FashionClassifierDataset,
        FASHION_CATEGORIES,
        CATEGORY_TO_IDX,
        IDX_TO_CATEGORY,
        stratified_train_val_split,
    )
except ImportError:
    from dataset_utils import (
        FashionDiffusionDataset,
        FashionClassifierDataset,
        FASHION_CATEGORIES,
        CATEGORY_TO_IDX,
        IDX_TO_CATEGORY,
        stratified_train_val_split,
    )

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


def parse_args():
    parser = argparse.ArgumentParser(description="Train Category Consistency Classifier")
    parser.add_argument("--data_dir", type=str, default=None, help="Directory containing fashion dataset")
    parser.add_argument("--output_dir", type=str, default="/content/drive/MyDrive/weave/checkpoints/classifier")
    parser.add_argument("--backbone", type=str, default="convnext_small", choices=["convnext_small", "convnext_tiny", "resnet50"])
    parser.add_argument("--max_samples", type=int, default=12000)
    parser.add_argument("--num_epochs", type=int, default=15)
    parser.add_argument("--batch_size", type=int, default=32)
    parser.add_argument("--learning_rate", type=float, default=3e-4)
    parser.add_argument("--val_split", type=float, default=0.2)
    parser.add_argument("--device", type=str, default="cuda" if torch.cuda.is_available() else "cpu")
    return parser.parse_args()


def build_model(num_classes: int, backbone: str = "convnext_small") -> nn.Module:
    """Builds a pretrained classifier with unfrozen upper stages and custom fashion head."""
    if backbone in ("convnext_small", "convnext_tiny"):
        weights = models.ConvNeXt_Small_Weights.DEFAULT if backbone == "convnext_small" else models.ConvNeXt_Tiny_Weights.DEFAULT
        model = getattr(models, backbone)(weights=weights)
        for name, param in model.named_parameters():
            if not any(tag in name for tag in ("features.6", "features.7", "classifier")):
                param.requires_grad = False
        in_features = model.classifier[2].in_features
        model.classifier[2] = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(in_features, 256),
            nn.GELU(),
            nn.Dropout(0.2),
            nn.Linear(256, num_classes),
        )
        return model

    model = models.resnet50(weights=models.ResNet50_Weights.DEFAULT)
    for name, param in model.named_parameters():
        if "layer3" not in name and "layer4" not in name and "fc" not in name:
            param.requires_grad = False

    in_features = model.fc.in_features
    model.fc = nn.Sequential(
        nn.Dropout(0.3),
        nn.Linear(in_features, 256),
        nn.ReLU(),
        nn.Dropout(0.2),
        nn.Linear(256, num_classes),
    )
    return model


def main():
    args = parse_args()
    os.makedirs(args.output_dir, exist_ok=True)
    device = torch.device(args.device)
    logger.info(f"Using device: {device} | backbone: {args.backbone}")

    # 1. Prepare stratified datasets with isolated train/val transforms
    base_ds = FashionDiffusionDataset(data_dir=args.data_dir, size=256, max_samples=args.max_samples)
    train_items, val_items = stratified_train_val_split(base_ds.items, val_split=args.val_split, seed=42)
    train_ds = FashionClassifierDataset(train_items, is_train=True)
    val_ds = FashionClassifierDataset(val_items, is_train=False)

    # Balance batches with WeightedRandomSampler to handle rare taxonomy classes
    train_labels = [int(it["category_idx"]) for it in train_items]
    counts = Counter(train_labels)
    sample_weights = [1.0 / max(counts[lbl], 1) for lbl in train_labels]
    sampler = WeightedRandomSampler(sample_weights, num_samples=len(train_labels), replacement=True)

    train_loader = DataLoader(train_ds, batch_size=args.batch_size, sampler=sampler, num_workers=2, pin_memory=(device.type == "cuda"))
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=2, pin_memory=(device.type == "cuda"))

    num_classes = len(FASHION_CATEGORIES)
    logger.info(f"Loaded {len(train_ds)} train samples, {len(val_ds)} val samples across {num_classes} categories.")

    # 2. Build Model, Criterion, Differential Optimizer
    model = build_model(num_classes, backbone=args.backbone).to(device)
    head_params = [p for n, p in model.named_parameters() if p.requires_grad and ("fc" in n or "classifier" in n)]
    backbone_params = [p for n, p in model.named_parameters() if p.requires_grad and not ("fc" in n or "classifier" in n)]

    criterion = nn.CrossEntropyLoss(label_smoothing=0.1)
    optimizer = torch.optim.AdamW(
        [
            {"params": backbone_params, "lr": args.learning_rate * 0.25},
            {"params": head_params, "lr": args.learning_rate},
        ],
        weight_decay=1e-2,
    )
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.num_epochs)
    scaler = torch.amp.GradScaler("cuda", enabled=(device.type == "cuda"))

    # 3. Training Loop
    best_val_acc = 0.0
    best_model_path = os.path.join(args.output_dir, "fashion_classifier_best.pt")

    for epoch in range(1, args.num_epochs + 1):
        model.train()
        running_loss = 0.0
        correct, total = 0, 0

        for images, labels in tqdm(train_loader, desc=f"Epoch {epoch}/{args.num_epochs} [Train]"):
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            with torch.amp.autocast("cuda", enabled=(device.type == "cuda")):
                outputs = model(images)
                loss = criterion(outputs, labels)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()

            running_loss += loss.item() * images.size(0)
            _, preds = torch.max(outputs, 1)
            correct += (preds == labels).sum().item()
            total += labels.size(0)

        scheduler.step()
        train_loss = running_loss / max(total, 1)
        train_acc = correct / max(total, 1)

        # Validation
        model.eval()
        val_loss, val_correct, val_total = 0.0, 0, 0
        with torch.no_grad():
            for images, labels in val_loader:
                images, labels = images.to(device), labels.to(device)
                outputs = model(images)
                loss = criterion(outputs, labels)
                val_loss += loss.item() * images.size(0)
                _, preds = torch.max(outputs, 1)
                val_correct += (preds == labels).sum().item()
                val_total += labels.size(0)

        val_loss = val_loss / max(val_total, 1)
        val_acc = val_correct / max(val_total, 1)

        logger.info(
            f"Epoch {epoch:02d}: Train Loss: {train_loss:.4f}, Train Acc: {train_acc*100:.1f}% | "
            f"Val Loss: {val_loss:.4f}, Val Acc: {val_acc*100:.1f}%"
        )

        if val_acc >= best_val_acc:
            best_val_acc = val_acc
            torch.save(
                {
                    "epoch": epoch,
                    "backbone": args.backbone,
                    "model_state_dict": model.state_dict(),
                    "val_acc": val_acc,
                    "categories": FASHION_CATEGORIES,
                },
                best_model_path,
            )
            logger.info(f"Saved new best model checkpoint to {best_model_path}")

    # Save metadata mapping for downstream FastAPI service
    metadata_path = os.path.join(args.output_dir, "category_labels.json")
    with open(metadata_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "backbone": args.backbone,
                "categories": FASHION_CATEGORIES,
                "category_to_idx": CATEGORY_TO_IDX,
                "idx_to_category": IDX_TO_CATEGORY,
                "best_val_acc": best_val_acc,
            },
            f,
            indent=2,
        )

    print(f"\n[DONE] Category classifier trained! Best validation accuracy: {best_val_acc*100:.2f}%")
    print(f"Artifacts saved in {args.output_dir}:")
    print(f"  - Model: {best_model_path}")
    print(f"  - Labels: {metadata_path}")


if __name__ == "__main__":
    main()
