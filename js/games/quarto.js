// =========================================================================
// QUARTO! NEON (Regole Ufficiali Gigamic: 16 Pezzi × 4 Attributi Binari,
// Chi Piazza NON Sceglie il Pezzo + Variante Ufficiale Quadrati 2×2)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge, pickVariedBestMove
} from '../core/arcade-engine.js';
import { flyPiece3D } from '../core/anim3d.js';

// Codifica pezzi 0..15 (4 bit = 4 attributi binari ufficiali):
// Bit 0 (1): Colore  -> 0 = Ciano,   1 = Fuchsia
// Bit 1 (2): Forma   -> 0 = Tondo,   1 = Quadrato
// Bit 2 (4): Altezza -> 0 = Piccolo, 1 = Grande (doppio anello)
// Bit 3 (8): Centro  -> 0 = Pieno,   1 = Forato (nucleo cavo)

const ATTR_NAMES = [
    ['Ciano', 'Fuchsia'],
    ['Tondi', 'Quadrati'],
    ['Piccoli', 'Grandi'],
    ['Pieni', 'Forati']
];

export function describeQuartoPiece(id) {
    if (id === null || id === undefined || id < 0) return '';
    const col = (id & 1) ? 'Fuchsia' : 'Ciano';
    const shp = (id & 2) ? 'Quad.' : 'Tondo';
    const sz  = (id & 4) ? 'Grande' : 'Piccolo';
    const top = (id & 8) ? 'Forato' : 'Pieno';
    return `${col} • ${shp} • ${sz} • ${top}`;
}

export function renderQuartoPieceSVG(id, extraClass = '') {
    const isFuchsia = (id & 1) !== 0;
    const isSquare  = (id & 2) !== 0;
    const isTall    = (id & 4) !== 0;
    const isHollow  = (id & 8) !== 0;

    const stroke = isFuchsia ? '#e879f9' : '#22d3ee';
    const fill   = isFuchsia ? 'rgba(232,121,249,0.82)' : 'rgba(34,211,238,0.82)';
    const glow   = isFuchsia ? 'rgba(232,121,249,0.32)' : 'rgba(34,211,238,0.32)';

    let body = '';
    if (isSquare) {
        if (isTall) {
            body += `<rect x="5" y="5" width="38" height="38" rx="8" fill="${glow}" stroke="${stroke}" stroke-width="2.4"/>`;
            body += `<rect x="9.5" y="9.5" width="29" height="29" rx="5.5" fill="${fill}" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.4"/>`;
        } else {
            body += `<rect x="13" y="13" width="22" height="22" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>`;
        }
    } else {
        if (isTall) {
            body += `<circle cx="24" cy="24" r="19" fill="${glow}" stroke="${stroke}" stroke-width="2.4"/>`;
            body += `<circle cx="24" cy="24" r="14.2" fill="${fill}" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.4"/>`;
        } else {
            body += `<circle cx="24" cy="24" r="11" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>`;
        }
    }

    if (isHollow) {
        const hr = isTall ? 6.2 : 4.6;
        body += `<circle cx="24" cy="24" r="${hr}" fill="#090d16" stroke="#f8fafc" stroke-opacity="0.8" stroke-width="1.6"/>`;
    } else {
        const dr = isTall ? 2.4 : 1.8;
        body += `<circle cx="${isTall ? 19 : 21}" cy="${isTall ? 19 : 21}" r="${dr}" fill="#ffffff" fill-opacity="0.65"/>`;
    }

    return `<svg viewBox="0 0 48 48" class="qrto-svg ${extraClass}" aria-hidden="true">${body}</svg>`;
}

function getQuartoLines(allow2x2) {
    const lines = [];
    for (let i = 0; i < 4; i++) {
        lines.push([[i, 0], [i, 1], [i, 2], [i, 3]]);
        lines.push([[0, i], [1, i], [2, i], [3, i]]);
    }
    lines.push([[0, 0], [1, 1], [2, 2], [3, 3]]);
    lines.push([[0, 3], [1, 2], [2, 1], [3, 0]]);
    if (allow2x2) {
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                lines.push([[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]]);
            }
        }
    }
    return lines;
}

export function quartoSharedMask(p0, p1, p2, p3) {
    if (p0 === null || p1 === null || p2 === null || p3 === null) return 0;
    const allOne  = (p0 & p1 & p2 & p3) & 0xF;
    const allZero = (~p0 & ~p1 & ~p2 & ~p3) & 0xF;
    return allOne | allZero;
}

function formatSharedTrait(mask, samplePiece) {
    const traits = [];
    for (let bit = 0; bit < 4; bit++) {
        if (mask & (1 << bit)) {
            const val = (samplePiece >> bit) & 1;
            traits.push(`Tutti ${ATTR_NAMES[bit][val]}`);
        }
    }
    return traits.join(' + ');
}

export function quartoCheckWin(board, allow2x2 = false) {
    const lines = getQuartoLines(allow2x2);
    for (const cells of lines) {
        const [a, b, c, d] = cells;
        const p0 = board[a[0]][a[1]];
        const p1 = board[b[0]][b[1]];
        const p2 = board[c[0]][c[1]];
        const p3 = board[d[0]][d[1]];
        const mask = quartoSharedMask(p0, p1, p2, p3);
        if (mask !== 0) {
            return { cells, mask, traitLabel: formatSharedTrait(mask, p0) };
        }
    }
    return null;
}

export function initQuarto() {
    const board = Array(4).fill(null).map(() => Array(4).fill(null));
    const used = new Array(16).fill(false);

    ArcadeState.data = {
        board,
        used,
        handedPiece: null,
        previewPiece: null,
        phase: 'pick', // 'pick' (scegli pezzo per l'avversario) | 'place' (piazza il pezzo ricevuto)
        lastPlaced: null,
        winCells: [],
        winTrait: '',
        hintTarget: null, // { type: 'cell', r, c } | { type: 'piece', id }
        history: []
    };

    renderQuarto();
    updateQuartoHUD();
    scheduleQuartoTimer();
}

function scheduleQuartoTimer() {
    startArcTimer(15, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

function cloneQuartoSnap(d) {
    return {
        board: d.board.map(r => [...r]),
        used: d.used.slice(),
        handedPiece: d.handedPiece,
        phase: d.phase,
        lastPlaced: d.lastPlaced ? [...d.lastPlaced] : null,
        cp: ArcadeState.currentPlayer
    };
}

export function updateQuartoHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        const opp = cp === 'X' ? 'O' : 'X';
        const stepBadge = d.phase === 'place'
            ? `<span class="px-2 py-1 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-400">1. Piazza Pezzo</span>`
            : `<span class="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-400">2. Dai Pezzo a ${opp}</span>`;
        const ruleTags = [];
        if (ArcadeState.variants.quad2x2) ruleTags.push('2×2 ON');
        if (ArcadeState.variants.inversa) ruleTags.push('Inversa');
        const extraTag = ruleTags.length > 0
            ? `<span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">${ruleTags.join(' • ')}</span>`
            : '';
        pills.innerHTML = `${stepBadge}${extraTag}`;
    }

    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }
}

export function renderQuarto() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (footer) footer.innerHTML = '';

    const cp = ArcadeState.currentPlayer;
    const opp = cp === 'X' ? 'O' : 'X';
    const canAct = canArcadeHumanAct();
    const winSet = new Set((d.winCells || []).map(([r, c]) => `${r}-${c}`));

    const shell = document.createElement('div');
    shell.className = 'qrto-shell';

    // 1. Barra superiore: Pezzo da piazzare OPPURE Anteprima grande della tessera scelta per l'avversario
    const handBanner = document.createElement('div');
    handBanner.className = 'qrto-hand-banner';
    if (!ArcadeState.isActive && d.winTrait) {
        handBanner.innerHTML = `
            <div class="qrto-hand-slot qrto-hand-win">${d.lastPlaced && d.board[d.lastPlaced[0]][d.lastPlaced[1]] !== null ? renderQuartoPieceSVG(d.board[d.lastPlaced[0]][d.lastPlaced[1]]) : '🏆'}</div>
            <div class="min-w-0 flex-1 text-left">
                <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">QUARTO COMPLETATO!</div>
                <div class="text-xs font-extrabold truncate">${d.winTrait}</div>
            </div>
        `;
    } else if (d.phase === 'place' && d.handedPiece !== null) {
        handBanner.innerHTML = `
            <div class="qrto-hand-slot qrto-hand-active">${renderQuartoPieceSVG(d.handedPiece)}</div>
            <div class="min-w-0 flex-1 text-left">
                <div class="text-[10px] font-extrabold uppercase tracking-wider ${cp === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'}">Tocca a ${cp} • Piazza sulla griglia</div>
                <div class="text-xs font-bold opacity-95 truncate">${describeQuartoPiece(d.handedPiece)}</div>
            </div>
        `;
    } else if (d.phase === 'pick' && d.previewPiece !== null && !d.used[d.previewPiece] && canAct) {
        handBanner.innerHTML = `
            <div class="qrto-hand-slot qrto-hand-active">${renderQuartoPieceSVG(d.previewPiece)}</div>
            <div class="min-w-0 flex-1 text-left">
                <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">Anteprima per ${opp}:</div>
                <div class="text-[11px] font-bold opacity-95 truncate">${describeQuartoPiece(d.previewPiece)}</div>
            </div>
            <button type="button" onclick="quartoConfirmPick()" class="qrto-confirm-btn">✓ Dai a ${opp}</button>
        `;
    } else {
        handBanner.innerHTML = `
            <div class="qrto-hand-slot qrto-hand-pick">?</div>
            <div class="min-w-0 flex-1 text-left">
                <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">Tocca a ${cp} • Scegli tessera per ${opp}</div>
                <div class="text-[11px] opacity-85 truncate">Tocca una tessera sotto per vederla in anteprima</div>
            </div>
        `;
    }
    shell.appendChild(handBanner);

    // 2. Plancia 4×4
    const boardEl = document.createElement('div');
    boardEl.className = 'qrto-board';
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const val = d.board[r][c];
            const isWin = winSet.has(`${r}-${c}`);
            const isLast = d.lastPlaced && d.lastPlaced[0] === r && d.lastPlaced[1] === c;
            const isPlayable = canAct && d.phase === 'place' && val === null && d.handedPiece !== null;
            const isHint = d.hintTarget && d.hintTarget.type === 'cell' && d.hintTarget.r === r && d.hintTarget.c === c;

            const cell = document.createElement('button');
            cell.type = 'button';
            cell.dataset.rc = `${r}-${c}`;
            cell.className = 'qrto-cell'
                + (isPlayable ? ' qrto-cell-playable' : '')
                + (isWin ? ' qrto-cell-win' : '')
                + (isLast ? ' qrto-cell-last' : '')
                + (isHint ? ' ua-hint-pulse' : '');
            cell.disabled = !isPlayable;

            if (val !== null) {
                cell.innerHTML = renderQuartoPieceSVG(val, isLast ? 'qrto-piece-pop' : '');
                cell.title = describeQuartoPiece(val);
            }
            if (isPlayable) {
                cell.onclick = () => handleQuartoCellClick(r, c);
            }
            boardEl.appendChild(cell);
        }
    }
    shell.appendChild(boardEl);

    // 3. Riserva dei 16 pezzi (dentro shell in #arc-board-wrapper -> zero padding forzato dal footer!)
    const trayWrap = document.createElement('div');
    trayWrap.className = 'qrto-tray-wrap';
    const remCount = d.used.filter(u => !u).length;
    const trayHeader = document.createElement('div');
    trayHeader.className = 'flex items-center justify-between text-[10px] font-bold uppercase opacity-80 mb-1 px-0.5 gap-2';
    trayHeader.innerHTML = `<span class="shrink-0">Riserva (${remCount}/16)</span><span class="truncate">${d.phase === 'pick' ? (d.previewPiece !== null ? 'Tocca di nuovo o premi Dai per confermare' : 'Tocca una tessera per l\'anteprima') : 'Piazza prima la tessera in alto'}</span>`;
    trayWrap.appendChild(trayHeader);

    const tray = document.createElement('div');
    tray.className = 'qrto-tray';
    for (let id = 0; id < 16; id++) {
        const isUsed = d.used[id];
        const canPick = canAct && d.phase === 'pick' && !isUsed;
        const isPreview = d.phase === 'pick' && d.previewPiece === id && !isUsed;
        const isHint = d.hintTarget && d.hintTarget.type === 'piece' && d.hintTarget.id === id;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.pieceId = String(id);
        btn.className = 'qrto-tray-slot'
            + (isUsed ? ' qrto-tray-used' : '')
            + (canPick ? ' qrto-tray-pickable' : '')
            + (isPreview ? ' qrto-tray-selected' : '')
            + (isHint ? ' ua-hint-pulse' : '');
        btn.disabled = !canPick;
        btn.title = describeQuartoPiece(id);
        if (!isUsed) {
            btn.innerHTML = renderQuartoPieceSVG(id);
        }
        if (canPick) {
            btn.onclick = () => quartoTapTrayPiece(id);
        }
        tray.appendChild(btn);
    }
    trayWrap.appendChild(tray);
    shell.appendChild(trayWrap);
    wrap.appendChild(shell);

    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        if (a.type === 'place') {
            const handSlot = handBanner.querySelector('.qrto-hand-slot');
            const toCell = boardEl.querySelector(`[data-rc="${a.r}-${a.c}"]`);
            const pieceSvg = toCell ? toCell.querySelector('svg') : null;
            if (pieceSvg) flyPiece3D(handSlot, pieceSvg, { isJump: true, hostCell: toCell });
        } else if (a.type === 'pick') {
            const trayBtn = tray.querySelector(`[data-piece-id="${a.pieceId}"]`);
            const handSlot = handBanner.querySelector('.qrto-hand-slot');
            const handSvg = handSlot ? handSlot.querySelector('svg') : null;
            if (handSvg) flyPiece3D(trayBtn, handSvg, { isJump: true, hostCell: handSlot });
        }
    }
}

export function quartoTapTrayPiece(pieceId) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.phase !== 'pick' || d.used[pieceId]) {
        playSound('error');
        return;
    }
    if (d.previewPiece === pieceId) {
        handleQuartoPickPiece(pieceId);
        return;
    }
    d.previewPiece = pieceId;
    playSound('pop');
    triggerVibe(10);
    renderQuarto();
}

export function quartoConfirmPick() {
    const d = ArcadeState.data;
    if (d.previewPiece === null || d.previewPiece === undefined) return;
    handleQuartoPickPiece(d.previewPiece);
}

export function handleQuartoCellClick(r, c) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.phase !== 'place' || d.handedPiece === null || d.board[r][c] !== null) {
        playSound('error');
        return;
    }
    if (ArcadeState.mode !== 'online') {
        d.history.push(cloneQuartoSnap(d));
        if (d.history.length > 20) d.history.shift();
    }
    d.hintTarget = null;
    executeQuartoPlace(r, c);
}

export function handleQuartoPickPiece(pieceId) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.phase !== 'pick' || d.used[pieceId]) {
        playSound('error');
        return;
    }
    if (ArcadeState.mode !== 'online') {
        d.history.push(cloneQuartoSnap(d));
        if (d.history.length > 20) d.history.shift();
    }
    d.hintTarget = null;
    executeQuartoPick(pieceId);
}

function executeQuartoPlace(r, c) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    const piece = d.handedPiece;
    d.board[r][c] = piece;
    d.handedPiece = null;
    d.lastPlaced = [r, c];
    d._anim3d = { type: 'place', r, c };

    playSound('drop');
    triggerVibe(25);

    const allow2x2 = !!ArcadeState.variants.quad2x2;
    const win = quartoCheckWin(d.board, allow2x2);
    if (win) {
        d.winCells = win.cells;
        d.winTrait = win.traitLabel;
        renderQuarto();
        updateQuartoHUD();
        const inv = !!ArcadeState.variants.inversa;
        const winner = inv ? (mover === 'X' ? 'O' : 'X') : mover;
        if (!inv) showFloatingScoreBadge(`⚡ QUARTO!`, 'amber');
        const sub = inv
            ? `${mover} ha completato Quarto (${win.traitLabel}) in modalità Inversa!`
            : `QUARTO! ${mover} allinea 4 pezzi (${win.traitLabel})!`;
        const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
        finishArcadeGame(winner, `${winner} VINCE!`, sub, `Vittorie Quarto!: ${(appStats.arcade.quarto?.wins || 0) + (winner === mySym ? 1 : 0)}`);
        return true;
    }

    const remPieces = d.used.reduce((acc, u) => acc + (u ? 0 : 1), 0);
    if (remPieces === 0) {
        renderQuarto();
        updateQuartoHUD();
        finishArcadeGame('D', 'PAREGGIO!', 'Tutti i 16 pezzi piazzati senza formare alcun Quarto!');
        return true;
    }

    // Nei puzzle a 1 sola mossa: se dopo il piazzamento non hai fatto Quarto, la mossa è esaurita!
    if (ArcadeState.subMode === 'puzzle' && mover === 'X' && ArcadeState.puzzleMovesLeft <= 1) {
        renderQuarto();
        updateQuartoHUD();
        if (AppCallbacks.onArcadeAfterMove) AppCallbacks.onArcadeAfterMove(mover);
        return true;
    }

    // Fase 2 dello stesso giocatore: ora scegli quale pezzo consegnare all'avversario!
    d.phase = 'pick';
    d.previewPiece = null;
    renderQuarto();
    updateQuartoHUD();
    return false;
}

function executeQuartoPick(pieceId) {
    const d = ArcadeState.data;
    const giver = ArcadeState.currentPlayer;
    const receiver = giver === 'X' ? 'O' : 'X';

    d.used[pieceId] = true;
    d.handedPiece = pieceId;
    d.previewPiece = null;
    d.phase = 'place';
    d._anim3d = { type: 'pick', pieceId };
    ArcadeState.currentPlayer = receiver;

    playSound('pop');
    triggerVibe(15);
    renderQuarto();
    updateQuartoHUD();

    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(giver) === true) return;

    scheduleQuartoTimer();

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        scheduleQuartoAI();
    }
}

// =========================================================================
// INTELLIGENZA ARTIFICIALE QUARTO! (Minimax Congiunto Place + Give)
// =========================================================================
function getEmptyCells(board) {
    const out = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (board[r][c] === null) out.push([r, c]);
    return out;
}

function getUnusedPieces(used) {
    const out = [];
    for (let id = 0; id < 16; id++) if (!used[id]) out.push(id);
    return out;
}

function canPieceWinImmediately(board, pieceId, allow2x2) {
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            if (board[r][c] !== null) continue;
            board[r][c] = pieceId;
            const w = quartoCheckWin(board, allow2x2);
            board[r][c] = null;
            if (w) return [r, c];
        }
    }
    return null;
}

function evalQuartoBoardDanger(board, unusedPieces, allow2x2) {
    // Conta quanti pezzi rimasti nella riserva sono "velenosi" (darebbero vittoria immediata a chi li riceve)
    // Se il numero di pezzi velenosi è dispari/alto, si creano trappole di Zugzwang!
    let winningPieces = 0;
    let threeInLinePressure = 0;
    const lines = getQuartoLines(allow2x2);
    for (const cells of lines) {
        const vals = cells.map(([r, c]) => board[r][c]).filter(v => v !== null);
        if (vals.length === 3) {
            const m1 = (vals[0] & vals[1] & vals[2]) & 0xF;
            const m0 = (~vals[0] & ~vals[1] & ~vals[2]) & 0xF;
            if ((m1 | m0) !== 0) threeInLinePressure++;
        }
    }
    for (const p of unusedPieces) {
        if (canPieceWinImmediately(board, p, allow2x2)) winningPieces++;
    }
    return { poisonedCount: winningPieces, threeInLinePressure };
}

export function computeQuartoAIPlaceAndPick() {
    const d = ArcadeState.data;
    const b = d.board.map(r => [...r]);
    const used = d.used.slice();
    const allow2x2 = !!ArcadeState.variants.quad2x2;
    const inv = !!ArcadeState.variants.inversa;
    const empties = getEmptyCells(b);
    const unused = getUnusedPieces(used);

    if (d.phase === 'pick') {
        // Apertura o scelta pezzo da dare a X
        if (unused.length === 0) return { pick: null };
        const safePicks = unused.filter(p => {
            const winCell = canPieceWinImmediately(b, p, allow2x2);
            return inv ? true : !winCell;
        });
        if (ArcadeState.diff === 'easy' && Math.random() < 0.5) {
            const pool = safePicks.length > 0 ? safePicks : unused;
            return { pick: pool[Math.floor(Math.random() * pool.length)] };
        }
        const pool = safePicks.length > 0 ? safePicks : unused;
        const scoredPicks = pool.map(p => {
            let score = 0;
            if (ArcadeState.diff === 'hard' && empties.length <= 14) {
                const remAfter = unused.filter(x => x !== p);
                let worstForAI = Infinity;
                for (const [er, ec] of empties) {
                    b[er][ec] = p;
                    const w = quartoCheckWin(b, allow2x2);
                    if (w) {
                        const val = inv ? 500 : -500;
                        if (val < worstForAI) worstForAI = val;
                    } else {
                        const { poisonedCount } = evalQuartoBoardDanger(b, remAfter, allow2x2);
                        const safeForHumanToGive = remAfter.length - poisonedCount;
                        const val = safeForHumanToGive === 0 ? 120 : -safeForHumanToGive * 4;
                        if (val < worstForAI) worstForAI = val;
                    }
                    b[er][ec] = null;
                }
                score += worstForAI;
            }
            return { move: { pick: p }, score };
        });
        return pickVariedBestMove(scoredPicks, ArcadeState.diff, 12, 400);
    }

    // d.phase === 'place'
    const piece = d.handedPiece;
    if (piece === null || empties.length === 0) return null;

    // 1. Controlla vittoria immediata (in modalità normale)
    if (!inv) {
        const winCell = canPieceWinImmediately(b, piece, allow2x2);
        if (winCell && (ArcadeState.diff !== 'easy' || Math.random() < 0.7)) {
            return { cell: winCell, pick: unused[0] ?? null };
        }
    }

    const scoredMoves = [];

    for (const [r, c] of empties) {
        b[r][c] = piece;
        const immediateQuarto = quartoCheckWin(b, allow2x2);
        if (immediateQuarto) {
            const sc = inv ? -100000 : 100000;
            scoredMoves.push({ move: { cell: [r, c], pick: unused[0] ?? null }, score: sc });
            b[r][c] = null;
            continue;
        }

        if (unused.length === 0) {
            scoredMoves.push({ move: { cell: [r, c], pick: null }, score: 0 });
            b[r][c] = null;
            continue;
        }

        const { poisonedCount, threeInLinePressure } = evalQuartoBoardDanger(b, unused, allow2x2);

        for (const nextP of unused) {
            let sc = 0;
            const oppWinCell = canPieceWinImmediately(b, nextP, allow2x2);

            if (!inv) {
                if (oppWinCell) {
                    sc -= 5000;
                } else {
                    sc += threeInLinePressure * 5;
                    if (ArcadeState.diff === 'hard') {
                        sc += poisonedCount * 14;
                        if (poisonedCount === unused.length - 1 && unused.length >= 2) {
                            sc += 900;
                        }
                    }
                }
            } else {
                const remCells = getEmptyCells(b);
                const allLoseForX = remCells.every(([rr, cc]) => {
                    b[rr][cc] = nextP;
                    const w = quartoCheckWin(b, allow2x2);
                    b[rr][cc] = null;
                    return !!w;
                });
                if (allLoseForX) sc += 5000;
                else sc -= threeInLinePressure * 3;
            }

            scoredMoves.push({ move: { cell: [r, c], pick: nextP }, score: sc });
        }
        b[r][c] = null;
    }

    return pickVariedBestMove(scoredMoves, ArcadeState.diff, 12, 800);
}

export function scheduleQuartoAI() {
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.isThinking = true;
    ArcadeState.aiTimeout = setTimeout(() => {
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'quarto' || ArcadeState.currentPlayer !== aiSym) {
            ArcadeState.isThinking = false;
            return;
        }
        const plan = computeQuartoAIPlaceAndPick();
        if (!plan) {
            ArcadeState.isThinking = false;
            return;
        }
        if (ArcadeState.data.phase === 'pick') {
            ArcadeState.isThinking = false;
            if (plan.pick !== null && plan.pick !== undefined) executeQuartoPick(plan.pick);
            return;
        }
        // Fase 1 IA: piazza il pezzo
        const ended = executeQuartoPlace(plan.cell[0], plan.cell[1]);
        if (ended || !ArcadeState.isActive) {
            ArcadeState.isThinking = false;
            return;
        }
        // Fase 2 IA (dopo breve pausa leggibile): sceglie il pezzo da dare a X
        ArcadeState.aiTimeout = setTimeout(() => {
            ArcadeState.isThinking = false;
            const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'quarto' || ArcadeState.currentPlayer !== aiSym) return;
            const pickPlan = computeQuartoAIPlaceAndPick();
            const pId = pickPlan && pickPlan.pick !== null ? pickPlan.pick : getUnusedPieces(ArcadeState.data.used)[0];
            if (pId !== undefined && pId !== null) executeQuartoPick(pId);
        }, 620);
    }, 650);
}

registerGame('quarto', {
    init: initQuarto,
    render: renderQuarto,
    updateHUD: updateQuartoHUD,
    scheduleAI: scheduleQuartoAI,
    aiOpeningMove() {
        updateQuartoHUD();
        renderQuarto();
        scheduleQuartoAI();
    },
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.used = snap.used;
        d.handedPiece = snap.handedPiece;
        d.phase = snap.phase;
        d.lastPlaced = snap.lastPlaced;
        d.winCells = [];
        d.winTrait = '';
        d.previewPiece = null;
        d.hintTarget = null;
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderQuarto();
        updateQuartoHUD();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            board: d.board,
            used: d.used,
            handedPiece: d.handedPiece,
            phase: d.phase,
            lastPlaced: d.lastPlaced,
            winCells: d.winCells || [],
            winTrait: d.winTrait || ''
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.board = s.board;
        d.used = s.used;
        d.handedPiece = s.handedPiece ?? null;
        d.previewPiece = null;
        d.phase = s.phase || 'pick';
        d.lastPlaced = s.lastPlaced || null;
        d.winCells = s.winCells || [];
        d.winTrait = s.winTrait || '';
        d.hintTarget = null;
        renderQuarto();
        updateQuartoHUD();
    }
});
