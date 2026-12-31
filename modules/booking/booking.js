/* =========================================================================
   TNH Lab Hub — Modulo Prenotazione Strumenti
   Visualizza gli strumenti del laboratorio, permette prenotazioni con
   controllo anti-sovrapposizione oraria e filtri per strumento/data.
   ========================================================================= */

(function () {
  "use strict";

  let instruments = [];
  let bookings = [];
  let rootEl = null;

  function getInstrumentById(id) {
    return instruments.find((i) => i.id === id) || null;
  }

  function countTodayBookings(instId) {
    const today = App.todayISO();
    return bookings.filter((b) => b.instrument_id === instId && b.data === today).length;
  }

  /* ----------------------- Rendering UI ----------------------- */

  function renderInstrumentCards() {
    const grid = rootEl.querySelector("#bk-instrument-grid");
    const selectedFilter = rootEl.querySelector("#bk-filter-instrument").value;

    grid.innerHTML = instruments
      .map((inst) => {
        const countToday = countTodayBookings(inst.id);
        const isSelected = selectedFilter === inst.id;
        return `
          <div class="instrument-card ${isSelected ? "selected" : ""}" data-inst-id="${App.escapeHtml(inst.id)}" style="--inst-color:${App.escapeHtml(inst.colore || "#b31217")};">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <h4>${App.escapeHtml(inst.nome)}</h4>
            </div>
            <div class="text-small text-muted">${App.escapeHtml(inst.posizione || "")}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:4px;">
              <span class="badge badge--neutral">${App.escapeHtml(inst.categoria || "Strumento")}</span>
              <span class="text-small tabular text-muted">${countToday} oggi</span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function populateInstrumentSelects() {
    const formSelect = rootEl.querySelector("#bk-instrument");
    const filterSelect = rootEl.querySelector("#bk-filter-instrument");
    const prevForm = formSelect.value;
    const prevFilter = filterSelect.value;

    formSelect.innerHTML = instruments
      .map((inst) => `<option value="${App.escapeHtml(inst.id)}">${App.escapeHtml(inst.nome)}</option>`)
      .join("");

    filterSelect.innerHTML =
      `<option value="">Tutti gli strumenti</option>` +
      instruments
        .map((inst) => `<option value="${App.escapeHtml(inst.id)}">${App.escapeHtml(inst.nome)}</option>`)
        .join("");

    if (prevForm && getInstrumentById(prevForm)) formSelect.value = prevForm;
    if (prevFilter && getInstrumentById(prevFilter)) filterSelect.value = prevFilter;
  }

  function renderBookingsTable() {
    const instFilter = rootEl.querySelector("#bk-filter-instrument").value;
    const dateFilter = rootEl.querySelector("#bk-filter-date").value;
    const tbody = rootEl.querySelector("#bk-tbody");
    const countLabel = rootEl.querySelector("#bk-count-label");
    const canEdit = Auth.can.canEditRow();
    const canDelete = Auth.can.canDeleteRow();
    const showActions = canEdit || canDelete;

    rootEl.querySelector("#bk-actions-col").hidden = !showActions;

    const filtered = bookings.filter((b) => {
      if (instFilter && b.instrument_id !== instFilter) return false;
      if (dateFilter && b.data !== dateFilter) return false;
      return true;
    });

    countLabel.textContent = `${filtered.length} prenotazion${filtered.length === 1 ? "e" : "i"}`;

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="${showActions ? 6 : 5}">
            <div class="empty-state">
              <p>Nessuna prenotazione trovata per i filtri selezionati.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered
      .map((b) => {
        const inst = getInstrumentById(b.instrument_id);
        return `
          <tr data-id="${App.escapeHtml(b.id)}">
            <td class="tabular" style="font-weight:600;white-space:nowrap;">${App.escapeHtml(App.formatDateIT(b.data))}</td>
            <td class="tabular" style="white-space:nowrap;">
              <span class="badge badge--info">${App.escapeHtml(b.ora_inizio)} – ${App.escapeHtml(b.ora_fine)}</span>
            </td>
            <td>
              <div class="cell-primary" style="display:flex;align-items:center;gap:7px;">
                <span style="width:8px;height:8px;border-radius:50%;background:${App.escapeHtml(inst ? inst.colore : "#b31217")};flex-shrink:0;"></span>
                ${App.escapeHtml(inst ? inst.nome : b.instrument_id)}
              </div>
              <div class="cell-sub">${App.escapeHtml(inst ? inst.posizione : "")}</div>
            </td>
            <td>${App.escapeHtml(b.utente)}</td>
            <td class="text-small">${App.escapeHtml(b.nota || "—")}</td>
            ${
              showActions
                ? `
                  <td>
                    <div class="row-actions">
                      ${
                        canEdit
                          ? `
                            <button type="button" class="btn-icon" data-action="edit" title="Modifica prenotazione">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                            </button>
                          `
                          : ""
                      }
                      ${
                        canDelete
                          ? `
                            <button type="button" class="btn-icon btn-icon--danger" data-action="delete" title="Elimina prenotazione">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                            </button>
                          `
                          : ""
                      }
                    </div>
                  </td>
                `
                : ""
            }
          </tr>
        `;
      })
      .join("");
  }

  /* ----------------------- Modifica (solo admin) ----------------------- */

  function openEditModal(booking) {
    App.openModal({
      title: `Modifica prenotazione — ${booking.id}`,
      size: "sm",
      bodyHtml: `
        <form id="bk-edit-form" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label class="form-label" for="bke-inst">Strumento</label>
            <select id="bke-inst" class="form-control">
              ${instruments
                .map(
                  (i) =>
                    `<option value="${App.escapeHtml(i.id)}" ${i.id === booking.instrument_id ? "selected" : ""}>${App.escapeHtml(i.nome)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div>
            <label class="form-label" for="bke-date">Data</label>
            <input type="date" id="bke-date" class="form-control tabular" required value="${App.escapeHtml(booking.data)}">
          </div>
          <div class="form-grid">
            <div>
              <label class="form-label" for="bke-start">Ora inizio</label>
              <input type="time" id="bke-start" class="form-control tabular" required value="${App.escapeHtml(booking.ora_inizio)}">
            </div>
            <div>
              <label class="form-label" for="bke-end">Ora fine</label>
              <input type="time" id="bke-end" class="form-control tabular" required value="${App.escapeHtml(booking.ora_fine)}">
            </div>
          </div>
          <div>
            <label class="form-label" for="bke-note">Nota</label>
            <textarea id="bke-note" class="form-control">${App.escapeHtml(booking.nota)}</textarea>
          </div>
          <p id="bke-error" class="form-error" hidden></p>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Annulla</button>
        <button type="submit" form="bk-edit-form" class="btn btn-primary" id="bke-save-btn">Salva</button>
      `,
      onOpen: (dialog) => {
        dialog.querySelector("#bk-edit-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const errEl = dialog.querySelector("#bke-error");
          const saveBtn = dialog.querySelector("#bke-save-btn");
          errEl.hidden = true;
          saveBtn.disabled = true;

          try {
            await API.updateBooking(booking.id, {
              instrument_id: dialog.querySelector("#bke-inst").value,
              data: dialog.querySelector("#bke-date").value,
              ora_inizio: dialog.querySelector("#bke-start").value,
              ora_fine: dialog.querySelector("#bke-end").value,
              nota: dialog.querySelector("#bke-note").value.trim()
            });
            App.closeModal();
            App.toast("Prenotazione aggiornata.");
            await refreshData();
          } catch (err) {
            errEl.textContent = err.message;
            errEl.hidden = false;
            saveBtn.disabled = false;
          }
        });
      }
    });
  }

  /* ----------------------- Dati ed Eventi ----------------------- */

  async function refreshData() {
    const [instList, bookingList] = await Promise.all([API.getInstruments(), API.getBookings()]);
    instruments = instList;
    bookings = bookingList;
    populateInstrumentSelects();
    renderInstrumentCards();
    renderBookingsTable();
  }

  function applyRoleControls() {
    const canBook = Auth.can.canCreateBooking();
    rootEl.querySelector("#bk-form").hidden = !canBook;
    rootEl.querySelector("#bk-viewer-notice").hidden = canBook;
  }

  function bindEvents() {
    rootEl.querySelector("#bk-date").value = App.todayISO();

    // Click su card strumento: sincronizza filtro e form
    rootEl.querySelector("#bk-instrument-grid").addEventListener("click", (e) => {
      const card = e.target.closest("[data-inst-id]");
      if (!card) return;
      const instId = card.dataset.instId;
      const filterEl = rootEl.querySelector("#bk-filter-instrument");
      const formEl = rootEl.querySelector("#bk-instrument");

      if (filterEl.value === instId) {
        filterEl.value = "";
      } else {
        filterEl.value = instId;
        formEl.value = instId;
      }
      renderInstrumentCards();
      renderBookingsTable();
    });

    // Filtri elenco
    rootEl.querySelector("#bk-filter-instrument").addEventListener("change", () => {
      renderInstrumentCards();
      renderBookingsTable();
    });
    rootEl.querySelector("#bk-filter-date").addEventListener("change", renderBookingsTable);

    rootEl.querySelector("#bk-today-btn").addEventListener("click", () => {
      rootEl.querySelector("#bk-filter-date").value = App.todayISO();
      renderBookingsTable();
    });

    rootEl.querySelector("#bk-reset-btn").addEventListener("click", () => {
      rootEl.querySelector("#bk-filter-instrument").value = "";
      rootEl.querySelector("#bk-filter-date").value = "";
      renderInstrumentCards();
      renderBookingsTable();
    });

    // Invio nuova prenotazione
    const form = rootEl.querySelector("#bk-form");
    const errEl = rootEl.querySelector("#bk-error");
    const submitBtn = rootEl.querySelector("#bk-submit-btn");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      submitBtn.disabled = true;

      const payload = {
        instrument_id: rootEl.querySelector("#bk-instrument").value,
        data: rootEl.querySelector("#bk-date").value,
        ora_inizio: rootEl.querySelector("#bk-start").value,
        ora_fine: rootEl.querySelector("#bk-end").value,
        nota: rootEl.querySelector("#bk-note").value.trim()
      };

      try {
        await API.createBooking(payload);
        rootEl.querySelector("#bk-note").value = "";
        App.toast("Prenotazione confermata.");
        await refreshData();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.hidden = false;
      } finally {
        submitBtn.disabled = false;
      }
    });

    // Azioni modifica/elimina su riga (admin)
    rootEl.querySelector("#bk-tbody").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const tr = btn.closest("tr[data-id]");
      if (!tr) return;
      const booking = bookings.find((b) => b.id === tr.dataset.id);
      if (!booking) return;

      if (btn.dataset.action === "edit") {
        openEditModal(booking);
        return;
      }

      if (btn.dataset.action === "delete") {
        const inst = getInstrumentById(booking.instrument_id);
        const ok = await App.confirmDialog({
          title: "Elimina prenotazione",
          message: `Rimuovere la prenotazione di ${booking.utente} per ${inst ? inst.nome : booking.instrument_id} il ${App.formatDateIT(booking.data)} (${booking.ora_inizio}–${booking.ora_fine})?`,
          confirmLabel: "Elimina",
          danger: true
        });
        if (!ok) return;
        try {
          await API.deleteBooking(booking.id);
          App.toast("Prenotazione eliminata.");
          await refreshData();
        } catch (err) {
          App.toast(err.message, "error");
        }
      }
    });
  }

  App.registerModule("booking", {
    async mount(container) {
      rootEl = container;
      applyRoleControls();
      bindEvents();
      try {
        await refreshData();
      } catch (err) {
        App.toast(err.message, "error");
      }
    },
    unmount() {
      rootEl = null;
    }
  });
})();
