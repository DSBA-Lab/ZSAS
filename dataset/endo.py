from .base_dataset import BaseDataset

ENDO_CLS_NAMES = [
    'colon',
]
ENDO_ROOT = './data/ENDO'

class ENDODataset(BaseDataset):
    def __init__(self, transform, target_transform, clsnames=ENDO_CLS_NAMES, aug_rate=0.0, root=ENDO_ROOT, training=True):
        super(ENDODataset, self).__init__(
            clsnames=clsnames, transform=transform, target_transform=target_transform,
            root=root, aug_rate=aug_rate, training=training
        )
