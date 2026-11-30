// Numbers and lists shown on the page. All values are in percent and come from the tables of the paper.
// R = AUROC, F = F1-max, A = AP, P = AUPRO, I = IoU-max, mAD = mean of the five (pixel level).
window.ZSAS_DATA = {
  // The name under which our method appears in the tables. Its row is highlighted.
  ours: "ZSAS",

  metrics: ["R", "F", "A", "P", "I", "mAD"],
  metricNames: { R: "AUROC", F: "F1-max", A: "AP", P: "AUPRO", I: "IoU-max", mAD: "mAD" },

  // Method comparison, averaged over the datasets of each domain. Row order: R, F, A, P, I, mAD.
  comparison: {
    industrial: {
      label: "Industrial",
      note: "Mean of MVTec AD, VisA, MPDD, BTAD and DTD-Synthetic.",
      rows: [
        ["WinCLIP",     75.8, 16.8, 12.1, 46.5,  1.4, 30.5],
        ["AnoVL",       85.0, 26.7, 22.4, 63.1, 16.9, 42.8],
        ["AnomalyCLIP", 93.7, 38.7, 36.3, 84.1, 26.6, 55.9],
        ["AdaCLIP",     94.5, 34.2, 45.3, 41.0, 22.7, 47.5],
        ["Bayes-PFL",   95.1, 45.4, 43.8, 88.4, 32.3, 61.0],
        ["ZSAS",        93.9, 45.3, 42.2, 82.7, 32.2, 59.2]
      ]
    },
    medical: {
      label: "Medical",
      note: "Mean of ISIC, ColonDB, ClinicDB, ENDO, Kvasir and TN3K.",
      rows: [
        ["WinCLIP",     63.9, 31.7, 23.8, 27.3,  2.9, 29.9],
        ["AnoVL",       80.3, 43.8, 39.8, 49.9, 29.6, 48.7],
        ["AnomalyCLIP", 82.2, 46.6, 42.7, 62.1, 31.4, 53.0],
        ["AdaCLIP",     80.8, 33.1, 40.3, 34.0, 20.0, 41.6],
        ["Bayes-PFL",   82.7, 47.7, 42.9, 62.3, 32.4, 53.6],
        ["ZSAS",        84.6, 50.6, 46.7, 63.5, 35.2, 56.1]
      ]
    },
    overall: {
      label: "Overall",
      note: "Mean of the industrial and medical averages.",
      rows: [
        ["WinCLIP",     69.8, 24.3, 17.9, 36.9,  2.1, 30.2],
        ["AnoVL",       82.6, 35.3, 31.1, 56.5, 23.3, 45.7],
        ["AnomalyCLIP", 88.0, 42.7, 39.5, 73.1, 29.0, 54.5],
        ["AdaCLIP",     87.7, 33.6, 42.8, 37.5, 21.4, 44.6],
        ["Bayes-PFL",   88.9, 46.6, 43.4, 75.4, 32.4, 57.3],
        ["ZSAS",        89.3, 48.0, 44.5, 73.1, 33.7, 57.7]
      ]
    }
  },

  // ZSAS on each dataset: name, domain, R, F, A, P, I, mAD, then mean and std of mAD over 30 independent CSTP sets.
  datasets: [
    ["MVTec AD",      "industrial", 90.4, 42.6, 40.3, 77.0, 28.4, 55.7, 54.7, 0.6],
    ["VisA",          "industrial", 94.9, 31.9, 25.6, 88.0, 20.6, 52.2, 51.8, 0.3],
    ["MPDD",          "industrial", 96.2, 36.9, 32.0, 89.2, 26.2, 56.1, 55.1, 0.6],
    ["DTD-Synthetic", "industrial", 96.0, 71.5, 72.9, 89.4, 56.2, 77.2, 76.6, 0.3],
    ["BTAD",          "industrial", 91.8, 43.5, 40.2, 69.8, 29.7, 55.0, 54.0, 0.7],
    ["ISIC",          "medical",    93.0, 78.2, 84.9, 86.6, 64.2, 81.4, 80.2, 0.5],
    ["ColonDB",       "medical",    80.5, 35.2, 24.8, 72.4, 21.4, 46.9, 44.6, 0.7],
    ["ClinicDB",      "medical",    83.1, 40.9, 31.8, 61.5, 25.7, 48.6, 47.3, 0.8],
    ["ENDO",          "medical",    87.1, 54.4, 50.9, 68.6, 37.4, 59.7, 57.2, 1.3],
    ["Kvasir",        "medical",    82.6, 50.5, 45.4, 48.8, 33.7, 52.2, 51.0, 0.8],
    ["TN3K",          "medical",    81.0, 44.5, 42.4, 43.2, 28.6, 47.9, 46.0, 1.0]
  ],

  // Ablation on VisA with the weights trained on MVTec AD: CSTP, residual adapters, alternating learning, then R..mAD.
  ablation: [
    [false, false, false, 68.8,  5.2,  2.5, 47.6,  2.8, 25.4],
    [true,  false, false, 69.8,  8.6,  5.1, 52.1,  4.8, 28.1],
    [false, true,  false, 88.6, 25.2, 19.0, 71.5, 16.2, 44.1],
    [true,  true,  false, 92.8, 29.5, 22.5, 76.6, 19.0, 48.1],
    [true,  true,  true,  94.6, 32.3, 25.9, 87.6, 20.8, 52.2]
  ],

  // Cost of writing the CSTPs of one class: model, input and output tokens, total in US dollars.
  cost: [
    ["GPT-5",                  "880 / 632",   "0.0074"],
    ["Claude-Opus-4.1",        "608 / 537",   "0.0494"],
    ["Gemini-2.5-Pro",         "1,282 / 561", "0.0072"],
    ["Gemma-4-31B",            "506 / 562",   "0.0003"],
    ["Qwen-3-VL-32B-Instruct", "508 / 574",   "0.0003"]
  ],

  // Map viewer. Tiles are assets/img/maps/<sample key>-<method key>.webp.
  // "prompts" points to the entry of the same class in assets/data/cstp.json, where there is exactly one.
  samples: [
    { key: "hazelnut", label: "Hazelnut", dataset: "MVTec AD",      prompts: ["mvtec", "hazelnut"] },
    { key: "wood",     label: "Wood",     dataset: "MVTec AD",      prompts: ["mvtec", "wood"] },
    { key: "capsule",  label: "Capsule",  dataset: "MVTec AD",      prompts: ["mvtec", "capsule"] },
    { key: "02",       label: "Class 02", dataset: "BTAD",          prompts: ["btad", "02"] },
    { key: "woven",    label: "Woven",    dataset: "DTD-Synthetic", prompts: null },
    { key: "skin",     label: "Skin",     dataset: "ISIC",          prompts: ["isic", "skin"] },
    { key: "thyroid",  label: "Thyroid",  dataset: "TN3K",          prompts: ["tn3k", "thyroid"] },
    { key: "colon",    label: "Colon",    dataset: "colonoscopy",   prompts: null }
  ],
  methods: [
    { key: "gt",          label: "Ground truth" },
    { key: "winclip",     label: "WinCLIP" },
    { key: "anovl",       label: "AnoVL" },
    { key: "anomalyclip", label: "AnomalyCLIP" },
    { key: "adaclip",     label: "AdaCLIP" },
    { key: "ours",        label: "ZSAS" }
  ],

  // CSTP browser: keys of assets/data/cstp.json in display order.
  promptSets: [
    ["mvtec", "MVTec AD"], ["visa", "VisA"], ["mpdd", "MPDD"], ["btad", "BTAD"], ["dtd", "DTD-Synthetic"],
    ["isic", "ISIC"], ["colondb", "ColonDB"], ["clinicdb", "ClinicDB"], ["endo", "ENDO"], ["kvasir", "Kvasir"],
    ["tn3k", "TN3K"]
  ]
};
