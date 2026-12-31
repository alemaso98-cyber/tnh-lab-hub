(function () {
  const DATA = window.FORMULATIONS_DATA;
  const ROLE_DEFS = [
    { key: "charged", label: "Charged", list: "baseLipids", extra: false },
    { key: "structural1", label: "Structural Lipid", list: "baseLipids", extra: false },
    { key: "sterol", label: "Sterol", list: "baseLipids", extra: false },
    { key: "structural2", label: "Structural Lipid 2", list: "baseLipids", extra: false },
    { key: "peg", label: "PEG lipid", list: "baseLipids", extra: false },
    { key: "func", label: "Functionalization *", list: "functionalizations", extra: true },
    { key: "fluor", label: "Fluorophore **", list: "fluorophores", extra: true }
  ];

  const state = {
    rows: ROLE_DEFS.map(def => ({
      ...def,
      name: "n/s",
      ratio: 0,
      mw: 0,
      conc: ""
    })),
    lastComputed: []
  };

  const els = {
    body: document.getElementById("calcBody"),
    presetBar: document.getElementById("presetBar"),
    recipeName: document.getElementById("recipeName"),
    userName: document.getElementById("userName"),
    totalWeight: document.getElementById("totalWeight"),
    toggleNoteBtn: document.getElementById("toggleNoteBtn"),
    notePanel: document.getElementById("notePanel"),
    quickNote: document.getElementById("quickNote"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),
    kpiRatio: document.getElementById("kpiRatio"),
    kpiMols: document.getElementById("kpiMols"),
    kpiMass: document.getElementById("kpiMass"),
    kpiVol: document.getElementById("kpiVol"),
    ratioStatus: document.getElementById("ratioStatus")
  };

  function fmt(val, dec = 2) {
    if (!Number.isFinite(val)) return "—";
    return val.toFixed(dec);
  }

  function findItem(listKey, name) {
    return DATA[listKey].find(x => x.name === name) || DATA[listKey][0];
  }

  function renderPresets() {
    Object.keys(DATA.presets).forEach(presetKey => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-sm";
      btn.textContent = presetKey;
      if (DATA.presets[presetKey].note) {
        btn.title = DATA.presets[presetKey].note;
      }
      btn.addEventListener("click", () => applyPreset(presetKey));
      els.presetBar.appendChild(btn);
    });
  }

  function applyPreset(presetKey) {
    const preset = DATA.presets[presetKey];
    if (!preset) return;
    els.recipeName.value = presetKey;
    preset.slots.forEach((slot, idx) => {
      const item = findItem("baseLipids", slot.name);
      state.rows[idx].name = item.name;
      state.rows[idx].ratio = slot.ratio;
      state.rows[idx].mw = item.mw;
      state.rows[idx].conc = item.conc === null ? "" : String(item.conc);
    });
    renderTable();
    recompute();
  }

  function renderTable() {
    els.body.innerHTML = "";
    state.rows.forEach((row, idx) => {
      const tr = document.createElement("tr");
      if (row.extra) tr.className = "extra-row";

      const options = DATA[row.list]
        .map(item => `<option value="${item.name}" ${item.name === row.name ? "selected" : ""}>${item.name}</option>`)
        .join("");

      tr.innerHTML = `
        <td><span class="role-tag ${row.extra ? "role-extra" : ""}">${row.label}</span></td>
        <td><select data-idx="${idx}" data-field="name" style="width:100%; min-width:190px;">${options}</select></td>
        <td><input data-idx="${idx}" data-field="ratio" type="number" step="any" min="0" value="${row.ratio}" style="width:92px;" /></td>
        <td class="num" id="mw-${idx}">${row.mw > 0 ? fmt(row.mw, 3) : "—"}</td>
        <td><input data-idx="${idx}" data-field="conc" type="number" step="any" min="0" value="${row.conc}" placeholder="mg/mL" style="width:105px;" /></td>
        <td class="num" id="mass-${idx}">0.00</td>
        <td class="num" id="mols-${idx}">0.0000</td>
        <td class="num" id="vol-${idx}"><strong>0.00</strong></td>
      `;
      els.body.appendChild(tr);
    });

    els.body.querySelectorAll("select, input").forEach(ctrl => {
      ctrl.addEventListener("input", handleFieldChange);
      ctrl.addEventListener("change", handleFieldChange);
    });
  }

  function handleFieldChange(e) {
    const idx = Number(e.target.dataset.idx);
    const field = e.target.dataset.field;
    const row = state.rows[idx];

    if (field === "name") {
      const item = findItem(row.list, e.target.value);
      row.name = item.name;
      row.mw = item.mw;
      row.conc = item.conc === null ? "" : String(item.conc);
      renderTable();
    } else if (field === "ratio") {
      row.ratio = parseFloat(e.target.value) || 0;
    } else if (field === "conc") {
      row.conc = e.target.value;
    }
    recompute();
  }

  function recompute() {
    const totalWeight = Math.max(0, parseFloat(els.totalWeight.value) || 0);
    const baseRows = state.rows.filter(r => !r.extra);

    const sumRatioBase = baseRows.reduce((acc, r) => acc + (r.ratio > 0 ? r.ratio : 0), 0);
    const sumWeightedMW = baseRows.reduce((acc, r) => acc + (r.mw > 0 ? r.ratio * r.mw : 0), 0);

    let totalBaseMols = 0;
    let totalBaseMass = 0;
    let totalVol = 0;

    const computed = state.rows.map((r, idx) => {
      let mass = 0;
      let mols = 0;
      let vol = 0;
      const concNum = parseFloat(r.conc);

      if (!r.extra && sumWeightedMW > 0 && r.mw > 0 && r.ratio > 0) {
        const massFraction = (r.ratio * r.mw) / sumWeightedMW;
        mass = totalWeight * massFraction;
        mols = mass / r.mw;
        totalBaseMols += mols;
        totalBaseMass += mass;
      }

      if (r.extra && r.mw > 0 && r.ratio > 0 && totalBaseMols > 0) {
        // Funzionalizzazione e fluoroforo calcolati rispetto al totale moli base
        const refMols = sumRatioBase > 0 ? (totalBaseMols / sumRatioBase) : totalBaseMols;
        mols = r.key === "fluor" ? (totalBaseMols * r.ratio) : (refMols * r.ratio);
        mass = mols * r.mw;
      }

      if (mass > 0 && concNum > 0) {
        vol = mass / concNum;
        totalVol += vol;
      }

      document.getElementById(`mass-${idx}`).textContent = mass > 0 ? fmt(mass, 2) : "—";
      document.getElementById(`mols-${idx}`).textContent = mols > 0 ? fmt(mols, 4) : "—";
      document.getElementById(`vol-${idx}`).innerHTML = vol > 0 ? `<strong>${fmt(vol, 2)}</strong>` : "—";

      return { ...r, mass, mols, vol };
    });

    state.lastComputed = computed;
    els.kpiRatio.textContent = fmt(sumRatioBase, 4);
    els.kpiMols.textContent = fmt(totalBaseMols, 4);
    els.kpiMass.textContent = fmt(totalBaseMass, 2);
    els.kpiVol.textContent = fmt(totalVol, 2);

    const diff = Math.abs(sumRatioBase - 1);
    if (diff > 0.0005) {
      els.ratioStatus.innerHTML = `<span class="warn-pill"><i data-lucide="alert-triangle"></i> Somma molare ≠ 1.00 (${fmt(sumRatioBase, 4)})</span>`;
    } else {
      els.ratioStatus.innerHTML = `<span class="badge-safe"><i data-lucide="check-circle-2"></i> Somma molare corretta (1.00)</span>`;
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
    const totalWeight = els.totalWeight.value || "0";

    const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;

    const lines = [
      ["Data", `${dateStr} ${timeStr}`],
      ["Utente", user],
      ["Formulazione", recipe],
      ["Total Lipid Weight (ug)", totalWeight],
      ["Nota rapida", note],
      [],
      ["Ruolo", "Lipide", "Molar ratio", "MW (g/mol)", "Conc. stock (mg/mL)", "Mass (ug)", "Mols (umol)", "Volume (uL)"]
    ];

    state.lastComputed.forEach(r => {
      if (r.name === "n/s" && r.ratio === 0) return;
      lines.push([
        r.label,
        r.name,
        r.ratio,
        r.mw > 0 ? r.mw.toFixed(3) : "",
        r.conc,
        r.mass > 0 ? r.mass.toFixed(2) : "",
        r.mols > 0 ? r.mols.toFixed(4) : "",
        r.vol > 0 ? r.vol.toFixed(2) : ""
      ]);
    });

    const csvContent = "\uFEFF" + lines.map(row => row.map(esc).join(";")).join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `formulazione_${recipe.replace(/[^a-z0-9_-]/gi, "_")}_${dateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Eventi UI
  els.totalWeight.addEventListener("input", recompute);
  els.toggleNoteBtn.addEventListener("click", () => els.notePanel.classList.toggle("open"));
  els.exportCsvBtn.addEventListener("click", exportCsv);

  // Avvio
  renderPresets();
  applyPreset("3C+");
  if (window.lucide) lucide.createIcons();
})();