#!/bin/bash
# Zero-shot evaluation on the 11 benchmarks with the released weights.
#   - MVTec AD is evaluated with the VisA-trained adapters,
#   - all other datasets with the MVTec AD-trained adapters.
#
# Usage:  bash scripts/test.sh [dataset|all] [test_seed]
#   e.g.  bash scripts/test.sh visa 500
#         SAVE_VIS=1 bash scripts/test.sh all
set -e

TARGET=${1:-all}
SEED=${2:-500}
GPU=${GPU:-0}
DATA_ROOT=${DATA_ROOT:-./data}
WEIGHT_ROOT=${WEIGHT_ROOT:-./weights}
PROVIDER=${PROVIDER:-openai}
LLM=${LLM:-gpt-5}
MVTEC_CKPT=${MVTEC_CKPT:-${WEIGHT_ROOT}/${LLM}/mvtec_seed400.pth}
VISA_CKPT=${VISA_CKPT:-${WEIGHT_ROOT}/${LLM}/visa_seed500.pth}
VIS_FLAG=""
if [ -n "${SAVE_VIS}" ]; then VIS_FLAG="--save_vis"; fi

# name : data folder : domain
DATASETS=(
  "mvtec:MVTec:industrial"
  "visa:VisA:industrial"
  "mpdd:MPDD:industrial"
  "btad:btad:industrial"
  "dtd:DTD-Synthetic:industrial"
  "isic:ISIC:medical"
  "colondb:CVC-ColonDB:medical"
  "clinicdb:CVC-ClinicDB:medical"
  "endo:ENDO:medical"
  "kvasir:Kvasir:medical"
  "tn3k:TN3K:medical"
)

for entry in "${DATASETS[@]}"; do
  IFS=":" read -r NAME FOLDER DOMAIN <<< "${entry}"
  if [ "${TARGET}" != "all" ] && [ "${TARGET}" != "${NAME}" ]; then continue; fi
  if [ "${NAME}" == "mvtec" ]; then CKPT=${VISA_CKPT}; else CKPT=${MVTEC_CKPT}; fi

  echo "=== ${NAME} (${DOMAIN}) | ckpt=${CKPT} | seed=${SEED}"
  CUDA_VISIBLE_DEVICES=${GPU} python test.py \
    --data_path ${DATA_ROOT}/${FOLDER} \
    --save_path ./results \
    --descriptions_path ./text_descriptions \
    --ckp_path ${CKPT} \
    --test_dataset ${NAME} \
    --seed ${SEED} \
    --provider ${PROVIDER} \
    --LLM_model_name ${LLM} \
    --domain ${DOMAIN} \
    --image_adapt_weight 0.1 \
    --text_adapt_weight 0.1 \
    ${VIS_FLAG}
done
