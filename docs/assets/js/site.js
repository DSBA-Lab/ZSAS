/* ZSAS project page. Links are set in config.js, numbers and lists come from data.js. */
(function () {
  "use strict";
  var D = window.ZSAS_DATA, LINKS = window.ZSAS_LINKS || {};
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  var clear = function (n) { while (n.firstChild) n.removeChild(n.firstChild); };
  var f1 = function (v) { return v.toFixed(1); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MAPS = "assets/img/maps/";
  var tile = function (sample, method) { return MAPS + sample + "-" + method + ".webp"; };

  /* ---------------------------------------------------------------- links, theme, citation, zoom */
  document.querySelectorAll("[data-link]").forEach(function (a) {
    var url = LINKS[a.dataset.link];
    if (url) {
      a.href = url; a.target = "_blank"; a.rel = "noopener";
    } else {
      a.removeAttribute("href"); a.setAttribute("role", "link"); a.setAttribute("aria-disabled", "true");
      a.querySelector("small").textContent = "available soon";
    }
  });

  $("theme").addEventListener("click", function () {
    var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("zsas-theme", next); } catch (e) {}
  });

  $("copy").addEventListener("click", function () {
    var btn = this, text = $("bibtex").textContent;
    var done = function () { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = "Copy"; }, 1600); };
    var select = function () {                     // fallback: select the entry and copy it the old way
      var r = document.createRange(); r.selectNodeContents($("bibtex"));
      var s = getSelection(); s.removeAllRanges(); s.addRange(r);
      try { if (document.execCommand("copy")) done(); } catch (e) {}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, select);
    else select();
  });

  var zoom = $("zoom"), zoomImg = $("zoom-img");
  document.querySelectorAll("button.plate").forEach(function (b) {
    b.addEventListener("click", function () {
      var img = b.querySelector("img");
      zoomImg.src = img.currentSrc || img.src;
      zoomImg.alt = img.alt;
      zoomImg.width = img.getAttribute("width");
      zoomImg.height = img.getAttribute("height");
      zoom.showModal();
      zoom.scrollTop = 0; zoom.scrollLeft = 0;
    });
  });
  zoom.addEventListener("click", function (e) { if (e.target === zoom) zoom.close(); });

  /* ---------------------------------------------------------------- reveal sliders */
  function reveal(root) {
    var input = root.querySelector('input[type="range"]');
    var set = function () { root.style.setProperty("--pos", input.value + "%"); };
    input.addEventListener("input", set); set();
    return { set: function (v) { input.value = v; set(); } };
  }
  var heroReveal = reveal($("hero-reveal"));
  reveal($("map-reveal"));
  if (!reduced) {                                  // one sweep on load shows that the divider moves
    var t0 = null, from = 100, to = 50;
    heroReveal.set(from);
    var step = function (t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 3);
      heroReveal.set(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    };
    setTimeout(function () { requestAnimationFrame(step); }, 350);
  }
  document.querySelectorAll('input[name="hero-side"]').forEach(function (i) {
    i.addEventListener("change", function () {
      $("hero-over").src = tile("hazelnut", i.value);
      $("hero-over").alt = "The same hazelnut with the " + (i.value === "gt" ? "ground truth mask" : "anomaly map of ZSAS") + " on the right of the divider.";
      $("hero-tag").textContent = i.value === "gt" ? "Ground truth" : "ZSAS";
    });
  });

  /* ---------------------------------------------------------------- tables */
  // A table whose numeric columns sort on a click of their header.
  // cols: [{ label, title, get(row), text(row), cls }]; a column without get is not sortable.
  function sortable(table, cols, opts) {
    var state = { col: opts.sort == null ? -1 : opts.sort, dir: -1 };
    var rows = [];
    var thead = table.createTHead(), tbody = table.createTBody();
    var hr = thead.insertRow();
    var ths = cols.map(function (c, k) {
      var th = el("th", c.cls || "");
      th.scope = "col";
      if (c.get) {
        var b = el("button", "sort", c.label);
        b.type = "button";
        if (c.title) b.title = c.title;
        b.addEventListener("click", function () {
          if (state.col === k) state.dir = -state.dir; else { state.col = k; state.dir = -1; }
          draw();
        });
        th.appendChild(b);
      } else th.textContent = c.label;
      hr.appendChild(th);
      return th;
    });
    function draw() {
      var shown = rows.slice();
      if (state.col >= 0) {
        var get = cols[state.col].get;
        shown.sort(function (a, b) { return state.dir * (get(a) - get(b)); });
      }
      ths.forEach(function (th, k) {
        if (k === state.col) th.setAttribute("aria-sort", state.dir < 0 ? "descending" : "ascending");
        else th.removeAttribute("aria-sort");
      });
      if (opts.head) opts.head(ths, state);
      var best = cols.map(function (c) {
        return opts.best && c.get && rows.length ? Math.max.apply(null, rows.map(c.get)) : null;
      });
      clear(tbody);
      shown.forEach(function (r) {
        var tr = tbody.insertRow();
        if (opts.rowClass) tr.className = opts.rowClass(r) || "";
        cols.forEach(function (c, k) {
          var td = k === 0 ? el("th") : el("td", c.cls || "");
          if (k === 0) td.scope = "row";
          if (c.node) td.appendChild(c.node(r, state));
          else td.textContent = c.text ? c.text(r) : f1(c.get(r));
          if (best[k] != null && c.get(r) === best[k]) td.classList.add("best");
          tr.appendChild(td);
        });
      });
    }
    return { set: function (next) { rows = next; draw(); }, state: state };
  }

  // method comparison: one table, three domains
  (function comparison() {
    var M = D.metrics, domain = "overall";
    var cols = [{ label: "Method", text: function (r) { return r[0]; } }];
    M.forEach(function (m, k) {
      cols.push({ label: m, title: D.metricNames[m], get: function (r) { return r[k + 1]; } });
    });
    var metric = function (state) { return state.col >= 1 && state.col <= M.length ? state.col : M.length; };
    cols.push({
      label: "", cls: "barcell",
      node: function (r, state) {
        var k = metric(state), rows = D.comparison[domain].rows;
        var max = Math.max.apply(null, rows.map(function (q) { return q[k]; }));
        var bar = el("span", "ibar");
        bar.style.width = (100 * r[k] / max).toFixed(1) + "%";
        return bar;
      }
    });
    var table = sortable($("cmp-table"), cols, {
      sort: M.length, best: true,
      rowClass: function (r) { return r[0] === D.ours ? "ours" : ""; },
      head: function (ths, state) { ths[ths.length - 1].textContent = D.metricNames[M[metric(state) - 1]]; }
    });
    var show = function (d) {
      domain = d;
      table.set(D.comparison[d].rows);
      $("cmp-note").textContent = D.comparison[d].note;
    };
    document.querySelectorAll('input[name="domain"]').forEach(function (i) {
      i.addEventListener("change", function () { show(i.value); });
      if (i.checked) domain = i.value;
    });
    show(domain);
  })();

  // ZSAS on each dataset
  (function perDataset() {
    var M = D.metrics;
    var cols = [{ label: "Dataset", text: function (r) { return r[0]; } }];
    M.forEach(function (m, k) {
      cols.push({ label: m, title: D.metricNames[m], get: function (r) { return r[k + 2]; } });
    });
    cols.push({
      label: "mAD, 30 runs", title: "Mean and standard deviation of mAD over 30 independent CSTP sets", cls: "sub",
      get: function (r) { return r[8]; },
      text: function (r) { return f1(r[8]) + " ± " + f1(r[9]); }
    });
    var table = sortable($("ds-table"), cols, {});
    var show = function (d) {
      table.set(D.datasets.filter(function (r) { return d === "all" || r[1] === d; }));
    };
    var start = "all";
    document.querySelectorAll('input[name="dsdomain"]').forEach(function (i) {
      i.addEventListener("change", function () { show(i.value); });
      if (i.checked) start = i.value;
    });
    show(start);
  })();

  // ablation and prompt cost: plain tables
  (function plain() {
    var body = $("abl-table").createTBody();
    D.ablation.forEach(function (r, n) {
      var tr = body.insertRow();
      if (n === D.ablation.length - 1) tr.className = "ours";
      r.forEach(function (v, k) {
        var td;
        if (k < 3) {
          td = el("td", "mid " + (v ? "yes" : "no"));
          td.appendChild(el("span", "", v ? "✓" : "–")).setAttribute("aria-hidden", "true");
          td.appendChild(el("span", "visually-hidden", v ? "yes" : "no"));
        } else td = el("td", "", f1(v));
        tr.appendChild(td);
      });
    });
    var cost = $("cost-table").createTBody();
    D.cost.forEach(function (r) {
      var tr = cost.insertRow();
      var th = el("th", "", r[0]); th.scope = "row";
      tr.appendChild(th);
      tr.appendChild(el("td", "", r[1]));
      tr.appendChild(el("td", "", r[2]));
    });
  })();

  /* ---------------------------------------------------------------- prompt browser */
  var prompts = (function () {
    var data = null, pending = null;
    var selD = $("p-dataset"), selC = $("p-class"), filter = $("p-filter");
    var lists = $("p-lists"), status = $("p-status");
    var names = {};
    D.promptSets.forEach(function (p) { names[p[0]] = p[1]; });

    function load() {
      if (pending) return pending;
      pending = fetch("assets/data/cstp.json")
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (json) {
          data = json;
          clear(selD);
          D.promptSets.forEach(function (p) {
            if (!data[p[0]]) return;
            var o = el("option", "", p[1]); o.value = p[0];
            selD.appendChild(o);
          });
          selD.disabled = selC.disabled = filter.disabled = false;
          status.hidden = true; lists.hidden = false;
          classes();
        })
        .catch(function () {
          [selD, selC].forEach(function (s) { clear(s); s.appendChild(el("option", "", "Unavailable")); });
          status.textContent = "The prompts could not be loaded here. They are part of the code release, under text_descriptions/paper/.";
        });
      return pending;
    }
    function classes(pick) {
      clear(selC);
      Object.keys(data[selD.value]).forEach(function (c) {
        var o = el("option", "", c.replace(/_/g, " ")); o.value = c;
        selC.appendChild(o);
      });
      if (pick) selC.value = pick;
      draw();
    }
    function sentence(text, q) {
      var li = el("li"), low = text.toLowerCase(), at = 0, hit;
      if (!q) { li.textContent = text; return li; }
      while ((hit = low.indexOf(q, at)) >= 0) {
        if (hit > at) li.appendChild(document.createTextNode(text.slice(at, hit)));
        li.appendChild(el("mark", "", text.slice(hit, hit + q.length)));
        at = hit + q.length;
      }
      li.appendChild(document.createTextNode(text.slice(at)));
      return li;
    }
    function draw() {
      var entry = data[selD.value][selC.value], q = filter.value.trim().toLowerCase();
      [["Normal", "p-normal"], ["Abnormal", "p-abnormal"]].forEach(function (pair) {
        var all = entry[pair[0]], list = $(pair[1]), shown = 0;
        clear(list);
        all.forEach(function (text) {
          var match = !q || text.toLowerCase().indexOf(q) >= 0;
          var li = sentence(text, match ? q : "");
          if (!match) li.className = "off"; else shown++;
          list.appendChild(li);
        });
        $(pair[1] + "-n").textContent = q ? shown + " of " + all.length : String(all.length);
        $(pair[1] + "-none").hidden = shown > 0;
      });
    }
    selD.addEventListener("change", function () { classes(); });
    selC.addEventListener("change", draw);
    filter.addEventListener("input", draw);

    var section = $("prompts");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); }
      }, { rootMargin: "600px 0px" });
      io.observe(section);
    } else load();

    return {
      open: function (dataset, cls) {
        load().then(function () {
          if (!data || !data[dataset]) return;
          selD.value = dataset; filter.value = "";
          classes(cls);
        });
        section.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      }
    };
  })();

  /* ---------------------------------------------------------------- map viewer */
  (function viewer() {
    var thumbs = $("map-thumbs"), methods = $("map-methods"), link = $("map-prompts");
    var sample = D.samples[0], method = D.methods[D.methods.length - 1];
    var tiles = [];

    D.samples.forEach(function (s, k) {
      var label = el("label"), input = el("input"), img = el("img");
      input.type = "radio"; input.name = "sample"; input.value = s.key; input.checked = k === 0;
      img.src = tile(s.key, "image"); img.alt = ""; img.width = 480; img.height = 480; img.loading = "lazy";
      label.appendChild(input); label.appendChild(img); label.appendChild(el("span", "", s.label));
      input.addEventListener("change", function () { sample = s; draw(); });
      thumbs.appendChild(label);
    });
    D.methods.forEach(function (m) {
      var label = el("label", m.key === "ours" ? "ours" : ""), input = el("input"), img = el("img");
      input.type = "radio"; input.name = "method"; input.value = m.key; input.checked = m === method;
      img.alt = ""; img.width = 480; img.height = 480; img.loading = "lazy";
      label.appendChild(input); label.appendChild(img); label.appendChild(el("span", "", m.label));
      input.addEventListener("change", function () { method = m; draw(); });
      methods.appendChild(label);
      tiles.push({ m: m, img: img });
    });
    link.addEventListener("click", function () {
      if (sample.prompts) prompts.open(sample.prompts[0], sample.prompts[1]);
    });

    function draw() {
      $("map-base").src = tile(sample.key, "image");
      $("map-base").alt = sample.label + ", input image";
      $("map-over").src = tile(sample.key, method.key);
      $("map-over").alt = sample.label + ", " + (method.key === "gt" ? "ground truth mask" : "anomaly map of " + method.label);
      $("map-tag").textContent = method.label;
      tiles.forEach(function (t) { t.img.src = tile(sample.key, t.m.key); });
      var meta = $("map-meta");
      clear(meta);
      meta.appendChild(el("b", "", sample.label));
      meta.appendChild(document.createTextNode(sample.key === "colon" ? ", colonoscopy image. " : ", " + sample.dataset + ". "));
      meta.appendChild(document.createTextNode("Right of the divider: " + method.label + "."));
      link.hidden = !sample.prompts;
    }
    draw();
  })();
})();
