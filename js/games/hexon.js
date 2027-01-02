// =========================================================================
// HEXON (Hex 9×9 — Connessione Esagonale Neon: X Alto↔Basso, O Sinistra↔Destra)
// =========================================================================
import { ArcadeState, appStats, registerGame } from '../core/state.js';
import { playSound } from '../core/audio.js';
import {
    canArcadeHumanAct, startArcTimer, setArcTurnUI,
    finishArcadeGame, showFloatingScoreBadge,
    pickVariedBestMove, rotateBotBookChoice, getBotThinkDelayMs
} from '../core/arcade-engine.js';

const N = 9;
const HEX_DIRS = [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0]];

export function initHexon() {
    const board = Array(N).fill(null).map(() => Array(N).fill(null));
    ArcadeState.data = {
        board,
        lastMove: null,
        winPath: null,
        history: []
    };
    renderHexon();
    updateHexonHUD();
    startArcTimer(18, () => {
        finishArcadeGame(ArcadeState.currentPlayer === 'X' ? 'O' : 'X', 'TEMPO SCADUTO!', 'Il timer Blitz di HEXON è scaduto!');
    });
}

function findWinningPath(board, sym) {
    const queue = [];
    const parent = new Map();
    const key = (r, c) => `${r},${c}`;

    for (let i = 0; i < N; i++) {
        const r = sym === 'X' ? 0 : i;
        const c = sym === 'X' ? i : 0;
        if (board[r][c] === sym) {
            const k = key(r, c);
            queue.push([r, c]);
            parent.set(k, null);
        }
    }

    let head = 0;
    while (head < queue.length) {
        const [r, c] = queue[head++];
        if ((sym === 'X' && r === N - 1) || (sym === 'O' && c === N - 1)) {
            const path = [];
            let cur = key(r, c);
            while (cur) {
                const [pr, pc] = cur.split(',').map(Number);
                path.push([pr, pc]);
                cur = parent.get(cur);
            }
            return path;
        }
        for (const [dr, dc] of HEX_DIRS) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= N || nc < 0 || nc >= N) continue;
            if (board[nr][nc] !== sym) continue;
            const nk = key(nr, nc);
            if (!parent.has(nk)) {
                parent.set(nk, key(r, c));
                queue.push([nr, nc]);
            }
        }
    }
    return null;
}

// 0-1 BFS per calcolare la distanza minima (in celle vuote) da un lato all'altro
function shortestHexDist(board, sym) {
    const dist = Array(N).fill(null).map(() => Array(N).fill(999));
    const deque = [];

    for (let i = 0; i < N; i++) {
        const r = sym === 'X' ? 0 : i;
        const c = sym === 'X' ? i : 0;
        const cell = board[r][c];
        if (cell !== null && cell !== sym) continue;
        const cost = cell === sym ? 0 : 1;
        dist[r][c] = cost;
        if (cost === 0) deque.unshift([r, c]);
        else deque.push([r, c]);
    }

    while (deque.length > 0) {
        const [r, c] = deque.shift();
        const curD = dist[r][c];
        if ((sym === 'X' && r === N - 1) || (sym === 'O' && c === N - 1)) {
            return curD;
        }
        for (const [dr, dc] of HEX_DIRS) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= N || nc < 0 || nc >= N) continue;
            const cell = board[nr][nc];
            if (cell !== null && cell !== sym) continue;
            const w = cell === sym ? 0 : 1;
            if (curD + w < dist[nr][nc]) {
                dist[nr][nc] = curD + w;
                if (w === 0) deque.unshift([nr, nc]);
                else deque.push([nr, nc]);
            }
        }
    }
    return 999;
}

export function updateHexonHUD() {
    const d = ArcadeState.data;
    setArcTurnUI();

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        let xCnt = 0, oCnt = 0;
        for (let r = 0; r < N; r++) {
            for (let c = 0; c < N; c++) {
                if (d.board[r][c] === 'X') xCnt++;
                else if (d.board[r][c] === 'O') oCnt++;
            }
        }
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X (↕): ${xCnt}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/40 text-fuchsia-400">O (↔): ${oCnt}</span>
        `;
    }

    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = ArcadeState.mode !== 'online' && (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking;
        undoBtn.classList.toggle('hidden', !canU);
    }
}

export function renderHexon() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (footer) footer.innerHTML = '';

    const canAct = canArcadeHumanAct();
    const winSet = new Set((d.winPath || []).map(([r, c]) => `${r}-${c}`));

    const R = 20;
    const H = Math.sqrt(3) * R;
    const colStep = 1.5 * R;
    const padX = 18;
    const padY = 16;
    const totalW = padX * 2 + (N - 1) * colStep + 2 * R;
    const totalH = padY * 2 + (N - 1) * H + (N - 1) * (H / 2) + H;

    // Esagoni flat-top: lati verticali perfettamente paralleli allo schermo, sopra e sotto obliqui
    const hexPts = (cx, cy, rad) => {
        const pts = [];
        for (let i = 0; i < 6; i++) {
            const ang = (Math.PI / 180) * (60 * i);
            pts.push(`${(cx + rad * Math.cos(ang)).toFixed(2)},${(cy + rad * Math.sin(ang)).toFixed(2)}`);
        }
        return pts.join(' ');
    };

    const centerOf = (r, c) => ({
        cx: padX + R + c * colStep,
        cy: padY + H / 2 + r * H + c * (H / 2)
    });

    // Linee guida sui 4 lati del rombo (Alto/Basso obliqui = Ciano X, Sinistra/Destra verticali = Fuchsia O)
    const tl = centerOf(0, 0);
    const tr = centerOf(0, N - 1);
    const bl = centerOf(N - 1, 0);
    const br = centerOf(N - 1, N - 1);

    const shell = document.createElement('div');
    shell.className = 'hex-shell';

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${totalW.toFixed(1)} ${totalH.toFixed(1)}`);
    svg.setAttribute('class', 'hex-svg-board');

    const addBorder = (x1, y1, x2, y2, color) => {
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', x1.toFixed(1));
        line.setAttribute('y1', y1.toFixed(1));
        line.setAttribute('x2', x2.toFixed(1));
        line.setAttribute('y2', y2.toFixed(1));
        line.setAttribute('stroke', color);
        line.setAttribute('stroke-width', '5');
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('opacity', '0.88');
        svg.appendChild(line);
    };

    // Bordi obliqui ciano (Alto/Basso) e verticali fuchsia (Sinistra/Destra)
    addBorder(tl.cx - R * 0.4, tl.cy - H * 0.65, tr.cx + R * 0.4, tr.cy - H * 0.65, '#22d3ee');
    addBorder(bl.cx - R * 0.4, bl.cy + H * 0.65, br.cx + R * 0.4, br.cy + H * 0.65, '#22d3ee');
    addBorder(tl.cx - R * 1.18, tl.cy - H * 0.35, bl.cx - R * 1.18, bl.cy + H * 0.35, '#e879f9');
    addBorder(tr.cx + R * 1.18, tr.cy - H * 0.35, br.cx + R * 1.18, br.cy + H * 0.35, '#e879f9');

    const animHex = d._anim3d;
    d._anim3d = null;
    for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
            const { cx, cy } = centerOf(r, c);
            const val = d.board[r][c];
            const isLast = d.lastMove && d.lastMove[0] === r && d.lastMove[1] === c;
            const isJustDropped = animHex && animHex.r === r && animHex.c === c;
            const isWin = winSet.has(`${r}-${c}`);

            const poly = document.createElementNS(svgNS, 'polygon');
            poly.setAttribute('points', hexPts(cx, cy, R - 1.3));
            let cls = 'hex-cell';
            if (val === 'X') cls += ' hex-x';
            else if (val === 'O') cls += ' hex-o';
            else if (canAct) cls += ' hex-empty';
            if (isLast) cls += ' hex-last';
            if (isJustDropped) cls += ' hex-drop-3d';
            if (isWin) cls += ' hex-win';
            poly.setAttribute('class', cls);
            if (!val && canAct) {
                poly.addEventListener('click', () => makeHexonMove(r, c));
            }
            svg.appendChild(poly);

            if (isJustDropped) {
                const ripple = document.createElementNS(svgNS, 'polygon');
                ripple.setAttribute('points', hexPts(cx, cy, R - 1.3));
                ripple.setAttribute('stroke', val === 'X' ? '#22d3ee' : '#e879f9');
                ripple.setAttribute('class', 'hex-ripple-ring');
                svg.appendChild(ripple);
            }
        }
    }

    shell.appendChild(svg);

    const legend = document.createElement('div');
    legend.className = 'hex-legend';
    legend.innerHTML = `
        <span class="text-cyan-400">● X: Collega Alto ↔ Basso</span>
        <span class="text-fuchsia-400">● O: Collega Sinistra ↔ Destra</span>
    `;
    shell.appendChild(legend);
    wrap.appendChild(shell);
}

export function makeHexonMove(r, c) {
    if (!canArcadeHumanAct()) return;
    executeHexonMove(r, c, true);
}

export function executeHexonMove(r, c, fromHuman = false) {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive) return;
    if (d.board[r][c] !== null) {
        if (fromHuman) playSound('error');
        return;
    }

    if (fromHuman && ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) {
        // Fallback online sync handled after move
    }

    if (ArcadeState.mode !== 'online') {
        d.history.push({
            board: d.board.map(row => row.slice()),
            lastMove: d.lastMove ? [...d.lastMove] : null,
            cp: ArcadeState.currentPlayer
        });
        if (d.history.length > 30) d.history.shift();
    }

    const sym = ArcadeState.currentPlayer;
    d.board[r][c] = sym;
    d.lastMove = [r, c];
    d._anim3d = { r, c, sym };

    playSound(sym === 'X' ? 'move-x' : 'move-o');

    const winPath = findWinningPath(d.board, sym);
    if (winPath) {
        d.winPath = winPath;
        renderHexon();
        updateHexonHUD();
        const label = sym === 'X' ? 'X (Alto ↔ Basso)' : 'O (Sinistra ↔ Destra)';
        showFloatingScoreBadge(`⬡ PONTE COMPLETATO!`, sym === 'X' ? 'cyan' : 'fuchsia');
        const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
        finishArcadeGame(
            sym,
            `PONTE HEXON COMPLETATO!`,
            `${label} ha collegato i due lati opposti!`,
            `Vittorie HEXON: ${(appStats.arcade.hexon?.wins || 0) + (sym === mySym ? 1 : 0)}`
        );
        return;
    }

    ArcadeState.currentPlayer = sym === 'X' ? 'O' : 'X';
    renderHexon();
    updateHexonHUD();
    startArcTimer(18, () => {
        finishArcadeGame(ArcadeState.currentPlayer === 'X' ? 'O' : 'X', 'TEMPO SCADUTO!', 'Il timer Blitz di HEXON è scaduto!');
    });

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym) {
        scheduleHexonAI();
    }
}

export function computeHexonAIMove(aiSym = (ArcadeState.mySymbol === 'O' ? 'X' : 'O')) {
    const oppSym = aiSym === 'X' ? 'O' : 'X';
    const d = ArcadeState.data;
    const b = d.board;
    const empties = [];
    for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
            if (b[r][c] === null) empties.push([r, c]);
        }
    }
    if (empties.length === 0) return null;

    if (ArcadeState.diff === 'easy' && Math.random() < 0.45) {
        return empties[Math.floor(Math.random() * empties.length)];
    }

    const stones = N * N - empties.length;
    if (ArcadeState.diff !== 'easy' && stones <= 1) {
        const openHex = [[4, 4], [3, 5], [5, 3], [4, 3], [4, 5], [3, 4], [5, 4]].filter(([r, c]) => b[r][c] === null);
        if (openHex.length >= 2) return rotateBotBookChoice(`hex-open:${stones}`, openHex);
    }

    // Two-Bridge (Ponti Virtuali a 2 caselle di scarto): mossa firma dei giocatori esperti di Hex!
    const TWO_BRIDGES = [
        { dr: -1, dc: 2, s1: [0, 1], s2: [-1, 1] },
        { dr: 1, dc: -2, s1: [0, -1], s2: [1, -1] },
        { dr: -2, dc: 1, s1: [-1, 0], s2: [-1, 1] },
        { dr: 2, dc: -1, s1: [1, 0], s2: [1, -1] },
        { dr: 1, dc: 1, s1: [1, 0], s2: [0, 1] },
        { dr: -1, dc: -1, s1: [-1, 0], s2: [0, -1] }
    ];
    const isBridgeStyle = ArcadeState.botStyle?.id === 'tactical' || ArcadeState.botStyle?.id === 'positional';
    const prefR = 4 + (ArcadeState.botStyle?.pos || 0) * 1.4;
    const prefC = 4 + (ArcadeState.botStyle?.aggr || 0) * 1.4;
    const scored = [];
    for (const [r, c] of empties) {
        b[r][c] = aiSym;
        const dAI = shortestHexDist(b, aiSym);
        if (dAI === 0) {
            b[r][c] = null;
            return [r, c];
        }
        const dOpp = shortestHexDist(b, oppSym);
        let adjAI = 0;
        for (const [dr, dc] of HEX_DIRS) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === aiSym) adjAI++;
        }
        let bridgeAI = 0;
        for (const tb of TWO_BRIDGES) {
            const nr = r + tb.dr, nc = c + tb.dc;
            if (nr < 0 || nr >= N || nc < 0 || nc >= N || b[nr][nc] !== aiSym) continue;
            const m1 = b[r + tb.s1[0]]?.[c + tb.s1[1]];
            const m2 = b[r + tb.s2[0]]?.[c + tb.s2[1]];
            if (m1 === null && m2 === null) bridgeAI++;
        }
        const centerBonus = 4 - (Math.abs(r - prefR) + Math.abs(c - prefC)) * 0.45 + (Math.random() - 0.5) * 5;
        const score = (dOpp - dAI) * 20 + adjAI * 2.2 + bridgeAI * (isBridgeStyle ? 9.5 : 5.5) + centerBonus;
        scored.push({ move: [r, c], score });
        b[r][c] = null;
    }

    return pickVariedBestMove(scored, ArcadeState.diff, 20, 5000);
}

export function scheduleHexonAI() {
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.isThinking = true;
    const delay = getBotThinkDelayMs('normal');
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'hexon' || ArcadeState.currentPlayer !== aiSym) return;
        const mv = computeHexonAIMove(aiSym);
        if (mv) executeHexonMove(mv[0], mv[1], false);
    }, delay);
}

registerGame('hexon', {
    init: initHexon,
    render: renderHexon,
    updateHUD: updateHexonHUD,
    scheduleAI: scheduleHexonAI,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const steps = (ArcadeState.mode === 'pc' && d.history.length >= 2) ? 2 : 1;
        let snap = null;
        for (let i = 0; i < steps; i++) snap = d.history.pop();
        if (!snap) return;
        d.board = snap.board;
        d.lastMove = snap.lastMove;
        d.winPath = null;
        ArcadeState.currentPlayer = snap.cp;
        playSound('erase');
        renderHexon();
        updateHexonHUD();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({ board: d.board, lastMove: d.lastMove, winPath: d.winPath });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.board = s.board;
        d.lastMove = s.lastMove || null;
        d.winPath = s.winPath || null;
        renderHexon();
        updateHexonHUD();
    }
});
