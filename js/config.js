/* =========================================================================
   TNH Lab Hub — Configurazione centralizzata
   Modifica questo file per collegare un backend reale (es. Google Apps Script),
   registrare nuovi moduli/inventari nella sidebar o nuovi tool nel Tools Hub.
   ========================================================================= */

window.CONFIG = {
  APP_NAME: "TNH Lab Hub",
  APP_VERSION: "1.1.0",

  // Imposta su false quando colleghi il backend Google Apps Script
  USE_MOCK: false,

  // URL della Web App Google Apps Script distribuita (es. https://script.google.com/macros/s/.../exec)
  API_URL: "https://script.google.com/macros/s/AKfycbxTuxIUTfnLNOrXrgHvcoCPQqGx9gqfCExpIMzX5KsGZwLEqQXPRPjfUufEk4RFn6k/exec",

  // Percorso del database di esempio usato in modalità USE_MOCK: true
  MOCK_DB_URL: "./data/mock_db.json",

  // Chiavi usate in localStorage
  STORAGE_KEYS: {
    TOKEN: "tnh_lab_token",
    USER: "tnh_lab_user",
    MOCK_DB: "tnh_lab_mock_db_v4",
    SIDEBAR_COLLAPSED: "tnh_lab_sidebar_collapsed",
    OPEN_GROUPS: "tnh_lab_open_groups",
    FAVORITES_PREFIX: "tnh_lab_favorites_"
  },

  // Modulo aperto di default dopo il login
  DEFAULT_MODULE: "inventory",

  // Soglie automatiche indicative per ricalcolare stato_scorta con i pulsanti +/-
  LOW_STOCK_THRESHOLDS: {
    mg: 50,
    mL: 2,
    vial: 1
  },

  // Passo di incremento/decremento rapido per unità
  QTY_STEP_BY_UNIT: {
    mg: 10,
    mL: 0.5,
    vial: 1
  },

  // Elenco dei moduli e gruppi registrati nella sidebar.
  // - Per aggiungere un modulo singolo: inserisci un oggetto con id, navLabel, htmlPath, jsPath.
  // - Per una voce espandibile: inserisci type: "group" e l'array children.
  // - Per un modulo futuro: imposta status: "in_preparazione" (mostra una pagina segnaposto).
  MODULES: [
    {
      id: "inventari-group",
      type: "group",
      navLabel: "Inventari",
      defaultOpen: true,
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
      children: [
        {
          id: "inventory",
          navLabel: "Lipidi",
          title: "Inventario Lipidi",
          subtitle: "Gestione rapida vial aperte/chiuse (freezer -20 °C), riepilogo acquisti e stima 3C",
          htmlPath: "./modules/inventory/inventory.html",
          jsPath: "./modules/inventory/inventory.js",
          status: "attivo",
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="12" r="3"/><circle cx="17" cy="8" r="2.2"/><circle cx="17" cy="16" r="2.2"/><line x1="11.7" y1="10.7" x2="15" y2="9"/><line x1="11.7" y1="13.3" x2="15" y2="15"/></svg>`
        },
        {
          id: "inv-consumabili",
          navLabel: "Consumabili",
          title: "Inventario Consumabili",
          subtitle: "Puntali, falcon, piastre, cuvette, filtri e plasticware",
          status: "in_preparazione",
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="10" x2="9" y2="20"/></svg>`,
          plannedNotes: "Modulo predisposto per gestire plasticware e consumabili di laboratorio (scorta minima, confezioni, fornitore, codice catalogo e riordino).",
          plannedFields: [
            "Categoria (puntali, provette, piastre, cuvette, filtri, DPI)",
            "Formato / volume e quantità per confezione",
            "Confezioni residue e soglia di riordino",
            "Fornitore, codice catalogo e posizione magazzino"
          ]
        },
        {
          id: "inv-reagenti",
          navLabel: "Reagenti",
          title: "Inventario Reagenti",
          subtitle: "Solventi, buffer, kit e composti chimici",
          status: "in_preparazione",
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6.2L4.9 18.1A2 2 0 0 0 6.6 21h10.8a2 2 0 0 0 1.7-2.9L14 9.2V3"/><path d="M7.2 15h9.6"/></svg>`,
          plannedNotes: "Modulo predisposto per reagenti generali, solventi organici, buffer e kit analitici, con attenzione a scadenza e frasi di sicurezza.",
          plannedFields: [
            "Nome reagente, CAS, purezza / grado",
            "Pittogrammi di rischio / conservazione (armadio infiammabili, frigo, -20 °C)",
            "Lotto, data apertura, scadenza e volume residuo",
            "Fornitore, codice catalogo e link scheda di sicurezza (SDS)"
          ]
        },
        {
          id: "inv-anticorpi",
          navLabel: "Anticorpi (FC)",
          title: "Inventario Anticorpi — Flow Cytometry",
          subtitle: "Stock anticorpi, fluorocromi, cloni e validazione",
          status: "in_preparazione",
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 13v8"/><path d="M12 13 5 4"/><path d="M12 13 19 4"/><path d="M8.5 8.5 6 6"/><path d="M15.5 8.5 18 6"/></svg>`,
          plannedNotes: "Modulo predisposto da definire con la responsabile Flow Cytometry e da collegare al futuro tool di Design panelli anticorpi.",
          plannedFields: [
            "Target / Antigene, Specie ospite e Reattività",
            "Clone, Isotopo e Fluorocromo / Canale di emissione",
            "Diluizione consigliata, lotto, volume residuo e scadenza",
            "Fornitore, codice catalogo e note di validazione"
          ]
        }
      ]
    },
    {
      id: "booking",
      navLabel: "Prenotazione Strumenti",
      title: "Prenotazione Strumenti",
      subtitle: "Calendario e controllo sovrapposizioni per la strumentazione condivisa",
      htmlPath: "./modules/booking/booking.html",
      jsPath: "./modules/booking/booking.js",
      status: "attivo",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/></svg>`
    },
    {
      id: "tools",
      navLabel: "Tools Hub",
      title: "Tools Hub",
      subtitle: "Applicativi interni HTML/JS sviluppati dal team di ricerca",
      htmlPath: "./modules/tools/tools.html",
      jsPath: "./modules/tools/tools.js",
      status: "attivo",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>`
    },
    {
      id: "formulation",
      navLabel: "Formulazioni lipidiche",
      title: "Calcolatore Formulazioni Lipidiche",
      subtitle: "Molar ratio, mass fraction, volumi (µL), preset TNH e check concentrazioni stock",
      htmlPath: "./modules/formulation/formulation.html",
      jsPath: "./modules/formulation/formulation.js",
      status: "attivo",
      hiddenInNav: true,
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M9 8h6"/><path d="M9 12h4"/></svg>`
    }
  ],

  // Catalogo centralizzato dei tool del team (così possono essere fissati in "Accesso rapido")
  // Quando un tool è pronto: imposta status: "attivo" e `moduleId` (interno) oppure `url` (esterno).
  TOOLS: [
    {
      id: "lipid-formulation",
      title: "Formulazioni lipidiche",
      description:
        "Calcolatore basato sul foglio Excel interno per batch lipidici/LNP (rapporti molari, preset 3C/Mimic/Sph, volumi in µL e check stock).",
      status: "attivo",
      tag: "Formulazione",
      author: "TNH Lab",
      moduleId: "formulation",
      url: "",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M9 8h6"/><path d="M9 12h4"/></svg>`
    },
    {
      id: "fc-panel-design",
      title: "Design panelli anticorpi (FC)",
      description:
        "Costruisci panelli per Flow Cytometry scegliendo target, fluorocromi e canali del citometro, integrato in futuro con l'inventario anticorpi.",
      status: "in_preparazione",
      tag: "Flow Cytometry",
      author: "Team FC",
      url: "",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 13v8"/><path d="M12 13 5 4"/><path d="M12 13 19 4"/><path d="M8.5 8.5 6 6"/><path d="M15.5 8.5 18 6"/></svg>`
    },
    {
      id: "spectra-conc",
      title: "Calcolo concentrazione da spettri",
      description:
        "Carica spettri UV-Vis (CSV/TXT) per stimare la concentrazione molare o mg/mL tramite retta di taratura o legge di Lambert-Beer.",
      status: "in_preparazione",
      tag: "Analisi dati",
      author: "Team Caratterizzazione",
      url: "",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`
    },
    {
      id: "plate-layout",
      title: "Editor layout piastre",
      description:
        "Progetta mappe per piastre 24/96/384 pozzetti con replicati, controlli positivi/negativi e condizioni sperimentali esportabili in CSV.",
      status: "in_preparazione",
      tag: "Planning sperimentale",
      author: "Team Formulazioni",
      url: "",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.2"/><circle cx="12" cy="8.5" r="1.2"/><circle cx="15.5" cy="8.5" r="1.2"/><circle cx="8.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="15.5" cy="12" r="1.2"/><circle cx="8.5" cy="15.5" r="1.2"/><circle cx="12" cy="15.5" r="1.2"/><circle cx="15.5" cy="15.5" r="1.2"/></svg>`
    }
  ]
};
