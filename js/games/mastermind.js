// =========================================================================
// MASTERMIND DUELLO NEON (Regole Ufficiali Invicta: 4 Pioli, Pioli Esatti ●
// e Parziali ○, Turno di Pareggio Ufficiale, IA Deduttiva di Knuth & Online Sicuro)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer, setArcTurnUI,
    finishArcadeGame, showPassDeviceScreen, showFloatingScoreBadge
} from '../core/arcade-engine.js';
import {
    dropMastermindPeg3D, bounceMastermindClues3D
} from '../core/anim3d.js';

export const MM_COLORS = [
    { id: 0, name: 'Ciano',    hex: '#22d3ee', bg: 'rgba(34,211,238,0.24)',  sym: '●' },
    { id: 1, name: 'Fuchsia',  hex: '#e879f9', bg: 'rgba(232,121,249,0.24)', sym: '◆' },
    { id: 2, name: 'Ambra',    hex: '#fbbf24', bg: 'rgba(251,191,36,0.24)',  sym: '▲' },
    { id: 3, name: 'Smeraldo', hex: '#10b981', bg: 'rgba(16,185,129,0.24)',  sym: '■' },
    { id: 4, name: 'Viola',    hex: '#818cf8', bg: 'rgba(129,140,248,0.24)', sym: '★' },
    { id: 5, name: 'Corallo',  hex: '#f43f5e', bg: 'rgba(244,63,94,0.24)',   sym: '⬢' },
    { id: 6, name: 'Ghiaccio', hex: '#e2e8f0', bg: 'rgba(226,232,240,0.22)', sym: '✦' },
    { id: 7, name: 'Arancio',  hex: '#fb923c', bg: 'rgba(251,146,60,0.24)',  sym: '▼' }
];

const CODE_LEN = 4;
const DEFAULT_MAX_TRIES = 8;

function getPaletteSize() {
    return ArcadeState.variants.super8 ? 8 : 6;
}

export function generateRandomSecretCode(numColors = 6, noDup = false) {
    if (noDup) {
        const pool = Array.from({ length: numColors }, (_, i) => i);
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        return pool.slice(0, CODE_LEN);
    }
    return Array.from({ length: CODE_LEN }, () => Math.floor(Math.random() * numColors));
}

// Algoritmo ufficiale Invicta Mastermind per il calcolo dei pioli chiave:
// 1. Conta corrispondenze esatte (colore + posizione) -> exact (● Oro)
// 2. Sui restanti slot, conta i colori comuni senza doppio conteggio -> partial (○ Bianco)
export function evalMastermindGuess(secret, guess) {
    let exact = 0;
    let partial = 0;
    const sRem = [0, 0, 0, 0, 0, 0, 0, 0];
    const gRem = [0, 0, 0, 0, 0, 0, 0, 0];

    for (let i = 0; i < CODE_LEN; i++) {
        if (guess[i] === secret[i]) {
            exact++;
        } else {
            if (secret[i] >= 0 && secret[i] < 8) sRem[secret[i]]++;
            if (guess[i] >= 0 && guess[i] < 8) gRem[guess[i]]++;
        }
    }
    for (let c = 0; c < 8; c++) {
        partial += Math.min(sRem[c], gRem[c]);
    }
    return { exact, partial };
}

export function initMastermind() {
    const numColors = getPaletteSize();
    const noDup = !!ArcadeState.variants.nodup;
    const isPuzzle = ArcadeState.subMode === 'puzzle';
    const isSpectator = ArcadeState.mode === 'spectator';

    ArcadeState.data = {
        phase: (isPuzzle || isSpectator) ? 'battle' : 'setup', // Ogni giocatore sceglie prima il proprio codice segreto!
        setupPlayer: ArcadeState.mode === 'online' ? (ArcadeState.mySymbol || 'X') : 'X',
        setupDraft: [null, null, null, null],
        setupSlot: 0,
        codeReady: { X: isPuzzle, O: isPuzzle },
        myOwnSecret: null,
        numColors,
        noDup,
        maxAttempts: DEFAULT_MAX_TRIES,
        starter: 'X',
        codes: {
            X: generateRandomSecretCode(numColors, noDup), // Codice segreto che X deve decifrare (scelto da O)
            O: generateRandomSecretCode(numColors, noDup)  // Codice segreto che O deve decifrare (scelto da X)
        },
        revealedCodes: null, // Popolato a fine partita (o online dal server)
        attempts: { X: [], O: [] }, // [{ guess: [0,1,2,3], exact: 1, partial: 2 }]
        crackedBy: { X: null, O: null }, // Numero del tentativo in cui ha indovinato
        lastChance: false,
        draft: [null, null, null, null],
        cursorSlot: 0,
        viewingTab: null, // null = segue giocatore attivo/proprio, oppure 'X' | 'O'
        secureOnline: ArcadeState.mode === 'online' || isSpectator,
        lastMsg: '',
        history: []
    };

    renderMastermind();
    updateMastermindHUD();
    if (ArcadeState.data.phase === 'battle') scheduleMastermindTimer();
}

function scheduleMastermindTimer() {
    startArcTimer(20, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        if (ArcadeState.data && ArcadeState.data.codes) {
            ArcadeState.data.revealedCodes = ArcadeState.data.codes;
        }
        renderMastermind();
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

function renderPegHTML(colorId, extraCls = '') {
    if (colorId === null || colorId === undefined || colorId < 0) {
        return `<span class="mm-peg mm-peg-empty ${extraCls}"></span>`;
    }
    const c = MM_COLORS[colorId] || MM_COLORS[0];
    return `<span class="mm-peg ${extraCls}" style="--peg-hex:${c.hex}; --peg-bg:${c.bg};" title="${c.name}">${c.sym}</span>`;
}

export function updateMastermindHUD() {
    const d = ArcadeState.data;
    let who = ArcadeState.currentPlayer;
    if (d.phase === 'setup') {
        if (ArcadeState.mode === 'online') who = ArcadeState.mySymbol || 'X';
        else if (ArcadeState.mode === 'local') who = d.setupPlayer || 'X';
        else who = 'X';
    }
    setArcTurnUI(who, who === 'X' ? 'player-x' : 'player-o');

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        if (d.phase === 'setup') {
            const rX = d.codeReady?.X ? '✓' : '…';
            const rO = d.codeReady?.O ? '✓' : '…';
            pills.innerHTML = `
                <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Codice X: ${rX}</span>
                <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">Codice O: ${rO}</span>
            `;
        } else {
            const xT = (d.attempts?.X || []).length;
            const oT = (d.attempts?.O || []).length;
            const maxT = d.maxAttempts || DEFAULT_MAX_TRIES;
            const tags = [];
            if (d.noDup || ArcadeState.variants.nodup) tags.push('No Doppi');
            if (d.numColors === 8 || ArcadeState.variants.super8) tags.push('8 Colori');
            pills.innerHTML = `
                <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${xT}/${maxT}</span>
                <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${oT}/${maxT}</span>
                ${tags.length ? `<span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">${tags.join('•')}</span>` : ''}
            `;
        }
    }

    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = d.phase === 'battle' && (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }
}

// =========================================================================
// SETUP CODICE SEGRETO (Ogni giocatore sceglie il proprio codice prima di iniziare!)
// =========================================================================
export function mmSetupPickColor(colorId) {
    const d = ArcadeState.data;
    if (d.phase !== 'setup' || ArcadeState.isThinking) return;
    if (ArcadeState.mode === 'online' && (!ArcadeState.isActive || d.codeReady?.[ArcadeState.mySymbol])) return;
    const noDup = !!(d.noDup || ArcadeState.variants.nodup);
    if (noDup && d.setupDraft.includes(colorId) && d.setupDraft[d.setupSlot] !== colorId) {
        playSound('error');
        showArcToast('⚠️ Variante Senza Doppi attiva: scegli 4 colori tutti diversi!');
        return;
    }
    d.setupDraft[d.setupSlot] = colorId;
    d._lastPickedSetupSlot = d.setupSlot;
    const nextEmpty = d.setupDraft.findIndex((v, idx) => idx > d.setupSlot && v === null);
    if (nextEmpty >= 0) d.setupSlot = nextEmpty;
    else {
        const anyEmpty = d.setupDraft.findIndex(v => v === null);
        if (anyEmpty >= 0) d.setupSlot = anyEmpty;
        else d.setupSlot = Math.min(CODE_LEN - 1, d.setupSlot + 1);
    }
    playSound('pop');
    triggerVibe(12);
    renderMastermind();
}

export function mmSetupSelectSlot(idx) {
    const d = ArcadeState.data;
    if (d.phase !== 'setup' || ArcadeState.isThinking) return;
    if (ArcadeState.mode === 'online' && (!ArcadeState.isActive || d.codeReady?.[ArcadeState.mySymbol])) return;
    d.setupSlot = idx;
    playSound('pop');
    renderMastermind();
}

export function mmSetupClearSlot() {
    const d = ArcadeState.data;
    if (d.phase !== 'setup' || ArcadeState.isThinking) return;
    if (ArcadeState.mode === 'online' && (!ArcadeState.isActive || d.codeReady?.[ArcadeState.mySymbol])) return;
    if (d.setupDraft[d.setupSlot] !== null) {
        d.setupDraft[d.setupSlot] = null;
    } else {
        const lastFilled = [3, 2, 1, 0].find(i => d.setupDraft[i] !== null);
        if (lastFilled !== undefined) {
            d.setupDraft[lastFilled] = null;
            d.setupSlot = lastFilled;
        }
    }
    playSound('pop');
    renderMastermind();
}

export function mmSetupFillRandomDraft() {
    const d = ArcadeState.data;
    if (d.phase !== 'setup' || ArcadeState.isThinking) return;
    if (ArcadeState.mode === 'online' && (!ArcadeState.isActive || d.codeReady?.[ArcadeState.mySymbol])) return;
    const nCol = d.numColors || getPaletteSize();
    const noDup = !!(d.noDup || ArcadeState.variants.nodup);
    d.setupDraft = generateRandomSecretCode(nCol, noDup);
    d.setupSlot = CODE_LEN - 1;
    playSound('pop');
    triggerVibe(10);
    renderMastermind();
}

export function mmSetupRandomStartBoth() {
    const d = ArcadeState.data;
    const nCol = d.numColors || getPaletteSize();
    const noDup = !!(d.noDup || ArcadeState.variants.nodup);
    d.codes.X = generateRandomSecretCode(nCol, noDup);
    d.codes.O = generateRandomSecretCode(nCol, noDup);
    d.codeReady = { X: true, O: true };
    d.phase = 'battle';
    ArcadeState.currentPlayer = d.starter || 'X';
    playSound('win-small');
    renderMastermind();
    updateMastermindHUD();
    scheduleMastermindTimer();
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        scheduleMastermindAI();
    }
}

export async function mmSetupConfirmSecret() {
    const d = ArcadeState.data;
    if (d.phase !== 'setup' || ArcadeState.isThinking) return;
    if (d.setupDraft.some(v => v === null)) {
        playSound('error');
        showArcToast('Scegli tutti i 4 pioli del tuo codice segreto!');
        return;
    }
    const chosen = d.setupDraft.slice();
    const noDup = !!(d.noDup || ArcadeState.variants.nodup);
    if (noDup && new Set(chosen).size !== CODE_LEN) {
        playSound('error');
        showArcToast('⚠️ Senza Doppi attivo: scegli 4 colori tutti diversi!');
        return;
    }

    // 1. Modalità Online: invia il proprio codice segreto al server!
    if (ArcadeState.mode === 'online') {
        if (!ArcadeState.isActive) {
            showArcToast('Attendi che l\'avversario entri nella stanza!');
            return;
        }
        const mySym = ArcadeState.mySymbol || 'X';
        if (d.codeReady?.[mySym]) return;
        d.myOwnSecret = chosen;
        if (fb.functions && fb.httpsCallable && ArcadeState.roomCode) {
            ArcadeState.isThinking = true;
            renderMastermind();
            try {
                await callOnlineAction({
                    action: 'mastermindSetCode',
                    code: ArcadeState.roomCode,
                    secret: chosen
                });
                d.codeReady = { ...(d.codeReady || {}), [mySym]: true };
                playSound('vault');
            } catch (e) {
                showArcToast(e?.message || '⚠️ Impossibile salvare il codice segreto.');
            } finally {
                ArcadeState.isThinking = false;
                renderMastermind();
                updateMastermindHUD();
            }
        } else {
            const oppSym = mySym === 'X' ? 'O' : 'X';
            d.codes[oppSym] = chosen;
            d.codeReady = { ...(d.codeReady || {}), [mySym]: true };
            if (d.codeReady.X && d.codeReady.O) {
                d.phase = 'battle';
                ArcadeState.currentPlayer = d.starter || 'X';
            }
            playSound('vault');
            renderMastermind();
            updateMastermindHUD();
            if (AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
        }
        return;
    }

    // 2. Modalità Locale 2G: X sceglie per O, poi passa il telefono a O che sceglie per X!
    if (ArcadeState.mode === 'local') {
        const targetPlayer = d.setupPlayer === 'X' ? 'O' : 'X';
        d.codes[targetPlayer] = chosen;
        d.codeReady[d.setupPlayer] = true;
        playSound('vault');

        if (d.setupPlayer === 'X') {
            d.setupPlayer = 'O';
            d.setupDraft = [null, null, null, null];
            d.setupSlot = 0;
            showPassDeviceScreen('O', () => {
                renderMastermind();
                updateMastermindHUD();
            });
        } else {
            d.phase = 'battle';
            ArcadeState.currentPlayer = 'X';
            d.starter = 'X';
            d.setupDraft = [null, null, null, null];
            showPassDeviceScreen('X', () => {
                renderMastermind();
                updateMastermindHUD();
                scheduleMastermindTimer();
            });
        }
        return;
    }

    // 3. Singolo vs IA (PC / Campagna / Scalata):
    // Il giocatore sceglie il proprio codice segreto (che l'IA dovrà indovinare!), mentre l'IA genera il suo per il giocatore!
    const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
    const aiSym = mySym === 'O' ? 'X' : 'O';
    const nCol = d.numColors || getPaletteSize();
    d.myOwnSecret = chosen;
    d.codes[aiSym] = chosen; // L'IA dovrà decifrare il codice creato dal giocatore!
    d.codes[mySym] = generateRandomSecretCode(nCol, noDup); // Il giocatore dovrà decifrare il codice segreto dell'IA!
    d.codeReady = { X: true, O: true };
    d.phase = 'battle';
    d.setupDraft = [null, null, null, null];
    const startSym = d.starter || 'X';
    ArcadeState.currentPlayer = startSym;
    playSound('vault');
    showArcToast('🔐 Codici impostati! Indovina il codice dell\'IA prima che decifri il tuo!');
    renderMastermind();
    updateMastermindHUD();
    if (AppCallbacks.onArcadeAfterMove && ArcadeState.mode !== 'online') {
        // Salva lo stato iniziale post-setup senza consumare mosse puzzle
    }
    scheduleMastermindTimer();
    if (startSym === aiSym && ArcadeState.isActive) {
        scheduleMastermindAI();
    }
}

// =========================================================================
// BATTLE INTERACTIONS (Selezione Pioli & Invio Tentativo)
// =========================================================================
export function mmSwitchViewTab(sym) {
    const d = ArcadeState.data;
    d.viewingTab = (sym === 'X' || sym === 'O') ? sym : null;
    playSound('pop');
    renderMastermind();
}

export function mmSelectSlot(idx) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.phase !== 'battle') return;
    d.viewingTab = null;
    d.cursorSlot = idx;
    playSound('pop');
    renderMastermind();
}

export function mmClearDraft() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.phase !== 'battle') return;
    d.viewingTab = null;
    if (d.draft[d.cursorSlot] !== null) {
        d.draft[d.cursorSlot] = null;
    } else {
        const lastFilled = [3, 2, 1, 0].find(i => d.draft[i] !== null);
        if (lastFilled !== undefined) {
            d.draft[lastFilled] = null;
            d.cursorSlot = lastFilled;
        }
    }
    playSound('pop');
    renderMastermind();
}

export function mmPickColor(colorId) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.phase !== 'battle') return;
    d.viewingTab = null;

    const noDup = !!(d.noDup || ArcadeState.variants.nodup);
    if (noDup && d.draft.includes(colorId) && d.draft[d.cursorSlot] !== colorId) {
        playSound('error');
        showArcToast('⚠️ Senza Doppi attivo: ogni piolo deve avere un colore diverso!');
        return;
    }

    d.draft[d.cursorSlot] = colorId;
    d._lastPickedDraftSlot = d.cursorSlot;
    const nextEmpty = d.draft.findIndex((v, idx) => idx > d.cursorSlot && v === null);
    if (nextEmpty >= 0) d.cursorSlot = nextEmpty;
    else {
        const anyEmpty = d.draft.findIndex(v => v === null);
        if (anyEmpty >= 0) d.cursorSlot = anyEmpty;
        else d.cursorSlot = Math.min(CODE_LEN - 1, d.cursorSlot + 1);
    }

    playSound('pop');
    triggerVibe(14);
    renderMastermind();
}

export async function mmSubmitGuess() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.phase !== 'battle') return;
    if (d.draft.some(v => v === null)) {
        playSound('error');
        showArcToast('Completa tutti i 4 slot prima di inviare il tentativo!');
        return;
    }
    const guess = d.draft.slice();
    const noDup = !!(d.noDup || ArcadeState.variants.nodup);
    if (noDup && new Set(guess).size !== CODE_LEN) {
        playSound('error');
        showArcToast('⚠️ Senza Doppi attivo: non puoi ripetere lo stesso colore!');
        return;
    }

    // Modalità Online Server-Authoritative (codici segreti custoditi sul server!)
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable && ArcadeState.roomCode) {
        ArcadeState.isThinking = true;
        d.draft = [null, null, null, null];
        d.cursorSlot = 0;
        renderMastermind();
        try {
            await callOnlineAction({
                action: 'mastermindGuess',
                code: ArcadeState.roomCode,
                guess
            });
        } catch (e) {
            showArcToast(e?.message || '⚠️ Impossibile inviare il tentativo.');
        } finally {
            ArcadeState.isThinking = false;
            renderMastermind();
        }
        return;
    }

    if (ArcadeState.mode !== 'online') {
        d.history.push({
            attempts: {
                X: d.attempts.X.map(a => ({ guess: [...a.guess], exact: a.exact, partial: a.partial })),
                O: d.attempts.O.map(a => ({ guess: [...a.guess], exact: a.exact, partial: a.partial }))
            },
            crackedBy: { ...d.crackedBy },
            lastChance: d.lastChance,
            cp: ArcadeState.currentPlayer
        });
        if (d.history.length > 16) d.history.shift();
    }

    d.draft = [null, null, null, null];
    d.cursorSlot = 0;
    d.viewingTab = null;
    executeMastermindGuess(guess);
}

function bestAttemptMetric(list) {
    let best = 0;
    for (const a of list) {
        const sc = a.exact * 10 + a.partial;
        if (sc > best) best = sc;
    }
    return best;
}

export function executeMastermindGuess(guess) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    const opp = mover === 'X' ? 'O' : 'X';
    const secret = d.codes[mover];
    const { exact, partial } = evalMastermindGuess(secret, guess);

    d.attempts[mover].push({ guess, exact, partial });
    d._lastSubmittedRow = { sym: mover, idx: d.attempts[mover].length - 1 };
    const tryNum = d.attempts[mover].length;

    if (exact === CODE_LEN) {
        d.crackedBy[mover] = tryNum;
        playSound('win-small');
        triggerVibe([25, 35, 45]);
        showFloatingScoreBadge(`🔓 CODICE VIOLATO! (${mover})`, mover === 'X' ? 'cyan' : 'fuchsia');
    } else if (exact >= 2) {
        playSound('capture');
        triggerVibe(22);
    } else {
        playSound('flip');
        triggerVibe(14);
    }

    // In modalità Puzzle: X gioca da solo contro il codice logico!
    if (ArcadeState.subMode === 'puzzle') {
        if (exact === CODE_LEN) {
            d.revealedCodes = d.codes;
            renderMastermind();
            updateMastermindHUD();
            finishArcadeGame('X', 'CODICE DECIFRATO!', `Hai risolto l'enigma logico con precisione!`);
            return;
        }
        renderMastermind();
        updateMastermindHUD();
        if (AppCallbacks.onArcadeAfterMove) AppCallbacks.onArcadeAfterMove('X');
        return;
    }

    const inv = !!ArcadeState.variants.inversa;
    const maxT = d.maxAttempts || DEFAULT_MAX_TRIES;
    const starter = d.starter || 'X';
    const secondP = starter === 'X' ? 'O' : 'X';

    // Controlla risoluzione fine partita con Regola Ufficiale di Pareggio (Equalizing Turn):
    // 1) Se stavamo nel turno di "Ultima Chance" per `secondP`:
    if (d.lastChance) {
        d.revealedCodes = d.codes;
        renderMastermind();
        updateMastermindHUD();
        if (d.crackedBy[secondP] !== null) {
            finishArcadeGame('D', 'PAREGGIO CRIPTATO!', `Entrambi hanno violato il codice al tentativo ${tryNum}!`);
        } else {
            const w = inv ? secondP : starter;
            finishArcadeGame(w, `${w} VINCE!`, `${starter} ha decifrato il codice in ${d.crackedBy[starter]} tentativi!`);
        }
        return;
    }

    // 2) Se `mover` ha appena violato il suo codice:
    if (exact === CODE_LEN) {
        if (mover === starter && d.attempts[secondP].length < tryNum) {
            // `secondP` ha diritto al suo ultimo tentativo per pareggiare!
            d.lastChance = true;
            d.lastMsg = `🚨 ${mover} ha violato il codice! Ultimo tentativo di pareggio per ${secondP}!`;
            showArcToast(d.lastMsg);
            ArcadeState.currentPlayer = secondP;
            renderMastermind();
            updateMastermindHUD();
            if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
            scheduleMastermindTimer();
            const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
            if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
                scheduleMastermindAI();
            }
            return;
        } else {
            // `secondP` ha violato il codice a parità di tentativi -> vince subito!
            d.revealedCodes = d.codes;
            renderMastermind();
            updateMastermindHUD();
            const w = inv ? opp : mover;
            const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
            finishArcadeGame(w, `${w} VINCE!`, `${mover} ha decifrato il codice segreto al tentativo ${tryNum}!`, `Vittorie Mastermind: ${(appStats.arcade.mastermind?.wins || 0) + (w === mySym ? 1 : 0)}`);
            return;
        }
    }

    // 3) Se entrambi hanno esaurito tutti gli 8 tentativi senza violare il codice:
    if (d.attempts.X.length >= maxT && d.attempts.O.length >= maxT) {
        d.revealedCodes = d.codes;
        renderMastermind();
        updateMastermindHUD();
        const bestX = bestAttemptMetric(d.attempts.X);
        const bestO = bestAttemptMetric(d.attempts.O);
        let w = 'D';
        if (bestX !== bestO) {
            w = inv ? (bestX < bestO ? 'X' : 'O') : (bestX > bestO ? 'X' : 'O');
        }
        const sub = w === 'D'
            ? `Nessuno ha violato il codice entro ${maxT} tentativi (Pari precisione)!`
            : `Codice inviolato: ${w} vince per miglior avvicinamento logico!`;
        finishArcadeGame(w, w === 'D' ? 'PAREGGIO!' : `${w} VINCE!`, sub);
        return;
    }

    // Passa il turno all'altro decodificatore
    ArcadeState.currentPlayer = opp;
    renderMastermind();
    updateMastermindHUD();

    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    scheduleMastermindTimer();

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        scheduleMastermindAI();
    }
}

// =========================================================================
// RENDERING PLANCIA MASTERMIND NEON (Compatta, Leggibile, Zero Scroll Esterno)
// =========================================================================
export function renderMastermind() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;
    wrap.innerHTML = '';
    footer.innerHTML = '';

    const numColors = d.numColors || getPaletteSize();

    // FASE SETUP: OGNI GIOCATORE SCEGLIE IL PROPRIO CODICE SEGRETO PRIMA DI INIZIARE!
    if (d.phase === 'setup') {
        const mySym = ArcadeState.mode === 'online'
            ? (ArcadeState.mySymbol || 'X')
            : (ArcadeState.mode === 'local' ? (d.setupPlayer || 'X') : (ArcadeState.mySymbol || 'X'));
        const targetLabel = ArcadeState.mode === 'online'
            ? (mySym === 'X' ? 'O' : 'X')
            : (ArcadeState.mode === 'local' ? (mySym === 'X' ? 'O' : 'X') : `l'IA (${mySym === 'O' ? 'X' : 'O'})`);

        const box = document.createElement('div');
        box.className = 'mm-setup-card';

        if (ArcadeState.mode === 'online' && !ArcadeState.isActive) {
            box.innerHTML = `
                <div class="text-xs font-extrabold uppercase tracking-wider text-amber-400 mb-1">
                    Stanza Online • In attesa dell'avversario
                </div>
                <p class="text-[11px] opacity-80">Non appena il secondo giocatore entra nella stanza, entrambi sceglierete il vostro codice segreto di 4 gemme.</p>
            `;
            wrap.appendChild(box);
            return;
        }

        if (ArcadeState.mode === 'online' && d.codeReady?.[mySym]) {
            const ownCode = d.myOwnSecret || [null, null, null, null];
            box.innerHTML = `
                <div class="text-xs font-extrabold uppercase tracking-wider text-emerald-400 mb-1">
                    🔒 Codice Segreto Confermato!
                </div>
                <p class="text-[11px] opacity-80 mb-3">In attesa che ${targetLabel} scelga il suo codice segreto per iniziare la sfida...</p>
                <div class="flex items-center justify-center gap-2 mb-2">
                    ${ownCode.map(col => renderPegHTML(col)).join('')}
                </div>
                <div class="text-[10px] opacity-65">L'avversario dovrà indovinare questa combinazione</div>
            `;
            wrap.appendChild(box);
            return;
        }

        const readyToConfirm = d.setupDraft.every(v => v !== null) && !ArcadeState.isThinking;
        box.innerHTML = `
            <div class="text-xs font-extrabold uppercase tracking-wider ${mySym === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'} mb-1">
                Giocatore ${mySym} • Scegli il tuo Codice Segreto
            </div>
            <p class="text-[11px] opacity-80 mb-3">Imposta i 4 pioli segreti che ${targetLabel} dovrà indovinare!</p>
            <div class="flex items-center justify-center gap-2 mb-3.5">
                ${d.setupDraft.map((col, idx) => `
                    <button type="button" onclick="mmSetupSelectSlot(${idx})" class="mm-slot-btn ${d.setupSlot === idx ? 'mm-slot-active' : ''}">
                        ${renderPegHTML(col)}
                    </button>
                `).join('')}
            </div>
            <div class="mm-palette-grid ${numColors > 6 ? 'mm-pal-8' : 'mm-pal-6'} mb-3.5">
                ${MM_COLORS.slice(0, numColors).map(c => `
                    <button type="button" onclick="mmSetupPickColor(${c.id})" class="mm-pal-btn" style="--peg-hex:${c.hex}; --peg-bg:${c.bg};">
                        <span class="mm-peg mm-peg-sm" style="--peg-hex:${c.hex}; --peg-bg:${c.bg};">${c.sym}</span>
                        <span class="text-[10px] font-bold truncate max-w-full">${c.name}</span>
                    </button>
                `).join('')}
            </div>
            <div class="flex gap-1.5 w-full">
                <button type="button" onclick="mmSetupClearSlot()" class="px-2.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs active:scale-95 shrink-0 border" style="border-color: var(--border-color);">⌫</button>
                <button type="button" onclick="mmSetupFillRandomDraft()" class="px-3 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold text-xs active:scale-95 shrink-0">🎲 Casuale</button>
                <button type="button" onclick="mmSetupConfirmSecret()" ${!readyToConfirm ? 'disabled' : ''} class="flex-1 py-2.5 rounded-xl font-extrabold text-xs active:scale-95 transition-all ${readyToConfirm ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_0_12px_rgba(16,185,129,0.35)]' : 'bg-slate-700 text-slate-400 opacity-60'}">✓ Conferma Codice</button>
            </div>
        `;
        wrap.appendChild(box);
        if (typeof d._lastPickedSetupSlot === 'number') {
            const slotBtns = box.querySelectorAll('.mm-slot-btn .mm-peg');
            const el = slotBtns[d._lastPickedSetupSlot];
            d._lastPickedSetupSlot = null;
            if (el) dropMastermindPeg3D(el, 0);
        }
        return;
    }

    // FASE BATTLE
    const cp = ArcadeState.currentPlayer;
    const defaultBoardOwner = ArcadeState.mode === 'online'
        ? ArcadeState.mySymbol
        : (ArcadeState.mode === 'pc' || ArcadeState.subMode === 'puzzle' ? (ArcadeState.mySymbol || 'X') : cp);
    const activeTab = d.viewingTab || defaultBoardOwner;
    const canAct = canArcadeHumanAct();
    const maxT = d.maxAttempts || DEFAULT_MAX_TRIES;
    const rows = d.attempts[activeTab] || [];

    const shell = document.createElement('div');
    shell.className = 'mm-shell';

    // 1. Selettore Scheda X / O + Rivelazione Codice Segreto a fine partita
    if (ArcadeState.subMode !== 'puzzle') {
        const tabs = document.createElement('div');
        tabs.className = 'mm-tabs-bar';
        const xDone = d.crackedBy?.X ? '🔓' : `${d.attempts.X.length}/${maxT}`;
        const oDone = d.crackedBy?.O ? '🔓' : `${d.attempts.O.length}/${maxT}`;
        tabs.innerHTML = `
            <button type="button" onclick="mmSwitchViewTab('X')" class="mm-tab-btn ${activeTab === 'X' ? 'mm-tab-active-x' : ''}">
                <span>Decoder X</span><span class="font-mono opacity-85">${xDone}</span>
            </button>
            <button type="button" onclick="mmSwitchViewTab('O')" class="mm-tab-btn ${activeTab === 'O' ? 'mm-tab-active-o' : ''}">
                <span>Decoder O</span><span class="font-mono opacity-85">${oDone}</span>
            </button>
        `;
        shell.appendChild(tabs);
    }

    // 2. Cassaforte Segreta:
    // - A fine partita mostra il codice segreto svelato;
    // - Durante la partita (in Singolo vs IA o Online, MAI in Locale 2G!), se stai osservando
    //   la scheda dell'avversario mostra il TUO codice segreto che lui sta cercando di indovinare!
    const myViewerSym = ArcadeState.mode === 'online' ? ArcadeState.mySymbol : (ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : null);
    const ownTargetForOpp = (ArcadeState.isActive && myViewerSym && activeTab !== myViewerSym && Array.isArray(d.myOwnSecret))
        ? d.myOwnSecret
        : null;
    const revealed = (!ArcadeState.isActive && (d.revealedCodes?.[activeTab] || (!d.secureOnline && d.codes?.[activeTab])))
        ? (d.revealedCodes?.[activeTab] || d.codes?.[activeTab])
        : null;

    const vault = document.createElement('div');
    vault.className = 'mm-vault-bar';
    if (revealed) {
        vault.innerHTML = `
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">🔓 Codice ${activeTab}:</span>
            <div class="flex items-center gap-1">${revealed.map(cid => renderPegHTML(cid, 'mm-peg-sm')).join('')}</div>
        `;
    } else if (ownTargetForOpp) {
        vault.innerHTML = `
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">🔒 Il tuo codice:</span>
            <div class="flex items-center gap-1">${ownTargetForOpp.map(cid => renderPegHTML(cid, 'mm-peg-sm')).join('')}</div>
        `;
    } else {
        vault.innerHTML = `
            <span class="text-[10px] font-bold opacity-80">● Oro = Esatto</span>
            <span class="text-[10px] opacity-40">|</span>
            <span class="text-[10px] font-bold opacity-80">○ Bianco = Pos. errata</span>
        `;
    }
    shell.appendChild(vault);

    // 3. Lista Tentativi (Max 8 righe compatte)
    const rowsWrap = document.createElement('div');
    rowsWrap.className = 'mm-rows-list';

    for (let r = 0; r < maxT; r++) {
        const entry = rows[r];
        const isCurrentInputRow = !entry && r === rows.length && activeTab === cp && canAct && ArcadeState.isActive;
        const rowEl = document.createElement('div');
        rowEl.className = 'mm-row'
            + (entry ? ' mm-row-filled' : '')
            + (entry && r === rows.length - 1 ? ' mm-row-latest' : '')
            + (isCurrentInputRow ? ' mm-row-active' : '');

        const numSpan = `<span class="mm-row-idx">${r + 1}</span>`;

        if (entry) {
            const pegsHtml = entry.guess.map(cid => renderPegHTML(cid, 'mm-peg-sm')).join('');
            const clues = [];
            for (let i = 0; i < entry.exact; i++) clues.push('<span class="mm-clue mm-clue-exact" title="Colore e posizione esatti"></span>');
            for (let i = 0; i < entry.partial; i++) clues.push('<span class="mm-clue mm-clue-partial" title="Colore presente in altra posizione"></span>');
            while (clues.length < CODE_LEN) clues.push('<span class="mm-clue mm-clue-none"></span>');

            rowEl.innerHTML = `
                ${numSpan}
                <div class="mm-row-pegs">${pegsHtml}</div>
                <div class="mm-row-clues">${clues.join('')}</div>
            `;
        } else if (isCurrentInputRow) {
            const draftHtml = d.draft.map((cid, sIdx) => `
                <button type="button" onclick="mmSelectSlot(${sIdx})" class="mm-slot-inline ${d.cursorSlot === sIdx ? 'mm-slot-active' : ''}">
                    ${renderPegHTML(cid, 'mm-peg-sm')}
                </button>
            `).join('');
            rowEl.innerHTML = `
                ${numSpan}
                <div class="mm-row-pegs">${draftHtml}</div>
                <div class="text-[10px] font-extrabold uppercase ${cp === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'} shrink-0">Tuo</div>
            `;
        } else {
            const emptyHtml = Array(CODE_LEN).fill('<span class="mm-peg mm-peg-empty mm-peg-sm opacity-35"></span>').join('');
            const emptyClues = Array(CODE_LEN).fill('<span class="mm-clue mm-clue-none"></span>').join('');
            rowEl.innerHTML = `
                ${numSpan}
                <div class="mm-row-pegs">${emptyHtml}</div>
                <div class="mm-row-clues opacity-40">${emptyClues}</div>
            `;
        }
        rowsWrap.appendChild(rowEl);
    }
    shell.appendChild(rowsWrap);

    // 4. Tastiera Colori + Pulsanti Azione dentro .mm-shell (così #arc-controls-footer button non allarga i tasti!)
    if (ArcadeState.isActive) {
        const isPeekOther = activeTab !== cp && canAct;
        const ready = d.draft.every(v => v !== null) && canAct;
        const btnEnabled = isPeekOther || ready;
        const btnAction = isPeekOther ? `mmSwitchViewTab('${cp}')` : 'mmSubmitGuess()';
        const ctrl = document.createElement('div');
        ctrl.className = 'mm-controls-wrap';
        ctrl.innerHTML = `
            <div class="mm-palette-bar ${numColors > 6 ? 'mm-bar-8' : 'mm-bar-6'}">
                ${MM_COLORS.slice(0, numColors).map(c => `
                    <button type="button" onclick="mmPickColor(${c.id})" ${!canAct ? 'disabled' : ''} class="mm-color-key" style="--peg-hex:${c.hex}; --peg-bg:${c.bg};" title="${c.name}">
                        <span class="mm-peg mm-peg-sm" style="--peg-hex:${c.hex}; --peg-bg:${c.bg};">${c.sym}</span>
                    </button>
                `).join('')}
            </div>
            <div class="flex gap-2 w-full">
                <button type="button" onclick="mmClearDraft()" ${!canAct ? 'disabled' : ''} class="px-3 py-2 rounded-xl border bg-slate-800 hover:bg-slate-700 text-xs font-bold active:scale-95 shrink-0" style="border-color: var(--border-color);">⌫ Cancella</button>
                <button type="button" onclick="${btnAction}" ${!btnEnabled ? 'disabled' : ''} class="flex-1 min-w-0 py-2 px-2 rounded-xl font-extrabold text-xs truncate transition-all active:scale-95 ${btnEnabled ? 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_0_14px_rgba(34,211,238,0.35)]' : 'bg-slate-700 text-slate-400 opacity-60'}">
                    ${isPeekOther ? `↩ Torna al tuo Decoder (${cp})` : '✓ Verifica Codice'}
                </button>
            </div>
        `;
        shell.appendChild(ctrl);
    }

    wrap.appendChild(shell);

    if (typeof d._lastPickedDraftSlot === 'number') {
        const slotBtns = shell.querySelectorAll('.mm-slot-inline .mm-peg');
        const el = slotBtns[d._lastPickedDraftSlot];
        d._lastPickedDraftSlot = null;
        if (el) dropMastermindPeg3D(el, 0);
    }
    if (d._lastSubmittedRow && d._lastSubmittedRow.sym === activeTab) {
        const latestRow = shell.querySelector('.mm-row-latest');
        d._lastSubmittedRow = null;
        if (latestRow) {
            latestRow.querySelectorAll('.mm-row-pegs .mm-peg').forEach((el, idx) => {
                dropMastermindPeg3D(el, idx * 55);
            });
            bounceMastermindClues3D(latestRow.querySelectorAll('.mm-clue:not(.mm-clue-none)'), 190);
        }
    }
}

// =========================================================================
// INTELLIGENZA ARTIFICIALE DEDUTTIVA (Eliminazione Candidati + Minimax Knuth)
// =========================================================================
function buildAllPossibleCodes(numColors, noDup) {
    const all = [];
    function rec(curr) {
        if (curr.length === CODE_LEN) {
            all.push(curr.slice());
            return;
        }
        for (let c = 0; c < numColors; c++) {
            if (noDup && curr.includes(c)) continue;
            curr.push(c);
            rec(curr);
            curr.pop();
        }
    }
    rec([]);
    return all;
}

export function getConsistentCandidates(historyList, numColors, noDup) {
    const all = buildAllPossibleCodes(numColors, noDup);
    if (!historyList || historyList.length === 0) return all;
    return all.filter(cand => {
        for (const item of historyList) {
            const res = evalMastermindGuess(cand, item.guess);
            if (res.exact !== item.exact || res.partial !== item.partial) return false;
        }
        return true;
    });
}

export function computeMastermindAIGuess(forSym = 'O', forceHard = false) {
    const d = ArcadeState.data;
    const numColors = d.numColors || getPaletteSize();
    const noDup = !!(d.noDup || ArcadeState.variants.nodup);
    const past = d.attempts[forSym] || [];
    const diff = forceHard ? 'hard' : ArcadeState.diff;

    // Prima mossa: apertura matematica di Knuth con permutazione casuale di colori e posizioni (100% isomorfa!)
    if (past.length === 0) {
        const palette = Array.from({ length: numColors }, (_, i) => i);
        for (let i = palette.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [palette[i], palette[j]] = [palette[j], palette[i]];
        }
        if (noDup) {
            return palette.slice(0, 4);
        }
        if (diff === 'hard' || diff === 'medium') {
            const openGuess = (diff === 'hard' && Math.random() < 0.65)
                ? [palette[0], palette[0], palette[1], palette[1]]
                : [palette[0], palette[0], palette[1], palette[2]];
            for (let i = openGuess.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [openGuess[i], openGuess[j]] = [openGuess[j], openGuess[i]];
            }
            return openGuess;
        }
        return generateRandomSecretCode(numColors, false);
    }

    const consistent = getConsistentCandidates(past, numColors, noDup);
    if (consistent.length === 0) return generateRandomSecretCode(numColors, noDup);
    if (consistent.length === 1 && (diff !== 'easy' || Math.random() < 0.65)) {
        return consistent[0];
    }

    if (diff === 'easy' && Math.random() < 0.5) {
        const all = buildAllPossibleCodes(numColors, noDup);
        const triedSet = new Set(past.map(a => a.guess.join(',')));
        const untried = all.filter(c => !triedSet.has(c.join(',')));
        if (untried.length > 0) return untried[Math.floor(Math.random() * untried.length)];
    }

    if (diff === 'hard' && consistent.length <= 220) {
        // Sceglie tra tutti i candidati a pari merito che minimizzano il caso peggiore della partizione (Knuth Minimax)
        let bestGuesses = [consistent[0]];
        let bestWorstBucket = Infinity;
        for (const g of consistent) {
            const buckets = new Int16Array(25);
            let maxB = 0;
            for (const s of consistent) {
                const { exact, partial } = evalMastermindGuess(s, g);
                const key = exact * 5 + partial;
                const val = ++buckets[key];
                if (val > maxB) maxB = val;
            }
            if (maxB < bestWorstBucket) {
                bestWorstBucket = maxB;
                bestGuesses = [g];
            } else if (maxB === bestWorstBucket) {
                bestGuesses.push(g);
            }
        }
        return bestGuesses[Math.floor(Math.random() * bestGuesses.length)];
    }

    return consistent[Math.floor(Math.random() * consistent.length)];
}

export function scheduleMastermindAI() {
    clearTimeout(ArcadeState.aiTimeout);
    if (ArcadeState.data?.phase !== 'battle') return;
    ArcadeState.isThinking = true;
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'mastermind' || ArcadeState.currentPlayer !== aiSym || ArcadeState.data?.phase !== 'battle') return;
        const guess = computeMastermindAIGuess(aiSym, false);
        if (guess) executeMastermindGuess(guess);
    }, 650);
}

registerGame('mastermind', {
    init: initMastermind,
    render: renderMastermind,
    updateHUD: updateMastermindHUD,
    scheduleAI: scheduleMastermindAI,
    aiOpeningMove() {
        const d = ArcadeState.data;
        const mySym = ArcadeState.mySymbol || 'X';
        const aiSym = mySym === 'O' ? 'X' : 'O';
        d.starter = aiSym;
        // Se il giocatore deve ancora scegliere il proprio codice segreto, lasciamo completare il setup!
        // Non appena conferma il codice, partirà automaticamente la prima mossa dell'IA.
        if (d.phase === 'setup') {
            ArcadeState.currentPlayer = mySym;
            updateMastermindHUD();
            renderMastermind();
            return;
        }
        ArcadeState.currentPlayer = aiSym;
        updateMastermindHUD();
        renderMastermind();
        scheduleMastermindAI();
    },
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.attempts = snap.attempts;
        d.crackedBy = snap.crackedBy;
        d.lastChance = snap.lastChance;
        d.draft = [null, null, null, null];
        d.cursorSlot = 0;
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderMastermind();
        updateMastermindHUD();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            phase: d.phase,
            setupPlayer: d.setupPlayer || 'X',
            codeReady: d.codeReady || { X: false, O: false },
            myOwnSecret: d.myOwnSecret || null,
            numColors: d.numColors,
            noDup: d.noDup,
            maxAttempts: d.maxAttempts,
            starter: d.starter,
            codes: d.codes,
            revealedCodes: d.revealedCodes || null,
            attempts: d.attempts,
            crackedBy: d.crackedBy,
            lastChance: d.lastChance,
            secureOnline: !!d.secureOnline,
            lastMsg: d.lastMsg || ''
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.phase = s.phase || 'battle';
        if (s.setupPlayer) d.setupPlayer = s.setupPlayer;
        d.codeReady = s.codeReady || { X: d.phase === 'battle', O: d.phase === 'battle' };
        if (s.myOwnSecret && ArcadeState.mode !== 'online') d.myOwnSecret = s.myOwnSecret;
        d.numColors = s.numColors || getPaletteSize();
        d.noDup = !!s.noDup;
        d.maxAttempts = s.maxAttempts || DEFAULT_MAX_TRIES;
        d.starter = s.starter || 'X';
        if (s.codes) d.codes = s.codes;
        d.revealedCodes = s.revealedCodes || null;
        d.attempts = s.attempts || { X: [], O: [] };
        d.crackedBy = s.crackedBy || { X: null, O: null };
        d.lastChance = !!s.lastChance;
        d.secureOnline = !!s.secureOnline;
        d.lastMsg = s.lastMsg || '';
        renderMastermind();
        updateMastermindHUD();
    }
});
