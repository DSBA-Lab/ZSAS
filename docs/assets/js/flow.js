/* Interactive overview of the method. The diagram is drawn here and played step by step, for training and for
   inference. Coordinates are in the 1120 x 456 view box of the diagram. The images, maps and masks are the ones of
   the overview figure of the paper, and the sentences are released class-specific text prompts of the two classes. */
(function () {
  "use strict";
  var root = document.getElementById("flow");
  if (!root) return;
  root.hidden = false;                                // the figure is hidden until this script runs; lengths need a rendered tree
  var $ = function (id) { return document.getElementById(id); };
  if ($("flow-hint")) $("flow-hint").hidden = false;
  var NS = "http://www.w3.org/2000/svg", IMG = "assets/img/flow/", MAPS = "assets/img/maps/";
  var svg = $("flow-svg"), scroller = $("flow-scroll"), stepsEl = $("flow-steps"), fill = $("flow-fill"),
      rail = fill.parentNode, playBtn = $("flow-play"), detail = $("flow-detail"), epochsEl = $("flow-epochs"),
      phaseSet = $("flow-phase"), exEl = $("flow-ex");
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)"), still = motion.matches;
  var narrow = window.matchMedia("(max-width: 62rem)");   // one column: the detail panel follows its content
  var EPOCHS = 16;

  /* ------------------------------------------------------------ examples */
  var EX = {
    train: {
      cls: "hazelnut", where: "MVTec AD, the auxiliary dataset", set: IMG + "aux-set.webp", setW: 922,
      setAlt: "Images of eight classes of MVTec AD. The first one, a hazelnut, is outlined.",
      ref: IMG + "hazelnut-crack.webp",
      normal: ["The hazelnut appears intact, oval, and evenly colored brown.",
               "The hazelnut has a pointed tip and rounded base.",
               "The hazelnut shows smooth brown shell with subtle vertical ridges."],
      abnormal: ["The hazelnut has a deep longitudinal crack exposing kernel inside.",
                 "The hazelnut shell is chipped with jagged missing piece.",
                 "The hazelnut shows worm hole near the pointed tip."],
      A: { image: IMG + "hazelnut-crack.webp", map: IMG + "hazelnut-crack-map.webp", gt: IMG + "hazelnut-crack-gt.webp" },
      B: { image: MAPS + "hazelnut-image.webp", map: MAPS + "hazelnut-ours.webp", gt: MAPS + "hazelnut-gt.webp" }
    },
    infer: {
      cls: "candle", where: "VisA, a test dataset", set: IMG + "test-set.webp", setW: 923,
      setAlt: "Images of eight classes of VisA. The first one, four candles, is outlined.",
      ref: IMG + "candle.webp", image: IMG + "candle.webp",
      normal: ["The candle sits centered in a round aluminum cup.",
               "The candle shows a straight wick at the center.",
               "The candle displays smooth white wax without surface bubbles."],
      abnormal: ["The candle surface displays deep radial cracks.",
                 "The candle wick is bent and touching rim.",
                 "The candle shows a missing wick at center."],
      mImage: IMG + "candle-image-branch.webp", mText: IMG + "candle-text-branch.webp", m: IMG + "candle-final.webp"
    }
  };
  var mode = "train", epoch = 1;                      // epochs are counted from zero: even = Phase B, odd = Phase A
  var phaseOf = function (e) { return e % 2 === 0 ? "B" : "A"; };
  var lane = function () { return mode === "train" ? (phaseOf(epoch) === "A" ? 1 : 2) : 0; };

  /* ------------------------------------------------------------ steps */
  var C = { cls: "var(--r-cls)", p: "var(--r-p)", enc: "var(--r-enc)", f: "var(--r-f)", m: "var(--r-m)", l: "var(--r-l)", alt: "var(--r-alt)" };
  var V = function (s, sub) { return "<i>" + s + "</i>" + (sub ? "<sub>" + sub + "</sub>" : ""); };
  function stepsFor(m) {
    var train = m === "train";
    var list = [
      { key: "cls", color: C.cls, chip: "Class", title: "A class name and one reference image", focus: 130, dur: 3200,
        gist: "Each class is described once.",
        text: ["For every class, the MLLM receives the class name and one reference image of the class.",
               train ? "Here the class is hazelnut, one of the classes of the auxiliary dataset MVTec AD."
                     : "Here the class is candle from VisA. The classes of the test dataset are never seen in training.",
               "Without the reference image, mAD drops by 2.0 %p on the industrial datasets and by 6.4 %p on the medical datasets."] },
      { key: "prompts", color: C.p, chip: "Prompts", title: "Class-specific text prompts", focus: 130, dur: 4200,
        gist: "20 normal and 20 abnormal sentences.",
        text: ["An MLLM, GPT-5 by default, writes 20 sentences about the normal appearance of the class and 20 about its anomalies. Each is one present-tense sentence of 6 to 12 words that begins with “The” and the class name.",
               "The prompts are written once per class, for about $0.007, and reused for every image of the class."] },
      { key: "enc", color: C.enc, chip: "Encoders", title: "Frozen CLIP with residual adapters", focus: 430, dur: 4200,
        gist: "Only the adapters are trained.",
        text: ["The backbone is CLIP ViT-L/14 at 336 px and stays frozen. Adapters sit in layers 1 to 6 of the image encoder and in layers 1 to 3 of the text encoder. The adapters and the output projections have 11.8M parameters in total.",
               "Each adapter is a bias-free linear layer with LeakyReLU. Its output is added to the output of the CLIP layer with weight λ = 0.1. Each encoder is used twice, once with its adapters and once without."],
        eq: [V("F", "out") + " = " + V("λ") + " " + V("F", "Adapter") + " + (1 − " + V("λ") + ") " + V("F", "CLIP")] },
      { key: "feat", color: C.f, chip: "Features", title: "Text features and patch features", focus: 610, dur: 4000,
        gist: "Two text features per class, one feature per patch.",
        text: ["The 20 sentences of each state are encoded and averaged. This gives one normal and one abnormal text feature for the class. The image encoder gives patch features from layers 6, 12, 18 and 24.",
               "The image branch pairs the adapted patch features with the frozen text features. The text branch pairs the frozen patch features with the adapted text features."] },
      { key: "maps", color: C.m, chip: "Maps", title: "One anomaly map per branch", focus: 780, dur: 4000,
        gist: "Is this patch closer to the abnormal text?",
        text: ["Each patch feature is compared with the two text features by cosine similarity. A softmax over the two similarities gives the probability that the patch is abnormal.",
               "The probabilities are resized to the image size. This gives the map of the image branch and the map of the text branch."],
        eq: [V("M", "Image") + " = " + V("φ") + "(softmax(cos(" + V("V", "Adapter") + ", " + V("T", "CLIP") + ")))",
             V("M", "Text") + " = " + V("φ") + "(softmax(cos(" + V("V", "CLIP") + ", " + V("T", "Adapter") + ")))"] }
    ];
    if (train) {
      list.push(
        { key: "loss", color: C.l, chip: "Loss", title: "Loss against the ground-truth mask", focus: 960, dur: 3800,
          gist: "Focal and Dice.",
          text: ["On the auxiliary dataset the map is compared with the ground-truth mask. The loss is a focal loss plus Dice losses on the abnormal and on the normal region.",
                 "Training runs for 16 epochs with AdamW on 518 × 518 inputs. Only the test split of the auxiliary dataset is used."],
          eq: [V("L") + " = " + V("L", "Focal") + "(" + V("M") + ", " + V("S") + ") + " + V("L", "Dice") + "(" + V("M") + ", " + V("S") +
               ") + " + V("L", "Dice") + "(1 − " + V("M") + ", 1 − " + V("S") + ")"] },
        { key: "alt", color: C.alt, chip: "Alternate", title: "Alternating learning", focus: 700, dur: 4600,
          gist: "One adapter per epoch.",
          text: ["Each epoch updates one adapter. Phase A updates the image adapters while the text encoder is the frozen CLIP. Phase B updates the text adapters while the image encoder is the frozen CLIP.",
                 "With epochs counted from zero, even epochs are Phase B and odd epochs are Phase A. Training starts with the text adapters. The frozen side is a stable anchor, so the two adapters cannot adapt to each other on the same few samples.",
                 "Choose a phase or an epoch above the diagram."] });
    } else {
      list.push(
        { key: "avg", color: C.alt, chip: "Average", title: "The two maps are averaged", focus: 980, dur: 4200,
          gist: "Both adapters are used, and nothing is updated.",
          text: ["At inference both trained adapters are used. The final anomaly map is the average of the maps of the two branches.",
                 "The weights trained on MVTec AD are used for every dataset except MVTec AD, which uses the weights trained on VisA. Inference takes 218 ms and 2,280 MB of GPU memory per image."],
          eq: [V("M") + " = ½ (" + V("M", "Image") + " + " + V("M", "Text") + ")"] });
    }
    return list;
  }
  var STEPS = stepsFor(mode), LAST = STEPS.length - 1;

  /* ------------------------------------------------------------ drawing helpers */
  function S(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function E(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  /* Text with parts. parts: a string, or a list of strings and [string, kind] with kind m (variable), sub (small,
     lowered), sup (small, raised) or b (bold). */
  function T(parent, x, y, parts, cls, anchor) {
    var t = S("text", { x: x, y: y }, parent), shift = 0;
    if (cls) t.setAttribute("class", cls);
    if (anchor) t.setAttribute("text-anchor", anchor);
    if (typeof parts === "string") { t.textContent = parts; return t; }
    parts.forEach(function (p) {
      var kind = typeof p === "string" ? "" : p[1], s = S("tspan", {}, t), want = kind === "sub" ? 3.6 : kind === "sup" ? -5.4 : 0;
      s.textContent = typeof p === "string" ? p : p[0];
      if (want !== shift) { s.setAttribute("dy", want - shift); shift = want; }
      if (kind) s.setAttribute("class", kind === "sup" ? "sub" : kind);
    });
    return t;
  }
  function pic(parent, x, y, size, cls) {
    var g = S("g", { "class": "pic" + (cls ? " " + cls : "") }, parent);
    S("rect", { x: x, y: y, width: size, height: size, "class": "ghost" }, g);
    var img = S("image", { x: x, y: y, width: size, height: size, preserveAspectRatio: "xMidYMid slice" }, g);
    S("rect", { x: x, y: y, width: size, height: size, "class": "frame" }, g);
    return { g: g, set: function (src) { if (img.getAttribute("href") !== src) img.setAttribute("href", src); return this; } };
  }
  function flake(parent, x, y, r, cls) {
    var g = S("g", { "class": "flake" + (cls ? " " + cls : ""), transform: "translate(" + x + " " + y + ")" }, parent);
    for (var k = 0; k < 3; k++) {
      var a = k * Math.PI / 3, c = Math.cos(a) * r, s = Math.sin(a) * r;
      S("path", { d: "M" + (-c) + " " + (-s) + "L" + c + " " + s }, g);
    }
    return g;
  }
  function flame(parent, x, y, k, cls) {
    return S("path", { "class": "flame" + (cls ? " " + cls : ""), transform: "translate(" + x + " " + y + ") scale(" + k + ")",
      d: "M0.4-7.5C1 -4.6 4.8-2.6 4.8 1.9A4.8 4.8 0 0 1-4.8 1.9C-4.8-0.3-3.6-1.6-2.9-3.2C-2.2-1.9-1.5-1.4-0.9-1.4C-1.2-3.8-0.6-5.9 0.4-7.5Z" }, parent);
  }
  function arrow(parent, x0, y0, x1, y1, cls) {
    var g = S("g", { "class": "ar" + (cls ? " " + cls : "") }, parent), a = Math.atan2(y1 - y0, x1 - x0);
    S("path", { d: "M" + x0 + " " + y0 + "L" + (x1 - 6 * Math.cos(a)) + " " + (y1 - 6 * Math.sin(a)), "class": "ln" }, g);
    S("path", { d: "M" + x1 + " " + y1 + "L" + (x1 - 9 * Math.cos(a - 0.42)) + " " + (y1 - 9 * Math.sin(a - 0.42)) +
      "L" + (x1 - 9 * Math.cos(a + 0.42)) + " " + (y1 - 9 * Math.sin(a + 0.42)) + "Z", "class": "hd" }, g);
    return g;
  }
  function wrap(text, max) {                          // at most two lines of about max characters
    var words = text.split(" "), lines = [""];
    words.forEach(function (w) {
      var k = lines.length - 1;
      if (lines[k] && (lines[k] + " " + w).length > max && k === 0) lines.push(w);
      else lines[k] = lines[k] ? lines[k] + " " + w : w;
    });
    return lines;
  }

  /* ------------------------------------------------------------ the diagram */
  var items = [], R = {};                             // R: the parts whose content depends on the example
  var gBands = S("g", { "class": "fb" }, svg), gEdges = S("g", {}, svg), gNodes = S("g", {}, svg), gPackets = S("g", { "class": "fp" }, svg);

  function node(step, t, color, hit, build, opt) {
    opt = opt || {};
    var g = S("g", { "class": "fn is-todo" }, gNodes), o = { el: g, s: step, t: t, mode: opt.mode, lane: opt.lane };
    g.style.setProperty("--c", color);
    build(g, o);
    if (hit) {
      S("rect", { x: hit[0], y: hit[1], width: hit[2], height: hit[3], rx: 8, "class": "hit" }, g);
      g.classList.add("can"); g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
      g.setAttribute("aria-label", opt.label || "");
      var pick = function () {
        stop();
        if (mode === "train" && o.lane && o.lane !== lane()) setPhase(o.lane === 1 ? "A" : "B");
        show(Math.min(step, LAST), true);
      };
      g.addEventListener("click", pick);
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    }
    items.push(o);
    return o;
  }
  function poly(pts, r) {                             // polyline with rounded corners
    var d = "M" + pts[0][0] + " " + pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i], a = pts[i - 1], b = pts[i + 1];
      if (!b) { d += "L" + p[0] + " " + p[1]; break; }
      var l1 = Math.hypot(p[0] - a[0], p[1] - a[1]), l2 = Math.hypot(b[0] - p[0], b[1] - p[1]), rr = Math.min(r, l1 / 2, l2 / 2);
      d += "L" + (p[0] - (p[0] - a[0]) / l1 * rr) + " " + (p[1] - (p[1] - a[1]) / l1 * rr) +
           "Q" + p[0] + " " + p[1] + " " + (p[0] + (b[0] - p[0]) / l2 * rr) + " " + (p[1] + (b[1] - p[1]) / l2 * rr);
    }
    return d;
  }
  function edge(step, t, color, pts, opt) {
    opt = opt || {};
    var g = S("g", { "class": "fe is-todo" + (opt.kind ? " k-" + opt.kind : "") }, gEdges);
    g.style.setProperty("--c", color);
    var n = pts.length, tip = pts[n - 1], prev = pts[n - 2], a = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
    var line = pts.slice();
    line[n - 1] = [tip[0] - 5 * Math.cos(a), tip[1] - 5 * Math.sin(a)];
    var path = S("path", { d: poly(line, 7), "class": "ln" }, g);
    S("path", { "class": "hd", d: "M" + tip[0] + " " + tip[1] + "L" + (tip[0] - 9 * Math.cos(a - 0.4)) + " " + (tip[1] - 9 * Math.sin(a - 0.4)) +
      "L" + (tip[0] - 9 * Math.cos(a + 0.4)) + " " + (tip[1] - 9 * Math.sin(a + 0.4)) + "Z" }, g);
    var o = { el: g, s: step, t: t, path: path, len: path.getTotalLength(), dashed: !!opt.kind, mode: opt.mode, lane: opt.lane };
    items.push(o);
    return o;
  }
  function box(g, x, y, w, h, cls) { return S("rect", { x: x, y: y, width: w, height: h, rx: 8, "class": "box" + (cls ? " " + cls : "") }, g); }
  function ring(g, x, y, letter) { S("circle", { cx: x, cy: y, r: 11, "class": "box" }, g); T(g, x, y + 4.6, letter, "say b", "middle"); }

  // the two branches
  var lanes = [1, 2].map(function (k) {
    var y = k === 1 ? 20 : 240, g = S("g", { "class": "lane" }, gBands);
    return { g: g, r: S("rect", { x: 404, y: y, width: 704, height: 202, rx: 12 }, g), t: T(g, 416, y + 16, "", "lanet") };
  });

  // 0  class name and reference image
  node(0, 0, C.cls, [8, 22, 246, 104], function (g) {
    R.ref = pic(g, 14, 30, 84, "box");
    T(g, 112, 48, "class name", "tiny");
    R.cls = T(g, 112, 71, "", "name");
    T(g, 112, 95, "and one reference", "tiny"); T(g, 112, 109, "image of the class", "tiny");
  }, { label: "Class name and reference image" });

  // 1  the MLLM writes the prompts
  edge(1, 0, C.p, [[132, 126], [132, 158]]);
  node(1, 350, C.p, [72, 158, 120, 40], function (g) {
    box(g, 72, 158, 120, 40, "tint");
    T(g, 132, 176, "MLLM", "say b", "middle"); T(g, 132, 190, "GPT-5 by default", "tiny", "middle");
  }, { label: "MLLM" });
  edge(1, 800, C.p, [[132, 198], [132, 224]]);
  R.lines = [];
  node(1, 1150, C.p, [14, 224, 236, 190], function (g) {
    box(g, 14, 224, 236, 190);
    [["normal", "Normal", 233, 54], ["abnormal", "Abnormal", 324, 68]].forEach(function (row, k) {
      S("rect", { x: 24, y: row[2], width: row[3], height: 17, rx: 8.5, "class": "pill " + row[0] }, g);
      T(g, 24 + row[3] / 2, row[2] + 12.3, row[1], "pillt " + row[0], "middle");
      T(g, 32 + row[3], row[2] + 12.3, "20 sentences", "tiny");
      [0, 1].forEach(function (n) {
        var y = row[2] + 31 + n * 32;
        S("rect", { x: 24, y: y - 10.5, width: 2.5, height: 27, rx: 1, "class": "mark " + row[0] }, g);
        R.lines.push([T(g, 32, y, "", "quote"), T(g, 32, y + 14, "", "quote")]);
      });
    });
  }, { label: "Class-specific text prompts" });

  // 2  the image and the four encoders
  edge(2, 0, C.enc, [[250, 319], [272, 319], [272, 70], [416, 70]], { lane: 1 });
  edge(2, 0, C.enc, [[250, 319], [272, 319], [272, 380], [416, 380]], { lane: 2 });
  node(2, 0, C.enc, [288, 164, 94, 108], function (g) {
    R.imgLabel = T(g, 335, 176, "", "tiny", "middle");
    R.img = pic(g, 292, 182, 86, "box");
  }, { label: "Input image" });
  edge(2, 300, C.enc, [[378, 206], [396, 206], [396, 160], [416, 160]], { lane: 1 });
  edge(2, 300, C.enc, [[378, 244], [396, 244], [396, 290], [416, 290]], { lane: 2 });
  function encoder(y, k, kind, adapted) {
    var name = (kind === "image" ? "Image" : "Text") + " encoder";
    node(2, 800, C.enc, [416, y - 24, 150, 48], function (g) {
      box(g, 416, y - 24, 150, 48, adapted ? "adapt" : "tint");
      T(g, 428, y - 3, name, "say b");
      T(g, 428, y + 13, adapted ? "+ adapters, layers " + (kind === "image" ? "1–6" : "1–3") : "frozen CLIP", "tiny");
      flake(g, 550, y - 9, 6, adapted ? "at-infer" : "");
      if (adapted) flame(g, 550, y - 8, 1.15, "at-train");
    }, { lane: k, label: name + (adapted ? " with adapters" : ", frozen CLIP") });
  }
  encoder(70, 1, "text", false); encoder(160, 1, "image", true);
  encoder(290, 2, "image", false); encoder(380, 2, "text", true);

  // 3  text features and patch features
  function feature(y, k, kind, adapted) {
    edge(3, 0, C.f, [[566, y], [594, y]], { lane: k });
    node(3, 350, C.f, [590, y - 20, 52, 56], function (g) {
      if (kind === "image") {
        for (var i = 0; i < 9; i++) S("rect", { x: 600 + (i % 3) * 10, y: y - 15 + Math.floor(i / 3) * 10, width: 10, height: 10, "class": "cell" + (adapted ? " hot" : "") }, g);
      } else {
        S("rect", { x: 597, y: y - 8, width: 16, height: 16, rx: 3, "class": "sq normal" + (adapted ? " hot" : "") }, g);
        S("rect", { x: 617, y: y - 8, width: 16, height: 16, rx: 3, "class": "sq abnormal" + (adapted ? " hot" : "") }, g);
      }
      T(g, 615, y + 30, [[kind === "image" ? "V" : "T", "m"], [adapted ? "Adapter" : "CLIP", "sub"]], "sym", "middle");
    }, { lane: k, label: (kind === "image" ? "Patch features" : "Normal and abnormal text features") + (adapted ? " with adapters" : " of the frozen CLIP") });
  }
  feature(70, 1, "text", false); feature(160, 1, "image", true);
  feature(290, 2, "image", false); feature(380, 2, "text", true);

  // 4  cosine similarity and the map of each branch
  function branchMap(k, y0, y1, name) {
    var yc = (y0 + y1) / 2;
    edge(4, 0, C.m, [[640, y0], [716, y0], [716, yc - 11]], { lane: k });
    edge(4, 0, C.m, [[640, y1], [716, y1], [716, yc + 11]], { lane: k });
    node(4, 550, C.m, [702, yc - 14, 28, 28], function (g) { ring(g, 716, yc, "C"); }, { lane: k, label: "Cosine similarity" });
    edge(4, 550, C.m, [[727, yc], [762, yc]], { lane: k });
    node(4, 950, C.m, [758, yc - 64, 100, 114], function (g) {
      T(g, 808, yc - 53, [["M", "m"], [name, "sub"]], "sym", "middle");
      R["map" + k] = pic(g, 762, yc - 46, 92, "box");
    }, { lane: k, label: "Anomaly map of the " + name.toLowerCase() + " branch" });
  }
  branchMap(1, 70, 160, "Image"); branchMap(2, 290, 380, "Text");

  // 5 and 6, training: the loss against the mask, and the update of one adapter
  function training(k, yc, name, yEnc, yBack) {
    edge(5, 0, C.l, [[854, yc], [886, yc]], { lane: k, mode: "train" });
    node(5, 0, C.l, [992, yc - 64, 100, 114], function (g) {
      T(g, 1042, yc - 53, ["ground truth ", ["S", "m"]], "say", "middle");
      R["gt" + k] = pic(g, 996, yc - 46, 92, "box");
    }, { lane: k, mode: "train", label: "Ground-truth mask" });
    edge(5, 350, C.l, [[996, yc], [962, yc]], { lane: k, mode: "train" });
    node(5, 750, C.l, [886, yc - 34, 76, 51], function (g) {
      T(g, 924, yc - 23, "focal + Dice", "tiny", "middle");
      box(g, 886, yc - 17, 76, 34);
      T(g, 924, yc + 5, [["L", "m"], [name, "sub"]], "sym", "middle");
    }, { lane: k, mode: "train", label: "Loss of the " + name.toLowerCase() + " branch" });
    edge(6, 0, C.alt, [[924, yc + 17], [924, yBack], [491, yBack], [491, yEnc + 26]], { kind: "grad", lane: k, mode: "train" });
    node(6, 500, C.alt, null, function (g) {
      T(g, 760, yBack - 6, "update the " + name.toLowerCase() + " adapters only", "tiny role", "middle");
    }, { lane: k, mode: "train" });
  }
  training(1, 115, "Image", 160, 206); training(2, 335, "Text", 380, 426);

  // 5, inference: the average of the two maps
  edge(5, 0, C.alt, [[854, 115], [926, 115], [926, 214]], { mode: "infer" });
  edge(5, 0, C.alt, [[854, 335], [926, 335], [926, 236]], { mode: "infer" });
  node(5, 650, C.alt, [912, 211, 28, 28], function (g) { ring(g, 926, 225, "A"); }, { mode: "infer", label: "Average" });
  edge(5, 650, C.alt, [[937, 225], [972, 225]], { mode: "infer" });
  node(5, 1050, C.alt, [968, 144, 128, 146], function (g) {
    T(g, 1032, 157, ["anomaly map ", ["M", "m"]], "say b", "middle");
    R.final = pic(g, 972, 165, 120, "box");
  }, { mode: "infer", label: "Final anomaly map" });

  /* ------------------------------------------------------------ the example in the diagram */
  function apply() {
    var ex = EX[mode], train = mode === "train", on = lane();
    root.classList.toggle("is-train", train); root.classList.toggle("is-infer", !train);
    R.cls.textContent = ex.cls; R.ref.set(ex.ref);
    [ex.normal[0], ex.normal[1], ex.abnormal[0], ex.abnormal[1]].forEach(function (s, k) {
      var two = wrap(s, 37);
      R.lines[k][0].textContent = two[0]; R.lines[k][1].textContent = two[1] || "";
    });
    R.imgLabel.textContent = train ? "auxiliary image" : "test image";
    if (train) {
      R.img.set(ex[phaseOf(epoch)].image);
      R.map1.set(ex.A.map); R.gt1.set(ex.A.gt); R.map2.set(ex.B.map); R.gt2.set(ex.B.gt);
    } else {
      R.img.set(ex.image); R.map1.set(ex.mImage); R.map2.set(ex.mText); R.final.set(ex.m);
    }
    lanes.forEach(function (l, k) {
      l.r.setAttribute("width", train ? 704 : 468);
      l.t.textContent = (k === 0 ? "image branch" : "text branch") + (train ? (k === 0 ? " · Phase A" : " · Phase B") : "");
      l.g.classList.toggle("on", train && on === k + 1);
      l.g.classList.toggle("idle", train && on !== k + 1);
    });
    items.forEach(function (o) {
      o.el.classList.toggle("is-off", !!o.mode && o.mode !== mode);
      o.el.classList.toggle("idle", train && !!o.lane && o.lane !== on);
    });
    svg.setAttribute("aria-label", train
      ? "Training. An MLLM writes normal and abnormal sentences for a class from its name and one reference image. Each branch compares patch features with text features and gives an anomaly map, which is compared with the ground-truth mask. Phase A updates the image adapters and Phase B updates the text adapters."
      : "Inference. An MLLM writes normal and abnormal sentences for the test class from its name and one reference image. The image branch and the text branch each give an anomaly map, and the two maps are averaged.");
    phaseSet.hidden = !train; epochsEl.hidden = !train;
    exEl.textContent = train
      ? "Epoch " + epoch + ", counted from zero, updates the " + (on === 1 ? "image" : "text") + " adapters. Example: hazelnut, MVTec AD."
      : "Example: candle, VisA. Nothing is updated.";
    root.querySelectorAll('input[name="flow-phase"]').forEach(function (i) { i.checked = i.value === phaseOf(epoch); });
    epochsEl.querySelectorAll("button").forEach(function (b, k) {
      b.setAttribute("aria-pressed", k === epoch ? "true" : "false");
    });
  }

  /* ------------------------------------------------------------ illustrations of the detail panel */
  function sheet(parent, label) { return S("svg", { "class": "fi", viewBox: "0 0 440 236", role: "img", "aria-label": label }, parent); }
  function tile(v, x, y, size, src, label, cls) {
    var p = pic(v, x, y, size, cls).set(src);
    if (label) T(v, x + size / 2, y + size + 17, label, "cap", "middle");
    return p;
  }
  var ILL = {
    cls: function (c) {
      var ex = EX[mode], frame = E("div", "fx-collage"), img = E("img"), cap = E("p", "fx-cap");
      img.src = ex.set; img.alt = ex.setAlt; img.width = ex.setW; img.height = 457;
      frame.appendChild(img); frame.appendChild(E("span", "fx-pick"));
      cap.appendChild(E("b", "", ex.cls));
      cap.appendChild(document.createTextNode(", " + ex.where + ". The outlined image is the reference image."));
      c.appendChild(frame); c.appendChild(cap);
    },
    prompts: function (c) {
      var ex = EX[mode], said = E("div", "said fx-said");
      [["normal", "Normal", ex.normal], ["abnormal", "Abnormal", ex.abnormal]].forEach(function (row) {
        var col = E("div", row[0]), head = E("p", "fx-tag"), list = E("ul");
        head.appendChild(E("b", "", row[1])); head.appendChild(E("span", "", "3 of 20"));
        row[2].forEach(function (s) { list.appendChild(E("li", "", s)); });
        col.appendChild(head); col.appendChild(list); said.appendChild(col);
      });
      var more = E("p", "fx-cap"), a = E("a", "", "Browse the prompts of every class");
      a.href = "#prompts"; more.appendChild(a);
      c.appendChild(said); c.appendChild(more);
    },
    enc: function (c) {
      var v = sheet(c, "Residual adapter. The output of a CLIP layer passes through an adapter, and the two are added with weights lambda and one minus lambda before the next layer.");
      S("rect", { x: 24, y: 22, width: 170, height: 32, rx: 6, "class": "ibox tint" }, v);
      T(v, 36, 43, ["CLIP layer ", ["i", "m"]], "say"); flake(v, 180, 38, 5.5);
      arrow(v, 109, 54, 109, 118);
      arrow(v, 109, 78, 232, 78, "role");
      S("rect", { x: 232, y: 62, width: 132, height: 32, rx: 6, "class": "ibox role" }, v);
      T(v, 244, 83, ["adapter ", ["i", "m"]], "say b");
      if (mode === "train") flame(v, 350, 79, 1.05); else flake(v, 350, 78, 5.5);
      S("path", { d: "M298 94V128", "class": "wire role" }, v);
      arrow(v, 298, 128, 119, 128, "role");
      S("circle", { cx: 109, cy: 128, r: 10, "class": "ibox" }, v); S("path", { d: "M103 128h12M109 122v12", "class": "plus" }, v);
      T(v, 100, 100, ["1 − ", ["λ", "m"]], "say", "end"); T(v, 214, 121, [["λ", "m"]], "say", "middle");
      arrow(v, 109, 138, 109, 166);
      S("rect", { x: 24, y: 166, width: 170, height: 32, rx: 6, "class": "ibox tint" }, v);
      T(v, 36, 187, ["CLIP layer ", ["i", "m"], " + 1"], "say"); flake(v, 180, 182, 5.5);
      T(v, 232, 150, "image encoder: layers 1 to 6", "cap"); T(v, 232, 168, "text encoder: layers 1 to 3", "cap");
      T(v, 232, 186, "later layers: CLIP only", "cap");
      T(v, 232, 204, [["λ", "m"], " = 0.1"], "cap");
    },
    feat: function (c) {
      var ex = EX[mode], v = sheet(c, "The 20 normal and the 20 abnormal sentences are each encoded and averaged into one text feature. The image is split into patches, and each patch has a feature.");
      var image = mode === "train" ? ex[phaseOf(epoch)].image : ex.image, g = S("g", { "class": "grid" }, v);
      tile(v, 16, 30, 128, image);
      for (var i = 1; i < 8; i++) { S("path", { d: "M" + (16 + i * 16) + " 30v128" }, g); S("path", { d: "M16 " + (30 + i * 16) + "h128" }, g); }
      v.appendChild(g);
      T(v, 80, 177, ["patch features ", ["V", "m"]], "cap", "middle"); T(v, 80, 193, "layers 6, 12, 18, 24", "cap", "middle");
      [["normal", 74, "N"], ["abnormal", 150, "A"]].forEach(function (row) {
        T(v, 178, row[1] - 20, "20 " + row[0] + " sentences", "cap");
        for (var k = 0; k < 3; k++) S("rect", { x: 178 + k * 5, y: row[1] - 12 + k * 7, width: 104, height: 9, rx: 2, "class": "bar " + row[0] }, v);
        arrow(v, 300, row[1], 352, row[1]);
        T(v, 326, row[1] - 7, "average", "cap", "middle");
        S("rect", { x: 358, y: row[1] - 12, width: 24, height: 24, rx: 4, "class": "sq " + row[0] }, v);
        T(v, 390, row[1] + 5, [["T", "m"], [row[2], "sup"]], "sym");
      });
    },
    maps: function (c) {
      var ex = EX[mode], train = mode === "train", on = lane();
      var v = sheet(c, "The patch features of the image are compared with the normal and the abnormal text feature, which gives the anomaly map of each branch.");
      tile(v, 14, 60, 100, train ? ex[phaseOf(epoch)].image : ex.image, train ? "auxiliary image" : "test image");
      arrow(v, 114, 110, 142, 110);
      S("circle", { cx: 153, cy: 110, r: 11, "class": "ibox" }, v); T(v, 153, 114.6, "C", "say b", "middle");
      S("rect", { x: 137, y: 150, width: 14, height: 14, rx: 3, "class": "sq normal" }, v);
      S("rect", { x: 155, y: 150, width: 14, height: 14, rx: 3, "class": "sq abnormal" }, v);
      arrow(v, 153, 148, 153, 122);
      T(v, 153, 181, "text features", "cap", "middle");
      arrow(v, 164, 110, 196, 110);
      tile(v, 200, 60, 100, train ? ex.A.map : ex.mImage, "image branch", train && on !== 1 ? "dim" : "");
      tile(v, 318, 60, 100, train ? ex.B.map : ex.mText, "text branch", train && on !== 2 ? "dim" : "");
    },
    loss: function (c) {
      var ex = EX.train[phaseOf(epoch)], name = phaseOf(epoch) === "A" ? "Image" : "Text";
      var v = sheet(c, "The anomaly map of the branch is compared with the ground-truth mask by a focal loss and Dice losses.");
      tile(v, 16, 58, 104, ex.map, "anomaly map");
      tile(v, 320, 58, 104, ex.gt, "ground-truth mask");
      arrow(v, 120, 110, 170, 110); arrow(v, 320, 110, 270, 110);
      S("rect", { x: 170, y: 90, width: 100, height: 40, rx: 6, "class": "ibox role" }, v);
      T(v, 220, 116, [["L", "m"], [name, "sub"]], "sym", "middle");
      T(v, 220, 152, "focal + Dice", "cap", "middle");
    },
    alt: function (c) {
      var v = sheet(c, "Sixteen epochs counted from zero. Even epochs are Phase B, which updates the text adapters, and odd epochs are Phase A, which updates the image adapters.");
      T(v, 14, 56, "epoch, counted from zero", "cap");
      for (var k = 0; k < EPOCHS; k++) {
        var p = phaseOf(k), g = S("g", { "class": "ep " + p + (k === epoch ? " on" : "") }, v);
        S("rect", { x: 14 + k * 26, y: 68, width: 22, height: 22, rx: 4 }, g);
        T(g, 25 + k * 26, 83.5, p, "ept", "middle");
        T(g, 25 + k * 26, 108, String(k), "cap", "middle");
      }
      [["A", 146, "Phase A: image adapters updated, text encoder frozen"],
       ["B", 180, "Phase B: text adapters updated, image encoder frozen"]].forEach(function (row) {
        var g = S("g", { "class": "ep " + row[0] }, v);
        S("rect", { x: 14, y: row[1] - 15, width: 22, height: 22, rx: 4 }, g);
        T(g, 25, row[1] + 0.5, row[0], "ept", "middle");
        T(v, 46, row[1] + 1, row[2], "cap");
      });
    },
    avg: function (c) {
      var ex = EX.infer, v = sheet(c, "The map of the image branch and the map of the text branch are averaged into the final anomaly map.");
      tile(v, 12, 64, 98, ex.mImage, "image branch");
      tile(v, 134, 64, 98, ex.mText, "text branch");
      T(v, 122, 118, "+", "say b", "middle");
      arrow(v, 232, 113, 256, 113);
      S("circle", { cx: 267, cy: 113, r: 11, "class": "ibox" }, v); T(v, 267, 117.6, "A", "say b", "middle");
      arrow(v, 278, 113, 302, 113);
      tile(v, 306, 52, 122, ex.m, "final map");
    }
  };

  /* ------------------------------------------------------------ playing a step */
  var timers = [], runs = [], current = 0;
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function state(o, st) {
    o.el.classList.remove("is-todo", "is-on", "is-done", "going"); o.el.classList.add("is-" + st);
    if (o.path) o.path.removeAttribute("style");
  }
  function travel(o) {                                // draw the line and send a dot along it
    var dur = Math.max(420, Math.min(1150, o.len * 2.4)), t0 = null, run = { stop: false };
    var pk = S("circle", { r: 4.6, "class": "dot" }, gPackets);
    pk.style.setProperty("--c", o.el.style.getPropertyValue("--c"));
    o.el.classList.add("going");
    if (!o.dashed) { o.path.style.strokeDasharray = o.len + " " + o.len; o.path.style.strokeDashoffset = o.len; }
    runs.push(run);
    var tick = function (now) {
      if (run.stop) { pk.remove(); return; }
      t0 = t0 || now;
      var k = Math.min(1, (now - t0) / dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, pt = o.path.getPointAtLength(o.len * e);
      pk.setAttribute("transform", "translate(" + pt.x + " " + pt.y + ")");
      if (!o.dashed) o.path.style.strokeDashoffset = o.len * (1 - e);
      if (k < 1) requestAnimationFrame(tick);
      else { pk.remove(); o.path.removeAttribute("style"); o.el.classList.remove("going"); }
    };
    requestAnimationFrame(tick);
  }
  function go(i, animate) {
    timers.forEach(clearTimeout); timers = [];
    runs.forEach(function (r) { r.stop = true; }); runs = [];
    current = i;
    var on = lane();
    items.forEach(function (o) {
      if (o.mode && o.mode !== mode) return;
      if (o.s < i) state(o, "done");
      else if (o.s > i) state(o, "todo");
      else if (!animate || still || (on && o.lane && o.lane !== on)) state(o, "on");
      else {
        state(o, "todo");
        later(o.t, function () { state(o, "on"); if (o.path) travel(o); });
      }
    });
  }

  /* ------------------------------------------------------------ steps, detail and autoplay */
  function dotOf(k) { return E("span", "dot", String(k + 1)); }
  function buildSteps() {
    stepsEl.textContent = "";
    stepsEl.style.setProperty("--n", STEPS.length);
    rail.style.left = rail.style.right = (50 / STEPS.length) + "%";
    STEPS.forEach(function (st, i) {
      var li = E("li"), b = E("button");
      b.type = "button"; b.style.setProperty("--c", st.color);
      b.setAttribute("aria-label", "Step " + (i + 1) + ": " + st.title);
      b.appendChild(dotOf(i)); b.appendChild(E("span", "lab", st.chip));
      b.addEventListener("click", function () { stop(); pick(i); });
      li.appendChild(b); stepsEl.appendChild(li);
    });
  }
  function drawDetail(i, quiet) {
    var st = STEPS[i];
    detail.textContent = ""; detail.style.setProperty("--c", st.color);
    var ill = E("div", "flow-ill"), body = E("div", "flow-text"), head = E("div", "flow-head"), titles = E("div");
    ILL[st.key](ill);
    titles.appendChild(E("h3", "", st.title)); titles.appendChild(E("p", "flow-gist", st.gist));
    head.appendChild(dotOf(i)); head.appendChild(titles); body.appendChild(head);
    st.text.forEach(function (t) { body.appendChild(E("p", "", t)); });
    if (st.eq) {
      var eq = E("div", "flow-eq");
      st.eq.forEach(function (t) { var d = E("div"); d.innerHTML = t; eq.appendChild(d); });   // t is markup written above
      body.appendChild(eq);
    }
    detail.appendChild(ill); detail.appendChild(body);
    if (!quiet && !still) { detail.classList.remove("in"); void detail.offsetWidth; detail.classList.add("in"); }
  }
  function fit() {                                    // with two columns, keep the height of the panel fixed while the steps change
    detail.style.minHeight = "";
    var h = 0;
    if (!narrow.matches) STEPS.forEach(function (_, i) { drawDetail(i, true); h = Math.max(h, detail.offsetHeight); });
    drawDetail(current, true);
    if (h) detail.style.minHeight = h + "px";
  }

  var controls = E("div", "flow-controls"), playLabel = E("span", "", "Play");
  playBtn.parentNode.insertBefore(controls, playBtn);
  playBtn.removeAttribute("aria-label"); playBtn.appendChild(playLabel);
  controls.appendChild(playBtn);

  /* Zoom, relative to the width of the page. The diagram starts at the first level, where all of it is visible. */
  var ZOOM = [1, 1.5, 2, 3], level = 0, zoomSet = E("div", "flow-zoom");
  zoomSet.setAttribute("role", "group"); zoomSet.setAttribute("aria-label", "Diagram size");
  function zoomButton(text, label, to) {
    var b = E("button", "flow-btn", text);
    b.type = "button"; b.setAttribute("aria-label", label); b.title = label;
    b.addEventListener("click", function () { zoom(to()); });
    zoomSet.appendChild(b);
    return b;
  }
  var outBtn = zoomButton("\u2212", "Zoom out", function () { return level - 1; }),
      fitBtn = zoomButton("Fit", "Fit to width", function () { return 0; }),
      inBtn = zoomButton("+", "Zoom in", function () { return level + 1; });
  controls.appendChild(zoomSet);
  function zoom(to) {                                 // the point in the middle stays in the middle
    level = Math.max(0, Math.min(ZOOM.length - 1, to));
    var x = (scroller.scrollLeft + scroller.clientWidth / 2) / scroller.scrollWidth,
        y = (scroller.scrollTop + scroller.clientHeight / 2) / scroller.scrollHeight;
    svg.style.setProperty("--zoom", ZOOM[level]);
    scroller.classList.toggle("is-zoomed", level > 0);
    scroller.scrollLeft = x * scroller.scrollWidth - scroller.clientWidth / 2;
    scroller.scrollTop = y * scroller.scrollHeight - scroller.clientHeight / 2;
    if (level) {                                      // the keyboard can scroll the enlarged diagram
      scroller.setAttribute("tabindex", "0"); scroller.setAttribute("role", "region"); scroller.setAttribute("aria-label", "Enlarged diagram");
    } else ["tabindex", "role", "aria-label"].forEach(function (a) { scroller.removeAttribute(a); });
    outBtn.setAttribute("aria-disabled", String(level === 0));
    fitBtn.setAttribute("aria-pressed", String(level === 0));
    inBtn.setAttribute("aria-disabled", String(level === ZOOM.length - 1));
  }

  var auto = false, timer = null;
  function mark() {
    stepsEl.querySelectorAll("button").forEach(function (b, k) {
      b.classList.toggle("done", k < current); b.classList.toggle("on", k === current);
      if (k === current) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    var moving = auto && current < LAST;
    fill.style.transitionDuration = (moving ? STEPS[current].dur : 250) + "ms";
    fill.style.width = (100 * (moving ? current + 1 : current) / LAST) + "%";
    playBtn.classList.toggle("playing", auto);
    playLabel.textContent = auto ? "Pause" : "Play";
    detail.setAttribute("aria-live", auto ? "off" : "polite");   // announce a step only when it was chosen
  }
  function show(i, animate) {
    go(i, animate); drawDetail(i); mark();
  }
  function pick(i) {                                  // a step chosen by the reader; only this moves the enlarged diagram
    show(i, true);
    if (level) scroller.scrollTo({ left: STEPS[i].focus / 1120 * scroller.scrollWidth - scroller.clientWidth / 2, behavior: still ? "auto" : "smooth" });
  }
  function schedule() {
    clearTimeout(timer);
    if (!auto) return;
    if (current >= LAST) { auto = false; mark(); return; }
    timer = setTimeout(function () { show(current + 1, true); schedule(); }, STEPS[current].dur);
  }
  function stop() { auto = false; clearTimeout(timer); mark(); }
  function play() { auto = true; show(current >= LAST ? 0 : current + 1, true); schedule(); }

  /* ------------------------------------------------------------ stage, phase and epoch */
  function setMode(m) {
    if (m === mode) return;
    stop();
    mode = m; STEPS = stepsFor(m); LAST = STEPS.length - 1;
    root.querySelectorAll('input[name="flow-mode"]').forEach(function (i) { i.checked = i.value === m; });
    buildSteps(); apply();
    current = Math.min(current, LAST);
    go(current, false); fit(); mark();
  }
  function setEpoch(e) {
    epoch = e;
    apply(); go(current, false); drawDetail(current, true);
  }
  function setPhase(p) {
    if (phaseOf(epoch) !== p) setEpoch(epoch + 1 < EPOCHS ? epoch + 1 : epoch - 1);
  }
  root.querySelectorAll('input[name="flow-mode"]').forEach(function (i) {
    i.addEventListener("change", function () { if (i.checked) setMode(i.value); });
  });
  root.querySelectorAll('input[name="flow-phase"]').forEach(function (i) {
    i.addEventListener("change", function () { if (i.checked) { stop(); setPhase(i.value); } });
  });
  for (var k = 0; k < EPOCHS; k++) {
    var b = E("button", phaseOf(k), String(k));
    b.type = "button";
    b.setAttribute("aria-label", "Epoch " + k + ", Phase " + phaseOf(k) + ", " + (phaseOf(k) === "A" ? "image" : "text") + " adapters");
    b.addEventListener("click", (function (n) { return function () { stop(); setEpoch(n); }; })(k));
    epochsEl.appendChild(b);
  }

  playBtn.addEventListener("click", function () { if (auto) stop(); else play(); });
  root.addEventListener("keydown", function (e) {
    if (e.target.closest(".flow-ctl") || e.target === scroller) return;   // arrow keys move within the radio groups and scroll the enlarged diagram
    var to = e.key === "ArrowRight" ? current + 1 : e.key === "ArrowLeft" ? current - 1 : -1;
    if (to < 0 || to > LAST) return;
    stop(); pick(to); e.preventDefault();
    if (!e.target.isConnected || stepsEl.contains(e.target)) stepsEl.querySelectorAll("button")[current].focus();
  });

  /* Autoplay: once, after most of the diagram has stayed in view for a moment, unless the reader has already used the
     figure. Playback stops, and does not resume by itself, when the diagram leaves the view, the tab is hidden or the
     figure of the paper opens. */
  var armed = !still, inView = false, dwell = null;
  function disarm() { armed = false; clearTimeout(dwell); }
  function arrive() {
    clearTimeout(dwell);
    if (armed && inView && !document.hidden) dwell = setTimeout(function () { disarm(); play(); }, 600);
  }
  root.addEventListener("click", disarm, true);
  root.addEventListener("focusin", disarm);
  playBtn.addEventListener("pointerdown", disarm);    // a press must not turn into a pause if autoplay starts under it
  root.querySelector("[data-zoom]").addEventListener("click", stop);
  document.addEventListener("visibilitychange", function () { if (document.hidden && auto) stop(); arrive(); });
  motion.addEventListener("change", function () { still = motion.matches; if (still) { disarm(); stop(); } });

  var width = window.innerWidth, pending = null;
  window.addEventListener("resize", function () {
    clearTimeout(pending);
    pending = setTimeout(function () { if (window.innerWidth !== width) { width = window.innerWidth; fit(); } }, 150);
  });

  current = LAST;                                     // the whole diagram is drawn until the first step plays
  buildSteps(); apply(); go(current, false); zoom(0); fit(); mark();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) {
      var e = en[en.length - 1];
      inView = e.intersectionRatio >= 0.6; arrive();
      if (!e.isIntersecting && auto) stop();
    }, { threshold: [0, 0.6] }).observe(scroller);
  }
})();
