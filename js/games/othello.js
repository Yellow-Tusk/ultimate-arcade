// =========================================================================
// OTHELLO / REVERSI NEON (8x8 + 3D RotateY Domino Flip Animation!)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge,
    pickVariedBestMove, rotateBotBookChoice, getBotThinkDelayMs
} from '../core/arcade-engine.js';
import { dropPiece3D, flipCoinDual3D } from '../core/anim3d.js';

const OTH_DIRS = [[-1,-1], [-1,0], [-1,1], [0,-1], [0,1], [1,-1], [1,0], [1,1]];
const OTH_WEIGHTS = [
    [100, -25, 10,  5,  5, 10, -25, 100],
    [-25, -40, -2, -2, -2, -2, -40, -25],
    [ 10,  -2,  5,  1,  1,  5,  -2,  10],
    [  5,  -2,  1,  1,  1,  1,  -2,   5],
    [  5,  -2,  1,  1,  1,  1,  -2,   5],
    [ 10,  -2,  5,  1,  1,  5,  -2,  10],
    [-25, -40, -2, -2, -2, -2, -40, -25],
    [100, -25, 10,  5,  5, 10, -25, 100]
];

export function initOthello() {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    board[3][3] = 'O'; board[4][4] = 'O';
    board[3][4] = 'X'; board[4][3] = 'X';
    if (ArcadeState.variants.bh) {
        let placed = 0, guard = 0;
        while (placed < 4 && guard < 150) {
            guard++;
            const r = Math.floor(Math.random() * 8), c = Math.floor(Math.random() * 8);
            const isCenter = (r >= 2 && r <= 5 && c >= 2 && c <= 5);
            const isCorner = (r === 0 || r === 7) && (c === 0 || c === 7);
            if (board[r][c] === null && !isCenter && !isCorner) { board[r][c] = 'BH'; placed++; }
        }
    }
    ArcadeState.data = { board, lastMove: null, lastFlips: [], history: [] };
    renderOthello();
    updateOthelloHUD();
    othStartTimer();
}

function othStartTimer() {
    startArcTimer(12, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

function othGetFlips(board, r, c, sym) {
    if (board[r][c] !== null) return [];
    const opp = sym === 'X' ? 'O' : 'X';
    const flips = [];
    for (const [dr, dc] of OTH_DIRS) {
        let nr = r + dr, nc = c + dc;
        const line = [];
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === opp) {
            line.push([nr, nc]);
            nr += dr; nc += dc;
        }
        if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === sym) {
            flips.push(...line);
        }
    }
    return flips;
}

function othGetValidMoves(board, sym) {
    const moves = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const flips = othGetFlips(board, r, c, sym);
            if (flips.length > 0) moves.push({ r, c, flips });
        }
    }
    return moves;
}

export function othCountDiscs(board) {
    let x = 0, o = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if (board[r][c] === 'X') x++;
        else if (board[r][c] === 'O') o++;
    }
    return { x, o };
}

export function updateOthelloHUD() {
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const cnt = othCountDiscs(ArcadeState.data.board);
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${cnt.x}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${cnt.o}</span>
            ${ArcadeState.variants.inversa ? '<span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">Inversa</span>' : ''}
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (ArcadeState.data.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }
}

export function renderOthello() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    if (!wrap) return;
    wrap.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'othello-board';
    const showHints = canArcadeHumanAct();
    const validSet = new Set(showHints ? othGetValidMoves(d.board, ArcadeState.currentPlayer).map(m => `${m.r}-${m.c}`) : []);
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = document.createElement('div');
            const key = `${r}-${c}`;
            cell.dataset.rc = key;
            const v = d.board[r][c];
            const isPlaced = d.lastMove && d.lastMove[0] === r && d.lastMove[1] === c;
            let cls = 'oth-cell';
            if (validSet.has(key)) cls += ' oth-valid';
            if (isPlaced) cls += ' last-move';
            cell.className = cls;

            if (v === 'BH') {
                cell.innerHTML = '<span class="black-hole" style="width:60%;height:60%;"></span>';
            } else if (v === 'X' || v === 'O') {
                cell.innerHTML = `<div class="oth-disc ${v === 'X' ? 'oth-disc-x' : 'oth-disc-o'}"></div>`;
            }

            cell.addEventListener('click', () => handleOthelloClick(r, c));
            grid.appendChild(cell);
        }
    }
    wrap.appendChild(grid);

    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        const placedCell = grid.querySelector(`[data-rc="${a.r}-${a.c}"]`);
        const placedDisc = placedCell ? placedCell.querySelector('.oth-disc') : null;
        if (placedDisc) dropPiece3D(placedDisc, { dropY: -26, duration: 480, hostCell: placedCell });

        const oldCls = a.mover === 'X' ? 'oth-disc-o' : 'oth-disc-x';
        const newCls = a.mover === 'X' ? 'oth-disc-x' : 'oth-disc-o';
        const sortedFlips = (a.flips || []).slice().sort((p1, p2) => {
            const d1 = Math.hypot(p1[0] - a.r, p1[1] - a.c);
            const d2 = Math.hypot(p2[0] - a.r, p2[1] - a.c);
            return d1 - d2;
        });
        sortedFlips.forEach(([fr, fc], idx) => {
            const fCell = grid.querySelector(`[data-rc="${fr}-${fc}"]`);
            const fDisc = fCell ? fCell.querySelector('.oth-disc') : null;
            if (fDisc) flipCoinDual3D(fDisc, oldCls, newCls, 160 + idx * 115);
        });
    }
}

export function handleOthelloClick(r, c) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const flips = othGetFlips(d.board, r, c, ArcadeState.currentPlayer);
    if (flips.length === 0) { playSound('error'); return; }
    if (ArcadeState.mode !== 'online') {
        d.history = d.history || [];
        d.history.push({ board: d.board.map(row => [...row]), cp: ArcadeState.currentPlayer });
        if (d.history.length > 15) d.history.shift();
    }
    executeOthelloMove(r, c, flips);
}

export function executeOthelloMove(r, c, flips) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    d.board[r][c] = mover;
    flips.forEach(([fr, fc]) => { d.board[fr][fc] = mover; });
    d.lastMove = [r, c];
    d.lastFlips = flips;
    d._anim3d = { r, c, mover, flips: flips.slice() };
    playSound(flips.length >= 3 ? 'capture' : 'flip');
    triggerVibe(30);
    if (flips.length >= 4) showFloatingScoreBadge(`+${flips.length} DISCHI!`, 'cyan');

    const opp = mover === 'X' ? 'O' : 'X';
    const oppMoves = othGetValidMoves(d.board, opp);
    const ownMoves = othGetValidMoves(d.board, mover);

    if (oppMoves.length === 0 && ownMoves.length === 0) {
        renderOthello();
        updateOthelloHUD();
        const { x, o } = othCountDiscs(d.board);
        let empty = 0;
        for (let rr = 0; rr < 8; rr++) for (let cc = 0; cc < 8; cc++) if (d.board[rr][cc] === null) empty++;
        const inv = !!ArcadeState.variants.inversa;
        let winner = x > o ? 'X' : (o > x ? 'O' : 'D');
        if (inv && winner !== 'D') winner = winner === 'X' ? 'O' : 'X';
        // Regola ufficiale WOF (World Othello Federation): le caselle vuote finali si aggiungono al punteggio del vincitore
        let sub;
        if (!inv && winner !== 'D' && empty > 0) {
            const wx = winner === 'X' ? x + empty : x;
            const wo = winner === 'O' ? o + empty : o;
            sub = `Punteggio WOF: X ${wx} - O ${wo} (+${empty} vuote al vincitore!)`;
        } else {
            sub = `Punteggio finale: X ${x} - O ${o}${inv ? ' (Inversa: vince chi ne ha meno)' : ''}`;
        }
        const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
        finishArcadeGame(winner, winner === 'D' ? 'PAREGGIO!' : `${winner} VINCE!`, sub, `Vittorie Othello: ${appStats.arcade.othello.wins + (winner === mySym ? 1 : 0)}`);
        return;
    }

    if (oppMoves.length > 0) {
        ArcadeState.currentPlayer = opp;
    } else {
        playSound('miss');
        showArcToast(`⏭️ ${opp} non ha mosse valide: ${mover} gioca ancora!`);
    }

    renderOthello();
    updateOthelloHUD();
    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    othStartTimer();

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        ArcadeState.isThinking = true;
        const delay = getBotThinkDelayMs('normal');
        ArcadeState.aiTimeout = setTimeout(() => {
            const mv = computeOthelloAIMove(aiSym);
            ArcadeState.isThinking = false;
            if (mv && ArcadeState.isActive) executeOthelloMove(mv.r, mv.c, mv.flips);
        }, delay);
    }
}

export function computeOthelloAIMove(aiSym = (ArcadeState.mySymbol === 'O' ? 'X' : 'O')) {
    const oppSym = aiSym === 'X' ? 'O' : 'X';
    const b = ArcadeState.data.board;
    const moves = othGetValidMoves(b, aiSym);
    if (moves.length === 0) return null;
    if (ArcadeState.diff === 'easy' && Math.random() < 0.55) {
        return moves[Math.floor(Math.random() * moves.length)];
    }
    const inv = !!ArcadeState.variants.inversa;
    let totalDiscs = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] === 'X' || b[r][c] === 'O') totalDiscs++;

    // Aperture classiche WOF (Diagonale, Perpendicolare, Parallela): ruotano tra una partita e l'altra!
    if (!inv && totalDiscs <= 6 && ArcadeState.diff !== 'easy' && moves.length >= 2) {
        return rotateBotBookChoice(`oth-open:${totalDiscs}`, moves);
    }

    // Strategia WOF: "Stratega/Tattico" usa l'Evaporazione (pochi dischi all'inizio per soffocare la mobilità avversaria),
    // mentre "Assaltatore" punta all'espansione territoriale immediata!
    const isEvaporation = (ArcadeState.botStyle?.id === 'positional' || ArcadeState.botStyle?.id === 'tactical') && totalDiscs < 32;
    const flipWeight = isEvaporation ? -2.2 : (3.4 + (ArcadeState.botStyle?.aggr || 0) * 1.2);
    const scored = moves.map(m => {
        const nb = b.map(row => [...row]);
        nb[m.r][m.c] = aiSym;
        m.flips.forEach(([fr, fc]) => { nb[fr][fc] = aiSym; });
        let sc = OTH_WEIGHTS[m.r][m.c] + m.flips.length * flipWeight + (Math.random() - 0.5) * 9;
        if (ArcadeState.diff === 'hard') {
            const oppM = othGetValidMoves(nb, oppSym);
            sc -= oppM.length * (isEvaporation ? 8 : 5.5);
            if (oppM.some(om => (om.r === 0 || om.r === 7) && (om.c === 0 || om.c === 7))) sc -= 95;
        }
        if (inv) sc = -sc;
        return { move: m, score: sc };
    });
    return pickVariedBestMove(scored, ArcadeState.diff, 24, 5000);
}

registerGame('othello', {
    init: initOthello,
    render: renderOthello,
    updateHUD: updateOthelloHUD,
    countDiscs: othCountDiscs,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.lastMove = null;
        d.lastFlips = [];
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderOthello();
        updateOthelloHUD();
    },
    aiOpeningMove() {
        updateOthelloHUD();
        ArcadeState.isThinking = true;
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        ArcadeState.aiTimeout = setTimeout(() => {
            ArcadeState.isThinking = false;
            if (ArcadeState.isActive && ArcadeState.currentPlayer === aiSym) {
                const mv = computeOthelloAIMove(aiSym);
                if (mv) executeOthelloMove(mv.r, mv.c, mv.flips);
            }
        }, 620);
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({ board: d.board, lastMove: d.lastMove || null, lastFlips: d.lastFlips || [] });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.board = s.board;
        d.lastMove = s.lastMove || null;
        d.lastFlips = s.lastFlips || [];
        renderOthello();
        updateOthelloHUD();
    }
});
