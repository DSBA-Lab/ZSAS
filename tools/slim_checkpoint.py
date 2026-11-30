"""Convert a legacy ZSAS checkpoint into an adapter-only checkpoint.

Legacy checkpoints (~1.7 GB) also stored a copy of the frozen CLIP backbone, because the
adapters keep a reference to the CLIP model. Those tensors are identical to the public
OpenAI CLIP weights, so only the adapter tensors (~47 MB) need to be kept.

Usage:
    python tools/slim_checkpoint.py --src old_checkpoint.pth --dst weights/gpt-5/mvtec_seed100.pth
"""
import argparse
import os

import torch

PARTS = {"Text_Adapter": "text_adapter.", "Image_Adapter": "image_adapter."}


def slim(src: str, dst: str) -> None:
    checkpoint = torch.load(src, map_location="cpu", weights_only=True)
    out = {}
    for part, prefix in PARTS.items():
        out[part] = {k: v.clone() for k, v in checkpoint[part].items() if k.startswith(prefix)}
        if not out[part]:
            raise ValueError(f"No '{prefix}*' tensors found in {src}[{part}]")
    os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True)
    torch.save(out, dst)
    n_params = sum(v.numel() for part in out.values() for v in part.values())
    print(f"{src} -> {dst}  ({n_params / 1e6:.2f}M adapter parameters, {os.path.getsize(dst) / 2**20:.1f} MB)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--src", required=True, help="legacy checkpoint")
    parser.add_argument("--dst", required=True, help="output adapter-only checkpoint")
    args = parser.parse_args()
    slim(args.src, args.dst)
