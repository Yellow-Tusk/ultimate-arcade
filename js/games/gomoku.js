// =========================================================================
// GOMOKU 5 IN FILA (10x10 Grid)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer, setArcTurnUI,
    finishArcadeGame, pickVariedBestMove, rotateBotBookChoice, getBotThinkDelayMs
} from '../core/arcade-engine.js';
import { dropPiece3D, spawnCaptureBurst3D } from '../core/anim3d.js';

export function initGomoku() {
    const N = 10;
    const board = Array(N).fill(null).map(() => Array(N).fill(null));
    if (ArcadeState.variants.bh) {
        let placed = 0, guard = 0;
        while (placed < 6 && guard < 150) {
            guard++;
            const r = Math.floor(Math.random() * N), c = Math.floor(Math.random() * N);
            if (board[r][c] === null && !(r >= 4 && r <= 5 && c >= 4 && c <= 5)) { board[r][c] = 'BH'; placed++; }
        }
    }
    ArcadeState.data = {
        size: N, board,
        queues: { X: [], O: [] },
        lastMove: null,
        winCells: [],
        history: []
    };
    renderGomoku();
    updateGomokuHUD();
    startArcTimer(12, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

export function updateGomokuHUD() {
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const d = ArcadeState.data;
    const pills = document.getElementById('arc-info-pills');
    if (!pills) return;
    let html = `<span class="px-2 py-1 rounded bg-black/20 border" style="border-color: var(--border-color);">${ArcadeState.variants.inversa ? 'Inversa (5 Perde)' : 'Allinea 5'}</span>`;
    if (ArcadeState.variants.decay) {
        const maxX = 8 + (d.decayBonusX || 0);
        html += `<span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">Simboli: X(${d.queues.X.length}/${maxX}) O(${d.queues.O.length}/8)</span>`;
    }
    pills.innerHTML = html;
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }
}

// Regola Ufficiale Standard Gomoku: vince ESATTAMENTE una fila di 5 (6+ = Overline, non vale!)
export function gomokuCheckWin(board) {
    const N = 10, dirs = [[0,1], [1,0], [1,1], [-1,1]];
    for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
            const sym = board[r][c];
            if (sym !== 'X' && sym !== 'O') continue;
            for (const [dr, dc] of dirs) {
                const pr = r - dr, pc = c - dc;
                if (pr >= 0 && pr < N && pc >= 0 && pc < N && board[pr][pc] === sym) continue;
                const cells = [[r, c]];
                let nr = r + dr, nc = c + dc;
                while (nr >= 0 && nr < N && nc >= 0 && nc < N && board[nr][nc] === sym) {
                    cells.push([nr, nc]);
                    nr += dr;
                    nc += dc;
                }
                if (cells.length === 5) return { sym, cells };
            }
        }
    }
    return null;
}

function gomokuCreatedOverline(board, r, c, sym) {
    const N = 10, dirs = [[0,1], [1,0], [1,1], [-1,1]];
    for (const [dr, dc] of dirs) {
        let len = 1;
        for (let s = -1; s <= 1; s += 2) {
            let nr = r + dr * s, nc = c + dc * s;
            while (nr >= 0 && nr < N && nc >= 0 && nc < N && board[nr][nc] === sym) {
                len++;
                nr += dr * s;
                nc += dc * s;
            }
        }
        if (len > 5) return true;
    }
    return false;
}

export function renderGomoku() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    if (!wrap) return;
    wrap.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'gomoku-board';
    const winSet = new Set((d.winCells || []).map(([r, c]) => `${r}-${c}`));
    const maxX = 8 + (d.decayBonusX || 0);
    const oldX = (ArcadeState.variants.decay && d.queues.X.length >= maxX) ? `${d.queues.X[0][0]}-${d.queues.X[0][1]}` : '';
    const oldO = (ArcadeState.variants.decay && d.queues.O.length >= 8) ? `${d.queues.O[0][0]}-${d.queues.O[0][1]}` : '';

    const starPoints = new Set(['2-2', '2-7', '7-2', '7-7', '4-4', '5-5']);
    for (let r = 0; r < d.size; r++) {
        for (let c = 0; c < d.size; c++) {
            const cell = document.createElement('div');
            const key = `${r}-${c}`;
            cell.dataset.rc = key;
            const v = d.board[r][c];
            const isLast = d.lastMove && d.lastMove[0] === r && d.lastMove[1] === c;
            let cls = 'gomoku-cell';
            if (starPoints.has(key)) cls += ' gomoku-star';
            if (v !== null) cls += ' taken';
            if (isLast) cls += ' last-move';
            if (winSet.has(key)) cls += ' win-cell';
            if (key === oldX || key === oldO) cls += ' decay-warning';
            cell.className = cls;

            if (v === 'BH') cell.innerHTML = '<span class="black-hole" style="width:65%;height:65%;"></span>';
            else if (v === 'X') cell.innerHTML = '<span class="gmk-stone gmk-stone-x">X</span>';
            else if (v === 'O') cell.innerHTML = '<span class="gmk-stone gmk-stone-o">O</span>';

            cell.addEventListener('click', () => handleGomokuClick(r, c));
            grid.appendChild(cell);
        }
    }
    wrap.appendChild(grid);

    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        const cEl = grid.querySelector(`[data-rc="${a.r}-${a.c}"]`);
        const stEl = cEl ? cEl.querySelector('.gmk-stone') : null;
        if (stEl) {
            dropPiece3D(stEl, { dropY: -26, duration: 500, hostCell: cEl });
            spawnCaptureBurst3D(cEl, '', a.mover === 'X' ? '#22d3ee' : '#e879f9', 310);
        }
    }
}

export function handleGomokuClick(r, c) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.board[r][c] !== null) { playSound('error'); return; }
    if (ArcadeState.mode !== 'online') {
        d.history = d.history || [];
        d.history.push({
            board: d.board.map(row => [...row]),
            queues: { X: d.queues.X.map(p => [...p]), O: d.queues.O.map(p => [...p]) },
            cp: ArcadeState.currentPlayer
        });
        if (d.history.length > 15) d.history.shift();
    }
    processGomokuMove(r, c);
}

export function processGomokuMove(r, c) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    d.board[r][c] = mover;
    d.lastMove = [r, c];
    d._anim3d = { r, c, mover };
    d.queues[mover].push([r, c]);
    const maxAllowed = mover === 'X' ? (8 + (d.decayBonusX || 0)) : 8;
    if (ArcadeState.variants.decay && d.queues[mover].length > maxAllowed) {
        const [vr, vc] = d.queues[mover].shift();
        if (d.board[vr][vc] === mover) d.board[vr][vc] = null;
    }
    playSound(mover === 'X' ? 'move-x' : 'move-o');
    triggerVibe(30);

    const win = gomokuCheckWin(d.board);
    if (win) {
        d.winCells = win.cells;
        renderGomoku();
        const realWinner = ArcadeState.variants.inversa ? (win.sym === 'X' ? 'O' : 'X') : win.sym;
        const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
        finishArcadeGame(realWinner, `${realWinner} VINCE!`, ArcadeState.variants.inversa ? `${win.sym} ha allineato 5 in modalità Inversa!` : `${realWinner} ha completato esattamente 5 in fila!`, `Vittorie Gomoku: ${appStats.arcade.gomoku.wins + (realWinner === mySym ? 1 : 0)}`);
        return;
    }
    if (gomokuCreatedOverline(d.board, r, c, mover)) {
        showArcToast('⚠️ Overline (6+): nel Gomoku ufficiale servono ESATTAMENTE 5 in fila!');
    }
    if (!d.board.some(row => row.includes(null))) {
        renderGomoku();
        finishArcadeGame('D', 'PAREGGIO!', 'Tutte le celle sono occupate.');
        return;
    }

    ArcadeState.currentPlayer = mover === 'X' ? 'O' : 'X';
    renderGomoku();
    updateGomokuHUD();
    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    startArcTimer(12, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        ArcadeState.isThinking = true;
        let stones = 0;
        for (let rr = 0; rr < 10; rr++) for (let cc = 0; cc < 10; cc++) if (d.board[rr][cc] === 'X' || d.board[rr][cc] === 'O') stones++;
        const delay = getBotThinkDelayMs(stones <= 3 ? 'fast' : (stones >= 14 ? 'deep' : 'normal'));
        ArcadeState.aiTimeout = setTimeout(() => {
            const mv = computeGomokuAIMove(aiSym);
            ArcadeState.isThinking = false;
            if (mv && ArcadeState.isActive) processGomokuMove(mv[0], mv[1]);
        }, delay);
    }
}

export function computeGomokuAIMove(aiSym = (ArcadeState.mySymbol === 'O' ? 'X' : 'O')) {
    const oppSym = aiSym === 'X' ? 'O' : 'X';
    const b = ArcadeState.data.board;
    const N = 10;
    const inv = !!ArcadeState.variants.inversa;
    const empties = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (b[r][c] === null) empties.push([r, c]);
    if (empties.length === 0) return null;

    const dirs = [[0,1], [1,0], [1,1], [-1,1]];
    function lineScore(r, c, sym) {
        let total = 0;
        for (const [dr, dc] of dirs) {
            let count = 1, openEnds = 0;
            let nr = r + dr, nc = c + dc;
            while (nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === sym) { count++; nr += dr; nc += dc; }
            if (nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === null) openEnds++;
            nr = r - dr; nc = c - dc;
            while (nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === sym) { count++; nr -= dr; nc -= dc; }
            if (nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === null) openEnds++;

            if (count >= 5) total += 100000;
            else if (count === 4 && openEnds === 2) total += 15000;
            else if (count === 4 && openEnds === 1) total += 3500;
            else if (count === 3 && openEnds === 2) total += 1800;
            else if (count === 3 && openEnds === 1) total += 250;
            else if (count === 2 && openEnds === 2) total += 120;
            else if (count === 2 && openEnds === 1) total += 25;
        }
        return total;
    }

    if (ArcadeState.diff === 'easy' && Math.random() < 0.45) {
        return empties[Math.floor(Math.random() * empties.length)];
    }

    // Libro d'apertura Renju/Gomoku (prime 2 pietre): alterna Contatto Diretto, Diagonale Kagetsu e Salto di Cavallo Keima!
    let stones = 0;
    let lastOpp = null;
    for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
            if (b[r][c] === 'X' || b[r][c] === 'O') stones++;
            if (b[r][c] === oppSym) lastOpp = [r, c];
        }
    }
    if (!inv && ArcadeState.diff !== 'easy' && stones === 0) {
        const starts = [[4, 4], [4, 5], [5, 4], [5, 5]].filter(([r, c]) => b[r][c] === null);
        if (starts.length) return rotateBotBookChoice('gmk-first', starts);
    }
    if (!inv && ArcadeState.diff !== 'easy' && stones === 1 && lastOpp) {
        const [xr, xc] = lastOpp;
        const patterns = [
            [xr - 1, xc - 1], [xr - 1, xc + 1], [xr + 1, xc - 1], [xr + 1, xc + 1], // Diagonale Kagetsu
            [xr - 1, xc], [xr + 1, xc], [xr, xc - 1], [xr, xc + 1],                 // Contatto Diretto
            [xr - 1, xc + 2], [xr + 1, xc - 2], [xr + 2, xc - 1], [xr - 2, xc + 1]  // Salto Cavallo Keima
        ].filter(([r, c]) => r >= 2 && r <= 7 && c >= 2 && c <= 7 && b[r][c] === null);
        if (patterns.length >= 3) {
            return rotateBotBookChoice(`gmk-reply:${xr},${xc}`, patterns);
        }
    }

    const cx = ArcadeState.botStyle?.flipX ? 4.2 : 4.8;
    const cy = ArcadeState.botStyle?.flipY ? 4.2 : 4.8;
    const aggr = ArcadeState.botStyle?.aggr || 0;
    const atkMult = aggr > 0.2 ? 1.34 : (aggr < -0.2 ? 0.96 : 1.15);
    const defMult = aggr < -0.2 ? 1.28 : (aggr > 0.2 ? 0.96 : 1.05);
    const scored = empties.map(([r, c]) => {
        const atk = lineScore(r, c, aiSym);
        const def = lineScore(r, c, oppSym);
        const centerBonus = 10 - (Math.abs(r - cy) + Math.abs(c - cx)) + (Math.random() - 0.5) * 8;
        const sc = inv ? (-atk * 1.4 - def * 0.2 + centerBonus) : (atk * atkMult + def * defMult + centerBonus);
        return { move: [r, c], score: sc };
    });
    return pickVariedBestMove(scored, ArcadeState.diff, 55, 12000);
}

registerGame('gomoku', {
    init: initGomoku,
    render: renderGomoku,
    updateHUD: updateGomokuHUD,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.queues = snap.queues;
        d.lastMove = null;
        d.winCells = [];
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderGomoku();
        updateGomokuHUD();
    },
    aiOpeningMove() {
        updateGomokuHUD();
        ArcadeState.isThinking = true;
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        ArcadeState.aiTimeout = setTimeout(() => {
            ArcadeState.isThinking = false;
            if (ArcadeState.isActive && ArcadeState.currentPlayer === aiSym) {
                const mv = computeGomokuAIMove(aiSym);
                if (mv) processGomokuMove(mv[0], mv[1]);
            }
        }, 620);
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({ board: d.board, winCells: d.winCells || [], lastMove: d.lastMove || null, queues: d.queues });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.board = s.board;
        d.winCells = s.winCells || [];
        d.lastMove = s.lastMove || null;
        if (s.queues) d.queues = s.queues;
        renderGomoku();
        updateGomokuHUD();
    }
});
