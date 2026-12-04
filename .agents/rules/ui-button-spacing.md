# Regola UI: Spaziatura Verticale tra i Pulsanti

Ogni volta che aggiungi o modifichi pulsanti impilati verticalmente (nei menu, nelle modali o nelle barre di controllo di Ultimate Arcade):

1. **Mantieni sempre una spaziatura verticale chiara** tra un pulsante e l'altro (ad es. `gap-3` / `gap-4` / `gap-6` nei container flex/grid, oppure `mt-3` / `mb-3` o classi CSS dedicate con `gap` esplicito).
2. **Non affidarti a utility Tailwind non presenti in `style.css`** se `style.css` è precompilato: verifica che la classe di spaziatura usata esista già in `style.css` oppure definisci esplicitamente `gap` / `margin-top` in `style.css`.
3. **Controlla visivamente l'allineamento** su mobile in modo che i pulsanti non risultino mai attaccati o appiccicati tra loro.
