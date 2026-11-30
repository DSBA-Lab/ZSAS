import argparse
import os
import time

import torch
import torchvision.transforms as transforms

import open_clip
from dataset import get_data
from descriptions_generation import DescriptionGenerator
from method import CSClip
from utils import get_logger, log_time, setup_paths, setup_seed


def train(args):
    start_time = time.time()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    paths = setup_paths(args, mode='train')
    logger = get_logger(paths['log_path'], args, train=True)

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

    # Auxiliary (training) dataset
    train_cls_names, train_data, _ = get_data(
        dataset_type_list = args.dataset,
        transform         = preprocess,
        target_transform  = transform,
        training          = True,
        root              = args.data_path,
    )
    train_dataloader = torch.utils.data.DataLoader(train_data, batch_size=args.batch_size, shuffle=True)

    # One reference image per class (the first image of the class) for CSTP generation
    reference_image_paths = {
        cls_name: os.path.join(args.data_path, train_data.meta_info[cls_name][0]['img_path'])
        for cls_name in train_cls_names
    }
    logger.info(f"Reference image for each class: {reference_image_paths}")

    # CSTPs: load from cache (text_descriptions/...) or generate with the MLLM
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
    logger.info(f"Total trainable parameters: {csclip.num_trainable_params()}")

    trainable_params = [p for m in [csclip.text_adapter, csclip.image_adapter] for p in m.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(trainable_params, args.learning_rate, betas=(0.5, 0.999))

    csclip.fit(
        train_dataloader = train_dataloader,
        all_descriptions = all_descriptions,
        optimizer        = optimizer,
        epochs           = args.epochs,
        paths            = paths,
        save_freq        = args.save_freq,
        logger           = logger,
    )

    checkpoint_path = os.path.join(paths['ckp_dir'], f"{paths['ckp_name']}.pth")
    csclip.save(checkpoint_path)
    logger.info(f"Checkpoint saved to {checkpoint_path}")

    log_time(start_time, logger)


if __name__ == '__main__':
    parser = argparse.ArgumentParser("ZSAS: training with Class-Specific Text Prompts", add_help=True)
    # paths & run
    parser.add_argument("--data_path", type=str, required=True, help="root of the auxiliary dataset (contains meta.json)")
    parser.add_argument("--save_path", type=str, default='./results', help="where checkpoints and logs are written")
    parser.add_argument("--descriptions_path", type=str, default='./text_descriptions', help="root of the CSTP cache")
    parser.add_argument("--seed", type=int, default=42, help="random seed")
    parser.add_argument("--dataset", type=str, default='mvtec', help="auxiliary (training) dataset name")
    parser.add_argument("--epochs", type=int, default=16, help="number of epochs")
    parser.add_argument("--learning_rate", type=float, default=0.001, help="learning rate")
    parser.add_argument("--batch_size", type=int, default=5, help="batch size")
    parser.add_argument("--image_size", type=int, default=518, help="input image size")
    parser.add_argument("--save_freq", type=int, default=16, help="also save an intermediate checkpoint every N epochs")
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
    train(args)
