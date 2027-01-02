// =========================================================================
// ULTIMATE ARCADE — MANCALA NEON (KALAH 6+1 • TAVOLO VERTICALE ANIMATO)
// =========================================================================
import { ArcadeState, AppCallbacks, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge, pickVariedBestMove
} from '../core/arcade-engine.js';
import {
    flyMancalaSeed3D, popMancalaCapture3D
} from '../core/anim3d.js';

// Indici board[0..13] (Giro antiorario su tavolo verticale: X a destra verso l'alto, O a sinistra verso il basso):
// Top (span 2 col): Mancala X = 6
// Colonna sinistra (O, alto -> basso): 7, 8, 9, 10, 11, 12
// Colonna destra (X, alto -> basso):   5, 4, 3, 2, 1, 0 (semina dal basso 0 -> 5 -> 6)
// Bottom (span 2 col): Mancala O = 13
// Verifica opposti: 7<->5, 8<->4, 9<->3, 10<->2, 11<->1, 12<->0 (tutti allineati sulla stessa riga!)
const X_PITS = [0, 1, 2, 3, 4, 5];
const O_PITS = [7, 8, 9, 10, 11, 12];
const X_STORE = 6;
const O_STORE = 13;

export function initMancala() {
    const pits = new Array(14).fill(4);
    pits[X_STORE] = 0;
    pits[O_STORE] = 0;

    ArcadeState.data = {
        pits,
        lastPit: -1,
        hopPit: -1,
        animating: false,
        history: []
    };
    ArcadeState.currentPlayer = 'X';
    updateMancalaHUD();
    renderMancala();
    scheduleMancalaTimer();
}

function scheduleMancalaTimer() {
    startArcTimer(15, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

export function updateMancalaHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${d.pits[X_STORE]}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${d.pits[O_STORE]}</span>
            ${ArcadeState.variants.inversa ? '<span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">Inversa</span>' : ''}
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canUndo = d.history.length > 0 && !d.animating && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canUndo);
    }
}

function renderSeedsVisual(count, isStore = false) {
    const shown = Math.min(count, isStore ? 16 : 10);
    let dots = '';
    for (let i = 0; i < shown; i++) {
        dots += '<span class="mancala-seed"></span>';
    }
    return `<div class="mancala-seeds-cluster">${dots}</div><span class="mancala-count">${count}</span>`;
}

export function renderMancala() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    if (!wrap) return;
    wrap.innerHTML = '';

    const canAct = canArcadeHumanAct() && !d.animating;
    const cp = ArcadeState.currentPlayer;

    const board = document.createElement('div');
    board.className = 'mancala-board-v';

    // Prospettiva dinamica: il tuo Mancala è sempre in basso (X in basso di default, O in basso se sei O)!
    // Il giro resta sempre antiorario e le buche opposte restano perfettamente allineate (i <-> 12 - i).
    const myBottomIsO = ArcadeState.mySymbol === 'O';
    const topStoreIdx = myBottomIsO ? X_STORE : O_STORE;
    const botStoreIdx = myBottomIsO ? O_STORE : X_STORE;
    const topSym = myBottomIsO ? 'X' : 'O';
    const botSym = myBottomIsO ? 'O' : 'X';

    const storeTop = document.createElement('div');
    storeTop.dataset.pit = String(topStoreIdx);
    storeTop.className = `mancala-store-v mancala-store-${topSym.toLowerCase()}${d.lastPit === topStoreIdx ? ' mancala-last' : ''}${d.hopPit === topStoreIdx ? ' mancala-hop' : ''}`;
    storeTop.innerHTML = `<span class="mancala-store-lbl player-${topSym.toLowerCase()}">MANCALA ${topSym}</span>${renderSeedsVisual(d.pits[topStoreIdx], true)}`;
    board.appendChild(storeTop);

    for (let row = 0; row < 6; row++) {
        const leftIdx = myBottomIsO ? (7 + row) : row;
        const leftSym = myBottomIsO ? 'O' : 'X';
        const rightIdx = myBottomIsO ? (5 - row) : (12 - row);
        const rightSym = myBottomIsO ? 'X' : 'O';

        const leftClickable = canAct && cp === leftSym && d.pits[leftIdx] > 0;
        const leftPit = document.createElement('button');
        leftPit.type = 'button';
        leftPit.dataset.pit = String(leftIdx);
        leftPit.className = `mancala-pit-v mancala-pit-${leftSym.toLowerCase()}${leftClickable ? ' mancala-playable' : ''}${d.lastPit === leftIdx ? ' mancala-last' : ''}${d.hopPit === leftIdx ? ' mancala-hop' : ''}`;
        leftPit.innerHTML = renderSeedsVisual(d.pits[leftIdx]);
        if (leftClickable) leftPit.onclick = () => handleMancalaClick(leftIdx);
        board.appendChild(leftPit);

        const rightClickable = canAct && cp === rightSym && d.pits[rightIdx] > 0;
        const rightPit = document.createElement('button');
        rightPit.type = 'button';
        rightPit.dataset.pit = String(rightIdx);
        rightPit.className = `mancala-pit-v mancala-pit-${rightSym.toLowerCase()}${rightClickable ? ' mancala-playable' : ''}${d.lastPit === rightIdx ? ' mancala-last' : ''}${d.hopPit === rightIdx ? ' mancala-hop' : ''}`;
        rightPit.innerHTML = renderSeedsVisual(d.pits[rightIdx]);
        if (rightClickable) rightPit.onclick = () => handleMancalaClick(rightIdx);
        board.appendChild(rightPit);
    }

    const storeBot = document.createElement('div');
    storeBot.dataset.pit = String(botStoreIdx);
    storeBot.className = `mancala-store-v mancala-store-${botSym.toLowerCase()}${d.lastPit === botStoreIdx ? ' mancala-last' : ''}${d.hopPit === botStoreIdx ? ' mancala-hop' : ''}`;
    storeBot.innerHTML = `<span class="mancala-store-lbl player-${botSym.toLowerCase()}">MANCALA ${botSym}</span>${renderSeedsVisual(d.pits[botStoreIdx], true)}`;
    board.appendChild(storeBot);

    wrap.appendChild(board);

    if (d._pendingSeedHop) {
        const { fromPit, toPit, color } = d._pendingSeedHop;
        d._pendingSeedHop = null;
        const fromEl = board.querySelector(`[data-pit="${fromPit}"]`);
        const toEl = board.querySelector(`[data-pit="${toPit}"]`);
        if (fromEl && toEl) {
            flyMancalaSeed3D(fromEl, toEl, { color });
        }
    }
    if (d._pendingCaptureFx) {
        const { pitsFrom, storeIdx, color } = d._pendingCaptureFx;
        d._pendingCaptureFx = null;
        const fromEls = pitsFrom.map(idx => board.querySelector(`[data-pit="${idx}"]`)).filter(Boolean);
        const storeEl = board.querySelector(`[data-pit="${storeIdx}"]`);
        if (fromEls.length && storeEl) {
            popMancalaCapture3D(fromEls, storeEl, color);
        }
    }
}

function simulateMancalaMove(pitsIn, pitIdx, sym) {
    const pits = pitsIn.slice();
    let seeds = pits[pitIdx];
    if (seeds <= 0) return null;
    pits[pitIdx] = 0;

    const myStore = sym === 'X' ? X_STORE : O_STORE;
    const oppStore = sym === 'X' ? O_STORE : X_STORE;
    let cur = pitIdx;
    const path = [];
    while (seeds > 0) {
        cur = (cur + 1) % 14;
        if (cur === oppStore) continue;
        pits[cur]++;
        path.push(cur);
        seeds--;
    }

    let extraTurn = (cur === myStore);
    let captured = 0;
    const isOwnPit = sym === 'X' ? (cur >= 0 && cur <= 5) : (cur >= 7 && cur <= 12);
    if (!extraTurn && isOwnPit && pits[cur] === 1) {
        const oppIdx = 12 - cur;
        if (pits[oppIdx] > 0) {
            captured = pits[oppIdx] + 1;
            pits[myStore] += captured;
            pits[cur] = 0;
            pits[oppIdx] = 0;
        }
    }

    const xRem = X_PITS.reduce((a, i) => a + pits[i], 0);
    const oRem = O_PITS.reduce((a, i) => a + pits[i], 0);
    let gameOver = false;
    if (xRem === 0 || oRem === 0) {
        gameOver = true;
        X_PITS.forEach(i => { pits[X_STORE] += pits[i]; pits[i] = 0; });
        O_PITS.forEach(i => { pits[O_STORE] += pits[i]; pits[i] = 0; });
        extraTurn = false;
    }

    return { pits, lastPit: cur, path, extraTurn, captured, gameOver };
}

export function handleMancalaClick(pitIdx) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.animating) return;
    const cp = ArcadeState.currentPlayer;
    const validRange = cp === 'X' ? (pitIdx >= 0 && pitIdx <= 5) : (pitIdx >= 7 && pitIdx <= 12);
    if (!validRange || d.pits[pitIdx] <= 0) return;

    d.history.push({
        pits: d.pits.slice(),
        cp,
        lastPit: d.lastPit
    });
    if (d.history.length > 20) d.history.shift();

    executeMancalaMove(pitIdx);
}

function executeMancalaMove(pitIdx) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    const res = simulateMancalaMove(d.pits, pitIdx, mover);
    if (!res) return;

    // Animazione semina seme-per-seme (solo nel browser con UI reale, immediata se offline/test breve)
    const livePits = d.pits.slice();
    livePits[pitIdx] = 0;
    d.pits = livePits;
    d.animating = true;
    d.hopPit = pitIdx;
    playSound('pop');
    triggerVibe(10);
    renderMancala();

    let step = 0;
    let prevPit = pitIdx;
    const seedColor = mover === 'X' ? '#22d3ee' : '#e879f9';
    const stepDelay = res.path.length > 8 ? 115 : 145;
    const runHop = () => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'mancala') {
            d.animating = false;
            return;
        }
        if (step < res.path.length) {
            const target = res.path[step];
            d.pits[target]++;
            d.hopPit = target;
            d._pendingSeedHop = { fromPit: prevPit, toPit: target, color: seedColor };
            prevPit = target;
            playSound('move-x');
            updateMancalaHUD();
            renderMancala();
            step++;
            ArcadeState.flipTimeout = setTimeout(runHop, stepDelay);
            return;
        }

        // Fine semina: applica eventuali catture e chiusura
        d.pits = res.pits;
        d.lastPit = res.lastPit;
        d.hopPit = -1;
        d.animating = false;

        if (res.captured > 0) {
            const storeIdx = mover === 'X' ? X_STORE : O_STORE;
            d._pendingCaptureFx = {
                pitsFrom: [res.lastPit, 12 - res.lastPit],
                storeIdx,
                color: '#fbbf24'
            };
            playSound('win-small');
            triggerVibe([18, 25, 25]);
            showFloatingScoreBadge(`💥 CATTURA +${res.captured}!`, 'amber');
            showArcToast(`💥 Cattura! ${mover} porta +${res.captured} semi nel Mancala!`);
        } else if (res.extraTurn) {
            playSound('pop');
            triggerVibe(20);
            showFloatingScoreBadge('⚡ TURNO EXTRA!', 'cyan');
            showArcToast(`⚡ Ultimo seme nel Mancala: Turno Extra per ${mover}!`);
        }

        if (res.gameOver) {
            updateMancalaHUD();
            renderMancala();
            const xS = d.pits[X_STORE];
            const oS = d.pits[O_STORE];
            let winner = 'D';
            if (xS !== oS) {
                winner = ArcadeState.variants.inversa ? (xS < oS ? 'X' : 'O') : (xS > oS ? 'X' : 'O');
            }
            const sub = winner === 'D'
                ? `Pareggio perfetto: ${xS} a ${oS}!`
                : `${winner} vince ${ArcadeState.variants.inversa ? '(Inversa) ' : ''}con ${winner === 'X' ? xS : oS} semi contro ${winner === 'X' ? oS : xS}!`;
            finishArcadeGame(winner, winner === 'D' ? 'PAREGGIO!' : `${winner} VINCE!`, sub);
            return;
        }

        if (!res.extraTurn) {
            ArcadeState.currentPlayer = mover === 'X' ? 'O' : 'X';
        }

        updateMancalaHUD();
        renderMancala();
        scheduleMancalaTimer();

        if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover)) return;

        const aiSym = getMancalaAISym();
        if (ArcadeState.isActive && ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym) {
            scheduleMancalaAI();
        }
    };

    ArcadeState.flipTimeout = setTimeout(runHop, stepDelay);
}

export function undoMancala() {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || ArcadeState.isThinking || d.animating || !d.history.length) return;
    if (ArcadeState.mode === 'online' || ArcadeState.mode === 'spectator') return;
    const prev = d.history.pop();
    d.pits = prev.pits;
    d.lastPit = prev.lastPit;
    d.hopPit = -1;
    ArcadeState.currentPlayer = prev.cp;
    playSound('pop');
    updateMancalaHUD();
    renderMancala();
    scheduleMancalaTimer();
}

function getMancalaAISym() {
    return ArcadeState.mySymbol === 'O' ? 'X' : 'O';
}

function evalMancala(pits, inversa, aiSym = 'O') {
    const myStore = aiSym === 'X' ? X_STORE : O_STORE;
    const oppStore = aiSym === 'X' ? O_STORE : X_STORE;
    const myPits = aiSym === 'X' ? X_PITS : O_PITS;
    const oppPits = aiSym === 'X' ? O_PITS : X_PITS;
    const diff = pits[myStore] - pits[oppStore];
    const mySide = myPits.reduce((a, i) => a + pits[i], 0);
    const oppSide = oppPits.reduce((a, i) => a + pits[i], 0);
    const score = diff * 3 + (mySide - oppSide) * 0.4;
    return inversa ? -score : score;
}

function minimaxMancala(pits, depth, alpha, beta, sym, inversa, aiSym = 'O') {
    const myPits = sym === 'O' ? O_PITS : X_PITS;
    const moves = myPits.filter(i => pits[i] > 0);
    if (depth === 0 || moves.length === 0) {
        return { score: evalMancala(pits, inversa, aiSym), move: -1 };
    }
    const isMax = sym === aiSym;
    let bestScore = isMax ? -Infinity : Infinity;
    let bestMove = moves[0];

    for (const m of moves) {
        const res = simulateMancalaMove(pits, m, sym);
        const nextSym = res.extraTurn ? sym : (sym === 'O' ? 'X' : 'O');
        const nextDepth = res.gameOver ? 0 : (res.extraTurn ? depth : depth - 1);
        const val = minimaxMancala(res.pits, Math.max(0, nextDepth), alpha, beta, nextSym, inversa, aiSym).score;
        if (isMax) {
            if (val > bestScore) { bestScore = val; bestMove = m; }
            alpha = Math.max(alpha, val);
        } else {
            if (val < bestScore) { bestScore = val; bestMove = m; }
            beta = Math.min(beta, val);
        }
        if (beta <= alpha) break;
    }
    return { score: bestScore, move: bestMove };
}

export function computeMancalaAIMove(aiSym = getMancalaAISym()) {
    const d = ArcadeState.data;
    const aiPits = aiSym === 'X' ? X_PITS : O_PITS;
    const oppSym = aiSym === 'X' ? 'O' : 'X';
    const moves = aiPits.filter(i => d.pits[i] > 0);
    if (!moves.length) return -1;

    let chosen = moves[Math.floor(Math.random() * moves.length)];
    if (ArcadeState.diff === 'medium') {
        const scored = moves.map(m => {
            const res = simulateMancalaMove(d.pits, m, aiSym);
            const sc = (res.extraTurn ? 15 : 0) + res.captured * 4 + evalMancala(res.pits, ArcadeState.variants.inversa, aiSym);
            return { move: m, score: sc };
        });
        chosen = pickVariedBestMove(scored, 'medium', 3, 500);
    } else if (ArcadeState.diff === 'hard') {
        const scored = moves.map(m => {
            const res = simulateMancalaMove(d.pits, m, aiSym);
            const nextMax = res.extraTurn;
            const val = minimaxMancala(res.pits, 4, -Infinity, Infinity, nextMax ? aiSym : oppSym, ArcadeState.variants.inversa, aiSym).score + (Math.random() - 0.5) * 1.1;
            return { move: m, score: val };
        });
        chosen = pickVariedBestMove(scored, 'hard', 4.2, 500);
    }
    return chosen;
}

export function scheduleMancalaAI() {
    ArcadeState.isThinking = true;
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        const aiSym = getMancalaAISym();
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'mancala' || ArcadeState.currentPlayer !== aiSym) return;
        const chosen = computeMancalaAIMove(aiSym);
        if (chosen < 0) return;
        executeMancalaMove(chosen);
    }, 650);
}

registerGame('mancala', {
    init: initMancala,
    render: renderMancala,
    updateHUD: updateMancalaHUD,
    undo: undoMancala,
    scheduleAI: scheduleMancalaAI,
    serialize: () => JSON.stringify({
        pits: ArcadeState.data.pits,
        lastPit: ArcadeState.data.lastPit
    }),
    applyState: (json) => {
        const s = JSON.parse(json);
        ArcadeState.data.pits = s.pits;
        ArcadeState.data.lastPit = s.lastPit ?? -1;
        ArcadeState.data.hopPit = -1;
        ArcadeState.data.animating = false;
        updateMancalaHUD();
        renderMancala();
    }
});
