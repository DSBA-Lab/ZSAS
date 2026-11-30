import os
import cv2
import numpy as np
import pandas as pd
from tqdm import tqdm
from skimage import measure
from sklearn.metrics import auc, roc_auc_score, average_precision_score, precision_recall_curve
from tabulate import tabulate

def normalize(pred, max_value=None, min_value=None):
    if max_value is None or min_value is None:
        return (pred - pred.min()) / (pred.max() - pred.min() + 1e-8)
    else:
        return (pred - min_value) / (max_value - min_value + 1e-8)

def apply_ad_scoremap(image, scoremap, alpha=0.5):
    np_image = np.asarray(image, dtype=float)
    scoremap = (scoremap * 255).astype(np.uint8)
    scoremap = cv2.applyColorMap(scoremap, cv2.COLORMAP_JET)
    scoremap = cv2.cvtColor(scoremap, cv2.COLOR_BGR2RGB)
    return (alpha * np_image + (1 - alpha) * scoremap).astype(np.uint8)

def visualization(image_path, anomaly_map, cls_name, args, paths):
    img_name = os.path.basename(image_path)
    cls = os.path.basename(os.path.dirname(image_path))

    vis = cv2.cvtColor(
        cv2.resize(cv2.imread(image_path), (args.image_size, args.image_size)),
        cv2.COLOR_BGR2RGB
    )
    mask = normalize(anomaly_map[0])
    vis = apply_ad_scoremap(vis, mask)
    vis = cv2.cvtColor(vis, cv2.COLOR_RGB2BGR)
    vis_path = os.path.join(paths['image_path'], cls_name, cls)
    os.makedirs(vis_path, exist_ok=True)
    full_save_path = os.path.join(vis_path, img_name)
    cv2.imwrite(full_save_path, vis)

def cal_pro_score(masks, amaps, max_step=200, expect_fpr=0.3):
    # ref: https://github.com/gudovskiy/cflow-ad/blob/master/train.py
    binary_amaps = np.zeros_like(amaps, dtype=bool)
    min_th, max_th = amaps.min(), amaps.max()
    delta = (max_th - min_th) / max_step
    pros, fprs, ths = [], [], []
    for th in np.arange(min_th, max_th, delta):
        binary_amaps[amaps <= th], binary_amaps[amaps > th] = 0, 1
        pro = []
        for binary_amap, mask in zip(binary_amaps, masks):
            for region in measure.regionprops(measure.label(mask)):
                tp_pixels = binary_amap[region.coords[:, 0], region.coords[:, 1]].sum()
                pro.append(tp_pixels / region.area)
        inverse_masks = 1 - masks
        fp_pixels = np.logical_and(inverse_masks, binary_amaps).sum()
        fpr = fp_pixels / inverse_masks.sum()
        pros.append(np.array(pro).mean())
        fprs.append(fpr)
        ths.append(th)
    pros, fprs, ths = np.array(pros), np.array(fprs), np.array(ths)
    idxes = fprs < expect_fpr
    if not np.any(idxes):
        return 0.0
    fprs = fprs[idxes]
    fprs = (fprs - fprs.min()) / (fprs.max() - fprs.min())
    pro_auc = auc(fprs, pros[idxes])
    return pro_auc

def evaluate(test_cls_names, results, logger, csv_path):
    """
    Calculate pixel-level and sample-level anomaly metrics (AUROC, F1, AUPRO, IoU, etc.)
    and save to CSV and logger.
    """
    table_ls, auroc_sp_ls, auroc_px_ls, f1_sp_ls, f1_px_ls, aupro_ls, ap_sp_ls, ap_px_ls, iou_px_ls = ([] for _ in range(9))

    for obj in tqdm(test_cls_names):
        table = [obj]
        gt_px, pr_px, gt_sp, pr_sp = [], [], [], []

        for idx in range(len(results['cls_names'])):
            if results['cls_names'][idx] == obj:
                gt_px.append(results['imgs_masks'][idx].squeeze(1).numpy())
                pr_px.append(results['anomaly_maps'][idx])
                gt_sp.append(results['gt_sp'][idx])
                pr_sp.append(results['pr_sp'][idx])

        gt_px, pr_px, gt_sp, pr_sp = map(np.array, (gt_px, pr_px, gt_sp, pr_sp))
        pr_sp = (pr_sp - pr_sp.min()) / (pr_sp.max() - pr_sp.min() + 1e-8)

        has_sp_diversity = len(np.unique(gt_sp)) > 1
        has_px_diversity = len(np.unique(gt_px)) > 1

        # Pixel-level metrics
        if has_px_diversity:
            auroc_px = roc_auc_score(gt_px.ravel(), pr_px.ravel())
            ap_px = average_precision_score(gt_px.ravel(), pr_px.ravel())
            precisions, recalls, thresholds = precision_recall_curve(gt_px.ravel(), pr_px.ravel())
            f1_scores = (2 * precisions * recalls) / (precisions + recalls + 1e-8)
            f1_px = np.max(np.nan_to_num(f1_scores))
            optimal_threshold = thresholds[np.argmax(f1_scores)]

            pr_binary = (pr_px > optimal_threshold).astype(bool)
            gt_binary = gt_px.astype(bool)
            intersection = np.logical_and(gt_binary, pr_binary).sum()
            union = np.logical_or(gt_binary, pr_binary).sum()
            iou_px = intersection / (union + 1e-8)
            if gt_px.ndim == 4: gt_px = gt_px.squeeze(1)
            if pr_px.ndim == 4: pr_px = pr_px.squeeze(1)
            aupro = cal_pro_score(gt_px, pr_px)
        else:
            auroc_px = ap_px = f1_px = aupro = iou_px = 1.0

        # Sample-level metrics
        if has_sp_diversity:
            auroc_sp = roc_auc_score(gt_sp, pr_sp)
            ap_sp = average_precision_score(gt_sp, pr_sp)
            precisions, recalls, _ = precision_recall_curve(gt_sp, pr_sp)
            f1_scores = (2 * precisions * recalls) / (precisions + recalls + 1e-8)
            f1_sp = np.max(np.nan_to_num(f1_scores))
        else:
            auroc_sp = ap_sp = f1_sp = 1.0

        # Table row
        table.extend([
            f"{auroc_px * 100:.1f}", f"{f1_px * 100:.1f}", f"{ap_px * 100:.1f}",
            f"{aupro * 100:.1f}", f"{iou_px * 100:.1f}",
            f"{auroc_sp * 100:.1f}", f"{f1_sp * 100:.1f}", f"{ap_sp * 100:.1f}"
        ])

        table_ls.append(table)
        auroc_sp_ls.append(auroc_sp); auroc_px_ls.append(auroc_px)
        f1_sp_ls.append(f1_sp); f1_px_ls.append(f1_px)
        aupro_ls.append(aupro); iou_px_ls.append(iou_px)
        ap_sp_ls.append(ap_sp); ap_px_ls.append(ap_px)

    # Mean / mAD
    mean_auroc_px, mean_f1_px, mean_ap_px, mean_aupro, mean_iou_px = map(np.mean, [auroc_px_ls, f1_px_ls, ap_px_ls, aupro_ls, iou_px_ls])
    mean_auroc_sp, mean_f1_sp, mean_ap_sp = map(np.mean, [auroc_sp_ls, f1_sp_ls, ap_sp_ls])

    mad_pixel = (mean_auroc_px + mean_f1_px + mean_ap_px + mean_aupro + mean_iou_px) / 5.0
    mad_image = (mean_auroc_sp + mean_f1_sp + mean_ap_sp) / 3.0

    table_ls.append(['mean',
                     f"{mean_auroc_px * 100:.1f}", f"{mean_f1_px * 100:.1f}", f"{mean_ap_px * 100:.1f}",
                     f"{mean_aupro * 100:.1f}", f"{mean_iou_px * 100:.1f}",
                     f"{mean_auroc_sp * 100:.1f}", f"{mean_f1_sp * 100:.1f}", f"{mean_ap_sp * 100:.1f}"])
    table_ls += [['---'] * 9,
                 ['mAD(pixel)', f"{mad_pixel * 100:.1f}", '', '', '', '', '', '', ''],
                 ['mAD(image)', f"{mad_image * 100:.1f}", '', '', '', '', '', '', '']]

    headers = ['Objects', 'AUROC_px', 'F1_px', 'AP_px', 'AUPRO', 'IoU_px', 'AUROC_sp', 'F1_sp', 'AP_sp']
    results_table = tabulate(table_ls, headers=headers, tablefmt="pipe")

    logger.info("\n%s", results_table)
    df = pd.DataFrame(table_ls, columns=headers)
    df.to_csv(csv_path, index=False)
    logger.info(f"Results also saved to CSV: {csv_path}")

    return results_table
