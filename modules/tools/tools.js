/* =========================================================================
   TNH Lab Hub — Modulo Tools Hub
   I tool sono definiti in modo centralizzato in js/config.js (CONFIG.TOOLS),
   così ogni utente può fissarli nella sezione 🤩 Accesso rapido della sidebar.
   ========================================================================= */

(function () {
  "use strict";

  function openIntegrationGuide() {
    const snippet = `{
  id: "diluizioni-lnp",
  title: "Calcolatore diluizioni LNP",
  description: "Calcolo rapido volumi fase acquosa/organica.",
  status: "attivo",
  tag: "Formulazione",
  author: "Nome collega",
  url: "./modules/tools/diluizioni/index.html",
  icon: "<svg>...</svg>"
}`;

    App.openModal({
      title: "Collegare un nuovo tool al Tools Hub",
      bodyHtml: `
        <p style="margin-bottom:12px;">
          Ogni tool standalone in HTML/JS puro può essere integrato in pochi passaggi senza toccare il router principale:
        </p>
        <ol style="margin:0 0 14px 18px;padding:0;font-size:13px;line-height:1.75;">
          <li>Salva i file del tool in una sottocartella di <code>modules/tools/&lt;nome-tool&gt;/</code>.</li>
          <li>Apri <code>js/config.js</code> e aggiungi un oggetto all'array <code>CONFIG.TOOLS</code>.</li>
          <li>Gli utenti potranno fissarlo nella sidebar con il pulsante 🤩.</li>
        </ol>
        <pre class="code-block">${App.escapeHtml(snippet)}</pre>
      `,
      footerHtml: `<button type="button" class="btn btn-primary" data-modal-close>Ho capito</button>`
    });
  }

  function renderGrid(container) {
    const grid = container.querySelector("#tools-grid");
    if (!grid) return;
    const tools = Array.isArray(CONFIG.TOOLS) ? CONFIG.TOOLS : [];

    const cardsHtml = tools
      .map((tool) => {
        const isReady = tool.status === "attivo" && (Boolean(tool.moduleId) || Boolean(tool.url));
        const favId = `tool:${tool.id}`;
        const isFav = App.isFavorite(favId);

        return `
          <article class="tool-card">
            <div class="tool-card-top">
              <div class="tool-icon" aria-hidden="true">${tool.icon}</div>
              <div class="tool-card-badges">
                <button
                  type="button"
                  class="fav-toggle-btn ${isFav ? "active" : ""}"
                  data-tool-fav="${App.escapeHtml(favId)}"
                  title="${isFav ? "Rimuovi da Accesso rapido" : "Fissa in Accesso rapido"}"
                  aria-label="${isFav ? "Rimuovi da Accesso rapido" : "Fissa in Accesso rapido"}"
                  aria-pressed="${isFav}"
                >🤩</button>
                <span class="badge ${isReady ? "badge--ok" : "badge--basso"}">
                  <span class="badge-dot"></span>
                  ${isReady ? "Attivo" : "In preparazione"}
                </span>
              </div>
            </div>

            <div>
              <h3>${App.escapeHtml(tool.title)}</h3>
              <p>${App.escapeHtml(tool.description)}</p>
            </div>

            <div class="tool-meta">
              <span class="badge badge--neutral">${App.escapeHtml(tool.tag)}</span>
              <span>${App.escapeHtml(tool.author)}</span>
            </div>

            <div class="tool-card-actions">
              ${
                isReady && tool.moduleId
                  ? `<button type="button" class="btn btn-primary btn-sm" data-tool-open-mod="${App.escapeHtml(tool.moduleId)}">Apri tool</button>`
                  : isReady
                    ? `<a href="${App.escapeHtml(tool.url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Apri tool</a>`
                    : `<button type="button" class="btn btn-secondary btn-sm" data-tool-preview="${App.escapeHtml(tool.id)}">Dettagli integrazione</button>`
              }
            </div>
          </article>
        `;
      })
      .join("");

    const addSlotHtml = `
      <article class="tool-card tool-card--add">
        <div class="tool-icon" style="background:var(--color-bg);color:var(--color-text-muted);" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </div>
        <div>
          <h3>Nuovo tool del team</h3>
          <p>Hai preparato uno script o calcolatore in HTML/JS? Collegalo qui in un minuto.</p>
        </div>
        <div class="tool-card-actions">
          <button type="button" class="btn btn-ghost btn-sm" id="tools-card-guide-btn" style="color:var(--color-primary);padding-left:0;">
            Vedi istruzioni →
          </button>
        </div>
      </article>
    `;

    grid.innerHTML = cardsHtml + addSlotHtml;

    grid.querySelectorAll("[data-tool-open-mod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        App.navigate(btn.dataset.toolOpenMod);
      });
    });

    grid.querySelectorAll("[data-tool-preview]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tool = tools.find((t) => t.id === btn.dataset.toolPreview);
        if (tool) App.openToolPlaceholder(tool);
      });
    });

    grid.querySelectorAll("[data-tool-fav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const favId = btn.dataset.toolFav;
        const active = App.toggleFavorite(favId);
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", String(active));
        btn.title = active ? "Rimuovi da Accesso rapido" : "Fissa in Accesso rapido";
        btn.setAttribute("aria-label", btn.title);
      });
    });

    const cardGuideBtn = grid.querySelector("#tools-card-guide-btn");
    if (cardGuideBtn) cardGuideBtn.addEventListener("click", openIntegrationGuide);
  }

  App.registerModule("tools", {
    mount(container) {
      renderGrid(container);
      const guideBtn = container.querySelector("#tools-guide-btn");
      if (guideBtn) guideBtn.addEventListener("click", openIntegrationGuide);
    }
  });
})();
