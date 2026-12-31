/* =========================================================================
   TNH Lab Hub — Modulo Inventario Lipidi (2 fogli: Inventory & Purchases)
   Pensato per azioni rapidissime: +/- vial, Apri 1 vial (1 click),
   Terminata (1 click), calcolo automatico mg chiusi e stima batch 3C.
   ========================================================================= */

(function () {
  "use strict";

  const INVENTORY_CSV_COLUMNS = [
    "id",
    "nome",
    "m_lot",
    "stato",
    "posizione",
    "mg_per_vial",
    "vial",
    "forma",
    "conc_mg_ml",
    "commenti",
    "tot_mg_chiusi"
  ];

  const PURCHASES_CSV_COLUMNS = [
    "nome",
    "tot_mg_chiusi",
    "vial_chiuse",
    "vial_aperte",
    "mass_fraction_3c",
    "estimated_3c_mg",
    "prezzo_25mg_eur",
    "nota_prezzo",
    "link_prodotto",
    "link_alt",
    "nome_completo",
    "categorie_rischio",
    "note_prodotto",
    "sds_file"
  ];

  // Icone SVG iniettate via JS per evitare che Live Server inietti script nei frammenti HTML
  const UI_ICONS = {
    add: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    import: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    export: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`
  };

  let lipids = [];
  let catalog = [];
  let activeTab = "stock"; // "stock" | "purchases"
  let rootEl = null;

  /* ------------------------- Helper calcolo & formattazione ------------------------- */

  function hydrateIcons() {
    if (!rootEl) return;
    rootEl.querySelectorAll("[data-inv-icon]").forEach((el) => {
      const key = el.dataset.invIcon;
      if (UI_ICONS[key]) el.innerHTML = UI_ICONS[key];
    });
  }

  function calcClosedMg(row) {
    if (!row || row.stato !== "chiuso") return 0;
    const mg = Number(row.mg_per_vial);
    const v = Number(row.vial);
    if (!Number.isFinite(mg) || !Number.isFinite(v) || mg <= 0 || v <= 0) return 0;
    return Number((mg * v).toFixed(2));
  }

  function formatNumber(n, decimals = 1) {
    const num = Number(n);
    if (!Number.isFinite(num)) return "—";
    if (Number.isInteger(num)) return num.toLocaleString("it-IT");
    return num.toLocaleString("it-IT", { maximumFractionDigits: decimals });
  }

  function formatEuro(val) {
    if (val === "" || val === null || val === undefined) return "—";
    const num = Number(val);
    if (!Number.isFinite(num)) return "—";
    return num.toLocaleString("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
  }

  function getAllKnownLipidNames() {
    const map = new Map();
    catalog.forEach((c) => {
      if (c.nome) map.set(c.nome.toLowerCase(), c.nome);
    });
    lipids.forEach((l) => {
      if (l.nome && !map.has(l.nome.toLowerCase())) map.set(l.nome.toLowerCase(), l.nome);
    });
    return [...map.values()].sort((a, b) => a.localeCompare(b, "it"));
  }

  function buildPurchasesSummary() {
    const byKey = new Map();

    // Partiamo dai lipidi nel catalogo così anche quelli esauriti restano visibili
    catalog.forEach((c) => {
      const key = c.nome.toLowerCase();
      byKey.set(key, {
        nome: c.nome,
        tot_mg_chiusi: 0,
        vial_chiuse: 0,
        vial_aperte: 0,
        mass_fraction_3c: Number(c.mass_fraction_3c) || 0,
        prezzo_25mg_eur: c.prezzo_25mg_eur,
        nota_prezzo: c.nota_prezzo || "",
        link_prodotto: c.link_prodotto || "",
        link_alt: c.link_alt || "",
        nome_completo: c.nome_completo || "",
        categorie_rischio: Array.isArray(c.categorie_rischio) ? c.categorie_rischio : [],
        note_prodotto: c.note_prodotto || "",
        sds_file: c.sds_file || ""
      });
    });

    lipids.forEach((row) => {
      const key = (row.nome || "").toLowerCase();
      if (!key) return;
      if (!byKey.has(key)) {
        byKey.set(key, {
          nome: row.nome,
          tot_mg_chiusi: 0,
          vial_chiuse: 0,
          vial_aperte: 0,
          mass_fraction_3c: 0,
          prezzo_25mg_eur: "",
          nota_prezzo: "",
          link_prodotto: "",
          link_alt: "",
          nome_completo: "",
          categorie_rischio: [],
          note_prodotto: "",
          sds_file: ""
        });
      }
      const entry = byKey.get(key);
      const v = Number(row.vial) || 0;
      if (row.stato === "chiuso") {
        entry.vial_chiuse += v;
        entry.tot_mg_chiusi += calcClosedMg(row);
      } else {
        entry.vial_aperte += v;
      }
    });

    const summary = [...byKey.values()].map((item) => {
      const mf = Number(item.mass_fraction_3c) || 0;
      const est = mf > 0 ? (item.tot_mg_chiusi / mf) * 100 : null;
      return {
        ...item,
        tot_mg_chiusi: Number(item.tot_mg_chiusi.toFixed(2)),
        estimated_3c_mg: est !== null ? Number(est.toFixed(1)) : null
      };
    });

    summary.sort((a, b) => a.nome.localeCompare(b.nome, "it"));

    // Determina il componente collo di bottiglia per la formulazione 3C
    const c3Items = summary.filter((s) => s.mass_fraction_3c > 0);
    let bottleneck = null;
    if (c3Items.length > 0) {
      bottleneck = c3Items.reduce((min, cur) => (cur.estimated_3c_mg < min.estimated_3c_mg ? cur : min), c3Items[0]);
    }

    return { summary, bottleneck };
  }

  /* ------------------------- Export / Import CSV ------------------------- */

  function escapeCsvCell(value) {
    const str = value === null || value === undefined ? "" : String(value);
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function downloadCsv(filename, columns, rows) {
    const header = columns.join(",");
    const body = rows.map((r) => columns.map((c) => escapeCsvCell(r[c])).join(","));
    const csv = "\uFEFF" + [header, ...body].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function parseCsvText(rawText) {
    const text = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const firstLine = text.split("\n").find((l) => l.trim().length > 0) || "";
    const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";

    const rows = [];
    let current = "";
    let row = [];
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (ch === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        row.push(current.trim());
        current = "";
      } else if (ch === "\n" && !inQuotes) {
        row.push(current.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        current = "";
      } else {
        current += ch;
      }
    }
    if (current.length > 0 || row.length > 0) {
      row.push(current.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
    }
    if (rows.length < 2) throw new Error("Il CSV deve avere intestazione e almeno una riga dati.");

    const rawHeaders = rows[0].map((h) => h.toLowerCase().trim());
    // Mappa compatibile anche con le vecchie colonne Excel
    const headerAlias = {
      "nome": "nome",
      "nome_comune": "nome",
      "m-lot": "m_lot",
      "m_lot": "m_lot",
      "lotto": "m_lot",
      "stato": "stato",
      "posizione": "posizione",
      "quantità/vial": "mg_per_vial",
      "quantitá/vial": "mg_per_vial",
      "mg_per_vial": "mg_per_vial",
      "vial": "vial",
      "forma": "forma",
      "concentrazione (mg/ml)": "conc_mg_ml",
      "conc_mg_ml": "conc_mg_ml",
      "commenti": "commenti",
      "id": "id"
    };

    const mappedHeaders = rawHeaders.map((h) => headerAlias[h] || h);
    const dataRows = rows.slice(1).map((cols) => {
      const obj = {};
      mappedHeaders.forEach((h, i) => {
        obj[h] = cols[i] !== undefined ? cols[i] : "";
      });
      return obj;
    });

    return { headers: mappedHeaders, dataRows, delimiter };
  }

  /* ----------------------- Filtraggio & Rendering ----------------------- */

  function getFilteredStock() {
    if (!rootEl) return [];
    const q = (rootEl.querySelector("#inv-search")?.value || "").trim().toLowerCase();
    const stato = rootEl.querySelector("#inv-filter-stato")?.value || "";
    const pos = rootEl.querySelector("#inv-filter-pos")?.value || "";
    const forma = rootEl.querySelector("#inv-filter-forma")?.value || "";

    return lipids
      .filter((row) => {
        if (stato && row.stato !== stato) return false;
        if (pos && row.posizione !== pos) return false;
        if (forma && row.forma !== forma) return false;
        if (q) {
          const hay = [row.nome, row.m_lot, row.posizione, row.commenti, row.forma].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.nome || "").localeCompare(b.nome || "", "it", { sensitivity: "base" }));
  }

  function updateKpis() {
    if (!rootEl) return;
    const closedVials = lipids.filter((l) => l.stato === "chiuso").reduce((s, l) => s + (Number(l.vial) || 0), 0);
    const openedVials = lipids.filter((l) => l.stato === "aperto").reduce((s, l) => s + (Number(l.vial) || 0), 0);
    const { bottleneck } = buildPurchasesSummary();

    const rowsEl = rootEl.querySelector("#inv-kpi-rows");
    const closedEl = rootEl.querySelector("#inv-kpi-closed");
    const openedEl = rootEl.querySelector("#inv-kpi-opened");
    const c3El = rootEl.querySelector("#inv-kpi-3c");
    const c3SubEl = rootEl.querySelector("#inv-kpi-3c-sub");

    if (rowsEl) rowsEl.textContent = lipids.length;
    if (closedEl) closedEl.textContent = closedVials;
    if (openedEl) openedEl.textContent = openedVials;
    if (c3El) c3El.textContent = bottleneck ? `${formatNumber(bottleneck.estimated_3c_mg, 0)} mg` : "—";
    if (c3SubEl) c3SubEl.textContent = bottleneck ? `Limite: ${bottleneck.nome}` : "";

    const activeStato = rootEl.querySelector("#inv-filter-stato")?.value || "";
    rootEl.querySelectorAll(".kpi-card[data-inv-kpi]").forEach((card) => {
      const k = card.dataset.invKpi;
      const isActive =
        (k === "purchases" && activeTab === "purchases") ||
        (activeTab === "stock" && k === "all" && !activeStato) ||
        (activeTab === "stock" && k === activeStato);
      card.classList.toggle("active", isActive);
    });
  }

  function renderStockTable() {
    if (!rootEl) return;
    const tbody = rootEl.querySelector("#inv-tbody");
    const countLabel = rootEl.querySelector("#inv-count-label");
    const filtered = getFilteredStock();

    if (countLabel) {
      countLabel.textContent = `${filtered.length} di ${lipids.length} righe visualizzate`;
    }
    if (!tbody) return;

    const canQuick = Auth.can.canAdjustStock();
    const canEdit = Auth.can.canEditRow();
    const canDelete = Auth.can.canDeleteRow();

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="10">
            <div class="empty-state">
              <p>Nessuna vial trovata con i filtri attuali.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map((row) => {
        const isClosed = row.stato === "chiuso";
        const totMg = calcClosedMg(row);
        const formaLabel =
          row.forma === "polvere"
            ? `<span class="badge badge--neutral">Polvere</span>`
            : row.forma === "soluzione"
              ? `<span class="badge badge--info">Soluzione${row.conc_mg_ml !== "" ? ` · ${App.escapeHtml(row.conc_mg_ml)} mg/mL` : ""}</span>`
              : `<span class="text-muted">—</span>`;

        return `
          <tr data-id="${App.escapeHtml(row.id)}">
            <td>
              <div class="cell-primary">${App.escapeHtml(row.nome)}</div>
            </td>
            <td class="mono text-small">${App.escapeHtml(row.m_lot || "—")}</td>
            <td>
              <span class="badge ${isClosed ? "badge--ok" : "badge--basso"}">
                <span class="badge-dot"></span>
                ${isClosed ? "chiuso" : "aperto"}
              </span>
            </td>
            <td>
              <span class="badge ${row.posizione === "chimico" ? "badge--pos-chimico" : "badge--pos-backup"}">
                ${App.escapeHtml(row.posizione === "chimico" ? "Chimico" : "Backup")}
              </span>
            </td>
            <td class="tabular">${row.mg_per_vial !== "" ? `${App.escapeHtml(formatNumber(row.mg_per_vial, 1))} mg` : `<span class="text-muted">—</span>`}</td>
            <td>
              ${
                canQuick
                  ? `
                    <div class="qty-control">
                      <button type="button" class="btn-qty" data-action="dec" title="Rimuovi 1 vial" ${Number(row.vial) <= 0 ? "disabled" : ""}>−</button>
                      <span class="qty-value" style="min-width:28px;">${App.escapeHtml(row.vial)}</span>
                      <button type="button" class="btn-qty" data-action="inc" title="Aggiungi 1 vial">+</button>
                    </div>
                  `
                  : `<span class="tabular" style="font-weight:600;">${App.escapeHtml(row.vial)}</span>`
              }
            </td>
            <td>${formaLabel}</td>
            <td class="tabular" style="font-weight:${totMg > 0 ? "700" : "400"};">
              ${isClosed && totMg > 0 ? `${App.escapeHtml(formatNumber(totMg, 1))} mg` : `<span class="text-muted">—</span>`}
            </td>
            <td class="text-small text-muted" style="max-width:200px;">${App.escapeHtml(row.commenti || "—")}</td>
            <td>
              <div class="row-actions">
                ${
                  canQuick && isClosed && Number(row.vial) > 0
                    ? `<button type="button" class="btn btn-secondary btn-xs" data-action="open-vial" title="Scala 1 vial chiusa e segnala come aperta">Apri 1 vial</button>`
                    : ""
                }
                ${
                  canQuick && !isClosed
                    ? `<button type="button" class="btn btn-ghost btn-xs" data-action="finish-vial" style="color:var(--color-danger);" title="Segna 1 vial aperta come terminata">Terminata</button>`
                    : ""
                }
                ${
                  canEdit
                    ? `<button type="button" class="btn-icon" data-action="edit" title="Modifica riga">${UI_ICONS.edit}</button>`
                    : ""
                }
                ${
                  canDelete
                    ? `<button type="button" class="btn-icon btn-icon--danger" data-action="delete" title="Elimina riga">${UI_ICONS.trash}</button>`
                    : ""
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderPurchasesTable() {
    if (!rootEl) return;
    const tbody = rootEl.querySelector("#inv-pur-tbody");
    const countLabel = rootEl.querySelector("#inv-pur-count-label");
    const callout = rootEl.querySelector("#inv-3c-callout");
    const actionsTh = rootEl.querySelector("#inv-pur-actions-th");
    const canEdit = Auth.can.canEditRow();

    if (actionsTh) actionsTh.hidden = !canEdit;

    const { summary, bottleneck } = buildPurchasesSummary();

    if (callout) {
      if (bottleneck) {
        callout.hidden = false;
        callout.innerHTML = `
          <strong>Stima formulazione 3C:</strong> al momento puoi preparare circa
          <strong>${App.escapeHtml(formatNumber(bottleneck.estimated_3c_mg, 0))} mg</strong> di formulazione 3C
          (componente limitante: <strong>${App.escapeHtml(bottleneck.nome)}</strong>,
          ${App.escapeHtml(formatNumber(bottleneck.tot_mg_chiusi, 1))} mg chiusi al ${App.escapeHtml(formatNumber(bottleneck.mass_fraction_3c, 1))}% massa).
        `;
      } else {
        callout.hidden = true;
      }
    }

    const q = (rootEl.querySelector("#inv-pur-search")?.value || "").trim().toLowerCase();
    const filter = rootEl.querySelector("#inv-pur-filter")?.value || "";

    const filtered = summary.filter((item) => {
      if (q && !item.nome.toLowerCase().includes(q)) return false;
      if (filter === "3c" && !(item.mass_fraction_3c > 0)) return false;
      if (filter === "empty" && item.tot_mg_chiusi > 0) return false;
      return true;
    });

    if (countLabel) {
      countLabel.textContent = `${filtered.length} di ${summary.length} lipidi`;
    }
    if (!tbody) return;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${canEdit ? 9 : 8}" class="empty-state">Nessun lipide trovato.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((item) => {
        const isBottleneck = bottleneck && item.nome === bottleneck.nome;
        const mgClass = item.tot_mg_chiusi <= 0 ? "badge--esaurito" : isBottleneck ? "badge--basso" : "badge--ok";

        const linksHtml = [
          item.link_prodotto
            ? `<a href="${App.escapeHtml(item.link_prodotto)}" target="_blank" rel="noopener" class="inv-link">Avanti / Shop</a>`
            : "",
          item.link_alt
            ? `<a href="${App.escapeHtml(item.link_alt)}" target="_blank" rel="noopener" class="inv-link inv-link--alt">Alt</a>`
            : ""
        ]
          .filter(Boolean)
          .join(" · ");

        const hasSdsData = Boolean(
          item.nome_completo ||
            (Array.isArray(item.categorie_rischio) && item.categorie_rischio.length > 0) ||
            item.note_prodotto ||
            item.sds_file
        );

        return `
          <tr data-nome="${App.escapeHtml(item.nome)}">
            <td>
              <button
                type="button"
                class="lipid-info-trigger ${hasSdsData ? "has-sds" : ""}"
                data-sds-trigger="${App.escapeHtml(item.nome)}"
                aria-haspopup="true"
                title="Passa il cursore per aprire la scheda prodotto"
              >
                <span class="cell-primary">${App.escapeHtml(item.nome)}</span>
                <span class="lipid-info-dot" aria-hidden="true">${item.sds_file ? "SDS" : "i"}</span>
              </button>
              ${isBottleneck ? `<div class="cell-sub" style="color:var(--color-warn);font-weight:600;">Limite attuale 3C</div>` : ""}
            </td>
            <td>
              <span class="badge ${mgClass} tabular">
                <span class="badge-dot"></span>
                ${App.escapeHtml(formatNumber(item.tot_mg_chiusi, 1))} mg
              </span>
            </td>
            <td class="tabular">${App.escapeHtml(item.vial_chiuse)}</td>
            <td class="tabular text-muted">${App.escapeHtml(item.vial_aperte)}</td>
            <td class="tabular">${item.mass_fraction_3c > 0 ? `${App.escapeHtml(formatNumber(item.mass_fraction_3c, 1))}%` : `<span class="text-muted">—</span>`}</td>
            <td class="tabular" style="font-weight:${isBottleneck ? "700" : "500"};">
              ${item.estimated_3c_mg !== null ? `${App.escapeHtml(formatNumber(item.estimated_3c_mg, 0))} mg` : `<span class="text-muted">—</span>`}
            </td>
            <td class="tabular">
              <div>${App.escapeHtml(formatEuro(item.prezzo_25mg_eur))}</div>
              ${item.nota_prezzo ? `<div class="cell-sub">${App.escapeHtml(item.nota_prezzo)}</div>` : ""}
            </td>
            <td>${linksHtml || `<span class="text-muted">—</span>`}</td>
            ${
              canEdit
                ? `<td><button type="button" class="btn-icon" data-pur-action="edit" title="Modifica link, prezzo o % 3C">${UI_ICONS.edit}</button></td>`
                : ""
            }
          </tr>
        `;
      })
      .join("");
  }

  function switchTab(tab) {
    if (!rootEl) return;
    activeTab = tab === "purchases" ? "purchases" : "stock";

    const stockBtn = rootEl.querySelector("#inv-tab-stock-btn");
    const purBtn = rootEl.querySelector("#inv-tab-purchases-btn");
    const stockPanel = rootEl.querySelector("#inv-panel-stock");
    const purPanel = rootEl.querySelector("#inv-panel-purchases");
    const importBtn = rootEl.querySelector("#inv-import-btn");
    const addBtn = rootEl.querySelector("#inv-add-btn");

    if (stockBtn) {
      stockBtn.classList.toggle("active", activeTab === "stock");
      stockBtn.setAttribute("aria-selected", String(activeTab === "stock"));
    }
    if (purBtn) {
      purBtn.classList.toggle("active", activeTab === "purchases");
      purBtn.setAttribute("aria-selected", String(activeTab === "purchases"));
    }
    if (stockPanel) stockPanel.hidden = activeTab !== "stock";
    if (purPanel) purPanel.hidden = activeTab !== "purchases";
    if (importBtn) importBtn.hidden = activeTab !== "stock" || !Auth.can.canImportCsv();
    if (addBtn) addBtn.hidden = activeTab !== "stock" || !Auth.can.canAddLipid();

    updateKpis();
  }

  /* ----------------------- Modali Rapide ----------------------- */

  function openVialDestinationModal(row) {
    App.openModal({
      title: `Apri 1 vial di ${row.nome}`,
      size: "sm",
      bodyHtml: `
        <p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:14px;">
          Lotto <code class="mono">${App.escapeHtml(row.m_lot || "—")}</code> · Verrà scalata 1 vial da <strong>chiuso</strong> (${App.escapeHtml(row.posizione)}) e aggiunta a <strong>aperto</strong>.
        </p>
        <div class="form-label">Dove sposti la vial aperta? (-20 °C)</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px;">
          <button type="button" class="btn btn-primary" data-dest-pos="chimico">Freezer Chimico</button>
          <button type="button" class="btn btn-secondary" data-dest-pos="backup">Freezer Backup</button>
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-ghost" data-modal-close>Annulla</button>`,
      onOpen: (dialog) => {
        if (!dialog) return;
        dialog.querySelectorAll("[data-dest-pos]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const dest = btn.dataset.destPos;
            btn.disabled = true;
            try {
              await API.openOneVial(row.id, dest);
              App.closeModal();
              App.toast(`1 vial di ${row.nome} aperta (${dest}).`);
              await refreshData();
            } catch (err) {
              App.toast(err.message, "error");
              btn.disabled = false;
            }
          });
        });
      }
    });
  }

  function openLipidFormModal(existing = null) {
    const isEdit = Boolean(existing);
    const data = existing || {
      nome: "",
      m_lot: "",
      stato: "chiuso",
      posizione: "backup",
      mg_per_vial: 25,
      vial: 1,
      forma: "soluzione",
      conc_mg_ml: 25,
      commenti: ""
    };

    const datalistOpts = getAllKnownLipidNames()
      .map((n) => `<option value="${App.escapeHtml(n)}"></option>`)
      .join("");

    App.openModal({
      title: isEdit ? `Modifica — ${data.nome}` : "Aggiungi vial lipide",
      bodyHtml: `
        <form id="lipid-form" class="form-grid">
          <div>
            <label class="form-label" for="lf-nome">Nome lipide *</label>
            <input id="lf-nome" list="lf-nome-list" class="form-control" required value="${App.escapeHtml(data.nome)}" placeholder="es. DOPC, CHOL, SM...">
            <datalist id="lf-nome-list">${datalistOpts}</datalist>
          </div>
          <div>
            <label class="form-label" for="lf-mlot">M-LOT</label>
            <input id="lf-mlot" class="form-control mono" value="${App.escapeHtml(data.m_lot)}" placeholder="es. 5662CNC342">
          </div>
          <div>
            <label class="form-label" for="lf-stato">Stato *</label>
            <select id="lf-stato" class="form-control">
              <option value="chiuso" ${data.stato === "chiuso" ? "selected" : ""}>Chiuso</option>
              <option value="aperto" ${data.stato === "aperto" ? "selected" : ""}>Aperto</option>
            </select>
          </div>
          <div>
            <label class="form-label" for="lf-pos">Posizione (-20 °C) *</label>
            <select id="lf-pos" class="form-control">
              <option value="chimico" ${data.posizione === "chimico" ? "selected" : ""}>Chimico</option>
              <option value="backup" ${data.posizione === "backup" ? "selected" : ""}>Backup</option>
            </select>
          </div>
          <div>
            <label class="form-label" for="lf-vial">Numero vial *</label>
            <input id="lf-vial" type="number" step="1" min="1" required class="form-control tabular" value="${App.escapeHtml(data.vial)}">
          </div>
          <div>
            <label class="form-label" for="lf-mg">mg per vial (opzionale se aperta)</label>
            <input id="lf-mg" type="number" step="any" min="0" class="form-control tabular" value="${App.escapeHtml(data.mg_per_vial)}" placeholder="es. 25, 100, 500">
          </div>
          <div>
            <label class="form-label" for="lf-forma">Forma</label>
            <select id="lf-forma" class="form-control">
              <option value="soluzione" ${data.forma === "soluzione" ? "selected" : ""}>Soluzione</option>
              <option value="polvere" ${data.forma === "polvere" ? "selected" : ""}>Polvere</option>
              <option value="" ${data.forma === "" ? "selected" : ""}>Non specificato</option>
            </select>
          </div>
          <div id="lf-conc-wrap" ${data.forma === "polvere" ? "hidden" : ""}>
            <label class="form-label" for="lf-conc">Concentrazione (mg/mL)</label>
            <input id="lf-conc" type="number" step="any" min="0" class="form-control tabular" value="${App.escapeHtml(data.conc_mg_ml)}" placeholder="es. 10 o 25">
          </div>
          <div class="form-field-full">
            <label class="form-label" for="lf-commenti">Commenti (es. solvente, old/new)</label>
            <input id="lf-commenti" class="form-control" value="${App.escapeHtml(data.commenti)}" placeholder="es. chloroform, in toluene, new...">
          </div>
        </form>
        <p id="lf-error" class="form-error" style="margin-top:12px;" hidden></p>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Annulla</button>
        <button type="submit" form="lipid-form" class="btn btn-primary" id="lf-save-btn">
          ${isEdit ? "Salva modifiche" : "Salva vial"}
        </button>
      `,
      onOpen: (dialog) => {
        if (!dialog) return;
        const formaSel = dialog.querySelector("#lf-forma");
        const concWrap = dialog.querySelector("#lf-conc-wrap");
        const concInput = dialog.querySelector("#lf-conc");
        if (formaSel && concWrap) {
          formaSel.addEventListener("change", () => {
            const isPowder = formaSel.value === "polvere";
            concWrap.hidden = isPowder;
            if (isPowder && concInput) concInput.value = "";
          });
        }

        const form = dialog.querySelector("#lipid-form");
        const errEl = dialog.querySelector("#lf-error");
        const saveBtn = dialog.querySelector("#lf-save-btn");
        if (!form) return;

        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          if (errEl) errEl.hidden = true;
          if (saveBtn) saveBtn.disabled = true;

          const val = (sel) => {
            const el = dialog.querySelector(sel);
            return el ? el.value : "";
          };

          const payload = {
            nome: val("#lf-nome").trim(),
            m_lot: val("#lf-mlot").trim(),
            stato: val("#lf-stato"),
            posizione: val("#lf-pos"),
            vial: Number(val("#lf-vial")),
            mg_per_vial: val("#lf-mg").trim() === "" ? "" : Number(val("#lf-mg")),
            forma: val("#lf-forma"),
            conc_mg_ml: val("#lf-forma") === "polvere" || val("#lf-conc").trim() === "" ? "" : Number(val("#lf-conc")),
            commenti: val("#lf-commenti").trim()
          };

          try {
            if (isEdit) {
              await API.updateLipid(existing.id, payload);
              App.toast(`Riga aggiornata: ${payload.nome}.`);
            } else {
              await API.createLipid(payload);
              resetFilters();
              switchTab("stock");
              App.toast(`Aggiunte ${payload.vial} vial di ${payload.nome}.`);
            }
            App.closeModal();
            await refreshData();
          } catch (err) {
            if (errEl) {
              errEl.textContent = err.message;
              errEl.hidden = false;
            } else {
              App.toast(err.message, "error");
            }
            if (saveBtn) saveBtn.disabled = false;
          }
        });

        dialog.querySelector("#lf-nome")?.focus();
      }
    });
  }

  /* ------------------- Nuvoletta / Scheda prodotto SDS ------------------- */

  let popoverEl = null;
  let popoverHideTimer = null;
  let activePopoverName = null;

  function ensurePopoverEl() {
    if (popoverEl && document.body.contains(popoverEl)) return popoverEl;
    popoverEl = document.createElement("div");
    popoverEl.id = "inv-sds-popover";
    popoverEl.className = "sds-popover";
    popoverEl.setAttribute("role", "tooltip");
    popoverEl.hidden = true;
    document.body.appendChild(popoverEl);

    popoverEl.addEventListener("mouseenter", cancelPopoverHide);
    popoverEl.addEventListener("mouseleave", schedulePopoverHide);
    return popoverEl;
  }

  function cancelPopoverHide() {
    if (popoverHideTimer) {
      clearTimeout(popoverHideTimer);
      popoverHideTimer = null;
    }
  }

  function schedulePopoverHide() {
    cancelPopoverHide();
    popoverHideTimer = setTimeout(() => {
      hideProductPopover();
    }, 180);
  }

  function hideProductPopover() {
    cancelPopoverHide();
    activePopoverName = null;
    if (popoverEl) popoverEl.hidden = true;
  }

  function showProductPopover(anchorEl, item) {
    if (!anchorEl || !item) return;
    cancelPopoverHide();
    const pop = ensurePopoverEl();
    activePopoverName = item.nome;

    const risks = Array.isArray(item.categorie_rischio) ? item.categorie_rischio : [];
    const riskHtml =
      risks.length > 0
        ? risks
            .map((r) => {
              const lower = r.toLowerCase();
              const cls = lower.includes("nessun") || lower.includes("non peric")
                ? "badge--ok"
                : lower.includes("infiam") || lower.includes("tossic") || lower.includes("corros") || lower.includes("cancer")
                  ? "badge--esaurito"
                  : "badge--basso";
              return `<span class="badge ${cls}">${App.escapeHtml(r)}</span>`;
            })
            .join("")
        : `<span class="text-small text-muted">Da estrarre da SDS</span>`;

    const rawSds = String(item.sds_file || "").trim();
    const sdsHref = rawSds
      ? /^https?:\/\//i.test(rawSds)
        ? rawSds
        : `assets/sds/${rawSds.replace(/^(\.\/)?assets\/sds\//i, "")}`
      : "";

    const sdsLinkHtml = sdsHref
      ? `<a href="${App.escapeHtml(sdsHref)}" target="_blank" rel="noopener" class="btn btn-primary btn-xs sds-open-btn">Apri PDF SDS ↗</a>`
      : `<span class="text-small text-muted">Nessun PDF collegato (<code>assets/sds/</code>)</span>`;

    pop.innerHTML = `
      <div class="sds-popover-header">
        <div>
          <div class="sds-popover-title">${App.escapeHtml(item.nome)}</div>
          <div class="sds-popover-fullname">${
            item.nome_completo
              ? App.escapeHtml(item.nome_completo)
              : `<span class="text-muted">Nome completo da compilare da SDS</span>`
          }</div>
        </div>
        ${
          Auth.can.canEditRow()
            ? `<button type="button" class="btn-icon sds-edit-btn" title="Modifica scheda prodotto">${UI_ICONS.edit}</button>`
            : ""
        }
      </div>

      <div class="sds-popover-section">
        <div class="sds-popover-label">Categorie di rischio</div>
        <div class="sds-risk-list">${riskHtml}</div>
      </div>

      <div class="sds-popover-section">
        <div class="sds-popover-label">Commenti prodotto</div>
        <div class="sds-popover-notes">${
          item.note_prodotto
            ? App.escapeHtml(item.note_prodotto)
            : `<span class="text-muted">Nessuna nota aggiunta.</span>`
        }</div>
      </div>

      <div class="sds-popover-footer">
        ${sdsLinkHtml}
      </div>
    `;

    const editBtn = pop.querySelector(".sds-edit-btn");
    if (editBtn) {
      editBtn.addEventListener("click", () => {
        hideProductPopover();
        openCatalogEditModal(item);
      });
    }

    pop.hidden = false;

    // Posizionamento intelligente dentro la viewport
    const rect = anchorEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    const margin = 10;
    let left = rect.right + 10;
    if (left + popRect.width > window.innerWidth - margin) {
      left = Math.max(margin, rect.left);
    }
    let top = rect.top - 8;
    if (top + popRect.height > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - popRect.height - margin);
    }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function openCatalogEditModal(item) {
    const risksValue = Array.isArray(item.categorie_rischio) ? item.categorie_rischio.join(", ") : "";
    App.openModal({
      title: `Scheda prodotto & Acquisto — ${item.nome}`,
      bodyHtml: `
        <form id="pur-form" style="display:flex;flex-direction:column;gap:14px;">
          <div class="form-grid">
            <div>
              <label class="form-label" for="pf-mf">% massa in 3C</label>
              <input id="pf-mf" type="number" step="0.1" min="0" max="100" class="form-control tabular" value="${App.escapeHtml(item.mass_fraction_3c || 0)}">
            </div>
            <div>
              <label class="form-label" for="pf-price">Prezzo / 25 mg (€)</label>
              <input id="pf-price" type="number" step="any" min="0" class="form-control tabular" value="${App.escapeHtml(item.prezzo_25mg_eur ?? "")}">
            </div>
          </div>
          <div>
            <label class="form-label" for="pf-price-note">Nota prezzo (es. riferimento 100 mg)</label>
            <input id="pf-price-note" class="form-control" value="${App.escapeHtml(item.nota_prezzo || "")}">
          </div>
          <div class="form-grid">
            <div>
              <label class="form-label" for="pf-link">Link prodotto principale</label>
              <input id="pf-link" type="url" class="form-control" value="${App.escapeHtml(item.link_prodotto || "")}" placeholder="https://avantiresearch.com/...">
            </div>
            <div>
              <label class="form-label" for="pf-link-alt">Link secondario (opzionale)</label>
              <input id="pf-link-alt" type="url" class="form-control" value="${App.escapeHtml(item.link_alt || "")}" placeholder="https://www.sigmaaldrich.com/...">
            </div>
          </div>

          <div style="border-top:1px solid var(--color-border);padding-top:12px;">
            <div class="form-label" style="color:var(--color-primary);margin-bottom:8px;">Scheda Prodotto / SDS (mostrata al passaggio del mouse)</div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div>
                <label class="form-label" for="pf-fullname">Nome chimico completo</label>
                <input id="pf-fullname" class="form-control" value="${App.escapeHtml(item.nome_completo || "")}" placeholder="es. Cholesterol">
              </div>
              <div>
                <label class="form-label" for="pf-risks">Categorie di rischio (separate da virgola)</label>
                <input id="pf-risks" class="form-control" value="${App.escapeHtml(risksValue)}" placeholder="es. Non pericoloso, oppure Irritante, Infiammabile">
              </div>
              <div>
                <label class="form-label" for="pf-notes">Commenti sul prodotto</label>
                <textarea id="pf-notes" class="form-control" placeholder="Note di manipolazione, solventi consigliati, precauzioni...">${App.escapeHtml(item.note_prodotto || "")}</textarea>
              </div>
              <div>
                <label class="form-label" for="pf-sds">Percorso file SDS</label>
                <input id="pf-sds" class="form-control mono" value="${App.escapeHtml(item.sds_file || "")}" placeholder="./assets/sds/${App.escapeHtml(item.nome.replace(/[^a-zA-Z0-9-]+/g, "_"))}.pdf">
                <div class="form-hint">Carica il PDF in <code>assets/sds/</code> e inserisci il percorso relativo qui (o un URL esterno).</div>
              </div>
            </div>
          </div>
          <p id="pf-error" class="form-error" hidden></p>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Annulla</button>
        <button type="submit" form="pur-form" class="btn btn-primary" id="pf-save-btn">Salva scheda</button>
      `,
      onOpen: (dialog) => {
        if (!dialog) return;
        const form = dialog.querySelector("#pur-form");
        const saveBtn = dialog.querySelector("#pf-save-btn");
        const errEl = dialog.querySelector("#pf-error");
        form?.addEventListener("submit", async (e) => {
          e.preventDefault();
          if (errEl) errEl.hidden = true;
          if (saveBtn) saveBtn.disabled = true;
          try {
            await API.saveLipidCatalogItem({
              nome: item.nome,
              mass_fraction_3c: dialog.querySelector("#pf-mf")?.value ?? 0,
              prezzo_25mg_eur: dialog.querySelector("#pf-price")?.value ?? "",
              nota_prezzo: dialog.querySelector("#pf-price-note")?.value.trim() || "",
              link_prodotto: dialog.querySelector("#pf-link")?.value.trim() || "",
              link_alt: dialog.querySelector("#pf-link-alt")?.value.trim() || "",
              nome_completo: dialog.querySelector("#pf-fullname")?.value.trim() || "",
              categorie_rischio: dialog.querySelector("#pf-risks")?.value.trim() || "",
              note_prodotto: dialog.querySelector("#pf-notes")?.value.trim() || "",
              sds_file: dialog.querySelector("#pf-sds")?.value.trim() || ""
            });
            App.closeModal();
            App.toast(`Scheda aggiornata per ${item.nome}.`);
            await refreshData();
          } catch (err) {
            if (errEl) {
              errEl.textContent = err.message;
              errEl.hidden = false;
            }
            if (saveBtn) saveBtn.disabled = false;
          }
        });
      }
    });
  }

  function openImportPreviewModal(fileName, parsed) {
    const validRows = parsed.dataRows.filter((r) => (r.nome || "").trim().length > 0);
    const hasNome = parsed.headers.includes("nome");

    App.openModal({
      title: `Import CSV — ${fileName}`,
      size: "sm",
      bodyHtml: hasNome
        ? `
          <p>File analizzato (delimitatore: <code>${App.escapeHtml(parsed.delimiter)}</code>).</p>
          <ul style="margin:12px 0 0 18px;padding:0;font-size:13px;line-height:1.8;">
            <li>Righe valide pronte: <strong>${validRows.length}</strong></li>
            <li>Righe scartate (senza nome): <strong>${parsed.dataRows.length - validRows.length}</strong></li>
          </ul>
          <p class="text-small text-muted" style="margin-top:12px;">
            Compatibile sia con il formato esportato dall'app sia con le colonne <code>NOME</code>, <code>M-LOT</code>, <code>STATO</code>, <code>POSIZIONE</code>, <code>VIAL</code>.
          </p>
        `
        : `<div class="callout callout--warn">Colonna obbligatoria <code>nome</code> non trovata. Intestazioni lette: <code>${App.escapeHtml(parsed.headers.join(", "))}</code></div>`,
      footerHtml:
        hasNome && validRows.length > 0
          ? `<button type="button" class="btn btn-secondary" data-modal-close>Annulla</button>
             <button type="button" class="btn btn-primary" id="csv-confirm-btn">Importa ${validRows.length} righe</button>`
          : `<button type="button" class="btn btn-secondary" data-modal-close>Chiudi</button>`,
      onOpen: (dialog) => {
        const btn = dialog?.querySelector("#csv-confirm-btn");
        if (!btn) return;
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            const res = await API.importLipids(validRows);
            App.closeModal();
            App.toast(`Import completato: ${res.added} aggiunte${res.updated ? `, ${res.updated} aggiornate` : ""}.`);
            await refreshData();
          } catch (err) {
            App.toast(err.message, "error");
            btn.disabled = false;
          }
        });
      }
    });
  }

  /* ----------------------- Azioni & Binding Eventi ----------------------- */

  function resetFilters() {
    if (!rootEl) return;
    ["#inv-search", "#inv-filter-stato", "#inv-filter-pos", "#inv-filter-forma"].forEach((sel) => {
      const el = rootEl.querySelector(sel);
      if (el) el.value = "";
    });
  }

  async function refreshData() {
    const [lipData, catData] = await Promise.all([API.getLipids(), API.getLipidCatalog()]);
    lipids = lipData;
    catalog = catData;
    if (!rootEl) return;
    updateKpis();
    renderStockTable();
    renderPurchasesTable();
  }

  function applyRoleControls() {
    if (!rootEl) return;
    const addBtn = rootEl.querySelector("#inv-add-btn");
    const importBtn = rootEl.querySelector("#inv-import-btn");
    const readonlyHint = rootEl.querySelector("#inv-readonly-hint");
    const stepHint = rootEl.querySelector("#inv-step-hint");

    if (addBtn) addBtn.hidden = activeTab !== "stock" || !Auth.can.canAddLipid();
    if (importBtn) importBtn.hidden = activeTab !== "stock" || !Auth.can.canImportCsv();
    if (readonlyHint) readonlyHint.hidden = !Auth.can.isViewer();
    if (stepHint) {
      stepHint.textContent = Auth.can.canAdjustStock()
        ? "Apri 1 vial scala automaticamente dal lotto chiuso · Terminata rimuove 1 vial aperta"
        : "Consultazione stock e riepilogo 3C";
    }
  }

  function bindEvents() {
    if (!rootEl) return;

    // Tab switch
    rootEl.querySelectorAll("[data-inv-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.invTab));
    });

    // KPI cliccabili
    rootEl.querySelectorAll(".kpi-card[data-inv-kpi]").forEach((card) => {
      card.addEventListener("click", () => {
        const k = card.dataset.invKpi;
        if (k === "purchases") {
          switchTab("purchases");
          return;
        }
        const statoSel = rootEl.querySelector("#inv-filter-stato");
        if (statoSel) statoSel.value = k === "all" ? "" : k;
        switchTab("stock");
        renderStockTable();
      });
    });

    // Filtri Stock
    ["#inv-search", "#inv-filter-stato", "#inv-filter-pos", "#inv-filter-forma"].forEach((sel) => {
      const el = rootEl.querySelector(sel);
      if (!el) return;
      el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
        updateKpis();
        renderStockTable();
      });
    });

    rootEl.querySelector("#inv-reset-filters-btn")?.addEventListener("click", () => {
      resetFilters();
      updateKpis();
      renderStockTable();
    });

    // Filtri Riepilogo
    rootEl.querySelector("#inv-pur-search")?.addEventListener("input", renderPurchasesTable);
    rootEl.querySelector("#inv-pur-filter")?.addEventListener("change", renderPurchasesTable);

    // Aggiungi vial
    rootEl.querySelector("#inv-add-btn")?.addEventListener("click", () => openLipidFormModal(null));

    // Export CSV (adatto al tab attivo)
    rootEl.querySelector("#inv-export-btn")?.addEventListener("click", () => {
      if (activeTab === "purchases") {
        const { summary } = buildPurchasesSummary();
        downloadCsv(`tnh_purchases_${App.todayISO()}.csv`, PURCHASES_CSV_COLUMNS, summary);
        App.toast(`Esportato riepilogo (${summary.length} lipidi).`);
      } else {
        const rows = getFilteredStock().map((r) => ({ ...r, tot_mg_chiusi: calcClosedMg(r) || "" }));
        downloadCsv(`tnh_inventory_${App.todayISO()}.csv`, INVENTORY_CSV_COLUMNS, rows);
        App.toast(`Esportate ${rows.length} righe inventario.`);
      }
    });

    // Import CSV
    const fileInput = rootEl.querySelector("#inv-csv-file-input");
    rootEl.querySelector("#inv-import-btn")?.addEventListener("click", () => {
      if (!fileInput) return;
      fileInput.value = "";
      fileInput.click();
    });
    fileInput?.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          openImportPreviewModal(file.name, parseCsvText(String(reader.result || "")));
        } catch (err) {
          App.toast(err.message, "error");
        }
      };
      reader.readAsText(file, "UTF-8");
    });

    // Azioni tabella Stock & Vial
    rootEl.querySelector("#inv-tbody")?.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const tr = btn.closest("tr[data-id]");
      if (!tr) return;
      const row = lipids.find((l) => l.id === tr.dataset.id);
      if (!row) return;
      const action = btn.dataset.action;

      try {
        if (action === "inc" || action === "dec") {
          btn.disabled = true;
          await API.adjustVialCount(row.id, action === "inc" ? 1 : -1);
          await refreshData();
        } else if (action === "open-vial") {
          openVialDestinationModal(row);
        } else if (action === "finish-vial") {
          const ok = await App.confirmDialog({
            title: "Vial terminata",
            message:
              Number(row.vial) <= 1
                ? `Segnare come terminata l'ultima vial aperta di "${row.nome}" (M-LOT ${row.m_lot || "—"}) e rimuoverla dallo stock?`
                : `Rimuovere 1 vial aperta da "${row.nome}" (M-LOT ${row.m_lot || "—"})?`,
            confirmLabel: "Segna terminata",
            danger: true
          });
          if (!ok) return;
          await API.finishOpenedVial(row.id);
          App.toast(`1 vial di ${row.nome} segnata come terminata.`);
          await refreshData();
        } else if (action === "edit") {
          openLipidFormModal(row);
        } else if (action === "delete") {
          const ok = await App.confirmDialog({
            title: "Elimina riga",
            message: `Eliminare definitivamente "${row.nome}" (M-LOT ${row.m_lot || "—"}, ${row.vial} vial ${row.stato})?`,
            confirmLabel: "Elimina",
            danger: true
          });
          if (!ok) return;
          await API.deleteLipid(row.id);
          App.toast(`Riga eliminata (${row.nome}).`);
          await refreshData();
        }
      } catch (err) {
        App.toast(err.message, "error");
        btn.disabled = false;
      }
    });

    // Azioni tabella Riepilogo & Acquisti + nuvoletta scheda prodotto SDS
    const purTbody = rootEl.querySelector("#inv-pur-tbody");
    if (purTbody) {
      purTbody.addEventListener("click", (e) => {
        const trigger = e.target.closest("[data-sds-trigger]");
        if (trigger) {
          const { summary } = buildPurchasesSummary();
          const item = summary.find((s) => s.nome === trigger.dataset.sdsTrigger);
          if (item) {
            if (activePopoverName === item.nome && popoverEl && !popoverEl.hidden) {
              hideProductPopover();
            } else {
              showProductPopover(trigger, item);
            }
          }
          return;
        }
        const btn = e.target.closest("[data-pur-action='edit']");
        if (!btn) return;
        const tr = btn.closest("tr[data-nome]");
        if (!tr) return;
        const { summary } = buildPurchasesSummary();
        const item = summary.find((s) => s.nome === tr.dataset.nome);
        if (item) {
          hideProductPopover();
          openCatalogEditModal(item);
        }
      });

      purTbody.addEventListener("mouseover", (e) => {
        const trigger = e.target.closest("[data-sds-trigger]");
        if (!trigger) return;
        const { summary } = buildPurchasesSummary();
        const item = summary.find((s) => s.nome === trigger.dataset.sdsTrigger);
        if (item) showProductPopover(trigger, item);
      });

      purTbody.addEventListener("mouseout", (e) => {
        const trigger = e.target.closest("[data-sds-trigger]");
        if (!trigger) return;
        if (e.relatedTarget && trigger.contains(e.relatedTarget)) return;
        schedulePopoverHide();
      });
    }

    // Export CSV Riepilogo: converte array categorie_rischio in testo separato da "; "
    const exportBtn = rootEl.querySelector("#inv-export-btn");
    if (exportBtn) {
      const cloned = exportBtn.cloneNode(true);
      exportBtn.replaceWith(cloned);
      cloned.addEventListener("click", () => {
        if (activeTab === "purchases") {
          const { summary } = buildPurchasesSummary();
          const flat = summary.map((s) => ({
            ...s,
            categorie_rischio: Array.isArray(s.categorie_rischio) ? s.categorie_rischio.join("; ") : ""
          }));
          downloadCsv(`tnh_purchases_${App.todayISO()}.csv`, PURCHASES_CSV_COLUMNS, flat);
          App.toast(`Esportato riepilogo (${summary.length} lipidi).`);
        } else {
          const rows = getFilteredStock().map((r) => ({ ...r, tot_mg_chiusi: calcClosedMg(r) || "" }));
          downloadCsv(`tnh_inventory_${App.todayISO()}.csv`, INVENTORY_CSV_COLUMNS, rows);
          App.toast(`Esportate ${rows.length} righe inventario.`);
        }
      });
    }
  }

  App.registerModule("inventory", {
    async mount(container) {
      rootEl = container;
      activeTab = "stock";
      hydrateIcons();
      applyRoleControls();
      bindEvents();
      try {
        await refreshData();
      } catch (err) {
        App.toast(err.message, "error");
      }
    },
    unmount() {
      hideProductPopover();
      rootEl = null;
    }
  });
})();
