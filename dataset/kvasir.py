from .base_dataset import BaseDataset

Kvasir_CLS_NAMES = [
    'colon',
]
Kvasir_ROOT = './data/Kvasir'

class KvasirDataset(BaseDataset):
    def __init__(self, transform, target_transform, clsnames=Kvasir_CLS_NAMES, aug_rate=0.0, root=Kvasir_ROOT, training=True):
        super(KvasirDataset, self).__init__(
            clsnames=clsnames, transform=transform, target_transform=target_transform,
            root=root, aug_rate=aug_rate, training=training
        )
