// =========================================================================
// QUORIDOR NEON (Regole Ufficiali Gigamic: Griglia 9×9, 10 Muri a testa,
// Salto Frontale & Diagonale, Divieto Chiusura Totale BFS & IA Tattica)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer, setArcTurnUI,
    finishArcadeGame, triggerScreenShake, showFloatingScoreBadge,
    pickVariedBestMove, getBotThinkDelayMs
} from '../core/arcade-engine.js';
import { flyPiece3D, dropPiece3D } from '../core/anim3d.js';

const N = 9;     // Caselle 0..8
const WN = 8;    // Intersezioni muri 0..7

function emptyWallMap() {
    return Array(WN).fill(null).map(() => Array(WN).fill(null));
}

function cloneWallMap(wm) {
    return wm.map(r => [...r]);
}

// Verifica O(1) se un muro blocca il passaggio ortogonale tra (r1,c1) e (r2,c2) adiacenti
export function isQuoridorStepBlocked(wallMap, r1, c1, r2, c2) {
    if (r1 === r2) {
        // Movimento orizzontale: attraversa la colonna verticale minC | minC+1 alla riga r1
        const minC = c1 < c2 ? c1 : c2;
        if (r1 < WN && wallMap[r1][minC] === 'V') return true;
        if (r1 > 0 && wallMap[r1 - 1][minC] === 'V') return true;
        return false;
    } else {
        // Movimento verticale: attraversa la riga orizzontale minR | minR+1 alla colonna c1
        const minR = r1 < r2 ? r1 : r2;
        if (c1 < WN && wallMap[minR][c1] === 'H') return true;
        if (c1 > 0 && wallMap[minR][c1 - 1] === 'H') return true;
        return false;
    }
}

// Verifica geometrica muro 2-segmenti (no sovrapposizione parziale/totale, no incrocio a +)
export function canPlaceWallGeom(wallMap, wr, wc, ori) {
    if (wr < 0 || wr >= WN || wc < 0 || wc >= WN) return false;
    if (wallMap[wr][wc] !== null) return false;
    if (ori === 'H') {
        if (wc > 0 && wallMap[wr][wc - 1] === 'H') return false;
        if (wc < WN - 1 && wallMap[wr][wc + 1] === 'H') return false;
    } else {
        if (wr > 0 && wallMap[wr - 1][wc] === 'V') return false;
        if (wr < WN - 1 && wallMap[wr + 1][wc] === 'V') return false;
    }
    return true;
}

// BFS percorso minimo verso la riga obiettivo (0 per X, 8 per O)
export function bfsQuoridorShortest(wallMap, bhSet, startR, startC, goalRow) {
    if (startR === goalRow) return { dist: 0, firstStep: null };
    const visited = new Uint8Array(81);
    const parent = new Int8Array(81).fill(-1);
    const distArr = new Int16Array(81);
    const queue = new Int8Array(81);
    let head = 0, tail = 0;

    const startIdx = startR * 9 + startC;
    visited[startIdx] = 1;
    queue[tail++] = startIdx;

    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    while (head < tail) {
        const cur = queue[head++];
        const r = Math.floor(cur / 9);
        const c = cur % 9;
        const nextD = distArr[cur] + 1;

        for (let d = 0; d < 4; d++) {
            const nr = r + dirs[d][0];
            const nc = c + dirs[d][1];
            if (nr < 0 || nr >= N || nc < 0 || nc >= N) continue;
            const nIdx = nr * 9 + nc;
            if (visited[nIdx]) continue;
            if (bhSet && bhSet.has(nIdx)) continue;
            if (isQuoridorStepBlocked(wallMap, r, c, nr, nc)) continue;

            visited[nIdx] = 1;
            parent[nIdx] = cur;
            distArr[nIdx] = nextD;

            if (nr === goalRow) {
                let step = nIdx;
                while (parent[step] !== startIdx && parent[step] !== -1) {
                    step = parent[step];
                }
                return { dist: nextD, firstStep: [Math.floor(step / 9), step % 9] };
            }
            queue[tail++] = nIdx;
        }
    }
    return { dist: 999, firstStep: null };
}

// Regola Ufficiale Fair-Play Gigamic: un muro è valido SOLO se lascia almeno 1 percorso aperto a ENTRAMBI i giocatori!
export function isQuoridorWallLegal(wallMap, bhSet, pos, wr, wc, ori) {
    if (!canPlaceWallGeom(wallMap, wr, wc, ori)) return { ok: false, reason: 'Posizione già occupata o muro sovrapposto!' };
    wallMap[wr][wc] = ori;
    const dx = bfsQuoridorShortest(wallMap, bhSet, pos.X[0], pos.X[1], 0).dist;
    const doDist = bfsQuoridorShortest(wallMap, bhSet, pos.O[0], pos.O[1], 8).dist;
    wallMap[wr][wc] = null;
    if (dx >= 999 || doDist >= 999) {
        return { ok: false, reason: 'Regola Ufficiale: vietato chiudere completamente il percorso verso la meta!' };
    }
    return { ok: true, dx, doDist };
}

// Regola Ufficiale Face-to-Face Gigamic (Salto Dritto e Salto Diagonale Laterale)
export function getQuoridorPawnMoves(wallMap, bhSet, pos, sym) {
    const [r, c] = pos[sym];
    const opp = sym === 'X' ? 'O' : 'X';
    const [or, oc] = pos[opp];
    const moves = [];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= N || nc < 0 || nc >= N) continue;
        if (bhSet && bhSet.has(nr * 9 + nc)) continue;
        if (isQuoridorStepBlocked(wallMap, r, c, nr, nc)) continue;

        if (nr === or && nc === oc) {
            // Pedina avversaria di fronte senza muro in mezzo!
            const jr = nr + dr;
            const jc = nc + dc;
            const straightOpen = jr >= 0 && jr < N && jc >= 0 && jc < N
                && !(bhSet && bhSet.has(jr * 9 + jc))
                && !isQuoridorStepBlocked(wallMap, nr, nc, jr, jc);

            if (straightOpen) {
                moves.push({ r: jr, c: jc, isJump: true });
            } else {
                // Bordo, muro o Buco Nero dietro l'avversario -> Salto Diagonale ammesso!
                const perp = [[-dc, dr], [dc, -dr]];
                for (const [pdr, pdc] of perp) {
                    const sr = nr + pdr;
                    const sc = nc + pdc;
                    if (sr < 0 || sr >= N || sc < 0 || sc >= N) continue;
                    if (bhSet && bhSet.has(sr * 9 + sc)) continue;
                    if (isQuoridorStepBlocked(wallMap, nr, nc, sr, sc)) continue;
                    moves.push({ r: sr, c: sc, isJump: true });
                }
            }
        } else {
            moves.push({ r: nr, c: nc, isJump: false });
        }
    }
    return moves;
}

export function initQuoridor() {
    const wallMap = emptyWallMap();
    const wallOwners = emptyWallMap(); // 'X' | 'O' per il colore neon del muro
    const pos = { X: [8, 4], O: [0, 4] };
    const bhList = [];
    const bhSet = new Set();

    if (ArcadeState.variants.bh) {
        let guard = 0;
        while (bhList.length < 2 && guard < 100) {
            guard++;
            const r = 3 + Math.floor(Math.random() * 3); // righe centrali 3..5
            const c = 1 + Math.floor(Math.random() * 7);
            const idx = r * 9 + c;
            if (!bhSet.has(idx)) {
                bhSet.add(idx);
                const okX = bfsQuoridorShortest(wallMap, bhSet, 8, 4, 0).dist < 999;
                const okO = bfsQuoridorShortest(wallMap, bhSet, 0, 4, 8).dist < 999;
                if (okX && okO) bhList.push([r, c]);
                else bhSet.delete(idx);
            }
        }
    }

    ArcadeState.data = {
        wallMap,
        wallOwners,
        pos,
        wallsLeft: { X: 10, O: 10 },
        bhList,
        wallOri: 'H',       // Orientamento muro attivo: 'H' | 'V'
        previewWall: null,  // { wr, wc, ori, legal }
        breakers: { X: 1, O: 1 }, // Powerup Impulso Demolitore
        breakerMode: false,
        lastPawnMove: null, // { sym, r, c, isJump }
        lastWall: null,     // { wr, wc, ori }
        hintAction: null,
        history: []
    };

    renderQuoridor();
    updateQuoridorHUD();
    scheduleQuoridorTimer();
}

function getBhSet(d) {
    const s = new Set();
    (d.bhList || []).forEach(([r, c]) => s.add(r * 9 + c));
    return s;
}

function scheduleQuoridorTimer() {
    startArcTimer(15, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

function cloneQuoridorSnap(d) {
    return {
        wallMap: cloneWallMap(d.wallMap),
        wallOwners: cloneWallMap(d.wallOwners),
        pos: { X: [...d.pos.X], O: [...d.pos.O] },
        wallsLeft: { ...d.wallsLeft },
        breakers: { ...(d.breakers || { X: 1, O: 1 }) },
        cp: ArcadeState.currentPlayer
    };
}

export function updateQuoridorHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400" title="Muri rimasti a X">🧱X: ${d.wallsLeft.X}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400" title="Muri rimasti a O">🧱O: ${d.wallsLeft.O}</span>
        `;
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
        const owner = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : cp;
        const left = d.breakers?.[owner] ?? 0;
        const locked = !canArcadeHumanAct() || left <= 0;
        pBtns.innerHTML = `
            <button type="button" onclick="qrToggleBreaker()" class="px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 whitespace-nowrap ${d.breakerMode ? 'bg-red-600 text-white border-red-400' : 'bg-red-500/10 border-red-500/40 text-red-400'} ${locked ? 'opacity-50 pointer-events-none' : ''} active:scale-95">
                <i data-lucide="zap" class="w-3.5 h-3.5 shrink-0"></i> Sfonda-Muro (${left})
            </button>
        `;
        if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
    } else if (pBar) {
        pBar.classList.add('hidden');
    }
}

export function qrToggleBreaker() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    if ((d.breakers?.[cp] || 0) <= 0) { playSound('error'); return; }
    let hasAnyWall = false;
    for (let r = 0; r < WN; r++) for (let c = 0; c < WN; c++) if (d.wallMap[r][c]) hasAnyWall = true;
    if (!hasAnyWall) {
        playSound('error');
        showArcToast('Nessun muro presente sulla plancia da demolire!');
        return;
    }
    d.breakerMode = !d.breakerMode;
    d.previewWall = null;
    playSound('pop');
    showArcToast(d.breakerMode ? '💥 Tocca un muro piazzato sulla plancia per vaporizzarlo!' : 'Sfonda-Muro disattivato.');
    updateQuoridorHUD();
    renderQuoridor();
}

export function qrSetWallOri(ori) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    d.breakerMode = false;
    d.wallOri = ori === 'V' ? 'V' : 'H';
    if (d.previewWall) {
        const bhSet = getBhSet(d);
        const check = isQuoridorWallLegal(d.wallMap, bhSet, d.pos, d.previewWall.wr, d.previewWall.wc, d.wallOri);
        d.previewWall.ori = d.wallOri;
        d.previewWall.legal = check.ok;
        if (!check.ok) showArcToast(`⚠️ ${check.reason}`);
    }
    playSound('pop');
    renderQuoridor();
}

export function qrRotatePreview() {
    const d = ArcadeState.data;
    qrSetWallOri(d.wallOri === 'H' ? 'V' : 'H');
}

export function qrCancelPreview() {
    const d = ArcadeState.data;
    d.previewWall = null;
    playSound('pop');
    renderQuoridor();
}

export function qrHandleNodeClick(wr, wc) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;

    if (d.breakerMode) {
        if (d.wallMap[wr][wc]) {
            qrDestroyWallAt(wr, wc);
        } else {
            playSound('error');
        }
        return;
    }

    if (d.wallsLeft[cp] <= 0) {
        playSound('error');
        showArcToast(`🧱 Hai esaurito tutti i 10 muri! Muovi la tua pedina.`);
        return;
    }

    // Doppio tap sullo stesso snodo con anteprima valida -> piazza subito il muro!
    if (d.previewWall && d.previewWall.wr === wr && d.previewWall.wc === wc && d.previewWall.ori === d.wallOri && d.previewWall.legal) {
        qrConfirmWall();
        return;
    }

    const bhSet = getBhSet(d);
    let ori = d.wallOri;
    let check = isQuoridorWallLegal(d.wallMap, bhSet, d.pos, wr, wc, ori);
    // Smart Assist: se l'orientamento attivo è bloccato ma l'altro orientamento nello stesso punto è valido, ruota automaticamente!
    if (!check.ok) {
        const altOri = ori === 'H' ? 'V' : 'H';
        const altCheck = isQuoridorWallLegal(d.wallMap, bhSet, d.pos, wr, wc, altOri);
        if (altCheck.ok) {
            ori = altOri;
            d.wallOri = altOri;
            check = altCheck;
        }
    }

    d.previewWall = { wr, wc, ori, legal: check.ok };
    d.hintAction = null;
    if (!check.ok) {
        playSound('error');
        showArcToast(`⚠️ ${check.reason}`);
    } else {
        playSound('pop');
        triggerVibe(12);
    }
    renderQuoridor();
}

function qrDestroyWallAt(wr, wc) {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    if (!d.wallMap[wr][wc] || (d.breakers?.[cp] || 0) <= 0) return;
    if (ArcadeState.mode !== 'online') {
        d.history.push(cloneQuoridorSnap(d));
        if (d.history.length > 20) d.history.shift();
    }
    d.wallMap[wr][wc] = null;
    d.wallOwners[wr][wc] = null;
    d.breakers[cp]--;
    d.breakerMode = false;
    d.lastWall = null;
    playSound('explode');
    triggerVibe(50);
    triggerScreenShake();
    showFloatingScoreBadge('💥 MURO VAPORIZZATO!', 'amber');
    renderQuoridor();
    updateQuoridorHUD();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) {
        AppCallbacks.syncArcadeOnlineMove();
    }
}

export function qrConfirmWall() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    if (!d.previewWall || !d.previewWall.legal || d.wallsLeft[cp] <= 0) {
        playSound('error');
        return;
    }
    const { wr, wc, ori } = d.previewWall;
    const bhSet = getBhSet(d);
    const check = isQuoridorWallLegal(d.wallMap, bhSet, d.pos, wr, wc, ori);
    if (!check.ok) {
        playSound('error');
        showArcToast(`⚠️ ${check.reason}`);
        return;
    }
    if (ArcadeState.mode !== 'online') {
        d.history.push(cloneQuoridorSnap(d));
        if (d.history.length > 20) d.history.shift();
    }
    d.previewWall = null;
    d.hintAction = null;
    executeQuoridorAction({ type: 'wall', wr, wc, ori });
}

export function qrHandleCellClick(r, c) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (d.breakerMode) {
        d.breakerMode = false;
        renderQuoridor();
        updateQuoridorHUD();
        return;
    }
    const bhSet = getBhSet(d);
    const legal = getQuoridorPawnMoves(d.wallMap, bhSet, d.pos, ArcadeState.currentPlayer);
    const hit = legal.find(m => m.r === r && m.c === c);
    if (!hit) {
        if (d.previewWall) {
            d.previewWall = null;
            renderQuoridor();
        } else {
            playSound('error');
        }
        return;
    }
    if (ArcadeState.mode !== 'online') {
        d.history.push(cloneQuoridorSnap(d));
        if (d.history.length > 20) d.history.shift();
    }
    d.previewWall = null;
    d.hintAction = null;
    executeQuoridorAction({ type: 'move', r: hit.r, c: hit.c, isJump: hit.isJump });
}

export function executeQuoridorAction(act) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    const opp = mover === 'X' ? 'O' : 'X';

    if (act.type === 'move') {
        const prevPos = d.pos[mover] ? [...d.pos[mover]] : [act.r, act.c];
        d._anim3d = { type: 'move', fr: prevPos[0], fc: prevPos[1], tr: act.r, tc: act.c, isJump: !!act.isJump };
        d.pos[mover] = [act.r, act.c];
        d.lastPawnMove = { sym: mover, r: act.r, c: act.c, isJump: !!act.isJump };
        d.lastWall = null;
        playSound(act.isJump ? 'capture' : 'pop');
        triggerVibe(act.isJump ? 32 : 18);
        if (act.isJump) {
            showFloatingScoreBadge(`⚡ SALTO!`, mover === 'X' ? 'cyan' : 'fuchsia');
        }

        // Controllo Vittoria: X raggiunge riga 0, O raggiunge riga 8!
        const goalRow = mover === 'X' ? 0 : 8;
        if (act.r === goalRow) {
            renderQuoridor();
            updateQuoridorHUD();
            finishArcadeGame(
                mover,
                `${mover} VINCE!`,
                `${mover} ha raggiunto il lato opposto del labirinto!`,
                `Vittorie Quoridor: ${(appStats.arcade.quoridor?.wins || 0) + (mover === 'X' ? 1 : 0)}`
            );
            return;
        }
    } else if (act.type === 'wall') {
        d._anim3d = { type: 'wall' };
        d.wallMap[act.wr][act.wc] = act.ori;
        d.wallOwners[act.wr][act.wc] = mover;
        d.wallsLeft[mover] = Math.max(0, d.wallsLeft[mover] - 1);
        d.lastWall = { wr: act.wr, wc: act.wc, ori: act.ori };
        d.lastPawnMove = null;
        playSound('wall');
        triggerVibe(28);
    }

    ArcadeState.currentPlayer = opp;

    // Caso limite ufficiale Gigamic: se `opp` è chiuso in un vicolo cieco largo 1 dalla pedina `mover` e ha 0 muri, salta il turno!
    const bhSet = getBhSet(d);
    const oppMoves = getQuoridorPawnMoves(d.wallMap, bhSet, d.pos, opp);
    if (oppMoves.length === 0 && d.wallsLeft[opp] <= 0) {
        showArcToast(`⚠️ ${opp} è bloccato senza muri disponibili: il turno torna a ${mover}!`);
        ArcadeState.currentPlayer = mover;
    }

    renderQuoridor();
    updateQuoridorHUD();

    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    scheduleQuoridorTimer();

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        scheduleQuoridorAI();
    }
}

// =========================================================================
// RENDERING GRIGLIA 17×17 (9×9 CASELLE + 8×8 INTERSEZIONI MURI SUB-PIXEL)
// =========================================================================
export function renderQuoridor() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;
    wrap.innerHTML = '';
    footer.innerHTML = '';

    const cp = ArcadeState.currentPlayer;
    const canAct = canArcadeHumanAct();
    const bhSet = getBhSet(d);

    const legalMoves = (canAct && !d.breakerMode)
        ? getQuoridorPawnMoves(d.wallMap, bhSet, d.pos, cp)
        : [];
    const validCellMap = new Map();
    legalMoves.forEach(m => validCellMap.set(`${m.r}-${m.c}`, m));

    const dX = bfsQuoridorShortest(d.wallMap, bhSet, d.pos.X[0], d.pos.X[1], 0).dist;
    const dO = bfsQuoridorShortest(d.wallMap, bhSet, d.pos.O[0], d.pos.O[1], 8).dist;

    const flipped = ArcadeState.mySymbol === 'O';

    // Indicatore compatto obiettivi + passi minimi (altezza fissa, zero spostamenti)
    const topStrip = document.createElement('div');
    topStrip.className = 'w-full max-w-[540px] h-[18px] shrink-0 flex items-center justify-between text-[10px] font-extrabold uppercase px-1 mb-1 whitespace-nowrap overflow-hidden';
    topStrip.innerHTML = flipped
        ? `<span class="text-fuchsia-400">▲ Meta O (${dO < 99 ? dO + ' passi' : '—'})</span>
           <span class="text-cyan-400">▼ Meta X (${dX < 99 ? dX + ' passi' : '—'})</span>`
        : `<span class="text-cyan-400">▲ Meta X (${dX < 99 ? dX + ' passi' : '—'})</span>
           <span class="text-fuchsia-400">▼ Meta O (${dO < 99 ? dO + ' passi' : '—'})</span>`;
    wrap.appendChild(topStrip);

    const board = document.createElement('div');
    board.className = 'qr-board';

    // 1. Caselle 9×9 su tracce dispari (1, 3, 5, ..., 17)
    for (let vr = 0; vr < N; vr++) {
        for (let vc = 0; vc < N; vc++) {
            const r = flipped ? (N - 1 - vr) : vr;
            const c = flipped ? (N - 1 - vc) : vc;
            const cell = document.createElement('button');
            cell.type = 'button';
            cell.dataset.rc = `${r}-${c}`;
            cell.style.gridRow = String(vr * 2 + 1);
            cell.style.gridColumn = String(vc * 2 + 1);

            const isGoalX = r === 0;
            const isGoalO = r === 8;
            const mvInfo = validCellMap.get(`${r}-${c}`);
            const isBh = bhSet.has(r * 9 + c);
            const hasX = d.pos.X[0] === r && d.pos.X[1] === c;
            const hasO = d.pos.O[0] === r && d.pos.O[1] === c;
            const isHintCell = d.hintAction && d.hintAction.type === 'move' && d.hintAction.r === r && d.hintAction.c === c;

            cell.className = 'qr-cell'
                + (isGoalX ? ' qr-goal-x' : '')
                + (isGoalO ? ' qr-goal-o' : '')
                + (mvInfo ? ' qr-cell-valid' : '')
                + (isHintCell ? ' ua-hint-pulse' : '');

            if (isBh) {
                cell.innerHTML = '<span class="black-hole" style="width:66%;height:66%;"></span>';
                cell.disabled = true;
            } else if (hasX) {
                cell.innerHTML = `<span class="qr-pawn qr-pawn-x">X</span>`;
                cell.disabled = true;
            } else if (hasO) {
                cell.innerHTML = `<span class="qr-pawn qr-pawn-o">O</span>`;
                cell.disabled = true;
            } else if (mvInfo) {
                cell.innerHTML = `<span class="qr-move-dot ${cp === 'X' ? 'qr-dot-x' : 'qr-dot-o'}"></span>`;
                cell.onclick = () => qrHandleCellClick(r, c);
            } else {
                cell.onclick = () => qrHandleCellClick(r, c);
            }
            board.appendChild(cell);
        }
    }

    // 2. Muri già piazzati sulla plancia (span di 3 tracce!)
    for (let wr = 0; wr < WN; wr++) {
        for (let wc = 0; wc < WN; wc++) {
            const ori = d.wallMap[wr][wc];
            if (!ori) continue;
            const owner = d.wallOwners?.[wr]?.[wc] || 'X';
            const isLast = d.lastWall && d.lastWall.wr === wr && d.lastWall.wc === wc;

            const wEl = document.createElement('div');
            if (isLast) wEl.dataset.lastWall = '1';
            wEl.className = `qr-wall qr-wall-${ori.toLowerCase()} qr-wall-owner-${owner.toLowerCase()}`
                + (d.breakerMode && canAct ? ' qr-wall-breakable' : '');
            const dwr = flipped ? (WN - 1 - wr) : wr;
            const dwc = flipped ? (WN - 1 - wc) : wc;
            if (ori === 'H') {
                wEl.style.gridRow = String(dwr * 2 + 2);
                wEl.style.gridColumn = `${dwc * 2 + 1} / span 3`;
            } else {
                wEl.style.gridRow = `${dwr * 2 + 1} / span 3`;
                wEl.style.gridColumn = String(dwc * 2 + 2);
            }
            if (d.breakerMode && canAct) {
                wEl.onclick = () => qrDestroyWallAt(wr, wc);
            }
            board.appendChild(wEl);
        }
    }

    // 3. Muro suggerito da Hint IA o Muro in Anteprima (Ghost Preview)
    const ghost = d.previewWall || (d.hintAction && d.hintAction.type === 'wall'
        ? { wr: d.hintAction.wr, wc: d.hintAction.wc, ori: d.hintAction.ori, legal: true, isHint: true }
        : null);
    if (ghost) {
        const gEl = document.createElement('div');
        gEl.className = `qr-wall qr-wall-${ghost.ori.toLowerCase()} `
            + (ghost.legal ? 'qr-wall-preview-ok' : 'qr-wall-preview-bad')
            + (ghost.isHint ? ' ua-hint-pulse' : '');
        const dgwr = flipped ? (WN - 1 - ghost.wr) : ghost.wr;
        const dgwc = flipped ? (WN - 1 - ghost.wc) : ghost.wc;
        if (ghost.ori === 'H') {
            gEl.style.gridRow = String(dgwr * 2 + 2);
            gEl.style.gridColumn = `${dgwc * 2 + 1} / span 3`;
        } else {
            gEl.style.gridRow = `${dgwr * 2 + 1} / span 3`;
            gEl.style.gridColumn = String(dgwc * 2 + 2);
        }
        board.appendChild(gEl);
    }

    // 4. Hotspot 8×8 sulle intersezioni interne per piazzare muri con precisione millimetrica su touch!
    if (canAct && ArcadeState.isActive && !d.breakerMode && d.wallsLeft[cp] > 0) {
        for (let wr = 0; wr < WN; wr++) {
            for (let wc = 0; wc < WN; wc++) {
                if (d.wallMap[wr][wc]) continue;
                const node = document.createElement('button');
                node.type = 'button';
                const dwr = flipped ? (WN - 1 - wr) : wr;
                const dwc = flipped ? (WN - 1 - wc) : wc;
                node.style.gridRow = String(dwr * 2 + 2);
                node.style.gridColumn = String(dwc * 2 + 2);
                const isPrev = d.previewWall && d.previewWall.wr === wr && d.previewWall.wc === wc;
                node.className = 'qr-node-btn' + (isPrev ? ' qr-node-selected' : '');
                node.setAttribute('aria-label', `Intersezione muro ${wr + 1}-${wc + 1}`);
                node.onclick = () => qrHandleNodeClick(wr, wc);
                board.appendChild(node);
            }
        }
    }

    wrap.appendChild(board);

    if (d._anim3d) {
        const a = d._anim3d;
        d._anim3d = null;
        if (a.type === 'move') {
            const fromCell = board.querySelector(`[data-rc="${a.fr}-${a.fc}"]`);
            const toCell = board.querySelector(`[data-rc="${a.tr}-${a.tc}"]`);
            const pawnEl = toCell ? toCell.querySelector('.qr-pawn') : null;
            if (pawnEl) flyPiece3D(fromCell, pawnEl, { isJump: a.isJump, hostCell: toCell });
        } else if (a.type === 'wall') {
            const wallEl = board.querySelector('[data-last-wall="1"]');
            if (wallEl) dropPiece3D(wallEl, { dropY: -30, duration: 560, hostCell: wallEl });
        }
    }

    // 5. Barra controlli muri compatta (orientamento H/V + conferma rapida)
    if (ArcadeState.isActive) {
        const hasWalls = d.wallsLeft[cp] > 0 && canAct;
        const canConfirm = !!(d.previewWall && d.previewWall.legal && hasWalls);
        const bar = document.createElement('div');
        bar.className = 'w-full max-w-[540px] h-[38px] shrink-0 flex items-center gap-1.5';
        bar.innerHTML = `
            <button type="button" onclick="qrSetWallOri('H')" ${!hasWalls ? 'disabled' : ''} class="px-2.5 py-2 rounded-xl border text-xs font-bold flex-1 transition-all active:scale-95 ${d.wallOri === 'H' ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-black/20 opacity-75'}" style="${d.wallOri === 'H' ? '' : 'border-color: var(--border-color);'}">▬ Muro Orizz.</button>
            <button type="button" onclick="qrSetWallOri('V')" ${!hasWalls ? 'disabled' : ''} class="px-2.5 py-2 rounded-xl border text-xs font-bold flex-1 transition-all active:scale-95 ${d.wallOri === 'V' ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-black/20 opacity-75'}" style="${d.wallOri === 'V' ? '' : 'border-color: var(--border-color);'}">▮ Muro Vert.</button>
            ${canConfirm ? `
                <button type="button" onclick="qrConfirmWall()" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold active:scale-95 shrink-0 shadow-[0_0_14px_rgba(16,185,129,0.4)]">✓ Piazza</button>
            ` : ''}
        `;
        footer.appendChild(bar);
    }
}

// =========================================================================
// INTELLIGENZA ARTIFICIALE QUORIDOR (Shortest-Path BFS + Muri Chirurgici)
// =========================================================================
function collectCandidateWalls(wallMap, bhSet, pos, targetSym) {
    // Raccoglie muri candidati ad alto impatto intorno al avversario e lungo le colonne centrali
    const [tr, tc] = pos[targetSym];
    const [mr, mc] = pos[targetSym === 'X' ? 'O' : 'X'];
    const cands = [];
    const seen = new Set();

    const tryAdd = (wr, wc, ori) => {
        if (wr < 0 || wr >= WN || wc < 0 || wc >= WN) return;
        const key = `${wr},${wc},${ori}`;
        if (seen.has(key)) return;
        seen.add(key);
        if (canPlaceWallGeom(wallMap, wr, wc, ori)) {
            cands.push({ wr, wc, ori });
        }
    };

    // Vicino al bersaglio (raggio 2 intersezioni)
    for (let dr = -2; dr <= 1; dr++) {
        for (let dc = -2; dc <= 1; dc++) {
            tryAdd(tr + dr, tc + dc, 'H');
            tryAdd(tr + dr, tc + dc, 'V');
        }
    }
    // Vicino a sé stessi per proteggere il proprio corridoio
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            tryAdd(mr + dr, mc + dc, 'H');
            tryAdd(mr + dr, mc + dc, 'V');
        }
    }
    return cands;
}

export function computeQuoridorAIMove(forSym = 'O', forceHard = false) {
    const d = ArcadeState.data;
    const opp = forSym === 'X' ? 'O' : 'X';
    const myGoal = forSym === 'X' ? 0 : 8;
    const oppGoal = opp === 'X' ? 0 : 8;
    const diff = forceHard ? 'hard' : ArcadeState.diff;
    const bhSet = getBhSet(d);

    const pawnMoves = getQuoridorPawnMoves(d.wallMap, bhSet, d.pos, forSym);

    // Se può vincere immediatamente in 1 passo/salto, fallo subito!
    const winStep = pawnMoves.find(m => m.r === myGoal);
    if (winStep) return { type: 'move', r: winStep.r, c: winStep.c, isJump: winStep.isJump };

    // Difficoltà Facile: avanza per lo più col pedone o piazza un muro semplice occasionale
    if (diff === 'easy' && Math.random() < 0.55 && pawnMoves.length > 0) {
        return { type: 'move', ...pawnMoves[Math.floor(Math.random() * pawnMoves.length)] };
    }

    const baseMy = bfsQuoridorShortest(d.wallMap, bhSet, d.pos[forSym][0], d.pos[forSym][1], myGoal).dist;
    const baseOpp = bfsQuoridorShortest(d.wallMap, bhSet, d.pos[opp][0], d.pos[opp][1], oppGoal).dist;

    const candidates = [];

    // 3 personalità Quoridor visibilmente distinte:
    // - aggressive (Labirintista): piazza muri già dai primi turni per deviare l'utente sui corridoi laterali
    // - positional (Velocista): corre rapido e risparmia i muri per il finale
    // - tactical / creative (Ombra): segue la colonna dell'avversario per forzare salti faccia-a-faccia
    const styleId = ArcadeState.botStyle?.id || 'tactical';
    const prefCol = (styleId === 'tactical' || styleId === 'creative')
        ? d.pos[opp][1]
        : (4 + (ArcadeState.botStyle?.pos || 0) * 2.2);
    const styleWallBias = styleId === 'aggressive' ? 4.2 : (styleId === 'positional' ? -3.0 : 1.0);

    // 1. Valuta tutte le mosse del pedone (inclusi i salti frontali/diagonali!)
    for (const mv of pawnMoves) {
        const myD = bfsQuoridorShortest(d.wallMap, bhSet, mv.r, mv.c, myGoal).dist;
        const oppD = baseOpp;
        const sc = (oppD - myD) * 14 + (mv.isJump ? 3.5 : 0) - Math.abs(mv.c - prefCol) * 0.65 + (Math.random() - 0.5) * 3.5;
        candidates.push({ move: { type: 'move', r: mv.r, c: mv.c, isJump: mv.isJump }, score: sc });
    }

    // 2. Valuta i piazzamenti muro strategici se ha ancora muri disponibili
    if (d.wallsLeft[forSym] > 0 && (diff !== 'easy' || Math.random() < 0.35)) {
        const cands = collectCandidateWalls(d.wallMap, bhSet, d.pos, opp);
        const topWalls = [];

        for (const w of cands) {
            d.wallMap[w.wr][w.wc] = w.ori;
            const myD = bfsQuoridorShortest(d.wallMap, bhSet, d.pos[forSym][0], d.pos[forSym][1], myGoal).dist;
            const oppD = bfsQuoridorShortest(d.wallMap, bhSet, d.pos[opp][0], d.pos[opp][1], oppGoal).dist;
            d.wallMap[w.wr][w.wc] = null;

            if (myD >= 999 || oppD >= 999) continue; // Illegale per regola Fair-Play!

            const netGain = (oppD - baseOpp) - (myD - baseMy);
            // Considera solo muri che allungano concretamente la strada all'avversario!
            if (oppD > baseOpp && netGain >= 1) {
                const urgency = oppD <= 4 || baseOpp <= baseMy ? 2.5 : -2.2;
                const wallCost = 9.5 - urgency - styleWallBias;
                const sc = (oppD - myD) * 14 - wallCost + netGain * 2.2 + (Math.random() - 0.5) * 3;
                topWalls.push({ w, sc });
            }
        }

        topWalls.sort((a, b) => b.sc - a.sc);

        // In Hard: verifica a 2-ply i migliori 5 muri per non farsi intrappolare di rimbalzo!
        if (diff === 'hard' && topWalls.length > 0) {
            const checkSlice = topWalls.slice(0, 5);
            for (const item of checkSlice) {
                const { w } = item;
                d.wallMap[w.wr][w.wc] = w.ori;
                const oppReplies = getQuoridorPawnMoves(d.wallMap, bhSet, d.pos, opp);
                let worstReplyAdvantage = Infinity;
                for (const om of oppReplies) {
                    const oppAfter = bfsQuoridorShortest(d.wallMap, bhSet, om.r, om.c, oppGoal).dist;
                    const myAfter = bfsQuoridorShortest(d.wallMap, bhSet, d.pos[forSym][0], d.pos[forSym][1], myGoal).dist;
                    const adv = (oppAfter + 1 - myAfter) * 14 - 7.5;
                    if (adv < worstReplyAdvantage) worstReplyAdvantage = adv;
                }
                d.wallMap[w.wr][w.wc] = null;
                const finalSc = Number.isFinite(worstReplyAdvantage) ? worstReplyAdvantage : item.sc;
                candidates.push({ move: { type: 'wall', wr: w.wr, wc: w.wc, ori: w.ori }, score: finalSc });
            }
        } else {
            topWalls.slice(0, 3).forEach(item => {
                candidates.push({ move: { type: 'wall', ...item.w }, score: item.sc });
            });
        }
    }

    return pickVariedBestMove(candidates, diff, 16, 5000);
}

export function scheduleQuoridorAI() {
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.isThinking = true;
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    const wallsUsed = 10 - (ArcadeState.data?.wallsLeft?.[aiSym] ?? 10);
    const delay = getBotThinkDelayMs(wallsUsed === 0 ? 'normal' : 'deep');
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'quoridor' || ArcadeState.currentPlayer !== aiSym) return;
        const act = computeQuoridorAIMove(aiSym, false);
        if (act) executeQuoridorAction(act);
    }, delay);
}

registerGame('quoridor', {
    init: initQuoridor,
    render: renderQuoridor,
    updateHUD: updateQuoridorHUD,
    scheduleAI: scheduleQuoridorAI,
    aiOpeningMove() {
        updateQuoridorHUD();
        renderQuoridor();
        scheduleQuoridorAI();
    },
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.wallMap = snap.wallMap;
        d.wallOwners = snap.wallOwners;
        d.pos = snap.pos;
        d.wallsLeft = snap.wallsLeft;
        d.breakers = snap.breakers;
        d.breakerMode = false;
        d.previewWall = null;
        d.lastPawnMove = null;
        d.lastWall = null;
        d.hintAction = null;
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderQuoridor();
        updateQuoridorHUD();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            wallMap: d.wallMap,
            wallOwners: d.wallOwners,
            pos: d.pos,
            wallsLeft: d.wallsLeft,
            bhList: d.bhList || [],
            breakers: d.breakers || { X: 1, O: 1 },
            lastPawnMove: d.lastPawnMove || null,
            lastWall: d.lastWall || null
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.wallMap = s.wallMap;
        d.wallOwners = s.wallOwners || emptyWallMap();
        d.pos = s.pos;
        d.wallsLeft = s.wallsLeft;
        d.bhList = s.bhList || [];
        if (s.breakers) d.breakers = s.breakers;
        d.lastPawnMove = s.lastPawnMove || null;
        d.lastWall = s.lastWall || null;
        d.previewWall = null;
        d.breakerMode = false;
        d.hintAction = null;
        renderQuoridor();
        updateQuoridorHUD();
    }
});
