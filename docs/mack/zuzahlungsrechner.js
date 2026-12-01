/* Zuzahlungsrechner Physiotherapie (GKV)
   Preise: Vergütungsvereinbarung nach § 125 Abs. 1 SGB V, Anlage 2 (Physiotherapie), gültig ab 01.01.2026.
   Zuzahlung nach § 61 SGB V: 10 % je Leistung + Pauschale je Verordnung (10 €, ab 01.01.2027: 15 €).
   Beträge in Cent, damit keine Rundungsfehler entstehen. */
(function () {
  "use strict";

  var PRICES_VALID_FROM = "01.01.2026";

  var GROUPS = [
    {
      label: "Häufig verordnet",
      items: [
        { id: "kg", name: "Krankengymnastik (KG)", cents: 2963 },
        { id: "mt", name: "Manuelle Therapie (MT)", cents: 3559 },
        { id: "mld30", name: "Manuelle Lymphdrainage (MLD) 30 Min.", cents: 3597 },
        { id: "mld45", name: "Manuelle Lymphdrainage (MLD) 45 Min.", cents: 5394 },
        { id: "mld60", name: "Manuelle Lymphdrainage (MLD) 60 Min.", cents: 7194 },
        { id: "znsE", name: "KG-ZNS (z. B. Bobath) – Erwachsene", cents: 4706 },
        { id: "znsK", name: "KG-ZNS (z. B. Bobath) – Kinder bis 18 J.", cents: 5883 }
      ]
    },
    {
      label: "Ergänzende Heilmittel",
      items: [
        { id: "kmt", name: "Klassische Massagetherapie (KMT)", cents: 2163 },
        { id: "warm", name: "Warmpackung (z. B. Fango)", cents: 1616 },
        { id: "rolle", name: "Heiße Rolle", cents: 1347 },
        { id: "kaelte", name: "Kältetherapie", cents: 1195 },
        { id: "elektro", name: "Elektrotherapie", cents: 843 },
        { id: "us", name: "Ultraschall-Wärmetherapie", cents: 1466 },
        { id: "kompr", name: "Kompressionsbandagierung (eine Extremität)", cents: 2292 }
      ]
    }
  ];

  var HAUSBESUCH_CENTS = 2278;

  var BY_ID = {};
  GROUPS.forEach(function (g) { g.items.forEach(function (it) { BY_ID[it.id] = it; }); });

  var root = document.getElementById("zzr");
  if (!root) return;

  var rowsEl = root.querySelector("[data-rows]");
  var addBtn = root.querySelector("[data-add]");
  var hbEl = root.querySelector("#zzr-hb");
  var yearEl = root.querySelector("#zzr-jahr");
  var outEl = root.querySelector("[data-result]");
  var statusInputs = [].slice.call(root.querySelectorAll('input[name="zzr-status"]'));
  var MAX_ROWS = 4;

  function euro(cents) {
    return (cents / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  }
  // 10 % je Leistung, kaufmännisch auf volle Cent gerundet
  function tenPercent(cents) { return Math.round(cents / 10); }

  function optionsHtml(selected) {
    return GROUPS.map(function (g) {
      return '<optgroup label="' + g.label + '">' + g.items.map(function (it) {
        return '<option value="' + it.id + '"' + (it.id === selected ? " selected" : "") + ">" + it.name + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
  }

  var rowSeq = 0;
  function addRow(id, count) {
    if (rowsEl.children.length >= MAX_ROWS) return;
    rowSeq++;
    var row = document.createElement("div");
    row.className = "zzr-row";
    row.innerHTML =
      '<label class="zzr-f zzr-f-mittel"><span>Heilmittel laut Rezept</span>' +
      '<select data-mittel id="zzr-m' + rowSeq + '">' + optionsHtml(id) + "</select></label>" +
      '<label class="zzr-f zzr-f-anz"><span>Anzahl</span>' +
      '<input data-anz type="number" inputmode="numeric" min="1" max="30" step="1" value="' + count + '"></label>' +
      '<button type="button" class="zzr-del" data-del aria-label="Heilmittel entfernen">×</button>';
    rowsEl.appendChild(row);
    sync();
  }

  function sync() {
    var n = rowsEl.children.length;
    [].forEach.call(rowsEl.querySelectorAll("[data-del]"), function (b) { b.hidden = n < 2; });
    addBtn.hidden = n >= MAX_ROWS;
    calc();
  }

  function readCount(input) {
    var v = parseInt(input.value, 10);
    if (isNaN(v) || v < 1) return 0;
    return Math.min(v, 30);
  }

  function calc() {
    var status = "normal";
    statusInputs.forEach(function (r) { if (r.checked) status = r.value; });
    var befreit = status !== "normal";
    var pauschale = yearEl.value === "2027" ? 1500 : 1000;

    var lines = [];
    var maxCount = 0;
    [].forEach.call(rowsEl.children, function (row) {
      var it = BY_ID[row.querySelector("[data-mittel]").value];
      var c = readCount(row.querySelector("[data-anz]"));
      if (!it || !c) return;
      if (c > maxCount) maxCount = c;
      lines.push({ name: it.name, unit: it.cents, count: c });
    });
    if (hbEl.checked && maxCount) {
      lines.push({ name: "Hausbesuch", unit: HAUSBESUCH_CENTS, count: maxCount });
    }

    if (!lines.length) {
      outEl.innerHTML = '<p class="zzr-hint">Bitte geben Sie mindestens ein Heilmittel mit Anzahl an.</p>';
      return;
    }

    var kasse = 0, anteil = 0;
    var body = lines.map(function (l) {
      var share = tenPercent(l.unit);
      var lineTotal = l.unit * l.count;
      var lineShare = befreit ? 0 : share * l.count;
      kasse += lineTotal;
      anteil += lineShare;
      return "<tr><th scope=\"row\">" + l.name + "<small>" + l.count + " × " + euro(l.unit) +
        (befreit ? "" : " · Ihr Anteil je Termin " + euro(share)) + "</small></th>" +
        "<td>" + euro(lineShare) + "</td></tr>";
    }).join("");

    var fee = befreit ? 0 : pauschale;
    var total = anteil + fee;
    var perVisit = maxCount ? Math.round(total / maxCount) : 0;

    body += "<tr><th scope=\"row\">Pauschale je Rezept<small>" +
      (befreit ? "entfällt bei Befreiung" : "einmal pro Verordnung") + "</small></th><td>" + euro(fee) + "</td></tr>";

    outEl.innerHTML =
      '<div class="zzr-total" aria-live="polite"><span>Ihre Zuzahlung für dieses Rezept</span><b>' + euro(total) + "</b>" +
      (befreit
        ? '<em>Sie sind von der Zuzahlung befreit.</em>'
        : (maxCount > 1 ? "<em>entspricht etwa " + euro(perVisit) + " pro Termin</em>" : "")) +
      "</div>" +
      '<table class="zzr-table"><tbody>' + body + "</tbody>" +
      '<tfoot><tr><th scope="row">Summe Zuzahlung</th><td>' + euro(total) + "</td></tr>" +
      '<tr class="zzr-kasse"><th scope="row">Kassenpreis gesamt<small>davon trägt Ihre Krankenkasse ' + euro(Math.max(kasse - total, 0)) + "</small></th><td>" + euro(kasse) + "</td></tr></tfoot></table>";
  }

  // Standard: Jahr nach heutigem Datum vorwählen
  if (new Date() >= new Date(2027, 0, 1)) yearEl.value = "2027";

  root.addEventListener("input", calc);
  root.addEventListener("change", calc);
  rowsEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-del]");
    if (!b) return;
    b.parentNode.remove();
    sync();
  });
  addBtn.addEventListener("click", function () {
    addRow("warm", readCount(rowsEl.querySelector("[data-anz]")) || 6);
    var sels = rowsEl.querySelectorAll("[data-mittel]");
    sels[sels.length - 1].focus();
  });

  var pt = document.querySelector("[data-pricetable] tbody");
  if (pt) {
    var all = [];
    GROUPS.forEach(function (g) { all = all.concat(g.items); });
    all.push({ name: "Hausbesuch (je Termin)", cents: HAUSBESUCH_CENTS });
    pt.innerHTML = all.map(function (it) {
      return "<tr><th scope=\"row\">" + it.name + "</th><td>" + euro(it.cents) + "</td><td>" + euro(tenPercent(it.cents)) + "</td></tr>";
    }).join("");
  }

  var pre = (location.hash.match(/heilmittel=(\w+)/) || [])[1];
  addRow(BY_ID[pre] ? pre : "kg", 6);
  root.querySelector("[data-stand]").textContent = PRICES_VALID_FROM;
})();