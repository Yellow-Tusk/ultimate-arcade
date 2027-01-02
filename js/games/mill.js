// =========================================================================
// ULTIMATE ARCADE — MILL (MULINO / FILETTO • NINE MEN'S MORRIS)
// - 24 nodi concentrici (3 quadrati collegati sui punti medi), 9 pedine a testa
// - 3 fasi: Piazzamento -> Scorrimento -> Volo (con 3 pedine rimaste)
// - Mulino (3 in fila) = rimuovi 1 pedina avversaria (protette quelle in un mulino)
// - Regola globale O-side: scegliendo O giochi per secondo (rosa), IA è X (prima)
// =========================================================================
import { ArcadeState, AppCallbacks, appStats, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge, pickVariedBestMove, getBotThinkDelayMs
} from '../core/arcade-engine.js';
import { dropPiece3D, flyPiece3D, spawnCaptureBurst3D } from '../core/anim3d.js';

// Coordinate SVG dei 24 nodi (viewBox 0 0 320 320 — perfettamente simmetrico e fisso!)
const NODES = [
    // Quadrato esterno (0..7)
    [28, 28],   [160, 28],  [292, 28],
    [292, 160], [292, 292], [160, 292],
    [28, 292],  [28, 160],
    // Quadrato medio (8..15)
    [72, 72],   [160, 72],  [248, 72],
    [248, 160], [248, 248], [160, 248],
    [72, 248],  [72, 160],
    // Quadrato interno (16..23)
    [116, 116], [160, 116], [204, 116],
    [204, 160], [204, 204], [160, 204],
    [116, 204], [116, 160]
];

export const MILL_LINES = [
    // Lati quadrati
    [0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0],
    [8, 9, 10], [10, 11, 12], [12, 13, 14], [14, 15, 8],
    [16, 17, 18], [18, 19, 20], [20, 21, 22], [22, 23, 16],
    // Raggi mediani
    [1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23]
];

export const MILL_ADJ = {
    0: [1, 7], 1: [0, 2, 9], 2: [1, 3], 3: [2, 4, 11], 4: [3, 5], 5: [4, 6, 13], 6: [5, 7], 7: [6, 0, 15],
    8: [9, 15], 9: [8, 10, 1, 17], 10: [9, 11], 11: [10, 12, 3, 19], 12: [11, 13], 13: [12, 14, 5, 21], 14: [13, 15], 15: [14, 8, 7, 23],
    16: [17, 23], 17: [16, 18, 9], 18: [17, 19], 19: [18, 20, 11], 20: [19, 21], 21: [20, 22, 13], 22: [21, 23], 23: [22, 16, 15]
};

function getAISym() {
    return ArcadeState.mySymbol === 'O' ? 'X' : 'O';
}

export function isPartOfMill(board, idx, sym) {
    return MILL_LINES.some(line => line.includes(idx) && line.every(n => board[n] === sym));
}

function getPlayerBoardCount(board, sym) {
    let n = 0;
    for (let i = 0; i < 24; i++) if (board[i] === sym) n++;
    return n;
}

export function getRemovableNodes(board, oppSym) {
    const allOpp = [];
    for (let i = 0; i < 24; i++) if (board[i] === oppSym) allOpp.push(i);
    const nonMill = allOpp.filter(i => !isPartOfMill(board, i, oppSym));
    return nonMill.length > 0 ? nonMill : allOpp;
}

function getLegalMoveTargets(board, fromIdx, sym, toPlaceSym) {
    if (toPlaceSym > 0) return [];
    const cnt = getPlayerBoardCount(board, sym);
    const canFly = cnt === 3;
    if (canFly) {
        const res = [];
        for (let i = 0; i < 24; i++) if (board[i] === null) res.push(i);
        return res;
    }
    return MILL_ADJ[fromIdx].filter(n => board[n] === null);
}

function hasAnyLegalMove(board, sym, toPlace) {
    if (toPlace[sym] > 0) return board.some(v => v === null);
    for (let i = 0; i < 24; i++) {
        if (board[i] === sym && getLegalMoveTargets(board, i, sym, 0).length > 0) return true;
    }
    return false;
}

export function initMill() {
    ArcadeState.data = {
        board: new Array(24).fill(null),
        toPlace: { X: 9, O: 9 },
        phase: 'play', // 'play' | 'capture'
        selected: null,
        lastMove: null,
        activeMill: [],
        history: []
    };
    ArcadeState.currentPlayer = 'X';
    updateMillHUD();
    renderMill();
    scheduleMillTimer();
}

function scheduleMillTimer() {
    startArcTimer(18, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

export function updateMillHUD() {
    const d = ArcadeState.data;
    if (!d) return;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        const xOn = getPlayerBoardCount(d.board, 'X');
        const oOn = getPlayerBoardCount(d.board, 'O');
        const tag = d.phase === 'capture'
            ? `<span class="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-300 font-bold">Rimuovi 1</span>`
            : `<span class="px-2 py-0.5 rounded bg-black/25 border text-[11px]" style="border-color: var(--border-color);">${d.toPlace[cp] > 0 ? `Piazza (${d.toPlace[cp]})` : (getPlayerBoardCount(d.board, cp) === 3 ? 'Volo' : 'Muovi')}</span>`;
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${xOn + d.toPlace.X}</span>
            <span class="px-2 py-0.5 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${oOn + d.toPlace.O}</span>
            ${tag}
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }
}

export function renderMill() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !d) return;
    if (footer) footer.innerHTML = '';

    const cp = ArcadeState.currentPlayer;
    const opp = cp === 'X' ? 'O' : 'X';
    const canAct = canArcadeHumanAct();
    const removable = new Set(d.phase === 'capture' ? getRemovableNodes(d.board, opp) : []);
    const targets = new Set(
        (canAct && d.phase === 'play' && d.toPlace[cp] === 0 && d.selected !== null)
            ? getLegalMoveTargets(d.board, d.selected, cp, 0)
            : []
    );
    const millSet = new Set(d.activeMill || []);

    wrap.innerHTML = '';
    const shell = document.createElement('div');
    shell.className = 'mill-shell';

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 320 320');
    svg.setAttribute('class', 'mill-svg-board');

    // Linee fisse della plancia
    const edges = [
        [0, 2], [2, 4], [4, 6], [6, 0],
        [8, 10], [10, 12], [12, 14], [14, 8],
        [16, 18], [18, 20], [20, 22], [22, 16],
        [1, 17], [3, 19], [5, 21], [7, 23]
    ];
    edges.forEach(([a, b]) => {
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', NODES[a][0]);
        line.setAttribute('y1', NODES[a][1]);
        line.setAttribute('x2', NODES[b][0]);
        line.setAttribute('y2', NODES[b][1]);
        line.setAttribute('class', 'mill-edge');
        svg.appendChild(line);
    });

    // Evidenziazione eventuale mulino appena formato
    if (d.activeMill && d.activeMill.length === 3) {
        const [a, , c] = d.activeMill;
        const glowLine = document.createElementNS(svgNS, 'line');
        glowLine.setAttribute('x1', NODES[a][0]);
        glowLine.setAttribute('y1', NODES[a][1]);
        glowLine.setAttribute('x2', NODES[c][0]);
        glowLine.setAttribute('y2', NODES[c][1]);
        glowLine.setAttribute('class', 'mill-line-glow');
        svg.appendChild(glowLine);
    }

    // 24 nodi interattivi
    for (let i = 0; i < 24; i++) {
        const [cx, cy] = NODES[i];
        const val = d.board[i];
        const isSel = d.selected === i;
        const isTarget = targets.has(i) || (canAct && d.phase === 'play' && d.toPlace[cp] > 0 && val === null);
        const isRem = canAct && d.phase === 'capture' && removable.has(i);
        const isLast = d.lastMove === i;
        const isMill = millSet.has(i);

        const g = document.createElementNS(svgNS, 'g');
        g.setAttribute('data-node', String(i));
        g.setAttribute('class', 'mill-node-g');

        const hit = document.createElementNS(svgNS, 'circle');
        hit.setAttribute('cx', cx);
        hit.setAttribute('cy', cy);
        hit.setAttribute('r', '21');
        hit.setAttribute('fill', 'transparent');
        g.appendChild(hit);

        if (isTarget || isRem) {
            const ring = document.createElementNS(svgNS, 'circle');
            ring.setAttribute('cx', cx);
            ring.setAttribute('cy', cy);
            ring.setAttribute('r', isRem ? '19' : '12');
            ring.setAttribute('class', isRem ? 'mill-ring-capture' : 'mill-ring-target');
            g.appendChild(ring);
        }

        const anchor = document.createElementNS(svgNS, 'circle');
        anchor.setAttribute('cx', cx);
        anchor.setAttribute('cy', cy);
        anchor.setAttribute('r', val ? '4' : '5.5');
        anchor.setAttribute('class', 'mill-anchor');
        g.appendChild(anchor);

        if (val === 'X' || val === 'O') {
            const piece = document.createElementNS(svgNS, 'circle');
            piece.setAttribute('cx', cx);
            piece.setAttribute('cy', cy);
            piece.setAttribute('r', '14.5');
            piece.setAttribute(
                'class',
                `mill-piece mill-piece-${val.toLowerCase()}${isSel ? ' mill-selected' : ''}${isLast ? ' mill-last' : ''}${isMill ? ' mill-in-mill' : ''}`
            );
            g.appendChild(piece);
        }

        if (canAct) {
            g.style.cursor = 'pointer';
            g.addEventListener('click', () => handleMillClick(i));
        }
        svg.appendChild(g);
    }

    shell.appendChild(svg);

    // Barra fissa per il conteggio pedine da piazzare (sempre visibile, altezza fissa!)
    const tray = document.createElement('div');
    tray.className = 'mill-reserve-bar';
    const xDots = Array.from({ length: d.toPlace.X }).map(() => `<span class="mill-dot mill-dot-x"></span>`).join('');
    const oDots = Array.from({ length: d.toPlace.O }).map(() => `<span class="mill-dot mill-dot-o"></span>`).join('');
    tray.innerHTML = `
        <div class="mill-res-side"><span class="text-[10px] font-bold text-cyan-400 shrink-0">X</span><div class="mill-dots-row">${xDots}</div></div>
        <div class="mill-res-side justify-end"><div class="mill-dots-row justify-end">${oDots}</div><span class="text-[10px] font-bold text-fuchsia-400 shrink-0">O</span></div>
    `;
    shell.appendChild(tray);
    wrap.appendChild(shell);

    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        if (a.type === 'place') {
            const el = svg.querySelector(`[data-node="${a.to}"] .mill-piece`);
            if (el) dropPiece3D(el, { dropY: -24, duration: 460, hostCell: svg });
        } else if (a.type === 'move') {
            const fromG = svg.querySelector(`[data-node="${a.from}"]`);
            const toPiece = svg.querySelector(`[data-node="${a.to}"] .mill-piece`);
            if (toPiece) flyPiece3D(fromG, toPiece, { isJump: a.fly, duration: 480, hostCell: svg });
        } else if (a.type === 'capture') {
            const gEl = svg.querySelector(`[data-node="${a.at}"]`);
            if (gEl) spawnCaptureBurst3D(gEl, '', '#fbbf24', 120);
        }
    }
}

function saveMillUndo() {
    const d = ArcadeState.data;
    if (ArcadeState.mode === 'online') return;
    d.history.push({
        board: d.board.slice(),
        toPlace: { X: d.toPlace.X, O: d.toPlace.O },
        phase: d.phase,
        lastMove: d.lastMove,
        activeMill: d.activeMill.slice(),
        cp: ArcadeState.currentPlayer
    });
    if (d.history.length > 25) d.history.shift();
}

export function handleMillClick(idx) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    const opp = cp === 'X' ? 'O' : 'X';

    if (d.phase === 'capture') {
        const rem = getRemovableNodes(d.board, opp);
        if (d.board[idx] !== opp) { playSound('error'); return; }
        if (!rem.includes(idx)) {
            playSound('error');
            showArcToast('⚠️ Pedina protetta in un Mulino attivo! Scegline un\'altra.');
            return;
        }
        saveMillUndo();
        executeMillCapture(idx);
        return;
    }

    if (d.toPlace[cp] > 0) {
        if (d.board[idx] !== null) { playSound('error'); return; }
        saveMillUndo();
        executeMillPlace(idx);
        return;
    }

    // Fase movimento o volo
    if (d.board[idx] === cp) {
        d.selected = d.selected === idx ? null : idx;
        playSound('pop');
        renderMill();
        return;
    }
    if (d.selected !== null && d.board[idx] === null) {
        const legal = getLegalMoveTargets(d.board, d.selected, cp, 0);
        if (!legal.includes(idx)) { playSound('error'); return; }
        saveMillUndo();
        executeMillMove(d.selected, idx);
    }
}

function finishTurnAfterAction(mover) {
    const d = ArcadeState.data;
    const next = mover === 'X' ? 'O' : 'X';
    const nextPieces = getPlayerBoardCount(d.board, next) + d.toPlace[next];
    if (nextPieces <= 2 || !hasAnyLegalMove(d.board, next, d.toPlace)) {
        renderMill();
        updateMillHUD();
        const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
        const reason = nextPieces <= 2 ? `${next} è rimasto con sole ${nextPieces} pedine!` : `${next} non ha più mosse valide!`;
        finishArcadeGame(mover, `${mover} VINCE!`, reason, `Vittorie MILL: ${(appStats.arcade.mill?.wins || 0) + (mover === mySym ? 1 : 0)}`);
        return;
    }
    ArcadeState.currentPlayer = next;
    d.selected = null;
    updateMillHUD();
    renderMill();
    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    scheduleMillTimer();
    if (ArcadeState.mode === 'pc' && next === getAISym()) scheduleMillAI();
}

export function executeMillPlace(idx) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    d.board[idx] = mover;
    d.toPlace[mover]--;
    d.lastMove = idx;
    d._anim3d = { type: 'place', to: idx };
    playSound(mover === 'X' ? 'move-x' : 'move-o');
    triggerVibe(18);

    const mill = MILL_LINES.find(line => line.includes(idx) && line.every(n => d.board[n] === mover));
    if (mill) {
        d.activeMill = mill;
        d.phase = 'capture';
        playSound('win-small');
        showFloatingScoreBadge('MULINO! Rimuovi 1', 'amber');
        updateMillHUD();
        renderMill();
        if (ArcadeState.mode === 'pc' && mover === getAISym()) scheduleMillAI();
        return;
    }
    d.activeMill = [];
    finishTurnAfterAction(mover);
}

export function executeMillMove(fromIdx, toIdx) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    const fly = getPlayerBoardCount(d.board, mover) === 3;
    d.board[fromIdx] = null;
    d.board[toIdx] = mover;
    d.selected = null;
    d.lastMove = toIdx;
    d._anim3d = { type: 'move', from: fromIdx, to: toIdx, fly };
    playSound(mover === 'X' ? 'move-x' : 'move-o');
    triggerVibe(18);

    const mill = MILL_LINES.find(line => line.includes(toIdx) && line.every(n => d.board[n] === mover));
    if (mill) {
        d.activeMill = mill;
        d.phase = 'capture';
        playSound('win-small');
        showFloatingScoreBadge('MULINO! Rimuovi 1', 'amber');
        updateMillHUD();
        renderMill();
        if (ArcadeState.mode === 'pc' && mover === getAISym()) scheduleMillAI();
        return;
    }
    d.activeMill = [];
    finishTurnAfterAction(mover);
}

export function executeMillCapture(idx) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    d.board[idx] = null;
    d.phase = 'play';
    d.activeMill = [];
    d._anim3d = { type: 'capture', at: idx };
    playSound('capture');
    triggerVibe([20, 25]);
    finishTurnAfterAction(mover);
}

function countOpenTwoInLine(board, sym) {
    let threats = 0;
    for (const line of MILL_LINES) {
        let s = 0, e = 0;
        for (const n of line) {
            if (board[n] === sym) s++;
            else if (board[n] === null) e++;
        }
        if (s === 2 && e === 1) threats++;
    }
    return threats;
}

export function computeMillAIAction(aiSym = getAISym()) {
    const d = ArcadeState.data;
    const oppSym = aiSym === 'X' ? 'O' : 'X';
    const b = d.board.slice();

    if (d.phase === 'capture') {
        const rem = getRemovableNodes(b, oppSym);
        if (!rem.length) return null;
        if (ArcadeState.diff === 'easy' && Math.random() < 0.45) {
            return { type: 'capture', at: rem[Math.floor(Math.random() * rem.length)] };
        }
        const scored = rem.map(idx => {
            b[idx] = null;
            const oppThreats = countOpenTwoInLine(b, oppSym);
            const deg = MILL_ADJ[idx].length;
            b[idx] = oppSym;
            return { move: { type: 'capture', at: idx }, score: -oppThreats * 25 + deg * 4 + Math.random() * 2 };
        });
        return pickVariedBestMove(scored, ArcadeState.diff, 5, 500);
    }

    if (d.toPlace[aiSym] > 0) {
        const empties = [];
        for (let i = 0; i < 24; i++) if (b[i] === null) empties.push(i);
        if (!empties.length) return null;
        if (ArcadeState.diff === 'easy' && Math.random() < 0.45) {
            return { type: 'place', to: empties[Math.floor(Math.random() * empties.length)] };
        }
        const scored = empties.map(idx => {
            b[idx] = aiSym;
            const makesMill = isPartOfMill(b, idx, aiSym);
            const myTwo = countOpenTwoInLine(b, aiSym);
            b[idx] = oppSym;
            const blocksMill = isPartOfMill(b, idx, oppSym);
            b[idx] = null;
            const sc = (makesMill ? 120 : 0) + (blocksMill ? 75 : 0) + myTwo * 12 + MILL_ADJ[idx].length * 5 + (Math.random() - 0.5) * 6;
            return { move: { type: 'place', to: idx }, score: sc };
        });
        return pickVariedBestMove(scored, ArcadeState.diff, 9, 100);
    }

    const moves = [];
    for (let i = 0; i < 24; i++) {
        if (b[i] !== aiSym) continue;
        for (const t of getLegalMoveTargets(b, i, aiSym, 0)) moves.push([i, t]);
    }
    if (!moves.length) return null;
    if (ArcadeState.diff === 'easy' && Math.random() < 0.45) {
        const [f, t] = moves[Math.floor(Math.random() * moves.length)];
        return { type: 'move', from: f, to: t };
    }
    const scored = moves.map(([f, t]) => {
        b[f] = null; b[t] = aiSym;
        const makesMill = isPartOfMill(b, t, aiSym);
        const myTwo = countOpenTwoInLine(b, aiSym);
        const oppTwo = countOpenTwoInLine(b, oppSym);
        b[t] = oppSym;
        const blocks = isPartOfMill(b, t, oppSym);
        b[t] = null; b[f] = aiSym;
        const sc = (makesMill ? 140 : 0) + (blocks ? 45 : 0) + (myTwo - oppTwo) * 14 + MILL_ADJ[t].length * 3 + (Math.random() - 0.5) * 6;
        return { move: { type: 'move', from: f, to: t }, score: sc };
    });
    return pickVariedBestMove(scored, ArcadeState.diff, 10, 120);
}

export function scheduleMillAI() {
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.isThinking = true;
    const delay = getBotThinkDelayMs('normal');
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        const aiSym = getAISym();
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'mill' || ArcadeState.currentPlayer !== aiSym) return;
        const act = computeMillAIAction(aiSym);
        if (!act) return;
        if (act.type === 'place') executeMillPlace(act.to);
        else if (act.type === 'move') executeMillMove(act.from, act.to);
        else if (act.type === 'capture') executeMillCapture(act.at);
    }, delay);
}

registerGame('mill', {
    init: initMill,
    render: renderMill,
    updateHUD: updateMillHUD,
    scheduleAI: scheduleMillAI,
    aiOpeningMove: scheduleMillAI,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history.length) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.toPlace = snap.toPlace;
        d.phase = snap.phase;
        d.lastMove = snap.lastMove;
        d.activeMill = snap.activeMill;
        d.selected = null;
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderMill();
        updateMillHUD();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            board: d.board, toPlace: d.toPlace, phase: d.phase,
            lastMove: d.lastMove, activeMill: d.activeMill
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.board = s.board || new Array(24).fill(null);
        d.toPlace = s.toPlace || { X: 0, O: 0 };
        d.phase = s.phase || 'play';
        d.lastMove = s.lastMove ?? null;
        d.activeMill = s.activeMill || [];
        d.selected = null;
        renderMill();
        updateMillHUD();
    }
});
