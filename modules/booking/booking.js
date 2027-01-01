(function () {
  "use strict";

  const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxZpE2-rOtjuZTziiZN-CsWn4jEz9LnRaSvPRl-aI6VRYkl5tNgQz9EbkcnD6KcOdA/exec";

  function reloadCalendar(rootEl) {
    const iframe = rootEl.querySelector("#bk-gcal-iframe");
    if (!iframe || !iframe.src || iframe.src.includes("INCOLLA_QUI")) return;
    const url = new URL(iframe.src);
    url.searchParams.set("_ts", Date.now());
    iframe.src = url.toString();
  }

  App.registerModule("booking", {
    mount(container) {
      const form = container.querySelector("#bk-form");
      const dateInput = container.querySelector("#bk-date");
      const errEl = container.querySelector("#bk-error");
      const okEl = container.querySelector("#bk-ok");
      const submitBtn = container.querySelector("#bk-submit-btn");
      const refreshBtn = container.querySelector("#bk-refresh-cal");

      if (!form || !dateInput) return;

      dateInput.value = App.todayISO();

      if (refreshBtn) {
        refreshBtn.addEventListener("click", () => reloadCalendar(container));
      }

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        errEl.hidden = true;
        okEl.hidden = true;
        submitBtn.disabled = true;
        submitBtn.textContent = "Salvataggio...";

        const date = dateInput.value;
        const startVal = container.querySelector("#bk-start").value;
        const endVal = container.querySelector("#bk-end").value;

        const payload = {
          instrument: container.querySelector("#bk-instrument").value,
          user: container.querySelector("#bk-user").value.trim(),
          start: new Date(`${date}T${startVal}:00`).toISOString(),
          end: new Date(`${date}T${endVal}:00`).toISOString(),
          notes: container.querySelector("#bk-note").value.trim()
        };

        try {
          const res = await fetch(SCRIPT_URL, {
            method: "POST",
            body: JSON.stringify(payload),
            headers: { "Content-Type": "text/plain;charset=utf-8" }
          });
          const data = await res.json();

          if (data.status === "ok") {
            okEl.textContent = data.message || "Prenotazione confermata!";
            okEl.hidden = false;
            container.querySelector("#bk-note").value = "";
            if (App.toast) App.toast("Prenotazione confermata su Google Calendar!");
            setTimeout(() => reloadCalendar(container), 800);
          } else {
            errEl.textContent = data.message || "Impossibile completare la prenotazione.";
            errEl.hidden = false;
          }
        } catch (err) {
          errEl.textContent = "Errore di rete: " + err.message;
          errEl.hidden = false;
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = "Prenota Slot";
        }
      });
    },
    unmount() {}
  });
})();