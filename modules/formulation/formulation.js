(function () {
  const DATA = window.FORMULATIONS_DATA;
  if (!DATA) {
    alert("Errore: formulations_data.js non caricato. Verifica che i 3 file siano nella stessa cartella.");
    return;
  }

  const SLOTS = [
    { key: "charged", label: "Charged", list: "baseLipids", extra: false },
    { key: "structural1", label: "Structural Lipid", list: "baseLipids", extra: false },
    { key: "sterol", label: "Sterol", list: "baseLipids", extra: false },
    { key: "structural2", label: "Structural Lipid 2", list: "baseLipids", extra: false },
    { key: "peg", label: "PEG lipid", list: "baseLipids", extra: false },
    { key: "func", label: "Functionalization *", list: "functionalizations", extra: true },
    { key: "fluor", label: "Fluorophore **", list: "fluorophores", extra: true }
  ];

  const state = {
    cols: SLOTS.map(s => ({ ...s, name: "n/s", ratio: 0, mw: 0, conc: "" })),
    lastComputed: []
  };

  const els = {
    body: document.getElementById("calcBody"),
    presetBar: document.getElementById("presetBar"),
    recipeName: document.getElementById("recipeName"),
    userName: document.getElementById("userName"),
    totalWeight: document.getElementById("totalWeight"),
    refUmol: document.getElementById("refUmol"),
    toggleNoteBtn: document.getElementById("toggleNoteBtn"),
    notePanel: document.getElementById("notePanel"),
    quickNote: document.getElementById("quickNote"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),
    ratioStatus: document.getElementById("ratioStatus"),
    themeToggleBtn: document.getElementById("themeToggleBtn")
  };

  function fmt(v, dec = 2) {
    return Number.isFinite(v) ? v.toFixed(dec) : "—";
  }

  function findItem(listKey, name) {
    return DATA[listKey].find(x => x.name === name) || DATA[listKey][0];
  }

  function renderPresets() {
    Object.keys(DATA.presets).forEach(key => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-sm";
      btn.textContent = key;
      if (DATA.presets[key].note) btn.title = DATA.presets[key].note;
      btn.addEventListener("click", () => applyPreset(key));
      els.presetBar.appendChild(btn);
    });
  }

  function applyPreset(key) {
    const preset = DATA.presets[key];
    if (!preset) return;
    els.recipeName.value = key;
    preset.slots.forEach((slot, i) => {
      const item = findItem("baseLipids", slot.name);
      state.cols[i].name = item.name;
      state.cols[i].ratio = slot.ratio;
      state.cols[i].mw = item.mw;
      state.cols[i].conc = item.conc === null ? "" : String(item.conc);
    });
    renderTable();
    recompute();
  }

  function buildSelectRow() {
    const cells = state.cols.map((c, i) => {
      const opts = DATA[c.list]
        .map(it => `<option value="${it.name}" ${it.name === c.name ? "selected" : ""}>${it.name}</option>`)
        .join("");
      return `<td class="${c.extra ? "col-extra" : ""}"><select data-idx="${i}" data-field="name">${opts}</select></td>`;
    }).join("");
    return `<tr><td class="row-label">Lipide / Componente</td>${cells}<td class="col-total">—</td></tr>`;
  }

  function buildRatioRow() {
    const cells = state.cols.map((c, i) =>
      `<td class="${c.extra ? "col-extra" : ""}"><input type="number" step="any" min="0" data-idx="${i}" data-field="ratio" value="${c.ratio}" /></td>`
    ).join("");
    return `<tr><td class="row-label">molar ratio</td>${cells}<td class="col-total" id="tot-ratio">0</td></tr>`;
  }

  function buildMwRow() {
    const cells = state.cols.map((c, i) =>
      `<td class="${c.extra ? "col-extra" : ""}" id="mw-${i}">${c.mw > 0 ? fmt(c.mw, 3) : "0"}</td>`
    ).join("");
    return `<tr class="step-row"><td class="row-label">molecular weight (g/mol)</td>${cells}<td class="col-total">—</td></tr>`;
  }

  function buildConcRow() {
    const cells = state.cols.map((c, i) =>
      `<td class="${c.extra ? "col-extra" : ""}"><input type="number" step="any" min="0" data-idx="${i}" data-field="conc" value="${c.conc}" placeholder="mg/mL" /></td>`
    ).join("");
    return `<tr><td class="row-label">concentration (mg/mL)<span class="formula-hint">editabile al volo</span></td>${cells}<td class="col-total">—</td></tr>`;
  }

  function buildCalcRow(idPrefix, label, hint, cls, totalId) {
    const cells = state.cols.map((c, i) =>
      `<td class="val ${c.extra ? "col-extra" : ""}" id="${idPrefix}-${i}">—</td>`
    ).join("");
    return `<tr class="${cls}"><td class="row-label">${label}<span class="formula-hint">${hint}</span></td>${cells}<td class="col-total" id="${totalId}">—</td></tr>`;
  }

  function renderTable() {
    const refVal = parseFloat(els.refUmol.value) || 100;
    els.body.innerHTML = [
      buildSelectRow(),
      buildRatioRow(),
      buildMwRow(),
      `<tr class="divider-row"><td colspan="9" id="ref-banner">Let's imagine to have ${refVal} µmol (calcolo intermedio esposto)</td></tr>`,
      buildCalcRow("ref-umol", "µmol (teorici)", "ratio × base teorica", "step-row", "tot-ref-umol"),
      buildCalcRow("ref-mass", "mass (µg) teorica", "µmol × MW", "step-row", "tot-ref-mass"),
      buildCalcRow("mass-frac", "mass fraction", "mass_i / TOT mass base", "step-row", "tot-mass-frac"),
      buildCalcRow("final-mass", "mass (µg)", "Total Weight × mass fraction", "highlight-row", "tot-final-mass"),
      buildCalcRow("final-mols", "mols (µmol)", "mass (µg) / MW", "step-row", "tot-final-mols"),
      buildConcRow(),
      buildCalcRow("vol", "volume (µL)", "mass (µg) / conc (mg/mL)", "vol-row", "tot-vol")
    ].join("");

    els.body.querySelectorAll("select, input").forEach(ctrl => {
      ctrl.addEventListener("input", handleChange);
      ctrl.addEventListener("change", handleChange);
    });
  }

  function handleChange(e) {
    const i = Number(e.target.dataset.idx);
    const field = e.target.dataset.field;
    const col = state.cols[i];

    if (field === "name") {
      const item = findItem(col.list, e.target.value);
      col.name = item.name;
      col.mw = item.mw;
      col.conc = item.conc === null ? "" : String(item.conc);
      renderTable();
    } else if (field === "ratio") {
      col.ratio = parseFloat(e.target.value) || 0;
    } else if (field === "conc") {
      col.conc = e.target.value;
    }
    recompute();
  }

  function recompute() {
    const totalWeight = Math.max(0, parseFloat(els.totalWeight.value) || 0);
    const refUmolBase = Math.max(1, parseFloat(els.refUmol.value) || 100);

    const banner = document.getElementById("ref-banner");
    if (banner) banner.textContent = `Let's imagine to have ${refUmolBase} µmol (calcolo intermedio esposto)`;

    const baseCols = state.cols.filter(c => !c.extra);
    const sumRatioBase = baseCols.reduce((a, c) => a + (c.ratio > 0 ? c.ratio : 0), 0);

    // Passo 1: calcoli teorici su base refUmolBase (come nell'Excel)
    const refUmols = state.cols.map(c => (c.ratio > 0 ? c.ratio * refUmolBase : 0));
    const refMasses = state.cols.map((c, i) => (c.mw > 0 ? refUmols[i] * c.mw : 0));

    const totRefUmolBase = refUmols.reduce((a, v, i) => a + (!state.cols[i].extra ? v : 0), 0);
    const totRefMassBase = refMasses.reduce((a, v, i) => a + (!state.cols[i].extra ? v : 0), 0);

    let totFinalMassBase = 0;
    let totFinalMolsBase = 0;
    let totVolAll = 0;

    const computed = state.cols.map((c, i) => {
      const massFrac = (totRefMassBase > 0 && refMasses[i] > 0) ? (refMasses[i] / totRefMassBase) : 0;
      const finalMass = massFrac * totalWeight;
      const finalMols = (c.mw > 0 && finalMass > 0) ? (finalMass / c.mw) : 0;
      const concNum = parseFloat(c.conc);
      const vol = (finalMass > 0 && concNum > 0) ? (finalMass / concNum) : 0;

      if (!c.extra) {
        totFinalMassBase += finalMass;
        totFinalMolsBase += finalMols;
      }
      totVolAll += vol;

      document.getElementById(`ref-umol-${i}`).textContent = refUmols[i] > 0 ? fmt(refUmols[i], 2) : "0";
      document.getElementById(`ref-mass-${i}`).textContent = refMasses[i] > 0 ? fmt(refMasses[i], 2) : "0";
      document.getElementById(`mass-frac-${i}`).textContent = massFrac > 0 ? fmt(massFrac, 6) : "0";
      document.getElementById(`final-mass-${i}`).textContent = finalMass > 0 ? fmt(finalMass, 2) : "0";
      document.getElementById(`final-mols-${i}`).textContent = finalMols > 0 ? fmt(finalMols, 4) : "0";
      document.getElementById(`vol-${i}`).textContent = vol > 0 ? fmt(vol, 2) : "—";

      return { ...c, refUmol: refUmols[i], refMass: refMasses[i], massFrac, finalMass, finalMols, vol };
    });

    state.lastComputed = computed;
    document.getElementById("tot-ratio").textContent = fmt(sumRatioBase, 4);
    document.getElementById("tot-ref-umol").textContent = fmt(totRefUmolBase, 2);
    document.getElementById("tot-ref-mass").textContent = fmt(totRefMassBase, 2);
    document.getElementById("tot-mass-frac").textContent = totRefMassBase > 0 ? "1.000000" : "0";
    document.getElementById("tot-final-mass").textContent = fmt(totFinalMassBase, 2);
    document.getElementById("tot-final-mols").textContent = fmt(totFinalMolsBase, 4);
    document.getElementById("tot-vol").textContent = fmt(totVolAll, 2);

    const diff = Math.abs(sumRatioBase - 1);
    if (diff > 0.0005) {
      els.ratioStatus.innerHTML = `<span class="warn-pill"><i data-lucide="alert-triangle"></i> Somma molare base ≠ 1.00 (${fmt(sumRatioBase, 4)})</span>`;
    } else {
      els.ratioStatus.innerHTML = `<span class="badge-safe"><i data-lucide="check-circle-2"></i> Somma molare base = 1.00</span>`;
    }
    if (window.lucide) lucide.createIcons();
  }

  function exportCsv() {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);
    const timeStr = now.toTimeString().slice(0, 5);
    const user = (els.userName.value || "Non specificato").trim();
    const recipe = (els.recipeName.value || "Custom").trim();
    const note = (els.quickNote.value || "").replace(/\r?\n/g, " ").trim();
    const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;

    const lines = [
      ["Data", `${dateStr} ${timeStr}`],
      ["Utente", user],
      ["Formulazione", recipe],
      ["Total Lipid Weight (ug)", els.totalWeight.value || "0"],
      ["Base teorica (umol)", els.refUmol.value || "100"],
      ["Nota rapida", note],
      [],
      ["Ruolo", "Lipide", "Molar ratio", "MW (g/mol)", "Mass fraction", "Mass (ug)", "Mols (umol)", "Conc (mg/mL)", "Volume (uL)"]
    ];

    state.lastComputed.forEach(c => {
      if (c.name === "n/s" && c.ratio === 0) return;
      lines.push([
        c.label, c.name, c.ratio,
        c.mw > 0 ? c.mw.toFixed(3) : "",
        c.massFrac > 0 ? c.massFrac.toFixed(6) : "",
        c.finalMass > 0 ? c.finalMass.toFixed(2) : "",
        c.finalMols > 0 ? c.finalMols.toFixed(4) : "",
        c.conc,
        c.vol > 0 ? c.vol.toFixed(2) : ""
      ]);
    });

    const csv = "\uFEFF" + lines.map(r => r.map(esc).join(";")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `formulazione_${recipe.replace(/[^a-z0-9_-]/gi, "_")}_${dateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function applyTheme(theme) {
    if (theme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      els.themeToggleBtn.innerHTML = `<i data-lucide="sun"></i> Chiaro`;
    } else {
      document.documentElement.removeAttribute("data-theme");
      els.themeToggleBtn.innerHTML = `<i data-lucide="moon"></i> Scuro`;
    }
    localStorage.setItem("tnh_theme", theme);
    if (window.lucide) lucide.createIcons();
  }

  els.totalWeight.addEventListener("input", recompute);
  els.refUmol.addEventListener("input", recompute);
  els.toggleNoteBtn.addEventListener("click", () => els.notePanel.classList.toggle("open"));
  els.exportCsvBtn.addEventListener("click", exportCsv);
  els.themeToggleBtn.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  applyTheme(localStorage.getItem("tnh_theme") || "light");
  renderPresets();
  applyPreset("3C+");
})();