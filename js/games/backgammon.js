// =========================================================================
// ULTIMATE ARCADE — BACKGAMMON NEON (REGOLE UFFICIALI WBGF COMPLETE)
// - Apertura ufficiale (1 dado a testa, il più alto inizia usando entrambi)
// - Obbligo di giocare il massimo numero di dadi possibili (e il dado più alto se solo 1)
// - Barra obbligatoria, Cattura Blot, Bear-Off ufficiale, Annulla nel turno
// - Riconoscimento Vittoria Semplice, GAMMON (×2) e BACKGAMMON (×3)
// =========================================================================
import { ArcadeState, AppCallbacks, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, pickVariedBestMove
} from '../core/arcade-engine.js';
import { flyPiece3D, spawnCaptureBurst3D, tumbleDice3D } from '../core/anim3d.js';

// Convenzione board[0..23]:
// valore > 0 = pedine X (muove 24 -> 1, cioè indice 23 -> 0; Casa = 5..0; Bear-off < 0)
// valore < 0 = pedine O (muove 1 -> 24, cioè indice 0 -> 23; Casa = 18..23; Bear-off > 23)
function initialBackgammonPoints() {
    const pts = new Array(24).fill(0);
    pts[23] = 2; pts[12] = 5; pts[7] = 3; pts[5] = 5;
    pts[0] = -2; pts[11] = -5; pts[16] = -3; pts[18] = -5;
    return pts;
}

function canBearOff(points, bar, sym) {
    if (bar[sym] > 0) return false;
    if (sym === 'X') {
        for (let i = 6; i < 24; i++) if (points[i] > 0) return false;
        return true;
    }
    for (let i = 0; i < 18; i++) if (points[i] < 0) return false;
    return true;
}

function isPointOpen(points, idx, sym) {
    if (idx < 0 || idx > 23) return false;
    return sym === 'X' ? points[idx] >= -1 : points[idx] <= 1;
}

function getRawSingleMoves(points, bar, sym, die) {
    const moves = [];
    const dir = sym === 'X' ? -1 : 1;

    if (bar[sym] > 0) {
        const target = sym === 'X' ? (24 - die) : (die - 1);
        if (isPointOpen(points, target, sym)) {
            moves.push({ from: 'bar', to: target, die });
        }
        return moves;
    }

    const bearing = canBearOff(points, bar, sym);
    for (let i = 0; i < 24; i++) {
        const own = sym === 'X' ? points[i] > 0 : points[i] < 0;
        if (!own) continue;
        const dest = i + dir * die;
        if (dest >= 0 && dest <= 23) {
            if (isPointOpen(points, dest, sym)) {
                moves.push({ from: i, to: dest, die });
            }
        } else if (bearing) {
            if (sym === 'X') {
                if (dest === -1) {
                    moves.push({ from: i, to: 'off', die });
                } else if (dest < -1) {
                    let hasFurther = false;
                    for (let h = i + 1; h <= 5; h++) if (points[h] > 0) hasFurther = true;
                    if (!hasFurther) moves.push({ from: i, to: 'off', die });
                }
            } else {
                if (dest === 24) {
                    moves.push({ from: i, to: 'off', die });
                } else if (dest > 24) {
                    let hasFurther = false;
                    for (let h = i - 1; h >= 18; h--) if (points[h] < 0) hasFurther = true;
                    if (!hasFurther) moves.push({ from: i, to: 'off', die });
                }
            }
        }
    }
    return moves;
}

function applySingleMoveClone(pointsIn, barIn, offIn, sym, move) {
    const points = pointsIn.slice();
    const bar = { X: barIn.X, O: barIn.O };
    const off = { X: offIn.X, O: offIn.O };
    const opp = sym === 'X' ? 'O' : 'X';
    const sign = sym === 'X' ? 1 : -1;
    let hit = false;

    if (move.from === 'bar') bar[sym]--;
    else points[move.from] -= sign;

    if (move.to === 'off') {
        off[sym]++;
    } else {
        if ((sym === 'X' && points[move.to] === -1) || (sym === 'O' && points[move.to] === 1)) {
            points[move.to] = 0;
            bar[opp]++;
            hit = true;
        }
        points[move.to] += sign;
    }
    return { points, bar, off, hit };
}

// Regola Ufficiale WBGF:
// 1. Bisogna giocare il MASSIMO numero di dadi legalmente giocabili nel turno.
// 2. Se si può giocare solo 1 dei 2 dadi (e non entrambi), è OBBLIGATORIO giocare il dado più alto.
function computeOfficialTurnSequences(points, bar, off, sym, diceLeft) {
    const sequences = [];
    const seenStates = new Set();

    function dfs(pts, b, o, rem, seq) {
        if (rem.length === 0 || o[sym] >= 15) {
            sequences.push({ seq, points: pts, bar: b, off: o });
            return;
        }
        const uniqDice = [...new Set(rem)];
        let anyChild = false;
        for (const die of uniqDice) {
            const raw = getRawSingleMoves(pts, b, sym, die);
            for (const mv of raw) {
                anyChild = true;
                const next = applySingleMoveClone(pts, b, o, sym, mv);
                const nextRem = rem.slice();
                nextRem.splice(nextRem.indexOf(die), 1);
                const key = `${next.points.join(',')}|${next.bar.X},${next.bar.O}|${nextRem.join(',')}`;
                if (nextRem.length > 0 && seenStates.has(key)) continue;
                if (nextRem.length > 0) seenStates.add(key);
                dfs(next.points, next.bar, next.off, nextRem, [...seq, mv]);
            }
        }
        if (!anyChild) {
            sequences.push({ seq, points: pts, bar: b, off: o });
        }
    }

    dfs(points, bar, off, diceLeft, []);
    if (!sequences.length) return [];

    const maxLen = Math.max(...sequences.map(s => s.seq.length));
    if (maxLen === 0) return [];
    let filtered = sequences.filter(s => s.seq.length === maxLen);

    // Regola del dado più alto se solo 1 dado su 2 diversi è giocabile
    if (maxLen === 1 && diceLeft.length === 2 && diceLeft[0] !== diceLeft[1]) {
        const maxDie = Math.max(...filtered.map(s => s.seq[0].die));
        filtered = filtered.filter(s => s.seq[0].die === maxDie);
    }
    return filtered;
}

function getOfficialLegalFirstMoves(points, bar, off, sym, diceLeft) {
    const seqs = computeOfficialTurnSequences(points, bar, off, sym, diceLeft);
    const seen = new Set();
    const firstMoves = [];
    for (const s of seqs) {
        const m = s.seq[0];
        const k = `${m.from}->${m.to}:${m.die}`;
        if (!seen.has(k)) {
            seen.add(k);
            firstMoves.push(m);
        }
    }
    return firstMoves;
}

function getCombinedCheckerPaths(points, bar, off, sym, diceLeft, fromPt) {
    const map = new Map();
    if (fromPt === null || fromPt === undefined || diceLeft.length < 2) return map;
    const seqs = computeOfficialTurnSequences(points, bar, off, sym, diceLeft);
    for (const s of seqs) {
        let cur = fromPt;
        const path = [];
        for (const step of s.seq) {
            if (step.from !== cur || cur === 'off') break;
            path.push(step);
            cur = step.to;
            if (path.length >= 2) {
                const prev = map.get(cur);
                if (!prev || path.length < prev.length) {
                    map.set(cur, path.slice());
                }
            }
        }
    }
    return map;
}

function getVictoryType(points, bar, off, winner) {
    const opp = winner === 'X' ? 'O' : 'X';
    if (off[opp] > 0) return { label: 'Vittoria', mult: 1 };
    let oppInWinnerHome = bar[opp] > 0;
    if (!oppInWinnerHome) {
        if (winner === 'X') {
            for (let i = 0; i <= 5; i++) if (points[i] < 0) oppInWinnerHome = true;
        } else {
            for (let i = 18; i <= 23; i++) if (points[i] > 0) oppInWinnerHome = true;
        }
    }
    if (oppInWinnerHome) return { label: 'BACKGAMMON (×3)!', mult: 3 };
    return { label: 'GAMMON (×2)!', mult: 2 };
}

export function initBackgammon() {
    // Regola Ufficiale Apertura: 1 dado a testa finché uno è più alto; il vincitore inizia con entrambi i dadi!
    let dX = 1, dO = 1;
    while (dX === dO) {
        dX = 1 + Math.floor(Math.random() * 6);
        dO = 1 + Math.floor(Math.random() * 6);
    }
    let opener = dX > dO ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.pcStartsFirst && opener !== 'X') {
        [dX, dO] = [dO, dX];
        opener = 'X';
    }

    ArcadeState.data = {
        points: initialBackgammonPoints(),
        bar: { X: 0, O: 0 },
        off: { X: 0, O: 0 },
        dice: [dX, dO],
        diceLeft: [dX, dO],
        rolled: true,
        selected: null,
        lastDest: null,
        justRolled: true,
        turnUndoStack: []
    };
    ArcadeState.currentPlayer = opener;
    showArcToast(`🎲 Apertura ufficiale: X=${dX}, O=${dO} → inizia ${opener} con ${dX} e ${dO}!`);

    updateBackgammonHUD();
    renderBackgammon();
    scheduleBackgammonTimer();
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym) {
        scheduleBackgammonAI(true);
    }
}

function scheduleBackgammonTimer() {
    startArcTimer(20, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

export function updateBackgammonHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X Fuori: ${d.off.X}/15</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O Fuori: ${d.off.O}/15</span>
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canUndo = d.turnUndoStack && d.turnUndoStack.length > 0 && canArcadeHumanAct();
        undoBtn.classList.toggle('hidden', !canUndo);
    }
}

export function renderBackgammon() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;
    wrap.innerHTML = '';
    footer.innerHTML = '';

    const canAct = canArcadeHumanAct();
    const cp = ArcadeState.currentPlayer;
    const legal = (canAct && d.rolled) ? getOfficialLegalFirstMoves(d.points, d.bar, d.off, cp, d.diceLeft) : [];
    const movableFrom = new Set(legal.map(m => m.from));
    const targetsForSel = d.selected !== null ? legal.filter(m => m.from === d.selected) : [];
    const combinedForSel = (canAct && d.rolled && d.selected !== null)
        ? getCombinedCheckerPaths(d.points, d.bar, d.off, cp, d.diceLeft, d.selected)
        : new Map();
    const targetPts = new Set([...targetsForSel.map(m => m.to), ...combinedForSel.keys()]);

    const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
    const aiSym = mySym === 'O' ? 'X' : 'O';
    const oppBar = document.createElement('div');
    oppBar.className = 'bg-opp-dice-bar';
    const oppLbl = ArcadeState.mode === 'pc' ? `Dadi Bot (${aiSym}):` : `Dadi ${aiSym}:`;
    if (d.oppRoll && Array.isArray(d.oppRoll.dice) && d.oppRoll.dice.length > 0) {
        const oppDiceHTML = d.oppRoll.dice.map((v, i) => {
            const used = !!(d.oppRoll.used && d.oppRoll.used[i]);
            return `<span class="bg-die-chip bg-die-opp${d.oppJustRolled ? ' bg-die-roll' : ''}${used ? ' bg-die-used' : ''}">${v}</span>`;
        }).join('');
        oppBar.innerHTML = `<span class="text-[11px] font-bold ${aiSym === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'}">${oppLbl}</span><div class="flex items-center gap-1.5">${oppDiceHTML}</div>`;
    } else {
        oppBar.innerHTML = `<span class="text-[11px] font-bold ${aiSym === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'} opacity-60">${oppLbl} —</span>`;
    }
    wrap.appendChild(oppBar);
    const shouldTumbleOpp = !!d.oppJustRolled;
    const shouldTumbleSelf = !!d.justRolled && cp !== aiSym;
    d.oppJustRolled = false;

    const board = document.createElement('div');
    board.className = 'bg-board';

    const makePointEl = (ptIdx, isTop) => {
        const cell = document.createElement('div');
        cell.dataset.pt = String(ptIdx);
        const val = d.points[ptIdx];
        const isSel = d.selected === ptIdx;
        const isTarget = targetPts.has(ptIdx);
        const isMovable = movableFrom.has(ptIdx);
        const isHomeX = ptIdx <= 5;
        const isHomeO = ptIdx >= 18;

        cell.className = `bg-point ${isTop ? 'bg-point-top' : 'bg-point-bot'} ${ptIdx % 2 === 0 ? 'bg-tri-a' : 'bg-tri-b'}${isHomeX ? ' bg-home-x' : ''}${isHomeO ? ' bg-home-o' : ''}${isSel ? ' bg-selected' : ''}${isTarget ? ' bg-target' : ''}${isMovable ? ' bg-movable' : ''}`;

        const numTag = document.createElement('span');
        numTag.className = 'bg-pt-num';
        numTag.innerHTML = `<span class="bg-pt-num-x">${ptIdx + 1}</span><span class="bg-pt-num-o">${24 - ptIdx}</span>`;
        cell.appendChild(numTag);

        const absC = Math.abs(val);
        const isX = val > 0;
        const shown = Math.min(absC, 5);
        for (let k = 0; k < shown; k++) {
            const disc = document.createElement('div');
            disc.className = `bg-checker ${isX ? 'bg-checker-x' : 'bg-checker-o'}`;
            if (k === shown - 1 && absC > 5) disc.textContent = `${absC}`;
            cell.appendChild(disc);
        }

        if (canAct && d.rolled && (isTarget || isMovable || isSel)) {
            cell.onclick = () => handleBackgammonPointClick(ptIdx);
        }
        return cell;
    };

    // Riga superiore: 13..18 | BAR O | 19..24 (Casa O)
    for (let i = 12; i <= 17; i++) board.appendChild(makePointEl(i, true));

    const barTop = document.createElement('div');
    barTop.dataset.pt = 'bar-O';
    const barOMovable = movableFrom.has('bar') && cp === 'O';
    barTop.className = `bg-bar${d.selected === 'bar' && cp === 'O' ? ' bg-selected' : ''}${barOMovable ? ' bg-movable' : ''}`;
    barTop.innerHTML = `<span class="bg-bar-lbl">BAR</span>${d.bar.O > 0 ? `<div class="bg-checker bg-checker-o">${d.bar.O}</div>` : ''}`;
    if (barOMovable) barTop.onclick = () => handleBackgammonPointClick('bar');
    board.appendChild(barTop);

    for (let i = 18; i <= 23; i++) board.appendChild(makePointEl(i, true));

    // Riga inferiore: 12..7 | BAR X | 6..1 (Casa X)
    for (let i = 11; i >= 6; i--) board.appendChild(makePointEl(i, false));

    const barBot = document.createElement('div');
    barBot.dataset.pt = 'bar-X';
    const barXMovable = movableFrom.has('bar') && cp === 'X';
    barBot.className = `bg-bar${d.selected === 'bar' && cp === 'X' ? ' bg-selected' : ''}${barXMovable ? ' bg-movable' : ''}`;
    barBot.innerHTML = `${d.bar.X > 0 ? `<div class="bg-checker bg-checker-x">${d.bar.X}</div>` : ''}<span class="bg-bar-lbl">BAR</span>`;
    if (barXMovable) barBot.onclick = () => handleBackgammonPointClick('bar');
    board.appendChild(barBot);

    for (let i = 5; i >= 0; i--) board.appendChild(makePointEl(i, false));

    wrap.appendChild(board);

    const ctrl = document.createElement('div');
    ctrl.className = 'bg-ctrl-bar';
    const canBearBtn = targetPts.has('off');
    if (canAct && !d.rolled) {
        ctrl.innerHTML = `<button type="button" onclick="rollBackgammonDice()" class="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-transform"><i data-lucide="dices" class="w-4 h-4"></i> Lancia Dadi</button>`;
    } else if (d.rolled && cp !== aiSym) {
        const diceHTML = d.diceLeft.map(v => `<span class="bg-die-chip${d.justRolled ? ' bg-die-roll' : ''}">${v}</span>`).join('');
        ctrl.innerHTML = `
            <div class="flex items-center gap-1.5">
                <span class="text-[11px] font-bold ${cp === 'O' ? 'text-fuchsia-400' : 'text-cyan-400'}">Dadi ${cp}:</span>
                ${diceHTML || '<span class="text-xs opacity-60">—</span>'}
            </div>
            ${canBearBtn ? `<button type="button" onclick="handleBackgammonPointClick('off')" class="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs active:scale-95 transition-transform">Porta Fuori ✓</button>` : ''}
        `;
    }
    if (ctrl.innerHTML.trim()) footer.appendChild(ctrl);
    d.justRolled = false;

    if (shouldTumbleOpp) {
        tumbleDice3D(oppBar.querySelectorAll('.bg-die-chip'));
    }
    if (shouldTumbleSelf) {
        tumbleDice3D(ctrl.querySelectorAll('.bg-die-chip'));
    }
    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        const fromEl = board.querySelector(`[data-pt="${a.fromKey}"]`);
        const toEl = a.toKey ? board.querySelector(`[data-pt="${a.toKey}"]`) : null;
        if (toEl) {
            const checkers = toEl.querySelectorAll('.bg-checker');
            const destDisc = checkers.length > 0 ? checkers[checkers.length - 1] : null;
            let flightMs = 0;
            if (destDisc) flightMs = flyPiece3D(fromEl, destDisc, { isJump: true, hostCell: toEl }) || 0;
            if (a.hitBlot) spawnCaptureBurst3D(toEl, '', a.accent, Math.round(flightMs * 0.56));
        }
    }

    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

export async function rollBackgammonDice() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.rolled || d._rollingPending) return;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._rollingPending = true;
        try {
            const cp = ArcadeState.currentPlayer;
            const res = await callOnlineAction({ action: 'rollDice', code: ArcadeState.roomCode });
            d._rollingPending = false;
            if (res && Array.isArray(res.dice)) {
                d.dice = res.dice;
                d.diceLeft = res.diceLeft || res.dice.slice();
                d.rolled = true;
                d.justRolled = true;
                d.turnUndoStack = [];
                d.selected = d.bar[cp] > 0 ? 'bar' : null;
                playSound('move-x');
                triggerVibe(14);
                const [d1, d2] = d.dice;
                showArcToast(d1 === d2 ? `🎲 Doppio ${d1}! 4 mosse disponibili per ${cp}!` : `🎲 ${cp} lancia ${d1} e ${d2}`);
                const legal = getOfficialLegalFirstMoves(d.points, d.bar, d.off, cp, d.diceLeft);
                updateBackgammonHUD();
                renderBackgammon();
                if (legal.length === 0) {
                    showArcToast(`⏭️ Nessuna mossa legale per ${cp}: turno passato!`);
                    clearTimeout(ArcadeState.aiTimeout);
                    ArcadeState.aiTimeout = setTimeout(() => {
                        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'backgammon') return;
                        finishBackgammonTurn(cp);
                    }, 700);
                }
            }
        } catch (e) {
            d._rollingPending = false;
            showArcToast('⚠️ Errore lancio dadi dal server. Riprova.');
        }
        return;
    }
    doBackgammonRoll();
}

function doBackgammonRoll() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    d.dice = [d1, d2];
    d.diceLeft = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
    d.rolled = true;
    d.justRolled = true;
    const aiSym = ArcadeState.mode === 'pc' && ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (cp === aiSym) {
        d.oppRoll = { dice: d.diceLeft.slice(), used: d.diceLeft.map(() => false) };
        d.oppJustRolled = true;
    }
    d.lastDest = null;
    d.turnUndoStack = [];
    d.selected = d.bar[cp] > 0 ? 'bar' : null;
    playSound('move-x');
    triggerVibe(14);

    if (d1 === d2) {
        d.lastAction = `🎲 ${cp} lancia Doppio ${d1}! (4 mosse)`;
        showArcToast(`🎲 Doppio ${d1}! 4 mosse disponibili per ${cp}!`);
    } else {
        d.lastAction = `🎲 ${cp} lancia ${d1} e ${d2}`;
        showArcToast(`🎲 ${cp} lancia ${d1} e ${d2}`);
    }

    const legal = getOfficialLegalFirstMoves(d.points, d.bar, d.off, cp, d.diceLeft);
    if (legal.length === 0) {
        d.lastAction = `🎲 ${cp} lancia ${d1} e ${d2} • Nessuna mossa legale`;
        updateBackgammonHUD();
        renderBackgammon();
        if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
        showArcToast(`⏭️ Nessuna mossa legale per ${cp}: turno passato!`);
        clearTimeout(ArcadeState.aiTimeout);
        ArcadeState.aiTimeout = setTimeout(() => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'backgammon') return;
            finishBackgammonTurn(cp);
        }, 700);
        return;
    }
    updateBackgammonHUD();
    renderBackgammon();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
}

export function handleBackgammonPointClick(target) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    if (!d.rolled) return;

    const legal = getOfficialLegalFirstMoves(d.points, d.bar, d.off, cp, d.diceLeft);

    if (d.selected !== null) {
        const match = legal.find(m => m.from === d.selected && m.to === target);
        if (match) {
            d.turnUndoStack.push({
                points: d.points.slice(),
                bar: { X: d.bar.X, O: d.bar.O },
                off: { X: d.off.X, O: d.off.O },
                diceLeft: d.diceLeft.slice()
            });
            executeBackgammonSingleMove(match);
            return;
        }
        const combinedPath = getCombinedCheckerPaths(d.points, d.bar, d.off, cp, d.diceLeft, d.selected).get(target);
        if (combinedPath && combinedPath.length >= 2) {
            d.turnUndoStack.push({
                points: d.points.slice(),
                bar: { X: d.bar.X, O: d.bar.O },
                off: { X: d.off.X, O: d.off.O },
                diceLeft: d.diceLeft.slice()
            });
            for (const step of combinedPath) {
                if (!ArcadeState.isActive) break;
                executeBackgammonSingleMove(step);
            }
            return;
        }
    }

    if (target !== 'off' && legal.some(m => m.from === target)) {
        d.selected = (d.selected === target) ? null : target;
        playSound('pop');
        renderBackgammon();
    }
}

export function undoBackgammonTurnStep() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || !d.turnUndoStack || !d.turnUndoStack.length) return;
    const prev = d.turnUndoStack.pop();
    d.points = prev.points;
    d.bar = prev.bar;
    d.off = prev.off;
    d.diceLeft = prev.diceLeft;
    d.selected = d.bar[ArcadeState.currentPlayer] > 0 ? 'bar' : null;
    d.lastDest = null;
    d.lastAction = `↩️ ${ArcadeState.currentPlayer} annulla lo spostamento`;
    playSound('pop');
    updateBackgammonHUD();
    renderBackgammon();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
}

function executeBackgammonSingleMove(move) {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    const res = applySingleMoveClone(d.points, d.bar, d.off, cp, move);
    d._anim3d = {
        fromKey: move.from === 'bar' ? `bar-${cp}` : String(move.from),
        toKey: move.to === 'off' ? null : String(move.to),
        hitBlot: !!res.hit,
        accent: cp === 'X' ? '#22d3ee' : '#e879f9'
    };
    d.points = res.points;
    d.bar = res.bar;
    d.off = res.off;
    d.lastDest = move.to !== 'off' ? move.to : null;

    const dieIdx = d.diceLeft.indexOf(move.die);
    if (dieIdx !== -1) d.diceLeft.splice(dieIdx, 1);
    const aiSym = ArcadeState.mode === 'pc' && ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (cp === aiSym && d.oppRoll && Array.isArray(d.oppRoll.dice)) {
        const oppIdx = d.oppRoll.dice.findIndex((v, i) => v === move.die && !d.oppRoll.used[i]);
        if (oppIdx !== -1) d.oppRoll.used[oppIdx] = true;
    }
    d.selected = d.bar[cp] > 0 ? 'bar' : null;

    const fromLbl = move.from === 'bar' ? 'Barra' : `Punta ${move.from + 1}`;
    const toLbl = move.to === 'off' ? 'Fuori' : `Punta ${move.to + 1}`;
    if (res.hit) {
        d.lastAction = `💥 ${cp} colpisce su ${toLbl} (Barra!)`;
        playSound('win-small');
        triggerVibe([20, 25, 25]);
        showArcToast(`💥 ${cp} manda una pedina nemica sulla Barra!`);
    } else if (move.to === 'off') {
        d.lastAction = `✨ ${cp} porta fuori da ${fromLbl} (${d.off[cp]}/15)`;
        playSound('win-small');
        showArcToast(`✨ ${cp} porta fuori una pedina (${d.off[cp]}/15)!`);
    } else {
        d.lastAction = `${cp}: ${fromLbl} → ${toLbl} (${move.die})`;
        playSound('move-x');
        triggerVibe(10);
    }

    if (d.off[cp] >= 15) {
        ArcadeState.isThinking = false;
        d.turnUndoStack = [];
        updateBackgammonHUD();
        renderBackgammon();
        const vt = getVictoryType(d.points, d.bar, d.off, cp);
        const winner = ArcadeState.variants.inversa ? (cp === 'X' ? 'O' : 'X') : cp;
        const head = vt.mult > 1 ? `${winner} • ${vt.label}` : `${winner} VINCE!`;
        finishArcadeGame(winner, head, `${cp} ha portato fuori tutte le 15 pedine (${vt.label})!`);
        return;
    }

    const nextLegal = d.diceLeft.length > 0 ? getOfficialLegalFirstMoves(d.points, d.bar, d.off, cp, d.diceLeft) : [];
    if (d.diceLeft.length === 0 || nextLegal.length === 0) {
        if (d.diceLeft.length > 0) showArcToast(`⏭️ Nessuna altra mossa legale per ${cp}.`);
        finishBackgammonTurn(cp);
    } else {
        updateBackgammonHUD();
        renderBackgammon();
        if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
    }
}

function finishBackgammonTurn(mover) {
    const d = ArcadeState.data;
    ArcadeState.isThinking = false;
    ArcadeState.currentPlayer = mover === 'X' ? 'O' : 'X';
    d.rolled = false;
    d.dice = [];
    d.diceLeft = [];
    d.selected = null;
    d.turnUndoStack = [];

    updateBackgammonHUD();
    renderBackgammon();
    scheduleBackgammonTimer();

    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover)) return;

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.isActive && ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym) {
        scheduleBackgammonAI(false);
    }
}

function scoreBackgammonBoard(points, bar, off, aiSym = 'O') {
    const oppSym = aiSym === 'X' ? 'O' : 'X';
    let score = off[aiSym] * 44 - off[oppSym] * 44 + bar[oppSym] * 30 - bar[aiSym] * 36;
    let primeRun = 0;
    for (let i = 0; i < 24; i++) {
        const v = points[i];
        const isAi = aiSym === 'X' ? v > 0 : v < 0;
        const isOpp = aiSym === 'X' ? v < 0 : v > 0;
        if (isAi) {
            const cnt = Math.abs(v);
            const adv = aiSym === 'X' ? (23 - i) : i;
            score += adv * 1.45 * cnt;
            if (cnt >= 2) {
                primeRun++;
                score += 8 + (adv >= 18 ? 5 : 0) + (primeRun >= 3 ? 6 : 0);
            } else {
                primeRun = 0;
                score -= (adv < 18 ? 11 : 7); // Blot esposto
            }
        } else {
            primeRun = 0;
            if (isOpp) {
                const oppAdv = aiSym === 'X' ? i : (23 - i);
                score -= oppAdv * 1.2 * Math.abs(v);
            }
        }
    }
    return score;
}

export function scheduleBackgammonAI(alreadyRolled = false) {
    ArcadeState.isThinking = true;
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.aiTimeout = setTimeout(() => {
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'backgammon' || ArcadeState.currentPlayer !== aiSym) {
            ArcadeState.isThinking = false;
            return;
        }
        const d = ArcadeState.data;
        if (!alreadyRolled) doBackgammonRoll();
        if (!d.rolled) { ArcadeState.isThinking = false; return; }

        // Calcola tutte le sequenze ufficiali complete per l'intero turno dell'IA!
        const allSeqs = computeOfficialTurnSequences(d.points, d.bar, d.off, aiSym, d.diceLeft);
        if (!allSeqs.length) {
            finishBackgammonTurn(aiSym);
            return;
        }

        let bestSeqObj = allSeqs[Math.floor(Math.random() * allSeqs.length)];
        if (ArcadeState.diff !== 'easy') {
            const scoredSeqs = allSeqs.map(s => ({
                move: s,
                score: scoreBackgammonBoard(s.points, s.bar, s.off, aiSym)
            }));
            bestSeqObj = pickVariedBestMove(scoredSeqs, ArcadeState.diff, 9, 5000) || bestSeqObj;
        }

        const steps = bestSeqObj.seq.slice();
        let idx = 0;
        const playNext = () => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'backgammon' || ArcadeState.currentPlayer !== aiSym) {
                ArcadeState.isThinking = false;
                return;
            }
            if (idx >= steps.length) {
                if (ArcadeState.currentPlayer === aiSym) finishBackgammonTurn(aiSym);
                return;
            }
            executeBackgammonSingleMove(steps[idx]);
            idx++;
            if (ArcadeState.isActive && ArcadeState.currentPlayer === aiSym && d.rolled) {
                if (idx < steps.length) {
                    ArcadeState.aiTimeout = setTimeout(playNext, 880);
                } else {
                    ArcadeState.aiTimeout = setTimeout(playNext, 680);
                }
            }
        };
        ArcadeState.aiTimeout = setTimeout(playNext, 960);
    }, 650);
}

registerGame('backgammon', {
    init: initBackgammon,
    render: renderBackgammon,
    updateHUD: updateBackgammonHUD,
    undo: undoBackgammonTurnStep,
    scheduleAI: () => scheduleBackgammonAI(true),
    serialize: () => JSON.stringify({
        points: ArcadeState.data.points,
        bar: ArcadeState.data.bar,
        off: ArcadeState.data.off,
        rolled: !!ArcadeState.data.rolled,
        dice: ArcadeState.data.dice || [],
        diceLeft: ArcadeState.data.diceLeft || [],
        lastDest: ArcadeState.data.lastDest ?? null,
        lastAction: ArcadeState.data.lastAction || ''
    }),
    applyState: (json) => {
        const s = JSON.parse(json);
        const prevAction = ArcadeState.data.lastAction || '';
        const prevDiceLen = (ArcadeState.data.dice || []).length;
        ArcadeState.data.points = s.points;
        ArcadeState.data.bar = s.bar;
        ArcadeState.data.off = s.off;
        ArcadeState.data.rolled = !!s.rolled;
        ArcadeState.data.dice = Array.isArray(s.dice) ? s.dice : [];
        ArcadeState.data.diceLeft = Array.isArray(s.diceLeft) ? s.diceLeft : [];
        ArcadeState.data.selected = null;
        ArcadeState.data.lastDest = s.lastDest ?? null;
        ArcadeState.data.lastAction = s.lastAction || '';
        ArcadeState.data.justRolled = prevDiceLen === 0 && ArcadeState.data.dice.length > 0;
        ArcadeState.data.turnUndoStack = [];
        if (s.lastAction && s.lastAction !== prevAction) {
            showArcToast(s.lastAction);
        }
        updateBackgammonHUD();
        renderBackgammon();
    }
});
