# Regola UI Obbligatoria: Zero Tagli e Tutto Visibile nello Schermo del Telefono

Ogni schermata di gioco, menu, modale e livello Storyboard di **Ultimate Arcade** deve rientrare **interamente** nella viewport mobile (`100dvh`) senza richiedere scroll verticale e senza tagliare pulsanti, tessere, carte o controlli:

1. **Modalità Storyboard inclusa**: quando è visibile la barra dialogo `#arc-campaign-dialogue-bar` / `#campaign-dialogue-bar`, il layout deve adattarsi con dimensioni fluide (`clamp(...dvh)`, spaziature compatte, max-height vincolati) affinché sia la plancia sia tutti i pezzi/tessere/controlli restino visibili insieme sullo schermo.
2. **Nessun taglio ai lati o in basso**: verifica sempre le altezze cumulative (`topbar + HUD + dialogue bar + toast slot + board + footer`) rispetto a una viewport mobile compatta (es. `375×667` / `390×844`).
3. **Se qualcosa non ci sta**: non lasciarlo tagliato né costringere allo scroll — chiedi esplicitamente all'utente se si può ridurre o rimuovere qualche elemento accessorio prima di compromettere la giocabilità.
