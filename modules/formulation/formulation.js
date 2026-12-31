/* =========================================================================
   TNH Lab Hub — Tool Calcolatore Formulazioni Lipidiche
   Replica esattamente le formule del foglio "Lipid Formulation Calculations",
   senza errori #DIV/0!, con preset rapidi, salvataggio ricette custom,
   controllo incrociato con le concentrazioni reali in Inventario e export CSV.
   ========================================================================= */

(function () {
  "use strict";

  const STORAGE_KEY_CATALOG = "tnh_lab_fm_catalog_v1";
  const STORAGE_KEY_PRESETS = "tnh_lab_fm_presets_v1";

  const UI_ICONS = {
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    export: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    save: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
    add: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`
  };

  // Mappa nomi del foglio formulazioni -> nomi usati nell'Inventario Lipidi per mostrare lo stock reale
  const INVENTORY_NAME_MAP = {
    "16:0 ps": "16:0 ps",
    "18:2 pe": "18:2 pe",
    "18:0 pc (dspc)": "dspc",
    "18:1 tap (dotap)": "dotap",
    "18:1 (Δ9-cis) pc (dopc)": "dopc",
    "18:1 pa (dopa)": "dopa",
    "18:1 (Δ9-cis) pe (dope)": "18:1 pe (dope)",
    "dspe-peg-amine": "dspe-peg-amine",
    "dspe-peg-maleimide": "dspe-peg-maleimide",
    "cholesterol (powder)": "chol",
    "16:0 sm (d18:1/16:0)": "sm",
    "egg sm": "eggsm"
  };

  // Catalogo iniziale estratto dal foglio Excel "Lipid Formulation Calculations"
  const DEFAULT_CATALOG = {
    lipid: [
      { nome: "n/s", conc: "", mw: 0 },
      { nome: "16:0 PS", conc: 10, mw: 757.95 },
      { nome: "18:2 PE", conc: 10, mw: 740 },
      { nome: "18:0 PC (DSPC)", conc: 25, mw: 790.15 },
      { nome: "14:0 PC (DMPC)", conc: "", mw: 677.95 },
      { nome: "18:1 TAP (DOTAP)", conc: 25, mw: 698.542 },
      { nome: "18:1 (Δ9-Cis) PC (DOPC)", conc: 25, mw: 786.113 },
      { nome: "18:1 PA (DOPA)", conc: 25, mw: 722.948 },
      { nome: "18:1 (Δ9-Cis) PE (DOPE)", conc: 10, mw: 744.034 },
      { nome: "DSPE-PEG-amine", conc: 10, mw: 2790.486 },
      { nome: "DSPE-PEG-maleimide", conc: 10, mw: 2941.61 },
      { nome: "Cholesterol (powder)", conc: 10, mw: 386.654 },
      { nome: "16:0 SM (d18:1/16:0)", conc: 10, mw: 703.028 },
      { nome: "Egg SM", conc: 25, mw: 710.965 }
    ],
    fluorophore: [
      { nome: "n/s", conc: "", mw: 0 },
      { nome: "DiO", conc: 0.1, mw: 682.92 },
      { nome: "DiD", conc: 0.1, mw: 1052.3 },
      { nome: "DiR", conc: 2.5, mw: 1013.4 },
      { nome: "DHPE-FL-BODIPY", conc: 1, mw: 1067.22 },
      { nome: "18:1 TopFluor PE", conc: 1, mw: 1077.22 }
    ],
    functionalization: [
      { nome: "n/s", conc: "", mw: 0 },
      { nome: "DSPE-PEG-maleimide-YSA", conc: 21, mw: 4392.34 },
      { nome: "DSPE-PEG-maleimide-YSA-FITC", conc: 21, mw: 4894.79 },
      { nome: "DSPE-PEG-maleimide-antiEGFR", conc: 0.2, mw: 2941.61 },
      { nome: "DSPE-PEG-maleimide-antiCD38", conc: 0.0304, mw: 2941.61 }
    ]
  };

  // Preset ufficiali estratti dal foglio Excel (Q2:W20)
  const DEFAULT_PRESETS = [
    {
      id: "3C-",
      name: "3C-",
      note: "",
      slots: [
        { nome: "18:1 PA (DOPA)", ratio: 50 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 10 },
        { nome: "Cholesterol (powder)", ratio: 38.5 },
        { nome: "n/s", ratio: 0 },
        { nome: "DSPE-PEG-amine", ratio: 1.5 }
      ]
    },
    {
      id: "3C+",
      name: "3C+",
      note: "",
      slots: [
        { nome: "18:1 TAP (DOTAP)", ratio: 50 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 10 },
        { nome: "Cholesterol (powder)", ratio: 38.5 },
        { nome: "n/s", ratio: 0 },
        { nome: "DSPE-PEG-amine", ratio: 1.5 }
      ]
    },
    {
      id: "2CN",
      name: "2CN",
      note: "",
      slots: [
        { nome: "n/s", ratio: 0 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 60 },
        { nome: "Cholesterol (powder)", ratio: 38.5 },
        { nome: "n/s", ratio: 0 },
        { nome: "DSPE-PEG-amine", ratio: 1.5 }
      ]
    },
    {
      id: "5TAP-PC",
      name: "5TAP-PC",
      note: "",
      slots: [
        { nome: "18:1 TAP (DOTAP)", ratio: 5 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 93.5 },
        { nome: "n/s", ratio: 0 },
        { nome: "n/s", ratio: 0 },
        { nome: "DSPE-PEG-amine", ratio: 1.5 }
      ]
    },
    {
      id: "10TAP-PC",
      name: "10TAP-PC",
      note: "",
      slots: [
        { nome: "18:1 TAP (DOTAP)", ratio: 10 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 88.5 },
        { nome: "n/s", ratio: 0 },
        { nome: "n/s", ratio: 0 },
        { nome: "DSPE-PEG-amine", ratio: 1.5 }
      ]
    },
    {
      id: "Mimic1",
      name: "Mimic1",
      note: "Da verificare (somma Excel 100.09%)",
      slots: [
        { nome: "18:1 PA (DOPA)", ratio: 17.45 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 16.7 },
        { nome: "Cholesterol (powder)", ratio: 48.67 },
        { nome: "16:0 SM (d18:1/16:0)", ratio: 14.37 },
        { nome: "DSPE-PEG-amine", ratio: 2.9 }
      ]
    },
    {
      id: "Mimic1s",
      name: "Mimic1s",
      note: "",
      slots: [
        { nome: "18:1 PA (DOPA)", ratio: 17.4 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 18.1 },
        { nome: "Cholesterol (powder)", ratio: 48.6 },
        { nome: "Egg SM", ratio: 14.4 },
        { nome: "DSPE-PEG-amine", ratio: 1.5 }
      ]
    },
    {
      id: "Sph2",
      name: "Sph2",
      note: "Da verificare (somma Excel 101.50%)",
      slots: [
        { nome: "n/s", ratio: 0 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 20 },
        { nome: "Cholesterol (powder)", ratio: 40 },
        { nome: "Egg SM", ratio: 40 },
        { nome: "DSPE-PEG-amine", ratio: 1.5 }
      ]
    },
    {
      id: "Sph3",
      name: "Sph3",
      note: "Da verificare (somma Excel 100.50%)",
      slots: [
        { nome: "n/s", ratio: 0 },
        { nome: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 33 },
        { nome: "n/s", ratio: 0 },
        { nome: "Egg SM", ratio: 66 },
        { nome: "DSPE-PEG-amine", ratio: 1.5 }
      ]
    }
  ];

  // Definizione dei 7 slot (5 core + 2 extra)
  const SLOT_DEFS = [
    { key: "charged", label: "Charged", type: "lipid", isExtra: false },
    { key: "struct1", label: "Structural Lipid", type: "lipid", isExtra: false },
    { key: "sterol", label: "Sterol", type: "lipid", isExtra: false },
    { key: "struct2", label: "Structural Lipid 2", type: "lipid", isExtra: false },
    { key: "peg", label: "PEG lipid", type: "lipid", isExtra: false },
    { key: "func", label: "Functionalization *", type: "functionalization", isExtra: true },
    { key: "fluoro", label: "Fluorophore **", type: "fluorophore", isExtra: true }
  ];

  let rootEl = null;
  let catalog = null;
  let customPresets = [];
  let inventoryLipids = [];
  let activePresetId = "3C+";
  let activeTab = "calc";
  let totalLipidUg = 2400;

  // Stato dei 7 slot (inizializzato con 3C+)
  let state = [];

  /* ------------------------- Persistenza locale ------------------------- */

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function loadCatalog() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CATALOG);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.lipid) && Array.isArray(parsed.fluorophore) && Array.isArray(parsed.functionalization)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn("Catalogo formulazioni non valido, uso default:", err);
    }
    return clone(DEFAULT_CATALOG);
  }

  function saveCatalog() {
    localStorage.setItem(STORAGE_KEY_CATALOG, JSON.stringify(catalog));
  }

  function loadCustomPresets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PRESETS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (err) {
      console.warn("Preset custom non validi:", err);
    }
    return [];
  }

  function saveCustomPresets() {
    localStorage.setItem(STORAGE_KEY_PRESETS, JSON.stringify(customPresets));
  }

  function getCatalogEntry(type, nome) {
    const list = catalog[type] || [];
    return list.find((item) => item.nome === nome) || { nome: nome || "n/s", conc: "", mw: 0 };
  }

  function initDefaultState() {
    const preset = DEFAULT_PRESETS.find((p) => p.id === "3C+") || DEFAULT_PRESETS[0];
    state = SLOT_DEFS.map((def, idx) => {
      const pSlot = !def.isExtra && preset.slots[idx] ? preset.slots[idx] : { nome: "n/s", ratio: 0 };
      const entry = getCatalogEntry(def.type, pSlot.nome);
      return {
        key: def.key,
        nome: pSlot.nome,
        ratio: pSlot.ratio,
        conc: entry.conc,
        concOverridden: false
      };
    });
    activePresetId = preset.id;
  }

  /* ------------------------- Calcolo Formulazione ------------------------- */

  function computeResults() {
    const targetUg = Number(totalLipidUg);
    const validTarget = Number.isFinite(targetUg) && targetUg > 0 ? targetUg : 0;

    // 1. Calcolo base su 100 umol (solo lipidi core)
    let totalCoreRatio = 0;
    let totalCoreBaseMassUg = 0;

    const prelim = SLOT_DEFS.map((def, idx) => {
      const s = state[idx];
      const entry = getCatalogEntry(def.type, s.nome);
      const isNone = !s.nome || s.nome === "n/s";
      const ratio = isNone ? 0 : Math.max(0, Number(s.ratio) || 0);
      const mw = isNone ? 0 : Number(entry.mw) || 0;
      const baseUmol = ratio; // 100 * (ratio / 100)
      const baseMassUg = baseUmol * mw;

      if (!def.isExtra) {
        totalCoreRatio += ratio;
        totalCoreBaseMassUg += baseMassUg;
      }

      const conc = s.conc === "" || s.conc === null || s.conc === undefined ? NaN : Number(s.conc);

      return {
        def,
        state: s,
        entry,
        isNone,
        ratio,
        mw,
        baseUmol,
        baseMassUg,
        conc: Number.isFinite(conc) && conc > 0 ? conc : 0
      };
    });

    // 2. Calcolo masse, moli e volumi finali
    let totalCoreMassUg = 0;
    let totalExtraMassUg = 0;
    let totalMolsUmol = 0;
    let totalVolumeUl = 0;

    const rows = prelim.map((r) => {
      const massFrac = totalCoreBaseMassUg > 0 ? r.baseMassUg / totalCoreBaseMassUg : 0;
      const massUg = massFrac * validTarget;
      const molsUmol = r.mw > 0 ? massUg / r.mw : 0;
      const volUl = r.conc > 0 && massUg > 0 ? massUg / r.conc : 0;

      if (r.def.isExtra) totalExtraMassUg += massUg;
      else totalCoreMassUg += massUg;

      totalMolsUmol += molsUmol;
      totalVolumeUl += volUl;

      return {
        ...r,
        massFrac,
        massUg,
        molsUmol,
        volUl
      };
    });

    return {
      rows,
      totalCoreRatio,
      totalCoreMassUg,
      totalExtraMassUg,
      totalAllMassUg: totalCoreMassUg + totalExtraMassUg,
      totalMolsUmol,
      totalVolumeUl
    };
  }

  function getInventoryStockHint(lipidName) {
    if (!lipidName || lipidName === "n/s" || inventoryLipids.length === 0) return "";
    const mapped = INVENTORY_NAME_MAP[lipidName.toLowerCase()];
    if (!mapped) return "";
    const matches = inventoryLipids.filter((l) => (l.nome || "").toLowerCase() === mapped);
    if (matches.length === 0) return "";

    const concs = new Map();
    matches.forEach((m) => {
      const label = m.forma === "polvere"
        ? "polvere"
        : m.conc_mg_ml !== "" && m.conc_mg_ml !== undefined
          ? `${m.conc_mg_ml} mg/mL`
          : null;
      if (!label) return;
      const tag = `${label} (${m.stato}, ${m.posizione})`;
      if (!concs.has(tag)) concs.set(tag, (Number(m.vial) || 0));
    });

    if (concs.size === 0) return "";
    const parts = [...concs.keys()].slice(0, 2);
    return `Stock: ${parts.join(" · ")}`;
  }

  /* ------------------------- Formattazione ------------------------- */

  function fmt(n, decimals = 2) {
    const num = Number(n);
    if (!Number.isFinite(num)) return "—";
    return num.toLocaleString("it-IT", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function fmtCompact(n, maxDecimals = 2) {
    const num = Number(n);
    if (!Number.isFinite(num)) return "—";
    return num.toLocaleString("it-IT", { maximumFractionDigits: maxDecimals });
  }

  function hydrateIcons() {
    if (!rootEl) return;
    rootEl.querySelectorAll("[data-fm-icon]").forEach((el) => {
      const key = el.dataset.fmIcon;
      if (UI_ICONS[key]) el.innerHTML = UI_ICONS[key];
    });
  }

  /* ------------------------- Rendering ------------------------- */

  function renderPresetsBar() {
    if (!rootEl) return;
    const bar = rootEl.querySelector("#fm-presets-bar");
    if (!bar) return;

    const all = [
      ...DEFAULT_PRESETS.map((p) => ({ ...p, isCustom: false })),
      ...customPresets.map((p) => ({ ...p, isCustom: true }))
    ];

    bar.innerHTML = all
      .map((p) => {
        const isActive = activePresetId === p.id;
        return `
          <span class="fm-preset-chip-wrap">
            <button
              type="button"
              class="fm-preset-chip ${isActive ? "active" : ""} ${p.isCustom ? "is-custom" : ""}"
              data-fm-preset="${App.escapeHtml(p.id)}"
              title="${App.escapeHtml(p.note || `Carica preset ${p.name}`)}"
            >
              ${App.escapeHtml(p.name)}
              ${p.note ? `<span class="fm-preset-warn" aria-hidden="true">!</span>` : ""}
            </button>
            ${
              p.isCustom
                ? `<button type="button" class="fm-preset-del" data-fm-del-preset="${App.escapeHtml(p.id)}" title="Elimina preset personalizzato">×</button>`
                : ""
            }
          </span>
        `;
      })
      .join("");
  }

  function renderTableSkeleton() {
    if (!rootEl) return;
    const tbody = rootEl.querySelector("#fm-tbody");
    if (!tbody) return;

    tbody.innerHTML = SLOT_DEFS.map((def, idx) => {
      const s = state[idx];
      const options = (catalog[def.type] || [])
        .map((c) => `<option value="${App.escapeHtml(c.nome)}" ${c.nome === s.nome ? "selected" : ""}>${App.escapeHtml(c.nome)}</option>`)
        .join("");

      return `
        <tr data-slot-idx="${idx}" class="${def.isExtra ? "fm-row-extra" : ""}">
          <td>
            <div class="fm-role-label">${App.escapeHtml(def.label)}</div>
          </td>
          <td>
            <select class="form-control fm-select" data-fm-field="nome" data-idx="${idx}">
              ${options}
            </select>
            <div class="fm-stock-hint" id="fm-hint-${idx}"></div>
          </td>
          <td>
            <div class="fm-input-unit">
              <input type="number" step="0.05" min="0" max="100" class="form-control tabular" data-fm-field="ratio" data-idx="${idx}" value="${App.escapeHtml(s.ratio)}">
              <span>%</span>
            </div>
          </td>
          <td class="tabular text-small" id="fm-mw-${idx}">—</td>
          <td class="tabular text-small" id="fm-mf-${idx}">—</td>
          <td class="tabular" id="fm-mass-${idx}">—</td>
          <td class="tabular text-small" id="fm-mol-${idx}">—</td>
          <td>
            <input
              type="number"
              step="any"
              min="0"
              class="form-control tabular fm-conc-input ${s.concOverridden ? "is-modified" : ""}"
              data-fm-field="conc"
              data-idx="${idx}"
              value="${App.escapeHtml(s.conc)}"
              placeholder="—"
              title="Concentrazione reale della vial in uso"
            >
          </td>
          <td class="tabular fm-col-vol" id="fm-vol-${idx}">—</td>
        </tr>
      `;
    }).join("");
  }

  function updateCalculatedCells() {
    if (!rootEl) return;
    const res = computeResults();

    res.rows.forEach((r, idx) => {
      const mwEl = rootEl.querySelector(`#fm-mw-${idx}`);
      const mfEl = rootEl.querySelector(`#fm-mf-${idx}`);
      const massEl = rootEl.querySelector(`#fm-mass-${idx}`);
      const molEl = rootEl.querySelector(`#fm-mol-${idx}`);
      const volEl = rootEl.querySelector(`#fm-vol-${idx}`);
      const hintEl = rootEl.querySelector(`#fm-hint-${idx}`);
      const concInput = rootEl.querySelector(`[data-fm-field="conc"][data-idx="${idx}"]`);

      if (mwEl) mwEl.textContent = r.mw > 0 ? fmtCompact(r.mw, 2) : "—";
      if (mfEl) mfEl.textContent = r.massFrac > 0 ? `${fmt(r.massFrac * 100, 2)}%` : "0,00%";
      if (massEl) massEl.textContent = r.massUg > 0 ? `${fmt(r.massUg, 1)} µg` : "0,0 µg";
      if (molEl) molEl.textContent = r.molsUmol > 0 ? `${fmt(r.molsUmol, 3)} µmol` : "—";

      if (volEl) {
        if (r.massUg > 0 && r.conc <= 0) {
          volEl.innerHTML = `<span class="badge badge--esaurito" title="Inserisci la concentrazione stock">Manca conc.</span>`;
        } else if (r.volUl > 0) {
          volEl.textContent = `${fmt(r.volUl, 2)} µL`;
        } else {
          volEl.textContent = "—";
        }
      }

      if (concInput) {
        concInput.classList.toggle("is-missing", r.massUg > 0 && r.conc <= 0);
        concInput.classList.toggle("is-modified", Boolean(r.state.concOverridden));
      }

      if (hintEl) {
        const hint = r.def.type === "lipid" ? getInventoryStockHint(r.state.nome) : "";
        hintEl.textContent = hint;
      }
    });

    // Riga totali tfoot
    const tfoot = rootEl.querySelector("#fm-tfoot");
    if (tfoot) {
      const ratioOff = Math.abs(res.totalCoreRatio - 100) > 0.01;
      tfoot.innerHTML = `
        <tr class="fm-total-row">
          <td colspan="2"><strong>Totale batch</strong></td>
          <td class="tabular"><strong class="${ratioOff ? "text-warn-strong" : ""}">${fmt(res.totalCoreRatio, 2)}%</strong></td>
          <td></td>
          <td></td>
          <td class="tabular"><strong>${fmt(res.totalCoreMassUg, 1)} µg</strong>${res.totalExtraMassUg > 0 ? `<div class="cell-sub">+ ${fmt(res.totalExtraMassUg, 1)} µg extra</div>` : ""}</td>
          <td class="tabular"><strong>${fmt(res.totalMolsUmol, 3)} µmol</strong></td>
          <td></td>
          <td class="tabular fm-col-vol"><strong>${fmt(res.totalVolumeUl, 2)} µL</strong></td>
        </tr>
      `;
    }

    // KPI in alto
    const kMolar = rootEl.querySelector("#fm-kpi-molar");
    const kMass = rootEl.querySelector("#fm-kpi-mass");
    const kMassSub = rootEl.querySelector("#fm-kpi-mass-sub");
    const kMols = rootEl.querySelector("#fm-kpi-mols");
    const kVol = rootEl.querySelector("#fm-kpi-vol");
    const alertEl = rootEl.querySelector("#fm-ratio-alert");

    const ratioDiff = res.totalCoreRatio - 100;
    const isRatioOff = Math.abs(ratioDiff) > 0.01;

    if (kMolar) {
      kMolar.textContent = `${fmt(res.totalCoreRatio, 2)}%`;
      kMolar.className = `kpi-value ${isRatioOff ? "kpi-value--warn" : "kpi-value--ok"}`;
    }
    if (kMass) kMass.textContent = `${fmtCompact(res.totalAllMassUg, 1)} µg`;
    if (kMassSub) {
      kMassSub.textContent = res.totalExtraMassUg > 0
        ? `Core ${fmtCompact(res.totalCoreMassUg, 1)} + Extra ${fmtCompact(res.totalExtraMassUg, 1)} µg`
        : "Solo lipidi core";
    }
    if (kMols) kMols.textContent = `${fmt(res.totalMolsUmol, 3)} µmol`;
    if (kVol) kVol.textContent = `${fmt(res.totalVolumeUl, 2)} µL`;

    if (alertEl) {
      if (isRatioOff) {
        alertEl.hidden = false;
        const sign = ratioDiff > 0 ? `+${fmt(ratioDiff, 2)}%` : `${fmt(ratioDiff, 2)}%`;
        alertEl.innerHTML = `<strong>Attenzione:</strong> la somma dei 5 lipidi core è <strong>${fmt(res.totalCoreRatio, 2)}%</strong> (${sign} rispetto a 100%). Verifica il molar ratio prima di procedere.`;
      } else {
        alertEl.hidden = true;
      }
    }
  }

  function renderCatalogTable() {
    if (!rootEl) return;
    const tbody = rootEl.querySelector("#fm-cat-tbody");
    if (!tbody) return;

    const typeLabels = {
      lipid: { label: "Lipide", cls: "badge--neutral" },
      fluorophore: { label: "Fluoroforo", cls: "badge--info" },
      functionalization: { label: "Functionalization", cls: "badge--basso" }
    };

    const rows = [];
    ["lipid", "fluorophore", "functionalization"].forEach((type) => {
      (catalog[type] || []).forEach((item, idx) => {
        if (item.nome === "n/s") return;
        rows.push({ type, idx, item });
      });
    });

    tbody.innerHTML = rows
      .map(
        ({ type, idx, item }) => `
          <tr>
            <td><span class="badge ${typeLabels[type].cls}">${typeLabels[type].label}</span></td>
            <td class="cell-primary">${App.escapeHtml(item.nome)}</td>
            <td class="tabular">${item.conc !== "" ? `${App.escapeHtml(item.conc)} mg/mL` : `<span class="text-muted">—</span>`}</td>
            <td class="tabular">${App.escapeHtml(item.mw)}</td>
            <td>
              <button type="button" class="btn-icon btn-icon--danger" data-fm-cat-del="${type}:${idx}" title="Rimuovi voce">
                ${UI_ICONS.trash}
              </button>
            </td>
          </tr>
        `
      )
      .join("");
  }

  /* ------------------------- Azioni utente ------------------------- */

  function applyPreset(presetId) {
    const all = [...DEFAULT_PRESETS, ...customPresets];
    const preset = all.find((p) => p.id === presetId);
    if (!preset) return;

    SLOT_DEFS.forEach((def, idx) => {
      if (def.isExtra) {
        if (preset.extras && preset.extras[def.key]) {
          const ex = preset.extras[def.key];
          const entry = getCatalogEntry(def.type, ex.nome);
          state[idx] = {
            key: def.key,
            nome: ex.nome,
            ratio: ex.ratio,
            conc: ex.conc !== undefined ? ex.conc : entry.conc,
            concOverridden: false
          };
        }
        return;
      }
      const pSlot = preset.slots[idx] || { nome: "n/s", ratio: 0 };
      const entry = getCatalogEntry(def.type, pSlot.nome);
      state[idx] = {
        key: def.key,
        nome: pSlot.nome,
        ratio: pSlot.ratio,
        conc: entry.conc,
        concOverridden: false
      };
    });

    activePresetId = preset.id;
    renderPresetsBar();
    renderTableSkeleton();
    updateCalculatedCells();
    App.toast(`Caricato preset ${preset.name}.`);
  }

  function buildRecipeText() {
    const res = computeResults();
    const lines = [
      `TNH Lab — Formulazione ${activePresetId || "custom"} (${fmtCompact(totalLipidUg, 1)} µg core)`,
      `Data: ${App.formatDateIT(App.todayISO())}`,
      "---"
    ];
    res.rows.forEach((r) => {
      if (r.isNone || (r.ratio <= 0 && r.volUl <= 0)) return;
      lines.push(
        `${r.def.label}: ${r.state.nome} | ${fmt(r.ratio, 2)}% mol | ${fmt(r.massUg, 1)} µg | ${r.conc > 0 ? `${r.conc} mg/mL` : "conc. n.d."} | ${r.volUl > 0 ? `${fmt(r.volUl, 2)} µL` : "—"}`
      );
    });
    lines.push("---");
    lines.push(`Totale: ${fmt(res.totalAllMassUg, 1)} µg | ${fmt(res.totalMolsUmol, 3)} µmol | ${fmt(res.totalVolumeUl, 2)} µL`);
    return lines.join("\n");
  }

  function exportRecipeCsv() {
    const res = computeResults();
    const header = ["Ruolo", "Lipide", "Molar Ratio (%)", "MW (g/mol)", "Mass Fraction (%)", "Massa (ug)", "Moli (umol)", "Conc (mg/mL)", "Volume (uL)"];
    const escape = (v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const body = res.rows.map((r) =>
      [
        r.def.label,
        r.state.nome,
        r.ratio,
        r.mw || "",
        (r.massFrac * 100).toFixed(2),
        r.massUg.toFixed(2),
        r.molsUmol.toFixed(4),
        r.conc || "",
        r.volUl > 0 ? r.volUl.toFixed(2) : ""
      ]
        .map(escape)
        .join(",")
    );
    const totalRow = [
      "TOTALE",
      activePresetId || "custom",
      res.totalCoreRatio.toFixed(2),
      "",
      "",
      res.totalCoreMassUg.toFixed(2),
      res.totalMolsUmol.toFixed(4),
      "",
      res.totalVolumeUl.toFixed(2)
    ]
      .map(escape)
      .join(",");

    const csv = "\uFEFF" + [header.join(","), ...body, totalRow].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `tnh_formulazione_${(activePresetId || "custom").replace(/[^a-zA-Z0-9_-]/g, "_")}_${App.todayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    App.toast("Ricetta esportata in CSV.");
  }

  function openSavePresetModal() {
    App.openModal({
      title: "Salva formulazione come preset",
      size: "sm",
      bodyHtml: `
        <form id="fm-preset-form" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label class="form-label" for="fm-preset-name">Nome preset *</label>
            <input id="fm-preset-name" class="form-control" required placeholder="es. 3C-antiEGFR">
          </div>
          <div>
            <label class="form-label" for="fm-preset-note">Nota (opzionale)</label>
            <input id="fm-preset-note" class="form-control" placeholder="es. Con 0.5% antiEGFR">
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Annulla</button>
        <button type="submit" form="fm-preset-form" class="btn btn-primary">Salva preset</button>
      `,
      onOpen: (dialog) => {
        dialog?.querySelector("#fm-preset-form")?.addEventListener("submit", (e) => {
          e.preventDefault();
          const name = dialog.querySelector("#fm-preset-name")?.value.trim();
          if (!name) return;
          const note = dialog.querySelector("#fm-preset-note")?.value.trim() || "";
          const id = `custom-${Date.now()}`;
          customPresets.push({
            id,
            name,
            note,
            slots: state.slice(0, 5).map((s) => ({ nome: s.nome, ratio: Number(s.ratio) || 0 })),
            extras: {
              func: { nome: state[5].nome, ratio: Number(state[5].ratio) || 0, conc: state[5].conc },
              fluoro: { nome: state[6].nome, ratio: Number(state[6].ratio) || 0, conc: state[6].conc }
            }
          });
          saveCustomPresets();
          activePresetId = id;
          App.closeModal();
          renderPresetsBar();
          App.toast(`Preset "${name}" salvato.`);
        });
        dialog?.querySelector("#fm-preset-name")?.focus();
      }
    });
  }

  function openAddCatalogModal() {
    App.openModal({
      title: "Aggiungi voce al catalogo",
      size: "sm",
      bodyHtml: `
        <form id="fm-cat-form" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label class="form-label" for="fm-cat-type">Tipo</label>
            <select id="fm-cat-type" class="form-control">
              <option value="lipid">Lipide formulazione</option>
              <option value="fluorophore">Fluoroforo</option>
              <option value="functionalization">Functionalization</option>
            </select>
          </div>
          <div>
            <label class="form-label" for="fm-cat-name">Nome *</label>
            <input id="fm-cat-name" class="form-control" required placeholder="es. CHEMS">
          </div>
          <div class="form-grid">
            <div>
              <label class="form-label" for="fm-cat-conc">Conc. default (mg/mL)</label>
              <input id="fm-cat-conc" type="number" step="any" min="0" class="form-control tabular" placeholder="es. 10">
            </div>
            <div>
              <label class="form-label" for="fm-cat-mw">MW (g/mol) *</label>
              <input id="fm-cat-mw" type="number" step="any" min="0.01" required class="form-control tabular" placeholder="es. 486.7">
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Annulla</button>
        <button type="submit" form="fm-cat-form" class="btn btn-primary">Aggiungi</button>
      `,
      onOpen: (dialog) => {
        dialog?.querySelector("#fm-cat-form")?.addEventListener("submit", (e) => {
          e.preventDefault();
          const type = dialog.querySelector("#fm-cat-type").value;
          const nome = dialog.querySelector("#fm-cat-name").value.trim();
          const concVal = dialog.querySelector("#fm-cat-conc").value.trim();
          const mw = Number(dialog.querySelector("#fm-cat-mw").value);
          if (!nome || !Number.isFinite(mw) || mw <= 0) return;

          catalog[type].push({ nome, conc: concVal === "" ? "" : Number(concVal), mw });
          saveCatalog();
          App.closeModal();
          renderCatalogTable();
          renderTableSkeleton();
          updateCalculatedCells();
          App.toast(`Aggiunto "${nome}" al catalogo.`);
        });
      }
    });
  }

  function switchTab(tab) {
    if (!rootEl) return;
    activeTab = tab === "catalog" ? "catalog" : "calc";
    rootEl.querySelector("#fm-tab-calc-btn")?.classList.toggle("active", activeTab === "calc");
    rootEl.querySelector("#fm-tab-catalog-btn")?.classList.toggle("active", activeTab === "catalog");
    const cPanel = rootEl.querySelector("#fm-panel-calc");
    const catPanel = rootEl.querySelector("#fm-panel-catalog");
    if (cPanel) cPanel.hidden = activeTab !== "calc";
    if (catPanel) catPanel.hidden = activeTab !== "catalog";
    if (activeTab === "catalog") renderCatalogTable();
  }

  /* ------------------------- Binding Eventi ------------------------- */

  function bindEvents() {
    if (!rootEl) return;

    rootEl.querySelectorAll("[data-fm-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.fmTab));
    });

    // Peso target
    const totalInput = rootEl.querySelector("#fm-total-ug");
    totalInput?.addEventListener("input", () => {
      totalLipidUg = Number(totalInput.value) || 0;
      updateCalculatedCells();
    });

    rootEl.querySelectorAll("[data-fm-weight]").forEach((btn) => {
      btn.addEventListener("click", () => {
        totalLipidUg = Number(btn.dataset.fmWeight) || 2400;
        if (totalInput) totalInput.value = totalLipidUg;
        updateCalculatedCells();
      });
    });

    // Click preset o rimozione preset custom
    rootEl.querySelector("#fm-presets-bar")?.addEventListener("click", (e) => {
      const delBtn = e.target.closest("[data-fm-del-preset]");
      if (delBtn) {
        const id = delBtn.dataset.fmDelPreset;
        customPresets = customPresets.filter((p) => p.id !== id);
        saveCustomPresets();
        if (activePresetId === id) activePresetId = "";
        renderPresetsBar();
        App.toast("Preset rimosso.");
        return;
      }
      const chip = e.target.closest("[data-fm-preset]");
      if (chip) applyPreset(chip.dataset.fmPreset);
    });

    // Modifiche dentro la tabella calcolatore
    const tbody = rootEl.querySelector("#fm-tbody");
    tbody?.addEventListener("change", (e) => {
      const sel = e.target.closest("[data-fm-field='nome']");
      if (!sel) return;
      const idx = Number(sel.dataset.idx);
      const def = SLOT_DEFS[idx];
      const newName = sel.value;
      const entry = getCatalogEntry(def.type, newName);

      state[idx].nome = newName;
      state[idx].conc = entry.conc;
      state[idx].concOverridden = false;
      if (newName === "n/s") state[idx].ratio = 0;

      const concInput = rootEl.querySelector(`[data-fm-field="conc"][data-idx="${idx}"]`);
      const ratioInput = rootEl.querySelector(`[data-fm-field="ratio"][data-idx="${idx}"]`);
      if (concInput) concInput.value = entry.conc;
      if (ratioInput && newName === "n/s") ratioInput.value = 0;

      activePresetId = "";
      renderPresetsBar();
      updateCalculatedCells();
    });

    tbody?.addEventListener("input", (e) => {
      const field = e.target.dataset?.fmField;
      if (!field || field === "nome") return;
      const idx = Number(e.target.dataset.idx);
      if (field === "ratio") {
        state[idx].ratio = e.target.value === "" ? 0 : Number(e.target.value);
        activePresetId = "";
        renderPresetsBar();
      } else if (field === "conc") {
        const entry = getCatalogEntry(SLOT_DEFS[idx].type, state[idx].nome);
        state[idx].conc = e.target.value === "" ? "" : Number(e.target.value);
        state[idx].concOverridden = String(state[idx].conc) !== String(entry.conc);
      }
      updateCalculatedCells();
    });

    // Azioni toolbar
    rootEl.querySelector("#fm-copy-btn")?.addEventListener("click", async () => {
      const text = buildRecipeText();
      try {
        await navigator.clipboard.writeText(text);
        App.toast("Ricetta copiata negli appunti!");
      } catch {
        App.openModal({
          title: "Copia ricetta",
          bodyHtml: `<pre class="code-block">${App.escapeHtml(text)}</pre>`,
          footerHtml: `<button type="button" class="btn btn-primary" data-modal-close>Chiudi</button>`
        });
      }
    });

    rootEl.querySelector("#fm-export-btn")?.addEventListener("click", exportRecipeCsv);
    rootEl.querySelector("#fm-save-preset-btn")?.addEventListener("click", openSavePresetModal);

    // Azioni Catalogo
    rootEl.querySelector("#fm-cat-add-btn")?.addEventListener("click", openAddCatalogModal);
    rootEl.querySelector("#fm-cat-reset-btn")?.addEventListener("click", async () => {
      const ok = await App.confirmDialog({
        title: "Ripristina catalogo Excel",
        message: "Vuoi ripristinare la libreria originale di lipidi, fluorofori e funzionalizzazioni?",
        confirmLabel: "Ripristina",
        danger: true
      });
      if (!ok) return;
      catalog = clone(DEFAULT_CATALOG);
      saveCatalog();
      renderCatalogTable();
      renderTableSkeleton();
      updateCalculatedCells();
      App.toast("Catalogo ripristinato ai valori Excel.");
    });

    rootEl.querySelector("#fm-cat-tbody")?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-fm-cat-del]");
      if (!del) return;
      const [type, idxStr] = del.dataset.fmCatDel.split(":");
      const idx = Number(idxStr);
      if (!catalog[type] || !catalog[type][idx]) return;
      catalog[type].splice(idx, 1);
      saveCatalog();
      renderCatalogTable();
      renderTableSkeleton();
      updateCalculatedCells();
      App.toast("Voce rimossa dal catalogo.");
    });
  }

  /* ------------------------- Lifecycle modulo ------------------------- */

  App.registerModule("formulation", {
    async mount(container) {
      rootEl = container;
      catalog = loadCatalog();
      customPresets = loadCustomPresets();
      activeTab = "calc";
      if (state.length === 0) initDefaultState();

      hydrateIcons();
      renderPresetsBar();
      renderTableSkeleton();
      updateCalculatedCells();
      bindEvents();

      // Carica lo stock reale in background per suggerire le concentrazioni effettive in freezer
      try {
        inventoryLipids = await API.getLipids();
        updateCalculatedCells();
      } catch (err) {
        console.warn("Stock hint non disponibile:", err);
      }
    },
    unmount() {
      rootEl = null;
    }
  });
})();
