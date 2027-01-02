// =========================================================================
// ULTIMATE ARCADE — CORE STATE, REGISTRY, RANKS, ACHIEVEMENTS & AUTO-SAVE
// =========================================================================

export const APP_ID = 'ultimate-tris-ita';

export const AppNav = {
    activeSection: 'hub', // 'hub' | 'tris' | 'connect4' | 'gomoku' | 'checkers' | 'othello' | 'battleship' | 'game2048' | 'memory'
    lastMenuOrigin: 'hub'
};

export const AppCallbacks = {};

export const GameRegistry = {};
export function registerGame(id, impl) {
    GameRegistry[id] = impl;
}
export function getGame(id) {
    return GameRegistry[id] || null;
}

// =========================================================================
// ELO RANK TIERS
// =========================================================================
export const UNRANKED_TIER = {
    min: 0, name: 'Non classificato', color: '#94a3b8',
    bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.38)', icon: 'minus'
};

export const ELO_RANKS = [
    { min: 1,    name: 'Bronzo',      color: '#cd7f32', bg: 'rgba(205,127,50,0.14)',  border: 'rgba(205,127,50,0.45)',  icon: 'shield' },
    { min: 1000, name: 'Argento',     color: '#cbd5e1', bg: 'rgba(203,213,225,0.14)', border: 'rgba(203,213,225,0.45)', icon: 'shield-check' },
    { min: 1200, name: 'Oro',         color: '#fbbf24', bg: 'rgba(251,191,36,0.14)',  border: 'rgba(251,191,36,0.45)',  icon: 'award' },
    { min: 1400, name: 'Platino',     color: '#22d3ee', bg: 'rgba(34,211,238,0.14)',  border: 'rgba(34,211,238,0.45)',  icon: 'gem' },
    { min: 1600, name: 'Diamante',    color: '#e879f9', bg: 'rgba(232,121,249,0.14)', border: 'rgba(232,121,249,0.45)', icon: 'crown' },
    { min: 1800, name: 'Neon Master', color: '#00ffcc', bg: 'rgba(0,255,204,0.16)',   border: 'rgba(0,255,204,0.55)',   icon: 'sparkles' }
];

export function getEloRank(elo = 0) {
    if (!elo || elo <= 0) return UNRANKED_TIER;
    let rank = ELO_RANKS[0];
    for (const r of ELO_RANKS) {
        if (elo >= r.min) rank = r;
    }
    return rank;
}

export function calculateEloChange(myElo, oppElo, resultWon) {
    const K = 32;
    const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
    const actual = resultWon === true ? 1 : (resultWon === false ? 0 : 0.5);
    return Math.round(K * (actual - expected));
}

export function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// =========================================================================
// GAME CATALOG (8 EQUAL GAMES + MINI STORY CAMPAIGNS)
// =========================================================================
export const ALL_ARCADE_GAMES = [
    'connect4', 'gomoku', 'checkers', 'othello', 'battleship', 'game2048', 'memory',
    'backgammon', 'domino', 'mancala', 'yahtzee',
    'briscola', 'scopa', 'uno', 'blackjack',
    'quarto', 'dots', 'mastermind', 'quoridor', 'chess', 'hexon', 'sudoku', 'matrixkiller',
    'crown', 'lexis', 'viper', 'spark', 'breaker', 'tetrix',
    'trio', 'clon', 'mill', 'mines'
];
export const ALL_GAME_IDS = ['tris', ...ALL_ARCADE_GAMES];
export const ALL_GAMES = ['tris', ...ALL_ARCADE_GAMES];

export const GAME_CATALOG = {
    tris: {
        id: 'tris',
        title: 'TRIS²',
        short: 'TRIS²',
        iconClass: 'hub-icon-tris',
        accent: '#22d3ee',
        desc: 'Vinci 3 piccole griglie in fila: ogni mossa decide dove giocherà l\'avversario!',
        campaignLabel: 'Campagna Storia (30 Lv)'
    },
    connect4: {
        id: 'connect4',
        title: 'DROP 4',
        short: 'DROP 4',
        iconClass: 'hub-icon-c4',
        accent: '#38bdf8',
        desc: 'Fai cadere i dischi con la gravità e allineane 4 in fila prima del rivale!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Operazione Gravità',
        storySubtitle: 'La Caduta dei Settori',
        guardian: 'GRAV-04',
        lore: 'La torre gravitazionale GRAV-04 controlla le colonne energetiche della matrice. Supera le 6 prove verticali per spegnere il suo nucleo.',
        taunts: [
            'La gravità lavora sempre a mio favore.',
            'Colonna calcolata. La tua linea cadrà.',
            'Ogni disco che lasci cadere restringe il tuo margine.',
            'Ottima mossa... ma il nucleo resta saldo.'
        ],
        storyLevels: [
            { title: '1. Caduta Libera', diff: 'easy', rules: {}, story: '«Benvenuto nella torre gravitazionale. Dimostra di saper allineare 4 nuclei.»', winQuote: '«Calibrazione superata. Attivo le anomalie.»', loseQuote: '«Troppo lento contro la gravità.»' },
            { title: '2. Singolarità', diff: 'easy', rules: { bh: true }, story: '«Tre Buchi Neri distorcono le colonne. Calcola dove cadranno i tuoi dischi.»', winQuote: '«Hai navigato tra le singolarità con precisione.»', loseQuote: '«I Buchi Neri hanno spezzato la tua linea.»' },
            { title: '3. Conto alla Rovescia', diff: 'medium', rules: { blitz: true }, story: '«Dieci secondi per mossa. L\'esitazione equivale alla sconfitta.»', winQuote: '«Riflessi notevoli, pilota.»', loseQuote: '«Il cronometro ti ha schiacciato.»' },
            { title: '4. Specchio Inverso', diff: 'medium', rules: { inversa: true }, story: '«Protocollo Inverso attivo: chi completa 4 in fila perde all\'istante!»', winQuote: '«Mi hai costretto all\'autodistruzione!»', loseQuote: '«Sei caduto nella tua stessa linea da 4.»' },
            { title: '5. Demolizione Tattica', diff: 'hard', rules: { bh: true, powerups: true }, story: '«Buchi Neri e Bomba Colonna armati. Scegli con cura quando vaporizzare.»', winQuote: '«Difese perimetrali abbattute!»', loseQuote: '«La mia colonna centrale ha retto l\'urto.»' },
            { title: '6. Nucleo GRAV-04', diff: 'hard', isBoss: true, rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS FINALE: Blitz, Buchi Neri e Bomba Colonna alla massima potenza!»', winQuote: '«GRAV-04 DISATTIVATO! Sei il signore della gravità!»', loseQuote: '«Il Nucleo resta inviolato. Riprova!»' }
        ]
    },
    gomoku: {
        id: 'gomoku',
        title: 'VECTRA',
        short: 'VECTRA',
        iconClass: 'hub-icon-gomoku',
        accent: '#e879f9',
        desc: 'Tris strategico su macro-griglia 10×10: costruisci doppie minacce e allinea 5 simboli!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Linea d\'Ombra',
        storySubtitle: 'Il Reticolo 10×10',
        guardian: 'VECTRA-5',
        lore: 'VECTRA-5 calcola vettori infiniti sul reticolo 10×10. Spezza le sue diagonali e completa cinque nodi prima che chiuda la rete.',
        taunts: [
            'Ho già previsto la tua prossima diagonale.',
            'Tre in fila non bastano contro VECTRA-5.',
            'Il reticolo si chiude attorno ai tuoi simboli.',
            'Vettore inatteso... ricalcolo difese!'
        ],
        storyLevels: [
            { title: '1. Cinque Nodi', diff: 'easy', rules: {}, story: '«Connetti cinque simboli sul reticolo aperto. Mostrami la tua visione.»', winQuote: '«Primo settore sincronizzato.»', loseQuote: '«Hai lasciato scoperto il mio allineamento.»' },
            { title: '2. Faglia Nera', diff: 'easy', rules: { bh: true }, story: '«Sei Buchi Neri frammentano la plancia 10×10. Aggira le fratture.»', winQuote: '«Ottima geometria tra gli ostacoli.»', loseQuote: '«La faglia ha bloccato la tua offensiva.»' },
            { title: '3. Erosione (Max 8)', diff: 'medium', rules: { decay: true }, story: '«Puoi mantenere solo 8 simboli attivi: il più vecchio svanisce in ogni turno!»', winQuote: '«Hai dominato la memoria effimera!»', loseQuote: '«I tuoi nodi sono svaniti prima del colpo finale.»' },
            { title: '4. Corsa al Vettore', diff: 'medium', rules: { blitz: true }, story: '«Modalità Blitz 12s: pensa veloce su 100 caselle.»', winQuote: '«Velocità sinaptica impressionante.»', loseQuote: '«Troppo lento sul reticolo rapido.»' },
            { title: '5. Paradosso 5', diff: 'hard', rules: { inversa: true, bh: true }, story: '«Regola Inversa: costringi VECTRA-5 a chiudere 5 in fila!»', winQuote: '«Errore logico! Hai ribaltato il reticolo!»', loseQuote: '«Hai chiuso tu la linea proibita.»' },
            { title: '6. Matrice VECTRA-5', diff: 'hard', isBoss: true, rules: { blitz: true, bh: true, decay: true }, story: '«BOSS FINALE: Blitz, Buchi Neri e Decadimento attivi insieme!»', winQuote: '«VECTRA-5 OFFLINE! Il reticolo 10×10 è tuo!»', loseQuote: '«La Matrice resiste. Affila la strategia!»' }
        ]
    },
    checkers: {
        id: 'checkers',
        title: 'PULSE',
        short: 'PULSE',
        iconClass: 'hub-icon-dama',
        accent: '#fbbf24',
        desc: 'Cattura le pedine avversarie con salti multipli a catena e incorona le tue Regine (♛)!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Corona di Neon',
        storySubtitle: 'L\'Ascesa delle Regine',
        guardian: 'REGINA-X',
        lore: 'Sulla scacchiera al neon di REGINA-X ogni salto apre una catena letale. Scala le 6 sale della corte fino al Trono.',
        taunts: [
            'Avanza pure... la mia diagonale ti aspetta.',
            'Una sola cattura cambia tutta la partita.',
            'Le mie Regine controllano ogni corridoio.',
            'Colpo brillante! Non abbasserò la guardia.'
        ],
        storyLevels: [
            { title: '1. Prima Marcia', diff: 'easy', rules: {}, story: '«Scontro classico 8×8. Conquista le mie avanguardie.»', winQuote: '«La prima linea è caduta.»', loseQuote: '«Le tue pedine sono state intrappolate.»' },
            { title: '2. Campo Minato', diff: 'easy', rules: { bh: true }, story: '«Due Buchi Neri bloccano il centro della scacchiera.»', winQuote: '«Manovra laterale impeccabile!»', loseQuote: '«Le strettoie centrali ti hanno fermato.»' },
            { title: '3. Assalto Lampo', diff: 'medium', rules: { blitz: true }, story: '«Quindici secondi per mossa: calcola i salti al volo!»', winQuote: '«Rapidità da gran maestro.»', loseQuote: '«Il tempo è scaduto prima del salto decisivo.»' },
            { title: '4. Guardia Reale', diff: 'medium', rules: {}, bossQueens: 2, story: '«Le mie due pedine centrali partono già incoronate Regine (♛)!»', winQuote: '«Hai detronizzato la Guardia Reale!»', loseQuote: '«Le Regine hanno dominato la retroguardia.»' },
            { title: '5. Strettoia Oscura', diff: 'hard', rules: { blitz: true, bh: true }, story: '«IA Difficile con Blitz e Buchi Neri centrali.»', winQuote: '«Sei pronto per la sala del trono.»', loseQuote: '«Nessuna pietà nelle diagonali oscure.»' },
            { title: '6. Trono di REGINA-X', diff: 'hard', isBoss: true, rules: { blitz: true, bh: true }, bossQueens: 2, story: '«BOSS FINALE: 2 Regine nemiche, Blitz e Buchi Neri!»', winQuote: '«CORONA CONQUISTATA! Sei il sovrano di Dama Neon!»', loseQuote: '«REGINA-X conserva la corona. Ritenta!»' }
        ]
    },
    othello: {
        id: 'othello',
        title: 'FLIP',
        short: 'FLIP',
        iconClass: 'hub-icon-othello',
        accent: '#2dd4bf',
        desc: 'Circonda i dischi nemici per ribaltarli nel tuo colore e conquista gli angoli strategici!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Eclissi Totale',
        storySubtitle: 'Guerra di Polarità',
        guardian: 'UMBRA-8',
        lore: 'UMBRA-8 domina i quattro angoli della griglia 8×8 ribaltando intere file in un solo turno. Inverti l\'eclissi!',
        taunts: [
            'Chi controlla gli angoli controlla il destino.',
            'Ogni tuo disco è solo luce in prestito.',
            'Guarda la scacchiera cambiare colore!',
            'Mossa astuta... difenderò i bordi!'
        ],
        storyLevels: [
            { title: '1. Ribaltamento', diff: 'easy', rules: {}, story: '«Scopri il potere degli angoli e ribalta i miei dischi.»', winQuote: '«La tua polarità prevale.»', loseQuote: '«L\'eclissi ha coperto i tuoi dischi.»' },
            { title: '2. Vortici Laterali', diff: 'easy', rules: { bh: true }, story: '«Quattro Buchi Neri spezzano le linee di cattura.»', winQuote: '«Hai sfruttato i vuoti a tuo vantaggio!»', loseQuote: '«I vortici hanno protetto i miei bordi.»' },
            { title: '3. Eclissi Rapida', diff: 'medium', rules: { blitz: true }, story: '«Dodici secondi a mossa per leggere ogni ribaltamento.»', winQuote: '«Visione lampo!»', loseQuote: '«L\'orologio ha spento la tua rimonta.»' },
            { title: '4. Logica Capovolta', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: a fine partita vince chi ha MENO dischi!»', winQuote: '«Hai padroneggiato il paradosso inverso!»', loseQuote: '«Hai accumulato troppi dischi.»' },
            { title: '5. Assedio agli Angoli', diff: 'hard', rules: { bh: true }, story: '«UMBRA-8 alla massima logica strategica tra i Buchi Neri.»', winQuote: '«Tutti i bastioni sono crollati!»', loseQuote: '«Gli angoli restano sotto il mio controllo.»' },
            { title: '6. Singolarità UMBRA-8', diff: 'hard', isBoss: true, rules: { blitz: true, bh: true }, story: '«BOSS FINALE: Blitz, Buchi Neri e calcolo massimo!»', winQuote: '«ECLISSI SPEZZATA! Hai sconfitto UMBRA-8!»', loseQuote: '«UMBRA-8 domina ancora l\'oscurità.»' }
        ]
    },
    battleship: {
        id: 'battleship',
        title: 'SONAR',
        short: 'SONAR',
        iconClass: 'hub-icon-bs',
        accent: '#10b981',
        desc: 'Individua e affonda le 5 navi nemiche sulla griglia 8×8 con Radar 2×2 e Doppio Siluro!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Flotta Fantasma',
        storySubtitle: 'Mari al Neon',
        guardian: 'AMMIRAGLIO-9',
        lore: 'L\'armata digitale di AMMIRAGLIO-9 si nasconde tra i vortici del mare cyber. Affonda tutte le sue squadre navali!',
        taunts: [
            'Le mie navi sono invisibili al tuo sonar.',
            'Acqua! Ricalibra le coordinate.',
            'I miei siluri stanno agganciando la tua Portaerei...',
            'Scafo colpito! Ridispiego le contromisure!'
        ],
        storyLevels: [
            { title: '1. Pattuglia Costiera', diff: 'easy', rules: {}, story: '«Scontro navale standard 8×8. Affonda la pattuglia.»', winQuote: '«Pattuglia neutralizzata!»', loseQuote: '«La tua flotta è colata a picco.»' },
            { title: '2. Acque Torbide', diff: 'easy', rules: { bh: true }, story: '«Quattro Vortici marini rendono impraticabili alcuni settori.»', winQuote: '«Navigazione impeccabile!»', loseQuote: '«I vortici hanno coperto la mia ritirata.»' },
            { title: '3. Ricognizione Radar', diff: 'medium', rules: { powerups: true }, story: '«Sfrutta Scan Radar 2×2 e Doppio Siluro per colpire per primo!»', winQuote: '«Precisione chirurgica dal radar!»', loseQuote: '«Il mio controfuoco è stato più rapido.»' },
            { title: '4. Fuoco Rapido', diff: 'medium', rules: { blitz: true, bh: true }, story: '«Dieci secondi per ogni salva tra i vortici!»', winQuote: '«Velocità di fuoco eccezionale!»', loseQuote: '«Troppo tempo per mirare, capitano.»' },
            { title: '5. Blocco Navale', diff: 'hard', rules: { bh: true, powerups: true }, story: '«L\'IA usa ricerca a scacchiera e bersagliamento mirato.»', winQuote: '«Blocco spezzato! Avanti verso l\'ammiraglia!»', loseQuote: '«La tua formazione è stata individuata.»' },
            { title: '6. Corazzata AMMIRAGLIO-9', diff: 'hard', isBoss: true, rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS FINALE: Blitz, Vortici e arsenale completo!»', winQuote: '«AMMIRAGLIA AFFONDATA! I mari cyber sono liberi!»', loseQuote: '«AMMIRAGLIO-9 mantiene il dominio dei mari.»' }
        ]
    },
    game2048: {
        id: 'game2048',
        title: 'CORE',
        short: 'CORE',
        iconClass: 'hub-icon-2048',
        accent: '#818cf8',
        isPureSolo: true,
        hideSoloDiff: true,
        desc: 'Fondi i nuclei energetici su griglia 4×4 fino a raggiungere la tessera 2048!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Fusione Quantica',
        storySubtitle: 'Il Reattore 4×4',
        guardian: 'CORE-2048',
        lore: 'Il reattore CORE-2048 richiede 6 stadi di fusione crescente per stabilizzarsi. Raggiungi ogni soglia prima che la griglia si saturi!',
        taunts: [
            'Tieni i nuclei più alti nell\'angolo!',
            'Attenzione alla saturazione della griglia.',
            'Energia in crescita... continua a fondere!',
            'Soglia critica vicina!'
        ],
        storyLevels: [
            { title: '1. Accensione (128)', diff: 'easy', targetTile: 128, rules: {}, story: '«Primo stadio: fondi i nuclei fino a generare una cella 128.»', winQuote: '«Reattore acceso con successo!»', loseQuote: '«Griglia satura prima di 128.»' },
            { title: '2. Sovraccarico (256)', diff: 'easy', targetTile: 256, rules: {}, story: '«Secondo stadio: raggiungi la cella 256!»', winQuote: '«Potenza raddoppiata!»', loseQuote: '«Serviva più spazio di manovra.»' },
            { title: '3. Anomalia Statica (256)', diff: 'medium', targetTile: 256, rules: { bh: true }, story: '«Un Buco Nero Mobile ostacola la griglia ogni 15 mosse. Raggiungi 256!»', winQuote: '«Hai domato l\'anomalia quantica!»', loseQuote: '«Il Buco Nero ha bloccato le tue fusioni.»' },
            { title: '4. Impulso EMP (512)', diff: 'medium', targetTile: 512, rules: { powerups: true }, story: '«Usa l\'Impulso EMP nel momento giusto per raggiungere 512!»', winQuote: '«Stadio 512 stabilizzato!»', loseQuote: '«La griglia si è bloccata prima di 512.»' },
            { title: '5. Reattore Critico (1024)', diff: 'hard', targetTile: 1024, rules: { bh: true, powerups: true }, story: '«Buco Nero Mobile + EMP: porta il nucleo a 1024!»', winQuote: '«Incredibile! Manca solo la fusione finale!»', loseQuote: '«Quasi! Riprova la sequenza di fusione.»' },
            { title: '6. Singolarità 2048', diff: 'hard', isBoss: true, targetTile: 2048, rules: { bh: true, powerups: true }, story: '«BOSS FINALE: Raggiungi la leggendaria cella 2048 con Buco Nero e EMP!»', winQuote: '«CORE-2048 STABILIZZATO! Fusione perfetta!»', loseQuote: '«La singolarità 2048 attende il tuo prossimo tentativo!»' }
        ]
    },
    memory: {
        id: 'memory',
        title: 'SYNAPSE',
        short: 'SYNAPSE',
        iconClass: 'hub-icon-memory',
        accent: '#f43f5e',
        desc: 'Trova le coppie di simboli cyber! Ogni coppia assegna punti e un turno extra.',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Archivio Neurale',
        storySubtitle: 'I Frammenti Perduti',
        guardian: 'MNEMOS-7',
        lore: 'MNEMOS-7 custodisce l\'Archivio Neurale. Recupera più coppie di dati della sua memoria fotografica attraverso 6 settori!',
        taunts: [
            'Ho già memorizzato quella carta...',
            'I miei banchi neurali non dimenticano.',
            'Ottima memoria! Vediamo se reggi il ritmo.',
            'Scambio effettuato: ricordi ancora dov\'era?'
        ],
        storyLevels: [
            { title: '1. Sincronia Base', diff: 'easy', memSize: 16, rules: {}, story: '«Griglia 4×4 contro MNEMOS-7 in modalità ridotta.»', winQuote: '«Primo banco dati recuperato!»', loseQuote: '«MNEMOS-7 ha trovato più coppie.»' },
            { title: '2. Riflessi Rapidi', diff: 'easy', memSize: 16, rules: { blitz: true }, story: '«Otto secondi per girare le carte senza esitare!»', winQuote: '«Velocità di richiamo eccellente!»', loseQuote: '«Tempo esaurito nell\'archivio.»' },
            { title: '3. Flusso Quantico', diff: 'medium', memSize: 16, rules: { shuffle: true }, story: '«Scambio Quantico: ogni coppia trovata scambia 2 carte coperte!»', winQuote: '«Nemmeno lo scambio ti ha confuso!»', loseQuote: '«Il rimescolamento ha favorito MNEMOS-7.»' },
            { title: '4. Archivio Esteso', diff: 'medium', memSize: 24, rules: {}, story: '«Griglia 6×4 (24 carte): la sfida si allarga!»', winQuote: '«Memoria fotografica sbloccata!»', loseQuote: '«Troppe carte da ricordare stavolta.»' },
            { title: '5. Interferenza', diff: 'hard', memSize: 24, rules: { shuffle: true }, story: '«24 carte contro IA Difficile + Scambio Quantico.»', winQuote: '«Hai superato l\'interferenza neurale!»', loseQuote: '«MNEMOS-7 ha letto la tua sequenza.»' },
            { title: '6. Nucleo MNEMOS-7', diff: 'hard', isBoss: true, memSize: 24, rules: { blitz: true, shuffle: true }, story: '«BOSS FINALE: 24 carte, Blitz 8s, Scambio Quantico e IA al massimo!»', winQuote: '«ARCHIVIO COMPLETATO! Hai battuto MNEMOS-7!»', loseQuote: '«MNEMOS-7 protegge ancora il nucleo.»' }
        ]
    },
    backgammon: {
        id: 'backgammon', title: 'STRIDE', short: 'STRIDE',
        desc: 'Lancia i dadi, muovi le 15 pedine lungo le 24 punte e portale tutte fuori prima del rivale!',
        iconClass: 'hub-icon-bg',
        campaignLabel: 'Mini Storia • Tavola Reale',
        campaignSub: '6 Missioni contro CHRONOS-BG',
        guardian: 'CHRONOS-BG',
        taunts: [
            'I dadi favoriscono chi controlla la propria casa.',
            'Attento alle pedine scoperte: la Barra ti aspetta!',
            'Ogni doppietta è un\'arma letale.'
        ],
        storyLevels: [
            { title: '1. Primo Lancio', diff: 'easy', rules: {}, story: '«Impara a muovere le 15 pedine verso la tua casa contro CHRONOS-BG.»', winQuote: '«Ottima corsa! Tavola iniziale conquistata!»', loseQuote: '«CHRONOS-BG ha chiuso prima la corsa.»' },
            { title: '2. Corsa Rapida', diff: 'easy', rules: { blitz: true }, story: '«Modalità Blitz: 20 secondi per turno!»', winQuote: '«Riflessi perfetti ai dadi!»', loseQuote: '«Il cronometro ti ha bloccato.»' },
            { title: '3. Muro di Casa', diff: 'medium', rules: {}, story: '«CHRONOS-BG costruisce blocchi solidi: colpisci le sue pedine scoperte!»', winQuote: '«Hai sfondato il blocco avversario!»', loseQuote: '«Troppi pezzi spediti sulla Barra.»' },
            { title: '4. Tavola Inversa', diff: 'medium', rules: { inversa: true }, story: '«Regola Inversa: chi porta fuori per primo tutte le pedine perde!»', winQuote: '«Controllo tattico perfetto!»', loseQuote: '«Hai chiuso troppo presto!»' },
            { title: '5. Gran Maestro', diff: 'hard', rules: {}, story: '«IA Difficile: ogni pedina esposta verrà punita subito.»', winQuote: '«Vittoria da vero campione di Backgammon!»', loseQuote: '«CHRONOS-BG ha dominato la chiusura.»' },
            { title: '6. Trono CHRONOS-BG', diff: 'hard', isBoss: true, rules: { blitz: true }, story: '«BOSS FINALE: IA massima + timer Blitz 20s!»', winQuote: '«TAVOLA REALE CONQUISTATA! Sei leggenda del Backgammon!»', loseQuote: '«CHRONOS-BG mantiene la corona.»' }
        ]
    },
    domino: {
        id: 'domino', title: 'CHAIN', short: 'CHAIN',
        desc: 'Collega le tessere Doppio-6 abbinando i numeri alle estremità e svuota la mano per primo!',
        iconClass: 'hub-icon-dom',
        campaignLabel: 'Mini Storia • Catena Doppio-6',
        campaignSub: '6 Missioni contro TESSERA-06',
        guardian: 'TESSERA-06',
        taunts: [
            'Ho già contato tutti i 6 rimasti nel Pozzo.',
            'Stai per restare senza mosse valide!',
            'Ogni doppia in mano è un peso pericoloso.'
        ],
        storyLevels: [
            { title: '1. Primo Incastro', diff: 'easy', rules: {}, story: '«7 tessere a testa: abbina i numeri e svuota la tua mano prima di TESSERA-06.»', winQuote: '«Catena chiusa con stile!»', loseQuote: '«TESSERA-06 ha chiuso prima.»' },
            { title: '2. Ritmo Serrato', diff: 'easy', rules: { blitz: true }, story: '«Timer Blitz 18s: decidi l\'estremità in fretta!»', winQuote: '«Mano veloce e precisa!»', loseQuote: '«Tempo esaurito sulla catena.»' },
            { title: '3. Blocco Strategico', diff: 'medium', rules: {}, story: '«TESSERA-06 scarica le tessere pesanti per prima: non restare con i doppi alti!»', winQuote: '«Ottima gestione dei punti!»', loseQuote: '«Troppi punti rimasti in mano.»' },
            { title: '4. Catena Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: chi chiude per primo perde la sfida!»', winQuote: '«Hai ribaltato la logica del Domino!»', loseQuote: '«Hai svuotato la mano troppo presto.»' },
            { title: '5. Conteggio Totale', diff: 'hard', rules: {}, story: '«IA Difficile: TESSERA-06 sceglie le estremità per farti pescare dal Pozzo.»', winQuote: '«Hai superato il blocco dell\'IA!»', loseQuote: '«Il Pozzo ti ha tradito stavolta.»' },
            { title: '6. Doppio-6 Supremo', diff: 'hard', isBoss: true, rules: { blitz: true }, story: '«BOSS FINALE: IA al massimo + Blitz 18s!»', winQuote: '«CATENA COMPLETATA! TESSERA-06 è sconfitta!»', loseQuote: '«TESSERA-06 controlla ancora il tavolo.»' }
        ]
    },
    mancala: {
        id: 'mancala', title: 'ORBIT', short: 'ORBIT',
        desc: 'Semina i semi in senso antiorario, conquista turni extra e cattura i semi avversari!',
        iconClass: 'hub-icon-manc',
        campaignLabel: 'Mini Storia • Oasi Kalah',
        campaignSub: '6 Missioni contro KALAH-PRIME',
        guardian: 'KALAH-PRIME',
        taunts: [
            'Un solo seme nel posto giusto cambia l\'intera partita.',
            'Hai lasciato una buca piena scoperta di fronte alla mia!',
            'Calcolo 5 mosse avanti: sei pronto?'
        ],
        storyLevels: [
            { title: '1. Prima Semina', diff: 'easy', rules: {}, story: '«Porta più semi nel tuo Mancala sfruttando i turni extra!»', winQuote: '«Prima oasi conquistata!»', loseQuote: '«KALAH-PRIME ha raccolto più semi.»' },
            { title: '2. Semina Lampo', diff: 'easy', rules: { blitz: true }, story: '«Blitz 15s: conta i semi a colpo d\'occhio!»', winQuote: '«Calcolo fulmineo!»', loseQuote: '«Il tempo è scaduto.»' },
            { title: '3. Arte della Cattura', diff: 'medium', rules: {}, story: '«KALAH-PRIME cerca catture e turni extra a catena!»', winQuote: '«Catture magistrali!»', loseQuote: '«Le sue catture hanno fatto la differenza.»' },
            { title: '4. Oasi Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi raccoglie MENO semi nel proprio Mancala!»', winQuote: '«Hai dominato anche l\'inversa!»', loseQuote: '«Troppi semi nel tuo Mancala!»' },
            { title: '5. Mente Antica', diff: 'hard', rules: {}, story: '«IA Minimax Difficile: ogni turno extra dell\'IA è letale.»', winQuote: '«Hai battuto l\'algoritmo Kalah!»', loseQuote: '«KALAH-PRIME ha letto tutte le varianti.»' },
            { title: '6. Tempio KALAH-PRIME', diff: 'hard', isBoss: true, rules: { blitz: true }, story: '«BOSS FINALE: IA Minimax + timer Blitz 15s!»', winQuote: '«OASI KALAH CONQUISTATA! Sei Maestro di Mancala!»', loseQuote: '«KALAH-PRIME custodisce ancora il tempio.»' }
        ]
    },
    yahtzee: {
        id: 'yahtzee', title: 'DICE', short: 'DICE',
        desc: '3 lanci per turno con 5 dadi: blocca le combinazioni migliori e completa le 13 categorie!',
        iconClass: 'hub-icon-yh',
        campaignLabel: 'Mini Storia • Arena 5 Dadi',
        campaignSub: '6 Missioni contro DADO-ZERO',
        guardian: 'DADO-ZERO',
        taunts: [
            'La probabilità è dalla mia parte... quasi sempre.',
            'Insegui il Bonus Superiore (+35) o punti allo Yahtzee?',
            'Un bel Full adesso ribalterebbe tutto!'
        ],
        storyLevels: [
            { title: '1. Primi 5 Dadi', diff: 'easy', rules: {}, story: '«Lancia, blocca i dadi migliori e riempi le 13 categorie contro DADO-ZERO.»', winQuote: '«Ottima scheda iniziale!»', loseQuote: '«DADO-ZERO ha totalizzato più punti.»' },
            { title: '2. Lancio Blitz', diff: 'easy', rules: { blitz: true }, story: '«Timer Blitz 20s per completare i lanci e segnare il punto!»', winQuote: '«Decisioni rapide e vincenti!»', loseQuote: '«Tempo scaduto sui dadi.»' },
            { title: '3. Caccia al Bonus', diff: 'medium', rules: {}, story: '«DADO-ZERO punta a 63 punti nella parte superiore per il +35!»', winQuote: '«Scheda impeccabile!»', loseQuote: '«Il Bonus Superiore ha premiato l\'IA.»' },
            { title: '4. Scheda Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi chiude con il punteggio PIÙ BASSO!»', winQuote: '«Hai evitato tutti i punti alti!»', loseQuote: '«Hai segnato troppi punti!»' },
            { title: '5. Calcolo Perfetto', diff: 'hard', rules: {}, story: '«IA Difficile: DADO-ZERO ottimizza ogni lancio e non spreca categorie.»', winQuote: '«Hai sconfitto la statistica!»', loseQuote: '«DADO-ZERO ha chiuso con un punteggio mostruoso.»' },
            { title: '6. Casinò DADO-ZERO', diff: 'hard', isBoss: true, rules: { blitz: true }, story: '«BOSS FINALE: IA al massimo + Blitz 20s!»', winQuote: '«YAHTZEE LEGGENDARIO! Hai battuto DADO-ZERO!»', loseQuote: '«DADO-ZERO resta imbattuto nell\'arena.»' }
        ]
    },
    briscola: {
        id: 'briscola', title: 'BRISK', short: 'BRISK',
        desc: '40 carte italiane, Asso 11 pt e Tre 10 pt: gestisci carichi e briscole per superare quota 61!',
        iconClass: 'hub-icon-briscola',
        campaignLabel: 'Mini Storia • Tavolo d\'Oro',
        campaignSub: '6 Missioni contro ASSO-11',
        guardian: 'ASSO-11',
        taunts: [
            'Ho già contato tutti i carichi usciti!',
            'Attento a strozzare: la mia Briscola ti aspetta.',
            'Un liscio al momento giusto vale oro.'
        ],
        storyLevels: [
            { title: '1. Prima Mano', diff: 'easy', rules: {}, story: '«40 carte italiane, 120 punti in palio: raggiungi almeno 61 punti!»', winQuote: '«Ottima mano! Hai dominato i carichi!»', loseQuote: '«ASSO-11 ha superato quota 61.»' },
            { title: '2. Giro Rapido', diff: 'easy', rules: { blitz: true }, story: '«Blitz 15s a carta: decidi subito se tagliare o lisciare!»', winQuote: '«Riflessi da circolo!»', loseQuote: '«Il cronometro ti ha tradito.»' },
            { title: '3. Caccia ai Carichi', diff: 'medium', rules: {}, story: '«ASSO-11 conserva le Briscole per catturare i tuoi Assi e Tre.»', winQuote: '«Hai protetto i tuoi carichi alla perfezione!»', loseQuote: '«Troppi carichi persi per strada.»' },
            { title: '4. Briscola Inversa', diff: 'medium', rules: { inversa: true }, story: '«Regola Inversa: vince chi totalizza MENO punti alla fine del mazzo!»', winQuote: '«Hai scaricato ogni carico sull\'avversario!»', loseQuote: '«Hai accumulato troppi punti stavolta!»' },
            { title: '5. Conteggio Totale', diff: 'hard', rules: {}, story: '«IA Difficile: ogni errore di taglio viene punito immediatamente.»', winQuote: '«Strategia da campione di Briscola!»', loseQuote: '«ASSO-11 ha controllato l\'ultima mano.»' },
            { title: '6. Trono ASSO-11', diff: 'hard', isBoss: true, rules: { blitz: true }, story: '«BOSS FINALE: IA al massimo + Blitz 15s!»', winQuote: '«ASSO-11 SCONFITTO! Sei il Re della Briscola!»', loseQuote: '«ASSO-11 conserva lo scettro.»' }
        ]
    },
    scopa: {
        id: 'scopa', title: 'SWEEP', short: 'SWEEP',
        desc: 'Regole ufficiali a 11 punti: presa singola obbligatoria, Scopa, Carte, Denari, Settebello e Primiera!',
        iconClass: 'hub-icon-scopa',
        campaignLabel: 'Mini Storia • Settebello',
        campaignSub: '6 Missioni contro RE-DENARI',
        guardian: 'RE-DENARI',
        taunts: [
            'Il Settebello è già nel mio mirino!',
            'Non lasciare somme facili sul tavolo o sarà Scopa!',
            'La Primiera decide sempre le sfide equilibrate.'
        ],
        storyLevels: [
            { title: '1. Prima Smazzata', diff: 'easy', rules: {}, story: '«Sfida classica a 11 punti: conquista Carte, Denari, Settebello e Primiera!»', winQuote: '«Tavolo ripulito alla grande!»', loseQuote: '«RE-DENARI ha raggiunto prima gli 11 punti.»' },
            { title: '2. Scopa Lampo', diff: 'easy', rules: { blitz: true }, story: '«Blitz 18s a giocata: calcola le somme al volo!»', winQuote: '«Calcolo mentale fulmineo!»', loseQuote: '«Troppo lento sulle combinazioni.»' },
            { title: '3. Caccia al 7♦', diff: 'medium', rules: {}, story: '«RE-DENARI difende i 7 e i Denari per dominare la Primiera.»', winQuote: '«Settebello e Primiera sono tuoi!»', loseQuote: '«RE-DENARI ha monopolizzato i Denari.»' },
            { title: '4. Tavolo Inverso', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi resta SOTTO quando uno raggiunge 11 pt!»', winQuote: '«Hai ribaltato tutte le regole del tavolo!»', loseQuote: '«Hai fatto troppe prese stavolta!»' },
            { title: '5. Maestro di Primiera', diff: 'hard', rules: {}, story: '«IA Difficile: zero sconti sulle calate e attenzione massima alle Scope.»', winQuote: '«Hai domato il tavolo da vero maestro!»', loseQuote: '«RE-DENARI non lascia mai Scopa.»' },
            { title: '6. Corona RE-DENARI', diff: 'hard', isBoss: true, rules: { blitz: true }, story: '«BOSS FINALE: IA al massimo + Blitz 18s!»', winQuote: '«SCOPA SUPREMA! Hai battuto RE-DENARI!»', loseQuote: '«RE-DENARI resta padrone del tavolo.»' }
        ]
    },
    uno: {
        id: 'uno', title: 'UNO-X', short: 'UNO-X',
        desc: 'Mazzo ufficiale 108 carte con +2, Salta, Inverti (turno extra 1v1), +4 e pulsante UNO!',
        iconClass: 'hub-icon-uno',
        campaignLabel: 'Mini Storia • Prisma 108',
        campaignSub: '6 Missioni contro JOLLY-X4',
        guardian: 'JOLLY-X4',
        taunts: [
            'Spero tu abbia un +2 pronto in mano...',
            'Non dimenticare di gridare UNO!',
            'Cambio colore e ti blocco il turno!'
        ],
        storyLevels: [
            { title: '1. Sette Carte', diff: 'easy', rules: {}, story: '«Svuota per primo le tue 7 carte rispettando colore o numero!»', winQuote: '«Chiusura perfetta!»', loseQuote: '«JOLLY-X4 ha chiuso prima.»' },
            { title: '2. Ritmo UNO', diff: 'easy', rules: { blitz: true }, story: '«Blitz 15s: scegli colore e carta senza esitare!»', winQuote: '«Velocità esplosiva!»', loseQuote: '«Il timer ti ha fatto pescare.»' },
            { title: '3. Catena di Azioni', diff: 'medium', rules: {}, story: '«In 1v1 Inverti e Salta danno turno extra: sfruttali in combo!»', winQuote: '«Combo devastante di carte azione!»', loseQuote: '«JOLLY-X4 ha incatenato troppi turni.»' },
            { title: '4. Paradosso UNO', diff: 'medium', rules: { inversa: true }, story: '«Regola Inversa: chi svuota la mano per primo PERDE!»', winQuote: '«Hai costretto JOLLY-X4 a chiudere!»', loseQuote: '«Hai finito le carte troppo presto!»' },
            { title: '5. Tempesta +4', diff: 'hard', rules: {}, story: '«IA Difficile: JOLLY-X4 gestisce i Jolly con tempismo chirurgico.»', winQuote: '«Hai superato la tempesta di colori!»', loseQuote: '«Quel +4 finale è stato fatale.»' },
            { title: '6. Nucleo JOLLY-X4', diff: 'hard', isBoss: true, rules: { blitz: true }, story: '«BOSS FINALE: IA al massimo + Blitz 15s!»', winQuote: '«UNO!! Hai sconfitto JOLLY-X4!»', loseQuote: '«JOLLY-X4 regna ancora sul mazzo 108.»' }
        ]
    },
    blackjack: {
        id: 'blackjack', title: '21X', short: '21X',
        desc: '6 mazzi ufficiali: Carta, Stai, Raddoppia, Dividi, Assicurazione 2:1 e Blackjack Naturale 3:2!',
        iconClass: 'hub-icon-bj',
        campaignLabel: 'Mini Storia • Casinò Neon',
        campaignSub: '6 Missioni contro CROUPIER-21',
        guardian: 'CROUPIER-21',
        taunts: [
            'Il Banco sta su tutti i 17. Rischierai?',
            'Un 21 naturale paga 3 a 2!',
            'Gestisci bene le tue fiches su tutte e 5 le mani.'
        ],
        storyLevels: [
            { title: '1. Tavolo Verde', diff: 'easy', rules: {}, story: '«Parti con 1.000 fiches: chiudi le 5 mani in profitto contro il Banco!»', winQuote: '«Banco battuto! Ottimo profitto!»', loseQuote: '«Il Banco ha incassato le tue fiches.»' },
            { title: '2. Puntata Alta', diff: 'easy', rules: {}, story: '«Sfrutta Raddoppia su 10 e 11 per massimizzare le vincite!»', winQuote: '«Raddoppio da manuale!»', loseQuote: '«Troppo prudente o troppo audace.»' },
            { title: '3. Strategia Base', diff: 'medium', rules: {}, story: '«Quando il Banco mostra 2–6, lascialo sballare!»', winQuote: '«Disciplina perfetta al tavolo!»', loseQuote: '«Un 22 di troppo ti è costato caro.»' },
            { title: '4. Split & Assicura', diff: 'medium', rules: {}, story: '«Dividi le coppie forti e valuta l\'Assicurazione sull\'Asso del Banco!»', winQuote: '«Gestione impeccabile delle mani!»', loseQuote: '«Il Banco ha centrato il 21.»' },
            { title: '5. Sala VIP', diff: 'hard', rules: {}, story: '«5 mani ad alta tensione nella Sala VIP Neon!»', winQuote: '«Hai sbancato la Sala VIP!»', loseQuote: '«CROUPIER-21 ha difeso la cassa.»' },
            { title: '6. Banco CROUPIER-21', diff: 'hard', isBoss: true, rules: {}, story: '«BOSS FINALE: batti CROUPIER-21 sulle 5 mani ufficiali!»', winQuote: '«BLACKJACK 21!! Hai sbancato il Casinò Neon!»', loseQuote: '«Il Banco vince sempre... riprova!»' }
        ]
    },
    quarto: {
        id: 'quarto',
        title: 'PRISM',
        short: 'PRISM',
        iconClass: 'hub-icon-quarto',
        accent: '#38bdf8',
        desc: 'Allinea 4 pezzi con almeno 1 attributo comune... ma il pezzo da piazzare lo sceglie l\'avversario!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Paradosso Binario',
        storySubtitle: 'I 16 Monoliti',
        guardian: 'TETRA-16',
        lore: 'TETRA-16 domina la matrice dei 16 monoliti a 4 attributi. Ogni pezzo che consegni può diventare la tua vittoria o la tua rovina.',
        taunts: [
            'Ho scelto questo pezzo apposta per intrappolarti.',
            'Controlla bene: colore, forma, taglia e foro!',
            'Non restano più pezzi sicuri nella riserva...',
            'Ogni tua consegna prepara il mio Quarto!'
        ],
        storyLevels: [
            { title: '1. Primo Attributo', diff: 'easy', rules: {}, story: '«Benvenuto nella matrice a 4 attributi. Allinea 4 pezzi con almeno una caratteristica in comune!»', winQuote: '«Occhio acuto! Hai colto il legame nascosto.»', loseQuote: '«Hai consegnato il pezzo sbagliato a TETRA-16.»' },
            { title: '2. Quadrati Avanzati', diff: 'easy', rules: { quad2x2: true }, story: '«Regola Avanzata Ufficiale attiva: anche i quadrati 2×2 con un attributo comune valgono Quarto!»', winQuote: '«Visione perimetrale eccellente!»', loseQuote: '«Un blocco 2×2 ti è sfuggito di vista.»' },
            { title: '3. Scelta Lampo', diff: 'medium', rules: { blitz: true }, story: '«Quindici secondi per piazzare e scegliere il prossimo pezzo senza commettere sviste!»', winQuote: '«Sangue freddo esemplare!»', loseQuote: '«La fretta ti ha fatto regalare il Quarto.»' },
            { title: '4. Dono Avvelenato', diff: 'medium', rules: { inversa: true }, story: '«Protocollo Inverso: chi completa una linea con attributo comune perde all\'istante!»', winQuote: '«Hai forzato TETRA-16 a completare la linea!»', loseQuote: '«Non avevi più caselle neutre dove piazzare.»' },
            { title: '5. Zugzwang Puro', diff: 'hard', rules: { quad2x2: true }, story: '«IA Difficile + Quadrati 2×2: calcola i pezzi rimasti per lasciare il rivale senza mosse sicure!»', winQuote: '«Trappola logica magistrale!»', loseQuote: '«TETRA-16 ha esaurito tutti i tuoi pezzi sicuri.»' },
            { title: '6. Nucleo TETRA-16', diff: 'hard', isBoss: true, rules: { blitz: true, quad2x2: true }, story: '«BOSS FINALE: Blitz + Quadrati 2×2 contro TETRA-16 alla massima potenza!»', winQuote: '«QUARTO SUPREMO! TETRA-16 è stato decodificato!»', loseQuote: '«I 16 monoliti restano sotto il controllo di TETRA-16.»' }
        ]
    },
    dots: {
        id: 'dots',
        title: 'LINK',
        short: 'LINK',
        iconClass: 'hub-icon-dots',
        accent: '#a78bfa',
        desc: 'Collega i puntini della matrice 6×6, chiudi i quadrati per fare punto e concatena turni extra!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Rete Quantica',
        storySubtitle: 'Catene & Sacrifici',
        guardian: 'NEXUS-BOX',
        lore: 'NEXUS-BOX tesse circuiti chiusi tra 36 nodi energetici. Impara l\'arte del sacrificio e del Double-Cross per rubargli le catene più lunghe!',
        taunts: [
            'Apri pure il terzo lato... la catena sarà mia!',
            'Due quadrati sacrificati per prenderne dieci.',
            'Non hai più segmenti sicuri da tracciare!',
            'Ogni linea chiude il cerchio intorno a te.'
        ],
        storyLevels: [
            { title: '1. Primi Circuiti', diff: 'easy', rules: {}, story: '«Chiudi più quadrati su 25 collegando i nodi adiacenti. Ogni chiusura ti regala un turno extra!»', winQuote: '«Ottimo controllo dei quadranti!»', loseQuote: '«NEXUS-BOX ha chiuso più settori.»' },
            { title: '2. Mine Energetiche', diff: 'easy', rules: { bh: true }, story: '«Attenzione ai 2 Buchi Neri: chiudere una cella col Buco Nero sottrae 1 punto invece di aggiungerlo!»', winQuote: '«Hai schivato le anomalie con astuzia!»', loseQuote: '«I Buchi Neri hanno eroso il tuo vantaggio.»' },
            { title: '3. Impulso Rapido', diff: 'medium', rules: { blitz: true }, story: '«Blitz 12s: individua i terzi lati e chiudi le catene senza perdere il ritmo!»', winQuote: '«Riflessi fulminei sulla griglia!»', loseQuote: '«Il cronometro ha spezzato la tua catena.»' },
            { title: '4. Nimstring Inverso', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi conquista MENO quadrati! Costringi l\'IA a incassare le catene!»', winQuote: '«Sacrificio inverso eseguito alla perfezione!»', loseQuote: '«Sei stato costretto ad assorbire troppi box.»' },
            { title: '5. Double-Cross', diff: 'hard', rules: {}, story: '«IA Difficile: NEXUS-BOX padroneggia il controllo delle catene finali. Conta i tempi!»', winQuote: '«Hai battuto NEXUS-BOX sul suo stesso terreno!»', loseQuote: '«Il Double-Cross di NEXUS-BOX ha ribaltato il finale.»' },
            { title: '6. Nucleo NEXUS-BOX', diff: 'hard', isBoss: true, rules: { blitz: true, bh: true }, story: '«BOSS FINALE: IA Difficile + Blitz + Buchi Neri nella rete finale!»', winQuote: '«RETE CONQUISTATA! Sei il maestro delle catene!»', loseQuote: '«NEXUS-BOX controlla ancora la matrice.»' }
        ]
    },
    mastermind: {
        id: 'mastermind',
        title: 'CIPHER',
        short: 'CIPHER',
        iconClass: 'hub-icon-mastermind',
        accent: '#fbbf24',
        desc: 'Decifra la combinazione segreta di 4 gemme neon prima del rivale sfruttando i pioli d\'oro e bianchi!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Codice Enigma',
        storySubtitle: 'Duello Crittografico',
        guardian: 'CIPHER-04',
        lore: 'L\'unità crittografica CIPHER-04 protegge i caveau neurali con chiavi a 4 gemme. Usa la deduzione pura per violare il codice in meno tentativi di lei!',
        taunts: [
            'L\'algoritmo di Knuth mi porta già vicino alla soluzione.',
            'Piolo bianco: colore giusto, posto sbagliato!',
            'Restano pochissime combinazioni compatibili...',
            'La tua chiave cederà al prossimo tentativo.'
        ],
        storyLevels: [
            { title: '1. Caveau Base', diff: 'easy', rules: { nodup: true }, story: '«4 gemme tutte diverse su 6 colori: decifra il codice prima di CIPHER-04!»', winQuote: '«Prima cassaforte aperta!»', loseQuote: '«CIPHER-04 ha violato il tuo codice prima di te.»' },
            { title: '2. Doppie Gemme', diff: 'easy', rules: {}, story: '«Regola classica Invicta: lo stesso colore può comparire più volte nel codice segreto!»', winQuote: '«Non ti sei fatto ingannare dalle ripetizioni!»', loseQuote: '«Un colore ripetuto ti ha tratto in inganno.»' },
            { title: '3. Decodifica Blitz', diff: 'medium', rules: { blitz: true }, story: '«Ventisei sinapsi al secondo: hai 20 secondi per analizzare gli indizi e inviare il tentativo!»', winQuote: '«Deduzione lampo impeccabile!»', loseQuote: '«Il tempo di decodifica è scaduto.»' },
            { title: '4. Otto Frequenze', diff: 'medium', rules: { super8: true, nodup: true }, story: '«Super Mastermind a 8 colori senza ripetizioni: lo spazio di ricerca si espande!»', winQuote: '«Ottima scrematura delle 8 frequenze!»', loseQuote: '«Troppi colori rimasti in sospeso.»' },
            { title: '5. Sfida a Knuth', diff: 'hard', rules: {}, story: '«CIPHER-04 attiva il motore Minimax completo. Ogni tentativo deve darti la massima informazione!»', winQuote: '«Deduzione degna di un maestro crittografo!»', loseQuote: '«CIPHER-04 ha chiuso in 4 mosse.»' },
            { title: '6. Nucleo CIPHER-04', diff: 'hard', isBoss: true, rules: { super8: true, blitz: true }, story: '«BOSS FINALE: 8 Colori con ripetizioni + Blitz contro CIPHER-04!»', winQuote: '«ACCESSO ROOT OTTENUTO! CIPHER-04 è stato violato!»', loseQuote: '«Il caveau principale resta sigillato. Riprova!»' }
        ]
    },
    quoridor: {
        id: 'quoridor',
        title: 'GRID',
        short: 'GRID',
        iconClass: 'hub-icon-quoridor',
        accent: '#f59e0b',
        desc: 'Raggiungi il lato opposto del labirinto 9×9 o piazza fino a 10 muri neon per deviare il rivale!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Labirinto Mobile',
        storySubtitle: 'I 10 Muri di Luce',
        guardian: 'DEDALO-9',
        lore: 'L\'architetto sintetico DEDALO-9 ridisegna i corridoi della griglia 9×9 a ogni turno. Bilancia corsa e barriere per toccare la sponda opposta prima di lui!',
        taunts: [
            'Una sola barriera al posto giusto vale cinque passi.',
            'Non puoi chiudermi del tutto, ma posso farti fare il giro lungo!',
            'Ho ancora muri in riserva per il finale...',
            'Il mio percorso minimo è già più corto del tuo!'
        ],
        storyLevels: [
            { title: '1. Corridoio Aperto', diff: 'easy', rules: {}, story: '«Porta la tua pedina X fino alla riga superiore prima che DEDALO-9 tocchi il fondo!»', winQuote: '«Attraversata pulita e veloce!»', loseQuote: '«DEDALO-9 ha tagliato il traguardo prima di te.»' },
            { title: '2. Pilastri Oscuri', diff: 'easy', rules: { bh: true }, story: '«Due Buchi Neri al centro creano strettoie naturali. Sfruttali per risparmiare muri!»', winQuote: '«Hai usato il terreno a tuo vantaggio!»', loseQuote: '«Ti sei fatto imbottigliare tra i pilastri.»' },
            { title: '3. Labirinto Blitz', diff: 'medium', rules: { blitz: true }, story: '«Quindici secondi per decidere se correre o murare!»', winQuote: '«Istinto d\'orientamento perfetto!»', loseQuote: '«Esitazione fatale nel labirinto.»' },
            { title: '4. Carica Sfonda-Muro', diff: 'medium', rules: { powerups: true }, story: '«Entrambi disponete di 1 carica Sfonda-Muro per polverizzare la barriera più fastidiosa!»', winQuote: '«Varco aperto al momento decisivo!»', loseQuote: '«DEDALO-9 ha demolito la tua difesa chiave.»' },
            { title: '5. Guerra di Trincea', diff: 'hard', rules: { bh: true }, story: '«DEDALO-9 calcola i percorsi minimi a due mosse di profondità. Non sprecare muri presto!»', winQuote: '«Gestione magistrale delle 10 barriere!»', loseQuote: '«Sei rimasto senza muri nel momento cruciale.»' },
            { title: '6. Nucleo DEDALO-9', diff: 'hard', isBoss: true, rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS FINALE: Blitz + Buchi Neri + Sfonda-Muro contro l\'architetto DEDALO-9!»', winQuote: '«LABIRINTO SPEZZATO! Hai superato DEDALO-9!»', loseQuote: '«Il labirinto di DEDALO-9 ti ha respinto.»' }
        ]
    },
    chess: {
        id: 'chess',
        title: 'CHECK 64',
        short: 'CHECK 64',
        iconClass: 'hub-icon-chess',
        accent: '#38bdf8',
        desc: 'Regole FIDE ufficiali: Arrocco, En Passant, Promozione, Scacchi 960 e IA Alpha-Beta!',
        campaignLabel: 'Mini Storia IA (6 Lv)',
        storyTitle: 'Scacchiera Imperiale',
        storySubtitle: 'Il Trono delle 64 Case',
        guardian: 'KASPAR-X',
        lore: 'Il Gran Maestro sintetico KASPAR-X custodisce le 64 case della Cittadella. Domina aperture, tattiche e finali per strappargli la corona!',
        taunts: [
            'Il tuo Re sembra esposto sulla colonna aperta...',
            'Calcolo 3 semimosse avanti: ogni cambio mi avvicina al finale.',
            'Controlla il centro, altrimenti la tua posizione crollerà.',
            'Una sola imprecisione tattica e sarà Scacco Matto!'
        ],
        storyLevels: [
            { title: '1. Apertura Classica', diff: 'easy', rules: {}, story: '«Affronta KASPAR-X in modalità amichevole. Sviluppa i pezzi e arrocca presto!»', winQuote: '«Ottima apertura e finale pulito!»', loseQuote: '«KASPAR-X ha punito un\'imprecisione.»' },
            { title: '2. Sfida Senza Regine', diff: 'easy', rules: { noqueen: true }, story: '«Niente Regine sulla scacchiera: pura tattica di Torri, Alfieri e Cavalli!»', winQuote: '«Coordinazione dei pezzi leggeri impeccabile!»', loseQuote: '«Le Torri nemiche hanno invaso la settima traversa.»' },
            { title: '3. Blitz 20 Secondi', diff: 'medium', rules: { blitz: true }, story: '«20 secondi a mossa contro l\'orologio! Non farti bloccare in tempo!»', winQuote: '«Riflessi da vero Maestro Blitz!»', loseQuote: '«Il tempo è scaduto sotto pressione.»' },
            { title: '4. Caos Fischer 960', diff: 'medium', rules: { chess960: true }, story: '«Scacchi 960: i pezzi sulla prima traversa partono in ordine casuale!»', winQuote: '«Adattamento tattico perfetto fin dalla prima mossa!»', loseQuote: '«L\'apertura 960 ti ha colto impreparato.»' },
            { title: '5. Gran Maestro Alpha', diff: 'hard', rules: {}, story: '«KASPAR-X gioca alla massima profondità di calcolo. Nessuna pietà sugli errori!»', winQuote: '«Hai battuto il motore tattico di KASPAR-X!»', loseQuote: '«KASPAR-X ha trovato una combinazione vincente.»' },
            { title: '6. Trono di KASPAR-X', diff: 'hard', isBoss: true, rules: { blitz: true, chess960: true }, story: '«BOSS FINALE: Scacchi 960 + Blitz 20s contro la piena potenza di KASPAR-X!»', winQuote: '«SCACCO MATTO AL RE SINTETICO! Sei il nuovo Gran Maestro!»', loseQuote: '«Il Trono delle 64 Case resta a KASPAR-X.»' }
        ]
    },
    sudoku: {
        id: 'sudoku',
        title: 'MATRIX',
        short: 'MATRIX',
        iconClass: 'hub-icon-sudoku',
        accent: '#22d3ee',
        isPureSolo: true,
        desc: 'Griglia 9×9 a soluzione unica con Note Matita 3×3, Auto-Note e 4 livelli fino a Estrema!'
    },
    matrixkiller: {
        id: 'matrixkiller',
        title: 'MATRIX KILLER',
        short: 'KILLER',
        iconClass: 'hub-icon-matrixkiller',
        accent: '#f43f5e',
        isPureSolo: true,
        desc: 'Sudoku Killer 9×9 con gabbie tratteggiate a somma fissa, Note Matita, Auto-Note e 4 difficoltà!'
    },
    crown: {
        id: 'crown',
        title: 'CROWN',
        short: 'CROWN',
        iconClass: 'hub-icon-crown',
        accent: '#fbbf24',
        isPureSolo: true,
        desc: 'Piazza 1 Corona per riga, colonna e regione colorata senza che si tocchino, nemmeno in diagonale!'
    },
    lexis: {
        id: 'lexis',
        title: 'LEXIS',
        short: 'LEXIS',
        iconClass: 'hub-icon-lexis',
        accent: '#10b981',
        isPureSolo: true,
        desc: 'Indovina la parola segreta di 5 lettere con indizi cromatici!'
    },
    viper: {
        id: 'viper',
        title: 'VIPER',
        short: 'VIPER',
        iconClass: 'hub-icon-viper',
        accent: '#34d399',
        isPureSolo: true,
        hideSoloDiff: true,
        desc: 'Snake neon infinito a bordi aperti: velocità e ostacoli crescono col passare del tempo!'
    },
    spark: {
        id: 'spark',
        title: 'SPARK',
        short: 'SPARK',
        iconClass: 'hub-icon-spark',
        accent: '#e879f9',
        isPureSolo: true,
        hideSoloDiff: true,
        hasLevels: true,
        desc: 'Match-3 a livelli progressivi 8×8 con gemme Laser, Bombe 3×3 e Prisma Arcobaleno!'
    },
    breaker: {
        id: 'breaker',
        title: 'BREAKER',
        short: 'BREAKER',
        iconClass: 'hub-icon-breaker',
        accent: '#f43f5e',
        isPureSolo: true,
        hideSoloDiff: true,
        hasLevels: true,
        desc: 'Distruggi i mattoni neon a livelli progressivi con barra, multi-palla, vite bonus e mattoni corazzati!'
    },
    hexon: {
        id: 'hexon',
        title: 'HEXON',
        short: 'HEXON',
        iconClass: 'hub-icon-hexon',
        accent: '#22d3ee',
        desc: 'Griglia esagonale 9×9: collega i due lati ciano prima che l\'avversario chiuda il suo ponte fuchsia!'
    },
    tetrix: {
        id: 'tetrix',
        title: 'TETRIX',
        short: 'TETRIX',
        iconClass: 'hub-icon-tetrix',
        accent: '#a855f7',
        isPureSolo: true,
        hideSoloDiff: true,
        desc: 'Incastra i tetramini neon su griglia 10×20 con Ghost Piece, 7-Bag, Hard Drop e livelli di velocità!'
    },
    trio: {
        id: 'trio',
        title: 'TRIO',
        short: 'TRIO',
        iconClass: 'hub-icon-trio',
        accent: '#10b981',
        desc: 'Tressette italiano 40 carte: obbligo di seme, 3 > 2 > A, vince chi arriva prima a 11 punti!'
    },
    clon: {
        id: 'clon',
        title: 'CLON',
        short: 'CLON',
        iconClass: 'hub-icon-clon',
        accent: '#38bdf8',
        isPureSolo: true,
        desc: 'Solitario Klondike classico 52 carte: pesca 1 o 3 carte, Undo illimitato e Auto-Completa!'
    },
    mill: {
        id: 'mill',
        title: 'MILL',
        short: 'MILL',
        iconClass: 'hub-icon-mill',
        accent: '#e879f9',
        desc: 'Mulino / Filetto classico su 24 nodi: piazza 9 pedine, forma tris per catturare e vola con 3!'
    },
    mines: {
        id: 'mines',
        title: 'MINES',
        short: 'MINES',
        iconClass: 'hub-icon-mines',
        accent: '#f43f5e',
        isPureSolo: true,
        desc: 'Campo Minato neon: prima mossa sempre sicura, chording, bandiere rapide e 4 taglie!'
    }
};

export const ARCADE_META = {
    connect4: {
        title: 'DROP 4 (Forza 4)',
        variants: [
            { key: 'bh', label: 'Buchi Neri (3)', icon: 'circle-dashed', color: 'text-fuchsia-400' },
            { key: 'inversa', label: 'Inversa (4 Perde)', icon: 'refresh-cw', color: 'text-cyan-400' },
            { key: 'powerups', label: 'Bomba Colonna', icon: 'zap', color: 'text-red-400' }
        ],
        rules: [
            'Tocca una colonna per far cadere il tuo disco verso il basso per gravità.',
            'Allinea <strong>4 dischi</strong> in orizzontale, verticale o diagonale per vincere!',
            '<strong>Buchi Neri:</strong> 3 celle bloccate nella plancia; i dischi le attraversano cadendo sotto.',
            '<strong>Inversa:</strong> Chi completa 4 in fila perde e regala la vittoria all\'avversario!',
            '<strong>Bomba Colonna:</strong> 1 carica per giocatore per distruggere il disco più alto di qualsiasi colonna!'
        ]
    },
    gomoku: {
        title: 'Gomoku (5 in Fila)',
        variants: [
            { key: 'bh', label: 'Buchi Neri (6)', icon: 'circle-dashed', color: 'text-fuchsia-400' },
            { key: 'decay', label: 'Decadimento (8)', icon: 'hourglass', color: 'text-amber-500' },
            { key: 'inversa', label: 'Inversa (5 Perde)', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Gioca su una griglia tattica 10×10 piazzando simboli <strong>X</strong> e <strong>O</strong>.',
            'Regola Ufficiale: vince chi allinea <strong>ESATTAMENTE 5 simboli consecutivi</strong> (6 o più = Overline, non vale!).',
            '<strong>Decadimento (Max 8):</strong> Puoi tenere al massimo 8 simboli attivi sulla plancia; al 9°, il più vecchio svanisce!',
            '<strong>Buchi Neri:</strong> 6 celle inaccessibili che spezzano le linee di attacco.'
        ]
    },
    checkers: {
        title: 'PULSE (Dama)',
        variants: [
            { key: 'bh', label: 'Buchi Neri (2)', icon: 'circle-dashed', color: 'text-fuchsia-400' }
        ],
        rules: [
            'Regole Ufficiali FID: le pedine avanzano in diagonale e <strong>NON possono catturare una Dama (♛)</strong>.',
            '<strong>Presa Obbligatoria Maggioritaria &amp; Qualitativa:</strong> devi sempre scegliere la cattura che prende più pezzi (a parità, vince la Dama e chi cattura più Dame).',
            'Raggiungere l\'ultima riga promuove a <strong>Dama (♛)</strong> e termina immediatamente il turno.',
            '<strong>Patta 40 mosse:</strong> 40 mosse consecutive senza catture né promozioni dichiarano Patta.'
        ]
    },
    othello: {
        title: 'Othello Neon',
        variants: [
            { key: 'bh', label: 'Buchi Neri (4)', icon: 'circle-dashed', color: 'text-fuchsia-400' },
            { key: 'inversa', label: 'Inversa (Meno Vince)', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Piazza un disco in una casella evidenziata in verde per intrappolare una o più pedine nemiche tra due tue pedine.',
            'Tutte le pedine nemiche intrappolate si ribaltano in 3D diventando del tuo colore!',
            'Se non hai mosse legali il turno passa automaticamente all\'avversario.',
            '<strong>Regola Ufficiale WOF:</strong> a fine partita le eventuali caselle rimaste vuote si sommano al punteggio del vincitore!'
        ]
    },
    battleship: {
        title: 'SONAR (Battaglia Navale)',
        variants: [
            { key: 'bh', label: 'Vortici (4)', icon: 'circle-dashed', color: 'text-fuchsia-400' },
            { key: 'powerups', label: 'Radar & Doppio Siluro', icon: 'zap', color: 'text-emerald-400' }
        ],
        rules: [
            'Flotta Ufficiale Hasbro (<strong>5 navi</strong>): Portaerei (5), Corazzata (4), Incrociatore (3), Sottomarino (3) e Cacciatorpediniere (2).',
            'Prima del primo tiro puoi cliccare <strong>Ridisponi Flotta</strong> per cambiare formazione.',
            '<strong>Colpito = Tiro Extra!</strong> Se colpisci una nave nemica continui a sparare finché non manchi.',
            '<strong>Scan Radar 2×2 &amp; Doppio Siluro:</strong> abilità opzionali per scansionare 2×2 o colpire 2 celle insieme.'
        ]
    },
    game2048: {
        title: 'CORE (2048)',
        variants: [
            { key: 'bh', label: 'Buco Nero Mobile', icon: 'circle-dashed', color: 'text-fuchsia-400' },
            { key: 'powerups', label: 'Impulso EMP (1)', icon: 'zap', color: 'text-cyan-400' }
        ],
        rules: [
            'Usa i tasti freccia, WASD, lo swipe sul touch screen o i pulsanti direzionali per far scorrere tutte le celle.',
            'Due celle con lo stesso numero si fondono sommandosi (2→4→8→...→2048!).',
            'In <strong>Locale</strong> sfidi un amico in un Duello a 20 mosse; in <strong>Online</strong> gara live da 90 secondi!',
            '<strong>Buco Nero Mobile:</strong> Un ostacolo quantico blocca una cella e si teletrasporta ogni 15 mosse!',
            '<strong>Impulso EMP:</strong> 1 carica per vaporizzare tutte le celle 2 e 4!'
        ]
    },
    memory: {
        title: 'Memory Neon',
        variants: [
            { key: 'shuffle', label: 'Scambio Quantico', icon: 'shuffle', color: 'text-fuchsia-400' }
        ],
        rules: [
            'Gira 2 carte per turno con flip 3D per trovare coppie identiche.',
            'Trovare una coppia assegna +1 punto e concede un <strong>turno extra</strong>!',
            '<strong>Scambio Quantico:</strong> Ogni coppia trovata scambia di posto 2 carte ancora coperte!'
        ]
    },
    backgammon: {
        title: 'STRIDE (Backgammon)',
        variants: [
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Lancia 2 dadi per turno (i doppi valgono 4 mosse!) e sposta le tue 15 pedine verso casa.',
            'Colpire una singola pedina avversaria la spedisce sulla <strong>Barra</strong>.',
            'Porta tutte le pedine in casa, poi premi <strong>Porta Fuori</strong> per vincere!'
        ]
    },
    domino: {
        title: 'CHAIN (Domino)',
        variants: [
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Ogni giocatore parte con 7 tessere; collega numeri uguali alle due estremità della catena.',
            'Se non puoi giocare, pesca dal <strong>Pozzo</strong> finché trovi una tessera valida.',
            'Vince chi svuota per primo la mano (o chi ha meno punti se il gioco si blocca)!'
        ]
    },
    mancala: {
        title: 'ORBIT (Mancala)',
        variants: [
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Tocca una tua buca per seminare i semi in senso antiorario, saltando il Mancala avversario.',
            'Se l\'ultimo seme cade nel tuo Mancala guadagni subito un <strong>Turno Extra</strong>!',
            'Se l\'ultimo seme cade in una tua buca vuota, catturi anche i semi nella buca opposta!'
        ]
    },
    yahtzee: {
        title: 'DICE (Yahtzee)',
        variants: [
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Hai fino a 3 lanci per turno con 5 dadi: tocca i dadi che vuoi bloccare tra un lancio e l\'altro.',
            'Scegli una delle 13 categorie nella scheda per fissare il punteggio del turno.',
            'Raggiungi almeno 63 punti nella parte superiore per ottenere <strong>+35 Bonus</strong>!'
        ]
    },
    briscola: {
        title: 'Briscola Neon',
        variants: [
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Mazzo 40 carte italiane: <strong>Asso 11 pt, Tre 10 pt, Re 4, Cavallo 3, Fante 2</strong> (totale 120 pt).',
            'Nessun obbligo di rispondere al seme: la <strong>Briscola</strong> taglia qualsiasi altro seme!',
            'Chi vince la mano pesca per primo e gioca per primo; vince chi raggiunge <strong>≥ 61 punti</strong>.'
        ]
    },
    scopa: {
        title: 'Scopa Neon',
        variants: [
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            '<strong>Presa singola obbligatoria</strong> se esiste sul tavolo una carta dello stesso valore, altrimenti somma di più carte.',
            'Svuotare il tavolo vale <strong>Scopa (+1 pt)</strong> (non valida sull\'ultima carta della smazzata).',
            'A fine smazzata si assegnano 4 punti: <strong>Carte (&gt;20), Denari (&gt;5), Settebello (7♦) e Primiera</strong>. Vince chi arriva a <strong>11 pt</strong>!'
        ]
    },
    uno: {
        title: 'UNO-X (UNO)',
        variants: [
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Mazzo ufficiale 108 carte: abbina colore o simbolo, oppure gioca <strong>Cambio Colore / +4</strong>.',
            'In 1v1 <strong>Inverti (⇄)</strong> vale come <strong>Salta (⊘)</strong> e assegna un turno extra immediato!',
            'Quando stai per restare con 1 carta premi <strong>GRIDA UNO!</strong> o subirai +2 carte di penalità!'
        ]
    },
    blackjack: {
        title: 'Blackjack 21',
        variants: [
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Scarpa casinò 6 mazzi: avvicinati a <strong>21</strong> senza sballare! <strong>Blackjack Naturale paga 3:2</strong>.',
            'Usa <strong>Carta, Stai, Raddoppia (×2), Dividi (Split)</strong> e <strong>Assicurazione (2:1)</strong> sull\'Asso del Banco.',
            'Il Banco sta su tutti i 17 (S17). Sfida su <strong>5 mani</strong> da 1.000 fiches iniziali!'
        ]
    },
    quarto: {
        title: 'PRISM (Quarto!)',
        variants: [
            { key: 'quad2x2', label: 'Quadrati 2×2', icon: 'grid', color: 'text-emerald-400' },
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Plancia 4×4 con <strong>16 pezzi unici</strong> dotati di 4 attributi binari: <strong>Colore, Forma, Altezza e Foro centrale</strong>.',
            '<strong>Regola Ufficiale Gigamic:</strong> non scegli mai il pezzo che piazzi — è l\'avversario a consegnartelo dalla riserva!',
            'Vince chi allinea 4 pezzi con <strong>almeno 1 caratteristica in comune</strong> (es. tutti forati, tutti grandi, tutti tondi o stesso colore).',
            '<strong>Quadrati 2×2 (Regola Avanzata):</strong> valgono Quarto anche i 9 blocchi quadrati 2×2 di caselle adiacenti!'
        ]
    },
    dots: {
        title: 'Punti e Linee',
        variants: [
            { key: 'bh', label: 'Buchi Neri (−1)', icon: 'circle-dashed', color: 'text-fuchsia-400' },
            { key: 'inversa', label: 'Inversa (Meno Box)', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Traccia a turno 1 segmento orizzontale o verticale tra due puntini adiacenti sulla griglia 6×6 (25 quadrati).',
            '<strong>Chiusura = Turno Extra Obbligatorio!</strong> Ogni volta che completi il 4° lato di uno o due quadrati fai punto e giochi subito di nuovo!',
            'Quando tutti i 25 quadrati sono chiusi, vince chi ha conquistato il punteggio maggiore.'
        ]
    },
    mastermind: {
        title: 'CIPHER (Mastermind)',
        variants: [
            { key: 'nodup', label: 'Senza Doppi', icon: 'check-circle', color: 'text-emerald-400' },
            { key: 'super8', label: 'Super 8 Colori', icon: 'sparkles', color: 'text-fuchsia-400' },
            { key: 'inversa', label: 'Inversa', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            'Regole Ufficiali Invicta: indovina la combinazione segreta di <strong>4 pioli</strong> entro 8 tentativi (di base i colori ripetuti sono ammessi!).',
            '<strong>Piolo Oro (●):</strong> colore giusto nella posizione esatta. <strong>Piolo Bianco (○):</strong> colore presente ma in posizione diversa.',
            '<strong>Turno di Pareggio Ufficiale:</strong> se chi inizia decifra il codice al tentativo N, il secondo giocatore ha diritto al suo tentativo N per pareggiare!'
        ]
    },
    quoridor: {
        title: 'GRID (Quoridor)',
        variants: [
            { key: 'bh', label: 'Buchi Neri (2)', icon: 'circle-dashed', color: 'text-fuchsia-400' },
            { key: 'powerups', label: 'Sfonda-Muro (1)', icon: 'zap', color: 'text-red-400' }
        ],
        rules: [
            'Regole Ufficiali Gigamic: al tuo turno scegli se <strong>muovere la pedina di 1 passo</strong> ortogonale oppure <strong>piazzare 1 muro lungo 2 caselle</strong> (10 muri a testa).',
            '<strong>Divieto di Chiusura Totale:</strong> è vietato piazzare un muro che chiuda completamente ogni percorso verso il lato opposto!',
            '<strong>Faccia a Faccia:</strong> se le due pedine sono adiacenti senza muro in mezzo puoi saltare oltre l\'avversario (o in diagonale se dietro di lui c\'è un muro o il bordo)!'
        ]
    },
    chess: {
        title: 'CHECK 64 (Scacchi)',
        variants: [
            { key: 'chess960', label: 'Scacchi 960', icon: 'shuffle', color: 'text-cyan-400' },
            { key: 'noqueen', label: 'Senza Regine', icon: 'shield-off', color: 'text-fuchsia-400' }
        ],
        rules: [
            'Regole Ufficiali FIDE: Bianco (<strong>X</strong>) muove per primo, con <strong>Arrocco</strong>, <strong>En Passant</strong> e <strong>Promozione</strong> completa (Regina, Torre, Alfiere o Cavallo).',
            '<strong>Patta automatica:</strong> Stallo, Materiale Insufficiente, Regola delle 50 Mosse e Triplice Ripetizione.',
            '<strong>Scacchi 960:</strong> la traversa iniziale viene sorteggiata casualmente secondo le regole ufficiali Fischer Random.'
        ]
    },
    sudoku: {
        title: 'MATRIX (Sudoku)',
        variants: [],
        rules: [
            'Riempi la griglia <strong>9×9</strong> con le cifre da <strong>1 a 9</strong> senza ripetizioni in nessuna riga, colonna o riquadro 3×3.',
            '<strong>Note Matita (✏️):</strong> attiva la modalità Note per segnare i candidati nelle caselle vuote; inserendo un numero confermato le note in conflitto si puliscono da sole!',
            '<strong>4 Difficoltà:</strong> scegli tra Facile, Media, Difficile ed <strong>Estrema</strong> (solo 22 indizi iniziali), con limite classico di 3 errori.'
        ]
    },
    matrixkiller: {
        title: 'MATRIX KILLER (Sudoku Killer)',
        variants: [],
        rules: [
            'Valgono tutte le regole del Sudoku <strong>9×9</strong> (cifre <strong>1–9</strong> uniche per riga, colonna e riquadro 3×3).',
            '<strong>Gabbie a Somma:</strong> le aree tratteggiate indicano la <strong>somma esatta</strong> dei numeri al loro interno. Nessuna cifra può ripetersi dentro la stessa gabbia!',
            '<strong>Strumenti:</strong> usa <strong>Note Matita (✏️)</strong>, <strong>Auto-Note (✨)</strong> e il contatore somma gabbia nella barra superiore.'
        ]
    },
    crown: {
        title: 'CROWN (Queens)',
        variants: [],
        rules: [
            'Posiziona esattamente <strong>1 Corona (♛)</strong> in ogni riga, in ogni colonna e in ogni regione colorata.',
            '<strong>Regola No-Touch:</strong> due corone <strong>non possono mai toccarsi</strong>, nemmeno in diagonale (8 caselle adiacenti).',
            '<strong>Tap rapido:</strong> tocca una casella per ciclare tra <strong>Vuoto → × (esclusa) → ♛ (Corona)</strong>. Con <strong>Auto-×</strong> attivo le caselle escluse vengono segnate in automatico!'
        ]
    },
    hexon: {
        title: 'HEXON (Hex 9×9)',
        variants: [],
        rules: [
            '<strong>Obiettivo:</strong> <strong>X (Ciano)</strong> deve formare una catena continua dall\'<strong>Alto al Basso</strong>; <strong>O (Fuchsia)</strong> da <strong>Sinistra a Destra</strong>.',
            '<strong>Zero Pareggi:</strong> in HEXON non esistono pareggi — vince chi completa per primo il collegamento tra i due lati del proprio colore.',
            '<strong>Ponti Virtuali:</strong> lasciare uno spazio diagonale tra due tue pedine vicine garantisce spesso una connessione impossibile da tagliare!'
        ]
    },
    tetrix: {
        title: 'TETRIX (Neon Block Puzzle)',
        variants: [],
        rules: [
            'Muovi e ruota i tetramini che cadono per completare <strong>righe orizzontali piene</strong> su griglia 10×20.',
            '<strong>Controlli:</strong> usa <strong>swipe</strong> / tap sulla griglia, i pulsanti arcade in basso oppure le frecce + <strong>Spazio</strong> (Hard Drop).',
            '<strong>Punteggio:</strong> completare <strong>4 righe insieme (TETRIX!)</strong> assegna 800 × Livello punti! Ogni 10 linee la velocità aumenta.'
        ]
    },
    trio: {
        title: 'TRIO (Tressette)',
        variants: [
            { key: 'inversa', label: 'Inversa (Meno Pt)', icon: 'refresh-cw', color: 'text-cyan-400' }
        ],
        rules: [
            '<strong>Obbligo di seme:</strong> se hai una carta del seme giocato per primo, devi rispondere con quel seme (nessuna briscola).',
            '<strong>Gerarchia forza:</strong> <strong>3 &gt; 2 &gt; A &gt; R &gt; C &gt; F &gt; 7 &gt; 6 &gt; 5 &gt; 4</strong>.',
            '<strong>Punti:</strong> Asso = 1, Tre/Due/Figure = 1/3, Ultima presa = +1. Vince chi arriva per primo a <strong>11 punti</strong>!'
        ]
    },
    clon: {
        title: 'CLON (Solitario Klondike)',
        variants: [],
        rules: [
            'Riempi le <strong>4 Fondazioni</strong> (♠ ♥ ♦ ♣) in ordine crescente dall\'<strong>Asso al Re</strong>.',
            'Sul <strong>Tableau</strong> impila in ordine decrescente alternando colore (rosso/nero). Solo un <strong>Re</strong> va in una colonna vuota.',
            '<strong>Difficoltà:</strong> Facile/Media = <strong>Pesca 1</strong> carta, Difficile/Estrema = <strong>Pesca 3</strong>. Quando tutte le carte sono scoperte premi <strong>Auto-Completa</strong>!'
        ]
    },
    mill: {
        title: 'MILL (Mulino / Filetto)',
        variants: [],
        rules: [
            '<strong>Fase 1 (Piazzamento):</strong> piazza alternando le tue 9 pedine sui 24 nodi.',
            '<strong>Fase 2 &amp; 3:</strong> scorri lungo le linee; quando resti con <strong>3 pedine</strong> puoi <strong>volare</strong> su qualsiasi nodo vuoto.',
            '<strong>Mulino:</strong> allineando 3 pedine rimuovi 1 pedina avversaria (quelle dentro un Mulino sono protette). Vince chi riduce l\'avversario a 2 pedine o lo blocca!'
        ]
    },
    mines: {
        title: 'MINES (Campo Minato)',
        variants: [],
        rules: [
            'Scopri tutte le caselle libere evitando le mine nascoste. Il <strong>primo tap è sempre sicuro</strong>!',
            'I numeri indicano quante mine toccano la casella (incluse diagonali). Usa <strong>Bandiera</strong> o la <strong>pressione lunga</strong> per segnarle.',
            '<strong>Chording:</strong> tocca un numero scoperto quando hai già messo tutte le sue bandiere per aprire subito le caselle vicine!'
        ]
    },
    lexis: {
        title: 'LEXIS (Parola Segreta)',
        variants: [],
        rules: [
            'Indovina la parola italiana segreta di <strong>5 lettere</strong> usando la tastiera su schermo o fisica.',
            '<strong>Verde:</strong> lettera giusta al posto giusto • <strong>Giallo:</strong> presente in un\'altra posizione • <strong>Grigio:</strong> assente.',
            '<strong>Difficoltà:</strong> da 7 tentativi con indizio (Facile) fino a 5 tentativi con vincoli e timer (Estrema).'
        ]
    },
    viper: {
        title: 'VIPER (Snake Arcade)',
        variants: [],
        rules: [
            'Guida Viper con <strong>swipe</strong> sul campo, D-pad o frecce per raccogliere le sfere ciano (+10 pt) e oro (+30 pt).',
            'In modalità <strong>Facile</strong> i bordi sono passanti; da Media in poi evitare muri, coda e ostacoli rossi!',
            'Raggiungi il punteggio obiettivo della difficoltà scelta per completare la sfida.'
        ]
    },
    spark: {
        title: 'SPARK (Match-3)',
        variants: [],
        rules: [
            'Scambia due gemme adiacenti (tap o swipe) per allinearne <strong>3 o più</strong> uguali.',
            '<strong>4 in fila</strong> = Gemma Laser (riga/colonna) • <strong>Incrocio L/T</strong> = Bomba 3×3 • <strong>5 in fila</strong> = Prisma.',
            'Raggiungi il punteggio target prima di esaurire le mosse disponibili!'
        ]
    },
    breaker: {
        title: 'BREAKER (Brick Breaker)',
        variants: [],
        rules: [
            'Trascina il dito sul campo per muovere la barra e tocca per lanciare la palla.',
            'Raccogli i power-up che cadono: <strong>W</strong> (Barra Larga), <strong>M</strong> (Multi-Palla) e <strong>+</strong> (+100 pt).',
            'Distruggi tutti i mattoni (quelli con bordo bianco richiedono 2 colpi) prima di finire le vite!'
        ]
    }
};

// =========================================================================
// TACTICAL PUZZLES FOR ALL 7 ARCADE GAMES
// =========================================================================
export const ARCADE_PUZZLES = {};

export const ArcadeSurvivalState = {};
export function getArcSurvival(g) {
    if (!ArcadeSurvivalState[g]) ArcadeSurvivalState[g] = { wave: 1, perks: [] };
    return ArcadeSurvivalState[g];
}

// Catalogo Potenziamenti Roguelike SPECIFICI per ciascun gioco!
export const ARCADE_PERKS_BY_GAME = {};

export const ARCADE_PERKS_CATALOG = [];

export function getPerksCatalogForGame(gameId) {
    return ARCADE_PERKS_BY_GAME[gameId] || ARCADE_PERKS_BY_GAME.connect4;
}

export function findPerkById(gameId, perkId) {
    const list = getPerksCatalogForGame(gameId);
    const hit = list.find(p => p.id === perkId);
    if (hit) return hit;
    for (const arr of Object.values(ARCADE_PERKS_BY_GAME)) {
        const any = arr.find(p => p.id === perkId);
        if (any) return any;
    }
    return null;
}

// =========================================================================
// RUNTIME GAME STATES
// =========================================================================
export const GameState = {
    board: [], mainBoard: [], currentPlayer: 'X', activeMainGrid: -1, lastMoveCell: null,
    isActive: false, mode: 'local', diff: 'easy', mySymbol: 'X', isThinking: false,
    history: [],
    ruleBlitz: false, blitzSeconds: 15,
    ruleChess: false, chessTime: { X: 75, O: 75 },
    ruleInversa: false,
    ruleDominio: false,
    ruleBh: false, numBh: 4,
    ruleDecay: false, moveQueues: [],
    ruleFog: false,
    ruleRotation: false, totalMoves: 0,
    ruleMystery: false, mysteryCells: {}, freeNextTurn: { X: false, O: false },
    rulePowerups: false, powerups: { X: { free: 1, bh: 1 }, O: { free: 1, bh: 1 } }, sabotageMode: false,
    roomCode: null, currentCampaignLevel: -1, selectedCampaignChapter: 0,
    currentPuzzleIdx: -1, isDailyPuzzle: false, puzzleMovesLeft: 0,
    gameEndedHandled: false,
    onlineRematchCount: 0,
    gameOverTimeout: null,
    heartbeatInterval: null,
    presenceCheckInterval: null
};

export const SurvivalState = { wave: 1, perks: [] };

const SURVIVAL_RUNS_KEY = 'ua_survival_runs_v1';
export function loadSurvivalRuns() {
    try {
        const raw = JSON.parse(localStorage.getItem(SURVIVAL_RUNS_KEY)) || {};
        if (raw.tris && typeof raw.tris === 'object') {
            SurvivalState.wave = Math.max(1, parseInt(raw.tris.wave, 10) || 1);
            SurvivalState.perks = Array.isArray(raw.tris.perks) ? raw.tris.perks.slice(0, 40) : [];
        }
        ALL_ARCADE_GAMES.forEach(g => {
            if (raw[g] && typeof raw[g] === 'object') {
                ArcadeSurvivalState[g] = {
                    wave: Math.max(1, parseInt(raw[g].wave, 10) || 1),
                    perks: Array.isArray(raw[g].perks) ? raw[g].perks.slice(0, 40) : []
                };
            }
        });
    } catch (e) {}
}
export function saveSurvivalRuns() {
    try {
        const out = {
            tris: { wave: SurvivalState.wave || 1, perks: SurvivalState.perks || [] }
        };
        ALL_ARCADE_GAMES.forEach(g => {
            const s = getArcSurvival(g);
            out[g] = { wave: s.wave || 1, perks: s.perks || [] };
        });
        localStorage.setItem(SURVIVAL_RUNS_KEY, JSON.stringify(out));
    } catch (e) {}
}
loadSurvivalRuns();

export const ArcadeState = {
    currentGame: null,
    mode: 'pc',       // 'local' | 'pc' | 'solo' | 'online' | 'spectator'
    subMode: 'normal', // 'normal' | 'campaign' | 'survival' | 'puzzle'
    diff: 'hard',
    mySymbol: 'X',
    variants: {},
    memSize: 16,
    isActive: false,
    isThinking: false,
    currentPlayer: 'X',
    roomCode: null,
    storyLevelIdx: -1,
    puzzleIdx: -1,
    isDailyPuzzle: false,
    puzzleMovesLeft: 0,
    blitzBonusSec: 0,
    gameEndedHandled: false,
    _fromRemoteFinish: false,
    onlineRematchCount: 0,
    toastTimeout: null,
    timerTimeout: null,
    aiTimeout: null,
    flipTimeout: null,
    gameOverTimeout: null,
    raceInterval: null,
    heartbeatInterval: null,
    presenceCheckInterval: null,
    data: {}
};

// =========================================================================
// TROFEI DEDICATI PER OGNI GIOCO
// =========================================================================
function makeBoardGameAchievements(g, cfg) {
    return [
        { id: `${g}_play_1`,   name: cfg.play1[0],   icon: 'play',         color: '#38bdf8', desc: cfg.play1[1],   check: (s) => (s.arcade[g]?.played || 0) >= 1 },
        { id: `${g}_win_1`,    name: cfg.win1[0],    icon: 'flame',        color: '#22d3ee', desc: cfg.win1[1],    check: (s) => (s.arcade[g]?.wins || 0) >= 1 },
        { id: `${g}_win_3`,    name: cfg.win3[0],    icon: 'star',         color: '#34d399', desc: cfg.win3[1],    check: (s) => (s.arcade[g]?.wins || 0) >= 3 },
        { id: `${g}_win_10`,   name: cfg.win10[0],   icon: 'trophy',       color: '#fbbf24', desc: cfg.win10[1],   check: (s) => (s.arcade[g]?.wins || 0) >= 10 },
        { id: `${g}_online_1`, name: cfg.online1[0], icon: 'globe',        color: '#e879f9', desc: cfg.online1[1], check: (s) => (s.arcade[g]?.onlinePlayed || 0) >= 1 }
    ];
}

export const GAME_ACHIEVEMENTS = {
    tris: [
        { id: 'tris_play_1',   name: 'Battesimo 3×3',        icon: 'play',        color: '#38bdf8', desc: 'Gioca la tua prima partita a Tris².',                           check: (s) => ((s.played?.local || 0) + (s.played?.pc || 0) + (s.played?.online || 0) + (s.played?.campaign || 0)) >= 1 },
        { id: 'tris_win_1',    name: 'Prima Conquista',      icon: 'flame',       color: '#22d3ee', desc: 'Vinci la tua prima partita a Tris².',                           check: (s) => (s.results?.wins || 0) >= 1 },
        { id: 'tris_win_5',    name: 'Tattico della Griglia',icon: 'star',        color: '#34d399', desc: 'Accumula 5 vittorie a Tris².',                                  check: (s) => (s.results?.wins || 0) >= 5 },
        { id: 'tris_win_15',   name: 'Signore dei Quadranti',icon: 'trophy',      color: '#fbbf24', desc: 'Accumula 15 vittorie a Tris².',                                 check: (s) => (s.results?.wins || 0) >= 15 },
        { id: 'tris_online_1', name: 'Duellante Online',     icon: 'globe',       color: '#e879f9', desc: 'Gioca almeno 1 partita Multiplayer Online a Tris².',            check: (s) => (s.played?.online || 0) >= 1 }
    ],
    connect4: makeBoardGameAchievements('connect4', {
        play1:   ['Primo Lancio',       'Gioca la tua prima partita a Forza 4.'],
        win1:    ['Quattro in Fila',    'Vinci la tua prima partita a Forza 4.'],
        win3:    ['Pilota di Gravità',  'Vinci 3 partite a Forza 4.'],
        win10:   ['Re delle Colonne',   'Vinci 10 partite a Forza 4.'],
        story1:  ['Caduta Libera',      'Supera la Missione 1 della Storia di Forza 4.'],
        story3:  ['Sfida al Vertice',   'Supera 3 missioni nella Storia di Forza 4.'],
        story6:  ['Campione Gravità',   'Sconfiggi il Boss Finale della Storia di Forza 4 (6/6).'],
        online1: ['Connessione 4G',     'Gioca 1 partita Multiplayer Online a Forza 4.']
    }),
    gomoku: makeBoardGameAchievements('gomoku', {
        play1:   ['Primo Segno',        'Gioca la tua prima partita a Gomoku.'],
        win1:    ['Cinque Perfetto',    'Vinci la tua prima partita a Gomoku.'],
        win3:    ['Occhio d\'Oriente',  'Vinci 3 partite a Gomoku.'],
        win10:   ['Gran Maestro 5×',    'Vinci 10 partite a Gomoku.'],
        story1:  ['Allievo del Dojo',   'Supera la Missione 1 della Storia di Gomoku.'],
        story3:  ['Lama Strategica',    'Supera 3 missioni nella Storia di Gomoku.'],
        story6:  ['Sensei Supremo',     'Sconfiggi il Boss Finale della Storia di Gomoku (6/6).'],
        online1: ['Dojo Globale',       'Gioca 1 partita Multiplayer Online a Gomoku.']
    }),
    checkers: makeBoardGameAchievements('checkers', {
        play1:   ['Prima Diagonale',    'Gioca la tua prima partita a Dama.'],
        win1:    ['Salto Vincente',     'Vinci la tua prima partita a Dama.'],
        win3:    ['Cacciatore di Pedine','Vinci 3 partite a Dama.'],
        win10:   ['Monarca della Dama', 'Vinci 10 partite a Dama.'],
        story1:  ['Scudiero Neon',      'Supera la Missione 1 della Storia di Dama.'],
        story3:  ['Cavaliere Dama',     'Supera 3 missioni nella Storia di Dama.'],
        story6:  ['Regina Incoronata',  'Sconfiggi il Boss Finale della Storia di Dama (6/6).'],
        online1: ['Torneo Online',      'Gioca 1 partita Multiplayer Online a Dama.']
    }),
    othello: makeBoardGameAchievements('othello', {
        play1:   ['Primo Ribaltamento', 'Gioca la tua prima partita a Othello.'],
        win1:    ['Padronanza Dischi',  'Vinci la tua prima partita a Othello.'],
        win3:    ['Signore degli Angoli','Vinci 3 partite a Othello.'],
        win10:   ['Maestro Reversi',    'Vinci 10 partite a Othello.'],
        story1:  ['Eclissi Iniziale',   'Supera la Missione 1 della Storia di Othello.'],
        story3:  ['Onda Cromatica',     'Supera 3 missioni nella Storia di Othello.'],
        story6:  ['Sovrano dell\'8×8',  'Sconfiggi il Boss Finale della Storia di Othello (6/6).'],
        online1: ['Sfida Reversi Live', 'Gioca 1 partita Multiplayer Online a Othello.']
    }),
    battleship: makeBoardGameAchievements('battleship', {
        play1:   ['In Mare Aperto',     'Gioca la tua prima partita a Battaglia Navale.'],
        win1:    ['Colpito e Affondato','Vinci la tua prima partita a Battaglia Navale.'],
        win3:    ['Capitano di Fregata','Vinci 3 partite a Battaglia Navale.'],
        win10:   ['Ammiraglio Neon',    'Vinci 10 partite a Battaglia Navale.'],
        story1:  ['Rotta Tracciata',    'Supera la Missione 1 della Storia Navale.'],
        story3:  ['Cacciatorpediniere', 'Supera 3 missioni nella Storia Navale.'],
        story6:  ['Padrone degli Abissi','Sconfiggi il Boss Finale della Storia Navale (6/6).'],
        online1: ['Battaglia in Rete',  'Gioca 1 partita Multiplayer Online Navale.']
    }),
    game2048: [
        { id: 'g2048_play_1',  name: 'Prima Fusione',       icon: 'play',        color: '#38bdf8', desc: 'Avvia la tua prima partita a 2048 Cyber.',                      check: (s) => (s.arcade.game2048?.played || 0) >= 1 },
        { id: 'g2048_t256',    name: 'Potenza 256',         icon: 'flame',       color: '#22d3ee', desc: 'Crea una tessera da almeno 256 in 2048.',                       check: (s) => (s.arcade.game2048?.maxTile || 0) >= 256 },
        { id: 'g2048_t512',    name: 'Nucleo 512',          icon: 'star',        color: '#34d399', desc: 'Crea una tessera da almeno 512 in 2048.',                       check: (s) => (s.arcade.game2048?.maxTile || 0) >= 512 },
        { id: 'g2048_t1024',   name: 'Reattore 1024',       icon: 'zap',         color: '#fb923c', desc: 'Crea una tessera da almeno 1024 in 2048.',                      check: (s) => (s.arcade.game2048?.maxTile || 0) >= 1024 },
        { id: 'g2048_t2048',   name: 'Fusione 2048',        icon: 'trophy',      color: '#fbbf24', desc: 'Crea la leggendaria tessera 2048!',                             check: (s) => (s.arcade.game2048?.maxTile || 0) >= 2048 },
        { id: 'g2048_score5k', name: 'Oltre 5.000 Punti',   icon: 'award',       color: '#6366f1', desc: 'Raggiungi un record di almeno 5.000 punti in 2048.',            check: (s) => (s.arcade.game2048?.bestScore || 0) >= 5000 },
        { id: 'g2048_win_1',   name: 'Campione Duello',     icon: 'globe',       color: '#e879f9', desc: 'Vinci una sfida vs IA, Duello 2G o Gara Online a 2048.',        check: (s) => (s.arcade.game2048?.wins || 0) >= 1 || (s.arcade.game2048?.onlinePlayed || 0) >= 1 }
    ],
    memory: makeBoardGameAchievements('memory', {
        play1:   ['Primo Sguardo',      'Gioca la tua prima partita a Memory.'],
        win1:    ['Mente Brillante',    'Vinci la tua prima partita a Memory.'],
        win3:    ['Memoria Fotografica','Vinci 3 partite a Memory.'],
        win10:   ['Archivio Vivente',   'Vinci 10 partite a Memory.'],
        story1:  ['Sinapsi Attiva',     'Supera la Missione 1 della Storia di Memory.'],
        story3:  ['Rete Neurale',       'Supera 3 missioni nella Storia di Memory.'],
        story6:  ['Oracolo Mnemonico',  'Sconfiggi il Boss Finale della Storia di Memory (6/6).'],
        online1: ['Duello Mentale',     'Gioca 1 partita Multiplayer Online a Memory.']
    }),
    backgammon: makeBoardGameAchievements('backgammon', {
        play1:   ['Primo Tavoliere',    'Gioca la tua prima partita a Backgammon.'],
        win1:    ['Prima Uscita',       'Vinci la tua prima partita a Backgammon.'],
        win3:    ['Stratega dei Dadi',  'Vinci 3 partite a Backgammon.'],
        win10:   ['Re della Tavola',    'Vinci 10 partite a Backgammon.'],
        story1:  ['Corsa Iniziale',     'Supera la Missione 1 della Storia di Backgammon.'],
        story3:  ['Blocco Perfetto',    'Supera 3 missioni nella Storia di Backgammon.'],
        story6:  ['Sovrano CHRONOS',    'Sconfiggi il Boss Finale di Backgammon (6/6).'],
        online1: ['Tavola Online',      'Gioca 1 partita Multiplayer Online a Backgammon.']
    }),
    domino: makeBoardGameAchievements('domino', {
        play1:   ['Prima Tessera',      'Gioca la tua prima partita a Domino.'],
        win1:    ['Mano Vuota',         'Vinci la tua prima partita a Domino.'],
        win3:    ['Incastro Rapido',    'Vinci 3 partite a Domino.'],
        win10:   ['Maestro Doppio-6',   'Vinci 10 partite a Domino.'],
        story1:  ['Primo Anello',       'Supera la Missione 1 della Storia di Domino.'],
        story3:  ['Catena Solida',      'Supera 3 missioni nella Storia di Domino.'],
        story6:  ['Signore TESSERA',    'Sconfiggi il Boss Finale di Domino (6/6).'],
        online1: ['Domino Live',        'Gioca 1 partita Multiplayer Online a Domino.']
    }),
    mancala: makeBoardGameAchievements('mancala', {
        play1:   ['Primi Semi',         'Gioca la tua prima partita a Mancala.'],
        win1:    ['Raccolto Ricco',     'Vinci la tua prima partita a Mancala.'],
        win3:    ['Seminatore Abile',   'Vinci 3 partite a Mancala.'],
        win10:   ['Signore di Kalah',   'Vinci 10 partite a Mancala.'],
        story1:  ['Sorgente Kalah',     'Supera la Missione 1 della Storia di Mancala.'],
        story3:  ['Cattura Perfetta',   'Supera 3 missioni nella Storia di Mancala.'],
        story6:  ['Custode dell\'Oasi', 'Sconfiggi il Boss Finale di Mancala (6/6).'],
        online1: ['Sfida Kalah Live',   'Gioca 1 partita Multiplayer Online a Mancala.']
    }),
    yahtzee: makeBoardGameAchievements('yahtzee', {
        play1:   ['Primi 5 Dadi',       'Gioca la tua prima partita a Yahtzee.'],
        win1:    ['Scheda Vincente',    'Vinci la tua prima partita a Yahtzee.'],
        win3:    ['Mano Calda',         'Vinci 3 partite a Yahtzee.'],
        win10:   ['Campione Yahtzee',   'Vinci 10 partite a Yahtzee.'],
        story1:  ['Primo Tris',         'Supera la Missione 1 della Storia di Yahtzee.'],
        story3:  ['Full Perfetto',      'Supera 3 missioni nella Storia di Yahtzee.'],
        story6:  ['Re dei 5 Dadi',      'Sconfiggi il Boss Finale di Yahtzee (6/6).'],
        online1: ['Arena Dadi Live',    'Gioca 1 partita Multiplayer Online a Yahtzee.']
    }),
    briscola: makeBoardGameAchievements('briscola', {
        play1:   ['Prima Mano',         'Gioca la tua prima partita a Briscola.'],
        win1:    ['Quota 61',           'Vinci la tua prima partita a Briscola.'],
        win3:    ['Re dei Carichi',     'Vinci 3 partite a Briscola.'],
        win10:   ['Maestro Briscola',   'Vinci 10 partite a Briscola.'],
        story1:  ['Primo Taglio',       'Supera la Missione 1 della Storia di Briscola.'],
        story3:  ['Asso e Tre',         'Supera 3 missioni nella Storia di Briscola.'],
        story6:  ['Trono ASSO-11',      'Sconfiggi il Boss Finale di Briscola (6/6).'],
        online1: ['Circolo Live',       'Gioca 1 partita Multiplayer Online a Briscola.']
    }),
    scopa: makeBoardGameAchievements('scopa', {
        play1:   ['Prima Smazzata',     'Gioca la tua prima partita a Scopa.'],
        win1:    ['Quota 11',           'Vinci la tua prima partita a Scopa.'],
        win3:    ['Cacciatore di 7♦',   'Vinci 3 partite a Scopa.'],
        win10:   ['Leggenda Scopa',     'Vinci 10 partite a Scopa.'],
        story1:  ['Prima Presa',        'Supera la Missione 1 della Storia di Scopa.'],
        story3:  ['Signore Primiera',   'Supera 3 missioni nella Storia di Scopa.'],
        story6:  ['Corona RE-DENARI',   'Sconfiggi il Boss Finale di Scopa (6/6).'],
        online1: ['Tavolo Live',        'Gioca 1 partita Multiplayer Online a Scopa.']
    }),
    uno: makeBoardGameAchievements('uno', {
        play1:   ['Prime 7 Carte',      'Gioca la tua prima partita a UNO Neon.'],
        win1:    ['UNO!',               'Vinci la tua prima partita a UNO Neon.'],
        win3:    ['Combo +4',           'Vinci 3 partite a UNO Neon.'],
        win10:   ['Campione 108',       'Vinci 10 partite a UNO Neon.'],
        story1:  ['Cambio Colore',      'Supera la Missione 1 della Storia di UNO.'],
        story3:  ['Salta & Inverti',    'Supera 3 missioni nella Storia di UNO.'],
        story6:  ['Nucleo JOLLY-X4',    'Sconfiggi il Boss Finale di UNO (6/6).'],
        online1: ['Sfida UNO Live',     'Gioca 1 partita Multiplayer Online a UNO.']
    }),
    blackjack: makeBoardGameAchievements('blackjack', {
        play1:   ['Prima Puntata',      'Gioca la tua prima partita a Blackjack 21.'],
        win1:    ['Banco Battuto',      'Vinci la tua prima partita a Blackjack 21.'],
        win3:    ['Alta Posta',         'Vinci 3 partite a Blackjack 21.'],
        win10:   ['Squalo del 21',      'Vinci 10 partite a Blackjack 21.'],
        story1:  ['Tavolo Verde',       'Supera la Missione 1 della Storia di Blackjack.'],
        story3:  ['Strategia Base',     'Supera 3 missioni nella Storia di Blackjack.'],
        story6:  ['Casinò Sbancato',    'Sconfiggi il Boss Finale di Blackjack (6/6).'],
        online1: ['Duello 21 Live',     'Gioca 1 partita Multiplayer Online a Blackjack.']
    }),
    quarto: makeBoardGameAchievements('quarto', {
        play1:   ['Primo Monolite',     'Gioca la tua prima partita a Quarto! Neon.'],
        win1:    ['QUARTO!',            'Vinci la tua prima partita a Quarto! Neon.'],
        win3:    ['Occhio Binario',     'Vinci 3 partite a Quarto! Neon.'],
        win10:   ['Maestro dei 16',     'Vinci 10 partite a Quarto! Neon.'],
        story1:  ['Legame Comune',      'Supera la Missione 1 della Storia di Quarto!.'],
        story3:  ['Quadrato Perfetto',  'Supera 3 missioni nella Storia di Quarto!.'],
        story6:  ['Sovrano TETRA-16',   'Sconfiggi il Boss Finale di Quarto! (6/6).'],
        online1: ['Quarto Live',        'Gioca 1 partita Multiplayer Online a Quarto!.']
    }),
    dots: makeBoardGameAchievements('dots', {
        play1:   ['Primo Segmento',     'Gioca la tua prima partita a Punti e Linee.'],
        win1:    ['Circuito Chiuso',    'Vinci la tua prima partita a Punti e Linee.'],
        win3:    ['Re delle Catene',    'Vinci 3 partite a Punti e Linee.'],
        win10:   ['Architetto 6×6',     'Vinci 10 partite a Punti e Linee.'],
        story1:  ['Primi Nodi',         'Supera la Missione 1 della Storia di Punti e Linee.'],
        story3:  ['Sacrificio Tattico', 'Supera 3 missioni nella Storia di Punti e Linee.'],
        story6:  ['Dominio NEXUS-BOX',  'Sconfiggi il Boss Finale di Punti e Linee (6/6).'],
        online1: ['Linee in Rete',      'Gioca 1 partita Multiplayer Online a Punti e Linee.']
    }),
    mastermind: makeBoardGameAchievements('mastermind', {
        play1:   ['Prima Chiave',       'Gioca la tua prima partita a Mastermind Duello.'],
        win1:    ['Codice Violato',     'Vinci la tua prima partita a Mastermind Duello.'],
        win3:    ['Mente Analitica',    'Vinci 3 partite a Mastermind Duello.'],
        win10:   ['Gran Crittografo',   'Vinci 10 partite a Mastermind Duello.'],
        story1:  ['Caveau Aperto',      'Supera la Missione 1 della Storia di Mastermind.'],
        story3:  ['Logica di Knuth',    'Supera 3 missioni nella Storia di Mastermind.'],
        story6:  ['Root CIPHER-04',     'Sconfiggi il Boss Finale di Mastermind (6/6).'],
        online1: ['Sfida Codice Live',  'Gioca 1 partita Multiplayer Online a Mastermind.']
    }),
    quoridor: makeBoardGameAchievements('quoridor', {
        play1:   ['Primo Passo',        'Gioca la tua prima partita a Quoridor Neon.'],
        win1:    ['Traguardo Toccato',  'Vinci la tua prima partita a Quoridor Neon.'],
        win3:    ['Signore dei Muri',   'Vinci 3 partite a Quoridor Neon.'],
        win10:   ['Maestro del 9×9',    'Vinci 10 partite a Quoridor Neon.'],
        story1:  ['Varco Aperto',       'Supera la Missione 1 della Storia di Quoridor.'],
        story3:  ['Barriera Perfetta',  'Supera 3 missioni nella Storia di Quoridor.'],
        story6:  ['Trono di DEDALO-9',  'Sconfiggi il Boss Finale di Quoridor (6/6).'],
        online1: ['Labirinto Live',     'Gioca 1 partita Multiplayer Online a Quoridor.']
    }),
    chess: makeBoardGameAchievements('chess', {
        play1:   ['Prima Apertura',     'Gioca la tua prima partita a Scacchi Neon.'],
        win1:    ['Scacco Matto!',      'Vinci la tua prima partita a Scacchi Neon.'],
        win3:    ['Tattico d\'Acciaio', 'Vinci 3 partite a Scacchi Neon.'],
        win10:   ['Gran Maestro Neon',  'Vinci 10 partite a Scacchi Neon.'],
        story1:  ['Pedone Avanzato',    'Supera la Missione 1 della Storia di Scacchi.'],
        story3:  ['Arrocco Sicuro',     'Supera 3 missioni nella Storia di Scacchi.'],
        story6:  ['Re di KASPAR-X',     'Sconfiggi il Boss Finale di Scacchi (6/6).'],
        online1: ['Duello 64 Case',     'Gioca 1 partita Multiplayer Online a Scacchi.']
    }),
    sudoku: [
        { id: 'sudoku_play_1',   name: 'Primo Riquadro',     icon: 'play',      color: '#38bdf8', desc: 'Gioca la tua prima partita a Sudoku Neon.',                         check: (s) => (s.arcade.sudoku?.played || 0) >= 1 },
        { id: 'sudoku_win_1',    name: 'Griglia Chiusa',     icon: 'flame',     color: '#22d3ee', desc: 'Completa la tua prima griglia Sudoku 9×9.',                         check: (s) => (s.arcade.sudoku?.wins || 0) >= 1 },
        { id: 'sudoku_win_3',    name: 'Occhio Logico',      icon: 'star',      color: '#34d399', desc: 'Completa 3 griglie Sudoku Neon.',                                   check: (s) => (s.arcade.sudoku?.wins || 0) >= 3 },
        { id: 'sudoku_win_10',   name: 'Mente 9×9',          icon: 'trophy',    color: '#fbbf24', desc: 'Completa 10 griglie Sudoku Neon.',                                  check: (s) => (s.arcade.sudoku?.wins || 0) >= 10 },
        { id: 'sudoku_win_25',   name: 'Maestro Numerico',   icon: 'crown',     color: '#f43f5e', desc: 'Completa 25 griglie Sudoku Neon.',                                  check: (s) => (s.arcade.sudoku?.wins || 0) >= 25 },
        { id: 'sudoku_med_1',    name: 'Deduzione Solida',   icon: 'compass',   color: '#818cf8', desc: 'Completa un Sudoku in difficoltà Media o superiore.',               check: (s) => (s.arcade.sudoku?.medWins || 0) >= 1 },
        { id: 'sudoku_hard_1',   name: 'Esperto dei 9',      icon: 'shield',    color: '#a78bfa', desc: 'Completa un Sudoku in difficoltà Difficile o Estrema.',             check: (s) => (s.arcade.sudoku?.hardWins || 0) >= 1 },
        { id: 'sudoku_ext_1',    name: 'Enigma Estremo',     icon: 'zap',       color: '#ef4444', desc: 'Completa un Sudoku in difficoltà Estrema (22 indizi)!',             check: (s) => (s.arcade.sudoku?.extremeWins || 0) >= 1 },
        { id: 'sudoku_clean_1',  name: 'Zero Errori',        icon: 'sparkles',  color: '#10b981', desc: 'Completa una griglia Sudoku senza commettere nemmeno un errore!',   check: (s) => (s.arcade.sudoku?.perfectWins || 0) >= 1 },
        { id: 'sudoku_zen_1',    name: 'Armonia Zen',        icon: 'heart',     color: '#e879f9', desc: 'Completa un Sudoku con la variante Zen attiva.',                    check: (s) => (s.arcade.sudoku?.zenWins || 0) >= 1 }
    ],
    matrixkiller: [
        { id: 'kls_play_1',   name: 'Prima Gabbia',       icon: 'play',      color: '#38bdf8', desc: 'Gioca la tua prima partita a MATRIX KILLER.',                     check: (s) => (s.arcade.matrixkiller?.played || 0) >= 1 },
        { id: 'kls_win_1',    name: 'Somma Esatta',       icon: 'flame',     color: '#22d3ee', desc: 'Completa la tua prima griglia a MATRIX KILLER.',                  check: (s) => (s.arcade.matrixkiller?.wins || 0) >= 1 },
        { id: 'kls_win_3',    name: 'Calcolatore Neon',   icon: 'star',      color: '#34d399', desc: 'Completa 3 griglie a MATRIX KILLER.',                             check: (s) => (s.arcade.matrixkiller?.wins || 0) >= 3 },
        { id: 'kls_win_10',   name: 'Signore delle Gabbie',icon: 'trophy',   color: '#fbbf24', desc: 'Completa 10 griglie a MATRIX KILLER.',                            check: (s) => (s.arcade.matrixkiller?.wins || 0) >= 10 },
        { id: 'kls_win_25',   name: 'Leggenda Killer',    icon: 'crown',     color: '#f43f5e', desc: 'Completa 25 griglie a MATRIX KILLER.',                            check: (s) => (s.arcade.matrixkiller?.wins || 0) >= 25 },
        { id: 'kls_med_1',    name: 'Senza Indizi',       icon: 'compass',   color: '#818cf8', desc: 'Completa MATRIX KILLER in difficoltà Media o superiore.',         check: (s) => (s.arcade.matrixkiller?.medWins || 0) >= 1 },
        { id: 'kls_hard_1',   name: 'Mente Aritmetica',   icon: 'shield',    color: '#a78bfa', desc: 'Completa MATRIX KILLER in difficoltà Difficile o Estrema.',       check: (s) => (s.arcade.matrixkiller?.hardWins || 0) >= 1 },
        { id: 'kls_ext_1',    name: 'Incubo 45',          icon: 'zap',       color: '#ef4444', desc: 'Completa MATRIX KILLER in difficoltà Estrema!',                   check: (s) => (s.arcade.matrixkiller?.extremeWins || 0) >= 1 },
        { id: 'kls_clean_1',  name: 'Zero Errori Killer', icon: 'sparkles',  color: '#10b981', desc: 'Completa una griglia MATRIX KILLER senza alcun errore!',          check: (s) => (s.arcade.matrixkiller?.perfectWins || 0) >= 1 },
        { id: 'kls_zen_1',    name: 'Calma Matematica',   icon: 'heart',     color: '#e879f9', desc: 'Completa MATRIX KILLER con la variante Zen attiva.',              check: (s) => (s.arcade.matrixkiller?.zenWins || 0) >= 1 }
    ],
    crown: [
        { id: 'crn_play_1',   name: 'Primo Diadema',      icon: 'play',      color: '#38bdf8', desc: 'Gioca la tua prima partita a CROWN.',                             check: (s) => (s.arcade.crown?.played || 0) >= 1 },
        { id: 'crn_win_1',    name: 'Prima Incoronazione',icon: 'flame',     color: '#22d3ee', desc: 'Risolvi la tua prima griglia CROWN.',                             check: (s) => (s.arcade.crown?.wins || 0) >= 1 },
        { id: 'crn_win_3',    name: 'Stratega Reale',     icon: 'star',      color: '#34d399', desc: 'Risolvi 3 griglie CROWN.',                                        check: (s) => (s.arcade.crown?.wins || 0) >= 3 },
        { id: 'crn_win_10',   name: 'Sovrano del Prisma', icon: 'trophy',    color: '#fbbf24', desc: 'Risolvi 10 griglie CROWN.',                                       check: (s) => (s.arcade.crown?.wins || 0) >= 10 },
        { id: 'crn_win_25',   name: 'Monarca Assoluto',   icon: 'crown',     color: '#f43f5e', desc: 'Risolvi 25 griglie CROWN.',                                       check: (s) => (s.arcade.crown?.wins || 0) >= 25 },
        { id: 'crn_med_1',    name: 'Ordine 7×7',         icon: 'compass',   color: '#818cf8', desc: 'Risolvi CROWN in difficoltà Media (7×7) o superiore.',            check: (s) => (s.arcade.crown?.medWins || 0) >= 1 },
        { id: 'crn_hard_1',   name: 'Dominio 8×8',        icon: 'shield',    color: '#a78bfa', desc: 'Risolvi CROWN in difficoltà Difficile (8×8) o Estrema (9×9).',    check: (s) => (s.arcade.crown?.hardWins || 0) >= 1 },
        { id: 'crn_ext_1',    name: 'Maestro 9×9',        icon: 'zap',       color: '#ef4444', desc: 'Risolvi CROWN in difficoltà Estrema (9×9)!',                      check: (s) => (s.arcade.crown?.extremeWins || 0) >= 1 },
        { id: 'crn_clean_1',  name: 'Zero Conflitti',     icon: 'sparkles',  color: '#10b981', desc: 'Risolvi una griglia CROWN senza mai generare un conflitto!',      check: (s) => (s.arcade.crown?.perfectWins || 0) >= 1 }
    ],
    lexis: [
        { id: 'lexis_play_1', name: 'Prima Parola', icon: 'play', color: '#10b981', desc: 'Gioca la tua prima partita a LEXIS.', check: (s) => (s.arcade.lexis?.played || 0) >= 1 },
        { id: 'lexis_win_1',  name: 'Enigmista',    icon: 'trophy', color: '#34d399', desc: 'Indovina una parola segreta a LEXIS.', check: (s) => (s.arcade.lexis?.wins || 0) >= 1 },
        { id: 'lexis_win_10', name: 'Vocabolario',  icon: 'crown', color: '#fbbf24', desc: 'Vinci 10 partite a LEXIS.', check: (s) => (s.arcade.lexis?.wins || 0) >= 10 }
    ],
    viper: [
        { id: 'viper_play_1', name: 'Prima Scia',   icon: 'play', color: '#34d399', desc: 'Gioca la tua prima partita a VIPER.', check: (s) => (s.arcade.viper?.played || 0) >= 1 },
        { id: 'viper_win_1',  name: 'Riflessi Neon',icon: 'trophy', color: '#22d3ee', desc: 'Raggiungi l\'obiettivo in VIPER.', check: (s) => (s.arcade.viper?.wins || 0) >= 1 },
        { id: 'viper_win_10', name: 'Re Serpente',  icon: 'crown', color: '#fbbf24', desc: 'Completa 10 partite a VIPER.', check: (s) => (s.arcade.viper?.wins || 0) >= 10 }
    ],
    spark: [
        { id: 'spark_play_1', name: 'Prima Scintilla', icon: 'play', color: '#e879f9', desc: 'Gioca la tua prima partita a SPARK.', check: (s) => (s.arcade.spark?.played || 0) >= 1 },
        { id: 'spark_win_1',  name: 'Cascata Perfetta', icon: 'trophy', color: '#f472b6', desc: 'Completa un livello di SPARK.', check: (s) => (s.arcade.spark?.wins || 0) >= 1 },
        { id: 'spark_win_10', name: 'Maestro Prisma',   icon: 'crown', color: '#fbbf24', desc: 'Completa 10 livelli a SPARK.', check: (s) => (s.arcade.spark?.wins || 0) >= 10 }
    ],
    breaker: [
        { id: 'breaker_play_1', name: 'Primo Rimbalzo', icon: 'play', color: '#f43f5e', desc: 'Gioca la tua prima partita a BREAKER.', check: (s) => (s.arcade.breaker?.played || 0) >= 1 },
        { id: 'breaker_win_1',  name: 'Demolitore',     icon: 'trophy', color: '#fb7185', desc: 'Distruggi tutti i mattoni in BREAKER.', check: (s) => (s.arcade.breaker?.wins || 0) >= 1 },
        { id: 'breaker_win_10', name: 'Leggenda Arcade',icon: 'crown', color: '#fbbf24', desc: 'Completa 10 partite a BREAKER.', check: (s) => (s.arcade.breaker?.wins || 0) >= 10 }
    ],
    hexon: makeBoardGameAchievements('hexon', {
        play1:   ['Primo Esagono',    'Gioca la tua prima partita a HEXON.'],
        win1:    ['Ponte Connesso',   'Vinci la tua prima partita a HEXON.'],
        win3:    ['Architetto Hex',   'Vinci 3 partite a HEXON.'],
        win10:   ['Maestro del 9×9',  'Vinci 10 partite a HEXON.'],
        story1:  ['Primo Passo',      'Supera la Missione 1 della Storia di HEXON.'],
        story3:  ['Ponte Lampo',      'Supera 3 missioni nella Storia di HEXON.'],
        story6:  ['Re di HEX-09',     'Sconfiggi il Boss Finale di HEXON (6/6).'],
        online1: ['Connessione Live', 'Gioca 1 partita Multiplayer Online a HEXON.']
    }),
    tetrix: [
        { id: 'ttx_play_1',  name: 'Primo Blocco',   icon: 'play',     color: '#38bdf8', desc: 'Avvia la tua prima partita a TETRIX.',            check: (s) => (s.arcade.tetrix?.played || 0) >= 1 },
        { id: 'ttx_line_10', name: '10 Linee',       icon: 'flame',    color: '#22d3ee', desc: 'Completa almeno 10 linee in una partita a TETRIX.',check: (s) => (s.arcade.tetrix?.bestLines || 0) >= 10 },
        { id: 'ttx_line_40', name: '40 Linee',       icon: 'star',     color: '#34d399', desc: 'Completa almeno 40 linee in una partita a TETRIX.',check: (s) => (s.arcade.tetrix?.bestLines || 0) >= 40 },
        { id: 'ttx_sc_1k',   name: 'Mille Punti',    icon: 'zap',      color: '#a855f7', desc: 'Raggiungi 1.000 punti in una partita a TETRIX.',   check: (s) => (s.arcade.tetrix?.bestScore || 0) >= 1000 },
        { id: 'ttx_sc_5k',   name: 'Re dei Blocchi', icon: 'trophy',   color: '#fbbf24', desc: 'Raggiungi 5.000 punti in una partita a TETRIX.',   check: (s) => (s.arcade.tetrix?.bestScore || 0) >= 5000 },
        { id: 'ttx_lvl_5',   name: 'Velocità 5×',    icon: 'crown',    color: '#f43f5e', desc: 'Raggiungi almeno il Livello 5 in TETRIX.',         check: (s) => (s.arcade.tetrix?.bestLevel || 1) >= 5 }
    ],
    trio: makeBoardGameAchievements('trio', {
        play1:   ['Prima Mano',      'Gioca la tua prima partita a TRIO (Tressette).'],
        win1:    ['Prima Vittoria',  'Vinci la tua prima partita a TRIO.'],
        win3:    ['Asso di Bastoni', 'Vinci 3 partite a TRIO.'],
        win10:   ['Re del Tressette','Vinci 10 partite a TRIO.'],
        online1: ['Tavolo Live',     'Gioca 1 partita Multiplayer Online a TRIO.']
    }),
    clon: [
        { id: 'clon_play_1',  name: 'Primo Mazzo',   icon: 'play',   color: '#38bdf8', desc: 'Avvia la tua prima partita a CLON.',       check: (s) => (s.arcade.clon?.played || 0) >= 1 },
        { id: 'clon_win_1',   name: 'Solitario OK',  icon: 'trophy', color: '#34d399', desc: 'Completa il tuo primo Solitario CLON.',    check: (s) => (s.arcade.clon?.wins || 0) >= 1 },
        { id: 'clon_win_5',   name: 'Mano Pulita',   icon: 'star',   color: '#fbbf24', desc: 'Completa 5 partite a CLON.',               check: (s) => (s.arcade.clon?.wins || 0) >= 5 },
        { id: 'clon_fast',    name: 'Mosse Chirurgiche', icon: 'zap',color: '#e879f9', desc: 'Completa CLON in 140 mosse o meno.',       check: (s) => (s.arcade.clon?.bestMoves || 999) <= 140 }
    ],
    mill: makeBoardGameAchievements('mill', {
        play1:   ['Primo Nodo',      'Gioca la tua prima partita a MILL (Mulino).'],
        win1:    ['Primo Filetto',   'Vinci la tua prima partita a MILL.'],
        win3:    ['Triplo Mulino',   'Vinci 3 partite a MILL.'],
        win10:   ['Signore del Ring','Vinci 10 partite a MILL.'],
        online1: ['Duello Live',     'Gioca 1 partita Multiplayer Online a MILL.']
    }),
    mines: [
        { id: 'mines_play_1', name: 'Primo Passo',   icon: 'play',   color: '#38bdf8', desc: 'Avvia la tua prima partita a MINES.',      check: (s) => (s.arcade.mines?.played || 0) >= 1 },
        { id: 'mines_win_1',  name: 'Artificiere',   icon: 'trophy', color: '#34d399', desc: 'Bonifica il tuo primo campo in MINES.',    check: (s) => (s.arcade.mines?.wins || 0) >= 1 },
        { id: 'mines_win_5',  name: 'Sangue Freddo', icon: 'star',   color: '#fbbf24', desc: 'Completa 5 partite a MINES.',              check: (s) => (s.arcade.mines?.wins || 0) >= 5 },
        { id: 'mines_fast',   name: 'Lampo',         icon: 'zap',    color: '#f43f5e', desc: 'Vinci una partita a MINES in meno di 60s.',check: (s) => (s.arcade.mines?.bestTimeSec || 9999) < 60 }
    ]
};

export const ACHIEVEMENTS = Object.values(GAME_ACHIEVEMENTS).flat();

export function getTotalWins(s = appStats) {
    return (s.results?.wins || 0) + ALL_ARCADE_GAMES.reduce((a, g) => a + (s.arcade?.[g]?.wins || 0), 0);
}
export function getPlayedGamesCount(s = appStats) {
    let cnt = ((s.played?.local || 0) + (s.played?.pc || 0) + (s.played?.online || 0) + (s.played?.campaign || 0)) > 0 ? 1 : 0;
    ALL_ARCADE_GAMES.forEach(g => { if ((s.arcade?.[g]?.played || 0) > 0) cnt++; });
    return cnt;
}
export function getTotalPuzzles(s = appStats) {
    return (s.puzzlesSolved?.length || 0) + ALL_ARCADE_GAMES.reduce((a, g) => a + (s.arcade?.[g]?.puzzlesSolved?.length || 0), 0);
}
export function getTotalStoryLevels(s = appStats) {
    return (s.campaignProgress || 0) + ALL_ARCADE_GAMES.reduce((a, g) => a + (s.arcade?.[g]?.storyProgress || 0), 0);
}

// =========================================================================
// TUTORIAL PASSO-PASSO PER TUTTI GLI 8 GIOCHI
// =========================================================================
export const GAME_TUTORIALS = {
    tris: {
        title: 'TRIS² (Tris nel Tris)',
        goal: 'Conquista 3 piccole griglie allineate in orizzontale, verticale o diagonale sulla plancia grande.',
        steps: [
            { title: '9 griglie dentro 1', text: 'La plancia è formata da 9 quadranti 3×3. Vinci un quadrante allineando 3 tuoi simboli al suo interno.' },
            { title: 'La Regola d\'Oro', text: 'La cella piccola in cui giochi obbliga l\'avversario a giocare nel quadrante grande corrispondente a quella posizione.' },
            { title: 'Mossa Libera', text: 'Se vieni mandato in un quadrante già conquistato o pieno, puoi scegliere liberamente qualsiasi cella aperta.' },
            { title: 'Vittoria Finale', text: 'Allinea 3 quadranti conquistati per vincere la partita (o 5 quadranti totali nella variante Dominio).' }
        ],
        tip: 'Prima di piazzare un simbolo, guarda sempre in quale quadrante spedirai il tuo avversario: evitare di regalargli una Mossa Libera è decisivo!',
        variants: 'Supporta Orologio Scacchi, Inversa, Dominio (5/9), Buchi Neri, Decadimento, Nebbia, Terremoto 90°, Celle Mistero e Abilità.'
    },
    connect4: {
        title: 'DROP 4 (Forza 4)',
        goal: 'Allinea 4 dischi del tuo colore in orizzontale, verticale o diagonale sulla griglia 7×6.',
        steps: [
            { title: 'Caduta per gravità', text: 'Tocca una colonna qualsiasi: il tuo disco cade fino alla prima casella libera in basso.' },
            { title: 'Attacco e Difesa', text: 'Alterna i turni con l\'avversario: blocca le sue serie da 3 prima che completi il 4 in fila.' },
            { title: 'Bomba Colonna', text: 'Con le Abilità attive puoi vaporizzare il disco più alto di una colonna per riaprire il gioco.' },
            { title: 'Vittoria o Pareggio', text: 'Vince chi forma per primo una fila di 4 (in modalità Inversa, chi forma 4 perde!).' }
        ],
        tip: 'Controllare la colonna centrale ti dà accesso al maggior numero possibile di combinazioni diagonali e orizzontali.',
        variants: 'Supporta Inversa, Buchi Neri (blocchi fissi) e Abilità Bomba Colonna.'
    },
    gomoku: {
        title: 'VECTRA (Gomoku)',
        goal: 'Forma una fila ininterrotta di ESATTAMENTE 5 simboli consecutivi sulla scacchiera tattica 10×10.',
        steps: [
            { title: 'Piazzamento libero', text: 'Al tuo turno tocca una qualsiasi casella vuota della griglia 10×10.' },
            { title: 'Regola Ufficiale Overline', text: 'Serve ESATTAMENTE una fila di 5 simboli: una linea da 6 o più (Overline) NON fa vincere!' },
            { title: 'Modalità Decadimento', text: 'Con Decadimento attivo puoi tenere al massimo 8 simboli in campo: al 9° sparisce il più vecchio!' },
            { title: 'Vittoria Immediata', text: 'Il primo giocatore a connettere esattamente 5 simboli in riga, colonna o diagonale vince.' }
        ],
        tip: 'Gioca vicino al centro nei primi turni e fai attenzione a non creare involontariamente un Overline da 6!',
        variants: 'Supporta Inversa, Buchi Neri e Decadimento (limite 8 simboli).'
    },
    checkers: {
        title: 'PULSE (Dama)',
        goal: 'Cattura tutte le pedine nemiche o blocca l\'avversario seguendo le regole ufficiali della Dama Italiana (FID).',
        steps: [
            { title: 'Pedina non mangia Dama', text: 'Le pedine avanzano di 1 casella in diagonale e possono catturare solo altre pedine (mai una Dama!).' },
            { title: 'Presa Maggioritaria & Qualitativa', text: 'La cattura è obbligatoria e devi sempre eseguire la sequenza che cattura più pezzi (a parità vince la Dama e chi cattura più Dame).' },
            { title: 'Promozione a Dama', text: 'Arrivando sull\'ultima riga avversaria la pedina diventa Dama (♛), muove/cattura anche all\'indietro e conclude subito il turno.' },
            { title: 'Vittoria o Patta 40 Mosse', text: 'Elimina o blocca tutti i pezzi avversari per vincere; 40 mosse senza catture né promozioni dichiarano Patta.' }
        ],
        tip: 'Usa le tue Dame per proteggere le pedine: una pedina nemica non potrà mai mangiare la tua Dama!',
        variants: 'Supporta Buchi Neri (2 caselle bloccate).'
    },
    othello: {
        title: 'FLIP (Othello)',
        goal: 'Termina la partita con il maggior numero di dischi del tuo colore sulla plancia 8×8 (Regole Ufficiali WOF).',
        steps: [
            { title: 'Mosse valide', text: 'Puoi posizionare un disco solo sulle caselle evidenziate con il puntino verde che intrappolano almeno un disco nemico.' },
            { title: 'Capovolgimento', text: 'Tutti i dischi avversari chiusi in linea retta tra il nuovo disco e un tuo disco vengono capovolti nel tuo colore.' },
            { title: 'Salto del turno', text: 'Se un giocatore non ha mosse valide, il turno passa automaticamente all\'avversario.' },
            { title: 'Punteggio Ufficiale WOF', text: 'A fine partita vince chi ha più dischi, e le eventuali caselle rimaste vuote vengono sommate al punteggio del vincitore!' }
        ],
        tip: 'Gli angoli non possono mai essere capovolti! Evita le caselle adiacenti agli angoli finché non controlli l\'angolo stesso.',
        variants: 'Supporta Inversa e Buchi Neri.'
    },
    battleship: {
        title: 'SONAR (Battaglia Navale)',
        goal: 'Individua e affonda tutte le 5 navi della flotta ufficiale Hasbro (5-4-3-3-2) sul radar 8×8 prima che affondino le tue.',
        steps: [
            { title: 'Flotta Ufficiale Hasbro', text: 'Schiera Portaerei (5), Corazzata (4), Incrociatore (3), Sottomarino (3) e Cacciatorpediniere (2), poi conferma.' },
            { title: 'Fuoco sul Radar', text: 'Tocca una casella del Radar Nemico per fare fuoco: rosso indica nave colpita, grigio indica acqua.' },
            { title: 'Tiro Extra', text: 'Ogni volta che colpisci una nave avversaria guadagni subito un tiro extra nello stesso turno!' },
            { title: 'Abilità Navali', text: 'Usa Scan Radar 2×2 per rilevare navi senza sprecare il turno e Doppio Siluro per colpire 2 caselle insieme.' }
        ],
        tip: 'Quando colpisci una nave, esplora subito le 4 caselle adiacenti (sopra, sotto, sinistra, destra) per affondarla rapidamente.',
        variants: 'Supporta Vortici (celle bloccate) e Abilità Scan 2×2 + Doppio Siluro.'
    },
    game2048: {
        title: 'CORE (2048)',
        goal: 'Fondi le tessere numerate scorrendo la griglia 4×4 fino a creare 2048 o battere il punteggio bersaglio.',
        steps: [
            { title: 'Scorri in 4 direzioni', text: 'Usa lo swipe sulla griglia, i pulsanti freccia o i tasti direzionali per spostare tutte le tessere insieme.' },
            { title: 'Fusione automatica', text: 'Due tessere con lo stesso numero che si scontrano si fondono nel loro doppio (2+2=4, 4+4=8, fino a 2048!).' },
            { title: 'Impulso EMP', text: 'Con le Abilità attive, l\'Impulso EMP elimina le celle piccole (2 e 4) per salvarti quando la griglia si riempie.' },
            { title: 'Sfida IA / Duello', text: 'In Singolo vs IA o Duello Locale 2G devi superare il punteggio dell\'avversario entro il limite mosse o prima che la griglia si blocchi.' }
        ],
        tip: 'Tieni sempre la tua tessera più alta bloccata in un angolo e costruisci una scala decrescente lungo quel bordo.',
        variants: 'Supporta Buco Nero mobile, Impulso EMP, Duello 2G (20 mosse) e Gara Online 90s.'
    },
    memory: {
        title: 'SYNAPSE (Memory)',
        goal: 'Trova più coppie di simboli uguali rispetto all\'avversario (o completa la plancia nel minor numero di mosse).',
        steps: [
            { title: 'Scopri 2 carte', text: 'Tocca due carte coperte per rivelarne i simboli neon.' },
            { title: 'Coppia = Turno Extra', text: 'Se i simboli sono uguali, conquisti la coppia e giochi subito di nuovo!' },
            { title: 'Scambio Quantico', text: 'Con la variante attiva, ogni pochi turni 2 carte coperte si scambiano di posto per mettere alla prova la tua memoria.' },
            { title: 'Vittoria', text: 'Vince chi accumula più coppie al termine di tutte le carte (in modalità Inversa vince chi ne trova meno!).' }
        ],
        tip: 'Memorizza soprattutto le carte scoperte dall\'avversario: spesso ti regalano coppie sicure al turno successivo.',
        variants: 'Supporta plancia 4×4 o 6×4, Inversa e Scambio Quantico.'
    },
    backgammon: {
        title: 'STRIDE (Backgammon)',
        goal: 'Porta tutte le tue 15 pedine nella tua Casa (punte 1–6 per X, 19–24 per O) e falle uscire per primo secondo le regole ufficiali!',
        steps: [
            { title: 'Apertura Ufficiale', text: 'A inizio partita entrambi lanciano 1 dado: chi fa il numero più alto inizia subito usando entrambi i dadi!' },
            { title: 'Obbligo Dadi & Doppi', text: 'Devi giocare il massimo numero di dadi possibili (4 mosse sui doppi). Se solo 1 dado è giocabile, è obbligatorio usare il dado più alto.' },
            { title: 'Barra & Cattura Blot', text: 'Atterrare su una singola pedina nemica la manda sulla Barra: dovrà rientrare nella casa avversaria prima di muovere altro.' },
            { title: 'Porta Fuori, Gammon & Backgammon', text: 'Con tutte le 15 pedine in Casa puoi fare «Porta Fuori»: se l\'avversario non ha portato fuori alcuna pedina vinci per GAMMON (×2) o BACKGAMMON (×3)!' }
        ],
        tip: 'Chiudi punte consecutive (almeno 2 pedine per punta) per creare una barriera invalicabile e usa Annulla se vuoi rivedere una mossa del turno!',
        variants: 'Supporta modalità VS Bot, 2 Giocatori Locale, Online e variante Inversa.'
    },
    domino: {
        title: 'CHAIN (Domino)',
        goal: 'Raggiungi per primo 250 punti tra più round secondo le regole ufficiali All-Fives con Spinner a 4 vie!',
        steps: [
            { title: 'Doppio più alto & Spinner 4 Vie', text: 'Inizia chi ha il doppio più alto: il primo doppio giocato è lo Spinner e, collegati entrambi i lati, apre anche i rami Nord e Sud!' },
            { title: 'In linea o a 90°', text: 'Tocca una tessera per attaccarla in linea, a 90°, oppure sui rami Nord/Sud dello Spinner.' },
            { title: 'Multipli di 5 (Tutte le Estremità)', text: 'Ogni volta che la somma di tutte le estremità aperte è multiplo di 5 (5, 10, 15, 20...), guadagni subito quei punti!' },
            { title: 'Fine Round & 250 Punti', text: 'Quando finisci le tessere, incassi la somma dei punti rimasti in mano all\'avversario e parte un nuovo round fino a 250 punti!' }
        ],
        tip: 'Sfrutta i rami Nord e Sud dello Spinner per creare combinazioni da +15 o +20 punti in un colpo solo!',
        variants: 'Supporta modalità Inversa e passaggio schermo protetto in Locale 2G.'
    },
    mancala: {
        title: 'ORBIT (Mancala)',
        goal: 'Accumula più semi dell\'avversario nel tuo Mancala (la buca grande al tuo lato) prima che un lato si svuoti.',
        steps: [
            { title: 'Semina antioraria', text: 'Tocca una delle tue 6 buche non vuote: i semi vengono distribuiti 1 per buca in senso antiorario, saltando il Mancala nemico.' },
            { title: 'Turno Extra', text: 'Se l\'ultimo seme della tua mossa cade esattamente nel tuo Mancala, giochi subito un altro turno!' },
            { title: 'Cattura Opposta', text: 'Se l\'ultimo seme cade in una tua buca vuota e la buca opposta contiene semi, li catturi tutti nel tuo Mancala!' },
            { title: 'Fine Partita', text: 'Quando un giocatore svuota tutte le sue 6 buche, l\'altro raccoglie i semi rimasti sul suo lato e vince chi ha il totale maggiore.' }
        ],
        tip: 'Cerca di concatenare più Turni Extra consecutivi partendo dalle buche più vicine al tuo Mancala!',
        variants: 'Supporta modalità Inversa (chi raccoglie meno semi vince).'
    },
    yahtzee: {
        title: 'DICE (Yahtzee)',
        goal: 'Ottieni il punteggio più alto completando tutte le 13 categorie secondo le regole ufficiali Hasbro (inclusi Yahtzee Bonus +100 e Joker)!',
        steps: [
            { title: 'Fino a 3 lanci', text: 'Tocca «Lancia Dadi» per il primo lancio; poi hai altri 2 rilanci opzionali bloccando i dadi che vuoi tenere.' },
            { title: 'Scheda Unica X | O', text: 'La scheda mostra live i punteggi di entrambi i giocatori e l\'anteprima dei punti di ogni categoria libera.' },
            { title: 'Bonus Superiore +35', text: 'Raggiungi almeno 63 punti nelle categorie 1–6 per sbloccare subito il Bonus Superiore da +35 punti!' },
            { title: 'Yahtzee Bonus +100 & Joker', text: 'Ogni Yahtzee extra dopo i 50 pt vale +100 Bonus! Con la regola Joker, se la categoria superiore corrispondente è già piena, puoi segnare Full (25), Scala Piccola (30) o Grande (40)!' }
        ],
        tip: 'Punta sempre a fare almeno 3 dadi per 4, 5 e 6 per centrare il Bonus +35, e tieni d\'occhio i possibili Yahtzee Bonus da +100!',
        variants: 'Supporta modalità Inversa (vince il punteggio più basso).'
    },
    briscola: {
        title: 'BRISK (Briscola)',
        goal: 'Totalizza almeno 61 punti su 120 con il mazzo tradizionale da 40 carte italiane (Denari, Coppe, Spade, Bastoni).',
        steps: [
            { title: 'Valori e Gerarchia', text: 'Asso (11 pt) > Tre (10 pt) > Re (4 pt) > Cavallo (3 pt) > Fante (2 pt) > 7, 6, 5, 4, 2 (0 pt).' },
            { title: 'Nessun obbligo di seme', text: 'Puoi giocare qualsiasi carta tu abbia in mano. Vince la carta più alta del seme di apertura, oppure la Briscola più alta!' },
            { title: 'Pesca e Briscola scoperta', text: 'Chi vince la mano raccoglie i punti, pesca per primo e apre la mano successiva. La Briscola scoperta sotto il mazzo viene pescata per ultima!' }
        ],
        tip: 'Non sprecare Briscole alte su mani da 0 punti: conservale per catturare Assi (11) e Tre (10) dell\'avversario!',
        variants: 'Supporta modalità Inversa (vince chi fa meno punti).'
    },
    scopa: {
        title: 'SWEEP (Scopa)',
        goal: 'Raggiungi per primo 11 punti su una o più smazzate conquistando Scope, Carte, Denari, Settebello e Primiera!',
        steps: [
            { title: 'Presa Singola Obbligatoria', text: 'Se sul tavolo c\'è una carta dello stesso valore di quella giocata, sei obbligato a prendere la carta singola (non una somma). Altrimenti puoi prendere qualsiasi combinazione di carte la cui somma eguagli la tua carta!' },
            { title: 'Scopa (+1 pt)', text: 'Se la tua presa svuota completamente il tavolo fai Scopa (+1 pt)! Regola ufficiale: sull\'ultimissima carta della smazzata non vale Scopa.' },
            { title: 'I 4 Punti di Mazzo', text: 'Carte (>20 = +1), Denari (>5 = +1), Settebello 7 di Denari (+1), e Primiera ufficiale (7=21, 6=18, A=16, 5=15, 4=14, 3=13, 2=12, Figure=10 per ciascun seme).' }
        ],
        tip: 'Evita di calare carte che portano la somma sul tavolo a 10 o meno, o regalerai una Scopa facile all\'avversario!',
        variants: 'Supporta VS Bot, 2 Giocatori Locale, Online e modalità Inversa.'
    },
    uno: {
        title: 'UNO-X (UNO)',
        goal: 'Svuota per primo la tua mano partendo da 7 carte con il mazzo ufficiale da 108 carte!',
        steps: [
            { title: 'Abbina Colore o Simbolo', text: 'Gioca una carta dello stesso colore o stesso numero/simbolo della carta in cima agli scarti, oppure un Jolly (Cambio Colore o +4).' },
            { title: 'Carte Azione 1v1', text: 'In 2 giocatori sia Salta (⊘) sia Inverti (⇄) fanno saltare il turno avversario (turno extra!). +2 e +4 fanno pescare 2 o 4 carte all\'avversario e gli fanno perdere il turno.' },
            { title: 'Grida UNO!', text: 'Quando stai per rimanere con 1 sola carta premi il pulsante «GRIDA UNO!» prima di giocarla, altrimenti subirai la penalità ufficiale di +2 carte!' }
        ],
        tip: 'Tieni i Jolly per cambiare verso il colore che hai più numeroso in mano e usa Inverti/+2 in sequenza!',
        variants: 'Supporta VS Bot a 4 giocatori, Online fino a 4 giocatori e modalità Inversa.'
    },
    blackjack: {
        title: '21X (Blackjack 21)',
        goal: 'Batti il Banco avvicinandoti il più possibile a 21 senza superare il limite, su una sfida a 5 mani con 1.000 fiches iniziali!',
        steps: [
            { title: 'Valori e Blackjack 3:2', text: '2–10 valgono il numero, Figure (J/Q/K) = 10, Asso = 11 o 1. Asso + 10 sulle prime 2 carte è Blackjack Naturale e paga 3:2!' },
            { title: 'Azioni Casinò Ufficiali', text: 'Scegli Carta (Hit), Stai (Stand), Raddoppia (×2 puntata + 1 sola carta), Dividi (Split su coppia) o Assicurazione (2:1 se il Banco mostra Asso).' },
            { title: 'Regola del Banco (S17)', text: 'Il Banco scopre la sua seconda carta e deve pescare fino a 16, fermandosi obbligatoriamente su tutti i 17.' }
        ],
        tip: 'Quando il Banco mostra 4, 5 o 6, fermati anche con 12–16: il Banco ha altissima probabilità di sballare!',
        variants: 'Giocabile vs Banco (VS Bot) oppure in Duello Fiches X vs O (Locale 2G e Online).'
    },
    quarto: {
        title: 'PRISM (Quarto!)',
        goal: 'Allinea 4 pezzi sulla griglia 4×4 che condividano almeno 1 dei 4 attributi ufficiali Gigamic!',
        steps: [
            { title: '16 Pezzi × 4 Attributi', text: 'Ogni pezzo possiede 4 caratteristiche binarie: Colore (Ciano / Fuchsia), Forma (Tondo / Quadrato), Taglia (Piccolo / Grande a doppio bordo) e Centro (Pieno / Forato).' },
            { title: 'Chi piazza non sceglie!', text: 'Al tuo turno piazzi il pezzo scelto per te dall\'avversario, e subito dopo scegli dalla riserva quale pezzo dovrà piazzare il rivale!' },
            { title: 'Vittoria QUARTO!', text: 'Basta 1 solo attributo comune tra 4 pezzi in riga, colonna o diagonale (es. 4 pezzi tutti Forati, anche se di forme e colori diversi) per vincere all\'istante!' },
            { title: 'Regola Avanzata Quadrati 2×2', text: 'Attivando la variante ufficiale Quadrati 2×2, anche 4 pezzi disposti in un quadrato 2×2 adiacente con 1 attributo comune fanno Quarto!' }
        ],
        tip: 'Prima di consegnare un pezzo, controlla tutte le linee con già 3 pezzi affini per non servire un Quarto su un piatto d\'argento!',
        variants: 'Supporta Regola Avanzata Ufficiale Quadrati 2×2 e modalità Inversa.'
    },
    dots: {
        title: 'LINK (Punti e Linee)',
        goal: 'Conquista il maggior numero di quadrati sulla matrice 6×6 puntini (25 quadrati totali)!',
        steps: [
            { title: 'Traccia 1 Segmento', text: 'Tocca lo spazio orizzontale o verticale tra due puntini adiacenti per accendere un segmento neon.' },
            { title: 'Chiusura = Turno Extra Obbligatorio', text: 'Se il tuo segmento chiude il 4° lato di uno o due quadrati, li conquisti (+1 punto ciascuno) e DEVI giocare subito un altro segmento!' },
            { title: 'Evita il Terzo Lato', text: 'Aggiungere il 3° lato a un quadrato permette all\'avversario di chiuderlo al turno successivo: cerca mosse sicure finché possibile.' },
            { title: 'Arte del Double-Cross', text: 'Nelle lunghe catene finali, cedere gli ultimi 2 quadrati di una catena ti permette di costringere l\'avversario ad aprirti la catena successiva!' }
        ],
        tip: 'Conta sempre la lunghezza delle catene: sacrificare una catena corta da 1–2 quadrati per incassarne una da 6 è la chiave della vittoria!',
        variants: 'Supporta Buchi Neri (−1 punto sulla cella anomala) e modalità Inversa (Nimstring).'
    },
    mastermind: {
        title: 'CIPHER (Mastermind)',
        goal: 'Decifra il tuo codice segreto di 4 gemme neon in meno tentativi dell\'avversario (max 8 tentativi)!',
        steps: [
            { title: 'Componi 4 Gemme', text: 'Tocca i colori in basso per riempire i 4 slot e premi «Verifica Codice». Per regola ufficiale Invicta, di base lo stesso colore può ripetersi più volte!' },
            { title: 'Pioli Oro (●) e Bianchi (○)', text: 'Ogni Piolo Oro (●) indica 1 colore giusto nella posizione esatta; ogni Piolo Bianco (○) indica 1 colore presente nel codice ma in posizione errata.' },
            { title: 'Ordine degli Indizi', text: 'Proprio come nel gioco originale, la posizione dei pioli Oro/Bianchi NON corrisponde all\'ordine degli slot del tentativo!' },
            { title: 'Turno di Pareggio Ufficiale', text: 'Se il primo giocatore indovina al tentativo N, il secondo giocatore ha diritto al suo tentativo N per pareggiare la sfida!' }
        ],
        tip: 'Inizia testando 2 o 3 colori distinti (es. A-A-B-B) per restringere rapidamente lo spazio delle combinazioni possibili!',
        variants: 'Supporta Senza Doppi, Super 8 Colori, modalità Inversa e scelta codice segreto personalizzato in Locale 2G.'
    },
    quoridor: {
        title: 'GRID (Quoridor)',
        goal: 'Porta la tua pedina su qualsiasi casella del lato opposto della griglia 9×9 prima dell\'avversario!',
        steps: [
            { title: 'Muovi Pedina o Piazza Muro', text: 'A ogni turno scegli una sola azione: muovere la tua pedina di 1 casella ortogonale oppure piazzare 1 dei tuoi 10 muri (lunghi 2 caselle).' },
            { title: 'Come Piazzare un Muro', text: 'Scegli Orizzontale o Verticale, tocca uno snodo tra 4 caselle per vedere l\'anteprima luminosa del muro e tocca «✓ Piazza» (o tocca di nuovo lo snodo).' },
            { title: 'Divieto di Chiusura Totale', text: 'Regola fondamentale Gigamic: puoi allungare il percorso del rivale quanto vuoi, ma è vietato bloccare TUTTE le vie verso la sua meta!' },
            { title: 'Salto Faccia a Faccia', text: 'Quando le due pedine si trovano adiacenti senza muro in mezzo, puoi scavalcare l\'avversario (e saltare in diagonale se dietro di lui c\'è un muro o il bordo)!' }
        ],
        tip: 'Non sprecare tutti i muri nei primi turni: conserva almeno 2–3 barriere per chiudere le scorciatoie finali dell\'avversario!',
        variants: 'Supporta Buchi Neri centrali (2 ostacoli fissi) e Abilità Sfonda-Muro.'
    },
    chess: {
        title: 'CHECK 64 (Scacchi)',
        goal: 'Dai Scacco Matto al Re avversario seguendo tutte le regole ufficiali FIDE!',
        steps: [
            { title: 'Selezione & Indicatori', text: 'Tocca un tuo pezzo per vedere i punti verdi delle mosse legali e gli anelli delle catture possibili, proprio come su Chess.com.' },
            { title: 'Mosse Speciali FIDE', text: 'Sono inclusi Arrocco corto/lungo, cattura En Passant e Promozione del Pedone (scegliendo tra Regina, Torre, Alfiere o Cavallo).' },
            { title: 'Regole di Patta', text: 'Stallo, materiale insufficiente, 50 mosse senza catture/spinte o triplice ripetizione della posizione terminano automaticamente in Patta.' }
        ],
        tip: 'Controlla le 4 case centrali fin dalle prime mosse e metti il Re al sicuro con l\'arrocco!',
        variants: 'Supporta Scacchi 960 (Fischer Random) e modalità tattica Senza Regine.'
    },
    sudoku: {
        title: 'MATRIX (Sudoku)',
        goal: 'Completa tutta la griglia 9×9 inserendo i numeri da 1 a 9 senza ripetizioni in righe, colonne o riquadri 3×3!',
        steps: [
            { title: 'Inserimento Rapido', text: 'Tocca una casella vuota per evidenziare riga, colonna, riquadro 3×3 e tutte le cifre uguali, poi scegli un numero da 1 a 9.' },
            { title: 'Note Matita (✏️)', text: 'Attiva «Note: ON» per annotare i candidati in mini-griglia 3×3 dentro la casella. Quando confermi un numero, le note in conflitto spariscono automaticamente!' },
            { title: 'Auto-Note & Errori', text: 'Usa «✨ Auto-Note» per calcolare i candidati validi e presta attenzione al limite di 3 errori (disattivabile con la variante Zen).' }
        ],
        tip: 'Inizia cercando i numeri che compaiono già più volte sulla griglia e usa le Note Matita nei riquadri 3×3 più affollati!',
        variants: 'Gioco 100% Single Player con 4 livelli di difficoltà: Facile, Media, Difficile ed Estrema (22 indizi).'
    },
    matrixkiller: {
        title: 'MATRIX KILLER (Sudoku Killer)',
        goal: 'Risolvi la griglia 9×9 rispettando le regole del Sudoku e la somma esatta di ogni gabbia tratteggiata!',
        steps: [
            { title: 'Gabbie a Somma', text: 'Ogni area tratteggiata mostra la somma totale nell\'angolo in alto a sinistra. Nessuna cifra può ripetersi nella stessa gabbia!' },
            { title: 'Note & Auto-Note', text: 'Usa «Note: ON» per segnare i candidati e «✨ Auto-Note» per calcolare in automatico i numeri compatibili con righe, colonne, box e somma gabbia.' },
            { title: 'Regola del 45', text: 'Ogni riga, colonna e riquadro 3×3 somma sempre a 45: usa le gabbie che sbordano per dedurre le cifre mancanti!' }
        ],
        tip: 'Parti dalle gabbie più piccole (somma 3 = {1,2}, somma 4 = {1,3}, somma 17 = {8,9}) e dalle gabbie quasi chiuse dentro un riquadro 3×3.',
        variants: 'Gioco 100% Single Player con 4 livelli di difficoltà: Facile, Media, Difficile ed Estrema.'
    },
    crown: {
        title: 'CROWN (Queens)',
        goal: 'Piazza 1 Corona (♛) in ogni riga, colonna e regione colorata senza che due corone si tocchino!',
        steps: [
            { title: 'Tap a 3 Stati', text: 'Tocca una casella per inserire «×» (esclusa), tocca ancora per piazzare «♛» (Corona), tocca di nuovo per svuotare.' },
            { title: 'Nessun Contatto', text: 'Due corone non possono trovarsi sulla stessa riga, colonna o regione colorata, né toccarsi ortogonalmente o in diagonale.' },
            { title: 'Auto-× Intelligente', text: 'Con «⚡ Auto-×» attivo, ogni volta che piazzi una Corona vengono escluse in automatico tutte le caselle incompatibili.' }
        ],
        tip: 'Cerca le regioni colorate più piccole o che occupano una sola riga/colonna: ti permettono di escludere subito intere righe o colonne!',
        variants: 'Gioco 100% Single Player con griglie da 6×6 (Facile) fino a 9×9 (Estrema).'
    },
    lexis: {
        title: 'LEXIS (Parola Segreta)',
        goal: 'Scopri la parola italiana segreta di 5 lettere prima di finire i tentativi!',
        steps: [
            { title: 'Colori Indizio', text: 'Verde = lettera esatta al posto giusto. Giallo = lettera presente ma altrove. Grigio = assente.' },
            { title: 'Difficoltà', text: 'Facile offre 7 tentativi e una lettera svelata; Difficile/Estrema attivano i vincoli sugli indizi trovati.' }
        ],
        tip: 'Inizia con parole ricche di vocali (es. AMORE, PIANO, CUORE) per scoprire subito le lettere chiave!',
        variants: 'Gioco 100% Single Player con 4 livelli di difficoltà.'
    },
    viper: {
        title: 'VIPER (Snake Arcade)',
        goal: 'Raccogli le sfere energetiche per allungare Viper e raggiungere il punteggio target!',
        steps: [
            { title: 'Controlli Fluidi', text: 'Fai swipe in qualsiasi punto dello schermo oppure usa i pulsanti direzionali sotto il campo.' },
            { title: 'Sfere Bonus', text: 'Le sfere oro temporanee valgono +30 punti! Attenzione agli ostacoli rossi in Difficile/Estrema.' }
        ],
        tip: 'Usa le curve ampie lungo i bordi per non intrappolarti con la tua stessa coda.',
        variants: 'Gioco 100% Single Player con velocità e ostacoli scalati su 4 difficoltà.'
    },
    spark: {
        title: 'SPARK (Match-3)',
        goal: 'Allinea 3 o più gemme uguali per creare reazioni a catena e superare il punteggio obiettivo!',
        steps: [
            { title: 'Scambio Rapido', text: 'Trascina una gemma verso una adiacente oppure tocca due gemme vicine.' },
            { title: 'Gemme Speciali', text: '4 in fila = Laser riga/colonna • L/T = Bomba 3×3 • 5 in fila = Prisma stella.' }
        ],
        tip: 'Cerca sempre gli abbinamenti in basso sulla griglia: generano cascate e combo automatiche!',
        variants: 'Gioco 100% Single Player con mosse e obiettivo scalati su 4 difficoltà.'
    },
    breaker: {
        title: 'BREAKER (Brick Breaker)',
        goal: 'Fai rimbalzare la palla sulla barra per distruggere tutti i mattoncini neon!',
        steps: [
            { title: 'Controllo Barra', text: 'Trascina il dito direttamente sul campo di gioco per spostare la barra con precisione.' },
            { title: 'Power-Up', text: 'Prendi le sfere W (Barra Larga), M (Multi-Palla) e + (+100 punti) che cadono dai mattoni!' }
        ],
        tip: 'Colpisci la palla con i bordi della barra per angoli più stretti e raggiungere sopra i mattoni corazzati.',
        variants: 'Gioco 100% Single Player con righe corazzate e velocità scalate su 4 difficoltà.'
    },
    hexon: {
        title: 'HEXON (Hex 9×9)',
        goal: 'Collega i due lati opposti del tuo colore (Alto↔Basso per X, Sinistra↔Destra per O) con una catena continua di esagoni!',
        steps: [
            { title: 'Connessione Continua', text: 'Due esagoni sono collegati se condividono un lato. In HEXON non esistono pareggi!' },
            { title: 'Ponti Tattici', text: 'Piazza le pedine lasciando un esagono di scarto diagonale con due possibili collegamenti: l\'avversario non potrà bloccarli entrambi.' }
        ],
        tip: 'Controlla il centro della scacchiera nelle prime mosse e usa i ponti virtuali per avanzare senza farti tagliare!',
        variants: 'Supporta modalità VS Bot (Facile/Media/Difficile), 2 Giocatori Locale e Online!'
    },
    tetrix: {
        title: 'TETRIX (Block Puzzle)',
        goal: 'Allinea e incastra i tetramini neon per completare righe orizzontali e battere il tuo record!',
        steps: [
            { title: 'Swipe & Pulsanti', text: 'Fai swipe a sinistra/destra per spostare, tocca il campo per ruotare e swipe verso il basso (o ⏬) per l\'Hard Drop istantaneo!' },
            { title: 'Combo TETRIX', text: 'Conserva lo spazio per il pezzo lungo (I) e completa 4 righe insieme per ottenere il bonus massimo!' }
        ],
        tip: 'Tieni d\'occhio l\'ombra Ghost sul fondo per piazzare i blocchi con precisione millimetrica anche ad alta velocità.',
        variants: 'Gioco 100% Single Player con sistema ufficiale 7-Bag e livelli progressivi.'
    },
    trio: {
        title: 'TRIO (Tressette)',
        goal: 'Vinci le prese rispondendo sempre al seme di guida e raggiungi per primo 11 punti!',
        steps: [
            { title: 'Obbligo di Seme', text: 'A differenza della Briscola, non esiste briscola: devi giocare una carta dello stesso seme del primo giocatore se ne possiedi.' },
            { title: 'Ordine e Punti', text: 'La carta più forte è il 3, poi 2, Asso, Re, Cavallo, Fante e 7..4. L\'Asso vale 1 punto, le figure e 2/3 valgono 1/3 di punto.' }
        ],
        tip: 'Usa le carte basse per passare la mano e conserva i 3 e gli Assi per catturare i punti avversari e l\'ultima presa (+1)!',
        variants: 'Supporta VS Bot (con regola O rosa per secondo), 2 Giocatori Locale, Online e variante Inversa.'
    },
    clon: {
        title: 'CLON (Solitario Klondike)',
        goal: 'Ordina tutte le 52 carte nelle 4 Fondazioni dall\'Asso al Re!',
        steps: [
            { title: 'Tap Intelligente', text: 'Tocca una carta scoperta per inviarla subito alla Fondazione o alla colonna migliore. Un secondo tap o il Re libera gli spazi vuoti.' },
            { title: 'Pesca 1 o 3', text: 'Facile/Media pescano 1 carta alla volta; Difficile/Estrema usano la modalità classica Pesca 3.' }
        ],
        tip: 'Scopri prima le carte coperte nelle colonne più lunghe e usa Auto-Completa appena tutto il tableau è scoperto!',
        variants: 'Gioco 100% Solitario con Undo illimitato e conteggio record.'
    },
    mill: {
        title: 'MILL (Mulino / Filetto)',
        goal: 'Forma tris (Mulini) per rimuovere le pedine avversarie finché gliene restano solo 2 o non può muoversi!',
        steps: [
            { title: 'Piazzamento e Movimento', text: 'Piazza le 9 pedine sui nodi liberi, poi spostale lungo le linee adiacenti. Con sole 3 pedine puoi volare ovunque!' },
            { title: 'Cattura', text: 'Ogni volta che chiudi una fila di 3 puoi eliminare una pedina avversaria che non faccia parte di un Mulino attivo.' }
        ],
        tip: 'Controlla i nodi con 4 collegamenti (punti medi dei quadrati): permettono di creare doppi mulini letali!',
        variants: 'Supporta VS Bot (con regola O rosa per secondo), 2 Giocatori Locale e Online.'
    },
    mines: {
        title: 'MINES (Campo Minato)',
        goal: 'Rivela tutte le caselle prive di mine nel minor tempo possibile!',
        steps: [
            { title: 'Prima Mossa Sicura', text: 'Le mine vengono generate solo dopo il primo tap, garantendo un\'area iniziale sempre libera.' },
            { title: 'Bandiere e Chording', text: 'Usa il pulsante Bandiera (o pressione lunga) per marcare le mine. Tocca un numero già coperto dalle sue bandiere per aprire i vicini!' }
        ],
        tip: 'Scegli Facile (8×8), Media (9×9), Difficile (10×12) o Estrema (10×14) per sfidare il tuo tempo record.',
        variants: 'Gioco 100% Solitario con cronometro live e cascade 3D.'
    }
};

// =========================================================================
// PERSISTENT STATS & PROFILE
// =========================================================================
export const appStats = (() => {
    try { return JSON.parse(localStorage.getItem('tris2_stats')) || {}; } catch (e) { return {}; }
})();

export function normalizeStats() {
    if (!appStats.played) appStats.played = { local: 0, pc: 0, online: 0, campaign: 0 };
    if (!appStats.results) appStats.results = { wins: 0, losses: 0, draws: 0 };
    if (appStats.elo === undefined) appStats.elo = 0;
    if (!appStats.eloByGame || typeof appStats.eloByGame !== 'object') appStats.eloByGame = {};
    if (appStats.campaignProgress === undefined) appStats.campaignProgress = 0;
    if (appStats.bestSurvivalStreak === undefined) appStats.bestSurvivalStreak = 0;
    if (!Array.isArray(appStats.puzzlesSolved)) appStats.puzzlesSolved = [];
    if (!appStats.dailyPuzzleDate) appStats.dailyPuzzleDate = '';
    if (!Array.isArray(appStats.achievements)) appStats.achievements = [];
    const validAchIds = new Set(ACHIEVEMENTS.map(a => a.id));
    appStats.achievements = appStats.achievements.filter(id => validAchIds.has(id));
    if (appStats.onlineMatches === undefined) appStats.onlineMatches = 0;
    if (appStats.nickname === undefined) appStats.nickname = localStorage.getItem('ua_nickname') || '';
    if (!appStats.arcade) appStats.arcade = {};
    ALL_ARCADE_GAMES.forEach(g => {
        if (!appStats.arcade[g]) {
            if (g === 'game2048') appStats.arcade[g] = { bestScore: 0, maxTile: 0, played: 0, wins: 0, losses: 0 };
            else if (g === 'memory') appStats.arcade[g] = { wins: 0, losses: 0, bestMoves: 0, played: 0 };
            else appStats.arcade[g] = { wins: 0, losses: 0, draws: 0, played: 0 };
        }
        const s = appStats.arcade[g];
        if (s.storyProgress === undefined) s.storyProgress = 0;
        if (s.bestSurvivalStreak === undefined) s.bestSurvivalStreak = 0;
        if (s.onlinePlayed === undefined) s.onlinePlayed = 0;
        if (!Array.isArray(s.puzzlesSolved)) s.puzzlesSolved = [];
        if (!s.dailyDate) s.dailyDate = '';
    });

    // Ogni gioco parte NON CLASSIFICATO (0) finché non si completa la prima partita classificata
    ALL_GAME_IDS.forEach(g => {
        const raw = appStats.eloByGame[g];
        const hasActivity = g === 'tris'
            ? ((appStats.results.wins || 0) + (appStats.results.losses || 0) + (appStats.results.draws || 0) + (appStats.played.online || 0)) > 0
            : ((appStats.arcade[g].wins || 0) + (appStats.arcade[g].losses || 0) + (appStats.arcade[g].draws || 0) + (appStats.arcade[g].onlinePlayed || 0)) > 0;
        if (typeof raw !== 'number' || Number.isNaN(raw) || raw <= 0) {
            appStats.eloByGame[g] = 0;
        } else if (raw === 1200 && !hasActivity) {
            appStats.eloByGame[g] = 0;
        } else {
            appStats.eloByGame[g] = Math.max(0, Math.min(5000, Math.round(raw)));
        }
    });
    appStats.elo = Math.max(0, ...ALL_GAME_IDS.map(k => appStats.eloByGame[k] || 0));
}
normalizeStats();

export function getGameElo(gameId) {
    const g = ALL_GAME_IDS.includes(gameId) ? gameId : 'tris';
    if (!appStats.eloByGame) normalizeStats();
    const val = appStats.eloByGame[g];
    return typeof val === 'number' && !Number.isNaN(val) && val > 0 ? Math.round(val) : 0;
}

export function setGameElo(gameId, value) {
    const g = ALL_GAME_IDS.includes(gameId) ? gameId : 'tris';
    if (!appStats.eloByGame) normalizeStats();
    const clamped = Math.max(0, Math.min(5000, Math.round(value)));
    appStats.eloByGame[g] = clamped;
    appStats.elo = Math.max(0, ...ALL_GAME_IDS.map(k => appStats.eloByGame[k] || 0));
    return clamped;
}

export function applyOnlineMatchElo(gameId, oppElo, wonFlag) {
    const cur = getGameElo(gameId);
    const refOpp = oppElo && oppElo > 0 ? oppElo : 1000;
    if (cur <= 0) {
        // Prima partita classificata: piazzamento iniziale in base all'esito
        let initial = refOpp;
        if (wonFlag === true) initial = Math.max(950, Math.min(1300, refOpp + 100));
        else if (wonFlag === false) initial = Math.max(700, Math.min(1000, refOpp - 150));
        else initial = Math.max(850, Math.min(1150, refOpp));
        const total = setGameElo(gameId, initial);
        return { placed: true, change: total, total };
    }
    const change = calculateEloChange(cur, refOpp, wonFlag);
    const total = setGameElo(gameId, Math.max(100, cur + change));
    return { placed: false, change: total - cur, total };
}

export function applyHardAiMatchElo(gameId, wonFlag) {
    const cur = getGameElo(gameId);
    if (cur <= 0) {
        // Prima partita vs IA Difficile: piazzamento iniziale (vinta 1050, pari 950, persa 850)
        const initial = wonFlag === true ? 1050 : (wonFlag === false ? 850 : 950);
        const total = setGameElo(gameId, initial);
        return { placed: true, change: total, total };
    }
    if (wonFlag === true) {
        const gain = Math.max(5, calculateEloChange(cur, 1600, true));
        const total = setGameElo(gameId, cur + gain);
        return { placed: false, change: total - cur, total };
    }
    return { placed: false, change: 0, total: cur };
}

export function getPlayerName(fbUser = null) {
    const nick = (appStats.nickname || localStorage.getItem('ua_nickname') || '').trim();
    if (nick) return nick;
    if (fbUser && !fbUser.isAnonymous && fbUser.displayName) return fbUser.displayName;
    return 'Giocatore';
}

export function setPlayerNickname(nick) {
    const clean = String(nick || '').trim().slice(0, 22);
    appStats.nickname = clean;
    try { localStorage.setItem('ua_nickname', clean); } catch (e) {}
    saveStats();
}

export let lastUnlockedTrophies = [];
export function resetLastUnlockedTrophies() { lastUnlockedTrophies = []; }

export function checkAchievements() {
    if (!Array.isArray(appStats.achievements)) appStats.achievements = [];
    const validAchIds = new Set(ACHIEVEMENTS.map(a => a.id));
    appStats.achievements = appStats.achievements.filter(id => validAchIds.has(id));
    const newlyUnlocked = [];
    for (const [gameId, list] of Object.entries(GAME_ACHIEVEMENTS)) {
        const gameShort = GAME_CATALOG[gameId] ? GAME_CATALOG[gameId].short : gameId;
        list.forEach(ach => {
            if (!appStats.achievements.includes(ach.id)) {
                try {
                    if (ach.check(appStats)) {
                        appStats.achievements.push(ach.id);
                        newlyUnlocked.push({ ...ach, gameShort });
                    }
                } catch (e) {}
            }
        });
    }
    if (newlyUnlocked.length > 0) {
        lastUnlockedTrophies = [...lastUnlockedTrophies, ...newlyUnlocked];
    }
    if (newlyUnlocked.length > 0 && typeof AppCallbacks.onAchievementUnlocked === 'function') {
        newlyUnlocked.forEach((ach, idx) => {
            setTimeout(() => AppCallbacks.onAchievementUnlocked(ach), 950 + idx * 2400);
        });
    }
    return newlyUnlocked;
}

export function saveStats() {
    checkAchievements();
    try { localStorage.setItem('tris2_stats', JSON.stringify(appStats)); } catch (e) {}
    if (typeof AppCallbacks.onStatsSaved === 'function') AppCallbacks.onStatsSaved();
}

// =========================================================================
// AUTO-SAVE / RESUME LOCAL MATCH
// =========================================================================
const RESUME_PREFIX = 'ua_resume_';

export function saveLocalSession(gameId, payload) {
    try {
        localStorage.setItem(RESUME_PREFIX + gameId, JSON.stringify({ ...payload, savedAt: Date.now() }));
    } catch (e) {}
}

export function loadLocalSession(gameId) {
    try {
        const raw = localStorage.getItem(RESUME_PREFIX + gameId);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        // Expire stale saves after 7 days
        if (!parsed || (Date.now() - (parsed.savedAt || 0) > 7 * 86400000)) {
            localStorage.removeItem(RESUME_PREFIX + gameId);
            return null;
        }
        return parsed;
    } catch (e) {
        return null;
    }
}

export function clearLocalSession(gameId) {
    try { localStorage.removeItem(RESUME_PREFIX + gameId); } catch (e) {}
}

// =========================================================================
// PREFERITI HUB, ULTIMI GIOCATI, CRONOLOGIA PARTITE & MISSIONI GIORNALIERE
// =========================================================================
const EXTRAS_KEY = 'ua_user_extras_v1';

export const userExtras = (() => {
    try {
        const parsed = JSON.parse(localStorage.getItem(EXTRAS_KEY)) || {};
        return {
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
            recentGames: Array.isArray(parsed.recentGames) ? parsed.recentGames : [],
            matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
            dailyMissions: parsed.dailyMissions && typeof parsed.dailyMissions === 'object' ? parsed.dailyMissions : { date: '', items: [] }
        };
    } catch (e) {
        return { favorites: [], recentGames: [], matchHistory: [], dailyMissions: { date: '', items: [] } };
    }
})();

export function saveUserExtras() {
    try { localStorage.setItem(EXTRAS_KEY, JSON.stringify(userExtras)); } catch (e) {}
}

export function isFavoriteGame(gameId) {
    return userExtras.favorites.includes(gameId);
}

export function toggleFavoriteGame(gameId) {
    const idx = userExtras.favorites.indexOf(gameId);
    if (idx >= 0) userExtras.favorites.splice(idx, 1);
    else userExtras.favorites.unshift(gameId);
    saveUserExtras();
    return idx < 0;
}

export function recordRecentGame(gameId) {
    if (!GAME_CATALOG[gameId]) return;
    userExtras.recentGames = [gameId, ...userExtras.recentGames.filter(g => g !== gameId)].slice(0, 12);
    saveUserExtras();
}

export function recordMatchHistory(entry) {
    const clean = {
        game: entry.game || 'tris',
        mode: entry.mode || 'pc',
        result: entry.result || 'D', // 'W' | 'L' | 'D'
        eloDelta: typeof entry.eloDelta === 'number' ? entry.eloDelta : null,
        durationSec: Math.max(1, Math.round(entry.durationSec || 0)),
        moves: Math.max(0, Math.round(entry.moves || 0)),
        ts: Date.now()
    };
    userExtras.matchHistory.unshift(clean);
    if (userExtras.matchHistory.length > 30) userExtras.matchHistory.length = 30;
    saveUserExtras();
}

function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getDailyMissions() {
    const key = todayKey();
    if (userExtras.dailyMissions.date === key && Array.isArray(userExtras.dailyMissions.items) && userExtras.dailyMissions.items.length === 3) {
        return userExtras.dailyMissions.items;
    }
    // Seed deterministico giornaliero per 3 missioni variegate
    let hash = 0;
    for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
    const allIds = Object.keys(GAME_CATALOG);
    const g1 = allIds[Math.abs(hash) % allIds.length];
    const g2 = allIds[Math.abs(hash * 7 + 3) % allIds.length];
    const name1 = GAME_CATALOG[g1]?.short || g1;
    const name2 = GAME_CATALOG[g2]?.short || g2;

    const items = [
        { id: 'win_specific', title: `Campione di ${name1}`, desc: `Vinci 1 partita a ${name1}`, gameId: g1, target: 1, progress: 0, done: false },
        { id: 'play_any', title: 'Maratona Arcade', desc: 'Completa 3 partite in qualsiasi gioco', gameId: null, target: 3, progress: 0, done: false },
        { id: 'try_game', title: `Esplora ${name2}`, desc: `Completa 1 partita a ${name2}`, gameId: g2, target: 1, progress: 0, done: false }
    ];
    userExtras.dailyMissions = { date: key, items };
    saveUserExtras();
    return items;
}

export function progressDailyMissions(gameId, didWin) {
    const items = getDailyMissions();
    const justCompleted = [];
    items.forEach(m => {
        if (m.done) return;
        let inc = 0;
        if (m.id === 'win_specific' && m.gameId === gameId && didWin) inc = 1;
        else if (m.id === 'play_any') inc = 1;
        else if (m.id === 'try_game' && m.gameId === gameId) inc = 1;
        if (inc > 0) {
            m.progress = Math.min(m.target, m.progress + inc);
            if (m.progress >= m.target) {
                m.done = true;
                justCompleted.push(m);
            }
        }
    });
    saveUserExtras();
    return justCompleted;
}

// =========================================================================
// RICONNESSIONE AUTOMATICA STANZA ONLINE (SOPRAVVIVE AI REFRESH PAGINA!)
// =========================================================================
const ONLINE_SESSION_KEY = 'ua_online_room_v1';

export function saveActiveOnlineRoom(code, gameType, symbol) {
    if (!code || !gameType || symbol === 'SPECTATOR') return;
    try {
        if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(ONLINE_SESSION_KEY, JSON.stringify({
                code: String(code).toUpperCase(),
                gameType,
                symbol: symbol || 'X',
                ts: Date.now()
            }));
        }
    } catch (e) {}
}

export function loadActiveOnlineRoom() {
    try {
        if (typeof sessionStorage === 'undefined') return null;
        const raw = sessionStorage.getItem(ONLINE_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.code || !/^[A-Z0-9]{5}$/.test(parsed.code)) return null;
        // Scarta sessioni più vecchie di 2 ore
        if (Date.now() - (parsed.ts || 0) > 2 * 60 * 60 * 1000) {
            sessionStorage.removeItem(ONLINE_SESSION_KEY);
            return null;
        }
        return parsed;
    } catch (e) {
        return null;
    }
}

export function clearActiveOnlineRoom() {
    try {
        if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem(ONLINE_SESSION_KEY);
        }
    } catch (e) {}
}

// =========================================================================
// REGISTRAZIONE PLUG-AND-PLAY PER NUOVI GIOCHI ("1 GIOCO = 1 MANIFEST")
// =========================================================================
export function registerArcadeGameManifest(spec) {
    if (!spec || !spec.id) return;
    const id = spec.id;
    if (id !== 'tris' && !ALL_ARCADE_GAMES.includes(id)) {
        ALL_ARCADE_GAMES.push(id);
        ALL_GAME_IDS.push(id);
        ALL_GAMES.push(id);
    }
    if (spec.catalog) GAME_CATALOG[id] = { id, ...spec.catalog };
    if (spec.meta) ARCADE_META[id] = spec.meta;
    if (spec.puzzles) ARCADE_PUZZLES[id] = spec.puzzles;
    if (spec.perks) ARCADE_PERKS_BY_GAME[id] = spec.perks;
    if (spec.tutorial) GAME_TUTORIALS[id] = spec.tutorial;
    if (spec.achievements) GAME_ACHIEVEMENTS[id] = spec.achievements;
    if (id !== 'tris' && !appStats.arcade[id]) {
        appStats.arcade[id] = {
            wins: 0, losses: 0, draws: 0, played: 0, onlinePlayed: 0,
            storyProgress: 0, bestSurvivalStreak: 0, puzzlesSolved: [], dailyDate: ''
        };
    }
}
