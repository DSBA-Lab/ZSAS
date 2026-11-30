"""Copy the released meta.json files into the dataset folders.

The dataset loaders read ``<dataset_root>/meta.json`` (relative image / mask paths and labels).
The exact files used in the paper are shipped in ``data/meta/<DatasetFolder>/meta.json``.

Usage:
    python tools/install_meta.py --data_root ./data            # all datasets found under ./data
    python tools/install_meta.py --data_root ./data --overwrite
"""
import argparse
import os
import shutil

META_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "meta")


def main(data_root: str, overwrite: bool) -> None:
    for name in sorted(os.listdir(META_DIR)):
        src = os.path.join(META_DIR, name, "meta.json")
        dst_dir = os.path.join(data_root, name)
        dst = os.path.join(dst_dir, "meta.json")
        if not os.path.isdir(dst_dir):
            print(f"[skip]   {name:14s} dataset folder not found: {dst_dir}")
            continue
        if os.path.exists(dst) and not overwrite:
            print(f"[keep]   {name:14s} {dst} already exists (use --overwrite to replace)")
            continue
        shutil.copyfile(src, dst)
        print(f"[copied] {name:14s} -> {dst}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data_root", default="./data", help="folder that contains the dataset folders")
    parser.add_argument("--overwrite", action="store_true", help="replace existing meta.json files")
    args = parser.parse_args()
    main(args.data_root, args.overwrite)
