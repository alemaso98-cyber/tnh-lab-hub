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
      icon: `<i data-lucide="package"></i>`,
      children: [
        {
          id: "inventory",
          navLabel: "Lipidi",
          title: "Inventario Lipidi",
          subtitle: "Gestione rapida vial aperte/chiuse (freezer -20 °C), riepilogo acquisti e stima 3C",
          htmlPath: "./modules/inventory/inventory.html",
          jsPath: "./modules/inventory/inventory.js",
          status: "attivo",
          icon: `<i data-lucide="atom"></i>`
        },
        {
          id: "inv-consumabili",
          navLabel: "Consumabili",
          title: "Inventario Consumabili",
          subtitle: "Puntali, falcon, piastre, cuvette, filtri e plasticware",
          status: "in_preparazione",
          icon: `<i data-lucide="box"></i>`,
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
          icon: `<i data-lucide="flask-conical"></i>`,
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
          icon: `<i data-lucide="microscope"></i>`,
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
      icon: `<i data-lucide="calendar-check"></i>`
    },
    {
      id: "tools",
      navLabel: "Tools Hub",
      title: "Tools Hub",
      subtitle: "Applicativi interni HTML/JS sviluppati dal team di ricerca",
      htmlPath: "./modules/tools/tools.html",
      jsPath: "./modules/tools/tools.js",
      status: "attivo",
      icon: `<i data-lucide="wrench"></i>`
    },
    {
      id: "formulation",
      navLabel: "Formulazioni lipidiche",
      title: "Calcolatore Formulazioni Lipidiche",
      subtitle: "Molar ratio, mass fraction, volumi (µL), preset TNH e check concentrazioni stock",
      htmlPath: "./modules/formulation/formulation_embed.html",
      jsPath: "",
      status: "attivo",
      hiddenInNav: true,
      icon: `<i data-lucide="beaker"></i>`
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
      icon: `<i data-lucide="beaker"></i>`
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
      icon: `<i data-lucide="microscope"></i>`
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
      icon: `<i data-lucide="activity"></i>`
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
      icon: `<i data-lucide="grid-3x3"></i>`
    }
  ]
};
