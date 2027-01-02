// =========================================================================
// ULTIMATE ARCADE — SHARED ARCADE ENGINE RUNTIME (NO MONKEY-PATCHING!)
// =========================================================================
import {
    AppNav, AppCallbacks, ARCADE_META, GAME_CATALOG, ArcadeState, appStats,
    saveStats, getGame, clearLocalSession, getGameElo,
    recordRecentGame, recordMatchHistory, progressDailyMissions,
    lastUnlockedTrophies, resetLastUnlockedTrophies
} from './state.js';
import { playSound, triggerVibe } from './audio.js';

export function canArcadeHumanAct() {
    if (!ArcadeState.isActive || ArcadeState.isThinking) return false;
    if (ArcadeState.mode === 'spectator') return false;
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer !== (ArcadeState.mySymbol || 'X')) return false;
    if (ArcadeState.mode === 'online' && ArcadeState.currentGame !== 'game2048' && ArcadeState.currentPlayer !== ArcadeState.mySymbol) return false;
    return true;
}

export function stopArcadeEngine() {
    ArcadeState.isActive = false;
    ArcadeState.isThinking = false;
    clearTimeout(ArcadeState.timerTimeout);
    clearTimeout(ArcadeState.aiTimeout);
    clearTimeout(ArcadeState.flipTimeout);
    clearTimeout(ArcadeState.toastTimeout);
    clearTimeout(ArcadeState.gameOverTimeout);
    clearInterval(ArcadeState.raceInterval);
    clearInterval(ArcadeState.hintCooldownInterval);
    ArcadeState.hintCooldownUntil = 0;
    clearInterval(ArcadeState.heartbeatInterval);
    clearInterval(ArcadeState.presenceCheckInterval);
    clearInterval(ArcadeState.hintCooldownInterval);
    ArcadeState.hintCooldownUntil = 0;

    const hideIds = [
        'arc-toast-banner', 'arc-campaign-dialogue-bar', 'arc-puzzle-moves-bar',
        'arc-room-info', 'fullscreen-chat-modal', 'arc-surrender-btn', 'arc-presence-pill',
        'board-review-bar', 'hint-btn'
    ];
    hideIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
    const tbc = document.getElementById('arc-timer-bar-container');
    if (tbc) tbc.style.display = 'none';
}

const RULE_OR_ERROR_TOAST_RE = /errore|non valid|obbligator|impossibile|senza doppi|fuori bordo|occupata|blocca|completa tutti|inserisci 5|non nel vocabolario|non ancora|esaurit|non hai|devi prima|non puoi|scadut|attendi|insufficient|nessuna cella|nessuna altra mossa|conflitto|overline|scegli tutti/i;

export function showArcToast(msg) {
    const tb = document.getElementById('arc-toast-banner');
    if (!tb) return;
    clearTimeout(ArcadeState.toastTimeout);

    const text = String(msg || '').trim();
    const isWarningIcon = (text.startsWith('⚠️') && !/l'ia ha/i.test(text)) || text.startsWith('🚨');
    const shouldShow = text.length > 0 && (isWarningIcon || RULE_OR_ERROR_TOAST_RE.test(text));
    if (!shouldShow) {
        tb.classList.add('hidden');
        tb.classList.remove('toast-pop');
        return;
    }

    tb.textContent = text;
    tb.classList.remove('hidden', 'toast-pop');
    void tb.offsetWidth;
    tb.classList.add('toast-pop');
    ArcadeState.toastTimeout = setTimeout(() => {
        if (tb) {
            tb.classList.add('hidden');
            tb.classList.remove('toast-pop');
        }
    }, 2350);
}

export function triggerScreenShake() {
    const wrap = document.getElementById('arc-board-wrapper');
    if (!wrap) return;
    wrap.classList.remove('screen-shake');
    void wrap.offsetWidth;
    wrap.classList.add('screen-shake');
    setTimeout(() => wrap.classList.remove('screen-shake'), 480);
}

export function startArcTimer(_seconds, _onExpire) {
    clearTimeout(ArcadeState.timerTimeout);
    const cont = document.getElementById('arc-timer-bar-container');
    if (cont) cont.style.display = 'none';
}

export function showFloatingScoreBadge(text, tone = 'amber') {
    const host = document.getElementById('arc-board-wrapper') || document.getElementById('board-container');
    if (!host) return;
    const badge = document.createElement('div');
    badge.className = `ua-float-badge ua-float-${tone}`;
    badge.textContent = text;
    host.appendChild(badge);
    setTimeout(() => { if (badge.parentNode) badge.parentNode.removeChild(badge); }, 1200);
}

const SCORE_GAMES = new Set([
    'othello', 'dots', 'mancala', 'briscola', 'scopa', 'domino',
    'yahtzee', 'blackjack', 'game2048', 'lexis', 'viper', 'spark', 'breaker', 'memory',
    'backgammon', 'battleship', 'checkers', 'chess', 'hexon', 'quoridor', 'mastermind', 'sudoku', 'matrixkiller', 'crown', 'tetrix', 'uno',
    'trio', 'clon', 'mill', 'mines'
]);

export function updateHintButton() {
    const btn = document.getElementById('hint-btn');
    if (btn) btn.classList.add('hidden');
}

export function handleGlobalHint() {
    // Hints disabled across all games
}

const BOT_ARCHETYPES = [
    { id: 'aggressive', label: 'Assaltatore', aggr: 1.0, pos: -0.2 },
    { id: 'tactical', label: 'Tattico', aggr: 0.45, pos: 0.6 },
    { id: 'positional', label: 'Stratega', aggr: -0.35, pos: 1.0 },
    { id: 'creative', label: 'Imprevedibile', aggr: 0.2, pos: -0.55 }
];
const _lastArchetypeByGame = new Map();
const _recentBotMoveMemory = new Map();
const _recentBookMemory = new Map();

function pickFreshArchetype(gameId) {
    const prev = _lastArchetypeByGame.get(gameId);
    const pool = BOT_ARCHETYPES.filter(a => a.id !== prev);
    const picked = pool[Math.floor(Math.random() * pool.length)] || BOT_ARCHETYPES[0];
    _lastArchetypeByGame.set(gameId, picked.id);
    return {
        ...picked,
        aggr: picked.aggr + (Math.random() - 0.5) * 0.35,
        pos: picked.pos + (Math.random() - 0.5) * 0.35,
        flipX: Math.random() < 0.5,
        flipY: Math.random() < 0.5,
        parity: Math.random() < 0.5 ? 0 : 1
    };
}

/**
 * Ruota garantendo scelte diverse tra partite consecutive nello stesso contesto/apertura.
 */
export function rotateBotBookChoice(contextKey, options) {
    if (!options || options.length === 0) return null;
    if (options.length === 1) return options[0];
    const memKey = `${ArcadeState.currentGame || 'arc'}:${contextKey}`;
    const recent = _recentBookMemory.get(memKey) || [];
    const serialize = (x) => {
        try { return typeof x === 'string' ? x : JSON.stringify(x); } catch (e) { return String(x); }
    };
    let fresh = options.filter(o => !recent.includes(serialize(o)));
    if (fresh.length === 0) fresh = options;
    const chosen = fresh[Math.floor(Math.random() * fresh.length)];
    const maxHist = Math.max(1, options.length - 1);
    const nextHist = [serialize(chosen), ...recent.filter(k => k !== serialize(chosen))].slice(0, maxHist);
    _recentBookMemory.set(memKey, nextHist);
    return chosen;
}

/**
 * Restituisce un tempo di risposta naturale e umano per il Bot (rapido su mosse ovvie/da libro,
 * riflessivo su scelte complesse), ispirato a Chess.com e 51 Worldwide Classics.
 */
export function getBotThinkDelayMs(pace = 'normal') {
    if (pace === 'fast') return 260 + Math.floor(Math.random() * 150);
    if (pace === 'deep') return 860 + Math.floor(Math.random() * 420);
    return 480 + Math.floor(Math.random() * 280);
}

/**
 * Sceglie una mossa tra le migliori valutate dall'IA in base alla difficoltà,
 * con memoria anti-ripetizione tra partite consecutive senza mai sacrificare mosse forzate.
 */
export function pickVariedBestMove(scoredMoves, diff = 'medium', baseSpread = 12, forcedThreshold = 5000) {
    if (!scoredMoves || scoredMoves.length === 0) return null;
    if (scoredMoves.length === 1) return scoredMoves[0].move;

    const turnSlot = (ArcadeState._botTurnIndex = (ArcadeState._botTurnIndex || 0) + 1);

    // Pre-shuffle per eliminare qualsiasi bias deterministico dovuto all'ordine di scansione (r=0..N, c=0..N)
    const shuffled = scoredMoves.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const sorted = shuffled.sort((a, b) => b.score - a.score);
    const best = sorted[0].score;

    if (best >= forcedThreshold) {
        const winning = sorted.filter(x => x.score >= forcedThreshold * 0.9);
        return winning[Math.floor(Math.random() * winning.length)].move;
    }
    if (Math.abs(best) >= forcedThreshold) {
        const tied = sorted.filter(x => Math.abs(x.score - best) <= 1e-6);
        return tied[Math.floor(Math.random() * tied.length)].move;
    }

    const isCreative = ArcadeState.botStyle?.id === 'creative';
    const mult = diff === 'easy' ? 2.8 : (diff === 'medium' ? 1.55 : (diff === 'hard' ? (isCreative ? 1.35 : 1.15) : 0.85));
    const relShare = diff === 'easy' ? 0.25 : (diff === 'medium' ? 0.16 : (diff === 'hard' ? 0.11 : 0.07));
    const relBand = Math.min(baseSpread * 2.2, Math.abs(best) * relShare);
    const margin = Math.max(baseSpread * mult, relBand);

    let pool = sorted.filter(x => (best - x.score) <= margin && x.score > -forcedThreshold);
    if (pool.length === 0) pool = [sorted[0]];

    const maxK = diff === 'easy' ? 5 : (diff === 'medium' ? 4 : (diff === 'hard' ? 4 : 3));
    if (pool.length > maxK) pool = pool.slice(0, maxK);

    const memKey = `${ArcadeState.currentGame || 'arc'}:slot${turnSlot}`;
    const recentKeys = turnSlot <= 10 ? (_recentBotMoveMemory.get(memKey) || []) : [];
    const serMove = (m) => {
        try { return JSON.stringify(m); } catch (e) { return String(m); }
    };

    const decay = diff === 'easy' ? 0.85 : (diff === 'medium' ? 0.78 : (diff === 'hard' ? 0.75 : 0.68));
    const weights = pool.map((item, idx) => {
        const gapRatio = margin > 0 ? Math.max(0, Math.min(1, (best - item.score) / margin)) : 0;
        let w = Math.pow(decay, idx) * (1 - gapRatio * 0.32);
        if (pool.length >= 2 && recentKeys.includes(serMove(item.move))) {
            w *= 0.04; // Evita di ripetere la stessa identica mossa della partita precedente!
        }
        return w;
    });

    const totalW = weights.reduce((a, b) => a + b, 0);
    let chosen = pool[0].move;
    let r = Math.random() * totalW;
    for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) { chosen = pool[i].move; break; }
    }

    if (turnSlot <= 10 && pool.length >= 2) {
        const ck = serMove(chosen);
        const nextMem = [ck, ...recentKeys.filter(k => k !== ck)].slice(0, Math.min(3, pool.length - 1));
        _recentBotMoveMemory.set(memKey, nextMem);
    }
    return chosen;
}

export function setArcTurnUI(text, colorClass) {
    const turnBox = document.getElementById('arc-turn-box');
    const pills = document.getElementById('arc-info-pills');
    if (pills) pills.classList.toggle('hidden', !SCORE_GAMES.has(ArcadeState.currentGame));

    if (ArcadeState.mode === 'solo') {
        if (turnBox) turnBox.classList.add('hidden');
    } else {
        if (turnBox) turnBox.classList.remove('hidden');
        const ind = document.getElementById('arc-turn-indicator');
        if (ind) {
            const cp = ArcadeState.currentPlayer || 'X';
            const cls = (cp === 'O') ? 'player-o' : (cp === 'X' ? 'player-x' : (colorClass || 'player-x'));
            let msg = 'È il tuo turno';
            const mySym = ArcadeState.mySymbol || 'X';
            if (ArcadeState.mode === 'local') {
                msg = `È il turno di ${cp}`;
            } else if (ArcadeState.mode === 'online') {
                msg = (cp === mySym) ? 'È il tuo turno' : 'Turno avversario';
            } else if (ArcadeState.mode === 'spectator') {
                msg = `Turno di ${cp}`;
            } else {
                msg = (cp === mySym) ? 'È il tuo turno' : 'Turno avversario';
            }
            const isBotTurn = ArcadeState.mode === 'pc' && cp !== mySym;
            ind.textContent = msg;
            ind.className = `turn-banner-text ${cls}${isBotTurn ? ' is-thinking' : ''}`;
        }
    }
    ArcadeState.matchMoves = (ArcadeState.matchMoves || 0) + 1;
}

export function showPassDeviceScreen(nextSym, callback) {
    ArcadeState.data.pendingPassCallback = callback;
    const title = document.getElementById('pass-device-title');
    if (title) title.textContent = `Passa al Giocatore ${nextSym}`;
    const m = document.getElementById('pass-device-modal');
    if (m) m.classList.remove('hidden');
    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

export function confirmPassDevice() {
    const m = document.getElementById('pass-device-modal');
    if (m) m.classList.add('hidden');
    const cb = ArcadeState.data.pendingPassCallback;
    ArcadeState.data.pendingPassCallback = null;
    if (cb) cb();
}

export function startArcadeGame(gameId, skipStop = false) {
    if (!skipStop && AppCallbacks.stopAllActiveGames) AppCallbacks.stopAllActiveGames();
    AppNav.activeSection = gameId;
    ArcadeState.currentGame = gameId;
    ArcadeState.isActive = true;
    ArcadeState.isThinking = false;
    ArcadeState.gameEndedHandled = false;
    ArcadeState._fromRemoteFinish = false;
    ArcadeState.currentPlayer = 'X';
    ArcadeState.variants = { ...(ArcadeState.variants || {}), blitz: false };
    ArcadeState._botTurnIndex = 0;
    ArcadeState.botStyle = pickFreshArchetype(gameId);
    ArcadeState.matchStartTime = Date.now();
    ArcadeState.matchMoves = 0;
    ArcadeState.hintsLeft = 2;
    ArcadeState.hintCooldownUntil = 0;
    clearInterval(ArcadeState.hintCooldownInterval);
    ArcadeState._preMatchElo = getGameElo(gameId);
    resetLastUnlockedTrophies();
    recordRecentGame(gameId);

    const ui = document.getElementById('arcade-ui');
    if (ui) ui.style.display = 'flex';
    if (AppCallbacks.setTopbarVisible) {
        AppCallbacks.setTopbarVisible(true, ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator');
    }
    const pBar = document.getElementById('arc-powerups-bar');
    if (pBar) pBar.classList.add('hidden');
    const pBtns = document.getElementById('arc-powerups-buttons');
    if (pBtns) pBtns.innerHTML = '';
    const bw = document.getElementById('arc-board-wrapper');
    if (bw) bw.innerHTML = '';
    const footer = document.getElementById('arc-controls-footer');
    if (footer) footer.innerHTML = '';
    const turnBox = document.getElementById('arc-turn-box');
    if (turnBox) turnBox.classList.toggle('hidden', ArcadeState.mode === 'solo');
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = '';
        pills.classList.toggle('hidden', !SCORE_GAMES.has(gameId));
    }

    const cat = GAME_CATALOG[gameId];
    const meta = ARCADE_META[gameId];
    const titleEl = document.getElementById('app-main-title');
    if (titleEl && (cat || meta)) titleEl.textContent = cat?.title || meta.title;
    const modeStr = ArcadeState.mode === 'solo'
        ? 'Solitario'
        : (ArcadeState.mode === 'local'
            ? 'Locale 2G'
            : (ArcadeState.mode === 'online'
                ? 'Online'
                : (ArcadeState.mode === 'spectator' ? 'Spettatore' : `IA (${ArcadeState.diff})`)));
    const anyVar = Object.values(ArcadeState.variants || {}).some(Boolean);
    const statusEl = document.getElementById('game-status-text');
    if (statusEl) statusEl.innerHTML = `${modeStr}${anyVar ? ' • Varianti' : ''}`;

    const engine = getGame(gameId);
    if (engine && engine.init) engine.init();
    updateHintButton();
    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

export function arcadeUndoMove() {
    const engine = getGame(ArcadeState.currentGame);
    if (engine && engine.undo) engine.undo();
}

export function finishArcadeGame(resultCode, headline, subtext, extraInfo = '') {
    if (ArcadeState.gameEndedHandled) return;
    ArcadeState.gameEndedHandled = true;
    ArcadeState.isActive = false;
    ArcadeState.isThinking = false;
    clearTimeout(ArcadeState.timerTimeout);
    clearTimeout(ArcadeState.aiTimeout);
    clearInterval(ArcadeState.raceInterval);
    clearInterval(ArcadeState.hintCooldownInterval);
    ArcadeState.hintCooldownUntil = 0;

    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) undoBtn.classList.add('hidden');
    const hintBtn = document.getElementById('hint-btn');
    if (hintBtn) hintBtn.classList.add('hidden');

    const g = ArcadeState.currentGame;
    clearLocalSession(g);

    const fromRemote = !!ArcadeState._fromRemoteFinish;
    ArcadeState._fromRemoteFinish = false;
    if (AppCallbacks.syncArcadeOnlineGameOver && ArcadeState.mode === 'online' && !fromRemote) {
        AppCallbacks.syncArcadeOnlineGameOver(resultCode);
    }

    const st = appStats.arcade[g];
    if (st && ArcadeState.mode !== 'spectator') {
        st.played = (st.played || 0) + 1;
        const durSec = ArcadeState.matchStartTime ? Math.max(1, Math.round((Date.now() - ArcadeState.matchStartTime) / 1000)) : 0;
        st.totalTimeSec = (st.totalTimeSec || 0) + durSec;
        if (ArcadeState.mode === 'online') {
            appStats.onlineMatches = (appStats.onlineMatches || 0) + 1;
            st.onlinePlayed = (st.onlinePlayed || 0) + 1;
        }
        const mySym = (ArcadeState.mode === 'online' || ArcadeState.mode === 'pc') ? (ArcadeState.mySymbol || 'X') : 'X';
        const isWin = (resultCode === mySym || resultCode === 'WIN');
        if (g === 'game2048') {
            if ((ArcadeState.data.score || 0) > (st.bestScore || 0)) st.bestScore = ArcadeState.data.score;
            if ((ArcadeState.data.maxTile || 0) > (st.maxTile || 0)) st.maxTile = ArcadeState.data.maxTile;
            if (isWin) st.wins = (st.wins || 0) + 1;
        } else if (g === 'memory' && ArcadeState.mode === 'solo') {
            if (isWin) {
                st.wins = (st.wins || 0) + 1;
                if (!st.bestMoves || ArcadeState.data.moves < st.bestMoves) st.bestMoves = ArcadeState.data.moves;
            }
        } else {
            if (isWin) st.wins = (st.wins || 0) + 1;
            else if (resultCode === 'D') st.draws = (st.draws || 0) + 1;
            else if ((ArcadeState.mode === 'pc' || ArcadeState.mode === 'online' || ArcadeState.mode === 'solo') && resultCode !== 'D') st.losses = (st.losses || 0) + 1;
        }
        if (ArcadeState.mode !== 'local') {
            if (isWin) {
                st.streak = (st.streak || 0) + 1;
                st.bestStreak = Math.max(st.bestStreak || 0, st.streak);
            } else if (resultCode !== 'D') {
                st.streak = 0;
            }
        }
    }

    const mySym = (ArcadeState.mode === 'online' || ArcadeState.mode === 'pc') ? (ArcadeState.mySymbol || 'X') : 'X';
    const celebrate = (resultCode === mySym || resultCode === 'WIN' || (ArcadeState.mode === 'local' && resultCode !== 'D'));
    if (celebrate && ArcadeState.mode !== 'spectator') {
        playSound('victory');
        triggerVibe(80);
        if (window.confetti) {
            window.confetti({
                particleCount: 140,
                spread: 70,
                origin: { y: 0.6 },
                colors: [resultCode === 'O' ? '#e879f9' : '#22d3ee', '#fbbf24', '#ffffff']
            });
        }
    } else if (ArcadeState.mode !== 'spectator') {
        playSound(resultCode === 'D' ? 'draw' : 'defeat');
    }

    const quoteBox = document.getElementById('campaign-end-quote-box');
    if (quoteBox) quoteBox.classList.add('hidden');
    const actionsBox = document.getElementById('game-over-actions');
    if (actionsBox) actionsBox.innerHTML = '';

    let customExtra = extraInfo;
    let handledSpecial = false;
    if (AppCallbacks.onArcadeFinishModal) {
        const res = AppCallbacks.onArcadeFinishModal(resultCode, actionsBox, quoteBox);
        if (res && res.extraInfo !== undefined) customExtra = res.extraInfo;
        if (res && res.handled) {
            handledSpecial = true;
        }
    }
    if (!handledSpecial && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator' && actionsBox) {
        const replayBtn = document.createElement('button');
        replayBtn.className = 'w-full py-3 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform';
        replayBtn.textContent = 'Gioca Ancora';
        replayBtn.onclick = () => {
            if (AppCallbacks.hideAllMenus) AppCallbacks.hideAllMenus();
            if (AppCallbacks.handleGlobalRestart) AppCallbacks.handleGlobalRestart();
        };
        actionsBox.appendChild(replayBtn);
    }

    saveStats();

    // Riepilogo partita dettagliato + Cronologia + Missioni Giornaliere
    const durationSec = ArcadeState.matchStartTime ? Math.max(1, Math.round((Date.now() - ArcadeState.matchStartTime) / 1000)) : 1;
    const movesCount = Math.max(1, ArcadeState.matchMoves || 1);
    const postElo = getGameElo(g);
    const preElo = ArcadeState._preMatchElo || 0;
    const eloDelta = (postElo > 0 && postElo !== preElo) ? (preElo > 0 ? (postElo - preElo) : postElo) : 0;
    const resCode = (resultCode === mySym || resultCode === 'WIN') ? 'W' : (resultCode === 'D' ? 'D' : 'L');
    if (ArcadeState.mode !== 'spectator') {
        recordMatchHistory({
            game: g,
            mode: ArcadeState.mode,
            result: resCode,
            eloDelta: preElo > 0 ? (postElo - preElo) : null,
            durationSec,
            moves: movesCount
        });
        const doneMissions = progressDailyMissions(g, resCode === 'W');
        if (doneMissions.length > 0) {
            showFloatingScoreBadge(`🎯 Missione completata!`, 'emerald');
        }
    }

    // Mostra subito il motivo sulla plancia e aspetta 1.45s prima di aprire il modale
    // così il giocatore vede chiaramente l'ultima mossa / combinazione vincente!
    const statusEl = document.getElementById('game-status-text');
    if (statusEl) statusEl.textContent = `${headline} • ${subtext}`;
    showArcToast(`🏁 ${headline} — ${subtext}`);

    const m = document.getElementById('game-over-modal');
    const t = document.getElementById('winner-text');
    const colorClass = resultCode === 'D' ? 'draw-text' : ((resultCode === 'O' || resultCode === 'LOSE') ? 'player-o' : 'player-x');
    if (t) {
        t.className = `text-3xl font-black tracking-tight mb-1.5 ${colorClass}`;
        t.textContent = headline;
    }
    const badge = document.getElementById('gameover-icon-badge');
    if (badge) {
        const tone = resultCode === 'D' ? 'gameover-badge-draw' : (celebrate ? 'gameover-badge-win' : 'gameover-badge-lose');
        const iconName = resultCode === 'D' ? 'minus' : (celebrate ? 'trophy' : 'shield-alert');
        badge.className = `gameover-icon-badge ${tone} mx-auto mb-3`;
        badge.innerHTML = `<i data-lucide="${iconName}" class="w-6 h-6"></i>`;
    }
    const sub = document.getElementById('winner-subtext');
    if (sub) sub.textContent = subtext;
    const eloEl = document.getElementById('elo-change-text');
    if (eloEl) {
        const eloStr = preElo > 0 && postElo !== preElo
            ? `${postElo - preElo > 0 ? '+' : ''}${postElo - preElo} ELO (${postElo})`
            : (postElo > 0 && preElo === 0 ? `Classificato • ${postElo} ELO` : '');
        const cleanExtra = eloStr || (/ELO|Record/i.test(String(customExtra || '')) ? String(customExtra).trim() : '');
        eloEl.textContent = cleanExtra;
        eloEl.classList.toggle('hidden', !cleanExtra);
    }
    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();

    clearTimeout(ArcadeState.gameOverTimeout);
    ArcadeState.gameOverTimeout = setTimeout(() => {
        if (AppNav.activeSection !== g || !ArcadeState.gameEndedHandled) return;
        if (m) { m.classList.remove('hidden'); m.scrollTop = 0; }
        if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
    }, 1450);
}
