// =========================================================================
// TETRIX (Arcade Neon Block Puzzle 10×20 — 7-Bag, Ghost Piece, Wall Kicks,
// Hard Drop, Swipe & Pulsanti Tattili)
// =========================================================================
import { ArcadeState, appStats, registerGame } from '../core/state.js';
import { playSound } from '../core/audio.js';
import {
    canArcadeHumanAct, showFloatingScoreBadge, finishArcadeGame, updateHintButton
} from '../core/arcade-engine.js';

const COLS = 10;
const ROWS = 20;

const TETROMINOES = {
    I: { color: '#22d3ee', shapes: [[[0,1],[1,1],[2,1],[3,1]], [[2,0],[2,1],[2,2],[2,3]], [[0,2],[1,2],[2,2],[3,2]], [[1,0],[1,1],[1,2],[1,3]]] },
    O: { color: '#fbbf24', shapes: [[[1,0],[2,0],[1,1],[2,1]], [[1,0],[2,0],[1,1],[2,1]], [[1,0],[2,0],[1,1],[2,1]], [[1,0],[2,0],[1,1],[2,1]]] },
    T: { color: '#e879f9', shapes: [[[1,0],[0,1],[1,1],[2,1]], [[1,0],[1,1],[2,1],[1,2]], [[0,1],[1,1],[2,1],[1,2]], [[1,0],[0,1],[1,1],[1,2]]] },
    S: { color: '#34d399', shapes: [[[1,0],[2,0],[0,1],[1,1]], [[1,0],[1,1],[2,1],[2,2]], [[1,1],[2,1],[0,2],[1,2]], [[0,0],[0,1],[1,1],[1,2]]] },
    Z: { color: '#f43f5e', shapes: [[[0,0],[1,0],[1,1],[2,1]], [[2,0],[1,1],[2,1],[1,2]], [[0,1],[1,1],[1,2],[2,2]], [[1,0],[0,1],[1,1],[0,2]]] },
    J: { color: '#60a5fa', shapes: [[[0,0],[0,1],[1,1],[2,1]], [[1,0],[2,0],[1,1],[1,2]], [[0,1],[1,1],[2,1],[2,2]], [[1,0],[1,1],[0,2],[1,2]]] },
    L: { color: '#fb923c', shapes: [[[2,0],[0,1],[1,1],[2,1]], [[1,0],[1,1],[1,2],[2,2]], [[0,1],[1,1],[2,1],[0,2]], [[0,0],[1,0],[1,1],[1,2]]] }
};
const PIECE_KEYS = Object.keys(TETROMINOES);

function nextBag() {
    const a = PIECE_KEYS.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function drawFromBag(d) {
    if (!d.bag || d.bag.length === 0) d.bag = nextBag();
    return d.bag.shift();
}

function createPiece(type) {
    return { type, rot: 0, x: 3, y: 0 };
}

function getCells(piece, rot = piece.rot, ox = piece.x, oy = piece.y) {
    return TETROMINOES[piece.type].shapes[rot].map(([dx, dy]) => [ox + dx, oy + dy]);
}

function collides(board, piece, rot = piece.rot, ox = piece.x, oy = piece.y) {
    for (const [cx, cy] of getCells(piece, rot, ox, oy)) {
        if (cx < 0 || cx >= COLS || cy >= ROWS) return true;
        if (cy >= 0 && board[cy][cx]) return true;
    }
    return false;
}

function getGhostY(board, piece) {
    let gy = piece.y;
    while (!collides(board, piece, piece.rot, piece.x, gy + 1)) gy++;
    return gy;
}

function speedForLevel(lvl) {
    return Math.max(95, 720 - (lvl - 1) * 58);
}

export function initTetrix() {
    clearInterval(ArcadeState.raceInterval);
    const board = Array(ROWS).fill(null).map(() => Array(COLS).fill(null));
    const d = {
        board,
        bag: nextBag(),
        current: null,
        nextType: null,
        score: 0,
        lines: 0,
        level: 1,
        paused: false,
        dead: false
    };
    d.current = createPiece(drawFromBag(d));
    d.nextType = drawFromBag(d);
    ArcadeState.data = d;
    ArcadeState.currentPlayer = 'X';

    bindTetrixKeys();
    renderTetrix();
    updateTetrixHUD();
    startTetrixLoop();
}

function startTetrixLoop() {
    clearInterval(ArcadeState.raceInterval);
    const d = ArcadeState.data;
    if (!d) return;
    ArcadeState.raceInterval = setInterval(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'tetrix') {
            clearInterval(ArcadeState.raceInterval);
            return;
        }
        if (d.paused || d.dead) return;
        stepTetrixDown(false);
    }, speedForLevel(d.level));
}

export function updateTetrixHUD() {
    const d = ArcadeState.data;
    const turnBox = document.getElementById('arc-turn-box');
    if (turnBox) turnBox.classList.add('hidden');

    const statusEl = document.getElementById('game-status-text');
    if (statusEl && ArcadeState.isActive) {
        statusEl.textContent = d.paused ? 'IN PAUSA' : `Singolo • Livello ${d.level}`;
    }

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        const best = Number(appStats.arcade.tetrix?.bestScore) || 0;
        const sc = Number(d.score) || 0;
        const ln = Number(d.lines) || 0;
        const lv = Number(d.level) || 1;
        pills.replaceChildren();
        const mk = (cls, txt) => {
            const s = document.createElement('span');
            s.className = `px-2 py-1 rounded ${cls}`;
            s.textContent = txt;
            return s;
        };
        pills.append(
            mk('bg-cyan-500/10 border border-cyan-500/40 text-cyan-400', `Pt: ${sc}`),
            mk('bg-fuchsia-500/10 border border-fuchsia-500/40 text-fuchsia-300', `Linee: ${ln}`),
            mk('bg-amber-500/10 border border-amber-500/40 text-amber-300', `Liv: ${lv}${best > 0 ? ` • Rec ${best}` : ''}`)
        );
    }

    updateHintButton();
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) undoBtn.classList.add('hidden');
}

export function renderTetrix() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (footer) footer.innerHTML = '';

    const canAct = canArcadeHumanAct() && !d.dead;
    const ghostMap = new Set();
    const activeMap = new Map();

    if (d.current && !d.dead) {
        const gy = getGhostY(d.board, d.current);
        for (const [gx, cy] of getCells(d.current, d.current.rot, d.current.x, gy)) {
            if (cy >= 0 && cy < ROWS && gx >= 0 && gx < COLS) ghostMap.add(`${cy}-${gx}`);
        }
        const col = TETROMINOES[d.current.type].color;
        for (const [ax, ay] of getCells(d.current)) {
            if (ay >= 0 && ay < ROWS && ax >= 0 && ax < COLS) activeMap.set(`${ay}-${ax}`, col);
        }
    }

    const shell = document.createElement('div');
    shell.className = 'ttx-shell';

    // Top mini-row: Next piece + Pause button
    const topStrip = document.createElement('div');
    topStrip.className = 'ttx-top-strip';

    const nextBox = document.createElement('div');
    nextBox.className = 'ttx-next-box';
    const nextLbl = document.createElement('span');
    nextLbl.className = 'ttx-next-lbl';
    nextLbl.textContent = 'PROSSIMO';
    const nextGrid = document.createElement('div');
    nextGrid.className = 'ttx-next-grid';
    const nextSet = new Set((TETROMINOES[d.nextType]?.shapes[0] || []).map(([x, y]) => `${y}-${x}`));
    const nextColor = TETROMINOES[d.nextType]?.color || '#22d3ee';
    for (let y = 0; y < 3; y++) {
        for (let x = 0; x < 4; x++) {
            const c = document.createElement('span');
            c.className = 'ttx-next-cell';
            if (nextSet.has(`${y}-${x}`)) {
                c.style.background = nextColor;
                c.style.boxShadow = `0 0 6px ${nextColor}`;
            }
            nextGrid.appendChild(c);
        }
    }
    nextBox.appendChild(nextLbl);
    nextBox.appendChild(nextGrid);

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'sdk-tool-btn ttx-pause-btn';
    pauseBtn.textContent = d.paused ? '▶ Riprendi' : '⏸ Pausa';
    pauseBtn.disabled = !canAct;
    pauseBtn.onclick = () => ttxTogglePause();

    topStrip.appendChild(nextBox);
    topStrip.appendChild(pauseBtn);
    shell.appendChild(topStrip);

    // 10×20 Board
    const boardEl = document.createElement('div');
    boardEl.className = 'ttx-board';
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const cell = document.createElement('div');
            const key = `${r}-${c}`;
            const lockedColor = d.board[r][c];
            const activeColor = activeMap.get(key);
            const isGhost = !lockedColor && !activeColor && ghostMap.has(key);

            cell.className = 'ttx-cell' + (lockedColor || activeColor ? ' ttx-filled' : '') + (isGhost ? ' ttx-ghost' : '');
            const fill = activeColor || lockedColor;
            if (fill) {
                cell.style.background = fill;
                cell.style.boxShadow = `inset 0 0 0 1px rgba(255,255,255,0.28), 0 0 6px ${fill}55`;
            } else if (isGhost) {
                const gc = TETROMINOES[d.current.type].color;
                cell.style.borderColor = `${gc}88`;
            }
            boardEl.appendChild(cell);
        }
    }

    // Touch swipe / tap on board (un solo Hard Drop per gesto!)
    let tStartX = 0, tStartY = 0, tMoved = false, hardDroppedThisTouch = false;
    boardEl.addEventListener('touchstart', (e) => {
        if (!canAct || d.paused) return;
        const t = e.touches[0];
        tStartX = t.clientX;
        tStartY = t.clientY;
        tMoved = false;
        hardDroppedThisTouch = false;
    }, { passive: true });
    boardEl.addEventListener('touchmove', (e) => {
        if (!canAct || d.paused || hardDroppedThisTouch) return;
        const t = e.touches[0];
        const dx = t.clientX - tStartX;
        const dy = t.clientY - tStartY;
        if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) {
            ttxMove(dx > 0 ? 1 : -1);
            tStartX = t.clientX;
            tMoved = true;
        } else if (dy > 46 && Math.abs(dy) > Math.abs(dx) * 1.4) {
            hardDroppedThisTouch = true;
            tMoved = true;
            ttxHardDrop();
        }
    }, { passive: true });
    boardEl.addEventListener('touchend', () => {
        if (!canAct || d.paused || tMoved || hardDroppedThisTouch) return;
        ttxRotate();
    }, { passive: true });

    shell.appendChild(boardEl);

    // Pulsanti arcade sotto la griglia
    if (ArcadeState.isActive) {
        const pad = document.createElement('div');
        pad.className = 'ttx-controls-row';
        pad.innerHTML = `
            <button type="button" onclick="ttxMove(-1)" ${!canAct || d.paused ? 'disabled' : ''} class="ttx-ctrl-btn">◀</button>
            <button type="button" onclick="ttxRotate()" ${!canAct || d.paused ? 'disabled' : ''} class="ttx-ctrl-btn">↻</button>
            <button type="button" onclick="ttxSoftDrop()" ${!canAct || d.paused ? 'disabled' : ''} class="ttx-ctrl-btn">▼</button>
            <button type="button" onclick="ttxHardDrop()" ${!canAct || d.paused ? 'disabled' : ''} class="ttx-ctrl-btn ttx-drop-btn">⏬</button>
            <button type="button" onclick="ttxMove(1)" ${!canAct || d.paused ? 'disabled' : ''} class="ttx-ctrl-btn">▶</button>
        `;
        shell.appendChild(pad);
    }

    wrap.appendChild(shell);
}

export function ttxTogglePause() {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || d.dead) return;
    d.paused = !d.paused;
    playSound('flip');
    renderTetrix();
    updateTetrixHUD();
}

export function ttxMove(dx) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.paused || d.dead || !d.current) return;
    if (!collides(d.board, d.current, d.current.rot, d.current.x + dx, d.current.y)) {
        d.current.x += dx;
        playSound('pop');
        renderTetrix();
    }
}

export function ttxRotate() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.paused || d.dead || !d.current) return;
    const nextRot = (d.current.rot + 1) % 4;
    const kicks = [0, -1, 1, -2, 2];
    for (const k of kicks) {
        if (!collides(d.board, d.current, nextRot, d.current.x + k, d.current.y)) {
            d.current.rot = nextRot;
            d.current.x += k;
            playSound('flip');
            renderTetrix();
            return;
        }
    }
    playSound('error');
}

export function ttxSoftDrop() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.paused || d.dead || !d.current) return;
    stepTetrixDown(true);
}

export function ttxHardDrop() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.paused || d.dead || !d.current) return;
    const gy = getGhostY(d.board, d.current);
    const dist = gy - d.current.y;
    d.current.y = gy;
    d.score += dist * 2;
    playSound('drop');
    lockCurrentPiece();
}

function stepTetrixDown(fromPlayer) {
    const d = ArcadeState.data;
    if (!d.current || d.dead) return;
    if (!collides(d.board, d.current, d.current.rot, d.current.x, d.current.y + 1)) {
        d.current.y += 1;
        if (fromPlayer) {
            d.score += 1;
            playSound('pop');
        }
        renderTetrix();
        updateTetrixHUD();
    } else {
        playSound('drop');
        lockCurrentPiece();
    }
}

function lockCurrentPiece() {
    const d = ArcadeState.data;
    const col = TETROMINOES[d.current.type].color;
    for (const [cx, cy] of getCells(d.current)) {
        if (cy < 0) {
            endTetrix();
            return;
        }
        if (cy < ROWS && cx >= 0 && cx < COLS) {
            d.board[cy][cx] = col;
        }
    }

    // Controlla righe complete
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
        if (d.board[r].every(cell => cell !== null)) {
            d.board.splice(r, 1);
            d.board.unshift(Array(COLS).fill(null));
            cleared++;
            r++;
        }
    }

    if (cleared > 0) {
        const ptsMap = [0, 100, 300, 500, 800];
        const gained = (ptsMap[cleared] || 800) * d.level;
        d.score += gained;
        d.lines += cleared;
        const newLvl = 1 + Math.floor(d.lines / 10);
        if (newLvl > d.level) {
            d.level = newLvl;
            startTetrixLoop();
        }
        if (cleared >= 4) {
            playSound('win-small');
            showFloatingScoreBadge(`⚡ TETRIX! +${gained}`, 'amber');
        } else {
            playSound('merge');
            showFloatingScoreBadge(`+${gained} (${cleared}L)`, 'cyan');
        }
    }

    // Prossimo pezzo
    d.current = createPiece(d.nextType);
    d.nextType = drawFromBag(d);

    if (collides(d.board, d.current)) {
        endTetrix();
        return;
    }

    renderTetrix();
    updateTetrixHUD();
}

function endTetrix() {
    const d = ArcadeState.data;
    d.dead = true;
    clearInterval(ArcadeState.raceInterval);
    renderTetrix();
    updateTetrixHUD();

    const st = appStats.arcade.tetrix || {};
    const prevBest = st.bestScore || 0;
    const isNewRecord = d.score > prevBest && d.score > 0;
    if (d.score > prevBest) st.bestScore = d.score;
    if (d.lines > (st.bestLines || 0)) st.bestLines = d.lines;
    if (d.level > (st.bestLevel || 1)) st.bestLevel = d.level;

    const won = isNewRecord || d.lines >= 10;
    finishArcadeGame(
        won ? 'X' : 'O',
        isNewRecord ? 'NUOVO RECORD TETRIX!' : 'GAME OVER',
        `Punteggio: ${d.score} pt • Linee: ${d.lines} • Livello: ${d.level}`,
        `Record: ${st.bestScore || 0} pt • Max Linee: ${st.bestLines || 0}`
    );
}

let _ttxKeysBound = false;
function bindTetrixKeys() {
    if (_ttxKeysBound || typeof window === 'undefined') return;
    _ttxKeysBound = true;
    window.addEventListener('keydown', (e) => {
        if (ArcadeState.currentGame !== 'tetrix' || !ArcadeState.isActive) return;
        if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); ttxMove(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); ttxMove(1); }
        else if (e.key === 'ArrowUp' || e.key === 'x' || e.key === 'X') { e.preventDefault(); ttxRotate(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); ttxSoftDrop(); }
        else if (e.key === ' ') { e.preventDefault(); ttxHardDrop(); }
        else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); ttxTogglePause(); }
    });
}

registerGame('tetrix', {
    init: initTetrix,
    render: renderTetrix,
    updateHUD: updateTetrixHUD
});
