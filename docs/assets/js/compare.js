/* Class-agnostic and class-specific prompts side by side. The sentences come from sample.js. */
(function () {
  "use strict";
  var S = window.ZSAS_SAMPLE, root = document.getElementById("versus");
  if (!S || !root) return;
  // Hand-crafted class-agnostic prompts, as listed in the paper. [before, generic word, between, after]
  var TEMPLATES = [
    ["a photo of ", "damaged", " ", ""],
    ["a photo of ", "broken", " ", ""],
    ["a bad photo of ", "", "", " with flaw"],
    ["a cropped photo of ", "", "", " with defect"],
    ["a dark photo of ", "", "", " with damage"]
  ];
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  var text = function (t) { return document.createTextNode(t); };

  function draw(key) {
    var s = S[key], a = $("versus-agnostic"), b = $("versus-specific");
    $("versus-img").src = "assets/img/maps/" + key + "-image.webp";
    $("versus-img").alt = s.label + ", a test image of " + s.dataset;
    $("versus-meta").textContent = s.label + ", " + s.dataset;
    a.textContent = ""; b.textContent = "";
    TEMPLATES.forEach(function (t) {
      var li = el("li");
      li.appendChild(text(t[0]));
      if (t[1]) { li.appendChild(el("i", "", t[1])); li.appendChild(text(t[2])); }
      li.appendChild(el("b", "", s.word));
      if (t[3]) { li.appendChild(text(" with ")); li.appendChild(el("i", "", t[3].replace(" with ", ""))); }
      a.appendChild(li);
    });
    s.abnormal.forEach(function (sentence) {
      var li = el("li"), head = "The " + s.word;
      if (sentence.indexOf(head) === 0) {
        li.appendChild(text("The ")); li.appendChild(el("b", "", s.word));
        li.appendChild(el("i", "", sentence.slice(head.length)));
      } else li.textContent = sentence;
      b.appendChild(li);
    });
  }

  Object.keys(S).forEach(function (k, n) {
    var label = el("label"), input = el("input");
    input.type = "radio"; input.name = "versus-class"; input.value = k; input.checked = n === 0;
    label.appendChild(input); label.appendChild(text(S[k].label));
    input.addEventListener("change", function () { draw(k); });
    $("versus-classes").appendChild(label);
  });
  draw(Object.keys(S)[0]);
})();
