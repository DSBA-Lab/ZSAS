/* Data of the charts on the ZSAS project page. Every number comes from the paper; the source of each series is
   named above it. Values are percent unless a unit is given. Metric order in every row: R, F, A, P, I, mAD. */
window.ZSAS_CHARTS = {
  ours: "ZSAS",
  methods: ["WinCLIP", "AnoVL", "AnomalyCLIP", "AdaCLIP", "Bayes-PFL", "ZSAS"],
  metrics: [
    { key: "R", name: "AUROC" }, { key: "F", name: "F1-max" }, { key: "A", name: "AP" },
    { key: "P", name: "AUPRO" }, { key: "I", name: "IoU-max" }, { key: "mAD", name: "mAD" }
  ],

  // Per-dataset comparison. Source: paper Tables "industrial-domain datasets" and "medical-domain datasets"
  // (main.tex lines 554-621 and 627-705). One row per method, in the order of `methods`.
  datasets: [
    { name: "MVTec AD", domain: "Industrial", rows: [
      [82.3, 24.8, 18.2, 61.9, 2.5, 37.9],
      [88.6, 32.9, 27.2, 74.6, 20.4, 48.7],
      [89.2, 37.8, 34.7, 81.9, 24.6, 53.6],
      [90.3, 24.7, 43.2, 36.2, 14.9, 41.9],
      [91.9, 49.2, 48.7, 87.9, 34.5, 62.4],
      [90.4, 42.6, 40.3, 77.0, 28.4, 55.7]
    ] },
    { name: "VisA", domain: "Industrial", rows: [
      [73.2, 9.0, 5.4, 51.1, 0.2, 27.8],
      [88.2, 15.4, 10.4, 66.4, 9.1, 37.9],
      [94.0, 25.7, 20.2, 86.5, 16.1, 48.5],
      [95.6, 31.0, 29.1, 48.3, 19.9, 44.8],
      [95.9, 34.5, 29.2, 89.7, 22.5, 54.4],
      [94.9, 31.9, 25.6, 88.0, 20.6, 52.2]
    ] },
    { name: "MPDD", domain: "Industrial", rows: [
      [71.2, 15.4, 14.1, 40.5, 3.0, 28.8],
      [65.0, 15.0, 13.9, 36.4, 10.6, 28.2],
      [96.1, 28.4, 23.5, 89.9, 18.0, 51.2],
      [96.4, 28.6, 31.1, 36.7, 18.8, 42.3],
      [97.2, 32.8, 30.0, 91.3, 23.6, 55.0],
      [96.2, 36.9, 32.0, 89.2, 26.2, 56.1]
    ] },
    { name: "DTD-Synthetic", domain: "Industrial", rows: [
      [79.5, 16.1, 9.8, 51.5, 1.3, 31.6],
      [96.4, 40.9, 37.0, 87.0, 26.3, 57.5],
      [98.3, 67.8, 71.8, 94.3, 51.8, 76.8],
      [98.3, 59.4, 76.6, 58.1, 43.9, 67.3],
      [98.3, 66.9, 70.8, 94.6, 51.2, 76.4],
      [96.0, 71.5, 72.9, 89.4, 56.2, 77.2]
    ] },
    { name: "BTAD", domain: "Industrial", rows: [
      [72.7, 18.5, 12.9, 27.3, 0.0, 26.3],
      [86.6, 29.2, 23.4, 51.2, 18.1, 41.7],
      [90.9, 34.0, 31.2, 67.9, 22.5, 49.3],
      [92.0, 27.3, 46.4, 25.8, 16.0, 41.5],
      [92.3, 43.7, 40.3, 78.6, 30.0, 57.0],
      [91.8, 43.5, 40.2, 69.8, 29.7, 55.0]
    ] },
    { name: "ISIC", domain: "Medical", rows: [
      [67.1, 48.6, 44.8, 36.9, 0.0, 39.5],
      [93.3, 77.4, 84.8, 84.2, 63.1, 80.6],
      [90.6, 72.9, 79.1, 81.5, 57.3, 76.3],
      [88.3, 44.0, 76.5, 31.0, 28.2, 53.6],
      [89.7, 74.1, 81.8, 84.8, 58.9, 77.9],
      [93.0, 78.2, 84.9, 86.6, 64.2, 81.4]
    ] },
    { name: "ColonDB", domain: "Medical", rows: [
      [61.2, 19.6, 13.3, 23.4, 6.2, 24.7],
      [77.9, 28.9, 21.2, 48.9, 16.9, 38.8],
      [81.6, 34.1, 25.6, 69.1, 20.6, 46.2],
      [80.8, 27.8, 24.3, 44.9, 16.1, 38.8],
      [81.9, 33.8, 24.2, 69.5, 20.4, 46.0],
      [80.5, 35.2, 24.8, 72.4, 21.4, 46.9]
    ] },
    { name: "ClinicDB", domain: "Medical", rows: [
      [74.3, 30.7, 23.5, 34.6, 9.3, 34.5],
      [80.9, 37.0, 32.7, 53.0, 22.7, 45.3],
      [82.5, 39.3, 31.6, 65.8, 24.4, 48.7],
      [77.0, 25.9, 27.3, 26.5, 14.9, 34.3],
      [79.9, 37.1, 27.3, 57.4, 22.8, 44.9],
      [83.1, 40.9, 31.8, 61.5, 25.7, 48.6]
    ] },
    { name: "ENDO", domain: "Medical", rows: [
      [43.7, 25.3, 12.8, 11.2, 0.0, 18.6],
      [81.1, 44.7, 38.9, 47.5, 28.8, 48.2],
      [82.9, 47.6, 42.6, 60.2, 31.2, 52.9],
      [81.6, 38.1, 38.2, 44.2, 23.5, 45.1],
      [84.7, 49.7, 43.2, 63.5, 33.1, 54.9],
      [87.1, 54.4, 50.9, 68.6, 37.4, 59.7]
    ] },
    { name: "Kvasir", domain: "Medical", rows: [
      [69.7, 35.9, 27.8, 24.5, 1.6, 31.9],
      [73.4, 38.8, 32.4, 26.2, 24.1, 39.0],
      [79.0, 45.4, 38.4, 50.5, 29.4, 48.5],
      [76.4, 33.9, 32.5, 40.1, 20.4, 40.7],
      [81.5, 48.3, 40.5, 49.8, 31.8, 50.4],
      [82.6, 50.5, 45.4, 48.8, 33.7, 52.2]
    ] },
    { name: "TN3K", domain: "Medical", rows: [
      [67.2, 30.0, 20.5, 33.0, 0.0, 30.1],
      [74.9, 35.9, 29.0, 39.4, 21.9, 40.2],
      [76.8, 40.5, 38.7, 45.2, 25.4, 45.3],
      [80.6, 29.2, 42.9, 17.0, 17.1, 37.4],
      [78.4, 42.9, 40.2, 48.6, 27.3, 47.5],
      [81.0, 44.5, 42.4, 43.2, 28.6, 47.9]
    ] }
  ],

  // mAD gain in %p from giving the MLLM a reference image in addition to the class name.
  // Source: the bar labels and the two domain means printed in paper Fig. 8; the means are also in the text.
  referenceGain: {
    means: { Industrial: 2.0, Medical: 6.4 },
    rows: [
      { name: "MVTec AD", domain: "Industrial", gain: 3.4 },
      { name: "VisA", domain: "Industrial", gain: 1.8 },
      { name: "MPDD", domain: "Industrial", gain: 2.5 },
      { name: "DTD-Synthetic", domain: "Industrial", gain: 1.1 },
      { name: "BTAD", domain: "Industrial", gain: 1.6 },
      { name: "ISIC", domain: "Medical", gain: 4.6 },
      { name: "ColonDB", domain: "Medical", gain: 4.7 },
      { name: "ClinicDB", domain: "Medical", gain: 6.1 },
      { name: "ENDO", domain: "Medical", gain: 7.0 },
      { name: "Kvasir", domain: "Medical", gain: 7.9 },
      { name: "TN3K", domain: "Medical", gain: 8.1 }
    ]
  },

  // Efficiency with the same backbone and input size (ViT-L-14-336, 518 x 518) on one NVIDIA Tesla V100.
  // latency (ms per image) and vramMB: the efficiency paragraph of the paper; AdaCLIP's latency is 218 + 54 as
  // stated there. mAD: the industrial average of the comparison table, which is the mAD that paragraph uses.
  // vramGB: the bar labels printed in paper Fig. 9(b). null = the paper gives no exact number.
  efficiency: [
    { name: "WinCLIP", latency: null, mAD: 30.5, vramGB: 20.0, vramMB: null },
    { name: "AnoVL", latency: null, mAD: 42.8, vramGB: 8.5, vramMB: null },
    { name: "AnomalyCLIP", latency: 203, mAD: 55.9, vramGB: 2.3, vramMB: 2252 },
    { name: "AdaCLIP", latency: 272, mAD: 47.5, vramGB: 2.7, vramMB: null },
    { name: "Bayes-PFL", latency: 599, mAD: 61.0, vramGB: 2.4, vramMB: 2438 },
    { name: "ZSAS", latency: 218, mAD: 59.2, vramGB: 2.3, vramMB: 2280 }
  ],

  // Ablation on VisA with the weights trained on MVTec AD. Source: paper Table "Ablation study".
  // parts: CSTP, residual adapters, alternating learning.
  ablation: [
    { parts: [false, false, false], values: [68.8, 5.2, 2.5, 47.6, 2.8, 25.4] },
    { parts: [true, false, false], values: [69.8, 8.6, 5.1, 52.1, 4.8, 28.1] },
    { parts: [false, true, false], values: [88.6, 25.2, 19.0, 71.5, 16.2, 44.1] },
    { parts: [true, true, false], values: [92.8, 29.5, 22.5, 76.6, 19.0, 48.1] },
    { parts: [true, true, true], values: [94.6, 32.3, 25.9, 87.6, 20.8, 52.2] }
  ]
};
