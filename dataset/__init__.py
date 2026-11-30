from torch.utils.data import ConcatDataset

from .btad import BTAD_CLS_NAMES, BTAD_ROOT, BTADDataset
from .clinicdb import ClinicDB_CLS_NAMES, ClinicDB_ROOT, ClinicDBDataset
from .colondb import ColonDB_CLS_NAMES, ColonDB_ROOT, ColonDBDataset
from .dtd import DTD_CLS_NAMES, DTD_ROOT, DTDDataset
from .endo import ENDO_CLS_NAMES, ENDO_ROOT, ENDODataset
from .isic import ISIC_CLS_NAMES, ISIC_ROOT, ISICDataset
from .kvasir import Kvasir_CLS_NAMES, Kvasir_ROOT, KvasirDataset
from .mpdd import MPDD_CLS_NAMES, MPDD_ROOT, MPDDDataset
from .mvtec import MVTEC_CLS_NAMES, MVTEC_ROOT, MVTecDataset
from .tn3k import TN3K_CLS_NAMES, TN3K_ROOT, TN3KDataset
from .visa import VISA_CLS_NAMES, VISA_ROOT, VisaDataset

# name -> (class names, dataset class, default root)
dataset_dict = {
    # industrial
    'mvtec':    (MVTEC_CLS_NAMES, MVTecDataset, MVTEC_ROOT),
    'visa':     (VISA_CLS_NAMES, VisaDataset, VISA_ROOT),
    'mpdd':     (MPDD_CLS_NAMES, MPDDDataset, MPDD_ROOT),
    'btad':     (BTAD_CLS_NAMES, BTADDataset, BTAD_ROOT),
    'dtd':      (DTD_CLS_NAMES, DTDDataset, DTD_ROOT),
    # medical
    'isic':     (ISIC_CLS_NAMES, ISICDataset, ISIC_ROOT),
    'colondb':  (ColonDB_CLS_NAMES, ColonDBDataset, ColonDB_ROOT),
    'clinicdb': (ClinicDB_CLS_NAMES, ClinicDBDataset, ClinicDB_ROOT),
    'endo':     (ENDO_CLS_NAMES, ENDODataset, ENDO_ROOT),
    'kvasir':   (Kvasir_CLS_NAMES, KvasirDataset, Kvasir_ROOT),
    'tn3k':     (TN3K_CLS_NAMES, TN3KDataset, TN3K_ROOT),
}


def get_data(dataset_type_list, transform, target_transform, training, root=None):
    """Build dataset(s).

    Args:
        dataset_type_list: a dataset name (see ``dataset_dict``) or a list of names.
        root: dataset root containing ``meta.json``. Overrides the default root when a
            single dataset is requested (ignored for a list of datasets).
    """
    if not isinstance(dataset_type_list, list):
        dataset_type_list = [dataset_type_list]
    if len(dataset_type_list) > 1:
        root = None

    dataset_cls_names_list, dataset_instance_list, dataset_root_list = [], [], []
    for dataset_type in dataset_type_list:
        if dataset_type not in dataset_dict:
            raise NotImplementedError(f'Only support {list(dataset_dict.keys())}, but entered {dataset_type}...')
        dataset_cls_names, dataset_class, default_root = dataset_dict[dataset_type]
        dataset_root = root or default_root
        dataset_instance = dataset_class(
            clsnames=dataset_cls_names,
            transform=transform,
            target_transform=target_transform,
            root=dataset_root,
            training=training,
        )
        dataset_cls_names_list.append(dataset_cls_names)
        dataset_instance_list.append(dataset_instance)
        dataset_root_list.append(dataset_root)

    if len(dataset_type_list) > 1:
        return dataset_cls_names_list, ConcatDataset(dataset_instance_list), dataset_root_list
    return dataset_cls_names_list[0], dataset_instance_list[0], dataset_root_list[0]
