# Data

The datasets are not redistributed here. Download each one from its source, place it under `data/` with the folder name
and layout below, and install its file list. A file list is a `meta.json` in the dataset folder that names the images,
their masks and their labels. The lists used in the paper are in `data/meta/`.

```bash
python tools/install_meta.py --data_root ./data
```

The tool copies `data/meta/<Folder>/meta.json` to `<data_root>/<Folder>/meta.json` and prints one line per dataset.

| Line | Meaning |
| --- | --- |
| `[copied]` | The file list was installed |
| `[keep]` | The dataset folder already has a `meta.json`. Add `--overwrite` to replace it |
| `[skip]` | The dataset folder was not found under `--data_root` |

## Datasets

| Name | Dataset | Folder under `data/` | Classes | Test images (normal / anomalous) |
| --- | --- | --- | ---: | --- |
| `mvtec` | MVTec AD | `MVTec` | 15 | 1,725 (467 / 1,258) |
| `visa` | VisA | `VisA` | 12 | 2,162 (962 / 1,200) |
| `mpdd` | MPDD | `MPDD` | 6 | 458 (176 / 282) |
| `btad` | BTAD | `btad` | 3 | 741 (451 / 290) |
| `dtd` | DTD-Synthetic | `DTD-Synthetic` | 12 | 1,304 (357 / 947) |
| `isic` | ISIC | `ISIC` | 1 | 379 (0 / 379) |
| `colondb` | CVC-ColonDB | `CVC-ColonDB` | 1 | 380 (0 / 380) |
| `clinicdb` | CVC-ClinicDB | `CVC-ClinicDB` | 1 | 612 (0 / 612) |
| `endo` | ENDO | `ENDO` | 1 | 200 (0 / 200) |
| `kvasir` | Kvasir | `Kvasir` | 1 | 1,000 (0 / 1,000) |
| `tn3k` | TN3K | `TN3K` | 1 | 614 (0 / 614) |

The name is the one that `scripts/test.sh`, `scripts/reproduce_paper.sh` and `test.py --test_dataset` take. The first
five datasets are industrial and the other six are medical. The medical datasets contain only anomalous images.

Only the test split of each dataset is used, both to train the adapters on the auxiliary dataset (MVTec AD or VisA) and
to evaluate. The loaders read the `test` entries of `meta.json`. Each entry has `img_path`, `mask_path`, `cls_name`,
`specie_name` and `anomaly`, with paths relative to the dataset folder.

## Layout

One image and its mask per dataset.

```
data/
├── MVTec/          bottle/test/broken_large/000.png      bottle/ground_truth/broken_large/000_mask.png
├── VisA/           candle/Data/Images/Anomaly/000.JPG     candle/Data/Masks/Anomaly/000.png
├── MPDD/           bracket_black/test/hole/000.png        bracket_black/ground_truth/hole/000_mask.png
├── btad/           01/test/ko/0000.bmp                    01/ground_truth/ko/0000.png
├── DTD-Synthetic/  Woven_001/test/bad/000.png             Woven_001/ground_truth/bad/000_mask.png
├── ISIC/           isic/test/defect/ISIC_*.jpg            isic/ground_truth/defect/ISIC_*_Segmentation.png
├── CVC-ColonDB/    colonDB/test/defect/*.png              colonDB/ground_truth/defect/*.png
├── CVC-ClinicDB/   clinicDB/test/defect/*.tif             clinicDB/ground_truth/defect/*.tif
├── ENDO/           images/*.jpg                           masks/*.png
├── Kvasir/         images/*.png                           masks/*.png
└── TN3K/           tn3k/test/defect/*.jpg                 tn3k/ground_truth/defect/*.jpg
```

MVTec AD, VisA, MPDD, BTAD and DTD-Synthetic keep the layout of their downloads. The medical datasets follow the
processed layout of the AnomalyCLIP and AdaCLIP repositories. To use another location, pass it as `DATA_ROOT` to the
scripts or as `--data_path <root>/<Folder>` to `train.py` and `test.py`.

## Sources

| Dataset | Source |
| --- | --- |
| MVTec AD | https://www.mvtec.com/company/research/datasets/mvtec-ad |
| VisA | https://github.com/amazon-science/spot-diff |
| MPDD | https://github.com/stepanje/MPDD |
| BTAD | https://avires.dimi.uniud.it/papers/btad/btad.zip |
| DTD-Synthetic | https://drive.google.com/drive/folders/10OyPzvI3H6llCZBxKxFlKWt1Pw1tkMK1 |
| ISIC | https://challenge.isic-archive.com/data/ |
| CVC-ColonDB, CVC-ClinicDB, ENDO, Kvasir, TN3K | preparation instructions of https://github.com/zqhang/AnomalyCLIP and https://github.com/caoyunkang/AdaCLIP |

## Licenses

Each dataset keeps the license of its source. Check its terms at the source before use. The files under `data/meta/`
contain file names and labels only.
