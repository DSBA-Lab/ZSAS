import argparse
import os
import random
import time

import torch
import torchvision.transforms as transforms
from tqdm import tqdm

import open_clip
from dataset import get_data
from descriptions_generation import DescriptionGenerator
from method import CSClip
from metrics import evaluate, visualization
from utils import get_logger, log_time, setup_paths, setup_seed


def test(args):
    start_time = time.time()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    paths = setup_paths(args, mode='test')
    logger = get_logger(paths['log_path'], args, train=False)

    # Frozen CLIP backbone
    clip_model, _, preprocess = open_clip.create_model_and_transforms(args.model, args.image_size, args.pretrained, device)
    clip_model.to(device)
    tokenizer = open_clip.get_tokenizer(args.model)

    transform = transforms.Compose([
        transforms.Resize((args.image_size, args.image_size)),
        transforms.CenterCrop(args.image_size),
        transforms.ToTensor()
    ])
    preprocess.transforms[0] = transforms.Resize(
        size=(args.image_size, args.image_size),
        interpolation=transforms.InterpolationMode.BICUBIC,
        max_size=None)
    preprocess.transforms[1] = transforms.CenterCrop(size=(args.image_size, args.image_size))

    # Target (test) dataset
    test_cls_names, test_data, _ = get_data(
        dataset_type_list = args.test_dataset,
        transform         = preprocess,
        target_transform  = transform,
        training          = False,
        root              = args.data_path,
    )
    test_dataloader = torch.utils.data.DataLoader(test_data, batch_size=args.batch_size, shuffle=False)

    # One reference image per class, randomly sampled with the run seed, for CSTP generation
    reference_image_paths = {
        cls_name: os.path.join(args.data_path, random.choice(test_data.meta_info[cls_name])['img_path'])
        for cls_name in test_cls_names
    }
    logger.info(f"Reference image for each class: {reference_image_paths}")

    # CSTPs: load from cache (text_descriptions/...) or generate with the MLLM
    if args.desc_file and not os.path.isfile(args.desc_file):
        raise FileNotFoundError(f"--desc_file not found: {args.desc_file}")
    generator = DescriptionGenerator(
        provider        = args.provider,
        LLM_model_name  = args.LLM_model_name,
        domain          = args.domain,
        num_of_normal   = args.num_of_normal,
        num_of_abnormal = args.num_of_abnormal,
    )
    all_descriptions = generator.generate_all(reference_image_paths, paths['desc_path'])

    csclip = CSClip(
        clip_model         = clip_model,
        device             = device,
        tokenizer          = tokenizer,
        features_list      = args.features_list,
        image_size         = args.image_size,
        text_adapt_weight  = args.text_adapt_weight,
        text_adapt_until   = args.text_adapt_until,
        image_adapt_weight = args.image_adapt_weight,
        image_adapt_until  = args.image_adapt_until,
    )
    csclip.load(args.ckp_path)
    logger.info(f"Model loaded from {args.ckp_path}")

    results = {'cls_names': [], 'imgs_masks': [], 'anomaly_maps': [], 'gt_sp': [], 'pr_sp': []}
    for items in tqdm(test_dataloader):
        image = items['img'].to(device)
        cls_name = items['cls_name']
        results['cls_names'].append(cls_name[0])
        gt_mask = items['img_mask']
        gt_mask[gt_mask > 0.5], gt_mask[gt_mask <= 0.5] = 1, 0
        results['imgs_masks'].append(gt_mask)
        results['gt_sp'].append(items['anomaly'].item())

        image_anomaly_score, anomaly_map = csclip.predict(image, all_descriptions, cls_name)
        results['anomaly_maps'].append(anomaly_map)
        results['pr_sp'].append(image_anomaly_score)

        if args.save_vis:
            visualization(
                image_path  = items['img_path'][0],
                anomaly_map = anomaly_map,
                cls_name    = cls_name[0],
                args        = args,
                paths       = paths,
            )

    metrics = evaluate(
        test_cls_names = test_cls_names,
        results        = results,
        logger         = logger,
        csv_path       = paths['csv_path'],
    )
    logger.info("\n%s", metrics)

    log_time(start_time, logger)


if __name__ == '__main__':
    parser = argparse.ArgumentParser("ZSAS: zero-shot anomaly segmentation with Class-Specific Text Prompts", add_help=True)
    # paths & run
    parser.add_argument("--data_path", type=str, required=True, help="root of the test dataset (contains meta.json)")
    parser.add_argument("--save_path", type=str, default='./results', help="where logs / results.csv / visualizations are written")
    parser.add_argument("--descriptions_path", type=str, default='./text_descriptions', help="root of the CSTP cache")
    parser.add_argument("--desc_file", type=str, default=None, help="use this CSTP JSON file instead of the cache under --descriptions_path")
    parser.add_argument("--ckp_path", type=str, required=True, help="adapter checkpoint (.pth)")
    parser.add_argument("--seed", type=int, default=42, help="random seed (also selects the CSTP set: test_seed_<seed>)")
    parser.add_argument("--test_dataset", type=str, required=True, help="test dataset name")
    parser.add_argument("--batch_size", type=int, default=1, help="batch size (keep 1: results are collected per image)")
    parser.add_argument("--image_size", type=int, default=518, help="input image size")
    parser.add_argument("--save_vis", action="store_true", help="save anomaly-map overlays under <save_path>/images")
    # CSTP generation
    parser.add_argument("--provider", type=str, default='openai', choices=['openai', 'anthropic', 'google', 'gemma', 'qwen'], help="MLLM provider for CSTP generation")
    parser.add_argument("--LLM_model_name", type=str, default='gpt-5', help="MLLM name (also used as the CSTP cache directory name)")
    parser.add_argument("--domain", type=str, default='industrial', choices=['industrial', 'medical'], help="domain inserted into the CSTP prompt")
    parser.add_argument("--num_of_normal", type=int, default=20, help="number of normal CSTPs per class")
    parser.add_argument("--num_of_abnormal", type=int, default=20, help="number of abnormal CSTPs per class")
    # model
    parser.add_argument("--model", type=str, default="ViT-L-14-336", help="CLIP backbone")
    parser.add_argument("--pretrained", type=str, default="openai", help="CLIP pretrained weights")
    parser.add_argument("--features_list", type=int, nargs="+", default=[6, 12, 18, 24], help="image encoder layers used for patch features")
    parser.add_argument("--image_adapt_weight", type=float, default=0.1, help="residual weight lambda of the image adapters")
    parser.add_argument("--text_adapt_weight", type=float, default=0.1, help="residual weight lambda of the text adapters")
    parser.add_argument("--image_adapt_until", type=int, default=6, help="number of image encoder layers with adapters (l_Image)")
    parser.add_argument("--text_adapt_until", type=int, default=3, help="number of text encoder layers with adapters (l_Text)")

    args = parser.parse_args()

    setup_seed(args.seed)
    test(args)
