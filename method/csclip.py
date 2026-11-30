import os
from typing import Dict, List

import numpy as np
import torch
import torch.nn as nn
from torch.nn import functional as F
from tqdm import tqdm

from loss import BinaryDiceLoss, FocalLoss
from prompt_ensemble import encode_batch_text_with_adapter, encode_batch_text_with_clip

from .adapter import Image_Adapter, Text_Adapter


def _similarity_maps(patch_tokens: List[torch.Tensor], text_features: torch.Tensor, image_size: int) -> List[torch.Tensor]:
    """Patch-text cosine similarity -> softmax over {normal, abnormal} -> upsampled maps.

    Args:
        patch_tokens: list of [B, L, D] patch features (one per selected layer).
        text_features: [B, D, 2] normal / abnormal text features.
    Returns:
        list of [B, 2, image_size, image_size] probability maps.
    """
    anomaly_maps = []
    for layer in range(len(patch_tokens)):
        tokens = patch_tokens[layer] / patch_tokens[layer].norm(dim=-1, keepdim=True)
        anomaly_map = 100.0 * tokens @ text_features  # [B, L, 2]
        B, L, _ = anomaly_map.shape
        H = int(np.sqrt(L))
        anomaly_map = F.interpolate(
            anomaly_map.permute(0, 2, 1).view(B, 2, H, H),
            size=image_size, mode='bilinear', align_corners=True,
        )
        anomaly_maps.append(torch.softmax(anomaly_map, dim=1))
    return anomaly_maps


class CSClip(nn.Module):
    """CLIP with residual image / text adapters driven by Class-Specific Text Prompts (CSTPs).

    * Image branch: adapted image patch features  vs. frozen-CLIP text features  -> M_Image
    * Text branch : frozen-CLIP image patch features vs. adapted text features   -> M_Text
    * Training    : the two adapters are optimised alternately (one per epoch).
    * Inference   : M = 0.5 * (M_Image + M_Text)
    """

    def __init__(self,
                 clip_model,
                 device,
                 tokenizer,
                 features_list,
                 image_size: int = 518,
                 text_adapt_weight: float = 0.1,
                 text_adapt_until: int = 3,
                 image_adapt_weight: float = 0.1,
                 image_adapt_until: int = 6):
        super().__init__()
        self.device = device
        self.clip_model = clip_model
        self.tokenizer = tokenizer
        self.features_list = features_list
        self.image_size = image_size
        self.text_adapt_weight = text_adapt_weight
        self.text_adapt_until = text_adapt_until
        self.image_adapt_weight = image_adapt_weight
        self.image_adapt_until = image_adapt_until

        # The CLIP backbone stays frozen; only the adapters are trained.
        for params in self.clip_model.parameters():
            params.requires_grad = False

        self.text_adapter = Text_Adapter(
            clip_model        = self.clip_model,
            text_adapt_weight = self.text_adapt_weight,
            text_adapt_until  = self.text_adapt_until,
        ).to(device)

        self.image_adapter = Image_Adapter(
            clip_model         = self.clip_model,
            image_adapt_weight = self.image_adapt_weight,
            image_adapt_until  = self.image_adapt_until,
        ).to(device)

        self.loss_focal = FocalLoss()
        self.loss_dice = BinaryDiceLoss()

    # ------------------------------------------------------------------ #
    # Feature extraction
    # ------------------------------------------------------------------ #
    @torch.no_grad()
    def _encode_image_frozen(self, image):
        """Frozen CLIP image features and multi-level patch tokens."""
        ori_image_features, ori_patch_tokens = self.clip_model.encode_image(image, self.features_list)
        ori_image_features = ori_image_features / ori_image_features.norm(dim=-1, keepdim=True)
        return ori_image_features, ori_patch_tokens

    @torch.no_grad()
    def _encode_text_frozen(self, all_descriptions, cls_name_batch):
        """Frozen CLIP text features of the CSTPs, shape [B, D, 2]."""
        return encode_batch_text_with_clip(
            model        = self.clip_model,
            descriptions = all_descriptions,
            tokenizer    = self.tokenizer,
            device       = self.device,
            cls_names    = cls_name_batch,
        )

    def _encode_text_with_adapter(self, all_descriptions, cls_name_batch):
        """Adapted text features of the CSTPs, shape [B, D, 2]."""
        return encode_batch_text_with_adapter(
            text_adapter = self.text_adapter,
            descriptions = all_descriptions,
            tokenizer    = self.tokenizer,
            device       = self.device,
            cls_names    = cls_name_batch,
        )

    # ------------------------------------------------------------------ #
    # Training branches
    # ------------------------------------------------------------------ #
    def _forward_text_branch(self, image, all_descriptions, cls_name_batch):
        """M_Text: frozen image encoder + text adapter (only the text adapter receives gradients)."""
        with torch.no_grad():
            _, ori_patch_tokens = self._encode_image_frozen(image)
        adapted_text_features = self._encode_text_with_adapter(all_descriptions, cls_name_batch)
        return _similarity_maps(ori_patch_tokens, adapted_text_features, self.image_size)

    def _forward_image_branch(self, image, all_descriptions, cls_name_batch):
        """M_Image: image adapter + frozen text encoder (only the image adapter receives gradients)."""
        with torch.no_grad():
            ori_text_features = self._encode_text_frozen(all_descriptions, cls_name_batch)
        adapted_patch_tokens = self.image_adapter(image)
        return _similarity_maps(adapted_patch_tokens, ori_text_features, self.image_size)

    def _pixel_losses(self, anomaly_maps, gt):
        """Focal + Dice(abnormal) + Dice(normal), summed over feature levels (Eq. 5 / 6)."""
        pixel_loss = 0.0
        for amap in anomaly_maps:
            pixel_loss = pixel_loss + self.loss_focal(amap, gt)
            pixel_loss = pixel_loss + self.loss_dice(amap[:, 1, :, :], gt)
            pixel_loss = pixel_loss + self.loss_dice(amap[:, 0, :, :], 1 - gt)
        return pixel_loss

    def num_trainable_params(self):
        return sum(p.numel() for p in self.parameters() if p.requires_grad)

    # ------------------------------------------------------------------ #
    # Checkpoint I/O (adapter weights only)
    # ------------------------------------------------------------------ #
    def adapter_state_dict(self) -> Dict[str, Dict[str, torch.Tensor]]:
        """Trainable adapter weights only (~47 MB); the frozen CLIP backbone is not stored."""
        return {
            "Text_Adapter":  {f"text_adapter.{k}": v.detach().cpu()
                              for k, v in self.text_adapter.text_adapter.state_dict().items()},
            "Image_Adapter": {f"image_adapter.{k}": v.detach().cpu()
                              for k, v in self.image_adapter.image_adapter.state_dict().items()},
        }

    def save(self, checkpoint_path: str):
        torch.save(self.adapter_state_dict(), checkpoint_path)

    def load(self, checkpoint_path: str):
        """Load adapter weights.

        Accepts both the released adapter-only checkpoints and legacy checkpoints that
        additionally contain a (frozen, unchanged) copy of the CLIP backbone. Only the
        adapter tensors are loaded, with strict key / shape checking.
        """
        checkpoint = torch.load(checkpoint_path, map_location=self.device, weights_only=True)
        for ckpt_key, module, prefix in (
            ("Text_Adapter",  self.text_adapter.text_adapter,   "text_adapter."),
            ("Image_Adapter", self.image_adapter.image_adapter, "image_adapter."),
        ):
            state = {k[len(prefix):]: v for k, v in checkpoint[ckpt_key].items() if k.startswith(prefix)}
            module.load_state_dict(state, strict=True)
        self.text_adapter.eval()
        self.image_adapter.eval()

    # ------------------------------------------------------------------ #
    # Training / inference
    # ------------------------------------------------------------------ #
    def fit(self, train_dataloader, all_descriptions, optimizer, epochs, paths, save_freq, logger=None):
        """Alternating learning: even epochs (0, 2, ...) update the text adapter,
        odd epochs (1, 3, ...) update the image adapter."""
        for epoch in tqdm(range(epochs)):
            pixel_loss_list = []
            for items in tqdm(train_dataloader):
                image    = items['img'].to(self.device)
                cls_name = items['cls_name']
                gt       = (items['img_mask'].squeeze(1).to(self.device) > 0.5).float()

                with torch.amp.autocast('cuda'):
                    if epoch % 2 == 0:
                        anomaly_maps = self._forward_text_branch(image, all_descriptions, cls_name)
                    else:
                        anomaly_maps = self._forward_image_branch(image, all_descriptions, cls_name)
                    pixel_loss = self._pixel_losses(anomaly_maps, gt)

                optimizer.zero_grad()
                pixel_loss.backward()
                optimizer.step()
                pixel_loss_list.append(pixel_loss.item())

            adapter_type = "Text Adapter" if epoch % 2 == 0 else "Image Adapter"
            avg_loss = float(np.mean(pixel_loss_list))
            print(f"Finished Epoch {epoch + 1} | Training {adapter_type} | Average Loss: {avg_loss:.4f}")
            if logger:
                logger.info(f'epoch [{epoch + 1}/{epochs}], pixel_loss:{avg_loss:.4f}')

            # optional intermediate checkpoints; the final one is saved by train.py
            if (epoch + 1) % save_freq == 0 and (epoch + 1) < epochs:
                self.save(os.path.join(paths['ckp_dir'], f"{paths['ckp_name']}_epoch{epoch + 1}.pth"))

    @torch.no_grad()
    def predict(self, image, all_descriptions, cls_name_batch, alpha: float = 0.5):
        """Compute the anomaly map and the image-level anomaly score.

        Args:
            image: (B, C, H, W) tensor.
            all_descriptions: {class_name: {"Normal": [...], "Abnormal": [...]}}.
            cls_name_batch: list of class names in the batch.
            alpha: weight of the text-branch map (0.5 = simple average, Eq. 7).
        Returns:
            image_anomaly_score: (B,) numpy array, mean of the top-1% pixel scores.
            final_anomaly_map:   (B, H, W) numpy array.
        """
        _, ori_patch_tokens = self._encode_image_frozen(image)
        ori_text_features = self._encode_text_frozen(all_descriptions, cls_name_batch)
        adapted_text_features = self._encode_text_with_adapter(all_descriptions, cls_name_batch)
        adapted_patch_tokens = self.image_adapter(image)

        # Text branch (M_Text): frozen image features vs. adapted text features
        text_maps = _similarity_maps(ori_patch_tokens, adapted_text_features, self.image_size)
        text_anomaly_map = np.sum([m[:, 1, :, :].cpu().numpy() for m in text_maps], axis=0)

        # Image branch (M_Image): adapted image features vs. frozen text features
        image_maps = _similarity_maps(adapted_patch_tokens, ori_text_features, self.image_size)
        image_anomaly_map = np.sum([m[:, 1, :, :].cpu().numpy() for m in image_maps], axis=0)

        final_anomaly_map = alpha * text_anomaly_map + (1 - alpha) * image_anomaly_map

        # Image-level score: mean of the top-1% anomaly-map values
        B, H, W = final_anomaly_map.shape
        K = int(H * W * 0.01)
        flat_map = final_anomaly_map.reshape(B, -1)
        topk_values = np.partition(flat_map, -K, axis=1)[:, -K:]
        image_anomaly_score = np.mean(topk_values, axis=1)

        return image_anomaly_score, final_anomaly_map
