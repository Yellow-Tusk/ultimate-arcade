# Ultimate Arcade

Collezione di giochi strategici e arcade in stile neon con supporto locale, IA e multiplayer online Firebase.

## Download dell'App

- **Android (GitHub Releases)**: scarica `Ultimate-Arcade-Android.apk` dalla sezione **Releases** e aprilo sul telefono (abilitando *"Installa app sconosciute"* se richiesto).
- **iOS / iPadOS / Desktop (Web App PWA)**: apri `https://ultimate-tris-ita.web.app` nel browser (su iPhone/iPad usa **Safari** → *Condividi* → *Aggiungi a schermata Home*).

## Sviluppo locale

```bash
# Installa le dipendenze
npm install

# Prepara il bundle web in www/
npm run build:web

# Genera/sincronizza il progetto nativo Android Capacitor
npx cap add android
npm run cap:sync
```

## Come pubblicare una nuova Release su GitHub

1. Fai commit delle modifiche e crea un tag versione (es. `v1.86`):
   ```bash
   git tag v1.86
   git push origin main --tags
   ```
2. GitHub Actions compilerà automaticamente `Ultimate-Arcade-Android.apk` e lo pubblicherà nella pagina **Releases** del repository.
