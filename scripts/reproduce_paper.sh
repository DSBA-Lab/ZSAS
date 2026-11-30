#!/bin/bash
# Reproduce the per-dataset results of Tables II and III.
# For each dataset, evaluates the checkpoint (weights/paper/<dataset>.pth) with the CSTP set
# (text_descriptions/paper/<dataset>.json) of the reported run.
#
# Usage:  bash scripts/reproduce_paper.sh [dataset|all]
set -e

TARGET=${1:-all}
GPU=${GPU:-0}
DATA_ROOT=${DATA_ROOT:-./data}
WEIGHT_ROOT=${WEIGHT_ROOT:-./weights}

# name : data folder : domain : seed of the reported run
RUNS=(
  "mvtec:MVTec:industrial:5000"
  "visa:VisA:industrial:500"
  "mpdd:MPDD:industrial:3400"
  "btad:btad:industrial:1800"
  "dtd:DTD-Synthetic:industrial:1000"
  "isic:ISIC:medical:1800"
  "colondb:CVC-ColonDB:medical:200"
  "clinicdb:CVC-ClinicDB:medical:5500"
  "endo:ENDO:medical:200"
  "kvasir:Kvasir:medical:4900"
  "tn3k:TN3K:medical:3500"
)

for entry in "${RUNS[@]}"; do
  IFS=":" read -r NAME FOLDER DOMAIN SEED <<< "${entry}"
  if [ "${TARGET}" != "all" ] && [ "${TARGET}" != "${NAME}" ]; then continue; fi

  echo "=== ${NAME}"
  CUDA_VISIBLE_DEVICES=${GPU} python test.py \
    --data_path ${DATA_ROOT}/${FOLDER} \
    --save_path ./results \
    --ckp_path ${WEIGHT_ROOT}/paper/${NAME}.pth \
    --desc_file ./text_descriptions/paper/${NAME}.json \
    --test_dataset ${NAME} \
    --seed ${SEED} \
    --domain ${DOMAIN} \
    --image_adapt_weight 0.1 \
    --text_adapt_weight 0.1
done
