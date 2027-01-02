// =========================================================================
// DAMA ITALIANA NEON (Regole Ufficiali FID: Presa Maggioritaria/Qualitativa,
// Pedina non mangia Dama, Promozione chiude il turno, Patta 40 mosse)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, pickVariedBestMove, getBotThinkDelayMs
} from '../core/arcade-engine.js';
import { flyPiece3D, spawnCaptureBurst3D } from '../core/anim3d.js';

export function initCheckers() {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if ((r + c) % 2 === 1) {
                if (r < 3) board[r][c] = { sym: 'O', king: false };
                else if (r > 4) board[r][c] = { sym: 'X', king: false };
            }
        }
    }
    if (ArcadeState.variants.bh) {
        const midDark = [];
        for (let r = 3; r <= 4; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) midDark.push([r, c]);
        midDark.sort(() => Math.random() - 0.5);
        for (let i = 0; i < 2; i++) board[midDark[i][0]][midDark[i][1]] = 'BH';
    }
    ArcadeState.data = {
        board,
        selected: null,
        lockedPiece: null,
        validMoves: [],
        lastLanded: null,
        noProgressPlies: 0,
        posCounts: { [chkPositionKey(board, 'X')]: 1 },
        history: []
    };
    renderCheckers();
    updateCheckersHUD();
    startArcTimer(15, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

function chkCloneBoard(board) {
    return board.map(row => row.map(c => (c && c !== 'BH') ? { sym: c.sym, king: c.king } : c));
}

function chkPositionKey(board, player) {
    return player + ':' + board.map(row => row.map(c => c === 'BH' ? '#' : (!c ? '.' : (c.sym + (c.king ? 'K' : '')))).join('')).join('/');
}

function chkGetPieceMoves(board, r, c, onlyJumps = false) {
    const p = board[r][c];
    if (!p || p === 'BH') return [];
    const dirs = p.king ? [[-1,-1], [-1,1], [1,-1], [1,1]] : (p.sym === 'X' ? [[-1,-1], [-1,1]] : [[1,-1], [1,1]]);
    const jumps = [], slides = [];
    for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const mid = board[nr][nc];
        if (mid === null) {
            if (!onlyJumps) slides.push({ from: [r, c], to: [nr, nc], capture: null });
        } else if (mid !== 'BH' && mid.sym !== p.sym) {
            // Regola ufficiale Dama Italiana (FID): la pedina NON può catturare una Dama!
            if (!p.king && mid.king) continue;
            const jr = r + dr * 2, jc = c + dc * 2;
            if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && board[jr][jc] === null) {
                jumps.push({ from: [r, c], to: [jr, jc], capture: [nr, nc], capturedKing: !!mid.king });
            }
        }
    }
    return jumps.length > 0 ? jumps : (onlyJumps ? [] : slides);
}

// Confronta due metriche di presa secondo l'ordine ufficiale FID:
// 1) Numero pezzi catturati (presa maggioritaria)
// 2) Presa effettuata da Dama rispetto a Pedina (qualitativa)
// 3) Numero di Dame avversarie catturate (qualitativa)
// 4) Prima Dama catturata prima nella sequenza (qualitativa)
function chkCompareChainRank(a, b) {
    if (a.count !== b.count) return a.count - b.count;
    if (a.moverIsKing !== b.moverIsKing) return a.moverIsKing - b.moverIsKing;
    if (a.kingsCaptured !== b.kingsCaptured) return a.kingsCaptured - b.kingsCaptured;
    return b.firstKingStep - a.firstKingStep;
}

function chkExploreBestChains(board, r, c, moverIsKing, depth, kingsCaptured, firstKingStep) {
    const jumps = chkGetPieceMoves(board, r, c, true);
    if (jumps.length === 0) {
        return depth > 0
            ? [{ count: depth, moverIsKing, kingsCaptured, firstKingStep, firstMove: null }]
            : [];
    }
    const results = [];
    const piece = board[r][c];
    for (const mv of jumps) {
        const nb = chkCloneBoard(board);
        const moving = nb[r][c];
        nb[r][c] = null;
        nb[mv.capture[0]][mv.capture[1]] = null;
        nb[mv.to[0]][mv.to[1]] = moving;
        const crowned = !moving.king && ((moving.sym === 'X' && mv.to[0] === 0) || (moving.sym === 'O' && mv.to[0] === 7));
        if (crowned) moving.king = true;

        const nextDepth = depth + 1;
        const nextKings = kingsCaptured + (mv.capturedKing ? 1 : 0);
        const nextFirstKing = (mv.capturedKing && firstKingStep === 99) ? nextDepth : firstKingStep;

        // Regola ufficiale FID: la promozione a Dama termina immediatamente il turno di cattura
        const subChains = crowned
            ? [{ count: nextDepth, moverIsKing, kingsCaptured: nextKings, firstKingStep: nextFirstKing, firstMove: mv }]
            : chkExploreBestChains(nb, mv.to[0], mv.to[1], moverIsKing, nextDepth, nextKings, nextFirstKing);

        for (const ch of subChains) {
            results.push({
                count: ch.count,
                moverIsKing: ch.moverIsKing,
                kingsCaptured: ch.kingsCaptured,
                firstKingStep: ch.firstKingStep,
                firstMove: depth === 0 ? mv : ch.firstMove
            });
        }
    }
    return results;
}

export function chkGetAllLegalMoves(board, sym, lockedPiece = null) {
    const chains = [];
    const slides = [];

    if (lockedPiece) {
        const [lr, lc] = lockedPiece;
        const lp = board[lr][lc];
        if (!lp || lp === 'BH') return [];
        const found = chkExploreBestChains(board, lr, lc, lp.king ? 1 : 0, 0, 0, 99);
        chains.push(...found);
    } else {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = board[r][c];
                if (!p || p === 'BH' || p.sym !== sym) continue;
                const found = chkExploreBestChains(board, r, c, p.king ? 1 : 0, 0, 0, 99);
                if (found.length > 0) {
                    chains.push(...found);
                } else if (chains.length === 0) {
                    const mvs = chkGetPieceMoves(board, r, c, false);
                    for (const m of mvs) if (!m.capture) slides.push(m);
                }
            }
        }
    }

    if (chains.length > 0) {
        let bestRank = chains[0];
        for (let i = 1; i < chains.length; i++) {
            if (chkCompareChainRank(chains[i], bestRank) > 0) bestRank = chains[i];
        }
        const seen = new Set();
        const bestFirstMoves = [];
        for (const ch of chains) {
            if (chkCompareChainRank(ch, bestRank) === 0 && ch.firstMove) {
                const key = `${ch.firstMove.from[0]},${ch.firstMove.from[1]}->${ch.firstMove.to[0]},${ch.firstMove.to[1]}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    bestFirstMoves.push(ch.firstMove);
                }
            }
        }
        return bestFirstMoves;
    }

    return lockedPiece ? [] : slides;
}

export function updateCheckersHUD() {
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    let xC = 0, oC = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = ArcadeState.data.board[r][c];
        if (p && p !== 'BH') { if (p.sym === 'X') xC++; else oC++; }
    }
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${xC}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${oC}</span>
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (ArcadeState.data.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }
}

export function renderCheckers() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    if (!wrap) return;
    wrap.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'checkers-board';
    const targets = new Map();
    if (d.selected) {
        d.validMoves.forEach(m => {
            if (m.from[0] === d.selected[0] && m.from[1] === d.selected[1]) {
                targets.set(`${m.to[0]}-${m.to[1]}`, m);
            }
        });
    }
    const legalNow = canArcadeHumanAct() ? chkGetAllLegalMoves(d.board, ArcadeState.currentPlayer, d.lockedPiece) : [];
    const mustJumpPieces = new Set(legalNow.filter(m => m.capture).map(m => `${m.from[0]}-${m.from[1]}`));
    const flipped = ArcadeState.mySymbol === 'O';
    for (let vr = 0; vr < 8; vr++) {
        for (let vc = 0; vc < 8; vc++) {
            const r = flipped ? 7 - vr : vr;
            const c = flipped ? 7 - vc : vc;
            const isDark = (r + c) % 2 === 1;
            const cell = document.createElement('div');
            cell.dataset.rc = `${r}-${c}`;
            let cls = 'chk-cell ' + (isDark ? 'chk-dark' : 'chk-light');
            if (d.selected && d.selected[0] === r && d.selected[1] === c) cls += ' chk-selected';
            else if (mustJumpPieces.has(`${r}-${c}`)) cls += ' chk-must-jump';
            if (targets.has(`${r}-${c}`)) cls += ' chk-target';
            cell.className = cls;

            const p = d.board[r][c];
            if (p === 'BH') {
                cell.innerHTML = '<span class="black-hole" style="width:60%;height:60%;"></span>';
            } else if (p) {
                cell.innerHTML = `<div class="chk-piece ${p.sym === 'X' ? 'chk-piece-x' : 'chk-piece-o'}">${p.king ? '♛' : ''}</div>`;
            }
            if (isDark) cell.addEventListener('click', () => handleCheckersClick(r, c));
            grid.appendChild(cell);
        }
    }
    wrap.appendChild(grid);

    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        const fromCell = grid.querySelector(`[data-rc="${a.fr}-${a.fc}"]`);
        const toCell = grid.querySelector(`[data-rc="${a.tr}-${a.tc}"]`);
        const pieceEl = toCell ? toCell.querySelector('.chk-piece') : null;
        let flightMs = 0;
        if (pieceEl) {
            flightMs = flyPiece3D(fromCell, pieceEl, { isJump: a.isJump, hostCell: toCell }) || 0;
        }
        if (a.capRc) {
            const capCell = grid.querySelector(`[data-rc="${a.capRc[0]}-${a.capRc[1]}"]`);
            if (capCell) spawnCaptureBurst3D(capCell, a.capGhost || '', a.capAccent || '#22d3ee', Math.round(flightMs * 0.48));
        }
    }
}

export function handleCheckersClick(r, c) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const legal = chkGetAllLegalMoves(d.board, ArcadeState.currentPlayer, d.lockedPiece);

    if (d.selected) {
        const mv = legal.find(m => m.from[0] === d.selected[0] && m.from[1] === d.selected[1] && m.to[0] === r && m.to[1] === c);
        if (mv) {
            if (!d.lockedPiece && ArcadeState.mode !== 'online') {
                d.history = d.history || [];
                d.history.push({ board: chkCloneBoard(d.board), cp: ArcadeState.currentPlayer, noProgressPlies: d.noProgressPlies || 0, posCounts: { ...(d.posCounts || {}) } });
                if (d.history.length > 15) d.history.shift();
            }
            executeCheckersMove(mv);
            return;
        }
    }
    const p = d.board[r][c];
    if (p && p !== 'BH' && p.sym === ArcadeState.currentPlayer) {
        const pieceMoves = legal.filter(m => m.from[0] === r && m.from[1] === c);
        if (pieceMoves.length > 0) {
            d.selected = [r, c];
            d.validMoves = legal;
            renderCheckers();
        } else {
            playSound('error');
            if (legal.some(m => m.capture)) showArcToast('⚔️ Presa obbligatoria (maggioritaria/qualitativa) con un altro pezzo!');
        }
    }
}

export function executeCheckersMove(mv) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    const piece = d.board[mv.from[0]][mv.from[1]];
    const capP = mv.capture ? d.board[mv.capture[0]]?.[mv.capture[1]] : null;
    d._anim3d = {
        fr: mv.from[0],
        fc: mv.from[1],
        tr: mv.to[0],
        tc: mv.to[1],
        isJump: !!mv.capture,
        capRc: mv.capture ? [mv.capture[0], mv.capture[1]] : null,
        capGhost: capP && capP !== 'BH'
            ? `<div class="chk-piece ${capP.sym === 'X' ? 'chk-piece-x' : 'chk-piece-o'}">${capP.king ? '♛' : ''}</div>`
            : '',
        capAccent: mover === 'X' ? '#22d3ee' : '#e879f9'
    };
    d.board[mv.from[0]][mv.from[1]] = null;
    d.board[mv.to[0]][mv.to[1]] = piece;
    d.lastLanded = [mv.to[0], mv.to[1]];

    let didCapture = false;
    if (mv.capture) {
        d.board[mv.capture[0]][mv.capture[1]] = null;
        didCapture = true;
        playSound('capture');
        triggerVibe(45);
    } else {
        playSound('pop');
        triggerVibe(20);
    }
    let crowned = false;
    if (!piece.king && ((mover === 'X' && mv.to[0] === 0) || (mover === 'O' && mv.to[0] === 7))) {
        piece.king = true;
        crowned = true;
        playSound('win-small');
        showArcToast(`👑 Pedina ${mover} promossa a Regina!`);
    }

    if (didCapture || crowned) d.noProgressPlies = 0;
    else d.noProgressPlies = (d.noProgressPlies || 0) + 1;

    if (didCapture && !crowned) {
        const chainJumps = chkGetAllLegalMoves(d.board, mover, [mv.to[0], mv.to[1]]);
        if (chainJumps.length > 0) {
            d.lockedPiece = [mv.to[0], mv.to[1]];
            d.selected = [mv.to[0], mv.to[1]];
            d.validMoves = chainJumps;
            renderCheckers();
            updateCheckersHUD();
            showArcToast('⚡ Salto Multiplo! Continua la cattura!');
            if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
            const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
            if (ArcadeState.mode === 'pc' && mover === aiSym) {
                clearTimeout(ArcadeState.aiTimeout);
                ArcadeState.isThinking = true;
                ArcadeState.aiTimeout = setTimeout(() => {
                    ArcadeState.isThinking = false;
                    if (ArcadeState.isActive && ArcadeState.currentGame === 'checkers') executeCheckersMove(chainJumps[0]);
                }, 860);
            }
            return;
        }
    }

    d.lockedPiece = null;
    d.selected = null;
    d.validMoves = [];
    const nextP = mover === 'X' ? 'O' : 'X';
    const nextMoves = chkGetAllLegalMoves(d.board, nextP, null);
    renderCheckers();
    updateCheckersHUD();

    if (nextMoves.length === 0) {
        const mySym = ArcadeState.mySymbol || 'X';
        finishArcadeGame(mover, `${mover} VINCE!`, `${nextP} non ha più pedine o mosse valide!`, `Vittorie Dama: ${appStats.arcade.checkers.wins + (mover === mySym ? 1 : 0)}`);
        return;
    }

    // Regola ufficiale FID: 40 mosse (80 semimosse) senza catture né promozioni = Patta!
    if ((d.noProgressPlies || 0) >= 80) {
        finishArcadeGame('D', 'PATTA!', 'Regola ufficiale delle 40 mosse senza catture né promozioni.');
        return;
    }

    // Regola ufficiale FID: Triplice ripetizione della stessa posizione = Patta!
    d.posCounts = d.posCounts || {};
    const posKey = chkPositionKey(d.board, nextP);
    d.posCounts[posKey] = (d.posCounts[posKey] || 0) + 1;
    if (d.posCounts[posKey] >= 3) {
        finishArcadeGame('D', 'PATTA (3× RIPETIZIONE)!', 'Regola ufficiale FID: la stessa posizione si è ripetuta 3 volte.');
        return;
    }

    ArcadeState.currentPlayer = nextP;
    updateCheckersHUD();
    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    startArcTimer(15, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        ArcadeState.isThinking = true;
        const nextLegal = chkGetAllLegalMoves(d.board, aiSym, d.lockedPiece);
        const isForcedJump = nextLegal.length <= 1 || !!(nextLegal[0] && nextLegal[0].capture);
        const delay = getBotThinkDelayMs(isForcedJump ? 'fast' : 'normal');
        ArcadeState.aiTimeout = setTimeout(() => {
            const aiMv = computeCheckersAIMove();
            ArcadeState.isThinking = false;
            if (aiMv && ArcadeState.isActive) executeCheckersMove(aiMv);
        }, delay);
    }
}

export function computeCheckersAIMove() {
    const aiSym = ArcadeState.mode === 'pc' && ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    const origBoard = ArcadeState.data.board;
    const legal = chkGetAllLegalMoves(origBoard, aiSym, ArcadeState.data.lockedPiece);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];
    if (ArcadeState.diff === 'easy' && Math.random() < 0.6) return legal[Math.floor(Math.random() * legal.length)];

    const cloneB = b => b.map(row => row.map(c => (c && c !== 'BH') ? { sym: c.sym, king: c.king } : c));
    const styleId = ArcadeState.botStyle?.id || 'balanced';
    const flankSign = ArcadeState.botStyle?.flipX ? -1 : 1;
    function evalChk(b) {
        let sc = 0;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = b[r][c];
                if (!p || p === 'BH') continue;
                const adv = p.sym === 'O' ? r : (7 - r);
                const val = p.king ? 240 : (100 + adv * 6);
                const backGuard = (!p.king && adv === 0) ? 16 : 0;
                const isCenter = c >= 2 && c <= 5;
                const posBonus = styleId === 'positional'
                    ? ((c === 0 || c === 7) ? 14 : 6) // Guardia sui bordi imprendibili
                    : (isCenter ? 14 : 4);            // Cuneo centrale attivo
                sc += p.sym === 'O' ? (val + backGuard + posBonus) : -(val + backGuard + posBonus);
            }
        }
        return sc;
    }
    function applySim(b, mv) {
        const nb = cloneB(b);
        const p = nb[mv.from[0]][mv.from[1]];
        nb[mv.from[0]][mv.from[1]] = null;
        nb[mv.to[0]][mv.to[1]] = p;
        if (mv.capture) nb[mv.capture[0]][mv.capture[1]] = null;
        if (!p.king && ((p.sym === 'O' && mv.to[0] === 7) || (p.sym === 'X' && mv.to[0] === 0))) p.king = true;
        return nb;
    }
    function mm(b, depth, alpha, beta, isMax) {
        const sym = isMax ? 'O' : 'X';
        const mvs = chkGetAllLegalMoves(b, sym, null);
        if (mvs.length === 0) return isMax ? -9999 : 9999;
        if (depth === 0) return evalChk(b);
        if (isMax) {
            let best = -Infinity;
            for (const m of mvs) {
                const v = mm(applySim(b, m), depth - 1, alpha, beta, false);
                if (v > best) best = v;
                if (v > alpha) alpha = v;
                if (alpha >= beta) break;
            }
            return best;
        } else {
            let best = Infinity;
            for (const m of mvs) {
                const v = mm(applySim(b, m), depth - 1, alpha, beta, true);
                if (v < best) best = v;
                if (v < beta) beta = v;
                if (alpha >= beta) break;
            }
            return best;
        }
    }
    const depth = ArcadeState.diff === 'hard' ? 4 : 2;
    const shuffledLegal = legal.slice();
    for (let i = shuffledLegal.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledLegal[i], shuffledLegal[j]] = [shuffledLegal[j], shuffledLegal[i]];
    }
    const scored = shuffledLegal.map(m => {
        const raw = mm(applySim(origBoard, m), depth - 1, -Infinity, Infinity, aiSym === 'X');
        const base = aiSym === 'O' ? raw : -raw;
        const flankJitter = Math.abs(base) < 4500 ? ((m.to[1] - 3.5) * flankSign * 2.5 + (Math.random() - 0.5) * 12) : 0;
        return { move: m, score: base + flankJitter };
    });
    return pickVariedBestMove(scored, ArcadeState.diff, 28, 5000);
}

registerGame('checkers', {
    init: initCheckers,
    render: renderCheckers,
    updateHUD: updateCheckersHUD,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.noProgressPlies = snap.noProgressPlies || 0;
        if (snap.posCounts) d.posCounts = snap.posCounts;
        d.selected = null;
        d.lockedPiece = null;
        d.validMoves = [];
        d.lastLanded = null;
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderCheckers();
        updateCheckersHUD();
    },
    aiOpeningMove() {
        clearTimeout(ArcadeState.aiTimeout);
        updateCheckersHUD();
        const aiSym = (ArcadeState.mode === 'pc' && ArcadeState.mySymbol === 'O') ? 'X' : 'O';
        ArcadeState.isThinking = true;
        ArcadeState.aiTimeout = setTimeout(() => {
            ArcadeState.isThinking = false;
            if (ArcadeState.isActive && ArcadeState.currentGame === 'checkers' && ArcadeState.currentPlayer === aiSym) {
                const mv = computeCheckersAIMove();
                if (mv) executeCheckersMove(mv);
            }
        }, 620);
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            board: d.board,
            lastLanded: d.lastLanded || null,
            noProgressPlies: d.noProgressPlies || 0,
            lockedPiece: d.lockedPiece || null
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.board = s.board;
        d.lastLanded = s.lastLanded || null;
        d.noProgressPlies = s.noProgressPlies || 0;
        const lp = Array.isArray(s.lockedPiece) && s.lockedPiece.length === 2 ? s.lockedPiece : null;
        d.lockedPiece = lp;
        if (lp && (ArcadeState.mode !== 'online' || ArcadeState.currentPlayer === ArcadeState.mySymbol)) {
            d.selected = [lp[0], lp[1]];
            d.validMoves = chkGetAllLegalMoves(d.board, ArcadeState.currentPlayer, lp);
        } else {
            d.selected = null;
            d.validMoves = [];
        }
        renderCheckers();
        updateCheckersHUD();
    }
});
