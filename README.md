# Ultimate Arcade

Collezione di giochi strategici e arcade in stile neon con supporto locale, IA, campagna e multiplayer online Firebase.

## Download dell'App (GitHub Releases)

Le build pronte per tutti i dispositivi vengono generate automaticamente da GitHub Actions nella sezione **Releases**:

- **Android**: scarica `Ultimate-Arcade-Android.apk` e aprilo sul telefono (abilitando *"Installa app sconosciute"* se richiesto).
- **Windows**: scarica il file `.exe` (installer o portatile).
- **macOS**: scarica il file `.dmg` (Apple Silicon & Intel).
- **Linux**: scarica il file `.AppImage` (`chmod +x` e avvia).
- **iOS / iPadOS**: scarica `Ultimate-Arcade-iOS-Unsigned.ipa` e installalo tramite **AltStore**, **SideStore** o **Sideloadly** (oppure apri la Web App in Safari → *Condividi* → *Aggiungi a schermata Home*).

## Sviluppo locale

```bash
# Installa le dipendenze
npm install

# Prepara il bundle web in www/
npm run build:web

# Avvia l'app desktop in locale con Electron
npm run electron:dev

# Genera/sincronizza i progetti nativi Capacitor
npx cap add android
npx cap add ios
npm run cap:sync
```

## Come pubblicare una nuova Release su GitHub

1. Fai commit delle modifiche e crea un tag versione (es. `v1.30`):
   ```bash
   git tag v1.30
   git push origin main --tags
   ```
2. GitHub Actions compilerà automaticamente APK Android, installer Windows/macOS/Linux e IPA iOS, pubblicandoli nella pagina **Releases** del repository.
