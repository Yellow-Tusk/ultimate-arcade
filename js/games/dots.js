// =========================================================================
// PUNTI E LINEE NEON (Dots & Boxes — Regole Ufficiali Édouard Lucas:
// Griglia 6×6 Punti / 25 Box, Chiusura = Turno Extra Obbligatorio & Catene)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame
} from '../core/arcade-engine.js';

const BOX_N = 5; // 5x5 = 25 quadrati (numero dispari da torneo: zero pareggi standard!)
const DOT_N = BOX_N + 1; // 6x6 puntini

export function initDots() {
    const hEdges = Array(DOT_N).fill(null).map(() => Array(BOX_N).fill(null));
    const vEdges = Array(BOX_N).fill(null).map(() => Array(DOT_N).fill(null));
    const boxes  = Array(BOX_N).fill(null).map(() => Array(BOX_N).fill(null));
    const bhBoxes = Array(BOX_N).fill(null).map(() => Array(BOX_N).fill(false));

    if (ArcadeState.variants.bh) {
        let placed = 0, guard = 0;
        while (placed < 2 && guard < 80) {
            guard++;
            const r = Math.floor(Math.random() * BOX_N);
            const c = Math.floor(Math.random() * BOX_N);
            if (!bhBoxes[r][c]) { bhBoxes[r][c] = true; placed++; }
        }
    }

    ArcadeState.data = {
        hEdges,
        vEdges,
        boxes,
        bhBoxes,
        scores: { X: 0, O: 0 },
        lastEdge: null,     // { t: 'H'|'V', r, c, sym }
        lastClaimed: [],    // [[r, c], ...]
        hintEdge: null,     // { t: 'H'|'V', r, c }
        puzzleTargetBoxes: 0,
        history: []
    };

    renderDots();
    updateDotsHUD();
    scheduleDotsTimer();
}

function scheduleDotsTimer() {
    startArcTimer(12, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

function cloneDotsSnap(d) {
    return {
        hEdges: d.hEdges.map(r => [...r]),
        vEdges: d.vEdges.map(r => [...r]),
        boxes: d.boxes.map(r => [...r]),
        scores: { ...d.scores },
        lastEdge: d.lastEdge ? { ...d.lastEdge } : null,
        cp: ArcadeState.currentPlayer
    };
}

function countBoxSides(hEdges, vEdges, r, c) {
    let n = 0;
    if (hEdges[r][c]) n++;
    if (hEdges[r + 1][c]) n++;
    if (vEdges[r][c]) n++;
    if (vEdges[r][c + 1]) n++;
    return n;
}

function getAdjacentBoxesForEdge(t, r, c) {
    const out = [];
    if (t === 'H') {
        if (r > 0) out.push([r - 1, c]);
        if (r < BOX_N) out.push([r, c]);
    } else {
        if (c > 0) out.push([r, c - 1]);
        if (c < BOX_N) out.push([r, c]);
    }
    return out;
}

function getAllOpenEdges(hEdges, vEdges) {
    const list = [];
    for (let r = 0; r < DOT_N; r++) {
        for (let c = 0; c < BOX_N; c++) {
            if (!hEdges[r][c]) list.push({ t: 'H', r, c });
        }
    }
    for (let r = 0; r < BOX_N; r++) {
        for (let c = 0; c < DOT_N; c++) {
            if (!vEdges[r][c]) list.push({ t: 'V', r, c });
        }
    }
    return list;
}

export function updateDotsHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        const claimed = d.boxes.reduce((acc, row) => acc + row.filter(Boolean).length, 0);
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${d.scores.X}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${d.scores.O}</span>
            <span class="px-2 py-1 rounded bg-black/20 border opacity-80" style="border-color: var(--border-color);">${ArcadeState.variants.inversa ? 'Inversa' : `${claimed}/25`}</span>
        `;
    }

    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking && ArcadeState.mode !== 'online' && ArcadeState.mode !== 'spectator';
        undoBtn.classList.toggle('hidden', !canU);
    }
}

export function renderDots() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap) return;
    if (footer && footer.innerHTML !== '') footer.innerHTML = '';

    const canAct = canArcadeHumanAct();
    const claimSet = new Set((d.lastClaimed || []).map(([r, c]) => `${r}-${c}`));
    const gridLen = BOX_N * 2 + 1; // 11x11 = 121 nodi

    // Costruisce la griglia DOM una sola volta e poi la aggiorna sul posto senza ricreare i nodi
    // (elimina qualsiasi sfarfallio o ri-animazione delle linee già tracciate!)
    let board = wrap.children && wrap.children[0] && wrap.children[0].className === 'dots-board'
        ? wrap.children[0]
        : null;

    if (!board || !board.children || board.children.length !== gridLen * gridLen) {
        wrap.innerHTML = '';
        board = document.createElement('div');
        board.className = 'dots-board';
        for (let gr = 0; gr < gridLen; gr++) {
            for (let gc = 0; gc < gridLen; gc++) {
                const rEven = gr % 2 === 0;
                const cEven = gc % 2 === 0;
                if (rEven && cEven) {
                    const dot = document.createElement('div');
                    dot.className = 'dots-node';
                    board.appendChild(dot);
                } else if (rEven || cEven) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    board.appendChild(btn);
                } else {
                    const box = document.createElement('div');
                    box.className = 'dots-box';
                    board.appendChild(box);
                }
            }
        }
        wrap.appendChild(board);
    }

    let idx = 0;
    for (let gr = 0; gr < gridLen; gr++) {
        for (let gc = 0; gc < gridLen; gc++) {
            const el = board.children[idx++];
            const rEven = gr % 2 === 0;
            const cEven = gc % 2 === 0;

            if (rEven && cEven) continue;

            if (rEven && !cEven) {
                const r = gr >> 1;
                const c = (gc - 1) >> 1;
                const owner = d.hEdges[r][c];
                const isLast = d.lastEdge && d.lastEdge.t === 'H' && d.lastEdge.r === r && d.lastEdge.c === c;
                const isHint = d.hintEdge && d.hintEdge.t === 'H' && d.hintEdge.r === r && d.hintEdge.c === c;

                const nextCls = 'dots-edge dots-edge-h'
                    + (owner ? ` dots-drawn dots-drawn-${owner.toLowerCase()}` : (canAct ? ' dots-open' : ''))
                    + (isLast ? ' dots-edge-last' : '')
                    + (isHint ? ' ua-hint-pulse' : '');
                if (el.className !== nextCls) el.className = nextCls;
                el.disabled = !!owner || !canAct;
                el.onclick = (!owner && canAct) ? () => handleDotsEdgeClick('H', r, c) : null;
            } else if (!rEven && cEven) {
                const r = (gr - 1) >> 1;
                const c = gc >> 1;
                const owner = d.vEdges[r][c];
                const isLast = d.lastEdge && d.lastEdge.t === 'V' && d.lastEdge.r === r && d.lastEdge.c === c;
                const isHint = d.hintEdge && d.hintEdge.t === 'V' && d.hintEdge.r === r && d.hintEdge.c === c;

                const nextCls = 'dots-edge dots-edge-v'
                    + (owner ? ` dots-drawn dots-drawn-${owner.toLowerCase()}` : (canAct ? ' dots-open' : ''))
                    + (isLast ? ' dots-edge-last' : '')
                    + (isHint ? ' ua-hint-pulse' : '');
                if (el.className !== nextCls) el.className = nextCls;
                el.disabled = !!owner || !canAct;
                el.onclick = (!owner && canAct) ? () => handleDotsEdgeClick('V', r, c) : null;
            } else {
                const r = (gr - 1) >> 1;
                const c = (gc - 1) >> 1;
                const owner = d.boxes[r][c];
                const isBh = d.bhBoxes && d.bhBoxes[r][c];
                const justClaimed = claimSet.has(`${r}-${c}`);

                const nextCls = 'dots-box'
                    + (owner ? ` dots-box-${owner.toLowerCase()}` : '')
                    + (justClaimed ? ' dots-box-pop' : '');
                if (el.className !== nextCls) el.className = nextCls;

                let nextHtml = '';
                if (isBh && !owner) {
                    nextHtml = '<span class="black-hole" style="width:42%;height:42%;opacity:0.75;"></span>';
                } else if (owner) {
                    nextHtml = isBh
                        ? `<span class="dots-box-sym text-red-400">−1</span>`
                        : `<span class="dots-box-sym">${owner}</span>`;
                }
                if (el.innerHTML !== nextHtml) el.innerHTML = nextHtml;
            }
        }
    }
}

export function handleDotsEdgeClick(t, r, c) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const occupied = t === 'H' ? d.hEdges[r][c] : d.vEdges[r][c];
    if (occupied) {
        playSound('error');
        return;
    }
    if (ArcadeState.mode !== 'online') {
        d.history.push(cloneDotsSnap(d));
        if (d.history.length > 25) d.history.shift();
    }
    d.hintEdge = null;
    executeDotsMove(t, r, c);
}

export function executeDotsMove(t, r, c) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;

    if (t === 'H') d.hEdges[r][c] = mover;
    else d.vEdges[r][c] = mover;
    d.lastEdge = { t, r, c, sym: mover };

    const adj = getAdjacentBoxesForEdge(t, r, c);
    const newlyClaimed = [];
    let deltaScore = 0;
    let hitBh = false;

    for (const [br, bc] of adj) {
        if (!d.boxes[br][bc] && countBoxSides(d.hEdges, d.vEdges, br, bc) === 4) {
            d.boxes[br][bc] = mover;
            newlyClaimed.push([br, bc]);
            if (d.bhBoxes && d.bhBoxes[br][bc]) {
                d.scores[mover] -= 1;
                deltaScore -= 1;
                hitBh = true;
            } else {
                d.scores[mover] += 1;
                deltaScore += 1;
            }
        }
    }
    d.lastClaimed = newlyClaimed;

    if (newlyClaimed.length > 0) {
        if (hitBh) {
            playSound('flip');
            triggerVibe(14);
        } else {
            playSound(newlyClaimed.length === 2 ? 'merge' : 'pop');
            triggerVibe(12);
        }
    } else {
        playSound('pop');
        triggerVibe(8);
    }

    // Controlla obiettivo puzzle intermedio
    if (ArcadeState.subMode === 'puzzle' && d.puzzleTargetBoxes > 0 && mover === 'X') {
        if (d.scores.X >= d.puzzleTargetBoxes) {
            renderDots();
            updateDotsHUD();
            finishArcadeGame('X', 'PUZZLE RISOLTO!', `Hai conquistato ${d.scores.X} quadrati!`);
            return;
        }
    }

    // Controlla se tutti i 25 quadrati sono stati completati
    const totalClaimed = d.boxes.reduce((acc, row) => acc + row.filter(Boolean).length, 0);
    if (totalClaimed >= BOX_N * BOX_N) {
        renderDots();
        updateDotsHUD();
        const xS = d.scores.X;
        const oS = d.scores.O;
        let winner = 'D';
        if (xS !== oS) {
            winner = ArcadeState.variants.inversa ? (xS < oS ? 'X' : 'O') : (xS > oS ? 'X' : 'O');
        }
        const sub = winner === 'D'
            ? `Pareggio perfetto: ${xS} a ${oS}!`
            : `Quadrati conquistati: X ${xS} — O ${oS}${ArcadeState.variants.inversa ? ' (Inversa)' : ''}`;
        const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
        finishArcadeGame(winner, winner === 'D' ? 'PAREGGIO!' : `${winner} VINCE!`, sub, `Vittorie Punti & Linee: ${(appStats.arcade.dots?.wins || 0) + (winner === mySym ? 1 : 0)}`);
        return;
    }

    // Regola ufficiale: se hai chiuso almeno 1 quadrato, DEVI giocare un altro segmento!
    if (newlyClaimed.length > 0) {
        renderDots();
        updateDotsHUD();
        scheduleDotsTimer();
        if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) {
            AppCallbacks.syncArcadeOnlineMove();
        }
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (ArcadeState.mode === 'pc' && mover === aiSym && ArcadeState.isActive) {
            scheduleDotsAI(720);
        }
        return;
    }

    // Nessun quadrato chiuso -> passa il turno all'avversario
    ArcadeState.currentPlayer = mover === 'X' ? 'O' : 'X';
    renderDots();
    updateDotsHUD();

    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
    scheduleDotsTimer();

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym && ArcadeState.isActive) {
        scheduleDotsAI(850);
    }
}

// =========================================================================
// INTELLIGENZA ARTIFICIALE DOTS & BOXES (Catene + Double-Cross Ufficiale!)
// =========================================================================
function cloneEdges(hEdges, vEdges) {
    return {
        h: hEdges.map(r => [...r]),
        v: vEdges.map(r => [...r])
    };
}

function findThirdSideEdges(h, v) {
    const out = [];
    for (let r = 0; r < BOX_N; r++) {
        for (let c = 0; c < BOX_N; c++) {
            if (countBoxSides(h, v, r, c) === 3) {
                if (!h[r][c]) out.push({ t: 'H', r, c, box: [r, c] });
                else if (!h[r + 1][c]) out.push({ t: 'H', r: r + 1, c, box: [r, c] });
                else if (!v[r][c]) out.push({ t: 'V', r, c, box: [r, c] });
                else if (!v[r][c + 1]) out.push({ t: 'V', r, c: c + 1, box: [r, c] });
            }
        }
    }
    return out;
}

// Simula quanti box verrebbero regalati giocando l'arco `edge` (lunghezza della catena aperta)
function countGivenChainSize(hEdges, vEdges, edge) {
    const { h, v } = cloneEdges(hEdges, vEdges);
    if (edge.t === 'H') h[edge.r][edge.c] = 'T';
    else v[edge.r][edge.c] = 'T';

    let given = 0;
    let guard = 0;
    while (guard++ < 40) {
        const caps = findThirdSideEdges(h, v);
        if (caps.length === 0) break;
        const mv = caps[0];
        if (mv.t === 'H') h[mv.r][mv.c] = 'T';
        else v[mv.r][mv.c] = 'T';
        // Conta se chiude 1 o 2 box
        for (const [br, bc] of getAdjacentBoxesForEdge(mv.t, mv.r, mv.c)) {
            if (countBoxSides(h, v, br, bc) === 4) given++;
        }
    }
    return given;
}

export function computeDotsAIMove() {
    const d = ArcadeState.data;
    const inv = !!ArcadeState.variants.inversa;
    const open = getAllOpenEdges(d.hEdges, d.vEdges);
    if (open.length === 0) return null;

    // Separa le mosse in:
    // 1) Mosse di cattura immediata (adiacenti a box con 3 lati)
    // 2) Mosse sicure (nessun box adiacente ha già 2 o 3 lati)
    // 3) Mosse di sacrificio (creano il 3° lato di almeno un box da 2 lati)
    const captures = [];
    const safe = [];
    const sacrifices = [];

    for (const e of open) {
        const adj = getAdjacentBoxesForEdge(e.t, e.r, e.c);
        const sides = adj.map(([br, bc]) => countBoxSides(d.hEdges, d.vEdges, br, bc));
        if (sides.includes(3)) {
            captures.push(e);
        } else if (sides.every(s => s < 2)) {
            safe.push(e);
        } else {
            sacrifices.push(e);
        }
    }

    // Difficoltà Facile: a volte gioca casuale anche se non ottimale
    if (ArcadeState.diff === 'easy' && Math.random() < 0.45) {
        if (captures.length > 0 && !inv && Math.random() < 0.65) return captures[0];
        return open[Math.floor(Math.random() * open.length)];
    }

    // Modalità Inversa (Nimstring: evitare di chiudere quadrati!)
    if (inv) {
        if (safe.length > 0) return safe[Math.floor(Math.random() * safe.length)];
        if (sacrifices.length > 0) {
            // Regaliamo la catena PIÙ LUNGA possibile all'avversario!
            let bestE = sacrifices[0], maxG = -1;
            for (const e of sacrifices) {
                const g = countGivenChainSize(d.hEdges, d.vEdges, e);
                if (g > maxG) { maxG = g; bestE = e; }
            }
            return bestE;
        }
        return captures[0];
    }

    // Modalità Standard:
    // 1. Se ci sono catture disponibili:
    if (captures.length > 0) {
        // Preferisci chiudere box senza Buco Nero!
        const nonBhCaps = captures.filter(e => {
            const adj = getAdjacentBoxesForEdge(e.t, e.r, e.c);
            return !adj.some(([br, bc]) => countBoxSides(d.hEdges, d.vEdges, br, bc) === 3 && d.bhBoxes?.[br]?.[bc]);
        });

        // Strategia avanzata DOUBLE-CROSS (solo Hard quando non ci sono più mosse sicure!):
        // Se restano esattamente 2 box nella catena corrente (1 mossa cattura 1 box e ne lascia 1,
        // mentre la mossa esterna sacrifica entrambi i 2 box in un colpo lasciando il turno all'avversario!)
        // e sul resto della plancia restano >= 4 box chiusi in altre catene, esegui il Double-Cross!
        if (ArcadeState.diff === 'hard' && safe.length === 0 && sacrifices.length > 0) {
            const unclaimedTotal = d.boxes.reduce((acc, row) => acc + row.filter(v => !v).length, 0);
            if (captures.length === 1 && unclaimedTotal >= 6) {
                const cap = captures[0];
                // Verifica se giocando `cap` apriremmo esattamente 1 ultimo box (catena da 2 rimasta)
                const { h, v } = cloneEdges(d.hEdges, d.vEdges);
                if (cap.t === 'H') h[cap.r][cap.c] = 'O'; else v[cap.r][cap.c] = 'O';
                const nextCaps = findThirdSideEdges(h, v);
                if (nextCaps.length === 1) {
                    const lastEdge = nextCaps[0];
                    // Verifica che `lastEdge` sia ancora libera e chiuda 2 box insieme per l'avversario (hard-hearted handout)!
                    const adjBoxes = getAdjacentBoxesForEdge(lastEdge.t, lastEdge.r, lastEdge.c);
                    const twoSidedNow = adjBoxes.filter(([br, bc]) => !d.boxes[br][bc]).length;
                    if (twoSidedNow === 2) {
                        return { t: lastEdge.t, r: lastEdge.r, c: lastEdge.c };
                    }
                }
            }
        }

        const pool = (nonBhCaps.length > 0 ? nonBhCaps : captures).slice();
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        // Preferisci mosse che chiudono 2 box contemporaneamente!
        const doubleCap = pool.find(e => {
            const adj = getAdjacentBoxesForEdge(e.t, e.r, e.c);
            return adj.filter(([br, bc]) => countBoxSides(d.hEdges, d.vEdges, br, bc) === 3).length === 2;
        });
        return doubleCap || pool[0];
    }

    // 2. Se ci sono mosse sicure (non regalano il 3° lato):
    if (safe.length > 0) {
        if (ArcadeState.diff === 'hard') {
            const prefR = 2.5 + (ArcadeState.botStyle?.pos || 0) * 0.9;
            const prefC = 2.5 + (ArcadeState.botStyle?.aggr || 0) * 0.9;
            safe.sort((a, b) => {
                const da = Math.abs(a.r - prefR) + Math.abs(a.c - prefC);
                const db = Math.abs(b.r - prefR) + Math.abs(b.c - prefC);
                return da - db + (Math.random() - 0.5) * 2.2;
            });
            return safe[0];
        }
        return safe[Math.floor(Math.random() * safe.length)];
    }

    // 3. Fase finale (tutte le mosse aprono una catena): sacrifica la catena PIÙ PICCOLA (variando a parità)!
    let bestSacs = [sacrifices[0]];
    let minGiven = Infinity;
    for (const e of sacrifices) {
        const g = countGivenChainSize(d.hEdges, d.vEdges, e);
        if (g < minGiven) {
            minGiven = g;
            bestSacs = [e];
        } else if (g === minGiven) {
            bestSacs.push(e);
        }
    }
    return bestSacs[Math.floor(Math.random() * bestSacs.length)];
}

export function scheduleDotsAI(delayMs = 650) {
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.isThinking = true;
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'dots' || ArcadeState.currentPlayer !== aiSym) return;
        const mv = computeDotsAIMove();
        if (mv) executeDotsMove(mv.t, mv.r, mv.c);
    }, delayMs);
}

registerGame('dots', {
    init: initDots,
    render: renderDots,
    updateHUD: updateDotsHUD,
    scheduleAI: () => scheduleDotsAI(850),
    aiOpeningMove() {
        updateDotsHUD();
        renderDots();
        scheduleDotsAI(850);
    },
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.hEdges = snap.hEdges;
        d.vEdges = snap.vEdges;
        d.boxes = snap.boxes;
        d.scores = snap.scores;
        d.lastEdge = snap.lastEdge;
        d.lastClaimed = [];
        d.hintEdge = null;
        ArcadeState.currentPlayer = snap.cp;
        playSound('pop');
        renderDots();
        updateDotsHUD();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            hEdges: d.hEdges,
            vEdges: d.vEdges,
            boxes: d.boxes,
            bhBoxes: d.bhBoxes,
            scores: d.scores,
            lastEdge: d.lastEdge,
            lastClaimed: d.lastClaimed || []
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.hEdges = s.hEdges;
        d.vEdges = s.vEdges;
        d.boxes = s.boxes;
        if (s.bhBoxes) d.bhBoxes = s.bhBoxes;
        d.scores = s.scores || { X: 0, O: 0 };
        d.lastEdge = s.lastEdge || null;
        d.lastClaimed = s.lastClaimed || [];
        d.hintEdge = null;
        renderDots();
        updateDotsHUD();
    }
});
