/* Result tables of the ZSAS project page: the method comparison and ZSAS on each dataset.
   Numbers come from data.js, the styles are in assets/css/results.css. */
(function () {
  "use strict";
  var D = window.ZSAS_DATA;
  var M = D.metrics;
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  var f1 = function (v) { return v.toFixed(1); };

  // The direction under a column name. Every metric of the two tables is better when it is higher.
  function goal(name) {
    var g = el("span", "goal");
    if (name) g.appendChild(el("span", "full", name + " "));
    var arrow = el("span", "", "↑");
    arrow.setAttribute("aria-hidden", "true");
    g.appendChild(arrow);
    g.appendChild(el("span", "visually-hidden", ", higher is better"));
    return g;
  }

  // A table whose numeric columns sort on a click of their header.
  // cols: [{ label, name, title, get(row), text(row), node(row, state), cls }]; a column without get is not sortable.
  function sortable(table, cols, opts) {
    var state = { col: opts.sort == null ? -1 : opts.sort, dir: -1 };
    var rows = [];
    var thead = table.createTHead(), tbody = table.createTBody();
    var hr = thead.insertRow();
    var ths = cols.map(function (c, k) {
      var th = el("th", c.cls || "");
      th.scope = "col";
      if (c.get) {
        var b = el("button", "sort");
        b.type = "button";
        if (c.title) b.title = c.title;
        b.appendChild(el("span", "", c.label));
        b.appendChild(goal(c.name));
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
      tbody.textContent = "";
      shown.forEach(function (r) {
        var tr = tbody.insertRow();
        if (opts.row) opts.row(tr, r, state);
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
    return { set: function (next) { rows = next; draw(); } };
  }

  // one sortable column per metric; its value is at offset + k of a row
  function metricCols(offset) {
    return M.map(function (m, k) {
      var name = D.metricNames[m];
      return { label: m, name: name === m ? "mean" : name, title: name, get: function (r) { return r[k + offset]; } };
    });
  }

  // calls show(value) now and on every change of a radio group
  function onChoice(name, show) {
    document.querySelectorAll('input[name="' + name + '"]').forEach(function (i) {
      i.addEventListener("change", function () { show(i.value); });
      if (i.checked) show(i.value);
    });
  }

  // method comparison: one table, three domains
  (function comparison() {
    var domain;
    var metric = function (state) { return state.col >= 1 && state.col <= M.length ? state.col : M.length; };
    var cols = [{ label: "Method", text: function (r) { return r[0] === D.ours ? r[0] + " (Ours)" : r[0]; } }].concat(metricCols(1));
    cols.push({ label: "", cls: "barcell", node: function () { return el("span", "ibar"); } });
    var table = sortable($("cmp-table"), cols, {
      sort: M.length, best: true,
      row: function (tr, r, state) {
        var k = metric(state), max = Math.max.apply(null, D.comparison[domain].rows.map(function (q) { return q[k]; }));
        if (r[0] === D.ours) tr.className = "ours";
        tr.style.setProperty("--share", (100 * r[k] / max).toFixed(1) + "%");   // length of the bar, see results.css
      },
      head: function (ths, state) { ths[ths.length - 1].textContent = D.metricNames[M[metric(state) - 1]]; }
    });
    onChoice("domain", function (d) {
      domain = d;
      table.set(D.comparison[d].rows);
      $("cmp-note").textContent = D.comparison[d].note;
    });
  })();

  // ZSAS on each dataset
  (function perDataset() {
    var cols = [{ label: "Dataset", text: function (r) { return r[0]; } }].concat(metricCols(2));
    cols.push({
      label: "mAD, 30 runs", name: "mean ± SD", title: "Mean and standard deviation of mAD over 30 independent CSTP sets", cls: "sub",
      get: function (r) { return r[8]; },
      node: function (r) {
        var v = el("span", "", f1(r[8]));
        v.appendChild(el("span", "sd", " ± " + f1(r[9])));
        return v;
      }
    });
    var table = sortable($("ds-table"), cols, {});
    onChoice("dsdomain", function (d) {
      table.set(D.datasets.filter(function (r) { return d === "all" || r[1] === d; }));
    });
  })();
})();
