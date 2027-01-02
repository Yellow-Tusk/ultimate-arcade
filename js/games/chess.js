// =========================================================================
// SCACCHI NEON (Regole Ufficiali FIDE: Arrocco, En Passant, Promozione,
// Stallo, Triplice Ripetizione, Regola 50 Mosse, Materiale Insufficiente,
// Chess960, IA Alpha-Beta + Stile Chess.com)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge,
    pickVariedBestMove, rotateBotBookChoice, getBotThinkDelayMs
} from '../core/arcade-engine.js';
import { flyPiece3D, spawnCaptureBurst3D } from '../core/anim3d.js';

const FILES = 'abcdefgh';
const PIECE_VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
const PIECE_MAT = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

// Piece-Square Tables (prospettiva Bianco X, riga 0 = traversa 8, riga 7 = traversa 1)
const PST = {
    P: [
        [ 0,  0,  0,  0,  0,  0,  0,  0],
        [50, 50, 50, 50, 50, 50, 50, 50],
        [10, 10, 20, 30, 30, 20, 10, 10],
        [ 5,  5, 10, 27, 27, 10,  5,  5],
        [ 0,  0,  0, 24, 24,  0,  0,  0],
        [ 5, -5,-10,  0,  0,-10, -5,  5],
        [ 5, 10, 10,-22,-22, 10, 10,  5],
        [ 0,  0,  0,  0,  0,  0,  0,  0]
    ],
    N: [
        [-50,-40,-30,-30,-30,-30,-40,-50],
        [-40,-20,  0,  0,  0,  0,-20,-40],
        [-30,  0, 10, 15, 15, 10,  0,-30],
        [-30,  5, 15, 20, 20, 15,  5,-30],
        [-30,  0, 15, 20, 20, 15,  0,-30],
        [-30,  5, 10, 15, 15, 10,  5,-30],
        [-40,-20,  0,  5,  5,  0,-20,-40],
        [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    B: [
        [-20,-10,-10,-10,-10,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  8, 12, 12,  8,  0,-10],
        [-10,  5,  5, 12, 12,  5,  5,-10],
        [-10,  0, 10, 12, 12, 10,  0,-10],
        [-10, 10, 10, 10, 10, 10, 10,-10],
        [-10,  5,  0,  0,  0,  0,  5,-10],
        [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    R: [
        [ 0,  0,  0,  0,  0,  0,  0,  0],
        [ 6, 12, 12, 12, 12, 12, 12,  6],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [ 0,  0,  0,  6,  6,  0,  0,  0]
    ],
    Q: [
        [-20,-10,-10, -5, -5,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5,  5,  5,  5,  0,-10],
        [ -5,  0,  5,  5,  5,  5,  0, -5],
        [  0,  0,  5,  5,  5,  5,  0, -5],
        [-10,  5,  5,  5,  5,  5,  0,-10],
        [-10,  0,  5,  0,  0,  0,  0,-10],
        [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    K: [
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-20,-30,-30,-40,-40,-30,-30,-20],
        [-10,-20,-20,-20,-20,-20,-20,-10],
        [ 20, 20,  0,  0,  0,  0, 20, 20],
        [ 20, 30, 10,  0,  0, 10, 30, 20]
    ]
};

// SVG Staunton puliti stile Chess.com con accenti Neon (Bianco=X, Nero=O)
export function renderChessPieceSVG(piece, extraCls = '') {
    if (!piece) return '';
    const isW = piece.sym === 'X';
    const fill = isW ? '#ecfeff' : '#1e1b2e';
    const stroke = isW ? '#0891b2' : '#e879f9';
    const detail = isW ? '#22d3ee' : '#f0abfc';
    let body = '';

    if (piece.type === 'P') {
        body = `<circle cx="22" cy="14" r="6" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
                <path d="M16 21 C16 26, 13 31, 11 35 L33 35 C31 31, 28 26, 28 21 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
                <rect x="9" y="35" width="26" height="4" rx="2" fill="${detail}" stroke="${stroke}" stroke-width="1.6"/>`;
    } else if (piece.type === 'R') {
        body = `<path d="M11 10 L11 17 L14 19 L14 34 L10 37 L34 37 L30 34 L30 19 L33 17 L33 10 L28 10 L28 14 L24 14 L24 10 L20 10 L20 14 L16 14 L16 10 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
                <rect x="9" y="36" width="26" height="3.8" rx="1.8" fill="${detail}" stroke="${stroke}" stroke-width="1.5"/>`;
    } else if (piece.type === 'N') {
        body = `<path d="M12 36 L32 36 L30 32 C31 24, 29 14, 22 10 L19 7 L17 11 C12 13, 10 18, 10 22 L15 23 L17 20 C19 23, 16 28, 12 33 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
                <circle cx="16.5" cy="16.5" r="1.5" fill="${stroke}"/>
                <rect x="9" y="36" width="26" height="3.8" rx="1.8" fill="${detail}" stroke="${stroke}" stroke-width="1.5"/>`;
    } else if (piece.type === 'B') {
        body = `<circle cx="22" cy="8.5" r="2.6" fill="${detail}" stroke="${stroke}" stroke-width="1.6"/>
                <path d="M22 11.5 C15 16, 14 25, 16 32 L28 32 C30 25, 29 16, 22 11.5 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
                <path d="M19 19 L25 25 M25 19 L19 25" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
                <rect x="9" y="34.5" width="26" height="4.2" rx="2" fill="${detail}" stroke="${stroke}" stroke-width="1.5"/>`;
    } else if (piece.type === 'Q') {
        body = `<circle cx="9" cy="14" r="2.2" fill="${detail}" stroke="${stroke}" stroke-width="1.4"/>
                <circle cx="15.5" cy="10.5" r="2.2" fill="${detail}" stroke="${stroke}" stroke-width="1.4"/>
                <circle cx="22" cy="9" r="2.4" fill="${detail}" stroke="${stroke}" stroke-width="1.4"/>
                <circle cx="28.5" cy="10.5" r="2.2" fill="${detail}" stroke="${stroke}" stroke-width="1.4"/>
                <circle cx="35" cy="14" r="2.2" fill="${detail}" stroke="${stroke}" stroke-width="1.4"/>
                <path d="M10 16.5 L14.5 33 L29.5 33 L34 16.5 L27.5 23 L22 12 L16.5 23 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
                <rect x="9" y="34.5" width="26" height="4.2" rx="2" fill="${detail}" stroke="${stroke}" stroke-width="1.5"/>`;
    } else if (piece.type === 'K') {
        body = `<path d="M22 6 L22 13 M18.5 9.5 L25.5 9.5" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M13 33 C10 24, 12 16, 17 16 C19.5 16, 21 18, 22 20 C23 18, 24.5 16, 27 16 C32 16, 34 24, 31 33 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
                <rect x="9" y="34.5" width="26" height="4.2" rx="2" fill="${detail}" stroke="${stroke}" stroke-width="1.5"/>`;
    }

    return `<svg viewBox="0 0 44 44" class="chs-svg ${extraCls}" aria-hidden="true">${body}</svg>`;
}

function generateChess960Row() {
    const row = Array(8).fill(null);
    const evenCols = [0, 2, 4, 6];
    const oddCols = [1, 3, 5, 7];
    row[evenCols[Math.floor(Math.random() * 4)]] = 'B';
    row[oddCols[Math.floor(Math.random() * 4)]] = 'B';
    const empty1 = row.map((v, i) => v === null ? i : -1).filter(i => i >= 0);
    row[empty1[Math.floor(Math.random() * empty1.length)]] = 'Q';
    const empty2 = row.map((v, i) => v === null ? i : -1).filter(i => i >= 0);
    const n1 = empty2.splice(Math.floor(Math.random() * empty2.length), 1)[0];
    const n2 = empty2.splice(Math.floor(Math.random() * empty2.length), 1)[0];
    row[n1] = 'N';
    row[n2] = 'N';
    const rem = row.map((v, i) => v === null ? i : -1).filter(i => i >= 0);
    row[rem[0]] = 'R';
    row[rem[1]] = 'K';
    row[rem[2]] = 'R';
    return row;
}

function buildInitialChessBoard(is960 = false, noQueen = false) {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    const back = is960 ? generateChess960Row() : ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    let kCol = back.indexOf('K');
    let rLeft = back.indexOf('R');
    let rRight = back.lastIndexOf('R');

    for (let c = 0; c < 8; c++) {
        const t = (noQueen && back[c] === 'Q') ? null : back[c];
        if (t) {
            board[0][c] = { sym: 'O', type: t };
            board[7][c] = { sym: 'X', type: t };
        }
        board[1][c] = { sym: 'O', type: 'P' };
        board[6][c] = { sym: 'X', type: 'P' };
    }
    return { board, kCol, rLeft, rRight };
}

function cloneBoard(b) {
    return b.map(row => row.map(p => (p ? { sym: p.sym, type: p.type } : null)));
}

export function findChessKing(board, sym) {
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.sym === sym && p.type === 'K') return [r, c];
        }
    }
    return null;
}

export function isSquareAttacked(board, tr, tc, bySym) {
    // Pedoni nemici
    const pawnDir = bySym === 'X' ? -1 : 1; // X attacca salendo (da tr+1 verso tr), O scendendo (da tr-1 verso tr)
    const pr = tr - pawnDir;
    if (pr >= 0 && pr < 8) {
        for (const pc of [tc - 1, tc + 1]) {
            if (pc >= 0 && pc < 8) {
                const p = board[pr][pc];
                if (p && p.sym === bySym && p.type === 'P') return true;
            }
        }
    }
    // Cavalli
    const kJumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of kJumps) {
        const nr = tr + dr, nc = tc + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc];
            if (p && p.sym === bySym && p.type === 'N') return true;
        }
    }
    // Re adiacente
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = tr + dr, nc = tc + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                const p = board[nr][nc];
                if (p && p.sym === bySym && p.type === 'K') return true;
            }
        }
    }
    // Torri / Regine ortogonali
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
        let nr = tr + dr, nc = tc + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc];
            if (p) {
                if (p.sym === bySym && (p.type === 'R' || p.type === 'Q')) return true;
                break;
            }
            nr += dr; nc += dc;
        }
    }
    // Alfieri / Regine diagonali
    for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
        let nr = tr + dr, nc = tc + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc];
            if (p) {
                if (p.sym === bySym && (p.type === 'B' || p.type === 'Q')) return true;
                break;
            }
            nr += dr; nc += dc;
        }
    }
    return false;
}

export function isChessInCheck(board, sym) {
    const k = findChessKing(board, sym);
    if (!k) return false;
    return isSquareAttacked(board, k[0], k[1], sym === 'X' ? 'O' : 'X');
}

export function applyChessMoveOnState(st, mv) {
    const b = cloneBoard(st.board);
    const piece = b[mv.fr][mv.fc];
    const opp = piece.sym === 'X' ? 'O' : 'X';
    const castling = {
        X: { ...st.castling.X },
        O: { ...st.castling.O }
    };
    let captured = b[mv.tr][mv.tc] ? { ...b[mv.tr][mv.tc] } : null;
    let enPassant = null;

    if (mv.castle) {
        // Arrocco classico o Chess960: rimuovi Re e Torre e riposizionali sulle case finali standard!
        const row = mv.fr;
        const rookCol = mv.castle === 'K' ? st.rookCols.rRight : st.rookCols.rLeft;
        const targetKCol = mv.castle === 'K' ? 6 : 2;
        const targetRCol = mv.castle === 'K' ? 5 : 3;
        const rookPiece = b[row][rookCol];
        b[mv.fr][mv.fc] = null;
        b[row][rookCol] = null;
        b[row][targetKCol] = piece;
        b[row][targetRCol] = rookPiece;
        castling[piece.sym].k = false;
        castling[piece.sym].q = false;
    } else {
        b[mv.fr][mv.fc] = null;
        if (mv.ep) {
            captured = { ...b[mv.fr][mv.tc] };
            b[mv.fr][mv.tc] = null;
        }
        b[mv.tr][mv.tc] = mv.promo ? { sym: piece.sym, type: mv.promo } : piece;

        if (piece.type === 'P' && Math.abs(mv.tr - mv.fr) === 2) {
            enPassant = { r: (mv.fr + mv.tr) / 2, c: mv.fc };
        }
        if (piece.type === 'K') {
            castling[piece.sym].k = false;
            castling[piece.sym].q = false;
        }
        if (piece.type === 'R') {
            const homeR = piece.sym === 'X' ? 7 : 0;
            if (mv.fr === homeR && mv.fc === st.rookCols.rRight) castling[piece.sym].k = false;
            if (mv.fr === homeR && mv.fc === st.rookCols.rLeft) castling[piece.sym].q = false;
        }
    }

    // Se una torre avversaria sulla casa iniziale viene catturata, revoca il diritto d'arrocco
    if (captured && captured.type === 'R') {
        const oppHomeR = opp === 'X' ? 7 : 0;
        if (mv.tr === oppHomeR && mv.tc === st.rookCols.rRight) castling[opp].k = false;
        if (mv.tr === oppHomeR && mv.tc === st.rookCols.rLeft) castling[opp].q = false;
    }

    const halfMoveClock = (piece.type === 'P' || captured) ? 0 : (st.halfMoveClock || 0) + 1;
    return {
        board: b,
        castling,
        enPassant,
        rookCols: st.rookCols,
        halfMoveClock,
        captured
    };
}

export function getLegalChessMoves(st, sym) {
    const b = st.board;
    const opp = sym === 'X' ? 'O' : 'X';
    const pseudo = [];

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = b[r][c];
            if (!p || p.sym !== sym) continue;

            if (p.type === 'P') {
                const dir = sym === 'X' ? -1 : 1;
                const startR = sym === 'X' ? 6 : 1;
                const promoR = sym === 'X' ? 0 : 7;
                const nr = r + dir;
                if (nr >= 0 && nr < 8) {
                    if (!b[nr][c]) {
                        if (nr === promoR) {
                            ['Q', 'R', 'B', 'N'].forEach(pr => pseudo.push({ fr: r, fc: c, tr: nr, tc: c, promo: pr }));
                        } else {
                            pseudo.push({ fr: r, fc: c, tr: nr, tc: c });
                            const nr2 = r + dir * 2;
                            if (r === startR && !b[nr2][c]) {
                                pseudo.push({ fr: r, fc: c, tr: nr2, tc: c });
                            }
                        }
                    }
                    for (const dc of [-1, 1]) {
                        const nc = c + dc;
                        if (nc < 0 || nc >= 8) continue;
                        if (b[nr][nc] && b[nr][nc].sym === opp) {
                            if (nr === promoR) {
                                ['Q', 'R', 'B', 'N'].forEach(pr => pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, promo: pr, isCap: true }));
                            } else {
                                pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCap: true });
                            }
                        } else if (st.enPassant && st.enPassant.r === nr && st.enPassant.c === nc) {
                            pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, ep: true, isCap: true });
                        }
                    }
                }
            } else if (p.type === 'N') {
                for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
                    const nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && (!b[nr][nc] || b[nr][nc].sym === opp)) {
                        pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCap: !!b[nr][nc] });
                    }
                }
            } else if (p.type === 'B' || p.type === 'R' || p.type === 'Q') {
                const dirs = p.type === 'B'
                    ? [[-1,-1],[-1,1],[1,-1],[1,1]]
                    : (p.type === 'R' ? [[-1,0],[1,0],[0,-1],[0,1]] : [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]);
                for (const [dr, dc] of dirs) {
                    let nr = r + dr, nc = c + dc;
                    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                        if (!b[nr][nc]) {
                            pseudo.push({ fr: r, fc: c, tr: nr, tc: nc });
                        } else {
                            if (b[nr][nc].sym === opp) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCap: true });
                            break;
                        }
                        nr += dr; nc += dc;
                    }
                }
            } else if (p.type === 'K') {
                for (let dr = -1; dr <= 1; dr++) {
                    for (let dc = -1; dc <= 1; dc++) {
                        if (dr === 0 && dc === 0) continue;
                        const nr = r + dr, nc = c + dc;
                        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && (!b[nr][nc] || b[nr][nc].sym === opp)) {
                            pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCap: !!b[nr][nc] });
                        }
                    }
                }
                // Arrocco (supporta sia Standard che Chess960!)
                const homeR = sym === 'X' ? 7 : 0;
                if (r === homeR && !isChessInCheck(b, sym)) {
                    const tryCastle = (side, targetKCol, targetRCol, rookCol) => {
                        if (!st.castling[sym][side === 'K' ? 'k' : 'q']) return;
                        const rook = b[homeR][rookCol];
                        if (!rook || rook.sym !== sym || rook.type !== 'R') return;
                        // Tutte le case tra Re e targetKCol e tra Torre e targetRCol devono essere libere (esclusi Re/Torre stessi)
                        const minC = Math.min(c, targetKCol, rookCol, targetRCol);
                        const maxC = Math.max(c, targetKCol, rookCol, targetRCol);
                        for (let cc = minC; cc <= maxC; cc++) {
                            if (cc === c || cc === rookCol) continue;
                            if (b[homeR][cc]) return;
                        }
                        // Il Re non deve attraversare o finire in casa attaccata
                        const step = targetKCol >= c ? 1 : -1;
                        for (let cc = c; cc !== targetKCol + step; cc += step) {
                            if (cc !== c && isSquareAttacked(b, homeR, cc, opp)) return;
                        }
                        pseudo.push({ fr: homeR, fc: c, tr: homeR, tc: targetKCol, castle: side });
                    };
                    tryCastle('K', 6, 5, st.rookCols.rRight);
                    tryCastle('Q', 2, 3, st.rookCols.rLeft);
                }
            }
        }
    }

    return pseudo.filter(mv => {
        const nextSt = applyChessMoveOnState(st, mv);
        return !isChessInCheck(nextSt.board, sym);
    });
}

function hasInsufficientMaterial(board) {
    const pieces = { X: [], O: [] };
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.type !== 'K') pieces[p.sym].push({ type: p.type, color: (r + c) % 2 });
        }
    }
    const all = [...pieces.X, ...pieces.O];
    if (all.length === 0) return true; // K vs K
    if (all.length === 1 && (all[0].type === 'B' || all[0].type === 'N')) return true;
    if (pieces.X.length === 1 && pieces.O.length === 1 && pieces.X[0].type === 'B' && pieces.O[0].type === 'B' && pieces.X[0].color === pieces.O[0].color) {
        return true;
    }
    return false;
}

function positionKey(st, cp) {
    const rows = st.board.map(r => r.map(p => (p ? p.sym + p.type : '.')).join('')).join('/');
    const cStr = `${st.castling.X.k ? 1 : 0}${st.castling.X.q ? 1 : 0}${st.castling.O.k ? 1 : 0}${st.castling.O.q ? 1 : 0}`;
    const epStr = st.enPassant ? `${st.enPassant.r},${st.enPassant.c}` : '-';
    return `${rows}|${cp}|${cStr}|${epStr}`;
}

function formatChessSAN(st, mv, nextBoard, nextSym) {
    if (mv.castle === 'K') return 'O-O';
    if (mv.castle === 'Q') return 'O-O-O';
    const p = st.board[mv.fr][mv.fc];
    const dest = `${FILES[mv.tc]}${8 - mv.tr}`;
    const capMark = mv.isCap ? 'x' : '';
    const prefix = p.type === 'P' ? (mv.isCap ? FILES[mv.fc] : '') : p.type;
    const promo = mv.promo ? `=${mv.promo}` : '';
    const chk = isChessInCheck(nextBoard, nextSym) ? '+' : '';
    return `${prefix}${capMark}${dest}${promo}${chk}`;
}

export function initChess() {
    const is960 = !!ArcadeState.variants.chess960;
    const noQueen = !!ArcadeState.variants.noqueen;
    const { board, rLeft, rRight } = buildInitialChessBoard(is960, noQueen);

    const st = {
        board,
        castling: { X: { k: true, q: true }, O: { k: true, q: true } },
        enPassant: null,
        rookCols: { rLeft, rRight },
        halfMoveClock: 0,
        capturedBy: { X: [], O: [] }, // X ha catturato pezzi O, O ha catturato pezzi X
        selected: null,
        pendingPromo: null, // { fr, fc, tr, tc, isCap }
        lastMove: null,
        moveLog: [],
        coordLog: [],
        posCounts: {},
        hintMove: null,
        history: []
    };
    st.posCounts[positionKey(st, 'X')] = 1;
    ArcadeState.data = st;

    renderChess();
    updateChessHUD();
    scheduleChessTimer();
}

function scheduleChessTimer() {
    startArcTimer(20, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

function computeMaterialTotals(board) {
    let xM = 0, oM = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (!p) continue;
            if (p.sym === 'X') xM += PIECE_MAT[p.type] || 0;
            else oM += PIECE_MAT[p.type] || 0;
        }
    }
    return { xM, oM };
}

export function updateChessHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        const { xM, oM } = computeMaterialTotals(d.board);
        const diff = xM - oM;
        const inChk = isChessInCheck(d.board, cp);
        const tags = [];
        if (ArcadeState.variants.chess960) tags.push('960');
        if (ArcadeState.variants.noqueen) tags.push('No Regine');
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Bianco${diff > 0 ? ` +${diff}` : ''}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">Nero${diff < 0 ? ` +${-diff}` : ''}</span>
            ${inChk ? `<span class="px-2 py-1 rounded bg-red-600/25 border border-red-500 text-red-300 font-extrabold">SCACCO!</span>` : ''}
            ${tags.length ? `<span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">${tags.join('•')}</span>` : ''}
        `;
    }

    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }
}

function renderCapturedStrip(sym, pieces, adv) {
    const order = { Q: 5, R: 4, B: 3, N: 2, P: 1 };
    const sorted = [...pieces].sort((a, b) => (order[b] || 0) - (order[a] || 0));
    const capSym = sym === 'X' ? 'O' : 'X';
    const label = sym === 'X' ? 'Bianco (X)' : 'Nero (O)';
    const cls = sym === 'X' ? 'text-cyan-400' : 'text-fuchsia-400';
    return `
        <div class="chs-player-bar">
            <span class="text-[11px] font-extrabold ${cls} shrink-0">${label}</span>
            <div class="chs-cap-list">${sorted.map(t => `<span class="chs-cap-ico">${renderChessPieceSVG({ sym: capSym, type: t })}</span>`).join('')}</div>
            ${adv > 0 ? `<span class="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">+${adv}</span>` : ''}
        </div>
    `;
}

export function renderChess() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (footer) footer.innerHTML = '';

    const cp = ArcadeState.currentPlayer;
    const canAct = canArcadeHumanAct();
    const flipped = ArcadeState.mySymbol === 'O';
    const legalMoves = (canAct && ArcadeState.isActive) ? getLegalChessMoves(d, cp) : [];
    const selMoves = d.selected
        ? legalMoves.filter(m => m.fr === d.selected[0] && m.fc === d.selected[1])
        : [];
    const destMap = new Map();
    selMoves.forEach(m => destMap.set(`${m.tr}-${m.tc}`, m));

    const inChk = isChessInCheck(d.board, cp);
    const kingPos = inChk ? findChessKing(d.board, cp) : null;
    const { xM, oM } = computeMaterialTotals(d.board);

    const shell = document.createElement('div');
    shell.className = 'chs-shell';

    // Barra superiore (Nero O in vista normale, Bianco X se ruotata per O online)
    const topSym = flipped ? 'X' : 'O';
    const botSym = flipped ? 'O' : 'X';
    const topAdv = topSym === 'X' ? xM - oM : oM - xM;
    const botAdv = botSym === 'X' ? xM - oM : oM - xM;

    const topBar = document.createElement('div');
    topBar.innerHTML = renderCapturedStrip(topSym, d.capturedBy[topSym] || [], topAdv);
    shell.appendChild(topBar.firstElementChild);

    // Scacchiera 8×8 stile Chess.com
    const boardWrap = document.createElement('div');
    boardWrap.className = 'chs-board-wrap';

    const boardEl = document.createElement('div');
    boardEl.className = 'chs-board';

    for (let vr = 0; vr < 8; vr++) {
        for (let vc = 0; vc < 8; vc++) {
            const r = flipped ? 7 - vr : vr;
            const c = flipped ? 7 - vc : vc;
            const isLight = (r + c) % 2 === 0;
            const p = d.board[r][c];
            const isSel = d.selected && d.selected[0] === r && d.selected[1] === c;
            const isLast = d.lastMove && ((d.lastMove.fr === r && d.lastMove.fc === c) || (d.lastMove.tr === r && d.lastMove.tc === c));
            const targetMv = destMap.get(`${r}-${c}`);
            const isKingChk = kingPos && kingPos[0] === r && kingPos[1] === c;
            const isHint = d.hintMove && ((d.hintMove.fr === r && d.hintMove.fc === c) || (d.hintMove.tr === r && d.hintMove.tc === c));

            const sq = document.createElement('button');
            sq.type = 'button';
            sq.dataset.rc = `${r}-${c}`;
            sq.className = 'chs-sq '
                + (isLight ? 'chs-sq-light' : 'chs-sq-dark')
                + (isLast ? ' chs-sq-last' : '')
                + (isSel ? ' chs-sq-sel' : '')
                + (isKingChk ? ' chs-sq-check' : '')
                + (isHint ? ' ua-hint-pulse' : '');

            // Coordinate compatte stile Chess.com sul bordo sinistro e inferiore
            if (vc === 0) {
                const rk = document.createElement('span');
                rk.className = 'chs-coord chs-coord-rank';
                rk.textContent = String(8 - r);
                sq.appendChild(rk);
            }
            if (vr === 7) {
                const fl = document.createElement('span');
                fl.className = 'chs-coord chs-coord-file';
                fl.textContent = FILES[c];
                sq.appendChild(fl);
            }

            if (p) {
                const pieceWrap = document.createElement('span');
                pieceWrap.className = 'chs-piece-wrap';
                pieceWrap.innerHTML = renderChessPieceSVG(p);
                sq.appendChild(pieceWrap);
            }

            if (targetMv) {
                const ind = document.createElement('span');
                ind.className = targetMv.isCap ? 'chs-cap-ring' : 'chs-move-dot';
                sq.appendChild(ind);
            }

            if (canAct && ArcadeState.isActive && !d.pendingPromo) {
                sq.onclick = () => handleChessSquareClick(r, c);
            } else {
                sq.disabled = true;
            }
            boardEl.appendChild(sq);
        }
    }
    boardWrap.appendChild(boardEl);

    // Modale inline Promozione Pedone (stile Chess.com!)
    if (d.pendingPromo && canAct) {
        const promoOverlay = document.createElement('div');
        promoOverlay.className = 'chs-promo-overlay';
        const sym = cp;
        promoOverlay.innerHTML = `
            <div class="chs-promo-box">
                <div class="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 mb-2">Promuovi Pedone</div>
                <div class="grid grid-cols-4 gap-2">
                    ${['Q', 'R', 'B', 'N'].map(t => `
                        <button type="button" onclick="chsPickPromotion('${t}')" class="chs-promo-btn" title="${t}">
                            ${renderChessPieceSVG({ sym, type: t })}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        boardWrap.appendChild(promoOverlay);
    }

    shell.appendChild(boardWrap);

    // Barra inferiore (Bianco X in vista normale)
    const botBar = document.createElement('div');
    botBar.innerHTML = renderCapturedStrip(botSym, d.capturedBy[botSym] || [], botAdv);
    shell.appendChild(botBar.firstElementChild);

    // Registro mosse compatto fisso (sempre presente con altezza costante per zero spostamenti della scacchiera!)
    const logBar = document.createElement('div');
    logBar.className = 'chs-log-bar';
    if (d.moveLog && d.moveLog.length > 0) {
        const pairs = [];
        for (let i = 0; i < d.moveLog.length; i += 2) {
            const n = Math.floor(i / 2) + 1;
            pairs.push(`${n}. ${d.moveLog[i]}${d.moveLog[i + 1] ? ` ${d.moveLog[i + 1]}` : ''}`);
        }
        logBar.textContent = pairs.slice(-4).join('  •  ');
    } else {
        logBar.innerHTML = '<span style="opacity:0.32">—</span>';
    }
    shell.appendChild(logBar);

    wrap.appendChild(shell);

    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        const fromSq = boardEl.querySelector(`[data-rc="${a.fr}-${a.fc}"]`);
        const toSq = boardEl.querySelector(`[data-rc="${a.tr}-${a.tc}"]`);
        const pieceEl = toSq ? toSq.querySelector('.chs-piece-wrap') : null;
        let flightMs = 0;
        if (pieceEl) {
            flightMs = flyPiece3D(fromSq, pieceEl, { isJump: a.isJump, hostCell: toSq }) || 0;
        }
        if (a.rookFlight) {
            const rf = boardEl.querySelector(`[data-rc="${a.rookFlight.fr}-${a.rookFlight.fc}"]`);
            const rt = boardEl.querySelector(`[data-rc="${a.rookFlight.tr}-${a.rookFlight.tc}"]`);
            const rp = rt ? rt.querySelector('.chs-piece-wrap') : null;
            if (rp) flyPiece3D(rf, rp, { isJump: true, hostCell: rt });
        }
        if (a.capRc) {
            const capSq = boardEl.querySelector(`[data-rc="${a.capRc[0]}-${a.capRc[1]}"]`);
            if (capSq) spawnCaptureBurst3D(capSq, a.capGhost || '', a.capAccent || '#22d3ee', Math.round(flightMs * 0.56));
        }
    }
}

export function chsPickPromotion(type) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (!d.pendingPromo) return;
    const { fr, fc, tr, tc, isCap } = d.pendingPromo;
    d.pendingPromo = null;
    executeChessMove({ fr, fc, tr, tc, isCap, promo: type });
}

export function handleChessSquareClick(r, c) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.pendingPromo) return;
    const cp = ArcadeState.currentPlayer;
    const legalMoves = getLegalChessMoves(d, cp);

    if (d.selected) {
        const [sr, sc] = d.selected;
        if (sr === r && sc === c) {
            d.selected = null;
            renderChess();
            return;
        }
        const candidates = legalMoves.filter(m => m.fr === sr && m.fc === sc && m.tr === r && m.tc === c);
        if (candidates.length > 0) {
            if (candidates.length > 1 || candidates[0].promo) {
                d.pendingPromo = { fr: sr, fc: sc, tr: r, tc: c, isCap: !!candidates[0].isCap };
                d.selected = null;
                playSound('pop');
                renderChess();
                return;
            }
            if (ArcadeState.mode !== 'online') {
                saveChessUndoSnap();
            }
            d.selected = null;
            d.hintMove = null;
            executeChessMove(candidates[0]);
            return;
        }
    }

    const clickedPiece = d.board[r][c];
    if (clickedPiece && clickedPiece.sym === cp) {
        const hasMoves = legalMoves.some(m => m.fr === r && m.fc === c);
        d.selected = [r, c];
        playSound(hasMoves ? 'pop' : 'error');
        renderChess();
    } else {
        if (d.selected) {
            d.selected = null;
            playSound('error');
            renderChess();
        }
    }
}

function saveChessUndoSnap() {
    const d = ArcadeState.data;
    d.history.push({
        board: cloneBoard(d.board),
        castling: { X: { ...d.castling.X }, O: { ...d.castling.O } },
        enPassant: d.enPassant ? { ...d.enPassant } : null,
        halfMoveClock: d.halfMoveClock,
        capturedBy: { X: [...d.capturedBy.X], O: [...d.capturedBy.O] },
        lastMove: d.lastMove ? { ...d.lastMove } : null,
        moveLog: [...d.moveLog],
        coordLog: [...(d.coordLog || [])],
        posCounts: { ...d.posCounts },
        cp: ArcadeState.currentPlayer
    });
    if (d.history.length > 20) d.history.shift();
}

export function executeChessMove(mv) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    const opp = mover === 'X' ? 'O' : 'X';

    const movingPiece = d.board[mv.fr]?.[mv.fc];
    const capRc = mv.ep ? [mv.fr, mv.tc] : (mv.isCap ? [mv.tr, mv.tc] : null);
    const capPiece = capRc ? d.board[capRc[0]]?.[capRc[1]] : null;
    d._anim3d = {
        fr: mv.fr,
        fc: mv.fc,
        tr: mv.tr,
        tc: mv.tc,
        isJump: movingPiece?.type === 'N' || !!mv.castle,
        capRc,
        capGhost: capPiece ? renderChessPieceSVG(capPiece) : '',
        capAccent: mover === 'X' ? '#22d3ee' : '#e879f9',
        rookFlight: mv.castle
            ? {
                fr: mv.fr,
                fc: mv.castle === 'K' ? (d.rookCols?.rRight ?? 7) : (d.rookCols?.rLeft ?? 0),
                tr: mv.fr,
                tc: mv.castle === 'K' ? 5 : 3
            }
            : null
    };

    if (mv.promo && ArcadeState.mode !== 'online' && d.history.length === 0) {
        // Undo già salvato prima o per promozione
    }

    const res = applyChessMoveOnState(d, mv);
    const san = formatChessSAN(d, mv, res.board, opp);

    d.board = res.board;
    d.castling = res.castling;
    d.enPassant = res.enPassant;
    d.halfMoveClock = res.halfMoveClock;
    if (res.captured) {
        d.capturedBy[mover].push(res.captured.type);
    }
    d.lastMove = { fr: mv.fr, fc: mv.fc, tr: mv.tr, tc: mv.tc };
    d.moveLog.push(san);
    if (!Array.isArray(d.coordLog)) d.coordLog = [];
    d.coordLog.push(`${mv.fr}${mv.fc}${mv.tr}${mv.tc}`);

    const key = positionKey(d, opp);
    d.posCounts[key] = (d.posCounts[key] || 0) + 1;

    const oppMoves = getLegalChessMoves(d, opp);
    const oppInCheck = isChessInCheck(d.board, opp);

    if (oppInCheck && oppMoves.length > 0) {
        playSound('check');
        triggerVibe(28);
        showFloatingScoreBadge('⚔️ SCACCO!', mover === 'X' ? 'cyan' : 'fuchsia');
    } else if (oppMoves.length > 0) {
        if (res.captured) {
            playSound('capture');
            triggerVibe(22);
        } else if (mv.castle) {
            playSound('wall');
            triggerVibe(18);
        } else {
            playSound('move-x');
            triggerVibe(12);
        }
    }

    // 1. Scacco Matto o Stallo
    if (oppMoves.length === 0) {
        renderChess();
        updateChessHUD();
        if (oppInCheck) {
            finishArcadeGame(
                mover,
                `SCACCO MATTO!`,
                `${mover === 'X' ? 'Bianco (X)' : 'Nero (O)'} vince per Scacco Matto (${san})!`,
                `Vittorie Scacchi: ${(appStats.arcade.chess?.wins || 0) + (mover === (ArcadeState.mySymbol || 'X') ? 1 : 0)}`
            );
        } else {
            finishArcadeGame('D', 'PATTA (STALLO)!', `${opp === 'X' ? 'Bianco' : 'Nero'} non ha mosse legali ma non è sotto scacco.`);
        }
        return;
    }

    // 2. Patta automatica FIDE: Materiale insufficiente / 50 mosse / Triplice ripetizione
    if (hasInsufficientMaterial(d.board)) {
        renderChess(); updateChessHUD();
        finishArcadeGame('D', 'PATTA!', 'Materiale insufficiente per dare Scacco Matto.');
        return;
    }
    if (d.halfMoveClock >= 100) {
        renderChess(); updateChessHUD();
        finishArcadeGame('D', 'PATTA (50 MOSSE)!', '50 mosse consecutive senza spinte di pedone né catture.');
        return;
    }
    if (d.posCounts[key] >= 3) {
        renderChess(); updateChessHUD();
        finishArcadeGame('D', 'PATTA (3× RIPETIZIONE)!', 'La stessa posizione si è ripetuta 3 volte.');
        return;
    }

    // In modalità Puzzle: se l'obiettivo era matto in N mosse, check automatica già sopra; se finiscono mosse lo gestisce onArcadeAfterMove
    ArcadeState.currentPlayer = opp;
    renderChess();
    updateChessHUD();

    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    scheduleChessTimer();

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        scheduleChessAI();
    }
}

// =========================================================================
// INTELLIGENZA ARTIFICIALE SCACCHI (Alpha-Beta + PST + MVV-LVA)
// =========================================================================
function evaluateChessState(st) {
    let score = 0; // Positivo = vantaggio O (Nero), Negativo = vantaggio X (Bianco)
    const b = st.board;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = b[r][c];
            if (!p) continue;
            const base = PIECE_VAL[p.type] || 0;
            const pstRow = p.sym === 'X' ? r : 7 - r;
            const posBonus = PST[p.type] ? PST[p.type][pstRow][c] : 0;
            const val = base + posBonus;
            score += p.sym === 'O' ? val : -val;
        }
    }
    return score;
}

function orderMoves(st, moves) {
    return moves.sort((a, b) => {
        const va = (a.promo ? 800 : 0) + (a.isCap ? (PIECE_VAL[st.board[a.tr][a.tc]?.type || 'P'] || 100) * 10 - (PIECE_VAL[st.board[a.fr][a.fc]?.type] || 100) : 0);
        const vb = (b.promo ? 800 : 0) + (b.isCap ? (PIECE_VAL[st.board[b.tr][b.tc]?.type || 'P'] || 100) * 10 - (PIECE_VAL[st.board[b.fr][b.fc]?.type] || 100) : 0);
        return vb - va;
    });
}

function alphabeta(st, depth, alpha, beta, maximizingO) {
    const sym = maximizingO ? 'O' : 'X';
    const moves = getLegalChessMoves(st, sym);
    if (moves.length === 0) {
        if (isChessInCheck(st.board, sym)) {
            return maximizingO ? (-90000 - depth * 100) : (90000 + depth * 100);
        }
        return 0;
    }
    if (depth === 0) return evaluateChessState(st);

    orderMoves(st, moves);
    if (maximizingO) {
        let best = -Infinity;
        for (const mv of moves) {
            const nst = applyChessMoveOnState(st, mv);
            const val = alphabeta(nst, depth - 1, alpha, beta, false);
            if (val > best) best = val;
            if (best > alpha) alpha = best;
            if (beta <= alpha) break;
        }
        return best;
    } else {
        let best = Infinity;
        for (const mv of moves) {
            const nst = applyChessMoveOnState(st, mv);
            const val = alphabeta(nst, depth - 1, alpha, beta, true);
            if (val < best) best = val;
            if (best < beta) beta = best;
            if (beta <= alpha) break;
        }
        return best;
    }
}

// Repertorio reale di aperture FIDE (coordinate 'fr fc tr tc') per varietà immediata stile Chess.com
const CHESS_OPENING_BOOK = {
    '': ['6444', '6343', '7655', '6242'], // Bianco: 1.e4, 1.d4, 1.Nf3, 1.c4
    '6444': ['1232', '1434', '1424', '1222', '1333'], // vs 1.e4: Siciliana c5, Aperta e5, Francese e6, Caro-Kann c6, Scandinava d5
    '6343': ['0625', '1333', '1222', '1424', '1626'], // vs 1.d4: Indiana Nf6, d5, Slava c6, e6, Moderna g6
    '7655': ['1333', '0625', '1232', '1424'], // vs 1.Nf3
    '6242': ['1434', '0625', '1232', '1424'], // vs 1.c4 (Inglese)
    '6444,1232,7655': ['1323', '0122', '1424'], // Siciliana 2.Nf3 -> d6 (Najdorf/Dragone), Nc6, e6 (Taimanov)
    '6444,1232,7152': ['0122', '1424', '1323'], // Siciliana Chiusa 2.Nc3
    '6444,1434,7655': ['0122', '0625', '1323'], // 1.e4 e5 2.Nf3 -> Nc6, Petrov Nf6, Philidor d6
    '6444,1434,7655,0122,7542': ['0532', '0625'], // Italiana -> Bc5 (Giuoco Piano) o Nf6 (Due Cavalli)
    '6444,1434,7655,0122,7531': ['1020', '0625', '0532'], // Spagnola -> a6 (Morphy), Nf6 (Berlinese), Bc5
    '6444,1424,6343': ['1333'], // Francese 2.d4 d5
    '6444,1222,6343': ['1333'], // Caro-Kann 2.d4 d5
    '6343,1333,6242': ['1424', '1222', '1342'], // Gambetto di Donna -> e6, Slava c6, Accettato dxc4
    '6343,0625,6242': ['1424', '1626', '1222'] // 1.d4 Nf6 2.c4 -> Nimzo/Ovest-Ind e6, Est-Ind g6, Slava c6
};

function pickChessBookMove(d, moves, forSym) {
    if (ArcadeState.variants?.chess960 || ArcadeState.variants?.noqueen) return null;
    if (isChessInCheck(d.board, forSym)) return null;
    const log = d.coordLog || [];
    if (log.length > 5) return null;
    const key = log.join(',');
    const codes = CHESS_OPENING_BOOK[key];
    if (!codes) return null;
    const matching = [];
    for (const code of codes) {
        const fr = Number(code[0]), fc = Number(code[1]), tr = Number(code[2]), tc = Number(code[3]);
        const found = moves.find(m => m.fr === fr && m.fc === fc && m.tr === tr && m.tc === tc && !m.promo);
        if (found) matching.push(found);
    }
    if (matching.length === 0) return null;
    return rotateBotBookChoice(`book:${key}`, matching);
}

export function computeChessAIMove(forSym = 'O', forceHard = false) {
    const d = ArcadeState.data;
    const moves = getLegalChessMoves(d, forSym);
    if (moves.length === 0) return null;
    const diff = forceHard ? 'hard' : ArcadeState.diff;

    if (diff === 'easy' && Math.random() < 0.45) {
        return moves[Math.floor(Math.random() * moves.length)];
    }

    // Libro d'apertura FIDE per Media ed Esperto: aperture reali sempre diverse tra una partita e l'altra!
    if (diff !== 'easy' && !forceHard) {
        const bookMv = pickChessBookMove(d, moves, forSym);
        if (bookMv) {
            d._lastBotWasBook = true;
            return bookMv;
        }
    }
    d._lastBotWasBook = false;

    const depth = diff === 'easy' ? 1 : (diff === 'medium' ? 2 : 3);
    const maxO = forSym === 'O';
    for (let i = moves.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [moves[i], moves[j]] = [moves[j], moves[i]];
    }
    orderMoves(d, moves);

    const ply = (d.coordLog || d.moveLog || []).length;
    const styleAggr = ArcadeState.botStyle?.aggr || 0;
    const stylePos = ArcadeState.botStyle?.pos || 0;
    const scored = moves.map(mv => {
        const nst = applyChessMoveOnState(d, mv);
        const val = alphabeta(nst, depth - 1, -Infinity, Infinity, !maxO);
        let s = maxO ? val : -val;
        if (Math.abs(s) < 8500) {
            const pieceObj = d.board[mv.fr]?.[mv.fc];
            const moverPiece = (pieceObj && typeof pieceObj.type === 'string') ? pieceObj.type : '';
            if (mv.castle) s += 26 + stylePos * 14;
            if (ply < 12) {
                if (moverPiece === 'N' || moverPiece === 'B') s += 12 + stylePos * 16;
                if (moverPiece === 'P' && mv.tc >= 2 && mv.tc <= 5) s += styleAggr * 15;
                if (moverPiece === 'Q' && ply < 8 && !mv.isCap) s -= 18; // Evita uscite premature della Regina
                s += (Math.random() - 0.5) * 32;
            } else {
                if (mv.isCap) s += styleAggr * 16;
                if (moverPiece === 'R' && (mv.tc === 3 || mv.tc === 4)) s += stylePos * 12;
                s += (Math.random() - 0.5) * 20;
            }
        }
        return { move: mv, score: s };
    });
    return pickVariedBestMove(scored, diff, 58, 9000);
}

export function scheduleChessAI() {
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.isThinking = true;
    const d = ArcadeState.data || {};
    const ply = (d.coordLog || d.moveLog || []).length;
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    const inChk = d.board ? isChessInCheck(d.board, aiSym) : false;
    const delay = ply < 5 ? getBotThinkDelayMs('fast') : getBotThinkDelayMs(inChk || ply > 14 ? 'deep' : 'normal');
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'chess' || ArcadeState.currentPlayer !== aiSym) return;
        const mv = computeChessAIMove(aiSym, false);
        if (mv) executeChessMove(mv);
    }, delay);
}

registerGame('chess', {
    init: initChess,
    render: renderChess,
    updateHUD: updateChessHUD,
    scheduleAI: scheduleChessAI,
    aiOpeningMove() {
        updateChessHUD();
        renderChess();
        scheduleChessAI();
    },
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.castling = snap.castling;
        d.enPassant = snap.enPassant;
        d.halfMoveClock = snap.halfMoveClock;
        d.capturedBy = snap.capturedBy;
        d.lastMove = snap.lastMove;
        d.moveLog = snap.moveLog;
        d.coordLog = snap.coordLog || [];
        d.posCounts = snap.posCounts;
        d.selected = null;
        d.pendingPromo = null;
        d.hintMove = null;
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderChess();
        updateChessHUD();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            board: d.board,
            castling: d.castling,
            enPassant: d.enPassant,
            rookCols: d.rookCols,
            halfMoveClock: d.halfMoveClock,
            capturedBy: d.capturedBy,
            lastMove: d.lastMove,
            moveLog: d.moveLog || [],
            coordLog: d.coordLog || [],
            posCounts: d.posCounts || {}
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        const prevLast = d.lastMove;
        d.board = s.board;
        d.castling = s.castling || { X: { k: false, q: false }, O: { k: false, q: false } };
        d.enPassant = s.enPassant || null;
        d.rookCols = s.rookCols || { rLeft: 0, rRight: 7 };
        d.halfMoveClock = s.halfMoveClock || 0;
        d.capturedBy = s.capturedBy || { X: [], O: [] };
        d.lastMove = s.lastMove || null;
        if (d.lastMove && (!prevLast || prevLast.fr !== d.lastMove.fr || prevLast.fc !== d.lastMove.fc || prevLast.tr !== d.lastMove.tr || prevLast.tc !== d.lastMove.tc)) {
            const pNow = d.board?.[d.lastMove.tr]?.[d.lastMove.tc];
            d._anim3d = {
                fr: d.lastMove.fr,
                fc: d.lastMove.fc,
                tr: d.lastMove.tr,
                tc: d.lastMove.tc,
                isJump: pNow?.type === 'N'
            };
        }
        d.moveLog = s.moveLog || [];
        d.coordLog = s.coordLog || [];
        d.posCounts = s.posCounts || {};
        d.selected = null;
        d.pendingPromo = null;
        d.hintMove = null;
        renderChess();
        updateChessHUD();
    }
});
