---
trigger: always_on
description: Incrementa sempre la versione PWA ed esegui automaticamente firebase deploy dopo ogni modifica al progetto.
---

# Regola Obbligatoria: Version Bump PWA + Firebase Deploy Automatico

Ogni volta che apporti qualsiasi modifica al codice, agli stili o alla configurazione di questo progetto (**Ultimate Arcade** / `TRIS NEL TRIS`), prima di concludere la risposta DEVI **sempre** eseguire automaticamente questi due passaggi senza attendere che l'utente lo chieda:

1. **Incrementa la versione PWA (`vN` → `v(N+1)`)** in modo sincronizzato in tutti e 3 i file:
   - `index.html`: query string `style.css?v=...`, `js/main.js?v=...` e testo `#app-version-label`
   - `js/main.js`: costante `APP_VERSION = 'v...'`
   - `sw.js`: costante `CACHE_NAME = 'ultimate-arcade-v...'` e query string in `ASSETS_TO_CACHE` (`./style.css?v=...`, `./js/main.js?v=...`)
   Questo garantisce che sulla schermata iniziale degli utenti compaia automaticamente il banner **"Aggiornamento disponibile • Aggiorna"**.

2. **Esegui sempre `firebase deploy`** assicurandoti che `/usr/local/bin` sia nel `PATH`:
   - Per modifiche frontend (`index.html`, `style.css`, `js/**`, `sw.js`, `manifest.json`):
     ```zsh
     export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH" && firebase deploy --only hosting
     ```
   - Se sono stati modificati anche `firestore.rules` o `functions/index.js`, includi rispettivamente `firestore:rules` e/o `functions` nel comando `firebase deploy`.
