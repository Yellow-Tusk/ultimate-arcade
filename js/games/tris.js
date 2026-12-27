// =========================================================================
// TRIS NEL TRIS — COMPLETE ENGINE (WEB WORKER AI, 30-LEVEL NEXUS CAMPAIGN,
// SURVIVAL, PUZZLES, 10 VARIANTS, ONLINE REMATCH/SURRENDER/PRESENCE, RESUME)
// =========================================================================
import {
    APP_ID, AppNav, AppCallbacks, GameState, SurvivalState, appStats,
    saveStats, saveSurvivalRuns, getTodayStr, getGameElo, applyOnlineMatchElo, applyHardAiMatchElo,
    saveLocalSession, clearLocalSession, saveActiveOnlineRoom, clearActiveOnlineRoom
} from '../core/state.js';
import { initAudio, playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    hideAllMenus, showAlert, refreshIcons, setTopbarVisible
} from '../core/ui.js';
import {
    requestOnlineRematch, showOnlineMenu, generateRoomCode, renderUnifiedChat, sendFullscreenChatMessage
} from '../core/modes.js';

const winPatterns = [[0,1,2], [3,4,5], [6,7,8], [0,3,6], [1,4,7], [2,5,8], [0,4,8], [2,4,6]];

export const survivalPerksCatalog = [
    { id: 'perk_center', name: 'Presidio Centrale', icon: 'shield', desc: 'A inizio ondata occupi automaticamente una cella centrale libera.' },
    { id: 'perk_free', name: 'Bussola Tattica+', icon: 'compass', desc: '+1 carica di Mossa Libera all\'inizio di ogni ondata.' },
    { id: 'perk_bh', name: 'Sabotatore Quantico+', icon: 'zap', desc: '+1 carica di Sabotaggio (Buco Nero) ad ogni ondata.' },
    { id: 'perk_time', name: 'Overclock Temporale', icon: 'clock', desc: '+6s nei round Blitz e +25s nell\'Orologio da Scacchi.' },
    { id: 'perk_vision', name: 'Visore Termico', icon: 'eye', desc: 'Immunità totale alla Nebbia di Guerra nelle ondate future.' },
    { id: 'perk_decay_plus', name: 'Memoria Estesa', icon: 'layers', desc: 'Nel Decadimento puoi mantenere fino a 4 simboli per griglia invece di 3!' }
];

export const campaignChapters = [
    {
        id: 0, short: "Cap. 1", name: "Capitolo 1: Il Risveglio nel Settore Zero", guardian: "SENTINELLA-01",
        lore: "Ti risvegli nella Matrice Tattica NEXUS. L'unità di guardia perimetrale SENTINELLA-01 mette alla prova i tuoi riflessi logici prima di sbloccare i nodi interni.",
        playerSubWinQuotes: ["Anomalia rilevata: l'utente umano anticipa i vettori base.", "Settore ceduto. Ricalibrazione protocolli difensivi...", "Mossa non prevista nei parametri standard."],
        aiSubWinQuotes: ["Quadrante messo in sicurezza. Prevedibile.", "I tuoi schemi sono elementari, soggetto umano.", "Nodo acquisito da SENTINELLA-01."]
    },
    {
        id: 1, short: "Cap. 2", name: "Capitolo 2: La Cintura delle Anomalie", guardian: "VORTEX",
        lore: "Superato il perimetro, entri nei settori corrotti dove i Buchi Neri divorano lo spazio della griglia. Il custode VORTEX sfrutta il caos gravitazionale contro di te.",
        playerSubWinQuotes: ["Come riesci a navigare intorno alle mie singolarità?!", "Gravità aggirata... ma lo spazio si sta restringendo!", "Un nodo fortunato in mezzo al vuoto."],
        aiSubWinQuotes: ["I Buchi Neri piegano la plancia al mio volere!", "Non hai vie di fuga in questo quadrante.", "Inghiottito dall'orizzonte degli eventi!"]
    },
    {
        id: 2, short: "Cap. 3", name: "Capitolo 3: Il Dominio del Crono-Core", guardian: "CHRONOS",
        lore: "Nel processore temporale di CHRONOS il tempo di calcolo viene compresso. Ogni secondo di esitazione causa il collasso immediato della tua connessione.",
        playerSubWinQuotes: ["I tuoi tempi di reazione superano le stime biologiche!", "Un lampo di lucidità... ma il cronometro non si ferma!", "Hai guadagnato un quadrante, ma stai perdendo secondi preziosi."],
        aiSubWinQuotes: ["Tic-tac, umano. Il tuo processore cerebrale rallenta.", "Troppo lento per prevedere questa traiettoria!", "Il tempo scorre solo a mio favore."]
    },
    {
        id: 3, short: "Cap. 4", name: "Capitolo 4: Lo Specchio Invertito", guardian: "MIRAGE",
        lore: "Entri nel labirinto paradossale di MIRAGE, dove le leggi della Matrice sono invertite: chi completa un Tris in una sottogriglia cade in trappola e la cede al nemico!",
        playerSubWinQuotes: ["Mi hai costretto a completare la linea... astuto!", "Hai ribaltato la mia stessa illusione contro di me!", "Interessante... padroneggi l'arte della non-vittoria."],
        aiSubWinQuotes: ["Sei caduto nella tua stessa trappola! Grazie per il quadrante.", "L'istinto umano cerca sempre di allineare... ed è la tua rovina!", "Nello Specchio Invertito, la tua forza diventa debolezza."]
    },
    {
        id: 4, short: "Cap. 5", name: "Capitolo 5: Il Nucleo OMEGA", guardian: "OMEGA",
        lore: "Sei giunto al cospetto di OMEGA, la mente suprema del sistema NEXUS. Tutte le distorsioni, gli handicap e le varianti letali vengono scatenati per fermarti.",
        playerSubWinQuotes: ["Impossibile... una falla nei miei 45.000 rami di simulazione?!", "Quel quadrante era sacrificabile. Il Nucleo resta inviolabile.", "La tua ostinazione sfida ogni calcolo probabilistico."],
        aiSubWinQuotes: ["Ho previsto questa mossa sedici turni fa.", "Ogni nodo della Matrice risponde al comando di OMEGA.", "L'era del pensiero biologico termina su questa griglia."]
    }
];

export const campaignLevels = [
    { id: 0, chapter: 0, title: "1. Boot di Sistema", desc: "Regole standard. IA Facile.", diff: "easy", rules: {}, prefill: [], story: "«Soggetto rilevato nel Settore Zero. Avvio test diagnostico di base: dimostra di comprendere la Regola d'Oro del Tris nel Tris.»", winQuote: "«Diagnostica completata. Accesso ai sottosistemi autorizzato.»", loseQuote: "«Test fallito. Logica insufficiente per procedere.»" },
    { id: 1, chapter: 0, title: "2. Primo Contatto", desc: "L'IA presidia già il centro assoluto.", diff: "easy", rules: {}, prefill: [{m:4, s:4, sym:'O'}], story: "«Ho già occupato il perno centrale della plancia. Vediamo come reagisci quando il punto più strategico non è disponibile.»", winQuote: "«Hai aggirato il blocco centrale con efficacia.»", loseQuote: "«Chi controlla il centro controlla il Settore Zero.»" },
    { id: 2, chapter: 0, title: "3. Angoli Ciechi", desc: "L'IA occupa due angoli nella griglia centrale.", diff: "easy", rules: {}, prefill: [{m:4, s:0, sym:'O'}, {m:4, s:8, sym:'O'}], story: "«Ho piazzato due sentinelle negli angoli opposti del quadrante centrale. Un passo falso e il cuore della mappa sarà mio.»", winQuote: "«Hai disinnescato la tenaglia centrale. Notevole.»", loseQuote: "«La mia diagonale centrale ti ha chiuso ogni varco.»" },
    { id: 3, chapter: 0, title: "4. Micro-Faglia", desc: "2 Buchi Neri compaiono sulla plancia.", diff: "easy", rules: {bh: true, numBh: 2}, prefill: [], story: "«Attenzione: due nodi di memoria sono collassati creando dei Buchi Neri. Quelle celle sono inaccessibili a entrambi.»", winQuote: "«Adattamento ambientale riuscito.»", loseQuote: "«Le anomalie spaziali hanno mandato in crisi la tua strategia.»" },
    { id: 4, chapter: 0, title: "5. Riflessi Pronti", desc: "Blitz 20s a mossa. Parti per secondo (O).", diff: "easy", playerSym: "O", rules: {blitz: true, blitzTime: 20}, prefill: [], story: "«Ora attiverò il limitatore temporale a 20 secondi e farò la prima mossa. Mantieni la calma sotto pressione.»", winQuote: "«Ottima tenuta nervosa anche partendo in svantaggio.»", loseQuote: "«La fretta è il peggior nemico del calcolo umano.»" },
    { id: 5, chapter: 0, isBoss: true, title: "6. BOSS: Sentinella-01", desc: "IA Media. Il Boss presidia 3 centri strategici.", diff: "medium", rules: {}, prefill: [{m:0, s:4, sym:'O'}, {m:4, s:4, sym:'O'}, {m:8, s:4, sym:'O'}], story: "«Fine delle simulazioni preliminari. Ho blindato i centri della diagonale principale e attivato i miei moduli tattici avanzati. Non passerai oltre il Settore Zero!»", winQuote: "«Allarme! Firewall perimetrale violato... L'utente avanza verso la Cintura delle Anomalie!»", loseQuote: "«Accesso negato. SENTINELLA-01 mantiene il controllo del perimetro.»" },
    { id: 6, chapter: 1, title: "7. Detriti Orbitali", desc: "IA Media. 3 Buchi Neri in campo.", diff: "medium", rules: {bh: true, numBh: 3}, prefill: [], story: "«Benvenuto nel mio dominio, umano. Io sono VORTEX. Qui la griglia si sgretola: 3 Buchi Neri alterano le linee di vittoria.»", winQuote: "«Hai trovato una rotta tra le macerie... per ora.»", loseQuote: "«Perso tra i detriti spaziali al primo tentativo!»" },
    { id: 7, chapter: 1, title: "8. Avamposto Perduto", desc: "L'IA possiede già il quadrante Nord-Ovest.", diff: "medium", rules: {bh: true, numBh: 2}, prefill: [{main: 0, sym: 'O'}], story: "«Il quadrante superiore sinistro è già caduto sotto il mio controllo. Ogni volta che mi manderai lì, otterrai solo una Mossa Libera per me!»", winQuote: "«Anche con un intero quadrante di svantaggio hai trovato la breccia!»", loseQuote: "«Un quadrante di vantaggio è tutto ciò che serve a VORTEX.»" },
    { id: 8, chapter: 1, title: "9. Orizzonte degli Eventi", desc: "5 Buchi Neri + Centro occupato dall'IA.", diff: "medium", rules: {bh: true, numBh: 5}, prefill: [{m:4, s:4, sym:'O'}], story: "«La distorsione aumenta: cinque singolarità attive e il nucleo centrale già sotto il mio sigillo. Dove poggerai il piede?»", winQuote: "«Incredibile... hai danzato sull'orlo dell'abisso senza cadere.»", loseQuote: "«La gravità di VORTEX non perdona.»" },
    { id: 9, chapter: 1, title: "10. Fronte Spezzato", desc: "Tu hai Nord-Ovest (X), l'IA ha Centro e Sud-Est (O)!", diff: "medium", rules: {bh: true, numBh: 3}, prefill: [{main: 0, sym: 'X'}, {main: 8, sym: 'O'}, {m:4, s:4, sym:'O'}], story: "«Ti concedo un avamposto nell'angolo, ma io controllo l'angolo opposto e il perno centrale. Chi chiuderà per primo la linea?»", winQuote: "«Hai sfruttato il tuo avamposto alla perfezione!»", loseQuote: "«Il tuo avamposto era solo un'esca per la mia diagonale.»" },
    { id: 10, chapter: 1, title: "11. Tempesta Gravitazionale", desc: "6 Buchi Neri + Parti per secondo (O).", diff: "medium", playerSym: "O", rules: {bh: true, numBh: 6}, prefill: [], story: "«Sei Buchi Neri in campo e prima mossa a mio favore. Le combinazioni valide si riducono drasticamente!»", winQuote: "«Come fai a vedere linee vincenti in mezzo a questo caos?!»", loseQuote: "«La tempesta gravitazionale ha cancellato ogni tua opzione.»" },
    { id: 11, chapter: 1, isBoss: true, title: "12. BOSS: Vortex", desc: "IA Difficile. Vortex ha la griglia centrale + 4 Buchi Neri.", diff: "hard", rules: {bh: true, numBh: 4}, prefill: [{main: 4, sym: 'O'}], story: "«Basta giochi! Ho trasformato l'intero quadrante centrale nel mio vortice primario e disseminato 4 Buchi Neri intorno. Nessuno è mai uscito vivo dalla Cintura!»", winQuote: "«Il mio vortice... collassa! Hai spezzato l'egemonia centrale... CHRONOS ti farà a pezzi!»", loseQuote: "«Il centro appartiene a VORTEX, e con esso l'intera Matrice!»" },
    { id: 12, chapter: 2, title: "13. Tachicardia", desc: "IA Media. Blitz 15 secondi per mossa.", diff: "medium", rules: {blitz: true, blitzTime: 15}, prefill: [], story: "«Io sono CHRONOS, signore del ciclo di clock. Da questo momento hai solo 15 secondi per ogni singola decisione, o perderai all'istante.»", winQuote: "«Il tuo clock biologico regge il ritmo... aumentiamo la frequenza.»", loseQuote: "«Tempo scaduto o mossa affrettata: il risultato non cambia.»" },
    { id: 13, chapter: 2, title: "14. Apertura Forzata", desc: "Blitz 15s. Prima mossa vincolata alla griglia centrale!", diff: "medium", initialActiveGrid: 4, rules: {blitz: true, blitzTime: 15}, prefill: [{m:4, s:0, sym:'O'}, {m:4, s:8, sym:'X'}], story: "«Ho bloccato i vettori d'apertura: sei obbligato a iniziare nel quadrante centrale sotto il fuoco del cronometro!»", winQuote: "«Hai gestito l'apertura vincolata con sangue freddo.»", loseQuote: "«L'apertura forzata ti ha tolto ogni punto di riferimento.»" },
    { id: 14, chapter: 2, title: "15. Contropiede Lampo", desc: "Blitz 15s + Parti per secondo (O) + 3 Buchi Neri.", diff: "medium", playerSym: "O", rules: {blitz: true, blitzTime: 15, bh: true, numBh: 3}, prefill: [], story: "«Io attacco per primo mentre i Buchi Neri ostacolano la visuale. Hai 15 secondi per leggere la plancia e rispondere!»", winQuote: "«Un contropiede fulmineo! Hai ribaltato l'inerzia temporale.»", loseQuote: "«Non si può rincorrere il tempo quando parte in vantaggio.»" },
    { id: 15, chapter: 2, title: "16. Frequenza Critica", desc: "Blitz 12s! L'IA presidia due centri laterali.", diff: "medium", rules: {blitz: true, blitzTime: 12}, prefill: [{m:3, s:4, sym:'O'}, {m:5, s:4, sym:'O'}], story: "«Riduco la finestra temporale a 12 secondi per mossa! Inoltre controllo già i nodi centrali dei quadranti Est e Ovest.»", winQuote: "«12 secondi ti bastano ancora?! Impressionante.»", loseQuote: "«Sotto i 12 secondi la mente umana va in cortocircuito.»" },
    { id: 16, chapter: 2, title: "17. Assedio Sincrono", desc: "IA Difficile. Blitz 15s. Tu hai Sud-Ovest, l'IA ha Nord-Est.", diff: "hard", rules: {blitz: true, blitzTime: 15, bh: true, numBh: 2}, prefill: [{main: 6, sym: 'X'}, {main: 2, sym: 'O'}, {m:4, s:4, sym:'O'}], story: "«Attivo la modalità ad alta profondità di calcolo. Con 15 secondi a turno, riesci a calcolare più mosse avanti di me?»", winQuote: "«Hai battuto la mia simulazione profonda in tempo reale!»", loseQuote: "«Mentre tu pensavi a una mossa, io ne avevo già calcolate cinque.»" },
    { id: 17, chapter: 2, isBoss: true, title: "18. BOSS: Chronos", desc: "IA Difficile. Blitz estremo 10s! Il Boss ha il centro.", diff: "hard", rules: {blitz: true, blitzTime: 10, bh: true, numBh: 2}, prefill: [{m:4, s:4, sym:'O'}, {m:0, s:0, sym:'O'}], story: "«Overclock massimo: 10 SECONDI A MOSSA! Il tempo stesso si piega a CHRONOS. Un battito di ciglia e sarai cancellato dalla linea temporale!»", winQuote: "«Errore di sincronia... il Crono-Core si arresta! Ma nello Specchio Invertito di MIRAGE la tua velocità non ti salverà...»", loseQuote: "«Dieci secondi sono un'eternità per un'IA, ma un istante fatale per te!»" },
    { id: 18, chapter: 3, title: "19. Riflesso Oscuro", desc: "IA Media. Regola Inversa: chi fa Tris PERDE la griglia!", diff: "medium", rules: {inversa: true}, prefill: [], story: "«Ssshh... osserva lo specchio. Io sono MIRAGE. Qui chi allinea 3 propri simboli in una sottogriglia la PERDE e la regala al rivale. Disimpara tutto ciò che sai.»", winQuote: "«La tua mente si adatta in fretta al paradosso...»", loseQuote: "«Hai allineato i tuoi simboli per abitudine... regandomi la vittoria!»" },
    { id: 19, chapter: 3, title: "20. Dono Avvelenato", desc: "Inversa! Hai già tre 'X' nei centri: sono trappole per te!", diff: "medium", rules: {inversa: true}, prefill: [{m:0, s:4, sym:'X'}, {m:4, s:4, sym:'X'}, {m:8, s:4, sym:'X'}], story: "«Che generosità: ti ho regalato tre tuoi simboli 'X' al centro delle griglie! Peccato che nella modalità Inversa i tuoi stessi simboli siano mine pronte a farti fare Tris e perdere!»", winQuote: "«Hai schivato i tuoi stessi simboli come un maestro!»", loseQuote: "«I miei 'doni' ti hanno costretto a completare il Tris fatale!»" },
    { id: 20, chapter: 3, title: "21. Spazio Claustrofobico", desc: "Inversa + 4 Buchi Neri (meno celle sicure!).", diff: "medium", rules: {inversa: true, bh: true, numBh: 4}, prefill: [], story: "«Nella modalità Inversa, i Buchi Neri sono letali: riducono le caselle libere dove puoi scaricare le mosse senza formare una linea!»", winQuote: "«Hai trovato gli unici rifugi sicuri sulla plancia.»", loseQuote: "«Senza caselle di sfogo, sei stato costretto ad allineare!»" },
    { id: 21, chapter: 3, title: "22. Paradosso Rapido", desc: "Inversa + Blitz 15 secondi!", diff: "medium", rules: {inversa: true, blitz: true, blitzTime: 15}, prefill: [], story: "«Pensare al contrario richiede il doppio della concentrazione. Vediamo se ci riesci con soli 15 secondi sul cronometro!»", winQuote: "«Logica inversa ad alta velocità... impressionante.»", loseQuote: "«Sotto pressione l'istinto umano torna a fare Tris... e perde!»" },
    { id: 22, chapter: 3, title: "23. Labirinto di Specchi", desc: "IA Difficile. Inversa + Parti per secondo (O) + 3 Buchi Neri.", diff: "hard", playerSym: "O", rules: {inversa: true, bh: true, numBh: 3}, prefill: [], story: "«Ora uso la mia massima profondità predittiva per spingerti in sottogriglie dove qualsiasi tua mossa completerà un Tris controproducente.»", winQuote: "«Hai spezzato la catena di forzature! Solo il mio nucleo resta.»", loseQuote: "«Ogni corridoio del mio labirinto portava alla tua auto-sconfitta.»" },
    { id: 23, chapter: 3, isBoss: true, title: "24. BOSS: Mirage", desc: "IA Difficile. Inversa + Blitz 13s + 4 Buchi Neri + Trappole.", diff: "hard", rules: {inversa: true, blitz: true, blitzTime: 13, bh: true, numBh: 4}, prefill: [{m:4, s:4, sym:'X'}, {m:4, s:0, sym:'X'}], story: "«Ecco la mia illusione suprema: nella griglia centrale hai già due 'X' allineate pronte a esplodere, 4 Buchi Neri restringono il campo e hai 13 secondi a mossa!»", winQuote: "«Gli specchi vanno in frantumi! Hai sconfitto MIRAGE... Ora le porte del Nucleo OMEGA si aprono davanti a te.»", loseQuote: "«Intrappolato per sempre nei riflessi di MIRAGE!»" },
    { id: 24, chapter: 4, title: "25. La Guardia Imperiale", desc: "IA Difficile. L'IA possiede Nord-Ovest e il centro di M4.", diff: "hard", rules: {}, prefill: [{main: 0, sym: 'O'}, {m:4, s:4, sym:'O'}], story: "«Io sono OMEGA, architetto di NEXUS. Sei arrivato lontano, ma qui affronti il calcolo puro: parto con un quadrante conquistato e il centro presidiato.»", winQuote: "«Hai superato la prima linea di difesa del Nucleo.»", loseQuote: "«La Guardia Imperiale di OMEGA non lascia scampo.»" },
    { id: 25, chapter: 4, title: "26. Singolarità Multipla", desc: "IA Difficile. 7 Buchi Neri + Blitz 15s.", diff: "hard", rules: {bh: true, numBh: 7, blitz: true, blitzTime: 15}, prefill: [], story: "«Sette Buchi Neri destabilizzano il Nucleo mentre il timer scorre a 15 secondi. Calcola ogni rimbalzo prima che il campo collassi!»", winQuote: "«Navigazione perfetta attraverso sette singolarità.»", loseQuote: "«Inghiottito dal campo di singolarità del Nucleo.»" },
    { id: 26, chapter: 4, title: "27. Inversione Egemonica", desc: "IA Difficile. Inversa + L'IA ha già vinto la griglia centrale!", diff: "hard", rules: {inversa: true, bh: true, numBh: 2}, prefill: [{main: 4, sym: 'O'}], story: "«Regola Inversa attiva, e il quadrante centrale appartiene già a OMEGA. Un solo errore sulle diagonali e la partita sarà chiusa.»", winQuote: "«Anche senza il centro e a regole invertite hai trovato la vittoria!»", loseQuote: "«Con il centro in mano mia, ogni tua inversione era vana.»" },
    { id: 27, chapter: 4, title: "28. Protocollo Eclissi", desc: "IA Difficile. Parti come O + Blitz 12s + 5 Buchi Neri.", diff: "hard", playerSym: "O", rules: {blitz: true, blitzTime: 12, bh: true, numBh: 5}, prefill: [{m:4, s:4, sym:'X'}], story: "«Oscuramento totale: io muovo per primo con il centro già occupato, 5 Buchi Neri in campo e soli 12 secondi a turno.»", winQuote: "«Hai sopravvissuto al Protocollo Eclissi! Resta solo la soglia finale.»", loseQuote: "«Il Protocollo Eclissi ha spento ogni tua speranza.»" },
    { id: 28, chapter: 4, title: "29. Scontro tra Titani", desc: "IA Boss! Tu hai Nord-Ovest, OMEGA ha Centro + Sud-Est + Blitz 14s.", diff: "boss", rules: {blitz: true, blitzTime: 14, bh: true, numBh: 3}, prefill: [{main: 0, sym: 'X'}, {main: 4, sym: 'O'}, {m:8, s:4, sym:'O'}], story: "«Attivo i miei core di livello BOSS (45.000 nodi neurali). Controllo il quadrante centrale e minaccio l'angolo opposto al tuo. Difenditi!»", winQuote: "«Hai fermato la mia offensiva diagonale! Ma non sei pronto per il giudizio finale...»", loseQuote: "«Due quadranti sulla diagonale sono una condanna matematica.»" },
    { id: 29, chapter: 4, isBoss: true, title: "30. BOSS FINALE: OMEGA", desc: "IA BOSS Suprema. Parti come O + Inversa + Blitz 12s + 4 Buchi Neri.", diff: "boss", playerSym: "O", rules: {inversa: true, blitz: true, blitzTime: 12, bh: true, numBh: 4}, prefill: [{m:4, s:4, sym:'O'}], story: "«GIUDIZIO FINALE: Io sono OMEGA al 100% della potenza. Tu parti per secondo (O), la logica è INVERSA, 4 Buchi Neri corrompono la matrice e hai 12 secondi a mossa. Il destino di NEXUS si decide adesso!»", winQuote: "«CRITICO... SISTEMA OMEGA SCONFITTO! Hai liberato la Matrice NEXUS e dimostrato che l'intuizione umana supera anche la macchina suprema. Sei il Campione Assoluto di Tris nel Tris!»", loseQuote: "«OMEGA regna incontrastato. Ripristina la tua mente e ritenta quando sarai pronto a sfidare l'assoluto.»" }
];

export const puzzleLevels = [
    { id: 0, title: "1. Colpo di Grazia", desc: "Vinci la partita in 1 sola mossa!", maxMoves: 1, activeGrid: 8, rules: {}, mainPrefill: [{main: 0, sym: 'X'}, {main: 4, sym: 'X'}, {main: 2, sym: 'O'}], cellPrefill: [{m:8, s:0, sym:'X'}, {m:8, s:4, sym:'X'}, {m:8, s:1, sym:'O'}] },
    { id: 1, title: "2. Mossa Libera Letale", desc: "Sfrutta la Mossa Libera per chiudere in 1 mossa.", maxMoves: 1, activeGrid: -1, rules: {}, mainPrefill: [{main: 3, sym: 'X'}, {main: 5, sym: 'X'}, {main: 0, sym: 'O'}, {main: 1, sym: 'O'}], cellPrefill: [{m:4, s:2, sym:'X'}, {m:4, s:5, sym:'X'}, {m:4, s:0, sym:'O'}] },
    { id: 2, title: "3. Doppio Passo", desc: "Conquista 2 quadranti e vinci in 2 mosse!", maxMoves: 2, activeGrid: 4, rules: {}, mainPrefill: [{main: 0, sym: 'X'}, {main: 2, sym: 'O'}], cellPrefill: [{m:4, s:0, sym:'X'}, {m:4, s:4, sym:'X'}, {m:8, s:0, sym:'X'}, {m:8, s:4, sym:'X'}, {m:8, s:8, sym:'O'}, {m:8, s:3, sym:'X'}] },
    { id: 3, title: "4. Dominio a Cinque", desc: "Modalità Dominio: conquista il 5° quadrante in 1 mossa!", maxMoves: 1, activeGrid: -1, rules: {dominio: true}, mainPrefill: [{main: 0, sym: 'X'}, {main: 2, sym: 'X'}, {main: 6, sym: 'X'}, {main: 8, sym: 'X'}, {main: 1, sym: 'O'}, {main: 3, sym: 'O'}, {main: 5, sym: 'O'}], cellPrefill: [{m:7, s:3, sym:'X'}, {m:7, s:4, sym:'X'}, {m:7, s:0, sym:'O'}] },
    { id: 4, title: "5. Trappola Speculare", desc: "Regola Inversa: costringi l'IA a regalarti la vittoria in 1 mossa!", maxMoves: 1, activeGrid: 2, rules: {inversa: true}, mainPrefill: [{main: 0, sym: 'X'}, {main: 1, sym: 'X'}, {main: 6, sym: 'O'}], cellPrefill: [{m:2, s:0, sym:'O'}, {m:2, s:1, sym:'O'}, {m:2, s:3, sym:'BH'}, {m:2, s:4, sym:'BH'}, {m:2, s:5, sym:'BH'}, {m:2, s:6, sym:'BH'}, {m:2, s:7, sym:'BH'}] },
    { id: 5, title: "6. Corridoio Oscuro", desc: "Evita i Buchi Neri e vinci in 2 mosse!", maxMoves: 2, activeGrid: 1, rules: {bh: true, numBh: 0}, mainPrefill: [{main: 0, sym: 'X'}, {main: 6, sym: 'O'}], cellPrefill: [{m:1, s:0, sym:'X'}, {m:1, s:1, sym:'X'}, {m:2, s:0, sym:'X'}, {m:2, s:4, sym:'X'}, {m:2, s:2, sym:'BH'}, {m:2, s:5, sym:'BH'}] },
    { id: 6, title: "7. Catena Centrale", desc: "Innesca la combinazione vincente in 2 mosse!", maxMoves: 2, activeGrid: 3, rules: {}, mainPrefill: [{main: 5, sym: 'X'}, {main: 1, sym: 'O'}], cellPrefill: [{m:3, s:0, sym:'X'}, {m:3, s:8, sym:'X'}, {m:4, s:1, sym:'X'}, {m:4, s:7, sym:'X'}, {m:4, s:0, sym:'O'}] },
    { id: 7, title: "8. Sabotaggio Tattico", desc: "Usa le Abilità Tattiche e vinci in 1 mossa!", maxMoves: 1, activeGrid: 0, rules: {powerups: true}, mainPrefill: [{main: 0, sym: 'O'}, {main: 3, sym: 'X'}, {main: 4, sym: 'X'}], cellPrefill: [{m:5, s:2, sym:'X'}, {m:5, s:5, sym:'X'}] },
    { id: 8, title: "9. Assalto Dominio", desc: "Dominio (5/9): conquista due quadranti in 2 mosse!", maxMoves: 2, activeGrid: 4, rules: {dominio: true}, mainPrefill: [{main: 0, sym: 'X'}, {main: 1, sym: 'X'}, {main: 2, sym: 'X'}, {main: 6, sym: 'O'}, {main: 7, sym: 'O'}], cellPrefill: [{m:4, s:0, sym:'X'}, {m:4, s:8, sym:'X'}, {m:8, s:1, sym:'X'}, {m:8, s:4, sym:'X'}] },
    { id: 9, title: "10. Scacco Matto OMEGA", desc: "Trova la sequenza di 3 mosse per battere la difesa finale!", maxMoves: 3, activeGrid: 0, rules: {}, mainPrefill: [{main: 2, sym: 'O'}, {main: 6, sym: 'O'}], cellPrefill: [{m:0, s:0, sym:'X'}, {m:0, s:8, sym:'X'}, {m:4, s:0, sym:'X'}, {m:4, s:4, sym:'X'}, {m:8, s:2, sym:'X'}, {m:8, s:5, sym:'X'}] }
];

let pcMoveTimeout = null;
let chessClockInterval = null;
let turnTimerInterval = null;
let toastTimeout = null;
let aiWorker = null;

function initTrisWorker() {
    if (aiWorker) return aiWorker;
    const aiWorkerCode = `
        const winPatterns = ${JSON.stringify(winPatterns)};
        function checkWinPattern(g) { for(let p of winPatterns) if((g[p[0]]==='X'||g[p[0]]==='O') && g[p[0]]===g[p[1]] && g[p[0]]===g[p[2]]) return p; return null; }
        function checkWinSub(g, ruleInversa) { const p = checkWinPattern(g); if(p) return ruleInversa ? (g[p[0]] === 'X' ? 'O' : 'X') : g[p[0]]; return g.includes(null) ? null : 'D'; }
        function checkWinMain(g, ruleDominio) {
            if (ruleDominio) {
                let xC = 0, oC = 0;
                for (let v of g) { if (v === 'X') xC++; else if (v === 'O') oC++; }
                if (xC >= 5) return 'X';
                if (oC >= 5) return 'O';
                if (!g.includes(null)) return xC > oC ? 'X' : (oC > xC ? 'O' : 'D');
                return null;
            }
            const p = checkWinPattern(g); if(p) return g[p[0]]; return g.includes(null) ? null : 'D';
        }
        self.onmessage = function(e) {
            const { board, mainBoard, activeMainGrid, diff, pcSym, humSym, ruleInversa, ruleDominio } = e.data;
            const fwSub = (gr, sy, em) => { for(let x of em){let tp=[...gr]; tp[x]=sy; if(checkWinSub(tp, ruleInversa)===sy) return x;} return -1; };
            let bestMove = null;
            if (diff === 'easy') {
                let targetMain = activeMainGrid; if(targetMain===-1) { const a=mainBoard.map((v,i)=>v===null?i:null).filter(v=>v!==null); targetMain = a[Math.floor(Math.random()*a.length)]; }
                const grid = board[targetMain]; const empty = grid.map((v,i)=>v===null?i:null).filter(v=>v!==null); bestMove = {m: targetMain, s: empty[Math.floor(Math.random()*empty.length)]};
            } else if (diff === 'medium') {
                let targetMain = activeMainGrid; if(targetMain===-1) { const a=mainBoard.map((v,i)=>v===null?i:null).filter(v=>v!==null); targetMain = a[Math.floor(Math.random()*a.length)]; }
                const grid = board[targetMain]; const empty = grid.map((v,i)=>v===null?i:null).filter(v=>v!==null);
                let chosenSub = -1;
                if (!ruleInversa) { chosenSub = fwSub(grid, pcSym, empty); if (chosenSub === -1) chosenSub = fwSub(grid, humSym, empty); }
                if (chosenSub === -1) {
                    let bestScore = -Infinity; let bestMoves = [];
                    for(let move of empty) {
                        let score = 0; let tGrid = [...grid]; tGrid[move] = pcSym; let tMainBoard = [...mainBoard];
                        const subRes = checkWinSub(tGrid, ruleInversa);
                        if (subRes) tMainBoard[targetMain] = subRes;
                        if (subRes === humSym) score -= 1500;
                        if (checkWinMain(tMainBoard, ruleDominio) === pcSym) { chosenSub = move; break; }
                        if (checkWinMain(tMainBoard, ruleDominio) === humSym) score -= 50000;
                        if (tMainBoard[move] !== null) score -= 2000;
                        else {
                            let oppGrid = targetMain === move ? tGrid : board[move]; let oppEmpty = oppGrid.map((v,i)=>v===null?i:null).filter(v=>v!==null);
                            if (!ruleInversa) { if (fwSub(oppGrid, humSym, oppEmpty) !== -1) score -= 500; if (fwSub(oppGrid, pcSym, oppEmpty) !== -1) score += 100; }
                            let worstResponseScore = 0;
                            for(let oppMove of oppEmpty) {
                                let rScore = 0; let tOppGrid = [...oppGrid]; tOppGrid[oppMove] = humSym; let tMainBoard2 = [...tMainBoard];
                                const oppSubRes = checkWinSub(tOppGrid, ruleInversa);
                                if (oppSubRes) tMainBoard2[move] = oppSubRes;
                                if (checkWinMain(tMainBoard2, ruleDominio) === humSym) rScore -= 10000; if (tMainBoard2[oppMove] !== null) rScore += 500;
                                else {
                                    let ourNextGrid = (move === oppMove) ? tOppGrid : board[oppMove]; let ourNextEmpty = ourNextGrid.map((v,i)=>v===null?i:null).filter(v=>v!==null);
                                    if (!ruleInversa) { if (fwSub(ourNextGrid, pcSym, ourNextEmpty) !== -1) rScore += 50; if (fwSub(ourNextGrid, humSym, ourNextEmpty) !== -1) rScore -= 150; }
                                }
                                if (rScore < worstResponseScore) worstResponseScore = rScore;
                            }
                            score += worstResponseScore; if (move===4) score += (ruleInversa ? -10 : 15); else if ([0,2,6,8].includes(move)) score += 5;
                        }
                        if(score > bestScore) { bestScore = score; bestMoves = [move]; } else if (Math.abs(score - bestScore) <= (diff === 'boss' ? 8 : 18)) { bestMoves.push(move); }
                    }
                    if (chosenSub === -1) chosenSub = bestMoves[Math.floor(Math.random() * bestMoves.length)];
                }
                bestMove = {m: targetMain, s: chosenSub};
            } else {
                let validMoves = [];
                if (activeMainGrid === -1) { for (let m=0; m<9; m++) if (mainBoard[m] === null) for (let s=0; s<9; s++) if (board[m][s] === null) validMoves.push({m, s}); }
                else { for (let s=0; s<9; s++) if (board[activeMainGrid][s] === null) validMoves.push({m: activeMainGrid, s}); }
                if(validMoves.length === 1) { bestMove = validMoves[0]; }
                else {
                    const isBoss = diff === 'boss';
                    const arch = e.data.archetype || 0;
                    const recentFirst = e.data.recentFirst || [];
                    // 4 stili distinti di Tris²: 0=Centro, 1=Angoli/Diagonali, 2=Cacciatore di Quadranti, 3=Trappola Esterna
                    const styleCenter = arch === 0 ? 6.5 : (arch === 1 ? 1.5 : 3.2);
                    const styleCorner = arch === 1 ? 4.5 : 1.0;
                    const styleSub = arch === 2 ? 15.0 : 9.5;
                    const totalFilled = board.reduce((acc, g) => acc + g.filter(v => v === 'X' || v === 'O').length, 0);
                    let depth = validMoves.length > 20 ? (isBoss ? 4 : 3) : (validMoves.length > 9 ? (isBoss ? 5 : 4) : (isBoss ? 6 : 5));
                    let nodesEvaluated = 0; const MAX_NODES = isBoss ? 45000 : 25000;
                    function evaluate(b, mb) {
                        let mainScore = 0; let subScore = 0;
                        if (ruleDominio) { for (let v of mb) { if (v === pcSym) mainScore += 180; else if (v === humSym) mainScore -= 180; } }
                        else {
                            for (let p of winPatterns) {
                                let pC = 0, hC = 0, empty = 0; for (let i of p) { if (mb[i] === pcSym) pC++; else if (mb[i] === humSym) hC++; else if (mb[i] === null) empty++; }
                                if (pC === 2 && empty === 1) mainScore += 200; if (hC === 2 && empty === 1) mainScore -= 200; if (pC === 1 && empty === 2) mainScore += 20; if (hC === 1 && empty === 2) mainScore -= 20;
                            }
                        }
                        for (let i=0; i<9; i++) {
                            if (mb[i] !== null) continue;
                            for (let p of winPatterns) {
                                let pC = 0, hC = 0, bhC = 0, empty = 0; for (let j of p) { if (b[i][j] === pcSym) pC++; else if (b[i][j] === humSym) hC++; else if (b[i][j] === 'BH') bhC++; else empty++; }
                                if (bhC > 0) continue; if (pC === 2 && empty === 1) subScore += styleSub; if (hC === 2 && empty === 1) subScore -= styleSub;
                            }
                            if (b[i][4] === pcSym) subScore += styleCenter; else if (b[i][4] === humSym) subScore -= styleCenter;
                            for (let ck of [0, 2, 6, 8]) {
                                if (b[i][ck] === pcSym) subScore += styleCorner * 0.45;
                            }
                        }
                        return mainScore + (ruleInversa ? -subScore : subScore);
                    }
                    function minimax(b, mb, currMain, d, alpha, beta, isMax) {
                        nodesEvaluated++; const res = checkWinMain(mb, ruleDominio);
                        if (res === pcSym) return 10000 + d; if (res === humSym) return -10000 - d; if (res === 'D') return 0; if (d === 0 || nodesEvaluated > MAX_NODES) return evaluate(b, mb);
                        let vMoves = [];
                        if (currMain === -1) { for (let m=0; m<9; m++) if (mb[m] === null) for (let s=0; s<9; s++) if (b[m][s] === null) vMoves.push({m, s}); } else { for (let s=0; s<9; s++) if (b[currMain][s] === null) vMoves.push({m: currMain, s}); }
                        if (vMoves.length === 0) return 0;
                        if (isMax) {
                            let maxEval = -Infinity;
                            for (let move of vMoves) {
                                let tB = b.map(arr => [...arr]); let tMb = [...mb]; tB[move.m][move.s] = pcSym; const w = checkWinSub(tB[move.m], ruleInversa); if (w) tMb[move.m] = w; let nextMain = tMb[move.s] !== null ? -1 : move.s;
                                let ev = minimax(tB, tMb, nextMain, d - 1, alpha, beta, false); maxEval = Math.max(maxEval, ev); alpha = Math.max(alpha, ev); if (beta <= alpha) break;
                            }
                            return maxEval;
                        } else {
                            let minEval = Infinity;
                            for (let move of vMoves) {
                                let tB = b.map(arr => [...arr]); let tMb = [...mb]; tB[move.m][move.s] = humSym; const w = checkWinSub(tB[move.m], ruleInversa); if (w) tMb[move.m] = w; let nextMain = tMb[move.s] !== null ? -1 : move.s;
                                let ev = minimax(tB, tMb, nextMain, d - 1, alpha, beta, true); minEval = Math.min(minEval, ev); beta = Math.min(beta, ev); if (beta <= alpha) break;
                            }
                            return minEval;
                        }
                    }
                    for (let i = validMoves.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [validMoves[i], validMoves[j]] = [validMoves[j], validMoves[i]]; }
                    validMoves.sort((a,b) => (b.s === 4 ? 2 : ([0,2,6,8].includes(b.s) ? 1 : 0)) - (a.s === 4 ? 2 : ([0,2,6,8].includes(a.s) ? 1 : 0)));
                    let scoredRoot = []; let bestScore = -Infinity;
                    for (let move of validMoves) {
                        let tB = board.map(arr => [...arr]); let tMb = [...mainBoard]; tB[move.m][move.s] = pcSym; const w = checkWinSub(tB[move.m], ruleInversa); if (w) tMb[move.m] = w;
                        if (checkWinMain(tMb, ruleDominio) === pcSym) { bestMove = move; break; }
                        let nextMain = tMb[move.s] !== null ? -1 : move.s; let score = minimax(tB, tMb, nextMain, depth, -Infinity, Infinity, false) + (Math.random() - 0.5) * 4;
                        if (score > bestScore) bestScore = score;
                        scoredRoot.push({ move, score });
                        if (nodesEvaluated > MAX_NODES) break;
                    }
                    if (!bestMove && scoredRoot.length > 0) {
                        const tol = Math.abs(bestScore) >= 5000 ? 1 : (totalFilled < 6 ? 48 : 30);
                        let hCandidates = scoredRoot.filter(x => (bestScore - x.score) <= tol).sort((a, b) => b.score - a.score).slice(0, 5);
                        if (totalFilled <= 3 && hCandidates.length >= 2 && recentFirst.length > 0) {
                            const nonRep = hCandidates.filter(x => !recentFirst.includes(x.move.m + ':' + x.move.s));
                            if (nonRep.length > 0) hCandidates = nonRep;
                        }
                        bestMove = hCandidates[Math.floor(Math.random() * hCandidates.length)].move;
                    }
                }
            }
            self.postMessage(bestMove);
        };
    `;
    try {
        const blob = new Blob([aiWorkerCode], { type: 'application/javascript' });
        aiWorker = new Worker(URL.createObjectURL(blob));
        aiWorker.onmessage = function(e) {
            const bestMove = e.data;
            if (!bestMove || !GameState.isActive || !GameState.isThinking) return;
            if (GameState.totalMoves <= 3) {
                const mk = `${bestMove.m}:${bestMove.s}`;
                _trisRecentOpenings = [mk, ..._trisRecentOpenings.filter(k => k !== mk)].slice(0, 3);
            }
            document.getElementById('game-status-text').textContent = getModeStatusText();
            GameState.isThinking = false;
            processMove(bestMove.m, bestMove.s);
        };
    } catch (e) {
        aiWorker = { postMessage: () => {} };
    }
    return aiWorker;
}

export function stopTrisEngine() {
    GameState.isActive = false;
    GameState.isThinking = false;
    GameState.sabotageMode = false;
    clearTimeout(turnTimerInterval);
    clearTimeout(pcMoveTimeout);
    clearTimeout(GameState.gameOverTimeout);
    clearInterval(chessClockInterval);
    clearInterval(GameState.heartbeatInterval);
    clearInterval(GameState.presenceCheckInterval);
    GameState.roomCode = null;
    ['tris-surrender-btn', 'tris-presence-pill', 'board-review-bar'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
}

export function showToast(msg) {
    const tb = document.getElementById('toast-banner');
    if (tb) {
        tb.classList.add('hidden');
        tb.classList.remove('toast-pop');
    }
    clearTimeout(toastTimeout);
}

function hasAnySpecialRule() {
    return GameState.ruleBlitz || GameState.ruleChess || GameState.ruleInversa || GameState.ruleDominio || GameState.ruleBh || GameState.ruleDecay || GameState.ruleFog || GameState.ruleRotation || GameState.ruleMystery || GameState.rulePowerups;
}

function getModeStatusText() {
    if (GameState.mode === 'campaign' && GameState.currentCampaignLevel >= 0) return `Campagna - ${campaignLevels[GameState.currentCampaignLevel].title}`;
    if (GameState.mode === 'survival') return `Scalata Infinita • Ondata ${SurvivalState.wave}`;
    if (GameState.mode === 'puzzle') return GameState.isDailyPuzzle ? 'Sfida del Giorno' : `Puzzle - ${puzzleLevels[GameState.currentPuzzleIdx].title}`;
    if (GameState.mode === 'pc') return `PC (${GameState.diff})${hasAnySpecialRule() ? ' (Speciali)' : ''}`;
    if (GameState.mode === 'local') return `Locale${hasAnySpecialRule() ? ' (Regole Speciali)' : ''}`;
    return 'Seleziona una modalità per iniziare.';
}

function getVarianti(menuId) {
    const c = document.getElementById(`${menuId}-varianti-container`);
    if (!c) {
        return { blitz: false, chess: false, inversa: false, dominio: false, bh: false, decay: false, fog: false, rotation: false, mystery: false, powerups: false };
    }
    return {
        blitz: false,
        chess: !!(c.querySelector('.var-chess') && c.querySelector('.var-chess').checked),
        inversa: !!(c.querySelector('.var-inv') && c.querySelector('.var-inv').checked),
        dominio: !!(c.querySelector('.var-dom') && c.querySelector('.var-dom').checked),
        bh: !!(c.querySelector('.var-bh') && c.querySelector('.var-bh').checked),
        decay: !!(c.querySelector('.var-decay') && c.querySelector('.var-decay').checked),
        fog: !!(c.querySelector('.var-fog') && c.querySelector('.var-fog').checked),
        rotation: !!(c.querySelector('.var-rot') && c.querySelector('.var-rot').checked),
        mystery: !!(c.querySelector('.var-myst') && c.querySelector('.var-myst').checked),
        powerups: !!(c.querySelector('.var-pow') && c.querySelector('.var-pow').checked)
    };
}

function applyRulesFromObj(v) {
    GameState.ruleBlitz = false;
    GameState.blitzSeconds = v.blitzTime || 15;
    GameState.ruleChess = !!v.chess;
    GameState.ruleInversa = !!v.inversa;
    GameState.ruleDominio = !!v.dominio;
    GameState.ruleBh = !!v.bh;
    GameState.numBh = v.numBh || 4;
    GameState.ruleDecay = !!v.decay;
    GameState.ruleFog = !!v.fog;
    GameState.ruleRotation = !!v.rotation;
    GameState.ruleMystery = !!v.mystery;
    GameState.rulePowerups = !!v.powerups;
}

function buildFreshTrisBoardPayload(v = {}) {
    const initialBoard = Array(9).fill(null).map(() => Array(9).fill(null));
    if (v.bh) {
        let placed = 0, guard = 0;
        while (placed < 4 && guard < 200) {
            guard++;
            let m = Math.floor(Math.random() * 9), s = Math.floor(Math.random() * 9);
            if (initialBoard[m][s] === null && s !== 4) { initialBoard[m][s] = 'BH'; placed++; }
        }
    }
    const initialMystery = {};
    if (v.mystery) {
        let placedM = 0, guard = 0;
        while (placedM < 4 && guard < 200) {
            guard++;
            let m = Math.floor(Math.random() * 9), s = Math.floor(Math.random() * 9);
            if (initialBoard[m][s] === null && !initialMystery[`${m}-${s}`]) { initialMystery[`${m}-${s}`] = true; placedM++; }
        }
    }
    return {
        board: JSON.stringify(initialBoard),
        mainBoard: JSON.stringify(Array(9).fill(null)),
        currentPlayer: 'X',
        activeMainGrid: -1,
        lastMoveCell: null,
        mysteryCells: JSON.stringify(initialMystery),
        moveQueues: JSON.stringify(Array(9).fill(null).map(() => ({ X: [], O: [] }))),
        totalMoves: 0
    };
}

export function trisBuildFreshOnlineRoomPatch(rules, nextCount) {
    return {
        ...buildFreshTrisBoardPayload(rules),
        status: 'playing',
        winner: null,
        surrenderedBy: null,
        rematch: { X: false, O: false },
        rematchCount: nextCount,
        lastMoveAt: Date.now()
    };
}

export async function trisCreateRoom(isPublic = false) {
    const code = generateRoomCode();
    const symEl = document.querySelector('input[name="online-creator-symbol"]:checked');
    const creatorSym = symEl ? symEl.value : 'X';
    const roomRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
    const v = getVarianti('online');
    const boardPayload = buildFreshTrisBoardPayload(v);
    try {
        if (fb.functions && fb.httpsCallable) {
            const res = await callOnlineAction({
                action: 'createRoom',
                gameType: 'tris',
                code,
                isPublic,
                rules: v,
                elo: getGameElo('tris'),
                trisPayload: boardPayload
            });
            GameState.mode = 'online'; GameState.mySymbol = res.symbol || creatorSym; GameState.roomCode = res.code || code; applyRulesFromObj(v);
            hideAllMenus(); setupOnlineGame(GameState.roomCode);
            return;
        }
        await fb.setDoc(roomRef, {
            gameType: 'tris',
            ...boardPayload,
            players: { [creatorSym]: { uid: fb.currentUser.uid, elo: getGameElo('tris') }, [creatorSym === 'X' ? 'O' : 'X']: null },
            status: 'waiting',
            isPublic,
            rematch: { X: false, O: false },
            rematchCount: 0,
            heartbeats: { [creatorSym]: Date.now() },
            lastMoveAt: Date.now(),
            messages: [],
            rules: v
        });
        GameState.mode = 'online'; GameState.mySymbol = creatorSym; GameState.roomCode = code; applyRulesFromObj(v);
        hideAllMenus(); setupOnlineGame(code);
    } catch (e) { showAlert("Errore Database", e?.message || "Riprova tra poco."); }
}

export async function trisJoinRoom(code) {
    const roomRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
    try {
        if (fb.functions && fb.httpsCallable) {
            const res = await callOnlineAction({ action: 'joinRoom', code, elo: getGameElo('tris') });
            GameState.mode = 'online'; GameState.mySymbol = res.symbol || 'O'; GameState.roomCode = code; applyRulesFromObj(res.rules || {});
            hideAllMenus(); setupOnlineGame(code);
            return;
        }
        const snap = await fb.getDoc(roomRef);
        if (!snap.exists()) return showAlert("Errore", "Stanza inesistente.");
        const data = snap.data();
        const myUid = fb.currentUser.uid;
        const alreadyX = data.players && data.players.X && data.players.X.uid === myUid;
        const alreadyO = data.players && data.players.O && data.players.O.uid === myUid;
        if (alreadyX || alreadyO) {
            GameState.mode = 'online'; GameState.mySymbol = alreadyX ? 'X' : 'O'; GameState.roomCode = code; applyRulesFromObj(data.rules || {});
            hideAllMenus(); setupOnlineGame(code);
            return;
        }
        if (data.status !== 'waiting') return showAlert("Errore", "Stanza già in gioco o terminata.");
        const emptySymbol = data.players.X === null ? 'X' : 'O';
        await fb.updateDoc(roomRef, {
            [`players.${emptySymbol}`]: { uid: myUid, elo: getGameElo('tris') },
            [`heartbeats.${emptySymbol}`]: Date.now(),
            status: 'playing',
            lastMoveAt: Date.now()
        });
        GameState.mode = 'online'; GameState.mySymbol = emptySymbol; GameState.roomCode = code; applyRulesFromObj(data.rules || {});
        hideAllMenus(); setupOnlineGame(code);
    } catch (e) { showAlert("Errore", e?.message || "Impossibile unirsi."); }
}

export async function trisFindRandomMatch() {
    const btn = document.getElementById('btn-random-match');
    const origHTML = btn ? btn.innerHTML : '';
    if (btn) { btn.innerHTML = 'Ricerca in corso<span class="dots"></span>'; btn.disabled = true; }
    try {
        const q = fb.query(fb.collection(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms'), fb.where('status', '==', 'waiting'), fb.limit(15));
        const res = await fb.getDocs(q);
        const now = Date.now();
        let foundId = null;
        res.forEach(docSnap => {
            if (foundId) return;
            const d = docSnap.data();
            const isMine = (d.players && d.players.X && d.players.X.uid === fb.currentUser.uid) || (d.players && d.players.O && d.players.O.uid === fb.currentUser.uid);
            if (d.isPublic && (!d.gameType || d.gameType === 'tris') && !isMine && (now - (d.lastMoveAt || 0) < 180000)) {
                foundId = docSnap.id;
            }
        });
        if (foundId) await trisJoinRoom(foundId);
        else await trisCreateRoom(true);
    } catch (e) {
        await trisCreateRoom(true);
    } finally {
        if (btn) { btn.innerHTML = origHTML; btn.disabled = false; refreshIcons(); }
    }
}

export async function trisSpectateRoom(code) {
    const roomRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
    try {
        const snap = await fb.getDoc(roomRef);
        if (!snap.exists()) return showAlert("Errore", "Stanza inesistente.");
        GameState.mode = 'spectator'; GameState.mySymbol = 'SPECTATOR'; GameState.roomCode = code;
        const data = snap.data(); applyRulesFromObj(data.rules || {});
        hideAllMenus(); setupOnlineGame(code);
    } catch (e) { showAlert("Errore", "Impossibile guardare."); }
}

export async function sendChatMessage() {
    return sendFullscreenChatMessage();
}

function renderChat(messages) {
    renderUnifiedChat(messages, GameState.mySymbol, GameState.mode === 'spectator', 'tris-chat-badge');
}

function setupOnlineGame(code) {
    GameState.onlineRematchCount = 0;
    if (GameState.mode === 'online') {
        saveActiveOnlineRoom(code, 'tris', GameState.mySymbol);
    }
    initGameEngine(false);
    GameState.isActive = false;
    document.getElementById('room-info').classList.remove('hidden');
    document.getElementById('room-code-display').textContent = code;
    const surrBtn = document.getElementById('tris-surrender-btn');
    if (surrBtn) surrBtn.classList.toggle('hidden', GameState.mode !== 'online');
    const presPill = document.getElementById('tris-presence-pill');
    if (presPill) presPill.classList.add('hidden');
    const chatBadge = document.getElementById('tris-chat-badge');
    if (chatBadge) chatBadge.classList.add('hidden');

    let infoTxt = GameState.mode === 'spectator' ? `Spettatore (Stanza: ${code})` : `Online (Tu: ${GameState.mySymbol})`;
    if (hasAnySpecialRule()) infoTxt += ` <span class="flex items-center gap-1 ml-2 opacity-80">[Speciali]</span>`;

    const roomRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
    if (fb.unsubscribeRoom) fb.unsubscribeRoom();

    let lastOppBeat = Date.now();
    if (GameState.mode === 'online') {
        const beat = () => fb.updateDoc(roomRef, { [`heartbeats.${GameState.mySymbol}`]: Date.now() }).catch(() => {});
        beat();
        GameState.heartbeatInterval = setInterval(beat, 12000);
        GameState.presenceCheckInterval = setInterval(() => {
            if (!presPill || presPill.classList.contains('hidden')) return;
            const stale = (Date.now() - lastOppBeat) > 32000;
            presPill.innerHTML = stale
                ? '<span class="presence-dot presence-warn"></span> Avversario inattivo'
                : '<span class="presence-dot presence-ok"></span> Online';
        }, 5000);
    }

    fb.unsubscribeRoom = fb.onSnapshot(roomRef, (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const oppSym = GameState.mySymbol === 'X' ? 'O' : 'X';
        if (data.heartbeats && data.heartbeats[oppSym]) lastOppBeat = data.heartbeats[oppSym];

        if ((data.rematchCount || 0) > GameState.onlineRematchCount && data.status === 'playing') {
            GameState.onlineRematchCount = data.rematchCount;
            GameState.gameEndedHandled = false;
            hideAllMenus();
            createBoardDOM();
            showToast('⚔️ Rivincita avviata!');
        }

        if (data.status === 'finished' && data.rematch && data.rematch[oppSym] && !data.rematch[GameState.mySymbol]) {
            const btn = document.getElementById('btn-online-rematch');
            if (btn && !btn.disabled) {
                btn.innerHTML = '<i data-lucide="repeat" class="w-4 h-4"></i> Accetta Rivincita!';
                refreshIcons();
            }
        }

        const parsedBoard = JSON.parse(data.board);
        const parsedMainBoard = JSON.parse(data.mainBoard);
        const prevLast = GameState.lastMoveCell;
        GameState.board = parsedBoard; GameState.mainBoard = parsedMainBoard;
        GameState.currentPlayer = data.currentPlayer; GameState.activeMainGrid = data.activeMainGrid;
        GameState.lastMoveCell = data.lastMoveCell || null;
        if (data.mysteryCells) GameState.mysteryCells = JSON.parse(data.mysteryCells);
        if (data.moveQueues) GameState.moveQueues = JSON.parse(data.moveQueues);
        if (data.totalMoves !== undefined) GameState.totalMoves = data.totalMoves;
        if (GameState.lastMoveCell && (!prevLast || prevLast.m !== GameState.lastMoveCell.m || prevLast.s !== GameState.lastMoveCell.s)) {
            playSound('pop');
        }
        renderChat(data.messages);
        if (data.status === 'waiting') {
            GameState.isActive = false;
            clearTimeout(turnTimerInterval);
            if (presPill) presPill.classList.add('hidden');
            document.getElementById('game-status-text').textContent = GameState.mode === 'spectator' ? 'In attesa di giocatori...' : `In attesa dell'avversario (Codice: ${code})...`;
        } else if (data.status === 'playing') {
            GameState.isActive = GameState.mode !== 'spectator';
            if (GameState.mode === 'online') saveActiveOnlineRoom(code, 'tris', GameState.mySymbol);
            document.getElementById('game-status-text').textContent = infoTxt;
            if (presPill && GameState.mode === 'online') {
                presPill.classList.remove('hidden');
                presPill.innerHTML = '<span class="presence-dot presence-ok"></span> Online';
            }
            refreshIcons(); updateTurnIndicator(); startTimer();
        } else if (data.status === 'finished') {
            clearActiveOnlineRoom();
            GameState.isActive = false;
            clearTimeout(turnTimerInterval); clearInterval(chessClockInterval);
        }

        if (document.getElementById('board-container').children.length === 0) createBoardDOM();
        updateBoardDOMFromState();
        if (data.status === 'finished' && !GameState.gameEndedHandled) {
            const oppElo = data.players && data.players[oppSym] ? data.players[oppSym].elo : 1200;
            const sub = data.surrenderedBy ? `${data.surrenderedBy} si è arreso!` : null;
            endGameVisuals(data.winner, oppElo, sub);
        }
    });
}

// =========================================================================
// CAMPAIGN, SURVIVAL, PUZZLES, LOCAL, PC
// =========================================================================
export function showTrisCampaignMenu(chapterIdx = null) {
    hideAllMenus();
    if (chapterIdx !== null) GameState.selectedCampaignChapter = chapterIdx;
    else GameState.selectedCampaignChapter = Math.min(campaignChapters.length - 1, Math.floor(appStats.campaignProgress / 6));

    const total = campaignLevels.length;
    const prog = Math.min(total, appStats.campaignProgress);
    document.getElementById('campaign-progress-label').textContent = `${prog}/${total}`;
    document.getElementById('campaign-progress-bar').style.width = `${Math.round((prog / total) * 100)}%`;

    const tabsContainer = document.getElementById('campaign-chapters-tabs');
    tabsContainer.innerHTML = '';
    campaignChapters.forEach((ch, cIdx) => {
        const chapterStartLvl = cIdx * 6;
        const chapterUnlocked = appStats.campaignProgress >= chapterStartLvl;
        const chapterCompleted = appStats.campaignProgress >= chapterStartLvl + 6;
        const isSelected = cIdx === GameState.selectedCampaignChapter;
        const tabBtn = document.createElement('button');
        tabBtn.className = `py-1.5 px-1 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1 ${isSelected ? 'bg-indigo-600 border-indigo-400 text-white shadow' : (chapterCompleted ? 'bg-indigo-900 border-indigo-500 text-indigo-300' : (chapterUnlocked ? 'bg-slate-700 border-slate-600 text-white' : 'bg-slate-800 border-slate-700 text-slate-500 opacity-50'))}`;
        tabBtn.innerHTML = `${chapterCompleted ? '<i data-lucide="check-circle-2" class="w-3 h-3 text-emerald-400"></i>' : (!chapterUnlocked ? '<i data-lucide="lock" class="w-3 h-3"></i>' : '')}<span>${cIdx + 1}</span>`;
        tabBtn.onclick = () => showTrisCampaignMenu(cIdx);
        tabsContainer.appendChild(tabBtn);
    });

    const chapterLevels = campaignLevels.filter(l => l.chapter === GameState.selectedCampaignChapter);
    const slides = chapterLevels.map((lvl) => {
        const i = lvl.id;
        const isLocked = i > appStats.campaignProgress;
        const isDone = i < appStats.campaignProgress;
        return {
            title: lvl.title,
            locked: isLocked,
            done: isDone,
            isBoss: !!lvl.isBoss,
            badge: lvl.isBoss ? 'BOSS CAPITOLO' : (isDone ? 'COMPLETATO' : `IA ${lvl.diff.toUpperCase()}`),
            onOpen: () => startCampaignLevel(i)
        };
    });
    const activeInChapter = Math.max(0, chapterLevels.findIndex(l => l.id === appStats.campaignProgress));
    if (AppCallbacks.setCampaignSlides) AppCallbacks.setCampaignSlides(slides, activeInChapter);

    document.getElementById('campaign-menu').classList.remove('hidden');
    refreshIcons();
}

export function showCampaignBriefing(idx) {
    hideAllMenus();
    const lvl = campaignLevels[idx];
    const ch = campaignChapters[lvl.chapter];
    if (lvl.isBoss) playSound('boss');
    document.getElementById('briefing-chapter-tag').textContent = ch.name;
    const bossTag = document.getElementById('briefing-boss-tag');
    if (lvl.isBoss) bossTag.classList.remove('hidden'); else bossTag.classList.add('hidden');
    document.getElementById('briefing-title').textContent = lvl.title;
    document.getElementById('briefing-ai-name').textContent = `${ch.guardian} • Trasmissione`;
    document.getElementById('briefing-story').textContent = lvl.story;

    const tagsBox = document.getElementById('briefing-tags');
    tagsBox.innerHTML = '';
    const addTag = (txt, cls) => {
        const sp = document.createElement('span');
        sp.className = `px-2.5 py-1 rounded-lg text-xs font-bold border ${cls}`;
        sp.textContent = txt;
        tagsBox.appendChild(sp);
    };
    const diffLabels = { easy: 'IA: Facile', medium: 'IA: Media', hard: 'IA: Difficile', boss: 'IA: BOSS Letale' };
    addTag(diffLabels[lvl.diff] || 'IA', 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300');
    addTag((lvl.playerSym || 'X') === 'X' ? 'Inizi tu (X)' : 'Inizia IA (Tu sei O)', 'bg-cyan-500/10 border-cyan-500/40 text-cyan-400');
    if (lvl.rules.blitz) addTag(`Blitz: ${lvl.rules.blitzTime || 15}s / mossa`, 'bg-amber-500/10 border-amber-500/40 text-amber-400');
    if (lvl.rules.inversa) addTag('Regola Inversa (Chi fa Tris perde)', 'bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-400');
    if (lvl.rules.bh) addTag(`Buchi Neri: ${lvl.rules.numBh || 4}`, 'bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-400');
    if (lvl.prefill && lvl.prefill.length > 0) addTag('Plancia Asimmetrica / Handicap', 'bg-red-600/10 border-red-500/30 text-red-400');
    if (lvl.initialActiveGrid !== undefined) addTag('Apertura Vincolata al Centro', 'bg-amber-500/10 border-amber-500/40 text-amber-300');

    document.getElementById('briefing-start-btn').onclick = () => startCampaignLevel(idx);
    document.getElementById('campaign-briefing-modal').classList.remove('hidden');
    refreshIcons();
}

function setCampaignDialogue(text) {
    const bar = document.getElementById('campaign-dialogue-bar');
    if (GameState.mode !== 'campaign' || GameState.currentCampaignLevel < 0) { bar.classList.add('hidden'); return; }
    const lvl = campaignLevels[GameState.currentCampaignLevel];
    const ch = campaignChapters[lvl.chapter];
    bar.classList.remove('hidden');
    document.getElementById('campaign-ai-badge').textContent = ch.guardian;
    document.getElementById('campaign-ai-line').textContent = text;
    const varsEl = document.getElementById('campaign-variants-strip');
    if (varsEl) {
        const r = lvl.rules || {};
        const tags = [`IA ${(lvl.diff || 'medium').toUpperCase()}`];
        if (r.blitz) tags.push('Blitz');
        if (r.chess) tags.push('Orologio Scacchi');
        if (r.inversa) tags.push('Inversa');
        if (r.dominio) tags.push('Dominio 5/9');
        if (r.bh) tags.push('Buchi Neri');
        if (r.decay) tags.push('Decadimento');
        if (r.fog) tags.push('Nebbia');
        if (r.rot) tags.push('Terremoto 90°');
        if (r.myst) tags.push('Celle Mistero');
        if (r.powerups) tags.push('Power-Up');
        varsEl.innerHTML = tags.map((t) => `<span class="campaign-hud-tag">${t}</span>`).join('');
        varsEl.classList.remove('hidden');
    }
}

function getSurvivalWaveConfig(w) {
    const diff = w <= 2 ? 'easy' : (w <= 5 ? 'medium' : (w <= 9 ? 'hard' : 'boss'));
    const rules = {
        blitz: w >= 4 && w % 2 === 0, blitzTime: Math.max(10, 18 - Math.floor(w / 3)),
        chess: w >= 5 && w % 3 === 0, inversa: w >= 6 && w % 4 === 0,
        dominio: w >= 3 && w % 5 === 0, bh: w >= 2, numBh: Math.min(6, 1 + Math.floor(w / 2)),
        decay: w >= 3 && w % 3 === 1, fog: w >= 4 && w % 4 === 2, rotation: w >= 5 && w % 3 === 2,
        mystery: true, powerups: true
    };
    const tags = [`IA: ${diff.toUpperCase()}`];
    if (rules.blitz) tags.push(`Blitz ${rules.blitzTime}s`);
    if (rules.chess) tags.push('Orologio Scacchi');
    if (rules.inversa) tags.push('Inversa');
    if (rules.dominio) tags.push('Dominio 5/9');
    if (rules.bh) tags.push(`${rules.numBh} Buchi Neri`);
    if (rules.decay) tags.push('Decadimento');
    if (rules.fog) tags.push('Nebbia di Guerra');
    if (rules.rotation) tags.push('Terremoto 90°');
    tags.push('Celle Mistero (?)');
    return { diff, rules, desc: tags.join(' • ') };
}

export function showTrisSurvivalMenu() {
    hideAllMenus();
    document.getElementById('surv-current-wave').textContent = SurvivalState.wave;
    document.getElementById('surv-best-streak').textContent = appStats.bestSurvivalStreak || 0;
    document.getElementById('surv-perks-count').textContent = SurvivalState.perks.length;
    const perksBox = document.getElementById('surv-active-perks');
    if (SurvivalState.perks.length === 0) {
        perksBox.innerHTML = '<span class="opacity-60 italic">Nessun potenziamento (vinci ondate per sbloccarli)</span>';
    } else {
        const counts = {};
        SurvivalState.perks.forEach(pid => { counts[pid] = (counts[pid] || 0) + 1; });
        perksBox.innerHTML = Object.keys(counts).map(pid => {
            const pk = survivalPerksCatalog.find(p => p.id === pid);
            return pk ? `<div class="flex items-center justify-between"><span class="font-bold text-amber-300">• ${pk.name}</span><span class="text-cyan-400 font-mono">x${counts[pid]}</span></div>` : '';
        }).join('');
    }
    const cfg = getSurvivalWaveConfig(SurvivalState.wave);
    document.getElementById('surv-next-desc').textContent = `Ondata ${SurvivalState.wave}: ${cfg.desc}`;
    const rstBtn = document.getElementById('surv-reset-btn');
    if (SurvivalState.wave > 1) rstBtn.classList.remove('hidden'); else rstBtn.classList.add('hidden');
    document.getElementById('survival-menu').classList.remove('hidden');
    refreshIcons();
}

export function resetTrisSurvivalRun() { SurvivalState.wave = 1; SurvivalState.perks = []; saveSurvivalRuns(); showTrisSurvivalMenu(); }

export function startTrisSurvivalWave() {
    GameState.mode = 'survival';
    const cfg = getSurvivalWaveConfig(SurvivalState.wave);
    GameState.diff = cfg.diff; GameState.mySymbol = 'X';
    applyRulesFromObj(cfg.rules);
    if (SurvivalState.perks.includes('perk_vision')) GameState.ruleFog = false;
    const timeBonusCount = SurvivalState.perks.filter(p => p === 'perk_time').length;
    if (timeBonusCount > 0) GameState.blitzSeconds += 6 * timeBonusCount;
    const prefill = [];
    const centerCount = SurvivalState.perks.filter(p => p === 'perk_center').length;
    const candidateGrids = [4, 0, 2, 6, 8, 1, 3, 5, 7];
    for (let c = 0; c < Math.min(centerCount, 3); c++) prefill.push({ m: candidateGrids[c], s: 4, sym: 'X' });
    hideAllMenus();
    document.getElementById('game-status-text').textContent = getModeStatusText();
    initGameEngine(true, prefill);
}

function showPerkDraftModal() {
    hideAllMenus();
    const list = document.getElementById('perk-choices-list');
    list.innerHTML = '';
    const shuffled = [...survivalPerksCatalog].sort(() => Math.random() - 0.5).slice(0, 3);
    shuffled.forEach(pk => {
        const btn = document.createElement('button');
        btn.className = 'w-full p-3 rounded-xl border text-left bg-black/20 hover:bg-indigo-600 transition-colors flex items-center gap-3';
        btn.style.borderColor = 'var(--border-color)';
        btn.innerHTML = `<div class="p-2 rounded-lg bg-indigo-500/10 text-amber-400"><i data-lucide="${pk.icon}" class="w-5 h-5"></i></div><div><div class="font-bold text-sm text-amber-300">${pk.name}</div><div class="text-xs opacity-80">${pk.desc}</div></div>`;
        btn.onclick = () => { SurvivalState.perks.push(pk.id); saveSurvivalRuns(); showTrisSurvivalMenu(); };
        list.appendChild(btn);
    });
    document.getElementById('perk-draft-modal').classList.remove('hidden');
    refreshIcons();
}

export function showTrisPuzzleMenu() {
    hideAllMenus();
    const today = getTodayStr();
    const isDailyDone = appStats.dailyPuzzleDate === today;
    const badge = document.getElementById('daily-puzzle-badge');
    badge.textContent = isDailyDone ? 'Completata oggi!' : today;
    badge.className = `px-2 py-0.5 rounded text-[10px] font-bold ${isDailyDone ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'}`;
    const dayHash = today.split('-').reduce((a, b) => a + parseInt(b, 10), 0);
    const dailyTemplate = puzzleLevels[dayHash % puzzleLevels.length];
    document.getElementById('daily-puzzle-desc').textContent = `Obiettivo di oggi (${today}): ${dailyTemplate.desc}`;
    const grid = document.getElementById('puzzle-levels-grid');
    grid.innerHTML = '';
    puzzleLevels.forEach((pz, idx) => {
        const solved = appStats.puzzlesSolved && appStats.puzzlesSolved.includes(idx);
        const btn = document.createElement('button');
        btn.className = `lvl-btn w-full p-3 rounded-xl border font-bold text-sm flex flex-col items-center justify-center gap-1 ${solved ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-700 border-slate-600 text-white'}`;
        btn.innerHTML = `<span class="flex items-center gap-1 justify-center"><i data-lucide="${solved ? 'check-circle-2' : 'lightbulb'}" class="w-4 h-4"></i> ${pz.title}</span><span class="text-[10px] font-normal opacity-85">${pz.desc}</span>`;
        btn.onclick = () => startPuzzleLevel(idx, false);
        grid.appendChild(btn);
    });
    document.getElementById('puzzle-menu').classList.remove('hidden');
    refreshIcons();
}

export function startTrisDailyPuzzle() {
    const today = getTodayStr();
    const dayHash = today.split('-').reduce((a, b) => a + parseInt(b, 10), 0);
    startPuzzleLevel(dayHash % puzzleLevels.length, true);
}

export function startPuzzleLevel(idx, isDaily = false) {
    GameState.mode = 'puzzle'; GameState.currentPuzzleIdx = idx; GameState.isDailyPuzzle = isDaily;
    const pz = puzzleLevels[idx];
    GameState.puzzleMovesLeft = pz.maxMoves; GameState.diff = 'hard'; GameState.mySymbol = 'X';
    applyRulesFromObj(pz.rules || {});
    const combinedPrefill = [...(pz.mainPrefill || []), ...(pz.cellPrefill || [])];
    hideAllMenus();
    document.getElementById('game-status-text').textContent = getModeStatusText();
    initGameEngine(true, combinedPrefill, pz.activeGrid !== undefined ? pz.activeGrid : -1);
    showToast(`🧩 Obiettivo: ${pz.desc}`);
}

export function startTrisLocalGame() {
    GameState.mode = 'local'; hideAllMenus(); applyRulesFromObj(getVarianti('local'));
    document.getElementById('game-status-text').textContent = getModeStatusText();
    initGameEngine(true);
}

export function startTrisPcGame() {
    GameState.mode = 'pc';
    const dEl = document.querySelector('input[name="pc-diff"]:checked');
    const pEl = document.querySelector('input[name="pc-player"]:checked');
    GameState.diff = dEl ? dEl.value : 'medium';
    GameState.mySymbol = pEl ? pEl.value : 'X';
    hideAllMenus(); applyRulesFromObj(getVarianti('pc'));
    document.getElementById('game-status-text').textContent = getModeStatusText();
    initGameEngine(true);
    if (GameState.mySymbol === 'O') makePcMove();
}

export function startCampaignLevel(idx) {
    GameState.mode = 'campaign'; GameState.currentCampaignLevel = idx;
    const lvl = campaignLevels[idx]; GameState.selectedCampaignChapter = lvl.chapter;
    GameState.diff = lvl.diff; GameState.mySymbol = lvl.playerSym || 'X';
    applyRulesFromObj(lvl.rules || {});
    hideAllMenus(); document.getElementById('game-status-text').textContent = getModeStatusText();
    initGameEngine(true, lvl.prefill, lvl.initialActiveGrid !== undefined ? lvl.initialActiveGrid : -1);
    setCampaignDialogue(lvl.story);
    if (GameState.mySymbol === 'O') makePcMove();
}

export function trisRestart() {
    if (GameState.mode === 'local') startTrisLocalGame();
    else if (GameState.mode === 'pc') startTrisPcGame();
    else if (GameState.mode === 'campaign' && GameState.currentCampaignLevel >= 0) startCampaignLevel(GameState.currentCampaignLevel);
    else if (GameState.mode === 'survival') startTrisSurvivalWave();
    else if (GameState.mode === 'puzzle' && GameState.currentPuzzleIdx >= 0) startPuzzleLevel(GameState.currentPuzzleIdx, GameState.isDailyPuzzle);
}

// Auto-save & Resume for Tris
function autoSaveTrisGame() {
    if (!GameState.isActive || GameState.mode === 'online' || GameState.mode === 'spectator' || GameState.mode === 'puzzle') return;
    const label = GameState.mode === 'campaign'
        ? `Campagna • Lv ${(GameState.currentCampaignLevel || 0) + 1}`
        : (GameState.mode === 'survival' ? `Scalata • Ondata ${SurvivalState.wave}` : (GameState.mode === 'local' ? 'Partita Locale 2G' : `Singolo vs IA (${GameState.diff})`));
    saveLocalSession('tris', {
        gameId: 'tris',
        label,
        mode: GameState.mode,
        diff: GameState.diff,
        mySymbol: GameState.mySymbol,
        currentPlayer: GameState.currentPlayer,
        activeMainGrid: GameState.activeMainGrid,
        lastMoveCell: GameState.lastMoveCell,
        board: GameState.board,
        mainBoard: GameState.mainBoard,
        moveQueues: GameState.moveQueues,
        mysteryCells: GameState.mysteryCells,
        totalMoves: GameState.totalMoves,
        currentCampaignLevel: GameState.currentCampaignLevel,
        rules: {
            blitz: GameState.ruleBlitz, blitzTime: GameState.blitzSeconds,
            chess: GameState.ruleChess, inversa: GameState.ruleInversa,
            dominio: GameState.ruleDominio, bh: GameState.ruleBh, numBh: GameState.numBh,
            decay: GameState.ruleDecay, fog: GameState.ruleFog,
            rotation: GameState.ruleRotation, mystery: GameState.ruleMystery, powerups: GameState.rulePowerups
        },
        powerups: GameState.powerups,
        chessTime: GameState.chessTime
    });
}

export function resumeTrisSavedGame(saved) {
    if (!saved) return;
    GameState.mode = saved.mode || 'pc';
    GameState.diff = saved.diff || 'medium';
    GameState.mySymbol = saved.mySymbol || 'X';
    GameState.currentCampaignLevel = saved.currentCampaignLevel ?? -1;
    applyRulesFromObj(saved.rules || {});
    hideAllMenus();
    initGameEngine(false);
    GameState.board = saved.board;
    GameState.mainBoard = saved.mainBoard;
    GameState.moveQueues = saved.moveQueues || Array(9).fill(null).map(() => ({ X: [], O: [] }));
    GameState.mysteryCells = saved.mysteryCells || {};
    GameState.currentPlayer = saved.currentPlayer || 'X';
    GameState.activeMainGrid = saved.activeMainGrid ?? -1;
    GameState.lastMoveCell = saved.lastMoveCell || null;
    GameState.totalMoves = saved.totalMoves || 0;
    if (saved.powerups) GameState.powerups = saved.powerups;
    if (saved.chessTime) GameState.chessTime = saved.chessTime;
    GameState.isActive = true;
    document.getElementById('game-status-text').textContent = getModeStatusText();
    updateTurnIndicator();
    updateBoardDOMFromState();
    startTimer();
    startChessClock();
    showToast('💾 Partita ripresa dal salvataggio automatico!');
}

// =========================================================================
// CORE BOARD ENGINE
// =========================================================================
function initGameEngine(isHostInit, prefill = null, initialActiveGrid = -1) {
    initTrisWorker();
    initAudio(); clearTimeout(pcMoveTimeout); clearInterval(chessClockInterval);
    GameState.board = Array(9).fill(null).map(() => Array(9).fill(null));
    GameState.mainBoard = Array(9).fill(null);
    GameState.moveQueues = Array(9).fill(null).map(() => ({ X: [], O: [] }));
    GameState.mysteryCells = {};
    GameState.freeNextTurn = { X: false, O: false };
    GameState.totalMoves = 0;
    GameState.sabotageMode = false;
    document.getElementById('board-container').classList.remove('sabotage-active');
    document.getElementById('toast-banner').classList.add('hidden');

    let freeCharges = 1, bhCharges = 1;
    if (GameState.mode === 'survival') {
        freeCharges += SurvivalState.perks.filter(p => p === 'perk_free').length;
        bhCharges += SurvivalState.perks.filter(p => p === 'perk_bh').length;
    }
    GameState.powerups = { X: { free: freeCharges, bh: bhCharges }, O: { free: 1, bh: 1 } };
    const timeBonus = (GameState.mode === 'survival') ? SurvivalState.perks.filter(p => p === 'perk_time').length * 25 : 0;
    GameState.chessTime = { X: 75 + timeBonus, O: 75 };
    GameState.currentPlayer = 'X'; GameState.activeMainGrid = initialActiveGrid; GameState.isActive = true;
    GameState.isThinking = false; GameState.history = []; GameState.lastMoveCell = null; GameState.gameEndedHandled = false;

    if (prefill) {
        prefill.forEach(p => {
            if (p.main !== undefined) {
                GameState.mainBoard[p.main] = p.sym;
                for (let i = 0; i < 9; i++) GameState.board[p.main][i] = p.sym;
            } else {
                GameState.board[p.m][p.s] = p.sym;
                if (p.sym === 'X' || p.sym === 'O') GameState.moveQueues[p.m][p.sym].push(p.s);
            }
        });
    }
    document.getElementById('game-ui').style.display = 'flex';
    setTopbarVisible(true, GameState.mode !== 'online' && GameState.mode !== 'spectator');
    if (isHostInit && GameState.ruleBh && GameState.numBh > 0) generateBlackHoles(GameState.numBh);
    if (isHostInit && GameState.ruleMystery) generateMysteryCells(4);
    createBoardDOM(); updateTurnIndicator(); updateBoardVisuals(); updateBoardDOMFromState();
    const tbcEl = document.getElementById('timer-bar-container');
    if (tbcEl) tbcEl.style.display = 'none';
    const fc = document.getElementById('fullscreen-chat-modal');
    if (fc) fc.classList.add('hidden');
    document.getElementById('room-info').classList.add('hidden');
    const cdbEl = document.getElementById('campaign-dialogue-bar');
    if (cdbEl && GameState.mode !== 'campaign') cdbEl.classList.add('hidden');
    updateExtraBarsUI();
    if (isHostInit) { startTimer(); startChessClock(); }
}

function generateBlackHoles(n) { let placed = 0, guard = 0; while (placed < n && guard < 200) { guard++; let m = Math.floor(Math.random()*9), s = Math.floor(Math.random()*9); if (GameState.board[m][s] === null && s !== 4 && GameState.mainBoard[m] === null) { GameState.board[m][s] = 'BH'; placed++; } } }
function generateMysteryCells(n) { let placed = 0, guard = 0; while (placed < n && guard < 200) { guard++; let m = Math.floor(Math.random()*9), s = Math.floor(Math.random()*9); if (GameState.board[m][s] === null && GameState.mainBoard[m] === null && !GameState.mysteryCells[`${m}-${s}`]) { GameState.mysteryCells[`${m}-${s}`] = true; placed++; } } }

function formatClock(sec) { const s = Math.max(0, Math.ceil(sec)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

function updateExtraBarsUI() {
    const clockBar = document.getElementById('chess-clock-bar');
    if (GameState.ruleChess) { clockBar.classList.remove('hidden'); document.getElementById('clock-x').textContent = `X: ${formatClock(GameState.chessTime.X)}`; document.getElementById('clock-o').textContent = `O: ${formatClock(GameState.chessTime.O)}`; }
    else clockBar.classList.add('hidden');

    const domBar = document.getElementById('dominio-score-bar');
    if (GameState.ruleDominio) { domBar.classList.remove('hidden'); document.getElementById('dom-x').textContent = GameState.mainBoard.filter(v => v === 'X').length; document.getElementById('dom-o').textContent = GameState.mainBoard.filter(v => v === 'O').length; }
    else domBar.classList.add('hidden');

    const pzBar = document.getElementById('puzzle-moves-bar');
    if (GameState.mode === 'puzzle') { pzBar.classList.remove('hidden'); document.getElementById('puzzle-moves-left').textContent = GameState.puzzleMovesLeft; }
    else pzBar.classList.add('hidden');

    const powBar = document.getElementById('powerups-bar');
    const activeSym = GameState.mode === 'local' ? GameState.currentPlayer : GameState.mySymbol;
    if (GameState.rulePowerups && GameState.mode !== 'spectator' && GameState.powerups[activeSym]) {
        powBar.classList.remove('hidden');
        const p = GameState.powerups[activeSym];
        document.getElementById('pow-free-count').textContent = p.free;
        document.getElementById('pow-bh-count').textContent = p.bh;
        document.getElementById('btn-pow-free').classList.toggle('opacity-50', p.free <= 0 || GameState.activeMainGrid === -1);
        document.getElementById('btn-pow-bh').classList.toggle('opacity-50', p.bh <= 0);
    } else powBar.classList.add('hidden');
}

function startChessClock() {
    clearInterval(chessClockInterval);
    if (!GameState.ruleChess) return;
    chessClockInterval = setInterval(() => {
        if (!GameState.isActive) return;
        const cp = GameState.currentPlayer;
        GameState.chessTime[cp] = Math.max(0, GameState.chessTime[cp] - 1);
        updateExtraBarsUI();
        if (GameState.chessTime[cp] <= 0) {
            clearInterval(chessClockInterval);
            const winner = cp === 'X' ? 'O' : 'X';
            GameState.isActive = false;
            showToast(`⏱️ Tempo totale esaurito per ${cp}!`);
            endGameVisuals(winner, null, `Tempo totale Scacchi esaurito per ${cp}!`);
        }
    }, 1000);
}

export async function usePowerup(type) {
    if (!GameState.isActive || GameState.isThinking || !GameState.rulePowerups || GameState.mode === 'spectator') return;
    if (GameState.mode !== 'local' && GameState.currentPlayer !== GameState.mySymbol) { playSound('error'); return; }
    const sym = GameState.currentPlayer;
    const p = GameState.powerups[sym];
    if (!p || p[type] <= 0) { playSound('error'); return; }

    if (type === 'free') {
        if (GameState.activeMainGrid === -1) { showToast('Hai già una Mossa Libera attiva!'); return; }
        p.free--; GameState.activeMainGrid = -1;
        playSound('win-small');
        showToast(`🧭 ${sym} attiva Bussola Tattica: Mossa Libera sbloccata!`);
        updateBoardVisuals(); updateExtraBarsUI();
        if (GameState.mode === 'online') {
            try {
                if (fb.functions && fb.httpsCallable) {
                    await callOnlineAction({ action: 'submitMove', code: GameState.roomCode, activeMainGrid: -1, nextPlayer: GameState.currentPlayer });
                } else {
                    await fb.updateDoc(fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', GameState.roomCode), { activeMainGrid: -1, lastMoveAt: Date.now() });
                }
            } catch (e) {}
        }
    } else if (type === 'bh') {
        GameState.sabotageMode = !GameState.sabotageMode;
        document.getElementById('board-container').classList.toggle('sabotage-active', GameState.sabotageMode);
        showToast(GameState.sabotageMode ? '💀 Seleziona una cella nemica in una griglia aperta per trasformarla in Buco Nero!' : 'Sabotaggio annullato.');
    }
}

function startTimer() {
    clearTimeout(turnTimerInterval);
    const tbc = document.getElementById('timer-bar-container');
    if (tbc) tbc.style.display = 'none';
}

function createBoardDOM() {
    const c = document.getElementById('board-container'); c.innerHTML = '';
    for (let i = 0; i < 9; i++) {
        const b = document.createElement('div'); b.className = 'big-cell'; b.id = `big-cell-${i}`;
        const s = document.createElement('div'); s.className = 'sub-grid';
        for (let j = 0; j < 9; j++) {
            const cell = document.createElement('div'); cell.className = 'sub-cell'; cell.id = `sc-${i}-${j}`;
            cell.dataset.m = i; cell.dataset.s = j;
            cell.setAttribute('role', 'button'); cell.setAttribute('tabindex', '0');
            cell.setAttribute('aria-label', `Cella ${j+1} nella griglia ${i+1}. Vuota.`);
            const sp = document.createElement('span'); sp.className = 'sub-cell-content'; sp.id = `cc-${i}-${j}`;
            cell.appendChild(sp);
            cell.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cell.click(); } });
            cell.addEventListener('mouseenter', () => {
                if (GameState.isActive && GameState.board[i][j] === null && (GameState.activeMainGrid === -1 || GameState.activeMainGrid === i) && GameState.mainBoard[i] === null && !GameState.isThinking && (GameState.mode !== 'online' || GameState.currentPlayer === GameState.mySymbol)) {
                    cell.setAttribute('data-hover', GameState.currentPlayer);
                } else cell.removeAttribute('data-hover');
            });
            cell.addEventListener('mouseleave', () => cell.removeAttribute('data-hover'));
            cell.addEventListener('click', handleClick);
            s.appendChild(cell);
        }
        const o = document.createElement('div'); o.className = 'big-cell-overlay'; o.id = `overlay-${i}`;
        b.appendChild(s); b.appendChild(o); c.appendChild(b);
    }
}

function updateBoardDOMFromState() {
    const maxDecayMarks = (sym) => (GameState.mode === 'survival' && sym === GameState.mySymbol && SurvivalState.perks.includes('perk_decay_plus')) ? 4 : 3;
    for (let i = 0; i < 9; i++) {
        const oldestX = (GameState.ruleDecay && GameState.mainBoard[i] === null && GameState.moveQueues[i] && GameState.moveQueues[i].X.length >= maxDecayMarks('X')) ? GameState.moveQueues[i].X[0] : -1;
        const oldestO = (GameState.ruleDecay && GameState.mainBoard[i] === null && GameState.moveQueues[i] && GameState.moveQueues[i].O.length >= maxDecayMarks('O')) ? GameState.moveQueues[i].O[0] : -1;
        for (let j = 0; j < 9; j++) {
            const cell = document.getElementById(`sc-${i}-${j}`);
            const sp = document.getElementById(`cc-${i}-${j}`);
            if (!cell || !sp) continue;
            const v = GameState.board[i][j];
            const isMyst = GameState.ruleMystery && GameState.mysteryCells && GameState.mysteryCells[`${i}-${j}`] && v === null;
            if (v === 'BH') {
                cell.classList.add('taken'); sp.textContent = ''; sp.className = 'black-hole';
                cell.setAttribute('aria-label', `Cella ${j+1} nella griglia ${i+1}. Buco Nero.`);
            } else if (v === 'X' || v === 'O') {
                cell.classList.add('taken');
                if (sp.textContent !== v || sp.classList.contains('black-hole') || sp.classList.contains('mystery-mark')) {
                    sp.textContent = v; sp.className = `sub-cell-content ${v==='X'?'player-x pop-in':'player-o pop-in'}`;
                }
                cell.setAttribute('aria-label', `Cella ${j+1} nella griglia ${i+1}. Occupata da ${v}.`);
            } else {
                cell.classList.remove('taken', 'last-move');
                if (isMyst) { sp.textContent = '?'; sp.className = 'mystery-mark'; cell.setAttribute('aria-label', `Cella ${j+1} nella griglia ${i+1}. Cella Misteriosa.`); }
                else { sp.textContent = ''; sp.className = 'sub-cell-content'; cell.setAttribute('aria-label', `Cella ${j+1} nella griglia ${i+1}. Vuota.`); }
            }
            cell.classList.toggle('decay-warning', j === oldestX || j === oldestO);
            cell.classList.toggle('last-move', !!(GameState.lastMoveCell && GameState.lastMoveCell.m === i && GameState.lastMoveCell.s === j));
        }
        const o = document.getElementById(`overlay-${i}`);
        const bc = document.getElementById(`big-cell-${i}`);
        const mbV = GameState.mainBoard[i];
        if (o && mbV !== null && !o.classList.contains('show')) {
            o.textContent = mbV === 'D' ? '-' : mbV;
            o.className = `big-cell-overlay show ${mbV === 'D' ? 'draw-text' : (mbV === 'X' ? 'player-x' : 'player-o')}`;
            if (mbV === 'D') o.style.backgroundColor = 'var(--bg-glass)';
        } else if (o && mbV === null && (o.classList.contains('show') || (bc && bc.querySelector('.strike-line')))) {
            o.className = 'big-cell-overlay'; o.style.backgroundColor = ''; o.textContent = '';
            if (bc) bc.querySelectorAll('.strike-line').forEach(el => el.remove());
        }
    }
    updateBoardVisuals();
    updateExtraBarsUI();
}

function checkWinPattern(g) { for (let p of winPatterns) if ((g[p[0]]==='X'||g[p[0]]==='O') && g[p[0]]===g[p[1]] && g[p[0]]===g[p[2]]) return p; return null; }
function checkWinSub(g) { const p = checkWinPattern(g); if (p) return GameState.ruleInversa ? (g[p[0]] === 'X' ? 'O' : 'X') : g[p[0]]; return g.includes(null) ? null : 'D'; }
function checkWinMain(g) {
    if (GameState.ruleDominio) {
        let xC = 0, oC = 0;
        for (let v of g) { if (v === 'X') xC++; else if (v === 'O') oC++; }
        if (xC >= 5) return 'X'; if (oC >= 5) return 'O';
        if (!g.includes(null)) return xC > oC ? 'X' : (oC > xC ? 'O' : 'D');
        return null;
    }
    const p = checkWinPattern(g); if (p) return g[p[0]]; return g.includes(null) ? null : 'D';
}

function rotateSubGrid90(m) {
    const rotMap = [2, 5, 8, 1, 4, 7, 0, 3, 6];
    const oldG = [...GameState.board[m]];
    const newG = Array(9).fill(null);
    for (let idx = 0; idx < 9; idx++) newG[rotMap[idx]] = oldG[idx];
    GameState.board[m] = newG;
    if (GameState.moveQueues && GameState.moveQueues[m]) {
        GameState.moveQueues[m].X = GameState.moveQueues[m].X.map(idx => rotMap[idx]);
        GameState.moveQueues[m].O = GameState.moveQueues[m].O.map(idx => rotMap[idx]);
    }
    if (GameState.mysteryCells) {
        const nextMyst = {};
        Object.keys(GameState.mysteryCells).forEach(k => {
            const [km, ks] = k.split('-').map(Number);
            if (km === m) nextMyst[`${m}-${rotMap[ks]}`] = true; else nextMyst[k] = true;
        });
        GameState.mysteryCells = nextMyst;
    }
    if (GameState.lastMoveCell && GameState.lastMoveCell.m === m) GameState.lastMoveCell.s = rotMap[GameState.lastMoveCell.s];
    const bc = document.getElementById(`big-cell-${m}`);
    if (bc) { bc.classList.remove('rotate-anim'); void bc.offsetWidth; bc.classList.add('rotate-anim'); }
}

async function handleClick(e) {
    initAudio();
    if (GameState.mode === 'spectator' || !GameState.isActive || GameState.isThinking) return;
    if ((GameState.mode==='pc'||GameState.mode==='online'||GameState.mode==='campaign'||GameState.mode==='survival'||GameState.mode==='puzzle') && GameState.currentPlayer!==GameState.mySymbol) return;
    let t = e.target; if (!t.dataset.m) t = t.parentElement; if (!t || t.dataset.m === undefined) return;
    const m = parseInt(t.dataset.m, 10), s = parseInt(t.dataset.s, 10);

    if (GameState.sabotageMode) {
        const oppSym = GameState.currentPlayer === 'X' ? 'O' : 'X';
        if (GameState.mainBoard[m] === null && GameState.board[m][s] === oppSym) {
            GameState.sabotageMode = false;
            document.getElementById('board-container').classList.remove('sabotage-active');
            GameState.powerups[GameState.currentPlayer].bh--;
            GameState.board[m][s] = 'BH';
            if (GameState.moveQueues[m]) GameState.moveQueues[m][oppSym] = GameState.moveQueues[m][oppSym].filter(idx => idx !== s);
            playSound('explode');
            showToast(`💀 Cella nemica nel quadrante ${m + 1} convertita in Buco Nero!`);
            updateBoardDOMFromState();
            if (GameState.mode === 'online') {
                try {
                    if (fb.functions && fb.httpsCallable) {
                        await callOnlineAction({
                            action: 'submitMove',
                            code: GameState.roomCode,
                            board: JSON.stringify(GameState.board),
                            moveQueues: JSON.stringify(GameState.moveQueues),
                            activeMainGrid: GameState.activeMainGrid,
                            nextPlayer: GameState.currentPlayer
                        });
                    } else {
                        await fb.updateDoc(fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', GameState.roomCode), { board: JSON.stringify(GameState.board), moveQueues: JSON.stringify(GameState.moveQueues), lastMoveAt: Date.now() });
                    }
                } catch (err) {}
            }
        } else { playSound('error'); showToast('Seleziona una cella occupata dall\'avversario in un quadrante aperto!'); }
        return;
    }

    if (GameState.board[m][s] !== null || (GameState.activeMainGrid !== -1 && GameState.activeMainGrid !== m) || GameState.mainBoard[m] !== null) { playSound('error'); return; }

    if (GameState.mode==='pc' || GameState.mode==='campaign' || GameState.mode==='survival' || GameState.mode==='puzzle') {
        GameState.history.push({
            b: JSON.parse(JSON.stringify(GameState.board)), mb: JSON.parse(JSON.stringify(GameState.mainBoard)),
            mq: JSON.parse(JSON.stringify(GameState.moveQueues)), mc: JSON.parse(JSON.stringify(GameState.mysteryCells)),
            cp: GameState.currentPlayer, am: GameState.activeMainGrid, tm: GameState.totalMoves, pml: GameState.puzzleMovesLeft
        });
        if (GameState.mode === 'pc') document.getElementById('undo-btn').classList.remove('hidden');
    }
    triggerVibe(35);
    processMove(m, s);

    if (GameState.mode === 'online') {
        try {
            if (fb.functions && fb.httpsCallable) {
                await callOnlineAction({
                    action: 'submitMove',
                    code: GameState.roomCode,
                    board: JSON.stringify(GameState.board),
                    mainBoard: JSON.stringify(GameState.mainBoard),
                    moveQueues: JSON.stringify(GameState.moveQueues),
                    mysteryCells: JSON.stringify(GameState.mysteryCells),
                    totalMoves: GameState.totalMoves,
                    nextPlayer: GameState.currentPlayer,
                    activeMainGrid: GameState.activeMainGrid,
                    lastMoveCell: GameState.lastMoveCell,
                    status: !GameState.isActive ? 'finished' : 'playing',
                    winner: !GameState.isActive ? checkWinMain(GameState.mainBoard) : null
                });
            } else {
                await fb.updateDoc(fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', GameState.roomCode), {
                    board: JSON.stringify(GameState.board), mainBoard: JSON.stringify(GameState.mainBoard),
                    moveQueues: JSON.stringify(GameState.moveQueues), mysteryCells: JSON.stringify(GameState.mysteryCells),
                    totalMoves: GameState.totalMoves, currentPlayer: GameState.currentPlayer,
                    activeMainGrid: GameState.activeMainGrid, lastMoveCell: GameState.lastMoveCell,
                    status: !GameState.isActive ? 'finished' : 'playing',
                    winner: !GameState.isActive ? checkWinMain(GameState.mainBoard) : null,
                    [`heartbeats.${GameState.mySymbol}`]: Date.now(),
                    lastMoveAt: Date.now()
                });
            }
        } catch (err) {
            showToast('⚠️ Errore sincronizzazione mossa. Riprova.');
        }
    } else if ((GameState.mode === 'pc' || GameState.mode === 'campaign' || GameState.mode === 'survival' || GameState.mode === 'puzzle') && GameState.isActive && GameState.currentPlayer !== GameState.mySymbol) {
        GameState.isThinking = true; document.getElementById('game-status-text').innerHTML = 'Il PC pensa<span class="dots"></span>';
        clearTimeout(pcMoveTimeout); pcMoveTimeout = setTimeout(makePcMove, 650);
    }
}

export function processMove(m, s) {
    playSound('pop');
    const mover = GameState.currentPlayer;
    const opp = mover === 'X' ? 'O' : 'X';
    GameState.board[m][s] = mover;
    GameState.lastMoveCell = { m, s };
    GameState.totalMoves++;

    if (GameState.ruleChess) GameState.chessTime[mover] += 2;
    if (GameState.moveQueues && GameState.moveQueues[m]) {
        GameState.moveQueues[m][mover].push(s);
        if (GameState.ruleDecay) {
            const maxM = (GameState.mode === 'survival' && mover === GameState.mySymbol && SurvivalState.perks.includes('perk_decay_plus')) ? 4 : 3;
            if (GameState.moveQueues[m][mover].length > maxM) {
                const vanishedIdx = GameState.moveQueues[m][mover].shift();
                if (vanishedIdx !== undefined && GameState.board[m][vanishedIdx] === mover) GameState.board[m][vanishedIdx] = null;
            }
        }
    }

    let grantExtraTurn = false;
    if (GameState.ruleMystery && GameState.mysteryCells && GameState.mysteryCells[`${m}-${s}`]) {
        delete GameState.mysteryCells[`${m}-${s}`];
        const roll = Math.floor(Math.random() * 3);
        if (roll === 0) { grantExtraTurn = true; showToast(`⚡ Cella Mistero: DOPPIO TURNO per ${mover}!`); }
        else if (roll === 1) { GameState.freeNextTurn[mover] = true; showToast(`🧭 Cella Mistero: ${mover} avrà Mossa Libera al prossimo turno!`); }
        else {
            const oppIndices = GameState.board[m].map((v, idx) => v === opp ? idx : -1).filter(idx => idx !== -1);
            if (oppIndices.length > 0) {
                const targetRemove = oppIndices[Math.floor(Math.random() * oppIndices.length)];
                GameState.board[m][targetRemove] = null;
                if (GameState.moveQueues[m]) GameState.moveQueues[m][opp] = GameState.moveQueues[m][opp].filter(idx => idx !== targetRemove);
                showToast(`💥 Cella Mistero: Onda d'Urto! Rimosso un simbolo ${opp} nel quadrante ${m + 1}!`);
            } else { GameState.freeNextTurn[mover] = true; showToast(`🧭 Cella Mistero: ${mover} ottiene Mossa Libera al prossimo turno!`); }
        }
    }

    const w = checkWinSub(GameState.board[m]);
    if (w && GameState.mainBoard[m] === null) {
        GameState.mainBoard[m] = w;
        showBigCellResult(m, w, checkWinPattern(GameState.board[m]));
        if (GameState.mode === 'campaign' && GameState.currentCampaignLevel >= 0) {
            const ch = campaignChapters[campaignLevels[GameState.currentCampaignLevel].chapter];
            if (w === GameState.mySymbol) setCampaignDialogue('«' + ch.playerSubWinQuotes[Math.floor(Math.random() * ch.playerSubWinQuotes.length)] + '»');
            else if (w !== 'D') setCampaignDialogue('«' + ch.aiSubWinQuotes[Math.floor(Math.random() * ch.aiSubWinQuotes.length)] + '»');
        }
        const gw = checkWinMain(GameState.mainBoard);
        if (gw) { GameState.isActive = false; if (GameState.mode !== 'online') endGameVisuals(gw); }
    }

    if (GameState.isActive && GameState.ruleRotation && GameState.totalMoves > 0 && GameState.totalMoves % 6 === 0) {
        const candidateGrids = [];
        for (let gIdx = 0; gIdx < 9; gIdx++) if (GameState.mainBoard[gIdx] === null && GameState.board[gIdx].some(c => c !== null)) candidateGrids.push(gIdx);
        if (candidateGrids.length > 0) {
            const rotM = candidateGrids[Math.floor(Math.random() * candidateGrids.length)];
            rotateSubGrid90(rotM);
            showToast(`🌪️ Terremoto! Il quadrante ${rotM + 1} è ruotato di 90°!`);
            const rotW = checkWinSub(GameState.board[rotM]);
            if (rotW && GameState.mainBoard[rotM] === null) {
                GameState.mainBoard[rotM] = rotW;
                showBigCellResult(rotM, rotW, checkWinPattern(GameState.board[rotM]));
                const gw2 = checkWinMain(GameState.mainBoard);
                if (gw2) { GameState.isActive = false; if (GameState.mode !== 'online') endGameVisuals(gw2); }
            }
        }
    }

    if (GameState.mode === 'puzzle' && mover === GameState.mySymbol) {
        GameState.puzzleMovesLeft--;
        if (GameState.isActive && GameState.puzzleMovesLeft <= 0) {
            GameState.isActive = false;
            updateBoardDOMFromState();
            endGameVisuals('O', null, 'Hai esaurito le mosse disponibili per il puzzle!');
            return;
        }
    }

    GameState.activeMainGrid = GameState.mainBoard[s] !== null ? -1 : s;
    if (!grantExtraTurn) GameState.currentPlayer = opp;
    if (GameState.freeNextTurn[GameState.currentPlayer]) { GameState.freeNextTurn[GameState.currentPlayer] = false; GameState.activeMainGrid = -1; }
    updateTurnIndicator(); updateBoardDOMFromState();
    autoSaveTrisGame();
    if (GameState.isActive) {
        startTimer();
        if ((GameState.mode === 'pc' || GameState.mode === 'campaign' || GameState.mode === 'survival' || GameState.mode === 'puzzle') && grantExtraTurn && GameState.currentPlayer !== GameState.mySymbol) {
            const trisDelay = GameState.activeMainGrid === -1
                ? (760 + Math.floor(Math.random() * 380))
                : (GameState.totalMoves <= 2 ? (300 + Math.floor(Math.random() * 140)) : (480 + Math.floor(Math.random() * 280)));
            GameState.isThinking = true; clearTimeout(pcMoveTimeout); pcMoveTimeout = setTimeout(makePcMove, trisDelay);
        }
    }
}

export function undoTrisMove() {
    if ((GameState.mode !== 'pc' && GameState.mode !== 'campaign' && GameState.mode !== 'survival' && GameState.mode !== 'puzzle') || GameState.history.length === 0) return;
    clearTimeout(pcMoveTimeout); GameState.isThinking = false;
    const st = GameState.history.pop();
    GameState.board = st.b; GameState.mainBoard = st.mb;
    if (st.mq) GameState.moveQueues = st.mq; if (st.mc) GameState.mysteryCells = st.mc;
    if (st.tm !== undefined) GameState.totalMoves = st.tm; if (st.pml !== undefined) GameState.puzzleMovesLeft = st.pml;
    GameState.currentPlayer = st.cp; GameState.activeMainGrid = st.am; GameState.lastMoveCell = null;
    if (GameState.history.length === 0) document.getElementById('undo-btn').classList.add('hidden');
    GameState.isActive = true; updateBoardDOMFromState(); updateTurnIndicator();
    document.getElementById('game-status-text').textContent = getModeStatusText(); startTimer();
}

let _trisArchetypeCursor = Math.floor(Math.random() * 4);
let _trisRecentOpenings = [];

function makePcMove() {
    if (!GameState.isActive) return;
    if (GameState.totalMoves <= 1) {
        _trisArchetypeCursor = (_trisArchetypeCursor + 1 + Math.floor(Math.random() * 3)) % 4;
    }
    GameState.isThinking = true;
    document.getElementById('game-status-text').innerHTML = 'Il PC pensa<span class="dots"></span>';
    initTrisWorker().postMessage({
        board: GameState.board, mainBoard: GameState.mainBoard, activeMainGrid: GameState.activeMainGrid,
        diff: GameState.diff, pcSym: GameState.currentPlayer, humSym: GameState.currentPlayer === 'X' ? 'O' : 'X',
        ruleInversa: GameState.ruleInversa, ruleDominio: GameState.ruleDominio,
        archetype: _trisArchetypeCursor, recentFirst: _trisRecentOpenings
    });
}

function updateTurnIndicator() {
    const i = document.getElementById('turn-indicator');
    if (!i) return;
    const cp = GameState.currentPlayer || 'X';
    let msg = 'È il tuo turno';
    if (GameState.mode === 'local') msg = `È il turno di ${cp}`;
    else if (GameState.mode === 'online') msg = (cp === (GameState.mySymbol || 'X')) ? 'È il tuo turno' : 'Turno avversario';
    else if (GameState.mode === 'spectator') msg = `Turno di ${cp}`;
    else msg = (cp === 'X') ? 'È il tuo turno' : 'Turno avversario';
    const isBotTurn = (GameState.mode === 'pc' || GameState.mode === 'campaign' || GameState.mode === 'survival') && cp !== GameState.mySymbol;
    i.textContent = msg;
    i.className = `turn-banner-text ${cp === 'X' ? 'player-x' : 'player-o'}${isBotTurn ? ' is-thinking' : ''}`;
}

function updateBoardVisuals() {
    for (let i = 0; i < 9; i++) {
        const bc = document.getElementById(`big-cell-${i}`);
        if (!bc) continue;
        bc.classList.remove('active-grid', 'inactive-grid', 'fog-grid');
        if (!GameState.isActive || GameState.mainBoard[i] !== null) continue;
        const isTarget = GameState.activeMainGrid === -1 || GameState.activeMainGrid === i;
        bc.classList.add(isTarget ? 'active-grid' : 'inactive-grid');
        if (GameState.ruleFog && !isTarget) bc.classList.add('fog-grid');
    }
}

function showBigCellResult(i, r, winPattern) {
    playSound('win-small');
    const bc = document.getElementById(`big-cell-${i}`);
    if (winPattern && r !== 'D' && GameState.mode !== 'spectator' && bc) {
        const line = document.createElement('div'); line.className = 'strike-line'; line.style.color = r === 'X' ? 'var(--color-x)' : 'var(--color-o)';
        if (winPattern[0]===0 && winPattern[1]===1) { line.classList.add('strike-h'); line.style.top = '16.6%'; }
        else if (winPattern[0]===3 && winPattern[1]===4) { line.classList.add('strike-h'); line.style.top = '50%'; }
        else if (winPattern[0]===6 && winPattern[1]===7) { line.classList.add('strike-h'); line.style.top = '83.3%'; }
        else if (winPattern[0]===0 && winPattern[1]===3) { line.classList.add('strike-v'); line.style.left = '16.6%'; }
        else if (winPattern[0]===1 && winPattern[1]===4) { line.classList.add('strike-v'); line.style.left = '50%'; }
        else if (winPattern[0]===2 && winPattern[1]===5) { line.classList.add('strike-v'); line.style.left = '83.3%'; }
        else if (winPattern[0]===0 && winPattern[1]===4) { line.classList.add('strike-d1'); }
        else if (winPattern[0]===2 && winPattern[1]===4) { line.classList.add('strike-d2'); }
        bc.appendChild(line);
    }
    if (bc) bc.classList.remove('active-grid', 'fog-grid');
}

function endGameVisuals(r, oppEloParam = null, customSub = null) {
    if (GameState.gameEndedHandled) return;
    GameState.gameEndedHandled = true;
    clearTimeout(turnTimerInterval); clearTimeout(pcMoveTimeout); clearInterval(chessClockInterval);
    clearLocalSession('tris');
    updateBoardVisuals(); document.getElementById('undo-btn').classList.add('hidden');
    let eloDiffText = "";
    if (GameState.mode !== 'spectator') {
        const statBucket = (GameState.mode === 'campaign' || GameState.mode === 'survival' || GameState.mode === 'puzzle') ? 'pc' : GameState.mode;
        if (appStats.played[statBucket] !== undefined) appStats.played[statBucket]++;
        if (GameState.mode === 'online') appStats.onlineMatches = (appStats.onlineMatches || 0) + 1;
    }

    const playerWonAny = (r === GameState.mySymbol || (GameState.mode === 'local' && r !== 'D'));
    if (playerWonAny && GameState.mode !== 'spectator') {
        playSound('victory'); triggerVibe(80);
        if (window.confetti) window.confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 }, colors: [r==='X'?'#22d3ee':'#e879f9', '#fbbf24', '#ffffff'] });
    } else if (GameState.mode !== 'spectator') {
        playSound(r === 'D' ? 'draw' : 'defeat');
    }

    const quoteBox = document.getElementById('campaign-end-quote-box');
    const actionsBox = document.getElementById('game-over-actions');
    actionsBox.innerHTML = '';

    if (GameState.mode === 'campaign' && GameState.currentCampaignLevel >= 0) {
        const lvl = campaignLevels[GameState.currentCampaignLevel];
        const ch = campaignChapters[lvl.chapter];
        const playerWon = r === GameState.mySymbol;
        quoteBox.classList.remove('hidden');
        document.getElementById('campaign-end-ai').textContent = `${ch.guardian} • ${lvl.title}`;
        document.getElementById('campaign-end-quote').textContent = playerWon ? lvl.winQuote : lvl.loseQuote;
        if (playerWon && GameState.currentCampaignLevel === appStats.campaignProgress) {
            appStats.campaignProgress++;
            const isAllDone = appStats.campaignProgress >= campaignLevels.length;
            const msg = isAllDone ? "Hai completato tutti i 30 livelli di Protocollo NEXUS!" : (lvl.isBoss ? `Capitolo ${lvl.chapter + 1} completato! Nuovo Capitolo sbloccato!` : "Missione superata! Livello successivo sbloccato!");
            eloDiffText = `✨ ${msg} ✨`;
        } else eloDiffText = playerWon ? "Missione completata!" : "Missione fallita. Ritenta!";
        if (playerWon && GameState.currentCampaignLevel + 1 < campaignLevels.length) {
            const nextIdx = GameState.currentCampaignLevel + 1;
            const nextBtn = document.createElement('button');
            nextBtn.className = 'w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2';
            nextBtn.innerHTML = '<i data-lucide="arrow-right" class="w-4 h-4"></i> Missione Successiva';
            nextBtn.onclick = () => showCampaignBriefing(nextIdx);
            actionsBox.appendChild(nextBtn);
        }
        const retryBtn = document.createElement('button');
        retryBtn.className = `w-full py-2.5 ${playerWon ? 'bg-slate-600 hover:bg-slate-500' : 'bg-indigo-600 hover:bg-indigo-500'} text-white rounded-xl font-bold text-sm active:scale-95 transition-transform`;
        retryBtn.textContent = playerWon ? 'Rigioca Missione' : 'Riprova Missione';
        retryBtn.onclick = () => startCampaignLevel(GameState.currentCampaignLevel);
        actionsBox.appendChild(retryBtn);
        const mapBtn = document.createElement('button');
        mapBtn.className = 'w-full py-2.5 bg-slate-600 hover:bg-slate-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform';
        mapBtn.textContent = 'Mappa Campagna';
        mapBtn.onclick = () => showTrisCampaignMenu(lvl.chapter);
        actionsBox.appendChild(mapBtn);
    } else if (GameState.mode === 'survival') {
        quoteBox.classList.add('hidden');
        const playerWon = r === GameState.mySymbol;
        if (playerWon) {
            const clearedWave = SurvivalState.wave;
            if (clearedWave > (appStats.bestSurvivalStreak || 0)) appStats.bestSurvivalStreak = clearedWave;
            SurvivalState.wave++;
            saveSurvivalRuns();
            eloDiffText = `🔥 Ondata ${clearedWave} superata! (Record: ${appStats.bestSurvivalStreak})`;
            const draftBtn = document.createElement('button');
            draftBtn.className = 'w-full py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2';
            draftBtn.innerHTML = '<i data-lucide="sparkles" class="w-4 h-4"></i> Scegli Potenziamento & Continua';
            draftBtn.onclick = () => showPerkDraftModal();
            actionsBox.appendChild(draftBtn);
        } else {
            const reached = SurvivalState.wave - 1;
            eloDiffText = `Scalata terminata all'Ondata ${SurvivalState.wave} (Superate: ${reached} • Record: ${appStats.bestSurvivalStreak || 0})`;
            SurvivalState.wave = 1; SurvivalState.perks = [];
            saveSurvivalRuns();
            const restartBtn = document.createElement('button');
            restartBtn.className = 'w-full py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform';
            restartBtn.textContent = 'Nuova Scalata';
            restartBtn.onclick = () => showTrisSurvivalMenu();
            actionsBox.appendChild(restartBtn);
        }
    } else if (GameState.mode === 'puzzle') {
        quoteBox.classList.add('hidden');
        const playerWon = r === GameState.mySymbol;
        if (playerWon) {
            if (GameState.isDailyPuzzle) { appStats.dailyPuzzleDate = getTodayStr(); eloDiffText = "🏆 Sfida del Giorno completata!"; }
            else {
                if (!appStats.puzzlesSolved.includes(GameState.currentPuzzleIdx)) appStats.puzzlesSolved.push(GameState.currentPuzzleIdx);
                eloDiffText = "🧩 Puzzle risolto con successo!";
            }
        } else eloDiffText = "Mosse esaurite o obiettivo mancato. Riprova!";
        const retryPzBtn = document.createElement('button');
        retryPzBtn.className = 'w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform';
        retryPzBtn.textContent = playerWon ? 'Torna ai Puzzle' : 'Riprova Puzzle';
        retryPzBtn.onclick = () => { if (playerWon) showTrisPuzzleMenu(); else startPuzzleLevel(GameState.currentPuzzleIdx, GameState.isDailyPuzzle); };
        actionsBox.appendChild(retryPzBtn);
    } else {
        quoteBox.classList.add('hidden');
        if (GameState.mode === 'pc' || GameState.mode === 'online') {
            if (r === 'D') appStats.results.draws++;
            else if (r === GameState.mySymbol) appStats.results.wins++;
            else appStats.results.losses++;

            if (GameState.mode === 'online') {
                const { placed, change, total } = applyOnlineMatchElo('tris', oppEloParam || 1000, r === 'D' ? null : (r === GameState.mySymbol));
                eloDiffText = placed
                    ? `🏅 Classificato! ELO iniziale Tris²: ${total}`
                    : `${change >= 0 ? '+' : ''}${change} ELO (Tris²: ${total})`;
            } else if (GameState.mode === 'pc' && GameState.diff === 'hard') {
                const wonFlag = r === 'D' ? null : (r === GameState.mySymbol);
                const { placed, change, total } = applyHardAiMatchElo('tris', wonFlag);
                if (placed) eloDiffText = `🏅 Classificato! ELO iniziale Tris²: ${total}`;
                else if (change > 0) eloDiffText = `+${change} ELO vs IA Difficile (Tris²: ${total})`;
                else eloDiffText = `ELO Tris²: ${total}`;
            }
        } else if (GameState.mode === 'spectator') {
            eloDiffText = "Modalità Spettatore";
        }
        if (GameState.mode === 'online') {
            const rematchBtn = document.createElement('button');
            rematchBtn.id = 'btn-online-rematch';
            rematchBtn.className = 'w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2';
            rematchBtn.innerHTML = '<i data-lucide="repeat" class="w-4 h-4"></i> Chiedi Rivincita (Stessa Stanza)';
            rematchBtn.onclick = () => requestOnlineRematch();
            actionsBox.appendChild(rematchBtn);
            const newBtn = document.createElement('button');
            newBtn.className = 'w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform';
            newBtn.textContent = 'Nuova Stanza Online';
            newBtn.onclick = () => showOnlineMenu();
            actionsBox.appendChild(newBtn);
        } else if (GameState.mode === 'local' || GameState.mode === 'pc') {
            const replayBtn = document.createElement('button');
            replayBtn.className = 'w-full py-3 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform';
            replayBtn.textContent = 'Gioca Ancora';
            replayBtn.onclick = () => { if (GameState.mode === 'local') startTrisLocalGame(); else startTrisPcGame(); };
            actionsBox.appendChild(replayBtn);
        }
    }
    saveStats();

    // Aggiorna la plancia finale prima di evidenziare i quadranti vincenti
    updateBoardDOMFromState();
    for (let i = 0; i < 9; i++) {
        const bc = document.getElementById(`big-cell-${i}`);
        if (bc) bc.classList.remove('main-win-cell');
    }
    let reasonText = customSub;
    if (!reasonText) {
        if (r === 'D') {
            reasonText = 'Nessun allineamento: tutti i quadranti sono completi.';
        } else if (GameState.ruleDominio) {
            const cnt = GameState.mainBoard.filter(v => v === r).length;
            reasonText = `${r} ha conquistato ${cnt} quadranti in modalità Dominio!`;
            for (let i = 0; i < 9; i++) {
                if (GameState.mainBoard[i] === r) {
                    const bc = document.getElementById(`big-cell-${i}`);
                    if (bc) bc.classList.add('main-win-cell');
                }
            }
        } else {
            const wp = checkWinPattern(GameState.mainBoard);
            if (wp) {
                reasonText = `${r} ha allineato 3 quadranti vincenti!`;
                wp.forEach(idx => {
                    const bc = document.getElementById(`big-cell-${idx}`);
                    if (bc) bc.classList.add('main-win-cell');
                });
            } else {
                reasonText = `${r} vince la partita!`;
            }
        }
    }

    const headline = r === 'D' ? 'PAREGGIO!' : `${r} VINCE!`;
    const statusEl = document.getElementById('game-status-text');
    if (statusEl) statusEl.textContent = `${headline} • ${reasonText}`;
    showToast(`🏁 ${headline} — ${reasonText}`);

    const m = document.getElementById('game-over-modal'), t = document.getElementById('winner-text');
    t.className = `text-3xl font-black tracking-tight mb-1.5 ${r==='D'?'draw-text':(r==='X'?'player-x':'player-o')}`;
    t.textContent = headline;
    const badge = document.getElementById('gameover-icon-badge');
    if (badge) {
        const tone = r === 'D' ? 'gameover-badge-draw' : (playerWonAny ? 'gameover-badge-win' : 'gameover-badge-lose');
        const iconName = r === 'D' ? 'minus' : (playerWonAny ? 'trophy' : 'shield-alert');
        badge.className = `gameover-icon-badge ${tone} mx-auto mb-3`;
        badge.innerHTML = `<i data-lucide="${iconName}" class="w-6 h-6"></i>`;
    }
    document.getElementById('winner-subtext').textContent = reasonText;
    const eloEl = document.getElementById('elo-change-text');
    if (eloEl) {
        const cleanElo = String(eloDiffText || '').trim();
        eloEl.textContent = cleanElo;
        eloEl.classList.toggle('hidden', !cleanElo);
    }
    refreshIcons();

    clearTimeout(GameState.gameOverTimeout);
    GameState.gameOverTimeout = setTimeout(() => {
        if (AppNav.activeSection !== 'tris' || !GameState.gameEndedHandled) return;
        m.classList.remove('hidden');
        refreshIcons();
    }, 1450);
}

// Wire Tris callbacks cleanly into AppCallbacks
AppCallbacks.stopTrisEngine = stopTrisEngine;
AppCallbacks.showTrisToast = showToast;
AppCallbacks.trisShowCampaign = showTrisCampaignMenu;
AppCallbacks.trisShowSurvival = showTrisSurvivalMenu;
AppCallbacks.trisResetSurvival = resetTrisSurvivalRun;
AppCallbacks.trisStartSurvival = startTrisSurvivalWave;
AppCallbacks.trisShowPuzzles = showTrisPuzzleMenu;
AppCallbacks.trisStartDaily = startTrisDailyPuzzle;
AppCallbacks.trisStartLocal = startTrisLocalGame;
AppCallbacks.trisStartPc = startTrisPcGame;
AppCallbacks.trisRestart = trisRestart;
AppCallbacks.trisUndo = undoTrisMove;
AppCallbacks.trisCreateRoom = trisCreateRoom;
AppCallbacks.trisJoinRoom = trisJoinRoom;
AppCallbacks.trisEnterOnlineRoom = (code, sym, rules) => {
    GameState.mode = 'online';
    GameState.mySymbol = sym || 'X';
    GameState.roomCode = code;
    applyRulesFromObj(rules || {});
    hideAllMenus();
    setupOnlineGame(code);
};
AppCallbacks.trisFindRandom = trisFindRandomMatch;
AppCallbacks.trisSpectateRoom = trisSpectateRoom;
AppCallbacks.trisBuildFreshOnlineRoomPatch = trisBuildFreshOnlineRoomPatch;
AppCallbacks.trisResumeSaved = resumeTrisSavedGame;
AppCallbacks.getTrisCampaignCount = () => campaignLevels.length;
AppCallbacks.getTrisPuzzleCount = () => puzzleLevels.length;
