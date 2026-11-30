from typing import Dict, List

import torch
import torch.nn as nn

STATES = ['Normal', 'Abnormal']


def encode_batch_text_with_clip(model, descriptions: Dict[str, Dict[str, List[str]]], tokenizer,
                                device: torch.device, cls_names: List[str]) -> torch.Tensor:
    """Encode the CSTPs of each class in the batch with the frozen CLIP text encoder.

    For each state (normal / abnormal), the sentence embeddings are L2-normalised,
    averaged (prompt ensemble) and re-normalised.

    Returns:
        Tensor of shape [B, D, 2] (index 0 = normal, 1 = abnormal).
    """
    batch_feats = []
    for c in cls_names:
        states = descriptions[c]
        state_features = []
        for state in STATES:
            tokenized_sentences = tokenizer(states[state]).to(device)
            class_embeddings = model.encode_text(tokenized_sentences)
            class_embeddings /= class_embeddings.norm(dim=-1, keepdim=True)
            class_embedding = class_embeddings.mean(dim=0)
            class_embedding /= class_embedding.norm()
            state_features.append(class_embedding)
        batch_feats.append(torch.stack(state_features, dim=1).to(device))
    return torch.stack(batch_feats, dim=0)


def encode_batch_text_with_adapter(text_adapter: nn.Module, descriptions: Dict[str, Dict[str, List[str]]],
                                   tokenizer, device: torch.device, cls_names: List[str]) -> torch.Tensor:
    """Encode the CSTPs of each class in the batch with the adapted text encoder.

    Returns:
        Tensor of shape [B, D, 2] (index 0 = normal, 1 = abnormal).
    """
    batch_feats = []
    for c in cls_names:
        states = descriptions[c]
        state_features = []
        for state in STATES:
            tokenized_sentences = tokenizer(states[state]).to(device)
            embeddings = text_adapter(tokenized_sentences)
            embeddings = embeddings / embeddings.norm(dim=-1, keepdim=True)
            state_features.append(embeddings.mean(dim=0))
        batch_feats.append(torch.stack(state_features, dim=1))
    return torch.stack(batch_feats, dim=0)
