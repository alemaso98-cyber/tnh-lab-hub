/* =========================================================================
   TNH Lab Hub — Strato di astrazione dati (API)
   - Se CONFIG.USE_MOCK === true: legge/scrive su localStorage partendo da mock_db.json
   - Se CONFIG.USE_MOCK === false: invia chiamate POST JSON a CONFIG.API_URL
     includendo la chiave personale (`token`) per Google Apps Script.
   ========================================================================= */

(function () {
  "use strict";

  const ROLE_LABELS = {
    admin: "admin",
    member: "member",
    viewer: "viewer"
  };

  /* --------------------------- Helper interni --------------------------- */

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const stamp = Date.now().toString(36).slice(-4).toUpperCase();
    return `${prefix}-${stamp}${rand}`;
  }

  function todayISO() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function sanitizeUser(user) {
    if (!user) return null;
    return {
      nome: user.nome,
      ruolo: ROLE_LABELS[user.ruolo] || "viewer",
      email: user.email || ""
    };
  }

  function computeStockStatus(quantity, unit, fallbackStatus) {
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) return "esaurito";
    const threshold = CONFIG.LOW_STOCK_THRESHOLDS[unit];
    if (typeof threshold === "number" && qty <= threshold) return "basso";
    return fallbackStatus === "basso" ? "ok" : "ok";
  }

  function timeToMinutes(hhmm) {
    if (!hhmm || typeof hhmm !== "string") return NaN;
    const parts = hhmm.split(":");
    if (parts.length !== 2) return NaN;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return NaN;
    return h * 60 + m;
  }

  function hasBookingOverlap(bookings, candidate, excludeId) {
    const candStart = timeToMinutes(candidate.ora_inizio);
    const candEnd = timeToMinutes(candidate.ora_fine);
    return bookings.some((b) => {
      if (excludeId && b.id === excludeId) return false;
      if (b.instrument_id !== candidate.instrument_id) return false;
      if (b.data !== candidate.data) return false;
      const start = timeToMinutes(b.ora_inizio);
      const end = timeToMinutes(b.ora_fine);
      return candStart < end && candEnd > start;
    });
  }

  /* --------------------- Gestione DB mock in localStorage --------------------- */

  let seedPromise = null;

  async function ensureMockDb() {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.MOCK_DB);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.lipids)) {
          return parsed;
        }
      } catch (err) {
        console.warn("Cache mock_db non valida, ricarico da mock_db.json", err);
      }
    }

    if (!seedPromise) {
      seedPromise = fetch(CONFIG.MOCK_DB_URL, { cache: "no-store" })
        .then((res) => {
          if (!res.ok) {
            throw new Error(`Impossibile leggere ${CONFIG.MOCK_DB_URL} (HTTP ${res.status})`);
          }
          return res.json();
        })
        .then((data) => {
          localStorage.setItem(CONFIG.STORAGE_KEYS.MOCK_DB, JSON.stringify(data));
          return data;
        })
        .finally(() => {
          seedPromise = null;
        });
    }

    return seedPromise;
  }

  function saveMockDb(db) {
    localStorage.setItem(CONFIG.STORAGE_KEYS.MOCK_DB, JSON.stringify(db));
  }

  function addLog(db, user, azione, dettaglio) {
    if (!Array.isArray(db.logs)) db.logs = [];
    db.logs.unshift({
      id: generateId("LOG"),
      timestamp: new Date().toISOString(),
      utente: user ? user.nome : "Sistema",
      ruolo: user ? user.ruolo : "system",
      azione,
      dettaglio
    });
    // Mantiene un massimo di 300 voci recenti in mock
    if (db.logs.length > 300) {
      db.logs = db.logs.slice(0, 300);
    }
  }

  function assertMockAuth(db, token, allowedRoles) {
    const found = db.users.find((u) => u.token === token);
    if (!found) {
      throw new Error("Chiave di accesso non valida o sessione scaduta.");
    }
    if (Array.isArray(allowedRoles) && !allowedRoles.includes(found.ruolo)) {
      throw new Error("Permessi insufficienti per questa operazione.");
    }
    return found;
  }

  /* ---------------------- Chiamata remota (Apps Script) ---------------------- */

  async function remoteRequest(action, payload) {
    if (!CONFIG.API_URL) {
      throw new Error("CONFIG.API_URL non configurato. Inserisci l'URL della Web App Google Apps Script in js/config.js.");
    }

    const token = (payload && payload.token) || localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN) || "";

    // Nota: Content-Type text/plain evita il preflight CORS OPTIONS con Google Apps Script
    const response = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({
        action,
        token,
        payload: payload || {}
      })
    });

    if (!response.ok) {
      throw new Error(`Errore di rete verso il server (HTTP ${response.status})`);
    }

    const json = await response.json();
    if (!json || json.ok === false) {
      throw new Error((json && json.error) || "Errore restituito dal server.");
    }

    return json.data;
  }

  /* ------------------------- Dispatcher unificato ------------------------- */

  async function request(action, payload = {}) {
    if (!CONFIG.USE_MOCK) {
      return remoteRequest(action, payload);
    }

    const db = await ensureMockDb();
    const token = payload.token || localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN) || "";

    switch (action) {
      case "getDemoKeys": {
        return db.users.map((u) => ({
          token: u.token,
          nome: u.nome,
          ruolo: u.ruolo
        }));
      }

      case "login": {
        const user = db.users.find((u) => u.token === (payload.token || "").trim());
        if (!user) {
          throw new Error("Chiave di accesso non riconosciuta.");
        }
        return { user: sanitizeUser(user) };
      }

      case "resetMockDb": {
        assertMockAuth(db, token, ["admin"]);
        localStorage.removeItem(CONFIG.STORAGE_KEYS.MOCK_DB);
        const fresh = await ensureMockDb();
        addLog(fresh, assertMockAuth(fresh, token, ["admin"]), "RESET_DEMO", "Ripristinati i dati iniziali da data/mock_db.json.");
        saveMockDb(fresh);
        return { reset: true };
      }

      /* -------------------- INVENTARIO LIPIDI (Inventory + Purchases) -------------------- */
      case "getLipids": {
        assertMockAuth(db, token, ["viewer", "member", "admin"]);
        return clone(db.lipids || []);
      }

      case "getLipidCatalog": {
        assertMockAuth(db, token, ["viewer", "member", "admin"]);
        return clone(db.lipid_catalog || []);
      }

      case "saveLipidCatalogItem": {
        const user = assertMockAuth(db, token, ["admin"]);
        const item = payload.item || {};
        const nome = String(item.nome || "").trim();
        if (!nome) throw new Error("Nome lipide obbligatorio.");
        if (!Array.isArray(db.lipid_catalog)) db.lipid_catalog = [];

        const mfRaw = String(item.mass_fraction_3c ?? "").replace(",", ".").trim();
        const priceRaw = String(item.prezzo_25mg_eur ?? "").replace(",", ".").trim();
        const rischi = Array.isArray(item.categorie_rischio)
          ? item.categorie_rischio.map((r) => String(r || "").trim()).filter(Boolean)
          : String(item.categorie_rischio || "")
              .split(",")
              .map((r) => r.trim())
              .filter(Boolean);

        const normalized = {
          nome,
          mass_fraction_3c: mfRaw === "" || Number.isNaN(Number(mfRaw)) ? 0 : Number(mfRaw),
          link_prodotto: String(item.link_prodotto || "").trim(),
          link_alt: String(item.link_alt || "").trim(),
          prezzo_25mg_eur: priceRaw === "" || Number.isNaN(Number(priceRaw)) ? "" : Number(priceRaw),
          nota_prezzo: String(item.nota_prezzo || "").trim(),
          nome_completo: String(item.nome_completo || "").trim(),
          categorie_rischio: rischi,
          note_prodotto: String(item.note_prodotto || "").trim(),
          sds_file: String(item.sds_file || "").trim()
        };

        const idx = db.lipid_catalog.findIndex((c) => c.nome.toLowerCase() === nome.toLowerCase());
        if (idx >= 0) {
          db.lipid_catalog[idx] = { ...db.lipid_catalog[idx], ...normalized, nome: db.lipid_catalog[idx].nome };
        } else {
          db.lipid_catalog.push(normalized);
        }

        addLog(db, user, "AGGIORNA_CATALOGO", `Aggiornati dati acquisto / 3C per ${nome}.`);
        saveMockDb(db);
        return clone(normalized);
      }

      case "createLipid": {
        const user = assertMockAuth(db, token, ["member", "admin"]);
        const item = payload.lipid || {};
        const nome = String(item.nome || "").trim();
        if (!nome) throw new Error("Il nome del lipide è obbligatorio.");

        const vialNum = Number(item.vial);
        const mgRaw = item.mg_per_vial === "" || item.mg_per_vial == null ? "" : Number(item.mg_per_vial);
        const concRaw = item.conc_mg_ml === "" || item.conc_mg_ml == null ? "" : Number(item.conc_mg_ml);
        const stato = String(item.stato || "chiuso").toLowerCase() === "aperto" ? "aperto" : "chiuso";
        const posizione = String(item.posizione || "backup").toLowerCase() === "chimico" ? "chimico" : "backup";
        let forma = String(item.forma || "").toLowerCase();
        if (!["polvere", "soluzione", ""].includes(forma)) forma = concRaw !== "" ? "soluzione" : "";

        const newLipid = {
          id: item.id || generateId("LIP"),
          nome,
          m_lot: String(item.m_lot || "").trim(),
          stato,
          posizione,
          mg_per_vial: Number.isFinite(mgRaw) && mgRaw >= 0 ? mgRaw : "",
          vial: Number.isFinite(vialNum) && vialNum >= 1 ? Math.round(vialNum) : 1,
          forma,
          conc_mg_ml: forma === "polvere" ? "" : Number.isFinite(concRaw) && concRaw >= 0 ? concRaw : "",
          commenti: String(item.commenti || "").trim()
        };

        db.lipids.unshift(newLipid);

        // Aggiunge automaticamente la voce al riepilogo acquisti se è un lipide nuovo
        if (!Array.isArray(db.lipid_catalog)) db.lipid_catalog = [];
        const hasCat = db.lipid_catalog.some((c) => c.nome.toLowerCase() === nome.toLowerCase());
        if (!hasCat) {
          db.lipid_catalog.push({
            nome,
            mass_fraction_3c: 0,
            link_prodotto: "",
            link_alt: "",
            prezzo_25mg_eur: "",
            nota_prezzo: ""
          });
        }

        addLog(
          db,
          user,
          "NUOVA_VIAL",
          `Aggiunto ${newLipid.nome} (M-LOT ${newLipid.m_lot || "—"}): ${newLipid.vial} vial ${newLipid.stato} in ${newLipid.posizione}.`
        );
        saveMockDb(db);
        return clone(newLipid);
      }

      case "updateLipid": {
        const user = assertMockAuth(db, token, ["admin"]);
        const idx = db.lipids.findIndex((l) => l.id === payload.id);
        if (idx === -1) throw new Error("Riga inventario non trovata.");
        const patch = payload.lipid || {};
        const prev = db.lipids[idx];

        const nome = String(patch.nome !== undefined ? patch.nome : prev.nome).trim();
        if (!nome) throw new Error("Il nome del lipide è obbligatorio.");

        const vialNum = patch.vial !== undefined ? Number(patch.vial) : Number(prev.vial);
        const mgRaw = patch.mg_per_vial === "" ? "" : patch.mg_per_vial !== undefined ? Number(patch.mg_per_vial) : prev.mg_per_vial;
        const concRaw = patch.conc_mg_ml === "" ? "" : patch.conc_mg_ml !== undefined ? Number(patch.conc_mg_ml) : prev.conc_mg_ml;
        const stato = String(patch.stato || prev.stato).toLowerCase() === "aperto" ? "aperto" : "chiuso";
        const posizione = String(patch.posizione || prev.posizione).toLowerCase() === "chimico" ? "chimico" : "backup";
        const forma = patch.forma !== undefined ? String(patch.forma).toLowerCase() : prev.forma;

        const updated = {
          id: prev.id,
          nome,
          m_lot: String(patch.m_lot !== undefined ? patch.m_lot : prev.m_lot).trim(),
          stato,
          posizione,
          mg_per_vial: mgRaw === "" || Number.isNaN(Number(mgRaw)) ? "" : Number(mgRaw),
          vial: Number.isFinite(vialNum) && vialNum >= 0 ? Math.round(vialNum) : prev.vial,
          forma: ["polvere", "soluzione", ""].includes(forma) ? forma : "",
          conc_mg_ml: forma === "polvere" || concRaw === "" || Number.isNaN(Number(concRaw)) ? "" : Number(concRaw),
          commenti: String(patch.commenti !== undefined ? patch.commenti : prev.commenti).trim()
        };

        db.lipids[idx] = updated;
        addLog(db, user, "MODIFICA_VIAL", `Modificato ${updated.nome} (M-LOT ${updated.m_lot || "—"}).`);
        saveMockDb(db);
        return clone(updated);
      }

      case "deleteLipid": {
        const user = assertMockAuth(db, token, ["admin"]);
        const idx = db.lipids.findIndex((l) => l.id === payload.id);
        if (idx === -1) throw new Error("Riga inventario non trovata.");
        const [removed] = db.lipids.splice(idx, 1);
        addLog(db, user, "ELIMINA_VIAL", `Eliminato ${removed.nome} (M-LOT ${removed.m_lot || "—"}, ${removed.vial} vial ${removed.stato}).`);
        saveMockDb(db);
        return { id: removed.id };
      }

      case "adjustVialCount": {
        const user = assertMockAuth(db, token, ["member", "admin"]);
        const lipid = db.lipids.find((l) => l.id === payload.id);
        if (!lipid) throw new Error("Riga inventario non trovata.");
        const delta = Math.round(Number(payload.delta));
        if (!Number.isFinite(delta) || delta === 0) throw new Error("Variazione vial non valida.");

        const prev = Number(lipid.vial) || 0;
        const next = Math.max(0, prev + delta);
        lipid.vial = next;

        const sign = delta > 0 ? `+${delta}` : `${delta}`;
        addLog(db, user, "AGGIORNA_VIAL", `${lipid.nome} (${lipid.m_lot || "—"}, ${lipid.stato}): ${prev} → ${next} vial (${sign}).`);
        saveMockDb(db);
        return clone(lipid);
      }

      case "openOneVial": {
        const user = assertMockAuth(db, token, ["member", "admin"]);
        const idx = db.lipids.findIndex((l) => l.id === payload.id);
        if (idx === -1) throw new Error("Riga inventario non trovata.");
        const closed = db.lipids[idx];
        if (closed.stato !== "chiuso") throw new Error("Questa riga è già aperta.");
        if ((Number(closed.vial) || 0) <= 0) throw new Error("Nessuna vial chiusa disponibile.");

        const destPos = String(payload.position || "chimico").toLowerCase() === "backup" ? "backup" : "chimico";

        // Scala 1 vial dal lotto chiuso (se arriva a 0 rimuove la riga)
        closed.vial = Number(closed.vial) - 1;
        if (closed.vial <= 0) {
          db.lipids.splice(idx, 1);
        }

        // Cerca una riga già aperta identica nello stesso freezer; altrimenti la crea
        const match = db.lipids.find(
          (l) =>
            l.stato === "aperto" &&
            l.nome.toLowerCase() === closed.nome.toLowerCase() &&
            (l.m_lot || "").toLowerCase() === (closed.m_lot || "").toLowerCase() &&
            l.posizione === destPos &&
            String(l.conc_mg_ml ?? "") === String(closed.conc_mg_ml ?? "") &&
            String(l.mg_per_vial ?? "") === String(closed.mg_per_vial ?? "")
        );

        if (match) {
          match.vial = (Number(match.vial) || 0) + 1;
        } else {
          db.lipids.unshift({
            id: generateId("LIP"),
            nome: closed.nome,
            m_lot: closed.m_lot,
            stato: "aperto",
            posizione: destPos,
            mg_per_vial: closed.mg_per_vial,
            vial: 1,
            forma: closed.forma,
            conc_mg_ml: closed.conc_mg_ml,
            commenti: closed.commenti
          });
        }

        addLog(
          db,
          user,
          "APRI_VIAL",
          `Aperta 1 vial di ${closed.nome} (M-LOT ${closed.m_lot || "—"}) → spostata in ${destPos}.`
        );
        saveMockDb(db);
        return { opened: true };
      }

      case "finishOpenedVial": {
        const user = assertMockAuth(db, token, ["member", "admin"]);
        const idx = db.lipids.findIndex((l) => l.id === payload.id);
        if (idx === -1) throw new Error("Riga inventario non trovata.");
        const row = db.lipids[idx];

        const prev = Number(row.vial) || 0;
        if (prev <= 1) {
          db.lipids.splice(idx, 1);
        } else {
          row.vial = prev - 1;
        }

        addLog(
          db,
          user,
          "VIAL_TERMINATA",
          `Segnata come terminata 1 vial di ${row.nome} (M-LOT ${row.m_lot || "—"}, ${row.posizione}).`
        );
        saveMockDb(db);
        return { finished: true };
      }

      case "importLipids": {
        const user = assertMockAuth(db, token, ["member", "admin"]);
        const rows = Array.isArray(payload.rows) ? payload.rows : [];
        if (rows.length === 0) throw new Error("Nessuna riga valida trovata nel file CSV.");

        let added = 0;
        let updated = 0;

        rows.forEach((row) => {
          const nome = String(row.nome || "").trim();
          if (!nome) return;

          const cleanNum = (v) => {
            const s = String(v ?? "").replace(",", ".").trim();
            if (!s || s.toLowerCase() === "na") return "";
            const n = Number(s);
            return Number.isFinite(n) && n >= 0 ? n : "";
          };

          const mg = cleanNum(row.mg_per_vial);
          const conc = cleanNum(row.conc_mg_ml);
          const vialRaw = cleanNum(row.vial);
          const statoRaw = String(row.stato || "chiuso").trim().toLowerCase();
          const posRaw = String(row.posizione || "backup").trim().toLowerCase();
          let forma = String(row.forma || "").trim().toLowerCase();
          if (!["polvere", "soluzione"].includes(forma)) {
            if (conc !== "") forma = "soluzione";
            else if (String(row.commenti || "").toLowerCase().includes("powder")) forma = "polvere";
            else forma = "";
          }

          const normalized = {
            id: String(row.id || "").trim() || generateId("LIP"),
            nome,
            m_lot: String(row.m_lot || "").trim(),
            stato: statoRaw === "aperto" ? "aperto" : "chiuso",
            posizione: posRaw === "chimico" ? "chimico" : "backup",
            mg_per_vial: mg,
            vial: vialRaw === "" ? 1 : Math.max(0, Math.round(vialRaw)),
            forma,
            conc_mg_ml: forma === "polvere" ? "" : conc,
            commenti: String(row.commenti || "").trim()
          };

          const existingIdx = row.id ? db.lipids.findIndex((l) => l.id === row.id) : -1;
          if (existingIdx !== -1 && user.ruolo === "admin") {
            db.lipids[existingIdx] = normalized;
            updated++;
          } else {
            if (existingIdx !== -1) normalized.id = generateId("LIP");
            db.lipids.push(normalized);
            added++;
          }

          if (!Array.isArray(db.lipid_catalog)) db.lipid_catalog = [];
          if (!db.lipid_catalog.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) {
            db.lipid_catalog.push({
              nome,
              mass_fraction_3c: 0,
              link_prodotto: "",
              link_alt: "",
              prezzo_25mg_eur: "",
              nota_prezzo: ""
            });
          }
        });

        addLog(db, user, "IMPORT_CSV", `Importate ${added} righe${updated ? ` e aggiornate ${updated}` : ""} nell'inventario lipidi.`);
        saveMockDb(db);
        return { added, updated };
      }

      /* -------------------- PRENOTAZIONI STRUMENTI -------------------- */
      case "getInstruments": {
        assertMockAuth(db, token, ["viewer", "member", "admin"]);
        return clone(db.instruments || []);
      }

      case "getBookings": {
        assertMockAuth(db, token, ["viewer", "member", "admin"]);
        const list = clone(db.bookings || []);
        list.sort((a, b) => {
          const cmpDate = (a.data || "").localeCompare(b.data || "");
          if (cmpDate !== 0) return cmpDate;
          return (a.ora_inizio || "").localeCompare(b.ora_inizio || "");
        });
        return list;
      }

      case "createBooking": {
        const user = assertMockAuth(db, token, ["member", "admin"]);
        const b = payload.booking || {};
        const inst = (db.instruments || []).find((i) => i.id === b.instrument_id);
        if (!inst) throw new Error("Strumento non valido.");
        if (!b.data) throw new Error("Seleziona una data valida.");

        const startMin = timeToMinutes(b.ora_inizio);
        const endMin = timeToMinutes(b.ora_fine);
        if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) {
          throw new Error("L'ora di fine deve essere successiva all'ora di inizio.");
        }

        if (hasBookingOverlap(db.bookings || [], b, null)) {
          throw new Error(`Fascia oraria già occupata su ${inst.nome} per il ${b.data}. Scegli un altro orario.`);
        }

        const newBooking = {
          id: generateId("PRN"),
          instrument_id: b.instrument_id,
          data: b.data,
          ora_inizio: b.ora_inizio,
          ora_fine: b.ora_fine,
          utente: user.nome,
          nota: String(b.nota || "").trim()
        };

        if (!Array.isArray(db.bookings)) db.bookings = [];
        db.bookings.push(newBooking);
        addLog(db, user, "NUOVA_PRENOTAZIONE", `Prenotato ${inst.nome} il ${newBooking.data} (${newBooking.ora_inizio}–${newBooking.ora_fine}).`);
        saveMockDb(db);
        return clone(newBooking);
      }

      case "updateBooking": {
        const user = assertMockAuth(db, token, ["admin"]);
        const idx = (db.bookings || []).findIndex((x) => x.id === payload.id);
        if (idx === -1) throw new Error("Prenotazione non trovata.");
        const patch = payload.booking || {};
        const candidate = { ...db.bookings[idx], ...patch, id: db.bookings[idx].id };
        const inst = (db.instruments || []).find((i) => i.id === candidate.instrument_id);
        if (!inst) throw new Error("Strumento non valido.");

        const startMin = timeToMinutes(candidate.ora_inizio);
        const endMin = timeToMinutes(candidate.ora_fine);
        if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) {
          throw new Error("L'ora di fine deve essere successiva all'ora di inizio.");
        }

        if (hasBookingOverlap(db.bookings, candidate, candidate.id)) {
          throw new Error(`Sovrapposizione oraria rilevata su ${inst.nome} per il ${candidate.data}.`);
        }

        db.bookings[idx] = candidate;
        addLog(db, user, "MODIFICA_PRENOTAZIONE", `Modificata prenotazione ${inst.nome} del ${candidate.data} (${candidate.ora_inizio}–${candidate.ora_fine}).`);
        saveMockDb(db);
        return clone(candidate);
      }

      case "deleteBooking": {
        const user = assertMockAuth(db, token, ["admin"]);
        const idx = (db.bookings || []).findIndex((x) => x.id === payload.id);
        if (idx === -1) throw new Error("Prenotazione non trovata.");
        const [removed] = db.bookings.splice(idx, 1);
        const inst = (db.instruments || []).find((i) => i.id === removed.instrument_id);
        addLog(db, user, "ELIMINA_PRENOTAZIONE", `Eliminata prenotazione ${inst ? inst.nome : removed.instrument_id} del ${removed.data} (${removed.ora_inizio}–${removed.ora_fine}).`);
        saveMockDb(db);
        return { id: removed.id };
      }

      /* -------------------- LOG ATTIVITÀ -------------------- */
      case "getLogs": {
        assertMockAuth(db, token, ["admin"]);
        return clone(db.logs || []);
      }

      default:
        throw new Error(`Azione API non supportata: ${action}`);
    }
  }

  /* ----------------------- Interfaccia pubblica ----------------------- */

  window.API = {
    request,
    getDemoKeys: () => request("getDemoKeys"),
    login: (token) => request("login", { token }),
    resetMockDb: () => request("resetMockDb"),

    // Inventario Lipidi (2 fogli: Inventory + Purchases)
    getLipids: () => request("getLipids"),
    getLipidCatalog: () => request("getLipidCatalog"),
    saveLipidCatalogItem: (item) => request("saveLipidCatalogItem", { item }),
    createLipid: (lipid) => request("createLipid", { lipid }),
    updateLipid: (id, lipid) => request("updateLipid", { id, lipid }),
    deleteLipid: (id) => request("deleteLipid", { id }),
    adjustVialCount: (id, delta) => request("adjustVialCount", { id, delta }),
    openOneVial: (id, position) => request("openOneVial", { id, position }),
    finishOpenedVial: (id) => request("finishOpenedVial", { id }),
    importLipids: (rows) => request("importLipids", { rows }),

    // Prenotazioni Strumenti
    getInstruments: () => request("getInstruments"),
    getBookings: () => request("getBookings"),
    createBooking: (booking) => request("createBooking", { booking }),
    updateBooking: (id, booking) => request("updateBooking", { id, booking }),
    deleteBooking: (id) => request("deleteBooking", { id }),

    // Log
    getLogs: () => request("getLogs")
  };
})();
