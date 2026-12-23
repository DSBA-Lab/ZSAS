/* Charts of the ZSAS project page, drawn in SVG from assets/js/charts-data.js.
   A chart is a <figure class="chart" data-chart="NAME">; this script builds its controls, legend, plot,
   read-out and table view in front of the figure's caption. NAME is one of
   datasets, reference, efficiency, ablation. No dependencies. */
(function () {
  "use strict";
  var D = window.ZSAS_CHARTS;
  if (!D) return;

  var NS = "http://www.w3.org/2000/svg";
  var OURS = D.ours;
  var METRICS = D.metrics;
  var MAD = METRICS.length - 1;
  var OURS_AT = D.methods.indexOf(OURS);
  var uid = 0;

  /* ------------------------------------------------------------------ helpers */
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function s(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function f1(v) { return r1(v).toFixed(1); }
  function signed(v) {
    var r = r1(v);
    return (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r).toFixed(1);
  }
  function named(m) { return m === OURS ? OURS + " (Ours)" : m; }
  function thousands(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  /* The frame of a chart: controls, then a card with legend, plot, read-out and a table view of the same numbers. */
  function frame(fig) {
    var card = h("div", "chart-card");
    var parts = {
      controls: h("div", "chart-controls"),
      legend: h("ul", "chart-legend"),
      plot: h("div", "chart-plot"),
      readout: h("p", "chart-readout"),
      data: h("details", "chart-data")
    };
    parts.data.appendChild(h("summary", null, "Show the numbers"));
    var wrap = h("div", "tablewrap");
    parts.data.appendChild(wrap);
    ["legend", "plot", "readout", "data"].forEach(function (k) { card.appendChild(parts[k]); });
    /* the controls sit in one row above the card, as they do above the tables of the page */
    var caption = fig.querySelector("figcaption");
    fig.insertBefore(parts.controls, caption);
    fig.insertBefore(card, caption);

    /* say(["text", {b: "strong"}, {key: "ours"}, ...]) writes the read-out. */
    parts.say = function (items) {
      clear(parts.readout);
      items.forEach(function (it) {
        if (typeof it === "string") parts.readout.appendChild(document.createTextNode(it));
        else if (it.b != null) parts.readout.appendChild(h("b", null, it.b));
        else if (it.key) parts.readout.appendChild(h("i", "chart-key " + it.key));
        else if (it.nowrap) {
          var sp = h("span");
          it.nowrap.forEach(function (x) {
            if (typeof x === "string") sp.appendChild(document.createTextNode(x));
            else if (x.b != null) sp.appendChild(h("b", null, x.b));
            else if (x.key) sp.appendChild(h("i", "chart-key " + x.key));
          });
          parts.readout.appendChild(sp);
        }
      });
    };
    parts.key = function (items) {
      clear(parts.legend);
      items.forEach(function (it) {
        var li = h("li");
        li.appendChild(it.key === "check" ? h("b", "chart-check", "✓") : h("i", "chart-key " + it.key));
        li.appendChild(document.createTextNode(it.text));
        parts.legend.appendChild(li);
      });
    };
    /* table(caption, ["Dataset", ...], [{cells: [...], ours: bool, best: [column, ...]}, ...], column of ZSAS) */
    parts.table = function (caption, head, rows, oursCol) {
      clear(wrap);
      var t = h("table");
      t.appendChild(h("caption", "visually-hidden", caption));
      var thead = h("thead"), tr = h("tr");
      head.forEach(function (x) { var th = h("th", null, x); th.scope = "col"; tr.appendChild(th); });
      thead.appendChild(tr);
      t.appendChild(thead);
      var tbody = h("tbody");
      rows.forEach(function (r) {
        var row = h("tr", r.ours ? "is-ours" : null);
        r.cells.forEach(function (c, i) {
          var cell = h(i ? "td" : "th", null, c);
          if (!i) cell.scope = "row";
          if (i && i === oursCol) cell.className = "is-ours";
          if (r.best && r.best.indexOf(i) >= 0) cell.classList.add("best");
          row.appendChild(cell);
        });
        tbody.appendChild(row);
      });
      t.appendChild(tbody);
      wrap.appendChild(t);
    };
    return parts;
  }

  function field(label) {
    var box = h("div", "chart-field");
    var lab = h("span", "chart-lab", label);
    lab.id = "chart-lab-" + (++uid);
    box.setAttribute("role", "group");
    box.setAttribute("aria-labelledby", lab.id);
    box.appendChild(lab);
    return box;
  }
  function segControl(label, options, value, onChange) {
    var box = field(label), seg = h("div", "seg"), name = "chart-seg-" + (++uid);
    options.forEach(function (o) {
      var l = h("label"), input = h("input");
      input.type = "radio";
      input.name = name;
      input.value = o.value;
      input.checked = o.value === value;
      input.addEventListener("change", function () { if (input.checked) onChange(o.value); });
      l.appendChild(input);
      l.appendChild(document.createTextNode(o.label));
      seg.appendChild(l);
    });
    box.appendChild(seg);
    return box;
  }
  function selectControl(label, options, value, onChange) {
    var box = h("label", "chart-field");
    box.appendChild(h("span", "chart-lab", label));
    var sel = h("select");
    options.forEach(function (o) {
      var opt = h("option", null, o);
      opt.value = o;
      opt.selected = o === value;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", function () { onChange(sel.value); });
    box.appendChild(sel);
    return box;
  }
  function metricControl(value, onChange) {
    var opts = METRICS.map(function (m, i) { return { value: String(i), label: m.name }; });
    opts.unshift(opts.pop());
    return segControl("Metric", opts, String(value), function (v) { onChange(Number(v)); });
  }

  function watchWidth(host, redraw) {
    var last = Math.floor(host.clientWidth);
    function check() {
      var w = Math.floor(host.clientWidth);
      if (w > 0 && w !== last) { last = w; redraw(); }
    }
    if ("ResizeObserver" in window) new ResizeObserver(check).observe(host);
    else window.addEventListener("resize", check);
  }

  /* Bar from the baseline with a 4 px rounded data end and a square end at the baseline. */
  function barPath(x0, x1, cy, t) {
    var w = Math.max(0, x1 - x0), r = Math.min(4, w, t / 2), y0 = cy - t / 2, y1 = cy + t / 2;
    return "M" + x0 + "," + y0 + "H" + (x1 - r) + "Q" + x1 + "," + y0 + " " + x1 + "," + (y0 + r) +
      "V" + (y1 - r) + "Q" + x1 + "," + y1 + " " + (x1 - r) + "," + y1 + "H" + x0 + "Z";
  }

  /* A chart of horizontal rows on one x axis. Rows are focusable, with one tab stop and the arrow keys between them.
     cfg: label, rows [{key, label, group, ours, describe}], x {min, max, ticks, title, short, zero, fmt}, head(narrow),
          left(narrow), right(narrow), group(svg, g, X), render(g, row, cy, X, W, narrow), onActive(row|null) */
  function rowChart(host, cfg) {
    var nodes = [], focusAt = 0, active = null;

    function setActive(i) {
      if (i === active) return;
      active = i;
      nodes.forEach(function (n, k) { n.classList.toggle("is-active", k === i); });
      cfg.onActive(i == null ? null : cfg.rows[i]);
    }

    function draw() {
      var hadFocus = host.contains(document.activeElement) && document.activeElement !== host;
      var W = Math.max(260, Math.floor(host.clientWidth)), narrow = W < 460;
      var left = cfg.left ? cfg.left(narrow) : (narrow ? 102 : 120);
      var right = cfg.right ? cfg.right(narrow) : 14;
      var x0 = left, x1 = W - right, rowH = cfg.rowH || 30;
      var X = function (v) { return x0 + (v - cfg.x.min) / (cfg.x.max - cfg.x.min) * (x1 - x0); };
      var top = cfg.head ? 24 : 6, y = top, tops = [], groups = [], g = null;
      cfg.rows.forEach(function (r) {
        if (r.group && (!g || g.name !== r.group)) { g = { name: r.group, y: y, y0: y + 24 }; groups.push(g); y += 24; }
        tops.push(y);
        y += rowH;
        if (g) g.y1 = y;
      });
      var bottom = y, H = bottom + 42;

      clear(host);
      var svg = s("svg", { "class": "chart-svg", width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "group", "aria-label": cfg.label });
      cfg.x.ticks.forEach(function (t) {
        svg.appendChild(s("line", { "class": "grid" + (t === cfg.x.zero ? " zero" : ""), x1: X(t), x2: X(t), y1: top, y2: bottom }));
        svg.appendChild(s("text", { "class": "tick", x: X(t), y: bottom + 16, "text-anchor": "middle" }, cfg.x.fmt ? cfg.x.fmt(t) : String(t)));
      });
      svg.appendChild(s("text", { "class": "axis", x: narrow ? x1 : (x0 + x1) / 2, y: bottom + 35, "text-anchor": narrow ? "end" : "middle" }, narrow && cfg.x.short ? cfg.x.short : cfg.x.title));
      if (cfg.head) svg.appendChild(s("text", { "class": "axis", x: W - 2, y: 14, "text-anchor": "end" }, cfg.head(narrow)));
      groups.forEach(function (gr) {
        svg.appendChild(s("text", { "class": "group", x: 2, y: gr.y + 17 }, gr.name));
        if (cfg.group) cfg.group(svg, gr, X);
      });

      nodes = [];
      active = null;
      if (focusAt >= cfg.rows.length) focusAt = 0;
      cfg.rows.forEach(function (r, i) {
        var cy = tops[i] + rowH / 2;
        var node = s("g", { "class": "row" + (r.ours ? " is-ours" : ""), tabindex: i === focusAt ? 0 : -1, role: "img", "aria-label": r.describe, "data-key": r.key });
        node.appendChild(s("rect", { "class": "band", x: 0.5, y: tops[i] + 1, width: W - 1, height: rowH - 2, rx: 5 }));
        node.appendChild(s("text", { "class": "label", x: 8, y: cy + 4.5 }, r.label));
        cfg.render(node, r, cy, X, W, narrow);
        node.addEventListener("pointerenter", function () { setActive(i); });
        node.addEventListener("pointerdown", function () { setActive(i); });
        node.addEventListener("focus", function () {
          nodes[focusAt].setAttribute("tabindex", -1);
          focusAt = i;
          node.setAttribute("tabindex", 0);
          setActive(i);
        });
        node.addEventListener("blur", function () { setActive(null); });
        node.addEventListener("keydown", function (e) {
          var step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
          var to = e.key === "Home" ? 0 : e.key === "End" ? nodes.length - 1 : step ? i + step : null;
          if (to == null || to < 0 || to >= nodes.length) return;
          e.preventDefault();
          nodes[to].focus();
        });
        nodes.push(node);
        svg.appendChild(node);
      });
      svg.addEventListener("pointerleave", function (e) {
        if (e.pointerType === "touch") return;
        var at = nodes.indexOf(document.activeElement);
        setActive(at >= 0 ? at : null);
      });
      host.appendChild(svg);
      if (hadFocus && nodes[focusAt]) nodes[focusAt].focus();
    }

    draw();
    watchWidth(host, draw);
    return {
      redraw: draw,
      /* mark(key) shows a row as active without reporting it, for a second panel of the same figure */
      mark: function (key) { nodes.forEach(function (n) { n.classList.toggle("is-active", key != null && n.getAttribute("data-key") === key); }); }
    };
  }

  /* ------------------------------------------------------------------ 1. six methods on each dataset */
  function datasets(fig) {
    var BEST = "The best other method";
    var ui = frame(fig), metric = MAD, base = BEST, chart;
    var choices = [BEST].concat(D.methods.filter(function (m) { return m !== OURS; }).reverse());

    function rows() {
      return D.datasets.map(function (d) {
        var vals = d.rows.map(function (r) { return r[metric]; });
        var ranked = D.methods.map(function (m, i) { return { name: m, v: vals[i] }; }).sort(function (a, b) { return b.v - a.v; });
        /* the method ZSAS is compared with on this dataset: the chosen one, or the highest of the other five */
        var refName = base === BEST ? ranked.filter(function (x) { return x.name !== OURS; })[0].name : base;
        return {
          key: d.name, label: d.name, group: d.domain, vals: vals, ours: vals[OURS_AT], refName: refName, ref: vals[D.methods.indexOf(refName)], ranked: ranked,
          top: vals[OURS_AT] === ranked[0].v,
          describe: d.name + ", " + METRICS[metric].name + ". " + ranked.map(function (x) { return named(x.name) + " " + f1(x.v); }).join(", ") + "."
        };
      });
    }
    function summary(list) {
      var up = 0, down = 0;
      list.forEach(function (r) { var d = Math.round((r.ours - r.ref) * 10); if (d > 0) up++; else if (d < 0) down++; });
      var same = list.length - up - down, m = METRICS[metric].name;
      var lead = base === BEST ? OURS + " is the highest of the six methods on " + up + " of the " + list.length + " datasets" :
        OURS + " is higher than " + base + " on " + up + " of the " + list.length + " datasets";
      var rest = " in " + m + (same ? ", equal on " + same : "") + (base === BEST ? " and below another method on " + down : " and lower on " + down) + ".";
      ui.say([{ b: lead }, rest + " Point at or tap a row, or use the arrow keys, to read all six methods."]);
    }
    function update() {
      var list = rows();
      ui.key([{ key: "ours", text: named(OURS) }, { key: "ref", text: base === BEST ? "The best of the other five on that dataset" : base }, { key: "", text: "The other four methods" },
        { key: "check", text: OURS + " is the highest of the six" }]);
      ui.table(METRICS[metric].name + " of six methods on each dataset, in percent", ["Dataset"].concat(D.methods.map(named)),
        D.datasets.map(function (d) {
          var vals = d.rows.map(function (r) { return r[metric]; }), top = Math.max.apply(null, vals);
          return { cells: [d.name].concat(vals.map(f1)), best: vals.map(function (v, i) { return v === top ? i + 1 : 0; }).filter(Boolean) };
        }), OURS_AT + 1);
      cfg.rows = list;
      cfg.x.title = METRICS[metric].name + " (%), ↑ higher is better";
      cfg.label = METRICS[metric].name + " of six zero-shot anomaly segmentation methods on eleven datasets. " + OURS + " is compared with " +
        (base === BEST ? "the best of the other five on each dataset." : base + ".");
      summary(list);
      if (chart) chart.redraw(); else chart = rowChart(ui.plot, cfg);
    }
    var cfg = {
      x: { min: 0, max: 100, ticks: [0, 25, 50, 75, 100] },
      head: function (narrow) { return narrow ? "Difference" : "Difference, " + OURS + " − " + (base === BEST ? "best other" : base); },
      right: function (narrow) { return narrow ? 62 : 70; },
      render: function (g, r, cy, X, W) {
        r.vals.forEach(function (v, i) {
          if (i !== OURS_AT && D.methods[i] !== r.refName) g.appendChild(s("circle", { "class": "dot", cx: X(v), cy: cy, r: 3.5 }));
        });
        g.appendChild(s("line", { "class": "link", x1: X(r.ref), x2: X(r.ours), y1: cy, y2: cy }));
        g.appendChild(s("circle", { "class": "dot ref ring", cx: X(r.ref), cy: cy, r: 5.5 }));
        g.appendChild(s("circle", { "class": "dot ours ring", cx: X(r.ours), cy: cy, r: 5.5 }));
        g.appendChild(s("text", { "class": "val", x: W - 6, y: cy + 4.5, "text-anchor": "end" }, (r.top ? "✓ " : "") + signed(r.ours - r.ref)));
      },
      onActive: function (r) {
        if (!r) return summary(cfg.rows);
        var items = [{ b: r.label }, ", " + METRICS[metric].name + ": "];
        r.ranked.forEach(function (x, i) {
          var cell = [];
          if (x.name === OURS) cell.push({ key: "ours" });
          else if (x.name === r.refName) cell.push({ key: "ref" });
          cell.push(named(x.name) + " ", { b: (x.v === r.ranked[0].v ? "✓ " : "") + f1(x.v) });
          items.push({ nowrap: cell });
          if (i < r.ranked.length - 1) items.push(" · ");
        });
        ui.say(items);
      }
    };
    ui.controls.appendChild(metricControl(metric, function (m) { metric = m; update(); }));
    ui.controls.appendChild(selectControl("Compare " + OURS + " with", choices, base, function (b) { base = b; update(); }));
    update();
  }

  /* ------------------------------------------------------------------ 2. gain from the reference image */
  function reference(fig) {
    var ui = frame(fig), order = "paper", chart, G = D.referenceGain;

    function rows() {
      var list = G.rows.map(function (r, i) {
        return {
          key: r.name, label: r.name, group: r.domain, gain: r.gain, at: i, ours: true,
          describe: r.name + ". mAD is " + f1(r.gain) + " points higher with the reference image. " + r.domain + " mean " + f1(G.means[r.domain]) + "."
        };
      });
      if (order === "gain") list.sort(function (a, b) { return a.group === b.group ? b.gain - a.gain || a.at - b.at : a.at - b.at; });
      return list;
    }
    function summary() {
      ui.say([{ b: "Without the reference image mAD is lower on all " + G.rows.length + " datasets" }, ", by " + f1(G.means.Industrial) +
        " points on the industrial average and " + f1(G.means.Medical) + " points on the medical average. The line in each group marks its mean."]);
    }
    var cfg = {
      label: "Gain in mAD from giving the MLLM a reference image in addition to the class name, on eleven datasets.",
      x: { min: 0, max: 9, ticks: [0, 2, 4, 6, 8], zero: 0, title: "Gain in mAD with the reference image (points)" },
      group: function (svg, gr, X) {
        var x = X(G.means[gr.name]);
        svg.appendChild(s("line", { "class": "mean", x1: x, x2: x, y1: gr.y0 - 2, y2: gr.y1 - 1 }));
        svg.appendChild(s("text", { "class": "axis", x: x, y: gr.y + 17, "text-anchor": "middle" }, "mean " + signed(G.means[gr.name])));
      },
      render: function (g, r, cy, X) {
        g.appendChild(s("path", { "class": "bar ours", d: barPath(X(0), X(r.gain), cy, 14) }));
        /* the plate keeps the mean line of the group from running through the value */
        g.appendChild(s("rect", { "class": "mask", x: X(r.gain) + 3, y: cy - 9, width: 38, height: 18 }));
        g.appendChild(s("text", { "class": "val", x: X(r.gain) + 7, y: cy + 4.5 }, signed(r.gain)));
      },
      onActive: function (r) {
        if (!r) return summary();
        ui.say([{ b: r.label }, ": ", { nowrap: [{ key: "ours" }, "mAD ", { b: signed(r.gain) }, " points with the reference image"] }, " · ",
          { nowrap: [{ key: "rule" }, r.group.toLowerCase() + " mean ", { b: signed(G.means[r.group]) }] }]);
      }
    };
    function update() {
      cfg.rows = rows();
      summary();
      if (chart) chart.redraw(); else chart = rowChart(ui.plot, cfg);
    }
    ui.key([{ key: "ours", text: "Gain of " + OURS + " from the reference image" }, { key: "rule", text: "Mean of the domain" }]);
    ui.table("Gain in mAD from the reference image, in points", ["Dataset", "Domain", "Gain"],
      G.rows.map(function (r) { return { cells: [r.name, r.domain, signed(r.gain)] }; })
        .concat([{ cells: ["Industrial mean", "Industrial", signed(G.means.Industrial)] }, { cells: ["Medical mean", "Medical", signed(G.means.Medical)] }]));
    ui.controls.appendChild(segControl("Order", [{ value: "paper", label: "As in the paper" }, { value: "gain", label: "Largest gain first" }], order,
      function (v) { order = v; update(); }));
    update();
  }

  /* ------------------------------------------------------------------ 3. latency, accuracy and memory */
  function efficiency(fig) {
    var ui = frame(fig), E = D.efficiency, timed = E.filter(function (m) { return m.latency != null; }), vram;
    var untimed = E.filter(function (m) { return m.latency == null; }).map(function (m) { return m.name; });
    var pair = h("div", "chart-pair"), a = h("div", "chart-panel"), b = h("div", "chart-panel");
    var plotA = h("div"), plotB = h("div"), points = [], focusAt = 0;
    a.appendChild(h("p", "chart-sub", "Latency and accuracy"));
    a.appendChild(plotA);
    b.appendChild(h("p", "chart-sub", "Maximum GPU memory"));
    b.appendChild(plotB);
    pair.appendChild(a);
    pair.appendChild(b);
    ui.plot.appendChild(pair);

    function facts(m) {
      var out = named(m.name) + ". ";
      out += m.latency != null ? m.latency + " milliseconds per image. " : "No exact latency in the paper. ";
      out += "Industrial mAD " + f1(m.mAD) + ". " + f1(m.vramGB) + " gigabytes of GPU memory" + (m.vramMB ? ", " + thousands(m.vramMB) + " megabytes" : "") + ".";
      return out;
    }
    function summary() {
      var z = E.filter(function (m) { return m.name === OURS; })[0];
      ui.say([{ b: OURS + " takes " + z.latency + " ms per image and " + thousands(z.vramMB) + " MB of GPU memory" },
        ", at an industrial mAD of " + f1(z.mAD) + ". The left plot shows the " + timed.length + " methods whose latency the paper states; " +
        untimed.join(" and ") + " appear in the memory plot only."]);
    }
    function show(name) {
      points.forEach(function (p) { p.classList.toggle("is-active", p.getAttribute("data-key") === name); });
      if (vram) vram.mark(name);
      if (!name) return summary();
      var m = E.filter(function (x) { return x.name === name; })[0];
      var items = [{ b: named(m.name) }, ": ", m.latency != null ? { nowrap: [{ b: m.latency + " ms" }, " per image"] } : "no exact latency in the paper", " · ",
        { nowrap: ["industrial mAD ", { b: f1(m.mAD) }] }, " · ", { nowrap: [{ b: f1(m.vramGB) + " GB" }, " of GPU memory" + (m.vramMB ? " (" + thousands(m.vramMB) + " MB)" : "")] }];
      ui.say(items);
    }

    function scatter() {
      var hadFocus = plotA.contains(document.activeElement);
      var W = Math.max(260, Math.floor(plotA.clientWidth)), H = W < 420 ? 270 : 310;
      var x0 = 34, x1 = W - 14, y0 = 26, y1 = H - 44;
      var X = function (v) { return x0 + v / 700 * (x1 - x0); };
      var Y = function (v) { return y1 - (v - 40) / 25 * (y1 - y0); };
      clear(plotA);
      var svg = s("svg", { "class": "chart-svg", width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "group",
        "aria-label": "Latency in milliseconds per image against industrial mAD for " + timed.length + " methods." });
      [40, 45, 50, 55, 60, 65].forEach(function (t) {
        svg.appendChild(s("line", { "class": "grid", x1: x0, x2: x1, y1: Y(t), y2: Y(t) }));
        svg.appendChild(s("text", { "class": "tick", x: x0 - 8, y: Y(t) + 4, "text-anchor": "end" }, String(t)));
      });
      [0, 200, 400, 600].forEach(function (t) {
        svg.appendChild(s("text", { "class": "tick", x: X(t), y: y1 + 18, "text-anchor": "middle" }, String(t)));
      });
      svg.appendChild(s("text", { "class": "axis", x: 2, y: 12 }, "Industrial mAD (%) ↑, axis from 40"));
      svg.appendChild(s("text", { "class": "axis", x: x1, y: y1 + 37, "text-anchor": "end" }, "Latency (ms per image) ↓"));
      svg.appendChild(s("text", { "class": "hint", x: x0 + 8, y: y0 + 14 }, "↖ faster and more accurate"));

      points = [];
      var order = timed.slice().sort(function (p, q) { return p.latency - q.latency; });
      order.forEach(function (m, i) {
        var cx = X(m.latency), cy = Y(m.mAD), ours = m.name === OURS, leftSide = cx > x0 + 0.62 * (x1 - x0);
        var node = s("g", { "class": "point" + (ours ? " is-ours" : ""), tabindex: i === focusAt ? 0 : -1, role: "img", "aria-label": facts(m), "data-key": m.name });
        node.appendChild(s("circle", { "class": "halo", cx: cx, cy: cy, r: 15 }));
        node.appendChild(s("circle", { "class": "dot ring" + (ours ? " ours" : ""), cx: cx, cy: cy, r: ours ? 7 : 6 }));
        node.appendChild(s("text", { "class": ours ? "val" : "label", x: cx + (leftSide ? -12 : 12), y: cy + 4.5, "text-anchor": leftSide ? "end" : "start" }, named(m.name)));
        node.appendChild(s("circle", { "class": "hit", cx: cx, cy: cy, r: 20 }));
        node.addEventListener("pointerenter", function () { show(m.name); });
        node.addEventListener("pointerdown", function () { show(m.name); });
        node.addEventListener("focus", function () {
          points[focusAt].setAttribute("tabindex", -1);
          focusAt = i;
          node.setAttribute("tabindex", 0);
          show(m.name);
        });
        node.addEventListener("blur", function () { show(null); });
        node.addEventListener("keydown", function (e) {
          var step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
          var to = e.key === "Home" ? 0 : e.key === "End" ? points.length - 1 : step ? i + step : null;
          if (to == null || to < 0 || to >= points.length) return;
          e.preventDefault();
          points[to].focus();
        });
        points.push(node);
        svg.appendChild(node);
      });
      svg.addEventListener("pointerleave", function (e) {
        if (e.pointerType === "touch") return;
        var at = points.indexOf(document.activeElement);
        show(at >= 0 ? points[at].getAttribute("data-key") : null);
      });
      plotA.appendChild(svg);
      if (hadFocus && points[focusAt]) points[focusAt].focus();
    }

    scatter();
    watchWidth(plotA, scatter);
    vram = rowChart(plotB, {
      label: "Maximum GPU memory of six methods in gigabytes.",
      rows: E.slice().sort(function (p, q) { return q.vramGB - p.vramGB || (p.name === OURS ? -1 : 1); }).map(function (m) {
        return { key: m.name, label: named(m.name), ours: m.name === OURS, gb: m.vramGB, describe: facts(m) };
      }),
      x: { min: 0, max: 22, ticks: [0, 5, 10, 15, 20], zero: 0, title: "GPU memory (GB), ↓ lower is better" },
      left: function (narrow) { return narrow ? 98 : 104; },
      right: function () { return 40; },
      render: function (g, r, cy, X) {
        g.appendChild(s("path", { "class": "bar", d: barPath(X(0), X(r.gb), cy, 14) }));
        g.appendChild(s("text", { "class": "val", x: X(r.gb) + 7, y: cy + 4.5 }, f1(r.gb)));
      },
      onActive: function (r) { show(r ? r.key : null); }
    });
    ui.key([{ key: "ours", text: named(OURS) }, { key: "", text: "The other methods" }]);
    /* the smallest memory is read from the MB values, since two methods round to the same GB */
    function least(key) { return Math.min.apply(null, E.filter(function (m) { return m[key] != null; }).map(function (m) { return m[key]; })); }
    var fast = least("latency"), small = least("vramMB"), high = Math.max.apply(null, E.map(function (m) { return m.mAD; }));
    ui.table("Latency, industrial mAD and maximum GPU memory with the same backbone and input size",
      ["Method", "Latency (ms per image) ↓", "Industrial mAD (%) ↑", "GPU memory (GB) ↓", "GPU memory (MB) ↓"],
      E.map(function (m) {
        var best = [m.latency === fast && 1, m.mAD === high && 2, m.vramMB === small && 3, m.vramMB === small && 4].filter(Boolean);
        return { ours: m.name === OURS, best: best, cells: [named(m.name), m.latency != null ? String(m.latency) : "not stated", f1(m.mAD), f1(m.vramGB), m.vramMB ? thousands(m.vramMB) : "not stated"] };
      }));
    summary();
  }

  /* ------------------------------------------------------------------ 4. ablation: switch the components */
  function ablation(fig) {
    var ui = frame(fig), A = D.ablation, parts = [true, true, true], chart;
    var names = ["Class-specific text prompts", "Residual adapters", "Alternating learning"];
    var full = A.filter(function (c) { return c.parts.every(Boolean); })[0];
    var inputs = [];

    function current() {
      return A.filter(function (c) { return c.parts.every(function (p, i) { return p === parts[i]; }); })[0];
    }
    function title(of) {
      var on = names.filter(function (_, i) { return (of || parts)[i]; });
      if (on.length === 3) return "Full method";
      if (!on.length) return "None of the three components";
      return on.length === 1 ? on[0] + " only" : on[0] + " and " + on[1].toLowerCase();
    }
    function summary() {
      var c = current(), d = r1(c.values[MAD] - full.values[MAD]);
      ui.say([{ b: title() + ": mAD " + f1(c.values[MAD]) + " on VisA" }, c === full ? ". Switch a component off to see what it contributes." :
        ", " + f1(-d) + " points below the full method (" + f1(full.values[MAD]) + "). The upright line in each row marks the full method."]);
    }
    function rows() {
      var c = current();
      return METRICS.map(function (m, i) {
        return {
          key: m.key, label: m.name, v: c.values[i], full: full.values[i], isFull: c === full, ours: c === full,
          describe: m.name + ". " + title() + " " + f1(c.values[i]) + ". Full method " + f1(full.values[i]) + "."
        };
      });
    }
    var cfg = {
      label: "Ablation on VisA. Six metrics for the selected combination of components, against the full method.",
      x: { min: 0, max: 100, ticks: [0, 25, 50, 75, 100], zero: 0, title: "Percent, on VisA with the weights trained on MVTec AD, ↑ higher is better", short: "Percent, on VisA, ↑ higher is better" },
      head: function (narrow) { return narrow ? "Value" : "Value, change from full"; },
      right: function (narrow) { return narrow ? 46 : 96; },
      left: function () { return 78; },
      render: function (g, r, cy, X, W, narrow) {
        g.appendChild(s("path", { "class": "bar", d: barPath(X(0), X(r.v), cy, 14) }));
        if (!r.isFull) g.appendChild(s("line", { "class": "full", x1: X(r.full), x2: X(r.full), y1: cy - 10, y2: cy + 10 }));
        var label = s("text", { "class": "val", x: W - 6, y: cy + 4.5, "text-anchor": "end" }, f1(r.v));
        if (!narrow && !r.isFull) label.appendChild(s("tspan", { "class": "sub", dx: 8 }, signed(r.v - r.full)));
        g.appendChild(label);
      },
      onActive: function (r) {
        if (!r) return summary();
        ui.say([{ b: r.label }, ": ", { nowrap: [{ key: r.isFull ? "ours" : "" }, title().toLowerCase() + " ", { b: f1(r.v) }] }].concat(r.isFull ? [] :
          [" · ", { nowrap: [{ key: "tick" }, "full method ", { b: f1(r.full) }] }, " · ", { nowrap: ["change ", { b: signed(r.v - r.full) }] }]));
      }
    };
    function update() {
      /* the paper reports alternating learning only together with the other two components */
      inputs[2].disabled = !(parts[0] && parts[1]);
      hint.hidden = !inputs[2].disabled;
      inputs.forEach(function (inp, i) { inp.checked = parts[i]; });
      cfg.rows = rows();
      ui.key(current() === full ? [{ key: "ours", text: "Full method" }] : [{ key: "", text: title() }, { key: "tick", text: "Full method" }]);
      summary();
      if (chart) chart.redraw(); else chart = rowChart(ui.plot, cfg);
    }
    var box = field("Components");
    var sw = h("div", "chart-switches");
    names.forEach(function (n, i) {
      var l = h("label", "chart-switch"), inp = h("input");
      inp.type = "checkbox";
      inp.addEventListener("change", function () {
        parts[i] = inp.checked;
        if (!(parts[0] && parts[1])) parts[2] = false;
        update();
      });
      l.appendChild(inp);
      l.appendChild(h("i"));
      l.appendChild(document.createTextNode(n));
      inputs.push(inp);
      sw.appendChild(l);
    });
    box.appendChild(sw);
    var hint = h("span", "chart-hint", "The paper reports alternating learning only with the other two switched on.");
    hint.id = "chart-hint-" + (++uid);
    inputs[2].setAttribute("aria-describedby", hint.id);
    box.appendChild(hint);
    ui.controls.appendChild(box);
    ui.table("Ablation on VisA with the weights trained on MVTec AD, in percent", ["Setting"].concat(names, METRICS.map(function (m) { return m.name + " ↑"; })),
      A.map(function (c) {
        var best = c.values.map(function (v, k) { return v === Math.max.apply(null, A.map(function (q) { return q.values[k]; })) ? k + 4 : 0; }).filter(Boolean);
        return { ours: c === full, best: best, cells: [title(c.parts)].concat(c.parts.map(function (p) { return p ? "yes" : "no"; }), c.values.map(f1)) };
      }));
    update();
  }

  /* ------------------------------------------------------------------ start */
  var kinds = { datasets: datasets, reference: reference, efficiency: efficiency, ablation: ablation };
  function start() {
    Array.prototype.forEach.call(document.querySelectorAll("figure[data-chart]"), function (fig) {
      var make = kinds[fig.getAttribute("data-chart")];
      if (make && !fig.querySelector(".chart-card")) make(fig);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
