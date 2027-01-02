// =========================================================================
// FORZA 4 NEON (Connect 4 7x6 + Gravity Drop Bounce Animation)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, pickVariedBestMove,
    rotateBotBookChoice, getBotThinkDelayMs
} from '../core/arcade-engine.js';
import { dropDiscGravity3D, spawnCaptureBurst3D } from '../core/anim3d.js';

export function initConnect4() {
    const ROWS = 6, COLS = 7;
    const board = Array(ROWS).fill(null).map(() => Array(COLS).fill(null));
    if (ArcadeState.variants.bh) {
        let placed = 0, guard = 0;
        while (placed < 3 && guard < 100) {
            guard++;
            const r = 1 + Math.floor(Math.random() * 4);
            const c = Math.floor(Math.random() * COLS);
            if (board[r][c] === null) { board[r][c] = 'BH'; placed++; }
        }
    }
    ArcadeState.data = {
        rows: ROWS, cols: COLS, board,
        winCells: [],
        lastDrop: null, // [r, c]
        bombs: { X: 1, O: 1 },
        bombMode: false,
        hoverCol: -1,
        history: []
    };
    renderConnect4();
    updateConnect4HUD();
    startArcTimer(10, () => {
        const winner = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(winner, `${winner} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

function c4GetDropRow(board, col) {
    for (let r = 5; r >= 0; r--) {
        if (board[r][col] === null) return r;
    }
    return -1;
}

function c4CheckWin(board) {
    const dirs = [[0,1], [1,0], [1,1], [-1,1]];
    for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 7; c++) {
            const sym = board[r][c];
            if (sym !== 'X' && sym !== 'O') continue;
            for (const [dr, dc] of dirs) {
                const cells = [[r, c]];
                for (let k = 1; k < 4; k++) {
                    const nr = r + dr * k, nc = c + dc * k;
                    if (nr >= 0 && nr < 6 && nc >= 0 && nc < 7 && board[nr][nc] === sym) cells.push([nr, nc]);
                    else break;
                }
                if (cells.length === 4) return { sym, cells };
            }
        }
    }
    return null;
}

export function updateConnect4HUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `<span class="px-2 py-1 rounded bg-black/20 border" style="border-color: var(--border-color);">${ArcadeState.variants.inversa ? 'Modalità Inversa (4 Perde)' : 'Obiettivo: 4 in Fila'}</span>`;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }

    const pBar = document.getElementById('arc-powerups-bar');
    const pBtns = document.getElementById('arc-powerups-buttons');
    if (pBar && pBtns && ArcadeState.variants.powerups) {
        pBar.classList.remove('hidden');
        const who = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : cp;
        const left = d.bombs[who];
        pBtns.innerHTML = `<button onclick="toggleC4Bomb()" class="px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 ${d.bombMode ? 'bg-red-600 text-white border-red-400' : 'bg-red-600/10 border-red-500/40 text-red-400'} ${left <= 0 ? 'opacity-50' : ''} active:scale-95"><i data-lucide="flame" class="w-3.5 h-3.5"></i> Bomba Colonna (${left})</button>`;
        if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
    } else if (pBar) {
        pBar.classList.add('hidden');
    }
}

export function toggleC4Bomb() {
    if (!canArcadeHumanAct()) return;
    const cp = ArcadeState.currentPlayer;
    const d = ArcadeState.data;
    if (d.bombs[cp] <= 0) { playSound('error'); return; }
    d.bombMode = !d.bombMode;
    showArcToast(d.bombMode ? '💣 Clicca una colonna per vaporizzare il disco più alto!' : 'Bomba Colonna disattivata.');
    updateConnect4HUD();
}

export function renderConnect4() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    if (!wrap) return;
    wrap.innerHTML = '';

    const previewRow = document.createElement('div');
    previewRow.className = 'c4-preview-row';
    const previewSlots = [];
    for (let c = 0; c < 7; c++) {
        const slot = document.createElement('div');
        slot.className = 'c4-preview-slot';
        const dot = document.createElement('div');
        dot.className = `c4-preview-dot ${ArcadeState.currentPlayer === 'X' ? 'c4-disc-x' : 'c4-disc-o'}`;
        slot.appendChild(dot);
        previewRow.appendChild(slot);
        previewSlots.push(slot);
    }
    wrap.appendChild(previewRow);

    const grid = document.createElement('div');
    grid.className = 'c4-board';
    const winSet = new Set((d.winCells || []).map(([r, c]) => `${r}-${c}`));
    for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 7; c++) {
            const cell = document.createElement('div');
            cell.className = 'c4-cell' + (winSet.has(`${r}-${c}`) ? ' c4-win-cell' : '');
            cell.dataset.col = c;
            cell.dataset.rc = `${r}-${c}`;
            const v = d.board[r][c];
            if (v === 'BH') {
                cell.innerHTML = '<span class="black-hole"></span>';
            } else if (v === 'X' || v === 'O') {
                cell.innerHTML = `<div class="c4-disc ${v === 'X' ? 'c4-disc-x' : 'c4-disc-o'}"></div>`;
            }
            cell.addEventListener('click', () => handleC4Click(c));
            cell.addEventListener('mouseenter', () => {
                grid.querySelectorAll('.c4-cell').forEach(el => el.classList.toggle('c4-col-hover', parseInt(el.dataset.col, 10) === c));
                previewSlots.forEach((sl, idx) => sl.classList.toggle('active', idx === c));
            });
            grid.appendChild(cell);
        }
    }
    grid.addEventListener('mouseleave', () => {
        grid.querySelectorAll('.c4-cell').forEach(el => el.classList.remove('c4-col-hover'));
        previewSlots.forEach(sl => sl.classList.remove('active'));
    });
    wrap.appendChild(grid);

    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        const targetCell = grid.querySelector(`[data-rc="${a.r}-${a.c}"]`);
        if (a.type === 'drop' && targetCell) {
            const discEl = targetCell.querySelector('.c4-disc');
            if (discEl) dropDiscGravity3D(discEl, a.r);
        } else if (a.type === 'bomb' && targetCell) {
            spawnCaptureBurst3D(targetCell, '', '#ef4444');
        }
    }
}

export function handleC4Click(col) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.bombMode) {
        let targetRow = -1;
        for (let r = 0; r < 6; r++) {
            if (d.board[r][col] === 'X' || d.board[r][col] === 'O') { targetRow = r; break; }
        }
        if (targetRow === -1) { playSound('error'); showArcToast('Nessun disco in questa colonna!'); return; }
        d._anim3d = { type: 'bomb', r: targetRow, c: col };
        d.board[targetRow][col] = null;
        d.lastDrop = null;
        d.bombs[ArcadeState.currentPlayer]--;
        d.bombMode = false;
        playSound('explode');
        showArcToast(`💥 Disco in colonna ${col + 1} vaporizzato!`);
        renderConnect4();
        updateConnect4HUD();
        if (AppCallbacks.syncArcadeOnlineMove && ArcadeState.mode === 'online') AppCallbacks.syncArcadeOnlineMove();
        return;
    }
    if (ArcadeState.mode !== 'online' && c4GetDropRow(d.board, col) !== -1) {
        d.history = d.history || [];
        d.history.push({ board: d.board.map(r => [...r]), cp: ArcadeState.currentPlayer, bombs: { ...d.bombs } });
        if (d.history.length > 15) d.history.shift();
    }
    processC4Move(col);
}

export function processC4Move(col) {
    const d = ArcadeState.data;
    const r = c4GetDropRow(d.board, col);
    if (r === -1) { playSound('error'); return; }
    const mover = ArcadeState.currentPlayer;
    d.board[r][col] = mover;
    d.lastDrop = [r, col];
    d._anim3d = { type: 'drop', r, c: col };
    playSound('drop');
    triggerVibe(30);

    const win = c4CheckWin(d.board);
    if (win) {
        d.winCells = win.cells;
        renderConnect4();
        const realWinner = ArcadeState.variants.inversa ? (win.sym === 'X' ? 'O' : 'X') : win.sym;
        const sub = ArcadeState.variants.inversa ? `${win.sym} ha allineato 4 in modalità Inversa!` : `${realWinner} ha connesso 4 dischi!`;
        const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
        finishArcadeGame(realWinner, `${realWinner} VINCE!`, sub, `Vittorie Forza 4: ${appStats.arcade.connect4.wins + (realWinner === mySym ? 1 : 0)}`);
        return;
    }
    const hasEmpty = d.board.some(row => row.includes(null));
    if (!hasEmpty) {
        renderConnect4();
        finishArcadeGame('D', 'PAREGGIO!', 'La griglia è completamente piena.');
        return;
    }

    ArcadeState.currentPlayer = mover === 'X' ? 'O' : 'X';
    renderConnect4();
    updateConnect4HUD();
    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    startArcTimer(10, () => {
        const winner = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(winner, `${winner} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        ArcadeState.isThinking = true;
        let cnt = 0;
        for (let rr = 0; rr < 6; rr++) for (let cc = 0; cc < 7; cc++) if (d.board[rr][cc] === 'X' || d.board[rr][cc] === 'O') cnt++;
        const delay = getBotThinkDelayMs(cnt <= 3 ? 'fast' : (cnt >= 16 ? 'deep' : 'normal'));
        ArcadeState.aiTimeout = setTimeout(() => {
            const aiCol = computeC4AIMove(aiSym);
            ArcadeState.isThinking = false;
            if (aiCol !== -1 && ArcadeState.isActive) processC4Move(aiCol);
        }, delay);
    }
}

export function computeC4AIMove(aiSym = (ArcadeState.mySymbol === 'O' ? 'X' : 'O')) {
    const oppSym = aiSym === 'X' ? 'O' : 'X';
    const b = ArcadeState.data.board.map(row => [...row]);
    const inv = !!ArcadeState.variants.inversa;
    const validCols = [];
    for (let c = 0; c < 7; c++) if (c4GetDropRow(b, c) !== -1) validCols.push(c);
    if (validCols.length === 0) return -1;
    if (ArcadeState.diff === 'easy' && Math.random() < 0.55) {
        return validCols[Math.floor(Math.random() * validCols.length)];
    }

    function scoreWindow(w, sym, opp) {
        let sC = 0, oC = 0, eC = 0;
        for (let v of w) { if (v === sym) sC++; else if (v === opp) oC++; else if (v === null) eC++; else return 0; }
        if (sC === 4) return inv ? -10000 : 10000;
        if (oC === 4) return inv ? 10000 : -10000;
        let sc = 0;
        if (sC === 3 && eC === 1) sc += inv ? -90 : 42;
        else if (sC === 2 && eC === 2) sc += inv ? -14 : 10;
        if (oC === 3 && eC === 1) sc += inv ? 85 : -48;
        else if (oC === 2 && eC === 2) sc += inv ? 10 : -8;
        return sc;
    }
    const styleId = ArcadeState.botStyle?.id || 'balanced';
    const flankDir = ArcadeState.botStyle?.flipX ? -1 : 1;
    function evalBoard(board) {
        let score = 0;
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 7; c++) {
                if (board[r][c] !== aiSym) continue;
                if (inv) { score -= (c === 3 ? 3 : 1); continue; }
                if (styleId === 'tactical') score += (c === 2 || c === 4) ? 6 : (c === 3 ? 4 : 1);
                else if (styleId === 'creative') score += (c === 3 + flankDir || c === 3 + flankDir * 2) ? 6 : (c === 3 ? 4 : 1);
                else score += c === 3 ? 6 : ((c === 2 || c === 4) ? 4 : 1);
            }
        }
        for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) score += scoreWindow([board[r][c], board[r][c+1], board[r][c+2], board[r][c+3]], aiSym, oppSym);
        for (let c = 0; c < 7; c++) for (let r = 0; r < 3; r++) score += scoreWindow([board[r][c], board[r+1][c], board[r+2][c], board[r+3][c]], aiSym, oppSym);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) score += scoreWindow([board[r][c], board[r+1][c+1], board[r+2][c+2], board[r+3][c+3]], aiSym, oppSym);
        for (let r = 3; r < 6; r++) for (let c = 0; c < 4; c++) score += scoreWindow([board[r][c], board[r-1][c+1], board[r-2][c+2], board[r-3][c+3]], aiSym, oppSym);
        return score;
    }
    function mm(board, depth, alpha, beta, isMax) {
        const win = c4CheckWin(board);
        if (win) {
            const aiWins = inv ? (win.sym === oppSym) : (win.sym === aiSym);
            return aiWins ? 100000 + depth : -100000 - depth;
        }
        const vCols = [3, 2, 4, 1, 5, 0, 6].filter(c => c4GetDropRow(board, c) !== -1);
        if (vCols.length === 0) return 0;
        if (depth === 0) return evalBoard(board);
        if (isMax) {
            let best = -Infinity;
            for (const c of vCols) {
                const r = c4GetDropRow(board, c);
                board[r][c] = aiSym;
                const val = mm(board, depth - 1, alpha, beta, false);
                board[r][c] = null;
                if (val > best) best = val;
                if (val > alpha) alpha = val;
                if (alpha >= beta) break;
            }
            return best;
        } else {
            let best = Infinity;
            for (const c of vCols) {
                const r = c4GetDropRow(board, c);
                board[r][c] = oppSym;
                const val = mm(board, depth - 1, alpha, beta, true);
                board[r][c] = null;
                if (val < best) best = val;
                if (val < beta) beta = val;
                if (alpha >= beta) break;
            }
            return best;
        }
    }
    const depth = ArcadeState.diff === 'hard' ? 5 : (ArcadeState.diff === 'medium' ? 3 : 2);
    const pair1 = Math.random() < 0.5 ? [2, 4] : [4, 2];
    const pair2 = Math.random() < 0.5 ? [1, 5] : [5, 1];
    const pair3 = Math.random() < 0.5 ? [0, 6] : [6, 0];
    const ordered = [3, ...pair1, ...pair2, ...pair3].filter(c => validCols.includes(c));
    let totalDiscs = 0;
    let oppFirstCol = -1;
    for (let rr = 0; rr < 6; rr++) {
        for (let cc = 0; cc < 7; cc++) {
            if (b[rr][cc] === 'X' || b[rr][cc] === 'O') {
                totalDiscs++;
                if (b[rr][cc] === oppSym) oppFirstCol = cc;
            }
        }
    }
    // Libro d'apertura pro Forza 4 (prime 2 mosse senza minacce immediate): ruota tra Centro (3) e Fianchetti (2, 4)!
    if (!inv && totalDiscs <= 2 && ArcadeState.diff !== 'easy') {
        const bookCols = [3, 2, 4].filter(c => validCols.includes(c));
        if (bookCols.length >= 2) {
            return rotateBotBookChoice(`open:${totalDiscs}:${oppFirstCol}`, bookCols);
        }
    }
    const scored = ordered.map(c => {
        const r = c4GetDropRow(b, c);
        b[r][c] = aiSym;
        let val = mm(b, depth - 1, -Infinity, Infinity, false);
        b[r][c] = null;
        if (Math.abs(val) < 4000) {
            val += (Math.random() - 0.5) * 8;
        }
        return { move: c, score: val };
    });
    return pickVariedBestMove(scored, ArcadeState.diff, 18, 5000);
}

registerGame('connect4', {
    init: initConnect4,
    render: renderConnect4,
    updateHUD: updateConnect4HUD,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.bombs = snap.bombs || { X: 1, O: 1 };
        d.bombMode = false;
        d.winCells = [];
        d.lastDrop = null;
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderConnect4();
        updateConnect4HUD();
    },
    aiOpeningMove() {
        updateConnect4HUD();
        ArcadeState.isThinking = true;
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        ArcadeState.aiTimeout = setTimeout(() => {
            ArcadeState.isThinking = false;
            if (ArcadeState.isActive && ArcadeState.currentPlayer === aiSym) processC4Move(computeC4AIMove(aiSym));
        }, 620);
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({ board: d.board, winCells: d.winCells || [], lastDrop: d.lastDrop || null, bombs: d.bombs });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.board = s.board;
        d.winCells = s.winCells || [];
        d.lastDrop = s.lastDrop || null;
        if (s.bombs) d.bombs = s.bombs;
        renderConnect4();
        updateConnect4HUD();
    }
});
