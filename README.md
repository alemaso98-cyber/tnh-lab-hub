# TNH Lab Hub

Single Page Application (SPA) leggera e responsive in **HTML, CSS e JavaScript vanilla** (zero framework, zero build step, zero `node_modules`) progettata come gestionale modulare per il laboratorio di ricerca.

## Struttura del progetto

```text
tnh-management/
├── index.html                  # Shell principale (login, sidebar, topbar, contenitore moduli)
├── css/
│   └── style.css               # Tema e variabili CSS in :root, layout responsive
├── js/
│   ├── config.js               # Configurazione centralizzata (USE_MOCK, API_URL, moduli)
│   ├── auth.js                 # Gestione chiave personale in localStorage e permessi ruolo
│   ├── api.js                  # Astrazione dati (localStorage mock / fetch Apps Script)
│   └── app.js                  # Router leggero, caricamento dinamico, modali e log admin
├── data/
│   └── mock_db.json            # Dati dimostrativi (utenti, lipidi, strumenti, prenotazioni, log)
├── modules/
│   ├── inventory/              # Inventario Lipidi (ricerca, filtri, +/-, CSV, modali)
│   ├── booking/                # Prenotazione Strumenti (con controllo anti-sovrapposizione)
│   └── tools/                  # Hub predisposto per collegare nuovi tool HTML/JS del team
└── README.md
```

## Avvio in locale

Poiché l'app carica `data/mock_db.json` e i template HTML dei moduli via `fetch()`, aprila tramite un semplice server locale (non con doppio click su `file://`):

```bash
# Opzione 1: Python
python -m http.server 8000
# Poi apri http://localhost:8000
```

Oppure utilizza l'estensione **Live Server** di VS Code facendo click destro su `index.html` → *Open with Live Server*.

### Chiavi di accesso di prova (`USE_MOCK: true`)

| Ruolo | Chiave | Permessi principali |
| :--- | :--- | :--- |
| `admin` | `tnh_admin_demo` | Tutto + modifica/eliminazione righe + pannello **Log attività** |
| `member` | `tnh_member_demo` | Consultazione, nuovi lipidi, `+`/`-` stock, apertura vial, Import CSV, prenotazioni |
| `viewer` | `tnh_viewer_demo` | Solo consultazione, ricerca, filtri ed Export CSV |

> Le chiavi demo compaiono come suggerimento nella schermata di login **solo** quando `USE_MOCK` è `true`. Le modifiche effettuate in modalità demo vengono salvate nel `localStorage` del browser; da `admin` puoi ripristinarle dal pannello **Log attività → Ripristina dati demo**.

## Aggiungere un nuovo modulo in `modules/`

1. Crea una nuova cartella `modules/<nome>/` con `<nome>.html` e `<nome>.js`.
2. In `<nome>.js`, registra il ciclo di vita del modulo tramite `App.registerModule`:

```js
(function () {
  "use strict";

  App.registerModule("protocolli", {
    async mount(container) {
      // Inizializza eventi e carica dati dentro `container`
    },
    unmount() {
      // Pulizia opzionale al cambio sezione
    }
  });
})();
```

3. Apri `js/config.js` e aggiungi la voce nell'array `CONFIG.MODULES`:

```js
{
  id: "protocolli",
  navLabel: "Protocolli",
  title: "Archivio Protocolli",
  subtitle: "SOP e procedure operative del laboratorio",
  htmlPath: "./modules/protocolli/protocolli.html",
  jsPath: "./modules/protocolli/protocolli.js",
  icon: `<svg viewBox="0 0 24 24" ...></svg>`
}
```

Per collegare invece un tool standalone già pronto senza aggiungerlo alla sidebar principale, inserisci una nuova voce nell'array `TEAM_TOOLS` dentro `modules/tools/tools.js`.

## Passare al backend reale (`USE_MOCK: false` con Google Apps Script)

1. Crea uno script Google Apps Script associato al tuo Google Sheet (con fogli `Users`, `Lipids`, `Instruments`, `Bookings`, `Logs`).
2. Pubblica lo script come **Web App** (*Esegui come: Io*, *Chi ha accesso: Chiunque*).
3. Copia l'URL `/exec` in `js/config.js` e imposta `USE_MOCK: false`:

```js
USE_MOCK: false,
API_URL: "https://script.google.com/macros/s/IL_TUO_ID/exec",
```

### Contratto delle chiamate POST JSON

`js/api.js` invia richieste `POST` con `Content-Type: text/plain;charset=utf-8` (scelta intenzionale per evitare il preflight CORS `OPTIONS` con Google Apps Script) contenenti un body JSON:

```json
{
  "action": "adjustLipidStock",
  "token": "chiave_personale_utente",
  "payload": {
    "id": "LIP-001",
    "delta": -10
  }
}
```

Il backend deve restituire JSON nel formato:

```json
{ "ok": true, "data": { ... } }
```

oppure, in caso di errore o permessi insufficienti:

```json
{ "ok": false, "error": "Messaggio descrittivo" }
```

Azioni inviate dal client: `login`, `getLipids`, `createLipid`, `updateLipid`, `deleteLipid`, `adjustLipidStock`, `markVialOpened`, `importLipids`, `getInstruments`, `getBookings`, `createBooking`, `updateBooking`, `deleteBooking`, `getLogs`.

> **Sicurezza:** quando `USE_MOCK` è `false`, valida sempre `token` e ruolo utente lato server dentro `doPost(e)` prima di leggere o modificare i fogli.
