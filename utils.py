import logging
import os
import random
import time
from typing import Dict

import numpy as np
import torch


def setup_seed(seed):
    torch.manual_seed(seed)
    torch.cuda.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    np.random.seed(seed)
    random.seed(seed)
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False
    os.environ["PYTHONHASHSEED"] = str(seed)
    os.environ["CUBLAS_WORKSPACE_CONFIG"] = ":4096:8"


def get_logger(save_path, args, train=True):
    os.makedirs(save_path, exist_ok=True)
    txt_path = os.path.join(save_path, 'train_log.txt' if train else 'test_log.txt')

    root_logger = logging.getLogger()
    for handler in root_logger.handlers[:]:
        root_logger.removeHandler(handler)
    root_logger.setLevel(logging.WARNING)

    logger = logging.getLogger('zsas')
    for handler in logger.handlers[:]:
        logger.removeHandler(handler)
    formatter = logging.Formatter('%(asctime)s.%(msecs)03d - %(levelname)s: %(message)s', datefmt='%y-%m-%d %H:%M:%S')
    logger.setLevel(logging.INFO)
    logger.propagate = False  # avoid duplicate console lines via the root logger
    file_handler = logging.FileHandler(txt_path, mode='a')
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)

    # record all arguments
    for key, value in sorted(vars(args).items()):
        logger.info(f'{key} = {value}')

    return logger


def _checkpoint_exp_name(save_path: str, ckp_path: str) -> str:
    """Experiment name of a checkpoint, used to organise test logs.

    If the checkpoint lives under ``<save_path>/checkpoints`` its relative path without the
    extension is used (e.g. ``openai/gpt-5/mvtec_seed100``); otherwise the parent folder and
    file name are used (e.g. ``weights/gpt-5/mvtec_seed400.pth`` -> ``gpt-5/mvtec_seed400``).
    """
    base_path = os.path.abspath(os.path.join(save_path, 'checkpoints'))
    ckp_stem = os.path.splitext(os.path.abspath(ckp_path))[0]
    rel = os.path.relpath(ckp_stem, start=base_path)
    if rel.startswith(os.pardir):
        parts = os.path.normpath(ckp_stem).split(os.sep)
        rel = os.path.join(*[p for p in parts[-2:] if p])
    return rel


def setup_paths(args, mode: str = 'train') -> Dict[str, str]:
    """Create and return all paths needed for a 'train' or 'test' run.

    Checkpoints (train):
        <save_path>/checkpoints/<provider>/<LLM>/<dataset>_seed<seed>.pth
    CSTP files are cached at:
        train: <descriptions_path>/<provider>/<LLM>/<dataset>_train/train_seed_<seed>/<dataset>.json
        test : <descriptions_path>/<provider>/<LLM>/test_seed_<seed>/<test_dataset>.json
               (or ``args.desc_file`` when it is given)
    """
    paths = {}
    if mode == 'train':
        run_name = f"{args.dataset}_seed{args.seed}"
        exp_name = os.path.join(args.provider, args.LLM_model_name, run_name)
        paths['ckp_dir'] = os.path.join(args.save_path, 'checkpoints', args.provider, args.LLM_model_name)
        paths['ckp_name'] = run_name
        paths['desc_path'] = os.path.join(args.descriptions_path, args.provider, args.LLM_model_name,
                                          f"{args.dataset}_train", f"train_seed_{args.seed}", f"{args.dataset}.json")
    elif mode == 'test':
        train_exp_name = _checkpoint_exp_name(args.save_path, args.ckp_path)
        exp_name = os.path.join(train_exp_name, f"{args.test_dataset}_test", f"test_seed_{args.seed}")
        paths['image_path'] = os.path.join(args.save_path, 'images', exp_name)
        if getattr(args, 'desc_file', None):
            paths['desc_path'] = args.desc_file
        else:
            paths['desc_path'] = os.path.join(args.descriptions_path, args.provider, args.LLM_model_name,
                                              f"test_seed_{args.seed}", f"{args.test_dataset}.json")
    else:
        raise ValueError(f"Unsupported mode: {mode}. Use 'train' or 'test'.")
    paths['log_path'] = os.path.join(args.save_path, 'logs', exp_name)

    os.makedirs(args.save_path, exist_ok=True)
    os.makedirs(paths['log_path'], exist_ok=True)
    if mode == 'train':
        os.makedirs(paths['ckp_dir'], exist_ok=True)
    else:
        paths['csv_path'] = os.path.join(paths['log_path'], 'results.csv')

    return paths


def log_time(start_time: float, logger=None) -> None:
    """Log the elapsed time since ``start_time`` as h/m/s."""
    elapsed_time = time.time() - start_time
    elapsed_h = int(elapsed_time // 3600)
    elapsed_m = int((elapsed_time % 3600) // 60)
    elapsed_s = int(elapsed_time % 60)
    message = f"Completed in {elapsed_h}h {elapsed_m}m {elapsed_s}s."
    if logger:
        logger.info(message)
    else:
        print(message)
