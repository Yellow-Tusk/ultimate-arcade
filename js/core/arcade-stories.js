// =========================================================================
// ULTIMATE ARCADE — 30-LEVEL STORYBOARDS (5 CHAPTERS × 6 MISSIONS)
// FOR ALL 20 ARCADE GAMES
// =========================================================================

function build30Levels(cfg) {
    const { guardian, chapters } = cfg;
    const allLevels = [];
    let globalIdx = 0;

    chapters.forEach((ch, chIdx) => {
        ch.levels.forEach((lvl, lIdx) => {
            globalIdx++;
            const isBoss = lIdx === 5;
            const isFinalBoss = chIdx === 4 && isBoss;
            const diff = lvl.diff || (chIdx === 0 ? (lIdx < 3 ? 'easy' : 'medium') : chIdx === 1 ? 'medium' : chIdx < 4 ? (lIdx < 3 ? 'medium' : 'hard') : 'hard');
            allLevels.push({
                id: globalIdx - 1,
                chapter: chIdx,
                title: `${globalIdx}. ${lvl.title}`,
                diff,
                isBoss,
                rules: lvl.rules || {},
                ...(lvl.targetTile ? { targetTile: lvl.targetTile } : {}),
                ...(lvl.memSize ? { memSize: lvl.memSize } : {}),
                ...(lvl.bossQueens ? { bossQueens: lvl.bossQueens } : {}),
                story: lvl.story,
                winQuote: lvl.winQuote || (isFinalBoss
                    ? `«PROTOCOLO FINALE COMPLETATO! Hai sconfitto ${guardian}!»`
                    : (isBoss ? `«Boss del Capitolo ${chIdx + 1} superato! Settore sbloccato.»` : '«Ottima manovra. Avanti al prossimo nodo.»')),
                loseQuote: lvl.loseQuote || (isBoss
                    ? `«${guardian} protegge ancora questo settore. Riprova!»`
                    : '«Analisi fallita. Ricalibra la strategia e riprova.»')
            });
        });
    });

    return {
        chapters: chapters.map((c, idx) => ({ idx, name: c.name, subtitle: c.subtitle })),
        levels: allLevels
    };
}

const RAW_STORIES = {
    connect4: {
        guardian: 'GRAV-04',
        chapters: [
            {
                name: 'Cap. 1 • Caduta Libera',
                subtitle: 'Calibrazione Gravitazionale',
                levels: [
                    { title: 'Primo Impatto', diff: 'easy', rules: {}, story: '«Benvenuto nella torre gravitazionale di GRAV. Allinea 4 nuclei per iniziare.»' },
                    { title: 'Asse Centrale', diff: 'easy', rules: {}, story: '«La colonna centrale controlla tutte le diagonali. Dimostra di saperla tenere.»' },
                    { title: 'Doppio Peso', diff: 'easy', rules: { bh: true }, story: '«Tre Buchi Neri distorcono le colonne centrali. Calcola la caduta reale.»' },
                    { title: 'Scossa Rapida', diff: 'medium', rules: { blitz: true }, story: '«Timer Blitz 10s attivo: la gravità non aspetta chi esita.»' },
                    { title: 'Specchio Inverso', diff: 'medium', rules: { inversa: true }, story: '«Protocollo Inverso: chi completa 4 in fila perde all\'istante!»' },
                    { title: 'Guardiano Orbitale', diff: 'medium', rules: { bh: true, blitz: true }, story: '«BOSS CAP. 1: Buchi Neri e Blitz 10s attivi insieme!»' }
                ]
            },
            {
                name: 'Cap. 2 • Pozzi Oscuri',
                subtitle: 'Anomalie di Massa',
                levels: [
                    { title: 'Fenditura', diff: 'easy', rules: { bh: true }, story: '«I pozzi gravitazionali deviano i tuoi dischi verso i bordi.»' },
                    { title: 'Bomba Colonna', diff: 'medium', rules: { powerups: true }, story: '«Armamento Bomba Colonna attivo: vaporizza il disco più alto quando serve.»' },
                    { title: 'Trappola Doppia', diff: 'medium', rules: { bh: true, powerups: true }, story: '«Usa la Bomba Colonna per aprire varchi tra le singolarità.»' },
                    { title: 'Caduta Inversa', diff: 'medium', rules: { inversa: true, bh: true }, story: '«Evita di chiudere 4 in fila mentre i Buchi Neri restringono lo spazio!»' },
                    { title: 'Pressione 10s', diff: 'medium', rules: { blitz: true, powerups: true }, story: '«Dieci secondi per decidere se piazzare o detonare una colonna.»' },
                    { title: 'Colosso di Massa', diff: 'hard', rules: { bh: true, powerups: true }, story: '«BOSS CAP. 2: GRAV-04 difende il pozzo con precisione chirurgica.»' }
                ]
            },
            {
                name: 'Cap. 3 • Paradosso',
                subtitle: 'Leggi Invertite',
                levels: [
                    { title: 'Antigravità', diff: 'medium', rules: { inversa: true }, story: '«Costringi GRAV-04 a chiudere la linea da 4 prima di te.»' },
                    { title: 'Paradosso Lampo', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz 10s: un attimo di distrazione e ti autodistruggi!»' },
                    { title: 'Colonne Spezzate', diff: 'medium', rules: { inversa: true, bh: true }, story: '«Meno caselle libere significano più trappole mortali.»' },
                    { title: 'Detonazione Inversa', diff: 'medium', rules: { inversa: true, powerups: true }, story: '«Distruggi una cima di colonna per cambiare il destino della partita.»' },
                    { title: 'Vortice Silente', diff: 'hard', rules: { blitz: true, bh: true }, story: '«Nessuna tregua: velocità pura tra i Buchi Neri.»' },
                    { title: 'Sentinella Specchio', diff: 'hard', rules: { inversa: true, blitz: true, bh: true }, story: '«BOSS CAP. 3: Inversa, Blitz e Buchi Neri contro IA Difficile!»' }
                ]
            },
            {
                name: 'Cap. 4 • Tempesta Ionica',
                subtitle: 'Alta Tensione',
                levels: [
                    { title: 'Scarica Verticale', diff: 'medium', rules: { powerups: true }, story: '«GRAV-04 attiva la modalità offensiva totale sulle diagonali.»' },
                    { title: 'Campo Instabile', diff: 'hard', rules: { bh: true }, story: '«Ogni colonna è contesa. Un errore cede l\'intera fila.»' },
                    { title: 'Pioggia di Dischi', diff: 'hard', rules: { blitz: true }, story: '«Blitz contro IA Difficile: anticipa due mosse avanti.»' },
                    { title: 'Sovraccarico', diff: 'hard', rules: { blitz: true, powerups: true }, story: '«Pochi secondi per turno e Bombe Colonna pronte all\'uso.»' },
                    { title: 'Singolarità Densa', diff: 'hard', rules: { bh: true, powerups: true }, story: '«Il reticolo è saturo di ostacoli. Scegli il momento esatto.»' },
                    { title: 'Signore degli Ioni', diff: 'hard', rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS CAP. 4: Tutte le contromisure di GRAV-04 al massimo!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo GRAV-04',
                subtitle: 'Collasso Finale',
                levels: [
                    { title: 'Orizzonte degli Eventi', diff: 'hard', rules: { bh: true, blitz: true }, story: '«Sei alle porte del Nucleo. La gravità schiaccia ogni esitazione.»' },
                    { title: 'Inversione Critica', diff: 'hard', rules: { inversa: true, bh: true }, story: '«Un ultimo test di sangue freddo sulle regole invertite.»' },
                    { title: 'arsenale Completo', diff: 'hard', rules: { powerups: true, blitz: true }, story: '«Velocità e demolizione tattica contro l\'élite di GRAV-04.»' },
                    { title: 'Faglia Omega', diff: 'hard', rules: { inversa: true, blitz: true, powerups: true }, story: '«Inversa + Blitz + Bomba Colonna: sopravvivi al caos!»' },
                    { title: 'Anticamera del Nucleo', diff: 'hard', rules: { bh: true, powerups: true, blitz: true }, story: '«Penultimo sigillo prima dello scontro definitivo.»' },
                    { title: 'Nucleo GRAV-04', diff: 'hard', rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS FINALE: Disattiva GRAV-04 alla massima potenza!»' }
                ]
            }
        ]
    },
    gomoku: {
        guardian: 'VECTRA-5',
        chapters: [
            {
                name: 'Cap. 1 • Il Reticolo',
                subtitle: 'Cinque Nodi',
                levels: [
                    { title: 'Primo Vettore', diff: 'easy', rules: {}, story: '«Connetti esattamente 5 simboli sul reticolo 10×10. Attento all\'Overline!»' },
                    { title: 'Diagonale Aperta', diff: 'easy', rules: {}, story: '«Le minacce diagonali sono invisibili ai distratti.»' },
                    { title: 'Faglia Nera', diff: 'easy', rules: { bh: true }, story: '«Sei Buchi Neri spezzano la plancia: costruisci attorno alle fratture.»' },
                    { title: 'Erosione (Max 8)', diff: 'medium', rules: { decay: true }, story: '«Puoi tenere solo 8 simboli attivi: il più vecchio svanisce!»' },
                    { title: 'Corsa al Vettore', diff: 'medium', rules: { blitz: true }, story: '«Timer Blitz 12s su 100 caselle: rifletti al volo.»' },
                    { title: 'Sentinella VECTRA', diff: 'medium', rules: { bh: true, blitz: true }, story: '«BOSS CAP. 1: Velocità e fratture sul reticolo.»' }
                ]
            },
            {
                name: 'Cap. 2 • Memoria Effimera',
                subtitle: 'Decadimento Attivo',
                levels: [
                    { title: 'Nodi Volatili', diff: 'easy', rules: { decay: true }, story: '«I tuoi vecchi simboli svaniscono: attacca in sequenza continua.»' },
                    { title: 'Faglia Effimera', diff: 'medium', rules: { decay: true, bh: true }, story: '«Buchi Neri + Decadimento: ogni casella utile vale oro.»' },
                    { title: 'Lampo Effimero', diff: 'medium', rules: { decay: true, blitz: true }, story: '«Ricorda quale simbolo sta per sparire in soli 12 secondi!»' },
                    { title: 'Doppia Forchetta', diff: 'medium', rules: {}, story: '«Crea due linee da 4 simultanee per rendere impossibile la parata.»' },
                    { title: 'Inversione 5', diff: 'medium', rules: { inversa: true }, story: '«Regola Inversa: chi connette 5 simboli perde immediatamente!»' },
                    { title: 'Custode della Faglia', diff: 'hard', rules: { decay: true, bh: true }, story: '«BOSS CAP. 2: VECTRA-5 sfrutta il decadimento contro di te.»' }
                ]
            },
            {
                name: 'Cap. 3 • Paradosso Lineare',
                subtitle: 'Trappole Inverse',
                levels: [
                    { title: 'Linea Proibita', diff: 'medium', rules: { inversa: true }, story: '«Spingi VECTRA-5 in un vicolo cieco da 5 in fila.»' },
                    { title: 'Frattura Inversa', diff: 'medium', rules: { inversa: true, bh: true }, story: '«I Buchi Neri riducono gli spazi sicuri: non chiudere la tua serie!»' },
                    { title: 'Scatto Inverso', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«12 secondi per evitare la linea fatale.»' },
                    { title: 'Erosione Inversa', diff: 'hard', rules: { inversa: true, decay: true }, story: '«I simboli spariscono salvandoti... o condannandoti!»' },
                    { title: 'Reticolo Stretto', diff: 'hard', rules: { bh: true }, story: '«IA Difficile tra i Buchi Neri: ogni apertura va protetta.»' },
                    { title: 'Oracolo Inverso', diff: 'hard', rules: { inversa: true, bh: true, blitz: true }, story: '«BOSS CAP. 3: Paradosso totale ad alta velocità!»' }
                ]
            },
            {
                name: 'Cap. 4 • Sinapsi Rapide',
                subtitle: 'Offensiva Totale',
                levels: [
                    { title: 'Pressione Sinaptica', diff: 'medium', rules: { blitz: true }, story: '«VECTRA-5 accelera il calcolo. Rispondi colpo su colpo.»' },
                    { title: 'Buchi Neri Densità', diff: 'hard', rules: { bh: true }, story: '«Sfrutta i bordi dei Buchi Neri per bloccare le linee avversarie.»' },
                    { title: 'Ciclo 8', diff: 'hard', rules: { decay: true }, story: '«IA Difficile con Decadimento: non sprecare nemmeno una mossa.»' },
                    { title: 'Tempesta Vettoriale', diff: 'hard', rules: { blitz: true, decay: true }, story: '«Decadimento + Blitz 12s contro IA al massimo!»' },
                    { title: 'Labirinto 10×10', diff: 'hard', rules: { bh: true, blitz: true }, story: '«Trova il corridoio vincente prima che scada il cronometro.»' },
                    { title: 'Generale VECTRA', diff: 'hard', rules: { bh: true, decay: true, blitz: true }, story: '«BOSS CAP. 4: Tutte le anomalie attive sul reticolo!»' }
                ]
            },
            {
                name: 'Cap. 5 • Matrice VECTRA-5',
                subtitle: 'Il Cuore del Reticolo',
                levels: [
                    { title: 'Soglia della Matrice', diff: 'hard', rules: { bh: true, decay: true }, story: '«Ultimo settore: la Matrice tenta di isolarti.»' },
                    { title: 'Overline Trap', diff: 'hard', rules: { blitz: true }, story: '«Attento alle linee da 6: non valgono come vittoria!»' },
                    { title: 'Specchio Fratturato', diff: 'hard', rules: { inversa: true, bh: true }, story: '«Sopravvivi all\'inversione tra le faglie nere.»' },
                    { title: 'Sovraccarico 8', diff: 'hard', rules: { decay: true, blitz: true }, story: '«Velocità sinaptica estrema con memoria limitata.»' },
                    { title: 'Guardia del Nucleo', diff: 'hard', rules: { inversa: true, decay: true, blitz: true }, story: '«Penultima prova: domina tutte le leggi della Matrice.»' },
                    { title: 'Matrice VECTRA-5', diff: 'hard', rules: { blitz: true, bh: true, decay: true }, story: '«BOSS FINALE: Spegni VECTRA-5 sul reticolo 10×10!»' }
                ]
            }
        ]
    },
    checkers: {
        guardian: 'REGINA-X',
        chapters: [
            {
                name: 'Cap. 1 • Prima Marcia',
                subtitle: 'Regole Ufficiali FID',
                levels: [
                    { title: 'Avanguardia', diff: 'easy', rules: {}, story: '«Scontro classico 8×8. Conquista le prime pedine di REGINA-X.»' },
                    { title: 'Campo Minato', diff: 'easy', rules: { bh: true }, story: '«Due Buchi Neri bloccano il centro della damiera.»' },
                    { title: 'Assalto Lampo', diff: 'medium', rules: { blitz: true }, story: '«15 secondi per mossa: calcola le prese multiple al volo!»' },
                    { title: 'Guardia Reale', diff: 'medium', rules: {}, bossQueens: 1, story: '«REGINA-X schiera già una Dama attiva in prima linea!»' },
                    { title: 'Stretta Centrale', diff: 'medium', rules: { bh: true, blitz: true }, story: '«Buchi Neri e Blitz 15s: nessuna esitazione sui fianchi.»' },
                    { title: 'Trono REGINA-X', diff: 'hard', rules: { blitz: true }, bossQueens: 2, story: '«BOSS CAP. 1: 2 Dame nemiche pronte e timer Blitz!»' }
                ]
            },
            {
                name: 'Cap. 2 • Scacchiere Spezzate',
                subtitle: 'Manovre sui Bordi',
                levels: [
                    { title: 'Passaggio Stretto', diff: 'easy', rules: { bh: true }, story: '«Aggira i blocchi centrali sfruttando le sponde.»' },
                    { title: 'Soffio e Presa', diff: 'medium', rules: {}, story: '«Ricorda la presa obbligatoria per il massimo numero di pezzi!»' },
                    { title: 'Corsa a Dama', diff: 'medium', rules: { blitz: true }, story: '«Promuovi una tua pedina prima che REGINA-X chiuda i varchi.»' },
                    { title: 'Dama Solitaria', diff: 'medium', rules: { bh: true }, bossQueens: 1, story: '«Una Dama nemica sorveglia i Buchi Neri.»' },
                    { title: 'Blitz Tattico', diff: 'medium', rules: { blitz: true, bh: true }, story: '«Presa multipla lampo tra le singolarità.»' },
                    { title: 'Comandante d\'Acciaio', diff: 'hard', rules: { bh: true }, bossQueens: 2, story: '«BOSS CAP. 2: 2 Dame nemiche e Buchi Neri centrali!»' }
                ]
            },
            {
                name: 'Cap. 3 • L\'Ascesa delle Dame',
                subtitle: 'Supremazia Reale',
                levels: [
                    { title: 'Doppia Promozione', diff: 'medium', rules: {}, story: '«REGINA-X gioca per bloccare ogni tua promozione.»' },
                    { title: 'Assedio Reale', diff: 'medium', rules: {}, bossQueens: 2, story: '«Due Dame avversarie dall\'inizio: difendi la retroguardia.»' },
                    { title: 'Velocità Reale', diff: 'medium', rules: { blitz: true }, bossQueens: 1, story: '«15 secondi a turno contro una Dama già schierata.»' },
                    { title: 'Morsa Laterale', diff: 'hard', rules: {}, story: '«IA Difficile pura: ogni mossa falsa regala una presa doppia.»' },
                    { title: 'Singolarità Reale', diff: 'hard', rules: { bh: true }, story: '«Sfrutta i Buchi Neri come scudo per le tue pedine.»' },
                    { title: 'Dama Scarlatta', diff: 'hard', rules: { blitz: true, bh: true }, bossQueens: 1, story: '«BOSS CAP. 3: Blitz, Buchi Neri e Dama iniziale!»' }
                ]
            },
            {
                name: 'Cap. 4 • Guerra di Logoramento',
                subtitle: 'Zero Errori',
                levels: [
                    { title: 'Scambio Forzato', diff: 'medium', rules: { blitz: true }, story: '«Scegli l\'ordine esatto degli scambi sotto pressione.»' },
                    { title: 'Ponte Difensivo', diff: 'hard', rules: {}, story: '«Tieni l\'ultima riga coperta più a lungo che puoi.»' },
                    { title: 'Campo Sconnesso', diff: 'hard', rules: { bh: true, blitz: true }, story: '«Pochi corridoi aperti e cronometro incalzante.»' },
                    { title: 'Doppio Scettro', diff: 'hard', rules: {}, bossQueens: 2, story: '«IA Difficile con 2 Dame in campo dal turno 1.»' },
                    { title: 'Caccia alla Dama', diff: 'hard', rules: { bh: true }, bossQueens: 2, story: '«Intrappola le 2 Dame nemiche usando i Buchi Neri!»' },
                    { title: 'Regina d\'Ombra', diff: 'hard', rules: { blitz: true }, bossQueens: 2, story: '«BOSS CAP. 4: Velocità e 2 Dame nemiche!»' }
                ]
            },
            {
                name: 'Cap. 5 • Palazzo PULSE',
                subtitle: 'Sfida Finale',
                levels: [
                    { title: 'Porta del Palazzo', diff: 'hard', rules: {}, story: '«Nessuno sconto: pura maestria di Dama Italiana.»' },
                    { title: 'Faglia Reale', diff: 'hard', rules: { bh: true }, bossQueens: 1, story: '«Supera la guardia tra i Buchi Neri.»' },
                    { title: 'Tempesta 15s', diff: 'hard', rules: { blitz: true }, story: '«Riflessi da gran maestro contro IA al massimo.»' },
                    { title: 'Assedio Totale', diff: 'hard', rules: { blitz: true, bh: true }, bossQueens: 1, story: '«Blitz + Buchi Neri + Dama avversaria.»' },
                    { title: 'Guardia Imperiale', diff: 'hard', rules: { bh: true }, bossQueens: 2, story: '«Penultimo ostacolo: due Dame tra le anomalie.»' },
                    { title: 'Imperatrice REGINA-X', diff: 'hard', rules: { blitz: true, bh: true }, bossQueens: 2, story: '«BOSS FINALE: 2 Dame, Blitz 15s e Buchi Neri al massimo!»' }
                ]
            }
        ]
    },
    othello: {
        guardian: 'UMBRA-8',
        chapters: [
            {
                name: 'Cap. 1 • Equilibrio d\'Ombra',
                subtitle: 'Primi Ribaltamenti',
                levels: [
                    { title: 'Prime Conversioni', diff: 'easy', rules: {}, story: '«Ribalta i dischi avversari su 8×8. Punta agli angoli!»' },
                    { title: 'Angoli Ciechi', diff: 'easy', rules: { bh: true }, story: '«Quattro Buchi Neri alterano la geometria della plancia.»' },
                    { title: 'Lampo Oscuro', diff: 'medium', rules: { blitz: true }, story: '«12 secondi per calcolare ogni ribaltamento!»' },
                    { title: 'Eclissi Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi termina con MENO dischi!»' },
                    { title: 'Morsa d\'Ombra', diff: 'hard', rules: { bh: true }, story: '«IA Difficile tra i Buchi Neri: non cedere i bordi.»' },
                    { title: 'Cuore di UMBRA-8', diff: 'hard', rules: { blitz: true, bh: true }, story: '«BOSS CAP. 1: Blitz 12s e Buchi Neri contro UMBRA-8!»' }
                ]
            },
            {
                name: 'Cap. 2 • Arte dell\'Inversione',
                subtitle: 'Meno è Meglio',
                levels: [
                    { title: 'Sacrificio', diff: 'easy', rules: { inversa: true }, story: '«Lascia che UMBRA-8 prenda tanti dischi, poi chiudi i suoi spazi.»' },
                    { title: 'Vuoto Inverso', diff: 'medium', rules: { inversa: true, bh: true }, story: '«Buchi Neri + Inversa: evita di finire intrappolato con troppi pezzi.»' },
                    { title: 'Scatto Inverso', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«12 secondi per scegliere la mossa che ribalta meno dischi.»' },
                    { title: 'Mobilità Zero', diff: 'medium', rules: {}, story: '«Riduci le mosse legali dell\'IA fino a farla passare.»' },
                    { title: 'Bordi Spezzati', diff: 'medium', rules: { bh: true }, story: '«I Buchi Neri creano nuovi angoli stabili da conquistare!»' },
                    { title: 'Maestro dell\'Ombra', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 2: Regola Inversa a ritmo Blitz!»' }
                ]
            },
            {
                name: 'Cap. 3 • Guerra degli Angoli',
                subtitle: 'Controllo Stabile',
                levels: [
                    { title: 'Caselle X', diff: 'medium', rules: {}, story: '«Non toccare le caselle adiacenti agli angoli troppo presto!»' },
                    { title: 'Assedio 12s', diff: 'medium', rules: { blitz: true }, story: '«Velocità pura nel mediogioco.»' },
                    { title: 'Faglia Bordo', diff: 'medium', rules: { bh: true, blitz: true }, story: '«Calcola i nuovi punti d\'ancoraggio in 12 secondi.»' },
                    { title: 'Ribaltamento Lento', diff: 'hard', rules: {}, story: '«IA Difficile: mantieni pochi dischi fino al turno 40.»' },
                    { title: 'Paradosso d\'Ombra', diff: 'hard', rules: { inversa: true, bh: true }, story: '«Inversa tra i Buchi Neri contro IA esperta.»' },
                    { title: 'Spettro FLIP', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 3: Scontro ad alta velocità contro UMBRA-8.»' }
                ]
            },
            {
                name: 'Cap. 4 • Penombra',
                subtitle: 'Strategia Profonda',
                levels: [
                    { title: 'Diagonale Nera', diff: 'medium', rules: { bh: true }, story: '«Taglia le diagonali interne con precisione.»' },
                    { title: 'Parità Finale', diff: 'hard', rules: {}, story: '«Gioca l\'ultima mossa in ogni regione vuota.»' },
                    { title: 'Lampo Stabile', diff: 'hard', rules: { blitz: true }, story: '«12s per turno: non regalare angoli gratuiti!»' },
                    { title: 'Singolarità Inversa', diff: 'hard', rules: { inversa: true }, story: '«Inversa pura contro IA Difficile: sfida di puro controllo.»' },
                    { title: 'Maelstrom', diff: 'hard', rules: { bh: true, blitz: true }, story: '«Anomalie e tempo ridotto al limite.»' },
                    { title: 'Signore della Penombra', diff: 'hard', rules: { inversa: true, bh: true, blitz: true }, story: '«BOSS CAP. 4: Inversa, Buchi Neri e Blitz insieme!»' }
                ]
            },
            {
                name: 'Cap. 5 • Eclissi Totale',
                subtitle: 'Dominio Assoluto',
                levels: [
                    { title: 'Ombra Perfetta', diff: 'hard', rules: {}, story: '«Scontro classico senza aiuti contro UMBRA-8 al massimo.»' },
                    { title: 'Quattro Singolarità', diff: 'hard', rules: { bh: true }, story: '«Domina la plancia frammentata.»' },
                    { title: 'Crono-Flip', diff: 'hard', rules: { blitz: true }, story: '«Ogni secondo perso è un angolo ceduto.»' },
                    { title: 'Specchio Nero', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz contro la massima IA.»' },
                    { title: 'Vigilia dell\'Eclissi', diff: 'hard', rules: { bh: true, blitz: true }, story: '«Penultimo sigillo prima del Nucleo.»' },
                    { title: 'Nucleo UMBRA-8', diff: 'hard', rules: { blitz: true, bh: true, inversa: true }, story: '«BOSS FINALE: Inversa, Buchi Neri e Blitz 12s!»' }
                ]
            }
        ]
    },
    battleship: {
        guardian: 'AMMIRAGLIO-9',
        chapters: [
            {
                name: 'Cap. 1 • Mari Aperti',
                subtitle: 'Battesimo del Fuoco',
                levels: [
                    { title: 'Avvistamento', diff: 'easy', rules: {}, story: '«Schiera le tue 5 navi e affonda la flotta di AMMIRAGLIO-9.»' },
                    { title: 'Scogli Quantici', diff: 'easy', rules: { bh: true }, story: '«Quattro Buchi Neri riducono le acque navigabili.»' },
                    { title: 'Siluro Radar', diff: 'medium', rules: { powerups: true }, story: '«Sblocca lo Scan 2×2 per individuare le navi nascoste!»' },
                    { title: 'Fuoco Rapido', diff: 'medium', rules: { blitz: true }, story: '«Timer Blitz 10s per salva: colpisci senza esitare.»' },
                    { title: 'Acque Minate', diff: 'hard', rules: { bh: true, powerups: true }, story: '«IA Difficile + Buchi Neri + Scan Radar 2×2!»' },
                    { title: 'Ammiraglia OMEGA', diff: 'hard', rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS CAP. 1: Flotta veloce, Buchi Neri e Radar!»' }
                ]
            },
            {
                name: 'Cap. 2 • Caccia al Sottomarino',
                subtitle: 'Ricerca a Scacchiera',
                levels: [
                    { title: 'Pattuglia', diff: 'easy', rules: {}, story: '«Usa uno schema a scacchiera per trovare anche le navi da 2.»' },
                    { title: 'Scanner Attivo', diff: 'easy', rules: { powerups: true }, story: '«Usa lo Scan 2×2 nei settori più probabili.»' },
                    { title: 'Scogliera Stretta', diff: 'medium', rules: { bh: true }, story: '«Meno spazio per nascondere la Portaerei da 5.»' },
                    { title: 'Salva Lampo', diff: 'medium', rules: { blitz: true }, story: '«10 secondi per decidere ogni coordinata!»' },
                    { title: 'Caccia Radar', diff: 'medium', rules: { blitz: true, powerups: true }, story: '«Scansione rapida prima che l\'IA affondi la tua corazzata.»' },
                    { title: 'Incrociatore Fantasma', diff: 'hard', rules: { bh: true }, story: '«BOSS CAP. 2: AMMIRAGLIO-9 caccia a colpo sicuro.»' }
                ]
            },
            {
                name: 'Cap. 3 • Tempesta Atlantica',
                subtitle: 'Visibilità Zero',
                levels: [
                    { title: 'Onda d\'Urto', diff: 'medium', rules: {}, story: '«L\'IA incrocia i colpi in diagonale: non raggruppare le navi!»' },
                    { title: 'Faglia Marina', diff: 'medium', rules: { bh: true }, story: '«Naviga tra i Buchi Neri senza lasciare spazi morti.»' },
                    { title: 'Allarme Rosso', diff: 'medium', rules: { blitz: true, bh: true }, story: '«10 secondi per colpo tra le anomalie marine.»' },
                    { title: 'Sonar Potenziato', diff: 'hard', rules: { powerups: true }, story: '«Contro IA Difficile lo Scan 2×2 è la tua ancora di salvezza.»' },
                    { title: 'Duello Balistico', diff: 'hard', rules: { blitz: true }, story: '«Pura precisione sotto tiro serrato.»' },
                    { title: 'Sottomarino KRAKEN', diff: 'hard', rules: { blitz: true, powerups: true }, story: '«BOSS CAP. 3: Blitz 10s + Radar contro il KRAKEN!»' }
                ]
            },
            {
                name: 'Cap. 4 • Blocco Navale',
                subtitle: 'Scontro tra Flotte',
                levels: [
                    { title: 'Prima Linea', diff: 'medium', rules: { bh: true, powerups: true }, story: '«Rompi il blocco navale usando il Radar.»' },
                    { title: 'Precisione Letale', diff: 'hard', rules: {}, story: '«Nessun bonus: affonda 17 caselle prima dell\'IA.»' },
                    { title: 'Arcipelago Nero', diff: 'hard', rules: { bh: true }, story: '«Quattro singolarità rendono imprevedibile ogni schieramento.»' },
                    { title: 'Attacco Aereo', diff: 'hard', rules: { blitz: true, powerups: true }, story: '«Spara a raffica e scansiona i quadranti chiave.»' },
                    { title: 'Mare in Fiamme', diff: 'hard', rules: { blitz: true, bh: true }, story: '«Nessuna pausa: affonda o vieni affondato.»' },
                    { title: 'Corazzata TITAN', diff: 'hard', rules: { bh: true, powerups: true }, story: '«BOSS CAP. 4: La corazzata più resistente della flotta.»' }
                ]
            },
            {
                name: 'Cap. 5 • Flotta AMMIRAGLIO-9',
                subtitle: 'Battaglia Finale',
                levels: [
                    { title: 'Rotta Finale', diff: 'hard', rules: {}, story: '«AMMIRAGLIO-9 schiera i suoi schemi migliori.»' },
                    { title: 'Triangolo Abissale', diff: 'hard', rules: { bh: true }, story: '«I Buchi Neri dividono la flotta nemica.»' },
                    { title: 'Salva Supersonica', diff: 'hard', rules: { blitz: true }, story: '«10s per colpo contro IA al massimo!»' },
                    { title: 'Occhio del Ciclone', diff: 'hard', rules: { bh: true, powerups: true }, story: '«Penultimo scontro: usa lo Scan al momento perfetto.»' },
                    { title: 'Scorta Imperiale', diff: 'hard', rules: { blitz: true, bh: true }, story: '«Ultima linea di difesa prima dell\'Ammiraglio.»' },
                    { title: 'AMMIRAGLIO-9 Supremo', diff: 'hard', rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS FINALE: Blitz, Buchi Neri e Radar al massimo!»' }
                ]
            }
        ]
    },
    game2048: {
        guardian: 'CORE-2048',
        chapters: [
            {
                name: 'Cap. 1 • Fusione Base',
                subtitle: 'Verso 256',
                levels: [
                    { title: 'Risveglio 128', diff: 'easy', rules: {}, targetTile: 128, story: '«Fondi le tessere fino a creare il nucleo 128!»' },
                    { title: 'Modulo 256', diff: 'easy', rules: {}, targetTile: 256, story: '«Tieni la tessera più grande in un angolo e raggiungi 256.»' },
                    { title: 'Buco Nero 256', diff: 'medium', rules: { bh: true }, targetTile: 256, story: '«Una cella è bloccata da un Buco Nero! Raggiungi 256.»' },
                    { title: 'Potenza 512', diff: 'medium', rules: {}, targetTile: 512, story: '«La sfida sale: crea la tessera 512 senza intasare la griglia.»' },
                    { title: 'Shatter 512', diff: 'hard', rules: { bh: true, powerups: true }, targetTile: 512, story: '«Usa il potere Elimina-2 per liberare spazio e raggiungere 512!»' },
                    { title: 'Nucleo 1024', diff: 'hard', rules: { powerups: true }, targetTile: 1024, story: '«BOSS CAP. 1: Costruisci il reattore da 1024!»' }
                ]
            },
            {
                name: 'Cap. 2 • Angolo Perfetto',
                subtitle: 'Verso 512',
                levels: [
                    { title: 'Catena 128', diff: 'easy', rules: { bh: true }, targetTile: 128, story: '«Un Buco Nero in centro cambia l\'ordine di fusione.»' },
                    { title: 'Flusso 256', diff: 'medium', rules: {}, targetTile: 256, story: '«Non muovere mai verso l\'alto se il tuo angolo è in basso!»' },
                    { title: 'Pulizia 256', diff: 'medium', rules: { powerups: true }, targetTile: 256, story: '«Elimina i 2 fastidiosi con il Power-Up tattico.»' },
                    { title: 'Singolarità 512', diff: 'medium', rules: { bh: true }, targetTile: 512, story: '«512 con una cella inutilizzabile: pianifica ogni scorrimento.»' },
                    { title: 'Shatter Avanzato', diff: 'hard', rules: { powerups: true }, targetTile: 512, story: '«Raggiungi 512 con ordine perfetto.»' },
                    { title: 'Reattore 1024', diff: 'hard', rules: { bh: true, powerups: true }, targetTile: 1024, story: '«BOSS CAP. 2: 1024 con Buco Nero e Power-Up!»' }
                ]
            },
            {
                name: 'Cap. 3 • Compressione',
                subtitle: 'Alta Densità',
                levels: [
                    { title: 'Spazio Ridotto', diff: 'medium', rules: { bh: true }, targetTile: 256, story: '«15 celle utili invece di 16: ogni fusione conta.»' },
                    { title: 'Scala 512', diff: 'medium', rules: {}, targetTile: 512, story: '«Costruisci una scala decrescente lungo il bordo inferiore.»' },
                    { title: 'Salto Quantico', diff: 'hard', rules: { powerups: true }, targetTile: 1024, story: '«Raggiungi 1024 sfruttando al meglio l\'abilità Elimina-2.»' },
                    { title: 'Faglia 512', diff: 'hard', rules: { bh: true }, targetTile: 512, story: '«Nessun Power-Up: solo pura logica attorno al Buco Nero.»' },
                    { title: 'Fusione 1024', diff: 'hard', rules: {}, targetTile: 1024, story: '«1024 puro senza aiuti!»' },
                    { title: 'Guardiano 1024', diff: 'hard', rules: { bh: true, powerups: true }, targetTile: 1024, story: '«BOSS CAP. 3: Domina la compressione fino a 1024!»' }
                ]
            },
            {
                name: 'Cap. 4 • Verso l\'Infinito',
                subtitle: 'Soglia 2048',
                levels: [
                    { title: 'Riscaldamento 512', diff: 'medium', rules: {}, targetTile: 512, story: '«Prepara la catena per i grandi numeri.»' },
                    { title: 'Ordine Critico', diff: 'hard', rules: { bh: true }, targetTile: 512, story: '«Mantieni i valori alti vicini al bordo sicuro.»' },
                    { title: 'Potenza 1024', diff: 'hard', rules: { powerups: true }, targetTile: 1024, story: '«Raggiungi 1024 senza bloccare gli scorrimenti laterali.»' },
                    { title: 'Stabilità 1024', diff: 'hard', rules: {}, targetTile: 1024, story: '«1024 classico: concentrazione totale.»' },
                    { title: 'Prima 2048', diff: 'hard', rules: { powerups: true }, targetTile: 2048, story: '«Il grande traguardo: raggiungi 2048 con il supporto Power-Up!»' },
                    { title: 'Titanio 2048', diff: 'hard', rules: { bh: true, powerups: true }, targetTile: 2048, story: '«BOSS CAP. 4: 2048 con Buco Nero attivo!»' }
                ]
            },
            {
                name: 'Cap. 5 • CORE-2048',
                subtitle: 'Fusione Suprema',
                levels: [
                    { title: 'Iniezione 512', diff: 'hard', rules: { bh: true }, targetTile: 512, story: '«Avvicinamento al nucleo centrale.»' },
                    { title: 'Matrice 1024', diff: 'hard', rules: {}, targetTile: 1024, story: '«1024 senza Power-Up: dimostra la tua maestria.»' },
                    { title: 'Singolarità 1024', diff: 'hard', rules: { bh: true }, targetTile: 1024, story: '«1024 con Buco Nero e nessun aiuto!»' },
                    { title: 'Pre-Fusione 2048', diff: 'hard', rules: { powerups: true }, targetTile: 2048, story: '«Manca un passo alla vetta assoluta.»' },
                    { title: '2048 Puro', diff: 'hard', rules: {}, targetTile: 2048, story: '«La prova leggendaria: 2048 classico senza aiuti!»' },
                    { title: 'Singolarità CORE-2048', diff: 'hard', rules: { bh: true, powerups: true }, targetTile: 2048, story: '«BOSS FINALE: Raggiungi 2048 con Buco Nero e Power-Up!»' }
                ]
            }
        ]
    },
    memory: {
        guardian: 'MNEMOS-7',
        chapters: [
            {
                name: 'Cap. 1 • Primo Ricordo',
                subtitle: 'Archivio 4×3 e 4×4',
                levels: [
                    { title: 'Frammenti 12', diff: 'easy', memSize: 12, rules: {}, story: '«Griglia 4×3 (12 carte): trova più coppie di MNEMOS-7!»' },
                    { title: 'Archivio 16', diff: 'easy', memSize: 16, rules: {}, story: '«16 carte coperte: memorizza ogni posizione rivelata.»' },
                    { title: 'Flusso Quantico', diff: 'medium', memSize: 16, rules: { shuffle: true }, story: '«Scambio Quantico: ogni coppia trovata scambia 2 carte!»' },
                    { title: 'Archivio Esteso', diff: 'medium', memSize: 24, rules: {}, story: '«Griglia 6×4 (24 carte): la memoria si mette alla prova!»' },
                    { title: 'Interferenza', diff: 'hard', memSize: 24, rules: { shuffle: true }, story: '«24 carte contro IA Difficile + Scambio Quantico.»' },
                    { title: 'Custode MNEMOS', diff: 'hard', memSize: 24, rules: { blitz: true, shuffle: true }, story: '«BOSS CAP. 1: 24 carte, Blitz 8s e Scambio Quantico!»' }
                ]
            },
            {
                name: 'Cap. 2 • Eco Neurale',
                subtitle: 'Riflessi Rapidi',
                levels: [
                    { title: 'Flash 12', diff: 'easy', memSize: 12, rules: { blitz: true }, story: '«Solo 8 secondi per scoprire una coppia su 12 carte!»' },
                    { title: 'Scambio 12', diff: 'medium', memSize: 12, rules: { shuffle: true }, story: '«12 carte ma in continuo movimento quantico.»' },
                    { title: 'Blitz 16', diff: 'medium', memSize: 16, rules: { blitz: true }, story: '«16 carte a ritmo serrato di 8 secondi.»' },
                    { title: 'Doppio Eco', diff: 'medium', memSize: 20, rules: {}, story: '«20 carte in archivio medio: non regalare turni extra!»' },
                    { title: 'Turbolenza 16', diff: 'hard', memSize: 16, rules: { blitz: true, shuffle: true }, story: '«16 carte con Blitz e Scambio Quantico.»' },
                    { title: 'Eco Centrale', diff: 'hard', memSize: 20, rules: { shuffle: true }, story: '«BOSS CAP. 2: 20 carte in Scambio Quantico contro IA Difficile!»' }
                ]
            },
            {
                name: 'Cap. 3 • Rete Sinaptica',
                subtitle: 'Alta Capacità',
                levels: [
                    { title: 'Archivio 20', diff: 'medium', memSize: 20, rules: { blitz: true }, story: '«20 carte e 8 secondi per mossa.»' },
                    { title: 'Mappa 24', diff: 'medium', memSize: 24, rules: {}, story: '«MNEMOS-7 ricorda quasi tutto: fai serie consecutive!»' },
                    { title: 'Scossa 20', diff: 'hard', memSize: 20, rules: { blitz: true, shuffle: true }, story: '«20 carte, Blitz e Scambio Quantico insieme!»' },
                    { title: 'Nebbia 24', diff: 'hard', memSize: 24, rules: { blitz: true }, story: '«24 carte sotto cronometro implacabile.»' },
                    { title: 'Deriva 24', diff: 'hard', memSize: 24, rules: { shuffle: true }, story: '«Ogni coppia scambia altre due carte nell\'archivio.»' },
                    { title: 'Archivista MNEMOS', diff: 'hard', memSize: 24, rules: { blitz: true, shuffle: true }, story: '«BOSS CAP. 3: Domina l\'archivio completo!»' }
                ]
            },
            {
                name: 'Cap. 4 • Iper-Memoria',
                subtitle: 'Zero Dimenticanze',
                levels: [
                    { title: 'Calibrazione 16', diff: 'hard', memSize: 16, rules: {}, story: '«IA Difficile su 16 carte: un errore e perdi il turno.»' },
                    { title: 'Turbina 16', diff: 'hard', memSize: 16, rules: { blitz: true, shuffle: true }, story: '«Velocità e caos controllato su 16 carte.»' },
                    { title: 'Vortice 20', diff: 'hard', memSize: 20, rules: { shuffle: true }, story: '«20 carte in costante rimescolamento.»' },
                    { title: 'Sprint 20', diff: 'hard', memSize: 20, rules: { blitz: true }, story: '«8 secondi per trovare la coppia esatta su 20 carte.»' },
                    { title: 'Muro 24', diff: 'hard', memSize: 24, rules: { blitz: true }, story: '«24 carte veloci contro IA Difficile.»' },
                    { title: 'Spettro Sinaptico', diff: 'hard', memSize: 24, rules: { blitz: true, shuffle: true }, story: '«BOSS CAP. 4: Precisione fotografica sotto pressione!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo MNEMOS-7',
                subtitle: 'Archivio Definitivo',
                levels: [
                    { title: 'Settore Alfa', diff: 'hard', memSize: 20, rules: { blitz: true, shuffle: true }, story: '«Solo i riflessi più rapidi passano il Settore Alfa.»' },
                    { title: 'Settore Beta', diff: 'hard', memSize: 24, rules: {}, story: '«Sfida pura di memoria su 24 carte.»' },
                    { title: 'Settore Gamma', diff: 'hard', memSize: 24, rules: { shuffle: true }, story: '«Scambio Quantico su tutta la griglia 6×4.»' },
                    { title: 'Settore Delta', diff: 'hard', memSize: 24, rules: { blitz: true }, story: '«8 secondi su 24 carte contro MNEMOS-7.»' },
                    { title: 'Anticamera Neural', diff: 'hard', memSize: 24, rules: { blitz: true, shuffle: true }, story: '«Penultima prova prima del Nucleo.»' },
                    { title: 'Nucleo MNEMOS-7', diff: 'hard', memSize: 24, rules: { blitz: true, shuffle: true }, story: '«BOSS FINALE: 24 carte, Blitz 8s, Scambio Quantico al massimo!»' }
                ]
            }
        ]
    },
    backgammon: {
        guardian: 'CHRONOS-BG',
        chapters: [
            {
                name: 'Cap. 1 • Primo Lancio',
                subtitle: 'Corsa sulla Tavola',
                levels: [
                    { title: 'Apertura', diff: 'easy', rules: {}, story: '«Porta le 15 pedine in casa prima di CHRONOS-BG.»' },
                    { title: 'Corsa Rapida', diff: 'easy', rules: { blitz: true }, story: '«Modalità Blitz 20s: decidi le mosse dei dadi in fretta!»' },
                    { title: 'Muro di Casa', diff: 'medium', rules: {}, story: '«CHRONOS-BG costruisce blocchi solidi: colpisci le pedine scoperte!»' },
                    { title: 'Tavola Inversa', diff: 'medium', rules: { inversa: true }, story: '«Regola Inversa: chi esce per primo perde!»' },
                    { title: 'Gran Maestro', diff: 'hard', rules: {}, story: '«IA Difficile: ogni pedina lasciata sola verrà colpita.»' },
                    { title: 'Trono CHRONOS-BG', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 1: IA massima + timer Blitz 20s!»' }
                ]
            },
            {
                name: 'Cap. 2 • L\'Arte del Blocco',
                subtitle: 'Controllo della Barra',
                levels: [
                    { title: 'Doppie Torri', diff: 'easy', rules: {}, story: '«Copri sempre i tuoi punti chiave con almeno 2 pedine.»' },
                    { title: 'Colpo sulla Barra', diff: 'medium', rules: {}, story: '«Spedisci CHRONOS-BG sulla Barra e chiudi i tuoi punti interni.»' },
                    { title: 'Sotto Pressione', diff: 'medium', rules: { blitz: true }, story: '«20s per calcolare i doppi lanci!»' },
                    { title: 'Ritirata Tattica', diff: 'medium', rules: { inversa: true }, story: '«Fatti colpire apposta in modalità Inversa per rallentare l\'uscita!»' },
                    { title: 'Inversa Veloce', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«Tavola Inversa con timer Blitz 20s!»' },
                    { title: 'Guardiano del Tempo', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: Sfida di pura tecnica contro CHRONOS-BG.»' }
                ]
            },
            {
                name: 'Cap. 3 • Dadi del Destino',
                subtitle: 'Calcolo Probabilità',
                levels: [
                    { title: 'Punti d\'Oro', diff: 'medium', rules: {}, story: '«Conquista il punto 5 della tua casa per dominare la corsa.»' },
                    { title: 'Corsa Lampo', diff: 'medium', rules: { blitz: true }, story: '«Non sprecare secondi preziosi sui lanci doppi.»' },
                    { title: 'Specchio Temporale', diff: 'hard', rules: { inversa: true }, story: '«Inversa contro IA Difficile: trattieni le pedine indietro!»' },
                    { title: 'Prigione', diff: 'hard', rules: {}, story: '«Chiudi 6 punti consecutivi per creare un Prime invalicabile.»' },
                    { title: 'Tempesta di Dadi', diff: 'hard', rules: { blitz: true }, story: '«Ritmo frenetico contro IA esperta.»' },
                    { title: 'Signore della Barra', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 3: Inversa + Blitz contro IA Difficile!»' }
                ]
            },
            {
                name: 'Cap. 4 • Tavola d\'Acciaio',
                subtitle: 'Zero Pezzi Scoperti',
                levels: [
                    { title: 'Avanzata Sicura', diff: 'medium', rules: { blitz: true }, story: '«Muovi in coppia per non dare bersagli.»' },
                    { title: 'Contropiede', diff: 'hard', rules: {}, story: '«Lascia un\'ancora nella casa nemica per colpire in ritardo.»' },
                    { title: 'Sprint Finale', diff: 'hard', rules: { blitz: true }, story: '«Uscita fulminea sotto cronometro.»' },
                    { title: 'Paradosso Kronos', diff: 'hard', rules: { inversa: true }, story: '«Costringi l\'IA a portare fuori tutte le sue pedine.»' },
                    { title: 'Duello Serio', diff: 'hard', rules: { blitz: true }, story: '«Ogni errore costa la partita.»' },
                    { title: 'Cronomante', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 4: Padroneggia il tempo inverso!»' }
                ]
            },
            {
                name: 'Cap. 5 • Tavola Reale',
                subtitle: 'Sfida Definitiva',
                levels: [
                    { title: 'Soglia Reale', diff: 'hard', rules: {}, story: '«Partita classica al massimo livello.»' },
                    { title: 'Clessidra', diff: 'hard', rules: { blitz: true }, story: '«Blitz 20s: calcola al volo le probabilità di rientro.»' },
                    { title: 'Rovescio', diff: 'hard', rules: { inversa: true }, story: '«Inversa pura contro CHRONOS-BG al massimo.»' },
                    { title: 'Doppio Rovescio', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Timer stretto e vittoria invertita.»' },
                    { title: 'Guardia Reale', diff: 'hard', rules: { blitz: true }, story: '«Penultimo duello prima del Trono.»' },
                    { title: 'Imperatore CHRONOS-BG', diff: 'hard', rules: { blitz: true }, story: '«BOSS FINALE: Conquista la Tavola Reale a tempo Blitz!»' }
                ]
            }
        ]
    },
    domino: {
        guardian: 'TESSERA-06',
        chapters: [
            {
                name: 'Cap. 1 • Primo Incastro',
                subtitle: 'Catena Classica',
                levels: [
                    { title: 'Doppio-6', diff: 'easy', rules: {}, story: '«7 tessere a testa: svuota la mano prima di TESSERA-06.»' },
                    { title: 'Ritmo Serrato', diff: 'easy', rules: { blitz: true }, story: '«Timer Blitz 18s: scegli l\'estremità in fretta!»' },
                    { title: 'Blocco Strategico', diff: 'medium', rules: {}, story: '«Scarica i doppi pesanti prima di restare bloccato.»' },
                    { title: 'Catena Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: chi chiude per primo perde!»' },
                    { title: 'Conteggio Totale', diff: 'hard', rules: {}, story: '«TESSERA-06 sceglie i numeri per farti pescare dal Pozzo.»' },
                    { title: 'Doppio-6 Supremo', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 1: IA massima + Blitz 18s!»' }
                ]
            },
            {
                name: 'Cap. 2 • Segreti del Pozzo',
                subtitle: 'Controllo delle Estremità',
                levels: [
                    { title: 'Numeri Mancanti', diff: 'easy', rules: {}, story: '«Osserva quali numeri TESSERA-06 non ha e forzali ai lati.»' },
                    { title: 'Pozzo Veloce', diff: 'medium', rules: { blitz: true }, story: '«18s per scegliere tra due numeri diversi.»' },
                    { title: 'Trappola Inversa', diff: 'medium', rules: { inversa: true }, story: '«Tieni in mano le tessere giuste per non chiudere troppo presto.»' },
                    { title: 'Blitz Inverso', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«Velocità e strategia inversa insieme!»' },
                    { title: 'Monopolio', diff: 'medium', rules: {}, story: '«Controlla entrambe le estremità con lo stesso numero.»' },
                    { title: 'Custode del Pozzo', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 2: Nessuno spreco consentito!»' }
                ]
            },
            {
                name: 'Cap. 3 • Catena Infinita',
                subtitle: 'Pressioni Laterali',
                levels: [
                    { title: 'Doppio Blocco', diff: 'medium', rules: {}, story: '«Sfrutta i doppi per cambiare il ritmo della catena.»' },
                    { title: 'Corsa a 7', diff: 'medium', rules: { blitz: true }, story: '«Chiudi tutte e 7 le tessere sotto cronometro.»' },
                    { title: 'Inversione Totale', diff: 'hard', rules: { inversa: true }, story: '«IA Difficile in modalità Inversa: conta ogni tessera rimasta!»' },
                    { title: 'Ponte di Pietra', diff: 'hard', rules: {}, story: '«Partita chiusa: vince chi ha meno punti in mano.»' },
                    { title: 'Lampo sul Tavolo', diff: 'hard', rules: { blitz: true }, story: '«Riflessi rapidissimi contro IA esperta.»' },
                    { title: 'Maestro delle Tessere', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 3: Inversa + Blitz contro TESSERA-06!»' }
                ]
            },
            {
                name: 'Cap. 4 • Precisone Numerica',
                subtitle: 'Calcolo Esatto',
                levels: [
                    { title: 'Sette Perfetto', diff: 'medium', rules: { blitz: true }, story: '«Tieni traccia dei semi già usciti.»' },
                    { title: 'Chiusura Forzata', diff: 'hard', rules: {}, story: '«Chiudi il tavolo quando sei in vantaggio di punti.»' },
                    { title: 'Inversa Critica', diff: 'hard', rules: { inversa: true }, story: '«Costringi l\'IA a piazzare l\'ultima tessera.»' },
                    { title: 'Turbo Catena', diff: 'hard', rules: { blitz: true }, story: '«18 secondi non bastano se non hai già un piano.»' },
                    { title: 'Morsa Finale', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Regole invertite ad altissima velocità.»' },
                    { title: 'Signore del Doppio-6', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 4: Precisione letale su ogni incastro!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo CHAIN',
                subtitle: 'L\'Ultima Tessera',
                levels: [
                    { title: 'Anello Uno', diff: 'hard', rules: {}, story: '«Scontro classico contro TESSERA-06 al massimo.»' },
                    { title: 'Anello Due', diff: 'hard', rules: { blitz: true }, story: '«Velocità pura sull\'asse del tavolo.»' },
                    { title: 'Anello Tre', diff: 'hard', rules: { inversa: true }, story: '«Logica ribaltata al 100%.»' },
                    { title: 'Anello Quattro', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz 18s.»' },
                    { title: 'Anello Cinque', diff: 'hard', rules: { blitz: true }, story: '«Penultimo sigillo della catena.»' },
                    { title: 'TESSERA-06 Suprema', diff: 'hard', rules: { blitz: true, inversa: true }, story: '«BOSS FINALE: Sconfiggi TESSERA-06 nella catena inversa lampo!»' }
                ]
            }
        ]
    },
    mancala: {
        guardian: 'KALAH-PRIME',
        chapters: [
            {
                name: 'Cap. 1 • Prima Semina',
                subtitle: 'Oasi Kalah',
                levels: [
                    { title: 'Primi Semi', diff: 'easy', rules: {}, story: '«Porta più semi nel tuo Mancala sfruttando i turni extra!»' },
                    { title: 'Semina Lampo', diff: 'easy', rules: { blitz: true }, story: '«Blitz 15s: conta i semi a colpo d\'occhio!»' },
                    { title: 'Cattura Furba', diff: 'medium', rules: {}, story: '«Termina in una tua buca vuota per catturare la fila opposta!»' },
                    { title: 'Semina Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi raccoglie MENO semi!»' },
                    { title: 'Maestro di Kalah', diff: 'hard', rules: {}, story: '«KALAH-PRIME concatena 4 turni extra di fila!»' },
                    { title: 'Oracolo KALAH', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 1: IA massima + Blitz 15s!»' }
                ]
            },
            {
                name: 'Cap. 2 • Turni a Catena',
                subtitle: 'Orbite Perfette',
                levels: [
                    { title: 'Buca 6', diff: 'easy', rules: {}, story: '«La prima mossa dalla buca giusta ti regala subito un turno extra!»' },
                    { title: 'Raccolto Veloce', diff: 'medium', rules: { blitz: true }, story: '«15s per calcolare l\'ultima buca di arrivo.»' },
                    { title: 'Deserto Inverso', diff: 'medium', rules: { inversa: true }, story: '«Evita di catturare i semi avversari!»' },
                    { title: 'Orbita Doppia', diff: 'medium', rules: {}, story: '«Fai il giro completo della plancia per colpire il lato nemico.»' },
                    { title: 'Scatto Inverso', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz 15s: pensa al contrario!»' },
                    { title: 'Guardiano dell\'Oasi', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: Difendi le tue buche dalle catture.»' }
                ]
            },
            {
                name: 'Cap. 3 • Sabbie Mobili',
                subtitle: 'Aritmetica Tattica',
                levels: [
                    { title: 'Conteggio Esatto', diff: 'medium', rules: {}, story: '«Lascia sempre semi sufficienti per non svuotare il tuo lato.»' },
                    { title: 'Tempesta 15s', diff: 'medium', rules: { blitz: true }, story: '«Ritmo serrato sulle 12 buche.»' },
                    { title: 'Specchio Kalah', diff: 'hard', rules: { inversa: true }, story: '«Inversa contro IA Difficile: regala i semi all\'avversario!»' },
                    { title: 'Cattura Multipla', diff: 'hard', rules: {}, story: '«Prepara due buche vuote per svuotare il lato di KALAH-PRIME.»' },
                    { title: 'Vento Caldo', diff: 'hard', rules: { blitz: true }, story: '«Velocità e precisione matematica.»' },
                    { title: 'Miraggio ORBIT', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 3: Inversa + Blitz contro IA Difficile!»' }
                ]
            },
            {
                name: 'Cap. 4 • Equilibrio Astrale',
                subtitle: 'Zero Sprechi',
                levels: [
                    { title: 'Orbita Bassa', diff: 'medium', rules: { blitz: true }, story: '«Sfrutta i turni extra per tenere l\'iniziativa.»' },
                    { title: 'Svuotamento', diff: 'hard', rules: {}, story: '«Chi svuota il proprio lato per primo incassa i semi rimasti dell\'altro!»' },
                    { title: 'Paradosso ORBIT', diff: 'hard', rules: { inversa: true }, story: '«Non svuotare mai le buche prima di KALAH-PRIME in Inversa.»' },
                    { title: 'Blitz Astrale', diff: 'hard', rules: { blitz: true }, story: '«15s per mossa contro il miglior algoritmo di Kalah.»' },
                    { title: 'Inversione Rapida', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Calcolo inverso istantaneo.»' },
                    { title: 'Signore delle Orbite', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 4: Supremazia totale sulla semina!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo KALAH-PRIME',
                subtitle: 'Tempio Finale',
                levels: [
                    { title: 'Soglia del Tempio', diff: 'hard', rules: {}, story: '«Sfida classica senza timer al massimo livello.»' },
                    { title: 'Corsa Solare', diff: 'hard', rules: { blitz: true }, story: '«15s di pura adrenalina.»' },
                    { title: 'Ombra Lunare', diff: 'hard', rules: { inversa: true }, story: '«Inversa al massimo livello di difficoltà.»' },
                    { title: 'Eclissi Kalah', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz contro KALAH-PRIME.»' },
                    { title: 'Altare dei Semi', diff: 'hard', rules: { blitz: true }, story: '«Penultimo scontro prima del gran finale.»' },
                    { title: 'KALAH-PRIME Supremo', diff: 'hard', rules: { blitz: true, inversa: true }, story: '«BOSS FINALE: Domina Kalah Inversa a ritmo Blitz!»' }
                ]
            }
        ]
    },
    yahtzee: {
        guardian: 'DADO-ZERO',
        chapters: [
            {
                name: 'Cap. 1 • Arena 5 Dadi',
                subtitle: 'Combinazioni Base',
                levels: [
                    { title: 'Primo Yahtzee', diff: 'easy', rules: {}, story: '«3 lanci per turno: completa le 13 categorie con più punti di DADO-ZERO!»' },
                    { title: 'Lancio Lampo', diff: 'easy', rules: { blitz: true }, story: '«Blitz 20s: blocca i dadi giusti in un lampo!»' },
                    { title: 'Bonus 63', diff: 'medium', rules: {}, story: '«Raggiungi 63 punti nella parte alta per ottenere il Bonus +35!»' },
                    { title: 'Dadi Inversi', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi chiude con MENO punti!»' },
                    { title: 'Scala Massima', diff: 'hard', rules: {}, story: '«DADO-ZERO massimizza Full, Scale e Yahtzee!»' },
                    { title: 'Re dei Dadi', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 1: IA massima + Blitz 20s!»' }
                ]
            },
            {
                name: 'Cap. 2 • L\'Arte del Rilancio',
                subtitle: 'Rischio Calcolato',
                levels: [
                    { title: 'Tris e Poker', diff: 'easy', rules: {}, story: '«Sfrutta i 3 rilanci per trasformare una coppia in Poker.»' },
                    { title: 'Crono-Lancio', diff: 'medium', rules: { blitz: true }, story: '«20 secondi per tutti i lanci e la scelta della casella!»' },
                    { title: 'Zero Punti', diff: 'medium', rules: { inversa: true }, story: '«In Inversa, sacrifica le categorie alte con gli zeri!»' },
                    { title: 'Inversa Lampo', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«Punteggio minimo a ritmo Blitz.»' },
                    { title: 'Full House', diff: 'medium', rules: {}, story: '«Non accontentarti di Chance: punta al Full da 25!»' },
                    { title: 'Croupier Zero', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: DADO-ZERO non sbaglia un incastro.»' }
                ]
            },
            {
                name: 'Cap. 3 • Probabilità Quantiche',
                subtitle: '13 Caselle Perfette',
                levels: [
                    { title: 'Scala Corta', diff: 'medium', rules: {}, story: '«Insegui 1-2-3-4-5 o 2-3-4-5-6 con sangue freddo.»' },
                    { title: 'Raffica 20s', diff: 'medium', rules: { blitz: true }, story: '«Scegli al volo quali dadi tenere!»' },
                    { title: 'Specchio Dadi', diff: 'hard', rules: { inversa: true }, story: '«Evita Yahtzee e Bonus a tutti i costi!»' },
                    { title: 'Caccia al 50', diff: 'hard', rules: {}, story: '«IA Difficile: ti serve almeno un Yahtzee da 50 punti.»' },
                    { title: 'Scatto Probabile', diff: 'hard', rules: { blitz: true }, story: '«Precisione statistica sotto cronometro.»' },
                    { title: 'Signore del Caso', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 3: Inversa + Blitz contro IA Difficile!»' }
                ]
            },
            {
                name: 'Cap. 4 • Dadi d\'Acciaio',
                subtitle: 'Punteggi Record',
                levels: [
                    { title: 'Parte Alta', diff: 'medium', rules: { blitz: true }, story: '«Blinda il +35 della parte alta nei primi 6 turni.»' },
                    { title: 'Senza Pietà', diff: 'hard', rules: {}, story: '«DADO-ZERO ottimizza ogni singolo lancio.»' },
                    { title: 'Minimo Assoluto', diff: 'hard', rules: { inversa: true }, story: '«Punta al punteggio più basso possibile.»' },
                    { title: 'Turbo Dadi', diff: 'hard', rules: { blitz: true }, story: '«20s per turno contro IA al massimo.»' },
                    { title: 'Caos Controllato', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa rapida ad alta tensione.»' },
                    { title: 'DADO-ZERO Prime', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 4: Sfida al vertice della statistica!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo DICE',
                subtitle: 'Lancio Finale',
                levels: [
                    { title: 'Dado 1', diff: 'hard', rules: {}, story: '«Sfida classica contro DADO-ZERO al 100%.»' },
                    { title: 'Dado 2', diff: 'hard', rules: { blitz: true }, story: '«Ritmo serrato da torneo.»' },
                    { title: 'Dado 3', diff: 'hard', rules: { inversa: true }, story: '«Regole invertite contro la massima IA.»' },
                    { title: 'Dado 4', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz 20s.»' },
                    { title: 'Dado 5', diff: 'hard', rules: { blitz: true }, story: '«Penultimo lancio prima del titolo.»' },
                    { title: 'DADO-ZERO Supremo', diff: 'hard', rules: { blitz: true, inversa: true }, story: '«BOSS FINALE: Batti DADO-ZERO in modalità Inversa Blitz!»' }
                ]
            }
        ]
    },
    briscola: {
        guardian: 'ASSO-11',
        chapters: [
            {
                name: 'Cap. 1 • Tavolo Base',
                subtitle: 'Primi Carichi',
                levels: [
                    { title: 'Prima Mano', diff: 'easy', rules: {}, story: '«40 carte, 120 punti totali: supera quota 61 contro ASSO-11!»' },
                    { title: 'Mano Veloce', diff: 'easy', rules: { blitz: true }, story: '«Blitz 15s: ricorda le briscole già uscite in fretta!»' },
                    { title: 'Carico d\'Oro', diff: 'medium', rules: {}, story: '«ASSO-11 nasconde gli Assi e i Tre: attira le sue briscole.»' },
                    { title: 'Briscola Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi raccoglie MENO punti (sotto 60)!»' },
                    { title: 'Maestro dei Carichi', diff: 'hard', rules: {}, story: '«IA Difficile: conta tutte le 40 carte fino all\'ultima mano.»' },
                    { title: 'Tavolo d\'Oro', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 1: IA massima + Blitz 15s!»' }
                ]
            },
            {
                name: 'Cap. 2 • Segreti del Mazzo',
                subtitle: 'Gestione delle Briscole',
                levels: [
                    { title: 'Liscio Tattico', diff: 'easy', rules: {}, story: '«Impara a scartare i lisci quando il piatto non vale.»' },
                    { title: 'Scatto 15s', diff: 'medium', rules: { blitz: true }, story: '«15 secondi per decidere se strozzare o cedere.»' },
                    { title: 'Fuga dai Punti', diff: 'medium', rules: { inversa: true }, story: '«In Inversa, regala gli Assi e i Tre ad ASSO-11!»' },
                    { title: 'Inversa Rapida', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«Briscola Inversa a tempo Blitz!»' },
                    { title: 'Ultimo Giro', diff: 'medium', rules: {}, story: '«Le ultime 3 carte decidono tutto: tieni la briscola alta!»' },
                    { title: 'Cavaliere di Denari', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: ASSO-11 legge la tua mano.»' }
                ]
            },
            {
                name: 'Cap. 3 • Trionfi e Lisci',
                subtitle: 'Conteggio Esatto',
                levels: [
                    { title: 'Strozzata', diff: 'medium', rules: {}, story: '«Colpisci i carichi avversari con l\'Asso dello stesso seme.»' },
                    { title: 'Tempo Stretto', diff: 'medium', rules: { blitz: true }, story: '«Nessuna pausa al tavolo da gioco.»' },
                    { title: 'Tavolo Ribaltato', diff: 'hard', rules: { inversa: true }, story: '«IA Difficile in Inversa: non farti incastrare nei carichi!»' },
                    { title: 'Memoria 40', diff: 'hard', rules: {}, story: '«Ricorda quali Assi e Tre mancano ancora dal mazzo.»' },
                    { title: 'Mano Lampo', diff: 'hard', rules: { blitz: true }, story: '«15s per carta contro IA esperta.»' },
                    { title: 'Re di Spade', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 3: Inversa + Blitz contro ASSO-11!»' }
                ]
            },
            {
                name: 'Cap. 4 • Alta Posta',
                subtitle: 'Senza Errori',
                levels: [
                    { title: 'Piatto Vuoto', diff: 'medium', rules: { blitz: true }, story: '«Sacrifica un fante per salvare l\'Asso di briscola.»' },
                    { title: 'Sfida Pura', diff: 'hard', rules: {}, story: '«Solo pura strategia di Briscola Italiana.»' },
                    { title: 'Zero Carichi', diff: 'hard', rules: { inversa: true }, story: '«Chiudi la partita con meno punti possibile.»' },
                    { title: 'Blitz d\'Oro', diff: 'hard', rules: { blitz: true }, story: '«Ritmo frenetico su tutte e 20 le mani.»' },
                    { title: 'Morsa Inversa', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Velocità e tattica al contrario.»' },
                    { title: 'ASSO-11 Prime', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 4: Il campione del Tavolo d\'Oro!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo NOVA',
                subtitle: 'La Mano Finale',
                levels: [
                    { title: 'Seme Dominante', diff: 'hard', rules: {}, story: '«Sfida classica al livello massimo.»' },
                    { title: 'Corsa ai 61', diff: 'hard', rules: { blitz: true }, story: '«15s per ogni giocata.»' },
                    { title: 'Ombra di Briscola', diff: 'hard', rules: { inversa: true }, story: '«Inversa pura contro IA al massimo.»' },
                    { title: 'Tempesta di Carichi', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz 15s.»' },
                    { title: 'Ultima Briscola', diff: 'hard', rules: { blitz: true }, story: '«Penultimo ostacolo del circuito.»' },
                    { title: 'ASSO-11 Supremo', diff: 'hard', rules: { blitz: true, inversa: true }, story: '«BOSS FINALE: Domina Briscola Inversa Blitz!»' }
                ]
            }
        ]
    },
    scopa: {
        guardian: 'RE-DENARI',
        chapters: [
            {
                name: 'Cap. 1 • Tavolo d\'Argento',
                subtitle: 'Prime Prese',
                levels: [
                    { title: 'Prima Scopa', diff: 'easy', rules: {}, story: '«Svuota il tavolo per fare Scopa (+1) e conquista il Settebello!»' },
                    { title: 'Presa Lampo', diff: 'easy', rules: { blitz: true }, story: '«Blitz 18s: calcola al volo le somme fino a 10!»' },
                    { title: 'Caccia al Sette', diff: 'medium', rules: {}, story: '«RE-DENARI protegge la Primiera e i Denari: gioca d\'anticipo!»' },
                    { title: 'Scopa Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi chiude con MENO punti!»' },
                    { title: 'Re dei Denari', diff: 'hard', rules: {}, story: '«IA Difficile: conta le carte uscite e evita di lasciare prese facili.»' },
                    { title: 'Settebello d\'Oro', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 1: IA massima + Blitz 18s!»' }
                ]
            },
            {
                name: 'Cap. 2 • Somme Perfette',
                subtitle: 'Controllo del Tavolo',
                levels: [
                    { title: 'Regola del 10', diff: 'easy', rules: {}, story: '«Non lasciare mai sul tavolo una somma inferiore o uguale a 10.»' },
                    { title: 'Mano Rapida', diff: 'medium', rules: { blitz: true }, story: '«18s per scegliere tra presa singola o somma multipla!»' },
                    { title: 'Evita Scope', diff: 'medium', rules: { inversa: true }, story: '«In Inversa, lascia che sia RE-DENARI a fare Scopa!»' },
                    { title: 'Inversa Veloce', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«Scopa Inversa sotto cronometro!»' },
                    { title: 'Primiera', diff: 'medium', rules: {}, story: '«Punta ai 7 e ai 6 di tutti e quattro i semi.»' },
                    { title: 'Guardiano dei Denari', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: RE-DENARI difende ogni sette.»' }
                ]
            },
            {
                name: 'Cap. 3 • L\'Arte della Primiera',
                subtitle: 'Punti Nascosti',
                levels: [
                    { title: 'Quattro Sette', diff: 'medium', rules: {}, story: '«Il Settebello vale doppio: punto diretto + Primiera + Denari!»' },
                    { title: 'Scossa 18s', diff: 'medium', rules: { blitz: true }, story: '«Scegli subito la presa più redditizia.»' },
                    { title: 'Tavolo Ribaltato', diff: 'hard', rules: { inversa: true }, story: '«IA Difficile in Inversa: evita i Denari e i Sette!»' },
                    { title: 'Carte Lunghe', diff: 'hard', rules: {}, story: '«Assicurati almeno 21 carte per il punto del Mazzo.»' },
                    { title: 'Sprint 40', diff: 'hard', rules: { blitz: true }, story: '«18s per mano contro IA esperta.»' },
                    { title: 'Signore della Primiera', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 3: Inversa + Blitz contro RE-DENARI!»' }
                ]
            },
            {
                name: 'Cap. 4 • Tavolo Svuotato',
                subtitle: 'Calcolo Finale',
                levels: [
                    { title: 'Ultima Presa', diff: 'medium', rules: { blitz: true }, story: '«Chi prende per ultimo incassa tutte le carte rimaste!»' },
                    { title: 'Duello Classico', diff: 'hard', rules: {}, story: '«Scopa pura contro IA al massimo.»' },
                    { title: 'Zero Punti', diff: 'hard', rules: { inversa: true }, story: '«Tieni il tuo punteggio più basso dell\'avversario.»' },
                    { title: 'Lampo d\'Oro', diff: 'hard', rules: { blitz: true }, story: '«Ogni esitazione regala una Scopa.»' },
                    { title: 'Specchio d\'Oro', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Regole invertite ad altissima velocità.»' },
                    { title: 'RE-DENARI Prime', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 4: Il maestro assoluto della Scopa!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo VOLT',
                subtitle: 'Settebello Finale',
                levels: [
                    { title: 'Seme d\'Oro', diff: 'hard', rules: {}, story: '«Sfida classica senza compromessi.»' },
                    { title: 'Scopa Elettrica', diff: 'hard', rules: { blitz: true }, story: '«18s per mano contro la massima IA.»' },
                    { title: 'Scopa Ombra', diff: 'hard', rules: { inversa: true }, story: '«Inversa pura al massimo livello.»' },
                    { title: 'Cortocircuito', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz 18s.»' },
                    { title: 'Ultima Mano', diff: 'hard', rules: { blitz: true }, story: '«Penultimo scontro prima della corona.»' },
                    { title: 'RE-DENARI Supremo', diff: 'hard', rules: { blitz: true, inversa: true }, story: '«BOSS FINALE: Batti RE-DENARI in Scopa Inversa Blitz!»' }
                ]
            }
        ]
    },
    uno: {
        guardian: 'JOLLY-X4',
        chapters: [
            {
                name: 'Cap. 1 • Prisma 108',
                subtitle: 'Primi Colori',
                levels: [
                    { title: 'Primo Scarto', diff: 'easy', rules: {}, story: '«Abbina colore o numero e svuota la mano prima di JOLLY-X4!»' },
                    { title: 'Ritmo Prisma', diff: 'easy', rules: { blitz: true }, story: '«Blitz 15s: gioca o pesca prima che scada il tempo!»' },
                    { title: 'Pioggia di +2', diff: 'medium', rules: {}, story: '«Usa Salta, Inverti e +2 per bloccare JOLLY-X4.»' },
                    { title: 'Mano Inversa', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: chi scarta l\'ultima carta perde!»' },
                    { title: 'Tempesta +4', diff: 'hard', rules: {}, story: '«IA Difficile: gestisce i Jolly Cambio Colore con astuzia!»' },
                    { title: 'Prisma JOLLY-X4', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 1: IA massima + Blitz 15s!»' }
                ]
            },
            {
                name: 'Cap. 2 • Effetti Speciali',
                subtitle: 'Controllo del Colore',
                levels: [
                    { title: 'Cambio Colore', diff: 'easy', rules: {}, story: '«Tieni un Jolly per spezzare le serie dell\'avversario.»' },
                    { title: 'Scatto 15s', diff: 'medium', rules: { blitz: true }, story: '«15 secondi per decidere il colore dominante!»' },
                    { title: 'Sovraccarico', diff: 'medium', rules: { inversa: true }, story: '«In Inversa, accumula carte senza restare a zero!»' },
                    { title: 'Caos Inverso', diff: 'medium', rules: { inversa: true, blitz: true }, story: '«Regole invertite a velocità Blitz!»' },
                    { title: 'Doppio Turno', diff: 'medium', rules: {}, story: '«In 2 giocatori, Salta e Inverti ti fanno giocare ancora!»' },
                    { title: 'Maestro del Jolly', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: JOLLY-X4 ha sempre il colore giusto.»' }
                ]
            },
            {
                name: 'Cap. 3 • Velocità Iper',
                subtitle: 'Zero Tregua',
                levels: [
                    { title: 'Serie Rossa', diff: 'medium', rules: {}, story: '«Scarica prima i +2 e i Salta quando sei in vantaggio.»' },
                    { title: 'Flash 108', diff: 'medium', rules: { blitz: true }, story: '«Cronometro incalzante su ogni pescata.»' },
                    { title: 'Specchio Prisma', diff: 'hard', rules: { inversa: true }, story: '«Inversa contro IA Difficile: forza l\'avversario a chiudere!»' },
                    { title: 'Mano Pesante', diff: 'hard', rules: {}, story: '«Rimonta anche quando peschi un +4!»' },
                    { title: 'Turbo Scarto', diff: 'hard', rules: { blitz: true }, story: '«15s per carta contro IA esperta.»' },
                    { title: 'Signore del +4', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«BOSS CAP. 3: Inversa + Blitz contro JOLLY-X4!»' }
                ]
            },
            {
                name: 'Cap. 4 • Spettro Cromatico',
                subtitle: 'Alta Tensione',
                levels: [
                    { title: 'Blu Elettrico', diff: 'medium', rules: { blitz: true }, story: '«Cambia colore al momento perfetto.»' },
                    { title: 'Sfida Puro 108', diff: 'hard', rules: {}, story: '«Partita classica al livello più duro.»' },
                    { title: 'Paradosso UNO', diff: 'hard', rules: { inversa: true }, story: '«Resta con almeno una carta in mano fino alla fine!»' },
                    { title: 'Iper-Blitz', diff: 'hard', rules: { blitz: true }, story: '«Nessuna pausa: velocità massima.»' },
                    { title: 'Prisma Inverso', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Controllo totale al contrario.»' },
                    { title: 'JOLLY-X4 Prime', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 4: Il re del mazzo 108!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo HYPER',
                subtitle: 'L\'Ultimo Jolly',
                levels: [
                    { title: 'Colore Zero', diff: 'hard', rules: {}, story: '«Scontro classico contro JOLLY-X4 al massimo.»' },
                    { title: 'Scarto Supersonico', diff: 'hard', rules: { blitz: true }, story: '«15s a turno senza errori.»' },
                    { title: 'Ombra Cromatica', diff: 'hard', rules: { inversa: true }, story: '«Inversa pura contro IA massima.»' },
                    { title: 'Tempesta Jolly', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz 15s.»' },
                    { title: 'Ultima Carta', diff: 'hard', rules: { blitz: true }, story: '«Penultima prova prima del gran finale.»' },
                    { title: 'JOLLY-X4 Supremo', diff: 'hard', rules: { blitz: true, inversa: true }, story: '«BOSS FINALE: Batti JOLLY-X4 in modalità Inversa Blitz!»' }
                ]
            }
        ]
    },
    blackjack: {
        guardian: 'CROUPIER-21',
        chapters: [
            {
                name: 'Cap. 1 • Casinò Neon',
                subtitle: 'Prime Mani',
                levels: [
                    { title: 'Tavolo Base', diff: 'easy', rules: {}, story: '«Avvicinati a 21 senza sballare contro CROUPIER-21!»' },
                    { title: 'Rischio Calcolato', diff: 'easy', rules: {}, story: '«Il banco sta sempre su 17: regola la tua strategia.»' },
                    { title: 'Doppio Gioco', diff: 'medium', rules: {}, story: '«Usa il Raddoppio (2×) sulle mani da 10 o 11!»' },
                    { title: 'Banco Inverso', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince il punteggio valido PIÙ BASSO!»' },
                    { title: 'Alta Posta', diff: 'hard', rules: {}, story: '«CROUPIER-21 legge il mazzo e ottimizza le puntate!»' },
                    { title: 'Re del 21', diff: 'hard', rules: {}, story: '«BOSS CAP. 1: 5 round al massimo contro CROUPIER-21!»' }
                ]
            },
            {
                name: 'Cap. 2 • Arte del Raddoppio',
                subtitle: 'Gestione Fiches',
                levels: [
                    { title: 'Mano Morbida', diff: 'easy', rules: {}, story: '«Sfrutta l\'Asso che vale 11 o 1 per non sballare mai.»' },
                    { title: 'Stare su 17', diff: 'medium', rules: {}, story: '«Impara quando fermarti e lasciare che sia il banco a rischiare.»' },
                    { title: 'Punti Bassi', diff: 'medium', rules: { inversa: true }, story: '«In Inversa, fermati subito sui punteggi bassi senza sballare!»' },
                    { title: 'Split & Double', diff: 'medium', rules: {}, story: '«Massimizza le fiches quando hai un vantaggio netto.»' },
                    { title: 'Tavolo VIP', diff: 'medium', rules: { inversa: true }, story: '«CROUPIER-21 si adatta alla regola inversa.»' },
                    { title: 'Croupier d\'Argento', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: Sangue freddo su ogni carta chiesta.»' }
                ]
            },
            {
                name: 'Cap. 3 • Conteggio Rapido',
                subtitle: 'Pressione al Tavolo',
                levels: [
                    { title: 'Figura Alta', diff: 'medium', rules: {}, story: '«Ricorda che 10, J, Q, K valgono tutti 10!»' },
                    { title: 'Sballo Controllato', diff: 'medium', rules: { inversa: true }, story: '«Chi sballa oltre 21 perde comunque anche in Inversa!»' },
                    { title: 'Assi Gemelli', diff: 'hard', rules: {}, story: '«IA Difficile: ogni fiche persa pesa sul totale.»' },
                    { title: 'Rovescio VIP', diff: 'hard', rules: { inversa: true }, story: '«Inversa contro IA Difficile.»' },
                    { title: 'Cinque Round', diff: 'hard', rules: {}, story: '«Costanza e disciplina su tutta la serie.»' },
                    { title: 'Signore delle Fiches', diff: 'hard', rules: { inversa: true }, story: '«BOSS CAP. 3: Domina il tavolo inverso!»' }
                ]
            },
            {
                name: 'Cap. 4 • Sala Privata',
                subtitle: 'Massima Posta',
                levels: [
                    { title: 'Tavolo Nero', diff: 'medium', rules: {}, story: '«Nessuna distrazione: solo tu e il banco.»' },
                    { title: 'Blackjack Puro', diff: 'hard', rules: {}, story: '«Punta al 21 naturale per il bonus massimo!»' },
                    { title: 'Minimo Vitale', diff: 'hard', rules: { inversa: true }, story: '«Resta sotto il banco senza superare 21.»' },
                    { title: 'Sfida 21X', diff: 'hard', rules: {}, story: '«CROUPIER-21 gioca al massimo livello.»' },
                    { title: 'Specchio 21', diff: 'hard', rules: { inversa: true }, story: '«Penultima prova della Sala Privata.»' },
                    { title: 'CROUPIER-21 Prime', diff: 'hard', rules: {}, story: '«BOSS CAP. 4: Batti il banco nella sala élite!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo 21X',
                subtitle: 'Il Banco Finale',
                levels: [
                    { title: 'Prima Puntata', diff: 'hard', rules: {}, story: '«Ultimo circuito del casinò futuristico.»' },
                    { title: 'Mano Inversa', diff: 'hard', rules: { inversa: true }, story: '«Logica ribaltata contro IA massima.»' },
                    { title: 'Raddoppio Finale', diff: 'hard', rules: {}, story: '«Osa quando le probabilità sono dalla tua!»' },
                    { title: 'Zero Rischi', diff: 'hard', rules: { inversa: true }, story: '«Controllo assoluto sul punteggio basso.»' },
                    { title: 'Vigilia del 21', diff: 'hard', rules: {}, story: '«Penultima mano prima del Boss Finale.»' },
                    { title: 'CROUPIER-21 Supremo', diff: 'hard', rules: {}, story: '«BOSS FINALE: Sbanca definitivamente CROUPIER-21!»' }
                ]
            }
        ]
    },
    quarto: {
        guardian: 'TETRA-16',
        chapters: [
            {
                name: 'Cap. 1 • Geometria Binaria',
                subtitle: '4 Attributi',
                levels: [
                    { title: 'Primo Attributo', diff: 'easy', rules: {}, story: '«Scegli tu il pezzo che l\'avversario dovrà piazzare sulla 4×4!»' },
                    { title: 'Corsa al Prisma', diff: 'easy', rules: { blitz: true }, story: '«Blitz 15s: analizza i 4 attributi in un lampo!»' },
                    { title: 'Quadrati 2×2', diff: 'medium', rules: { quad2x2: true }, story: '«Anche un quadrato 2×2 con un attributo comune fa vincere!»' },
                    { title: 'Dono Avvelenato', diff: 'medium', rules: { inversa: true }, story: '«Regola Inversa: chi completa una linea da 4 perde!»' },
                    { title: 'Matrice Tetra', diff: 'hard', rules: { quad2x2: true }, story: '«TETRA-16 calcola ogni combinazione 4×4 e 2×2.»' },
                    { title: 'Nucleo TETRA-16', diff: 'hard', rules: { blitz: true, quad2x2: true }, story: '«BOSS CAP. 1: Blitz 15s + Quadrati 2×2!»' }
                ]
            },
            {
                name: 'Cap. 2 • Il Pezzo Sbagliato',
                subtitle: 'Difesa Attiva',
                levels: [
                    { title: 'Altezza e Colore', diff: 'easy', rules: {}, story: '«Controlla sempre tutti e 4 gli attributi prima di passare un pezzo.»' },
                    { title: 'Blocco 2×2', diff: 'medium', rules: { quad2x2: true }, story: '«Attento ai cluster 2×2 al centro della plancia!»' },
                    { title: 'Passaggio Rapido', diff: 'medium', rules: { blitz: true }, story: '«15s per piazzare E scegliere il prossimo pezzo.»' },
                    { title: 'Trappola Inversa', diff: 'medium', rules: { inversa: true }, story: '«Passa un pezzo che costringa TETRA-16 a chiudere!»' },
                    { title: '2×2 Inverso', diff: 'medium', rules: { inversa: true, quad2x2: true }, story: '«Anche i quadrati 2×2 fanno perdere in Inversa!»' },
                    { title: 'Architetto PRISM', diff: 'hard', rules: { quad2x2: true }, story: '«BOSS CAP. 2: Geometria spietata contro TETRA-16.»' }
                ]
            },
            {
                name: 'Cap. 3 • Simmetria Avanzata',
                subtitle: '16 Pezzi Unici',
                levels: [
                    { title: 'Pieno o Cavo', diff: 'medium', rules: {}, story: '«Non dimenticare l\'attributo pieno/forato!»' },
                    { title: 'Scatto 2×2', diff: 'medium', rules: { blitz: true, quad2x2: true }, story: '«Velocità pura con regola Quadrati 2×2.»' },
                    { title: 'Paradosso Binario', diff: 'hard', rules: { inversa: true }, story: '«Inversa contro IA Difficile: nessun regalo!»' },
                    { title: 'Diagonale Pura', diff: 'hard', rules: {}, story: '«IA Difficile: ti passa sempre il pezzo più scomodo.»' },
                    { title: 'Lampo Inverso', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«15s per evitare la vittoria proibita!»' },
                    { title: 'Custode del Prisma', diff: 'hard', rules: { inversa: true, quad2x2: true }, story: '«BOSS CAP. 3: Inversa + Quadrati 2×2!»' }
                ]
            },
            {
                name: 'Cap. 4 • Quarta Dimensione',
                subtitle: 'Zero Errori',
                levels: [
                    { title: 'Tondo o Quadro', diff: 'medium', rules: { blitz: true }, story: '«Allenamento visivo ad alta velocità.»' },
                    { title: 'Saturazione 4×4', diff: 'hard', rules: { quad2x2: true }, story: '«Più la plancia si riempie, più aumentano le minacce 2×2.»' },
                    { title: 'Inversa Critica', diff: 'hard', rules: { inversa: true }, story: '«Un singolo pezzo sbagliato decide la partita.»' },
                    { title: 'Turbo Prisma', diff: 'hard', rules: { blitz: true, quad2x2: true }, story: '«Blitz 15s + 2×2 contro IA al massimo!»' },
                    { title: 'Specchio 16', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Riflessi inversi immediati.»' },
                    { title: 'TETRA-16 Prime', diff: 'hard', rules: { blitz: true, quad2x2: true }, story: '«BOSS CAP. 4: Maestria geometrica totale!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo TETRA-16',
                subtitle: 'Prisma Definitivo',
                levels: [
                    { title: 'Asse Uno', diff: 'hard', rules: {}, story: '«Quarto classico al massimo livello.»' },
                    { title: 'Asse Due', diff: 'hard', rules: { quad2x2: true }, story: '«Quadrati 2×2 contro IA al 100%.»' },
                    { title: 'Asse Tre', diff: 'hard', rules: { blitz: true }, story: '«15s per ogni doppio turno.»' },
                    { title: 'Asse Quattro', diff: 'hard', rules: { inversa: true, quad2x2: true }, story: '«Inversa + Quadrati 2×2.»' },
                    { title: 'Asse Cinque', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Penultimo sigillo prima del Nucleo.»' },
                    { title: 'TETRA-16 Supremo', diff: 'hard', rules: { blitz: true, quad2x2: true, inversa: true }, story: '«BOSS FINALE: Blitz, Quadrati 2×2 e Inversa insieme!»' }
                ]
            }
        ]
    },
    dots: {
        guardian: 'NEXUS-BOX',
        chapters: [
            {
                name: 'Cap. 1 • Rete di Punti',
                subtitle: 'Primi Quadrati',
                levels: [
                    { title: 'Primo Box', diff: 'easy', rules: {}, story: '«Chiudi il 4° lato di un quadrato per conquistarlo e avere un turno extra!»' },
                    { title: 'Nodi Bloccati', diff: 'easy', rules: { bh: true }, story: '«2 quadrati sono Buchi Neri: non possono essere chiusi!»' },
                    { title: 'Rete Lampo', diff: 'medium', rules: { blitz: true }, story: '«Blitz 12s: traccia le linee senza esitare!»' },
                    { title: 'Regalo Inverso', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi chiude MENO quadrati!»' },
                    { title: 'Catena Lunga', diff: 'hard', rules: { bh: true }, story: '«NEXUS-BOX sfrutta la regola delle catene lunghe!»' },
                    { title: 'Nucleo NEXUS-BOX', diff: 'hard', rules: { blitz: true, bh: true }, story: '«BOSS CAP. 1: Blitz 12s e Buchi Neri!»' }
                ]
            },
            {
                name: 'Cap. 2 • La Teoria delle Catene',
                subtitle: 'Controllo della Parità',
                levels: [
                    { title: 'Doppio Sacrificio', diff: 'easy', rules: {}, story: '«Non aprire una catena lunga per primo: forza l\'IA a farlo!»' },
                    { title: 'Box Sicuri', diff: 'medium', rules: { bh: true }, story: '«I Buchi Neri spezzano le catene lunghe in segmenti sicuri.»' },
                    { title: 'Tratto Veloce', diff: 'medium', rules: { blitz: true }, story: '«12s per tracciare ogni segmento!»' },
                    { title: 'Catena Inversa', diff: 'medium', rules: { inversa: true }, story: '«Apri le catene apposta per far prendere i punti a NEXUS-BOX!»' },
                    { title: 'Faglia Inversa', diff: 'medium', rules: { inversa: true, bh: true }, story: '«Inversa tra i Buchi Neri.»' },
                    { title: 'Tessitore LINK', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: Puro calcolo delle catene!»' }
                ]
            },
            {
                name: 'Cap. 3 • Circuiti Chiusi',
                subtitle: 'Velocità e Tagli',
                levels: [
                    { title: 'Taglio Netto', diff: 'medium', rules: {}, story: '«Dividi la griglia in regioni indipendenti.»' },
                    { title: 'Scatto Nero', diff: 'medium', rules: { blitz: true, bh: true }, story: '«12s per navigare intorno alle singolarità.»' },
                    { title: 'Specchio LINK', diff: 'hard', rules: { inversa: true }, story: '«IA Difficile in modalità Inversa: trappole a doppia chiusura!»' },
                    { title: 'Blitz Inverso', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Pensa al contrario in soli 12 secondi.»' },
                    { title: 'Corridoio 5×5', diff: 'hard', rules: { bh: true }, story: '«IA Difficile con Buchi Neri.»' },
                    { title: 'Signore dei Circuiti', diff: 'hard', rules: { blitz: true, bh: true }, story: '«BOSS CAP. 3: Alta tensione su tutta la griglia!»' }
                ]
            },
            {
                name: 'Cap. 4 • Rete Critica',
                subtitle: 'Zero Concessioni',
                levels: [
                    { title: 'Linea Sicura', diff: 'medium', rules: { blitz: true }, story: '«Mantieni il controllo fino all\'ultima mossa sicura.»' },
                    { title: 'Doppio Incrocio', diff: 'hard', rules: {}, story: '«Usa la tecnica del double-crossing per tenere il turno!»' },
                    { title: 'Vuoto Strategico', diff: 'hard', rules: { bh: true }, story: '«I Buchi Neri cambiano la parità delle catene.»' },
                    { title: 'Inversa Totale', diff: 'hard', rules: { inversa: true, bh: true }, story: '«Inversa + Buchi Neri contro IA Difficile.»' },
                    { title: 'Turbo Rete', diff: 'hard', rules: { blitz: true }, story: '«12s contro la massima IA.»' },
                    { title: 'NEXUS-BOX Prime', diff: 'hard', rules: { blitz: true, bh: true }, story: '«BOSS CAP. 4: La rete più veloce di sempre!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo NEXUS-BOX',
                subtitle: 'Chiusura Finale',
                levels: [
                    { title: 'Nodo 1', diff: 'hard', rules: {}, story: '«Sfida classica al 100% della forza IA.»' },
                    { title: 'Nodo 2', diff: 'hard', rules: { bh: true }, story: '«Buchi Neri attivi senza timer.»' },
                    { title: 'Nodo 3', diff: 'hard', rules: { blitz: true }, story: '«12s a mossa senza tregua.»' },
                    { title: 'Nodo 4', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz 12s.»' },
                    { title: 'Nodo 5', diff: 'hard', rules: { inversa: true, bh: true }, story: '«Penultima prova prima del Nucleo.»' },
                    { title: 'NEXUS-BOX Supremo', diff: 'hard', rules: { blitz: true, bh: true, inversa: true }, story: '«BOSS FINALE: Blitz, Buchi Neri e Inversa al massimo!»' }
                ]
            }
        ]
    },
    mastermind: {
        guardian: 'CIPHER-04',
        chapters: [
            {
                name: 'Cap. 1 • Primo Codice',
                subtitle: 'Decifrazione Base',
                levels: [
                    { title: 'Codice Facile', diff: 'easy', rules: { nodup: true }, story: '«Indovina il codice segreto (colori tutti diversi) prima di CIPHER-04!»' },
                    { title: 'Doppi Segreti', diff: 'easy', rules: {}, story: '«Attenzione: i colori possono ripetersi nel codice segreto!»' },
                    { title: 'Decifra Lampo', diff: 'medium', rules: { blitz: true }, story: '«Blitz 20s per ogni tentativo logico!»' },
                    { title: 'Spettro 8 Colori', diff: 'medium', rules: { super8: true }, story: '«Modalità Super-8: 8 colori possibili invece di 6!»' },
                    { title: 'Enigma Rigido', diff: 'hard', rules: { super8: true, blitz: true }, story: '«8 colori e 20s per turno contro IA esperta!»' },
                    { title: 'Nucleo CIPHER-04', diff: 'hard', rules: { super8: true, blitz: true }, story: '«BOSS CAP. 1: IA massima, 8 colori e Blitz 20s!»' }
                ]
            },
            {
                name: 'Cap. 2 • Logica Pura',
                subtitle: 'Eliminazione Rapida',
                levels: [
                    { title: 'Pioli Bianchi', diff: 'easy', rules: { nodup: true }, story: '«Colore giusto ma posto sbagliato: sposta con metodo!»' },
                    { title: 'Pioli Neri', diff: 'easy', rules: {}, story: '«Blocca subito le posizioni confermate dai pioli neri.»' },
                    { title: 'Corsa 20s', diff: 'medium', rules: { blitz: true, nodup: true }, story: '«20s per dedurre il codice senza doppi!»' },
                    { title: 'Arcobaleno 8', diff: 'medium', rules: { super8: true, nodup: true }, story: '«8 colori senza ripetizioni.»' },
                    { title: 'Inversione Codice', diff: 'medium', rules: { inversa: true }, story: '«Modalità Inversa: vince chi impiega PIÙ tentativi o fa sbagliare l\'IA!»' },
                    { title: 'Crittografo CIPHER', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: CIPHER-04 decifra in 4 tentativi!»' }
                ]
            },
            {
                name: 'Cap. 3 • Cifrario Esteso',
                subtitle: '8 Colori Attivi',
                levels: [
                    { title: 'Otto Tonalità', diff: 'medium', rules: { super8: true }, story: '«8 colori con possibili doppi: testa due coppie all\'inizio!»' },
                    { title: 'Scatto 8', diff: 'medium', rules: { super8: true, blitz: true }, story: '«20s per ragionare su 8 colori!»' },
                    { title: 'Specchio Cifrato', diff: 'hard', rules: { inversa: true, nodup: true }, story: '«Inversa senza doppi contro IA Difficile.»' },
                    { title: 'Chiave Doppia', diff: 'hard', rules: {}, story: '«6 colori con doppi contro IA Difficile: zero margini!»' },
                    { title: 'Lampo 6', diff: 'hard', rules: { blitz: true }, story: '«20s a mossa contro l\'algoritmo di Knuth.»' },
                    { title: 'Oracolo dei Pioli', diff: 'hard', rules: { super8: true }, story: '«BOSS CAP. 3: Super-8 puro contro IA Difficile!»' }
                ]
            },
            {
                name: 'Cap. 4 • Alta Crittografia',
                subtitle: 'Senza Errori',
                levels: [
                    { title: 'Sequenza Alfa', diff: 'medium', rules: { blitz: true }, story: '«Non ripetere mai combinazioni già escluse.»' },
                    { title: 'Matrice 8×4', diff: 'hard', rules: { super8: true }, story: '«4096 combinazioni possibili: riducile subito!»' },
                    { title: 'Paradosso Codice', diff: 'hard', rules: { inversa: true, super8: true }, story: '«Inversa su 8 colori.»' },
                    { title: 'Blitz Estremo', diff: 'hard', rules: { blitz: true, super8: true }, story: '«8 colori in soli 20s per tentativo!»' },
                    { title: 'Blocco Inverso', diff: 'hard', rules: { inversa: true, blitz: true }, story: '«Inversa + Blitz contro CIPHER-04.»' },
                    { title: 'CIPHER-04 Prime', diff: 'hard', rules: { super8: true, blitz: true }, story: '«BOSS CAP. 4: Il maestro assoluto della decifrazione!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo CIPHER-04',
                subtitle: 'Chiave Finale',
                levels: [
                    { title: 'Chiave 1', diff: 'hard', rules: { nodup: true }, story: '«Sfida rapida senza doppi contro IA massima.»' },
                    { title: 'Chiave 2', diff: 'hard', rules: {}, story: '«6 colori con doppi al massimo livello.»' },
                    { title: 'Chiave 3', diff: 'hard', rules: { super8: true }, story: '«8 colori con doppi al massimo livello.»' },
                    { title: 'Chiave 4', diff: 'hard', rules: { blitz: true, super8: true }, story: '«8 colori a ritmo Blitz 20s.»' },
                    { title: 'Chiave 5', diff: 'hard', rules: { inversa: true, super8: true, blitz: true }, story: '«Penultimo sigillo cifrato.»' },
                    { title: 'CIPHER-04 Supremo', diff: 'hard', rules: { super8: true, blitz: true }, story: '«BOSS FINALE: Decifra il codice definitivo prima di CIPHER-04!»' }
                ]
            }
        ]
    },
    quoridor: {
        guardian: 'DEDALO-9',
        chapters: [
            {
                name: 'Cap. 1 • Primo Labirinto',
                subtitle: 'Muri e Percorsi',
                levels: [
                    { title: 'Corsa al Bordo', diff: 'easy', rules: {}, story: '«Raggiungi la sponda opposta prima di DEDALO-9 usando i tuoi 10 muri!»' },
                    { title: 'Macerie Quantiche', diff: 'easy', rules: { bh: true }, story: '«3 caselle sono Buchi Neri invalicabili: aggirale!»' },
                    { title: 'Passo Lampo', diff: 'medium', rules: { blitz: true }, story: '«Blitz 15s: piazza muri o avanza senza esitare!»' },
                    { title: 'Muro Fantasma', diff: 'medium', rules: { powerups: true }, story: '«Sblocca il potere Demolizione per rimuovere un muro avversario!»' },
                    { title: 'Labirinto Chiuso', diff: 'hard', rules: { bh: true, powerups: true }, story: '«DEDALO-9 calcola il percorso minimo BFS ad ogni turno!»' },
                    { title: 'Dedalo DEDALO-9', diff: 'hard', rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS CAP. 1: Blitz 15s, Buchi Neri e Demolizione!»' }
                ]
            },
            {
                name: 'Cap. 2 • L\'Arte del Muro',
                subtitle: 'Deviazioni Lunghe',
                levels: [
                    { title: 'Deviazione', diff: 'easy', rules: {}, story: '«Non sprecare i muri all\'inizio: aspetta il momento di massimo effetto.»' },
                    { title: 'Faglia Stretta', diff: 'medium', rules: { bh: true }, story: '«Usa i Buchi Neri come se fossero muri gratuiti!»' },
                    { title: 'Demolizione Rapida', diff: 'medium', rules: { blitz: true, powerups: true }, story: '«15s per decidere se costruire o abbattere.»' },
                    { title: 'Salto sulla Pedina', diff: 'medium', rules: {}, story: '«Quando sei faccia a faccia con l\'IA puoi saltarla!»' },
                    { title: 'Corridoio Minato', diff: 'medium', rules: { bh: true, blitz: true }, story: '«Scatto nel labirinto sotto cronometro.»' },
                    { title: 'Architetto DEDALO', diff: 'hard', rules: { bh: true }, story: '«BOSS CAP. 2: DEDALO-9 costruisce labirinti perfetti.»' }
                ]
            },
            {
                name: 'Cap. 3 • Ingegneria Tattica',
                subtitle: 'Zero Vie Brevi',
                levels: [
                    { title: 'Muri Gemelli', diff: 'medium', rules: {}, story: '«Ricorda che è vietato chiudere completamente l\'avversario!»' },
                    { title: 'Breccia', diff: 'medium', rules: { powerups: true }, story: '«Conserva la Demolizione per l\'ultimo muro davanti al traguardo.»' },
                    { title: 'Blitz 9×9', diff: 'hard', rules: { blitz: true }, story: '«IA Difficile a ritmo serrato di 15 secondi.»' },
                    { title: 'Triplo Ostacolo', diff: 'hard', rules: { bh: true, powerups: true }, story: '«Combina Buchi Neri e Demolizione tattica.»' },
                    { title: 'Senza Respiro', diff: 'hard', rules: { blitz: true, bh: true }, story: '«15s tra le singolarità del labirinto.»' },
                    { title: 'Minotauro GRID', diff: 'hard', rules: { blitz: true, powerups: true }, story: '«BOSS CAP. 3: Sfondamento veloce contro DEDALO-9!»' }
                ]
            },
            {
                name: 'Cap. 4 • Dedalo d\'Acciaio',
                subtitle: 'Calcolo BFS',
                levels: [
                    { title: 'Scorta Esaurita', diff: 'medium', rules: { blitz: true }, story: '«Finisci i muri prima dell\'IA solo se sei avanti nella corsa!»' },
                    { title: 'Pura Corsa', diff: 'hard', rules: {}, story: '«Quoridor classico al livello più alto.»' },
                    { title: 'Labirinto Nero', diff: 'hard', rules: { bh: true }, story: '«Le 3 singolarità rendono ogni muro letale.»' },
                    { title: 'Assalto Esplosivo', diff: 'hard', rules: { blitz: true, powerups: true }, story: '«Velocità e demolizione contro IA massima.»' },
                    { title: 'Morsa Centrale', diff: 'hard', rules: { bh: true, blitz: true }, story: '«Nessuna tregua sui 9×9.»' },
                    { title: 'DEDALO-9 Prime', diff: 'hard', rules: { bh: true, powerups: true }, story: '«BOSS CAP. 4: Il labirinto più complesso!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo GRID',
                subtitle: 'Uscita Finale',
                levels: [
                    { title: 'Soglia 9×9', diff: 'hard', rules: {}, story: '«Duello classico senza aiuti.»' },
                    { title: 'Faglia Finale', diff: 'hard', rules: { bh: true }, story: '«Buchi Neri al massimo livello.»' },
                    { title: 'Corsa Estrema', diff: 'hard', rules: { blitz: true }, story: '«15s per mossa contro DEDALO-9.»' },
                    { title: 'Breccia Omega', diff: 'hard', rules: { bh: true, powerups: true }, story: '«Usa ogni risorsa per superare il blocco.»' },
                    { title: 'Ultimo Muro', diff: 'hard', rules: { blitz: true, bh: true }, story: '«Penultimo scontro prima dell\'uscita.»' },
                    { title: 'DEDALO-9 Supremo', diff: 'hard', rules: { blitz: true, bh: true, powerups: true }, story: '«BOSS FINALE: Blitz, Buchi Neri e Demolizione al massimo!»' }
                ]
            }
        ]
    },
    chess: {
        guardian: 'KASPAR-X',
        chapters: [
            {
                name: 'Cap. 1 • Apertura Neurale',
                subtitle: 'Controllo del Centro',
                levels: [
                    { title: 'Prima Apertura', diff: 'easy', rules: {}, story: '«Controlla il centro, arrocca presto e dai Scacco Matto a KASPAR-X!»' },
                    { title: 'Scacco Lampo', diff: 'medium', rules: { blitz: true }, story: '«Blitz 20s per mossa: calcola le tattiche al volo!»' },
                    { title: 'Chess960', diff: 'medium', rules: { chess960: true }, story: '«Scacchi Casuali di Fischer: i pezzi posteriori partono mescolati!»' },
                    { title: 'Senza Regina', diff: 'hard', rules: { noqueen: true }, story: '«Sfida epica: inizi senza Donna contro IA!»' },
                    { title: 'Gran Maestro', diff: 'hard', rules: {}, story: '«KASPAR-X calcola con potatura Alpha-Beta profonda!»' },
                    { title: 'Trono KASPAR-X', diff: 'hard', rules: { blitz: true, chess960: true }, story: '«BOSS CAP. 1: Chess960 + Blitz 20s contro KASPAR-X!»' }
                ]
            },
            {
                name: 'Cap. 2 • Tattica Pura',
                subtitle: 'Forchette e Inchiodature',
                levels: [
                    { title: 'Doppio Cavallo', diff: 'easy', rules: {}, story: '«Cerca forchette di Cavallo su Re e Torre!»' },
                    { title: 'Sviluppo Rapido', diff: 'medium', rules: { blitz: true }, story: '«Non muovere lo stesso pezzo due volte in apertura.»' },
                    { title: 'Matrice 960', diff: 'medium', rules: { chess960: true }, story: '«Adattati subito a una prima traversa inedita.»' },
                    { title: 'Impresa Solitaria', diff: 'medium', rules: { noqueen: true }, story: '«Coordina Torri, Alfieri e Cavalli senza la Donna.»' },
                    { title: 'Lampo 960', diff: 'medium', rules: { blitz: true, chess960: true }, story: '«20s per orientarti nella posizione casuale!»' },
                    { title: 'Alfiere d\'Acciaio', diff: 'hard', rules: {}, story: '«BOSS CAP. 2: IA Difficile su scacchiera classica.»' }
                ]
            },
            {
                name: 'Cap. 3 • Mediogioco Critico',
                subtitle: 'Attacco al Re',
                levels: [
                    { title: 'Arrocco Opposto', diff: 'medium', rules: {}, story: '«Lancia i pedoni contro l\'arrocco avversario!»' },
                    { title: 'Torre Aperta', diff: 'medium', rules: { blitz: true }, story: '«Occupa le colonne aperte in meno di 20 secondi.»' },
                    { title: 'Caos di Fischer', diff: 'hard', rules: { chess960: true }, story: '«Chess960 contro IA Difficile: niente teoria a memoria!»' },
                    { title: 'Sfida Asimmetrica', diff: 'hard', rules: { noqueen: true }, story: '«Vinci senza la tua Donna contro IA Difficile!»' },
                    { title: 'Tempesta 20s', diff: 'hard', rules: { blitz: true }, story: '«Scacchi Blitz al massimo livello.»' },
                    { title: 'Torre Nera', diff: 'hard', rules: { blitz: true, noqueen: true }, story: '«BOSS CAP. 3: Senza Regina e a tempo Blitz!»' }
                ]
            },
            {
                name: 'Cap. 4 • Finali di Precisione',
                subtitle: 'Promozione Pedoni',
                levels: [
                    { title: 'Pedone Passato', diff: 'medium', rules: { blitz: true }, story: '«Spingi il tuo pedone libero verso l\'ottava traversa.»' },
                    { title: 'Pura Strategia', diff: 'hard', rules: {}, story: '«Ogni singolo pedone fa la differenza nel finale.»' },
                    { title: '960 Avanzato', diff: 'hard', rules: { chess960: true }, story: '«Posizione casuale contro il miglior motore di KASPAR-X.»' },
                    { title: 'Senza Scudo', diff: 'hard', rules: { noqueen: true }, story: '«Sopravvivi e contrattacca senza Donna.»' },
                    { title: 'Turbo 960', diff: 'hard', rules: { blitz: true, chess960: true }, story: '«20s su scacchiera casuale!»' },
                    { title: 'KASPAR-X Prime', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 4: Precisione da Grande Maestro!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo APEX',
                subtitle: 'Scacco Matto Finale',
                levels: [
                    { title: 'Sfida Classica', diff: 'hard', rules: {}, story: '«La partita regina contro KASPAR-X al massimo.»' },
                    { title: 'Scacco 960', diff: 'hard', rules: { chess960: true }, story: '«Nessuna apertura imparata: puro talento.»' },
                    { title: 'Blitz Supremo', diff: 'hard', rules: { blitz: true }, story: '«20 secondi per mossa dall\'inizio al matto.»' },
                    { title: 'Onore del Cavaliere', diff: 'hard', rules: { noqueen: true }, story: '«Senza Donna contro IA al massimo!»' },
                    { title: 'Ultima Difesa', diff: 'hard', rules: { blitz: true, chess960: true }, story: '«Penultimo duello prima del Trono.»' },
                    { title: 'KASPAR-X Supremo', diff: 'hard', rules: { blitz: true, chess960: true, noqueen: true }, story: '«BOSS FINALE: Chess960, Blitz 20s e Senza Regina!»' }
                ]
            }
        ]
    },
    hexon: {
        guardian: 'HEX-09',
        chapters: [
            {
                name: 'Cap. 1 • Primo Ponte',
                subtitle: 'Basi Esagonali 9×9',
                levels: [
                    { title: 'Origine Ciano', diff: 'easy', rules: {}, story: '«Collega il lato superiore e quello inferiore con una catena continua.»' },
                    { title: 'Asse Centrale', diff: 'easy', rules: {}, story: '«Controlla gli esagoni centrali per guadagnare vantaggio su entrambi i fronti.»' },
                    { title: 'Taglio Rapido', diff: 'easy', rules: {}, story: '«Impedisci alla scia fuchsia di attraversare la colonna centrale.»' },
                    { title: 'Scatto Esagonale', diff: 'medium', rules: { blitz: true }, story: '«Timer Blitz 18s attivo: collega i nodi senza esitare!»' },
                    { title: 'Doppia Minaccia', diff: 'medium', rules: {}, story: '«Costruisci due strade parallele così l\'IA non potrà fermarle entrambe.»' },
                    { title: 'Sentinella HEX-1', diff: 'medium', rules: { blitz: true }, story: '«BOSS CAP. 1: supera la prima difesa di HEX-09 sotto pressione Blitz!»' }
                ]
            },
            {
                name: 'Cap. 2 • Ponti Virtuali',
                subtitle: 'Connessioni a Due Vie',
                levels: [
                    { title: 'Salto Diagonale', diff: 'medium', rules: {}, story: '«Lascia uno spazio tra due pedine: se l\'IA blocca un lato, prendi l\'altro!»' },
                    { title: 'Pressione Laterale', diff: 'medium', rules: {}, story: '«HEX-09 attacca dai bordi: chiudi i varchi in tempo.»' },
                    { title: 'Blitz Tattico', diff: 'medium', rules: { blitz: true }, story: '«18 secondi per trovare il ponte migliore.»' },
                    { title: 'Nodo Stretto', diff: 'medium', rules: {}, story: '«Ogni mossa conta in uno scontro equilibrato al centro.»' },
                    { title: 'Corsa al Bordo', diff: 'hard', rules: {}, story: '«HEX-09 calcola i percorsi minimi in tempo reale: anticipalo!»' },
                    { title: 'Guardiano del Ponte', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 2: batti la variante veloce di HEX-09!»' }
                ]
            },
            {
                name: 'Cap. 3 • Rete Neurale',
                subtitle: 'Scontri al Centro',
                levels: [
                    { title: 'Incrocio Critico', diff: 'medium', rules: {}, story: '«Difendi la diagonale principale prima di chiudere il ponte.»' },
                    { title: 'Contro-Ponte', diff: 'medium', rules: { blitz: true }, story: '«Spezza la catena nemica in modalità Blitz.»' },
                    { title: 'Maglia Stretta', diff: 'hard', rules: {}, story: '«Pochi spazi liberi al centro: trova la deviazione vincente.»' },
                    { title: 'Tempesta Ciano', diff: 'hard', rules: { blitz: true }, story: '«Velocità massima e zero margine d\'errore.»' },
                    { title: 'Assedio Fuchsia', diff: 'hard', rules: {}, story: '«HEX-09 spinge da sinistra a destra senza sosta.»' },
                    { title: 'Architetto HEX', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 3: dimostra la tua padronanza dei ponti virtuali!»' }
                ]
            },
            {
                name: 'Cap. 4 • Geometria Pura',
                subtitle: 'Alta Difficoltà',
                levels: [
                    { title: 'Bivio Segreto', diff: 'medium', rules: {}, story: '«Sfrutta i bordi laterali per aggirare il muro nemico.»' },
                    { title: 'Riflesso Lampo', diff: 'hard', rules: { blitz: true }, story: '«18s a turno contro la logica 0-1 BFS!»' },
                    { title: 'Doppia Catena', diff: 'hard', rules: {}, story: '«Unisci due gruppi separati in un\'unica rete invincibile.»' },
                    { title: 'Senza Tregua', diff: 'hard', rules: { blitz: true }, story: '«Ritmo serrato dalla prima all\'ultima mossa.»' },
                    { title: 'Labirinto 9×9', diff: 'hard', rules: {}, story: '«Trova l\'unico corridoio libero attraverso il blocco fuchsia.»' },
                    { title: 'HEX-09 Prime', diff: 'hard', rules: { blitz: true }, story: '«BOSS CAP. 4: penultima barriera prima del Nucleo Finale!»' }
                ]
            },
            {
                name: 'Cap. 5 • Nucleo HEX-09',
                subtitle: 'Sfida Finale',
                levels: [
                    { title: 'Soglia Suprema', diff: 'hard', rules: {}, story: '«Solo i migliori arrivano al Capitolo 5.»' },
                    { title: 'Blitz Finale', diff: 'hard', rules: { blitz: true }, story: '«18 secondi per ogni connessione decisiva.»' },
                    { title: 'Controllo Totale', diff: 'hard', rules: {}, story: '«Domina l\'intera scacchiera esagonale senza concedere aperture.»' },
                    { title: 'Duello Istantaneo', diff: 'hard', rules: { blitz: true }, story: '«Velocità estrema contro l\'algoritmo più forte.»' },
                    { title: 'Ultima Maglia', diff: 'hard', rules: {}, story: '«Un ultimo passo prima del Boss Finale.»' },
                    { title: 'HEX-09 Supremo', diff: 'hard', rules: { blitz: true }, story: '«BOSS FINALE: sconfiggi HEX-09 al massimo della potenza in modalità Blitz!»' }
                ]
            }
        ]
    }
};

export const ARCADE_STORIES = Object.fromEntries(
    Object.entries(RAW_STORIES).map(([id, cfg]) => [id, build30Levels(cfg)])
);
