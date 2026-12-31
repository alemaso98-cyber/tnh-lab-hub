/* =========================================================================
   TNH Lab Hub — Shell principale, router modulare e utility UI globali
   Carica dinamicamente i moduli HTML/JS definiti in CONFIG.MODULES.
   ========================================================================= */

(function () {
  "use strict";

  const moduleRegistry = new Map();
  const loadedScripts = new Set();
  const htmlCache = new Map();
  let activeModuleId = null;

  /* ------------------------- Utility condivise ------------------------- */

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function formatDateIT(isoDate) {
    if (!isoDate) return "—";
    const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return String(isoDate);
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  function formatDateTimeIT(isoTimestamp) {
    if (!isoTimestamp) return "—";
    const date = new Date(isoTimestamp);
    if (Number.isNaN(date.getTime())) return String(isoTimestamp);
    return date.toLocaleString("it-IT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      try {
        window.lucide.createIcons();
      } catch (err) {
        console.warn("Impossibile aggiornare le icone Lucide:", err);
      }
    }
  }

  function getInitials(name) {
    if (!name) return "U";
    const cleaned = name.replace(/^(Dr\.ssa|Dr\.|Dott\.ssa|Dott\.|Prof\.)\s+/i, "").trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /* --------------------------- Notifiche Toast --------------------------- */

  function toast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "toast--error" : type === "warn" ? "toast--warn" : ""}`;
    el.textContent = message;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "opacity 180ms ease, transform 180ms ease";
      setTimeout(() => el.remove(), 200);
    }, 3400);
  }

  /* --------------------------- Modali globali --------------------------- */

  let activeModalKeyHandler = null;

  function closeModal() {
    const root = document.getElementById("modal-root");
    if (!root) return;
    root.hidden = true;
    root.innerHTML = "";
    if (activeModalKeyHandler) {
      document.removeEventListener("keydown", activeModalKeyHandler);
      activeModalKeyHandler = null;
    }
  }

  function openModal({ title, bodyHtml, footerHtml = "", size = "md", onOpen }) {
    const root = document.getElementById("modal-root");
    if (!root) return;

    closeModal();

    const sizeClass = size === "sm" ? "modal-dialog--sm" : "";
    root.innerHTML = `
      <div class="modal-backdrop" data-modal-close></div>
      <div class="modal-dialog ${sizeClass}" role="dialog" aria-modal="true" aria-labelledby="modal-title-text">
        <div class="modal-header">
          <h3 id="modal-title-text">${escapeHtml(title)}</h3>
          <button type="button" class="btn-icon" data-modal-close aria-label="Chiudi">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
      </div>
    `;
    root.hidden = false;
    refreshIcons();

    root.querySelectorAll("[data-modal-close]").forEach((el) => {
      el.addEventListener("click", closeModal);
    });

    activeModalKeyHandler = (e) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", activeModalKeyHandler);

    if (typeof onOpen === "function") {
      onOpen(root.querySelector(".modal-dialog"));
    }
  }

  function confirmDialog({ title, message, confirmLabel = "Conferma", danger = false }) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        closeModal();
        resolve(val);
      };

      openModal({
        title,
        size: "sm",
        bodyHtml: `<p>${escapeHtml(message)}</p>`,
        footerHtml: `
          <button type="button" class="btn btn-secondary" id="confirm-cancel-btn">Annulla</button>
          <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" id="confirm-ok-btn">${escapeHtml(confirmLabel)}</button>
        `,
        onOpen: (dialog) => {
          const modalRoot = document.getElementById("modal-root");
          dialog.querySelector("#confirm-cancel-btn").addEventListener("click", () => done(false));
          dialog.querySelector("#confirm-ok-btn").addEventListener("click", () => done(true));
          modalRoot.querySelectorAll("[data-modal-close]").forEach((el) => {
            el.addEventListener("click", () => done(false));
          });
          dialog.querySelector("#confirm-ok-btn").focus();
        }
      });

      const prevEsc = activeModalKeyHandler;
      if (prevEsc) {
        document.removeEventListener("keydown", prevEsc);
        activeModalKeyHandler = (e) => {
          if (e.key === "Escape") done(false);
        };
        document.addEventListener("keydown", activeModalKeyHandler);
      }
    });
  }

  /* ------------------- Registrazione & caricamento moduli ------------------- */

  function registerModule(id, lifecycle) {
    moduleRegistry.set(id, lifecycle);
  }

  function loadScriptOnce(src) {
    if (loadedScripts.has(src)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.onload = () => {
        loadedScripts.add(src);
        resolve();
      };
      script.onerror = () => reject(new Error(`Impossibile caricare lo script ${src}`));
      document.body.appendChild(script);
    });
  }

  function sanitizeModuleHtml(rawHtml) {
    if (!rawHtml) return "";
    // Rimuove eventuali script iniettati da dev server (es. VS Code Live Server)
    // dentro frammenti HTML parziali che contengono tag <svg> ma non </body>.
    return String(rawHtml)
      .replace(/<!--\s*Code injected by live-server\s*-->\s*<script[\s\S]*?<\/script>/gi, "")
      .replace(/<script[\s\S]*?<\/script>/gi, "");
  }

  async function fetchHtmlCached(path) {
    if (htmlCache.has(path)) return htmlCache.get(path);
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Impossibile caricare il template ${path} (HTTP ${res.status})`);
    }
    const text = sanitizeModuleHtml(await res.text());
    htmlCache.set(path, text);
    return text;
  }

  /* ------------------------- Pannello Log (solo Admin) ------------------------- */

  async function renderLogsView(container) {
    if (!Auth.can.canViewLogs()) {
      container.innerHTML = `<div class="callout callout--warn">Accesso riservato agli amministratori.</div>`;
      return;
    }

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <p class="text-muted">Registro delle attività effettuate nel gestionale (ordine cronologico inverso).</p>
        </div>
        <div class="toolbar-group">
          <button type="button" class="btn btn-secondary btn-sm" id="logs-refresh-btn">Aggiorna</button>
          ${
            CONFIG.USE_MOCK
              ? `<button type="button" class="btn btn-danger btn-sm" id="logs-reset-demo-btn">Ripristina dati demo</button>`
              : ""
          }
        </div>
      </div>

      <div class="card">
        <div class="filters-bar" style="grid-template-columns: minmax(220px, 1.8fr) minmax(180px, 1fr) auto;">
          <div>
            <label class="form-label" for="logs-search">Cerca nei log</label>
            <div class="search-wrap">
              <i data-lucide="search"></i>
              <input type="search" id="logs-search" class="form-control" placeholder="Utente, azione o dettaglio...">
            </div>
          </div>
          <div>
            <label class="form-label" for="logs-action-filter">Tipo azione</label>
            <select id="logs-action-filter" class="form-control">
              <option value="">Tutte le azioni</option>
            </select>
          </div>
          <div>
            <button type="button" class="btn btn-ghost btn-sm" id="logs-clear-btn">Pulisci</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Data / Ora</th>
                <th>Utente</th>
                <th>Azione</th>
                <th>Dettaglio</th>
              </tr>
            </thead>
            <tbody id="logs-tbody">
              <tr><td colspan="4" class="text-muted">Caricamento log...</td></tr>
            </tbody>
          </table>
        </div>
        <div class="table-footer">
          <span id="logs-count">0 voci</span>
        </div>
      </div>
    `;

    refreshIcons();
    let allLogs = [];

    const tbody = container.querySelector("#logs-tbody");
    const searchInput = container.querySelector("#logs-search");
    const actionSelect = container.querySelector("#logs-action-filter");
    const countEl = container.querySelector("#logs-count");

    function renderRows() {
      const q = searchInput.value.trim().toLowerCase();
      const actionFilter = actionSelect.value;

      const filtered = allLogs.filter((entry) => {
        if (actionFilter && entry.azione !== actionFilter) return false;
        if (!q) return true;
        return (
          (entry.utente || "").toLowerCase().includes(q) ||
          (entry.azione || "").toLowerCase().includes(q) ||
          (entry.dettaglio || "").toLowerCase().includes(q)
        );
      });

      countEl.textContent = `${filtered.length} voc${filtered.length === 1 ? "e" : "i"}`;

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="empty-state">Nessun evento corrisponde ai filtri.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered
        .map((log) => `
          <tr>
            <td class="tabular text-small">${escapeHtml(formatDateTimeIT(log.timestamp))}</td>
            <td>
              <div class="cell-primary">${escapeHtml(log.utente)}</div>
              <div class="cell-sub">${escapeHtml(log.ruolo)}</div>
            </td>
            <td><span class="badge badge--info mono">${escapeHtml(log.azione)}</span></td>
            <td>${escapeHtml(log.dettaglio)}</td>
          </tr>
        `)
        .join("");
    }

    async function loadLogs() {
      try {
        allLogs = await API.getLogs();
        const actions = [...new Set(allLogs.map((l) => l.azione).filter(Boolean))].sort();
        const currentVal = actionSelect.value;
        actionSelect.innerHTML =
          `<option value="">Tutte le azioni</option>` +
          actions.map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join("");
        actionSelect.value = currentVal;
        renderRows();
      } catch (err) {
        toast(err.message, "error");
      }
    }

    searchInput.addEventListener("input", renderRows);
    actionSelect.addEventListener("change", renderRows);
    container.querySelector("#logs-clear-btn").addEventListener("click", () => {
      searchInput.value = "";
      actionSelect.value = "";
      renderRows();
    });
    container.querySelector("#logs-refresh-btn").addEventListener("click", loadLogs);

    const resetBtn = container.querySelector("#logs-reset-demo-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", async () => {
        const ok = await confirmDialog({
          title: "Ripristina dati demo",
          message: "Tutte le modifiche locali salvate in browser verranno sostituite con i dati originali di data/mock_db.json. Continuare?",
          confirmLabel: "Ripristina",
          danger: true
        });
        if (!ok) return;
        try {
          await API.resetMockDb();
          toast("Database demo ripristinato.");
          loadLogs();
        } catch (err) {
          toast(err.message, "error");
        }
      });
    }

    await loadLogs();
  }

  /* ------------------------------ Router SPA ------------------------------ */

  function setHeader(title, subtitle) {
    document.getElementById("page-title").textContent = title;
    document.getElementById("page-subtitle").textContent = subtitle || "";
  }

  function updateSidebarActive(viewId) {
    document.querySelectorAll(".sidebar .nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewId);
    });
  }

  const SIDEBAR_COLLAPSED_KEY = (CONFIG.STORAGE_KEYS && CONFIG.STORAGE_KEYS.SIDEBAR_COLLAPSED) || "tnh_lab_sidebar_collapsed";
  const OPEN_GROUPS_KEY = (CONFIG.STORAGE_KEYS && CONFIG.STORAGE_KEYS.OPEN_GROUPS) || "tnh_lab_open_groups";
  const FAV_PREFIX = (CONFIG.STORAGE_KEYS && CONFIG.STORAGE_KEYS.FAVORITES_PREFIX) || "tnh_lab_favorites_";
  const MOBILE_BREAKPOINT = 768;

  /* ------------------ Helper gerarchia moduli & preferiti ------------------ */

  function getAllModules() {
    const out = [];
    (CONFIG.MODULES || []).forEach((entry) => {
      if (entry.type === "group" && Array.isArray(entry.children)) {
        entry.children.forEach((child) => out.push({ ...child, parentGroupId: entry.id, parentLabel: entry.navLabel }));
      } else {
        out.push(entry);
      }
    });
    return out;
  }

  function findModuleById(id) {
    return getAllModules().find((m) => m.id === id) || null;
  }

  function getOpenGroups() {
    try {
      const raw = localStorage.getItem(OPEN_GROUPS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (err) {
      console.warn("Preferenza gruppi sidebar non valida:", err);
    }
    const defaults = {};
    (CONFIG.MODULES || []).forEach((entry) => {
      if (entry.type === "group") defaults[entry.id] = Boolean(entry.defaultOpen);
    });
    return defaults;
  }

  function saveOpenGroups(map) {
    localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(map));
  }

  function getFavoritesStorageKey() {
    const user = Auth.getUser();
    const ident = (user && (user.email || user.nome)) || "default";
    return FAV_PREFIX + String(ident).toLowerCase().replace(/[^a-z0-9]+/g, "_");
  }

  function getFavorites() {
    try {
      const raw = localStorage.getItem(getFavoritesStorageKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (err) {
      console.warn("Preferiti non leggibili:", err);
    }
    return ["module:inventory"];
  }

  function saveFavorites(list) {
    localStorage.setItem(getFavoritesStorageKey(), JSON.stringify(list));
  }

  function isFavorite(favId) {
    return getFavorites().includes(favId);
  }

  function resolveFavoriteItem(favId) {
    if (!favId || typeof favId !== "string") return null;
    if (favId.startsWith("tool:")) {
      const toolId = favId.slice(5);
      const tool = (CONFIG.TOOLS || []).find((t) => t.id === toolId);
      if (!tool) return null;
      return {
        favId,
        kind: "tool",
        id: tool.id,
        moduleId: tool.moduleId || "",
        label: tool.title,
        icon: tool.icon,
        status: tool.status,
        url: tool.url,
        raw: tool
      };
    }
    const modId = favId.startsWith("module:") ? favId.slice(7) : favId;
    const mod = findModuleById(modId);
    if (!mod) return null;
    return {
      favId: `module:${mod.id}`,
      kind: "module",
      id: mod.id,
      label: mod.parentLabel ? `${mod.navLabel}` : mod.navLabel,
      fullTitle: mod.title || mod.navLabel,
      icon: mod.icon,
      status: mod.status || "attivo",
      raw: mod
    };
  }

  function toggleFavorite(favId) {
    const list = getFavorites();
    const idx = list.indexOf(favId);
    let added = false;
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(favId);
      added = true;
    }
    saveFavorites(list);
    renderFavoritesNav();
    syncSidebarFavButtons();
    updateTopbarFavButton();
    const resolved = resolveFavoriteItem(favId);
    if (resolved) {
      toast(added ? `${resolved.label} aggiunto a Accesso rapido.` : `${resolved.label} rimosso da Accesso rapido.`);
    }
    return added;
  }

  function openToolPlaceholder(tool) {
    openModal({
      title: tool.title,
      size: "sm",
      bodyHtml: `
        <div class="callout callout--warn" style="margin-bottom:12px;">
          <strong>Tool in preparazione (placeholder)</strong>
        </div>
        <p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:10px;">
          ${escapeHtml(tool.description)}
        </p>
        <p class="text-small text-muted">
          Per attivarlo, collega l'URL del tool HTML/JS nel campo <code>url</code> della voce <code>${escapeHtml(tool.id)}</code> in <code>js/config.js</code> (array <code>CONFIG.TOOLS</code>).
        </p>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" data-modal-close>Chiudi</button>`
    });
  }

  function updateTopbarFavButton() {
    const btn = document.getElementById("topbar-fav-btn");
    const label = document.getElementById("topbar-fav-label");
    if (!btn || !label) return;
    if (!activeModuleId || activeModuleId === "logs") {
      btn.hidden = true;
      return;
    }
    const favId = `module:${activeModuleId}`;
    const active = isFavorite(favId);
    btn.hidden = false;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
    label.textContent = active ? "Nei rapidi" : "Aggiungi ai rapidi";
    btn.title = active ? "Rimuovi da Accesso rapido" : "Fissa in Accesso rapido";
  }

  function renderComingSoonView(container, mod) {
    const fields = Array.isArray(mod.plannedFields) ? mod.plannedFields : [];
    container.innerHTML = `
      <div class="card coming-soon-card">
        <div class="card-body">
          <div class="coming-soon-header">
            <div class="coming-soon-icon" aria-hidden="true">${mod.icon}</div>
            <div>
              <span class="badge badge--basso" style="margin-bottom:8px;">
                <span class="badge-dot"></span>
                In preparazione
              </span>
              <h3 class="coming-soon-title">${escapeHtml(mod.title)}</h3>
              <p class="text-muted">${escapeHtml(mod.subtitle || "")}</p>
            </div>
          </div>

          <p style="margin-top:18px;font-size:14px;color:var(--color-text-secondary);line-height:1.6;">
            ${escapeHtml(mod.plannedNotes || "Questo modulo è già predisposto nella struttura di TNH Lab Hub e verrà attivato nei prossimi passaggi.")}
          </p>

          ${
            fields.length > 0
              ? `
                <div class="coming-soon-list-box">
                  <div class="form-label" style="margin-bottom:8px;">Campi / funzioni previsti da confermare</div>
                  <ul>
                    ${fields.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}
                  </ul>
                </div>
              `
              : ""
          }

          <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="cs-back-inv-btn">Torna a Inventario Lipidi</button>
            <button type="button" class="btn btn-secondary" id="cs-go-tools-btn">Vai a Tools Hub</button>
          </div>
        </div>
      </div>
    `;
    const backBtn = container.querySelector("#cs-back-inv-btn");
    const toolsBtn = container.querySelector("#cs-go-tools-btn");
    if (backBtn) backBtn.addEventListener("click", () => navigate("inventory"));
    if (toolsBtn) toolsBtn.addEventListener("click", () => navigate("tools"));
    refreshIcons();
  }

  /* --------------------------- Tema & Impostazioni --------------------------- */

  const THEME_GLOBAL_KEY = "tnh_lab_theme";
  const THEME_USER_PREFIX = "tnh_lab_theme_";

  function getThemeUserKey() {
    const user = Auth.getUser();
    if (!user) return null;
    const ident = user.email || user.nome || "";
    if (!ident) return null;
    return THEME_USER_PREFIX + String(ident).toLowerCase().replace(/[^a-z0-9]+/g, "_");
  }

  function getCurrentTheme() {
    const userKey = getThemeUserKey();
    const stored = (userKey && localStorage.getItem(userKey)) || localStorage.getItem(THEME_GLOBAL_KEY);
    return stored === "dark" ? "dark" : "light";
  }

  function applyTheme(theme, persist = true) {
    const normalized = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", normalized);
    if (persist) {
      localStorage.setItem(THEME_GLOBAL_KEY, normalized);
      const userKey = getThemeUserKey();
      if (userKey) localStorage.setItem(userKey, normalized);
    }
  }

  function openSettingsModal() {
    const current = getCurrentTheme();
    openModal({
      title: "Impostazioni",
      size: "sm",
      bodyHtml: `
        <div class="settings-section">
          <div class="form-label" style="margin-bottom:8px;">Aspetto e tema</div>
          <p class="text-small text-muted" style="margin-bottom:12px;">
            La scelta viene salvata localmente per il tuo profilo.
          </p>
          <div class="theme-picker" role="radiogroup" aria-label="Seleziona tema">
            <button type="button" class="theme-option ${current === "light" ? "active" : ""}" data-set-theme="light" role="radio" aria-checked="${current === "light"}">
              <span class="theme-swatch theme-swatch--light" aria-hidden="true">
                <i data-lucide="sun"></i>
              </span>
              <span class="theme-option-meta">
                <strong>Chiaro</strong>
                <span>Autunno caldo</span>
              </span>
            </button>
            <button type="button" class="theme-option ${current === "dark" ? "active" : ""}" data-set-theme="dark" role="radio" aria-checked="${current === "dark"}">
              <span class="theme-swatch theme-swatch--dark" aria-hidden="true">
                <i data-lucide="moon"></i>
              </span>
              <span class="theme-option-meta">
                <strong>Scuro</strong>
                <span>Autunno Deep</span>
              </span>
            </button>
          </div>
        </div>
        <div class="settings-section settings-section--future">
          <div class="form-label" style="margin-bottom:4px;">Altre personalizzazioni</div>
          <p class="text-small text-muted">Preferenze future del laboratorio verranno aggiunte qui.</p>
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-primary" data-modal-close>Chiudi</button>`,
      onOpen: (dialog) => {
        if (!dialog) return;
        const buttons = dialog.querySelectorAll("[data-set-theme]");
        buttons.forEach((btn) => {
          btn.addEventListener("click", () => {
            const nextTheme = btn.dataset.setTheme;
            applyTheme(nextTheme, true);
            buttons.forEach((b) => {
              const active = b.dataset.setTheme === nextTheme;
              b.classList.toggle("active", active);
              b.setAttribute("aria-checked", String(active));
            });
            toast(`Tema impostato su ${nextTheme === "dark" ? "Scuro (Autunno Deep)" : "Chiaro (Autunno)"}.`);
          });
        });
      }
    });
  }

  /* --------------------------- Controllo sidebar unificato --------------------------- */

  function setSidebarOpen(open) {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const toggle = document.getElementById("menu-toggle-btn");
    if (!sidebar || !backdrop || !toggle) return;

    sidebar.classList.toggle("open", open);
    backdrop.hidden = !open;
    document.body.classList.toggle("sidebar-modal-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  function closeMobileSidebar() {
    closeSidebar();
  }

  function applySavedSidebarState() {
    // Comportamento unificato PC e mobile: parte sempre compressa ad icon-rail
    closeSidebar();
  }

  async function navigate(targetId) {
    const container = document.getElementById("module-container");
    if (!container) return;

    // Esegue unmount del modulo precedente se definito
    if (activeModuleId && moduleRegistry.has(activeModuleId)) {
      const prev = moduleRegistry.get(activeModuleId);
      if (prev && typeof prev.unmount === "function") {
        try {
          prev.unmount();
        } catch (err) {
          console.warn("Errore durante unmount modulo:", err);
        }
      }
    }

    closeMobileSidebar();

    // Vista speciale amministrazione: Log attività
    if (targetId === "logs") {
      if (!Auth.can.canViewLogs()) {
        return navigate(CONFIG.DEFAULT_MODULE);
      }
      activeModuleId = "logs";
      setHeader("Log attività", "Tracciabilità modifiche inventario e prenotazioni");
      updateSidebarActive("logs");
      updateTopbarFavButton();
      if (location.hash !== "#logs") history.replaceState(null, "", "#logs");
      await renderLogsView(container);
      return;
    }

    const mod = findModuleById(targetId) || findModuleById(CONFIG.DEFAULT_MODULE) || getAllModules()[0];
    if (!mod) return;

    // Se la voce appartiene a un gruppo espandibile, assicura che sia aperto
    if (mod.parentGroupId) {
      const groups = getOpenGroups();
      if (!groups[mod.parentGroupId]) {
        groups[mod.parentGroupId] = true;
        saveOpenGroups(groups);
        syncSidebarGroupStates();
      }
    }

    activeModuleId = mod.id;
    setHeader(mod.title || mod.navLabel, mod.subtitle || "");
    updateSidebarActive(mod.id);
    updateTopbarFavButton();
    if (location.hash !== `#${mod.id}`) history.replaceState(null, "", `#${mod.id}`);

    // Modulo segnato come "in preparazione"
    if (mod.status === "in_preparazione" || !mod.htmlPath) {
      renderComingSoonView(container, mod);
      return;
    }

    container.innerHTML = `
      <div class="loading-state">
        <div class="spinner" aria-hidden="true"></div>
        <p>Caricamento ${escapeHtml(mod.navLabel)}...</p>
      </div>
    `;

    try {
      const html = await fetchHtmlCached(mod.htmlPath);
      if (mod.jsPath) {
        await loadScriptOnce(mod.jsPath);
      }
      container.innerHTML = html;

      const controller = moduleRegistry.get(mod.id);
      if (controller && typeof controller.mount === "function") {
        await controller.mount(container);
      }
    } catch (err) {
      console.error(err);
      container.innerHTML = `
        <div class="card">
          <div class="card-body">
            <div class="callout callout--warn">
              <strong>Impossibile caricare il modulo "${escapeHtml(mod.navLabel)}"</strong><br>
              ${escapeHtml(err.message)}<br><br>
              Suggerimento: apri l'app tramite un server locale (es. <code>python -m http.server</code> o Live Server) e non con doppio click su <code>file://</code>.
            </div>
          </div>
        </div>
      `;
    }
  }

  /* ----------------------- UI Shell e Sidebar ----------------------- */

  function syncSidebarGroupStates() {
    const openGroups = getOpenGroups();
    document.querySelectorAll(".nav-group[data-group-id]").forEach((groupEl) => {
      const isOpen = Boolean(openGroups[groupEl.dataset.groupId]);
      groupEl.classList.toggle("is-open", isOpen);
      const toggle = groupEl.querySelector(".nav-group-toggle");
      if (toggle) toggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  function syncSidebarFavButtons() {
    document.querySelectorAll(".nav-fav-btn[data-fav-id]").forEach((btn) => {
      const active = isFavorite(btn.dataset.favId);
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
      btn.title = active ? "Rimuovi da Accesso rapido" : "Fissa in Accesso rapido";
    });
  }

  function renderFavoritesNav() {
    const favListEl = document.getElementById("favorites-nav-list");
    if (!favListEl) return;

    const items = getFavorites().map(resolveFavoriteItem).filter(Boolean);

    if (items.length === 0) {
      favListEl.innerHTML = `<p class="fav-empty-hint">Premi il segnalibro su un modulo o un tool per fissarlo qui.</p>`;
      return;
    }

    favListEl.innerHTML = items
      .map((item) => {
        const isCurrent =
          (item.kind === "module" && item.id === activeModuleId) ||
          (item.kind === "tool" && item.moduleId && item.moduleId === activeModuleId);
        return `
          <div class="nav-item-row">
            <button
              type="button"
              class="nav-item nav-fav-link ${isCurrent ? "active" : ""}"
              data-fav-open="${escapeHtml(item.favId)}"
              ${item.kind === "module" ? `data-view="${escapeHtml(item.id)}"` : item.moduleId ? `data-view="${escapeHtml(item.moduleId)}"` : ""}
              title="${escapeHtml(item.fullTitle || item.label)}"
              aria-label="${escapeHtml(item.label)}"
            >
              <span class="nav-icon" aria-hidden="true">${item.icon}</span>
              <span class="nav-label">${escapeHtml(item.label)}</span>
              ${item.status === "in_preparazione" ? `<span class="nav-soon-dot" title="In preparazione"></span>` : ""}
            </button>
            <button
              type="button"
              class="nav-fav-btn active"
              data-fav-id="${escapeHtml(item.favId)}"
              title="Rimuovi da Accesso rapido"
              aria-label="Rimuovi ${escapeHtml(item.label)} da Accesso rapido"
              aria-pressed="true"
            ><i data-lucide="bookmark"></i></button>
          </div>
        `;
      })
      .join("");

    refreshIcons();

    favListEl.querySelectorAll("[data-fav-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const resolved = resolveFavoriteItem(btn.dataset.favOpen);
        if (!resolved) return;
        if (resolved.kind === "module") {
          navigate(resolved.id);
        } else if (resolved.status === "attivo" && resolved.moduleId) {
          navigate(resolved.moduleId);
        } else if (resolved.status === "attivo" && resolved.url) {
          window.open(resolved.url, "_blank", "noopener");
        } else {
          closeMobileSidebar();
          openToolPlaceholder(resolved.raw);
        }
      });
    });

    favListEl.querySelectorAll(".nav-fav-btn[data-fav-id]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleFavorite(btn.dataset.favId);
        // Aggiorna eventuali bottoni 🤩 dentro la vista Tools Hub aperta
        const toolCardBtn = document.querySelector(`[data-tool-fav="${btn.dataset.favId}"]`);
        if (toolCardBtn) {
          const active = isFavorite(btn.dataset.favId);
          toolCardBtn.classList.toggle("active", active);
          toolCardBtn.setAttribute("aria-pressed", String(active));
        }
      });
    });
  }

  function renderNavModuleRow(mod, isSubitem = false) {
    const favId = `module:${mod.id}`;
    const isFav = isFavorite(favId);
    const soonBadge = mod.status === "in_preparazione" ? `<span class="nav-soon-badge">Presto</span>` : "";

    return `
      <div class="nav-item-row ${isSubitem ? "nav-item-row--sub" : ""}">
        <button
          type="button"
          class="nav-item ${isSubitem ? "nav-subitem" : ""}"
          data-view="${escapeHtml(mod.id)}"
          title="${escapeHtml(mod.title || mod.navLabel)}${mod.status === "in_preparazione" ? " (In preparazione)" : ""}"
          aria-label="${escapeHtml(mod.navLabel)}"
        >
          <span class="nav-icon" aria-hidden="true">${mod.icon}</span>
          <span class="nav-label">${escapeHtml(mod.navLabel)}</span>
          ${soonBadge}
        </button>
        <button
          type="button"
          class="nav-fav-btn ${isFav ? "active" : ""}"
          data-fav-id="${escapeHtml(favId)}"
          title="${isFav ? "Rimuovi da Accesso rapido" : "Fissa in Accesso rapido"}"
          aria-label="Fissa ${escapeHtml(mod.navLabel)} in Accesso rapido"
          aria-pressed="${isFav}"
        ><i data-lucide="bookmark"></i></button>
      </div>
    `;
  }

  function renderSidebarNav() {
    const navList = document.getElementById("module-nav-list");
    const openGroups = getOpenGroups();

    navList.innerHTML = (CONFIG.MODULES || [])
      .filter((entry) => !entry.hiddenInNav)
      .map((entry) => {
        if (entry.type === "group" && Array.isArray(entry.children)) {
          const isOpen = Boolean(openGroups[entry.id]);
          const childTitles = entry.children.map((c) => c.navLabel).join(", ");
          return `
            <div class="nav-group ${isOpen ? "is-open" : ""}" data-group-id="${escapeHtml(entry.id)}">
              <button
                type="button"
                class="nav-item nav-group-toggle"
                data-group-toggle="${escapeHtml(entry.id)}"
                title="${escapeHtml(entry.navLabel)} (${escapeHtml(childTitles)})"
                aria-expanded="${isOpen}"
              >
                <span class="nav-icon" aria-hidden="true">${entry.icon}</span>
                <span class="nav-label">${escapeHtml(entry.navLabel)}</span>
                <span class="nav-chevron" aria-hidden="true">
                  <i data-lucide="chevron-down"></i>
                </span>
              </button>
              <div class="nav-submenu">
                ${entry.children.map((child) => renderNavModuleRow(child, true)).join("")}
              </div>
            </div>
          `;
        }
        return renderNavModuleRow(entry, false);
      })
      .join("");

    // Navigazione moduli e sottomoduli
    navList.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => navigate(btn.dataset.view));
    });

    // Apertura/chiusura gruppo espandibile (es. Inventari)
    navList.querySelectorAll("[data-group-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const groupId = btn.dataset.groupToggle;
        const sidebar = document.getElementById("sidebar");
        const groups = getOpenGroups();

        // Se la sidebar è compressa ad icon-rail, aprila in overlay e mostra il gruppo
        if (!sidebar.classList.contains("open")) {
          setSidebarOpen(true);
          groups[groupId] = true;
        } else {
          groups[groupId] = !groups[groupId];
        }

        saveOpenGroups(groups);
        syncSidebarGroupStates();
      });
    });

    // Toggle 🤩 Accesso rapido
    navList.querySelectorAll(".nav-fav-btn[data-fav-id]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleFavorite(btn.dataset.favId);
      });
    });

    const logsBtn = document.getElementById("nav-logs-btn");
    logsBtn.onclick = () => navigate("logs");

    renderFavoritesNav();
    refreshIcons();
  }

  function renderEnvironmentIndicators() {
    const envBadge = document.getElementById("env-badge");
    const modePill = document.getElementById("topbar-mode-pill");
    if (CONFIG.USE_MOCK) {
      envBadge.textContent = "DEMO";
      envBadge.classList.remove("env-badge--live");
      modePill.textContent = "Mock Locale";
      modePill.classList.remove("mode-pill--live");
    } else {
      envBadge.textContent = "LIVE";
      envBadge.classList.add("env-badge--live");
      modePill.textContent = "Google Apps Script";
      modePill.classList.add("mode-pill--live");
    }
  }

  function showAppShell(user) {
    document.getElementById("login-screen").hidden = true;
    document.getElementById("app-shell").hidden = false;

    const avatarEl = document.getElementById("user-avatar");
    document.getElementById("user-name").textContent = user.nome;
    avatarEl.textContent = getInitials(user.nome);
    avatarEl.title = `${user.nome} (${user.ruolo})`;

    const roleBadge = document.getElementById("user-role-badge");
    roleBadge.textContent = user.ruolo;
    roleBadge.className = `role-badge role-badge--${user.ruolo}`;

    document.getElementById("admin-nav-section").hidden = !Auth.can.canViewLogs();

    applyTheme(getCurrentTheme(), false);
    applySavedSidebarState();
    renderEnvironmentIndicators();
    renderSidebarNav();

    const hashView = location.hash.replace(/^#/, "").trim();
    navigate(hashView || CONFIG.DEFAULT_MODULE);
  }

  async function showLoginScreen() {
    document.getElementById("app-shell").hidden = true;
    document.getElementById("login-screen").hidden = false;
    document.getElementById("login-error").hidden = true;
    document.getElementById("token-input").value = "";
    closeModal();

    const hintBox = document.getElementById("mock-keys-hint");
    const keyList = document.getElementById("mock-key-list");

    if (CONFIG.USE_MOCK) {
      try {
        const demoKeys = await API.getDemoKeys();
        keyList.innerHTML = demoKeys
          .map(
            (item) => `
              <button type="button" class="mock-key-btn" data-fill-token="${escapeHtml(item.token)}">
                <span>
                  <span class="role-badge role-badge--${escapeHtml(item.ruolo)}">${escapeHtml(item.ruolo)}</span>
                  <span style="margin-left:6px;">${escapeHtml(item.nome)}</span>
                </span>
                <code>${escapeHtml(item.token)}</code>
              </button>
            `
          )
          .join("");
        hintBox.hidden = false;

        keyList.querySelectorAll("[data-fill-token]").forEach((btn) => {
          btn.addEventListener("click", () => {
            document.getElementById("token-input").value = btn.dataset.fillToken;
            document.getElementById("login-error").hidden = true;
            document.getElementById("token-input").focus();
          });
        });
      } catch (err) {
        console.warn("Impossibile caricare suggerimenti chiavi demo:", err);
        hintBox.hidden = true;
      }
    } else {
      hintBox.hidden = true;
    }
  }

  /* ----------------------- Inizializzazione app ----------------------- */

  function bindShellEvents() {
    const loginForm = document.getElementById("login-form");
    const loginError = document.getElementById("login-error");
    const loginBtn = document.getElementById("login-submit-btn");
    const tokenInput = document.getElementById("token-input");

    document.getElementById("toggle-token-btn").addEventListener("click", () => {
      tokenInput.type = tokenInput.type === "password" ? "text" : "password";
    });

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      loginError.hidden = true;
      loginBtn.disabled = true;
      loginBtn.textContent = "Verifica chiave...";

      try {
        const user = await Auth.loginWithToken(tokenInput.value);
        showAppShell(user);
        toast(`Benvenuto, ${user.nome}.`);
      } catch (err) {
        loginError.textContent = err.message;
        loginError.hidden = false;
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "Accedi al laboratorio";
      }
    });

    document.getElementById("logout-btn").addEventListener("click", () => {
      Auth.logout();
      history.replaceState(null, "", location.pathname + location.search);
      showLoginScreen();
      toast("Sessione chiusa correttamente.");
    });

    // Toggle sidebar unificato (PC e mobile): rail compressa <-> overlay con sfondo blurrato
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const toggleBtn = document.getElementById("menu-toggle-btn");

    toggleBtn.addEventListener("click", () => {
      setSidebarOpen(!sidebar.classList.contains("open"));
    });

    backdrop.addEventListener("click", closeSidebar);

    // Chiusura rapida con Escape quando non è aperta una modale
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && sidebar.classList.contains("open")) {
        const modalRoot = document.getElementById("modal-root");
        if (modalRoot && !modalRoot.hidden) return;
        closeSidebar();
      }
    });

    // Pulsante rotellina Impostazioni (tema chiaro/scuro e future preferenze)
    const settingsBtn = document.getElementById("settings-btn");
    if (settingsBtn) {
      settingsBtn.addEventListener("click", openSettingsModal);
    }

    // Toggle rapido bookmark nella topbar per il modulo corrente
    const topbarFavBtn = document.getElementById("topbar-fav-btn");
    if (topbarFavBtn) {
      topbarFavBtn.addEventListener("click", () => {
        if (!activeModuleId || activeModuleId === "logs") return;
        toggleFavorite(`module:${activeModuleId}`);
      });
    }

    // Supporto navigazione browser avanti/indietro
    window.addEventListener("hashchange", () => {
      if (!Auth.getUser()) return;
      const hashView = location.hash.replace(/^#/, "").trim();
      if (hashView && hashView !== activeModuleId) {
        navigate(hashView);
      }
    });
  }

  async function init() {
    applyTheme(getCurrentTheme(), false);
    refreshIcons();
    bindShellEvents();
    const user = await Auth.restoreSession();
    if (user) {
      showAppShell(user);
    } else {
      await showLoginScreen();
    }
    refreshIcons();
  }

  window.App = {
    registerModule,
    navigate,
    escapeHtml,
    todayISO,
    formatDateIT,
    formatDateTimeIT,
    toast,
    openModal,
    closeModal,
    confirmDialog,
    isFavorite,
    toggleFavorite,
    openToolPlaceholder,
    refreshIcons
  };

  document.addEventListener("DOMContentLoaded", init);
})();
