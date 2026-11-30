#!/bin/bash
# Train the image / text adapters on an auxiliary dataset (paper setting).
#   - MVTec AD-trained weights are used to evaluate every other dataset.
#   - VisA-trained weights are used to evaluate MVTec AD.
#
# Usage:  bash scripts/train.sh [mvtec|visa] [seed]
set -e

DATASET=${1:-mvtec}
SEED=${2:-100}
GPU=${GPU:-0}
DATA_ROOT=${DATA_ROOT:-./data}
PROVIDER=${PROVIDER:-openai}
LLM=${LLM:-gpt-5}

case ${DATASET} in
  mvtec) DATA_PATH=${DATA_ROOT}/MVTec ;;
  visa)  DATA_PATH=${DATA_ROOT}/VisA ;;
  *) echo "Unknown auxiliary dataset: ${DATASET}"; exit 1 ;;
esac

CUDA_VISIBLE_DEVICES=${GPU} python train.py \
  --data_path ${DATA_PATH} \
  --save_path ./results \
  --descriptions_path ./text_descriptions \
  --dataset ${DATASET} \
  --seed ${SEED} \
  --epochs 16 \
  --learning_rate 0.001 \
  --batch_size 5 \
  --save_freq 16 \
  --provider ${PROVIDER} \
  --LLM_model_name ${LLM} \
  --domain industrial \
  --image_adapt_weight 0.1 \
  --text_adapt_weight 0.1 \
  --image_adapt_until 6 \
  --text_adapt_until 3
