// First three normal and first five abnormal sentences of five classes, copied from assets/data/cstp.json.
window.ZSAS_SAMPLE = {
  "hazelnut": {
    "label": "Hazelnut",
    "dataset": "MVTec AD",
    "word": "hazelnut",
    "normal": [
      "The hazelnut rests on a dark background, shell intact.",
      "The hazelnut shows uniform reddish-brown color with fine ridges.",
      "The hazelnut displays a circular basal scar, edges clean."
    ],
    "abnormal": [
      "The hazelnut shows a long crack exposing kernel.",
      "The hazelnut has black mold spots around the base.",
      "The hazelnut features a drilled hole straight through.",
      "The hazelnut appears crushed, with one flattened side.",
      "The hazelnut carries a blue paint smear across ridges."
    ]
  },
  "wood": {
    "label": "Wood",
    "dataset": "MVTec AD",
    "word": "wood",
    "normal": [
      "The wood shows straight vertical grain and even warm color.",
      "The wood surface appears smooth with fine parallel lines.",
      "The wood presents light brown tone with subtle streaks."
    ],
    "abnormal": [
      "The wood has a deep crack running diagonally across.",
      "The wood shows dark burn marks along the grain.",
      "The wood surface has scattered black mold colonies.",
      "The wood is soaked, with large wet patches.",
      "The wood displays peeling varnish flakes and rough spots."
    ]
  },
  "capsule": {
    "label": "Capsule",
    "dataset": "MVTec AD",
    "word": "capsule",
    "normal": [
      "The capsule shows black cap and orange body with 500.",
      "The capsule rests centered on a clean white background.",
      "The capsule halves align evenly without any visible gap."
    ],
    "abnormal": [
      "The capsule shows a cracked shell near the seam.",
      "The capsule halves are misaligned, creating a stepped edge.",
      "The capsule imprint 500 is smeared and illegible.",
      "The capsule leaks fine powder from a tiny hole.",
      "The capsule body displays deep scratches across the surface."
    ]
  },
  "skin": {
    "label": "Skin",
    "dataset": "ISIC",
    "word": "skin",
    "normal": [
      "The skin appears smooth and evenly colored.",
      "The skin shows fine vellus hairs without interruption.",
      "The skin displays a uniform light pink tone."
    ],
    "abnormal": [
      "The skin shows an irregular dark-brown asymmetrical patch.",
      "The skin exhibits variegated pigmentation with a central pale area.",
      "The skin presents a lesion with uneven, blurred borders.",
      "The skin reveals a pigmented network with abrupt cutoff.",
      "The skin shows streaks extending beyond the lesion margin."
    ]
  },
  "thyroid": {
    "label": "Thyroid",
    "dataset": "TN3K",
    "word": "thyroid",
    "normal": [
      "The thyroid shows homogeneous echotexture without focal lesions.",
      "The thyroid displays smooth lobulated contours and intact capsule.",
      "The thyroid parenchyma appears finely granular and uniformly echogenic."
    ],
    "abnormal": [
      "The thyroid contains a round anechoic cyst with enhancement.",
      "The thyroid shows a large black nodule with measurement crosses.",
      "The thyroid displays a hypoechoic mass with irregular margins.",
      "The thyroid reveals microcalcifications as punctate echogenic foci.",
      "The thyroid harbors a taller-than-wide solid hypoechoic lesion."
    ]
  }
};
