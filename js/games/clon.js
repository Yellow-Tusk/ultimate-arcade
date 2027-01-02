// =========================================================================
// ULTIMATE ARCADE — CLON (SOLITARIO KLONDIKE • 52 CARTE • PURO SOLITARIO)
// - Draw 1 (Facile/Media) / Draw 3 (Difficile/Estrema)
// - Tap intelligente (auto-fondazione / auto-colonna) + selezione manuale
// - Undo completo, Auto-Completa animato, animazioni 3D fly/deal/flip
// - Altezza fissa (zero layout shift anche con colonne molto lunghe)
// =========================================================================
import { ArcadeState, appStats, saveStats, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, setArcTurnUI, finishArcadeGame, showFloatingScoreBadge
} from '../core/arcade-engine.js';
import { captureElementRect, flyCard3D, dealCards3D } from '../core/anim3d.js';

const SUITS = [
    { id: 'S', icon: '♠', color: '#e2e8f0', red: false },
    { id: 'H', icon: '♥', color: '#f43f5e', red: true },
    { id: 'D', icon: '♦', color: '#fb7185', red: true },
    { id: 'C', icon: '♣', color: '#38bdf8', red: false }
];
const SUIT_MAP = Object.fromEntries(SUITS.map(s => [s.id, s]));
const RANK_LBL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function createShuffled52() {
    const deck = [];
    for (const s of SUITS) {
        for (let r = 1; r <= 13; r++) {
            deck.push({ s: s.id, r, up: false });
        }
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

export function canPlaceOnTableau(card, destCol) {
    if (!destCol || destCol.length === 0) return card.r === 13;
    const top = destCol[destCol.length - 1];
    if (!top.up) return false;
    return SUIT_MAP[card.s].red !== SUIT_MAP[top.s].red && card.r === top.r - 1;
}

export function canPlaceOnFoundation(card, pile) {
    if (!pile || pile.length === 0) return card.r === 1;
    const top = pile[pile.length - 1];
    return top.s === card.s && card.r === top.r + 1;
}

function renderMiniCardHTML(card, opts = {}) {
    if (!card || !card.up) {
        return `<div class="clon-card clon-card-back${opts.selected ? ' clon-sel' : ''}"></div>`;
    }
    const sm = SUIT_MAP[card.s] || SUITS[0];
    return `<div class="clon-card clon-card-face${sm.red ? ' clon-red' : ' clon-blk'}${opts.selected ? ' clon-sel' : ''}${opts.flipped ? ' clon-flip-3d' : ''}">
        <div class="clon-card-top">
            <span class="clon-rank">${RANK_LBL[card.r]}</span>
            <span class="clon-suit-sm">${sm.icon}</span>
        </div>
        <div class="clon-suit-mid">${sm.icon}</div>
    </div>`;
}

function cloneSnap(d) {
    return {
        stock: d.stock.map(c => ({ ...c })),
        waste: d.waste.map(c => ({ ...c })),
        foundations: {
            S: d.foundations.S.map(c => ({ ...c })),
            H: d.foundations.H.map(c => ({ ...c })),
            D: d.foundations.D.map(c => ({ ...c })),
            C: d.foundations.C.map(c => ({ ...c }))
        },
        tableau: d.tableau.map(col => col.map(c => ({ ...c }))),
        moves: d.moves,
        score: d.score
    };
}

function saveUndo() {
    const d = ArcadeState.data;
    d.history.push(cloneSnap(d));
    if (d.history.length > 40) d.history.shift();
}

export function initClon() {
    const deck = createShuffled52();
    const tableau = Array.from({ length: 7 }, () => []);
    for (let c = 0; c < 7; c++) {
        for (let r = 0; r <= c; r++) {
            const card = deck.pop();
            card.up = (r === c);
            tableau[c].push(card);
        }
    }
    const drawCount = (ArcadeState.diff === 'hard' || ArcadeState.diff === 'extreme') ? 3 : 1;

    ArcadeState.data = {
        stock: deck,
        waste: [],
        foundations: { S: [], H: [], D: [], C: [] },
        tableau,
        drawCount,
        selected: null, // { src: 'waste' } | { src: 'tab', col, idx }
        moves: 0,
        score: 0,
        justDealt: true,
        autoCompleting: false,
        history: []
    };
    ArcadeState.currentPlayer = 'X';
    updateClonHUD();
    renderClon();
}

export function updateClonHUD() {
    const d = ArcadeState.data;
    if (!d) return;
    setArcTurnUI('X', 'player-x');
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Pt: ${d.score}</span>
            <span class="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">Mosse: ${d.moves}</span>
            <span class="px-2 py-0.5 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-300">Pesca ${d.drawCount}</span>
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        undoBtn.classList.toggle('hidden', !d.history.length || !ArcadeState.isActive || d.autoCompleting);
    }
}

function isAutoCompleteReady(d) {
    if (!d || d.stock.length > 0 || d.waste.length > 0) return false;
    return d.tableau.every(col => col.every(c => c.up));
}

function checkWin(d) {
    const total = d.foundations.S.length + d.foundations.H.length + d.foundations.D.length + d.foundations.C.length;
    if (total === 52) {
        d.autoCompleting = false;
        const st = appStats.arcade.clon || (appStats.arcade.clon = { played: 0, wins: 0, losses: 0, draws: 0 });
        st.bestScore = Math.max(st.bestScore || 0, d.score);
        if (!st.bestMoves || d.moves < st.bestMoves) st.bestMoves = d.moves;
        saveStats();
        finishArcadeGame('X', 'SOLITARIO COMPLETATO!', `${d.score} punti in ${d.moves} mosse!`, `Record Pt: ${st.bestScore}`);
        return true;
    }
    return false;
}

export function renderClon() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !d) return;
    if (footer) footer.innerHTML = '';

    wrap.innerHTML = '';
    const shell = document.createElement('div');
    shell.className = 'clon-shell';

    // 1. Riga superiore fissa: Mazzo + Scarti | Spazio | 4 Fondazioni
    const topRow = document.createElement('div');
    topRow.className = 'clon-top-row';

    // Stock
    const stockBtn = document.createElement('button');
    stockBtn.type = 'button';
    stockBtn.className = 'clon-slot clon-stock-slot';
    stockBtn.dataset.clonKey = 'stock';
    if (d.stock.length > 0) {
        stockBtn.innerHTML = `${renderMiniCardHTML({ up: false })}<span class="clon-stock-cnt">${d.stock.length}</span>`;
    } else {
        stockBtn.innerHTML = `<span class="clon-empty-glyph">↻</span>`;
    }
    if (canArcadeHumanAct() && !d.autoCompleting) {
        stockBtn.onclick = () => clonDrawStock();
    }
    topRow.appendChild(stockBtn);

    // Waste (mostra fino a 3 carte sfalsate solo in modalità Pesca 3, restando nella stessa larghezza di 2 slot!)
    const wasteBox = document.createElement('div');
    wasteBox.className = 'clon-waste-box';
    wasteBox.dataset.clonKey = 'waste';
    const showN = d.drawCount === 3 ? Math.min(3, d.waste.length) : Math.min(1, d.waste.length);
    const startW = d.waste.length - showN;
    for (let i = 0; i < showN; i++) {
        const card = d.waste[startW + i];
        const isTop = (i === showN - 1);
        const isSel = isTop && d.selected && d.selected.src === 'waste';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'clon-waste-card';
        btn.style.left = i === 0 ? '0px' : `calc(((100% + 0.25rem) / 2) * ${i * 0.5})`;
        btn.style.zIndex = String(10 + i);
        btn.innerHTML = renderMiniCardHTML(card, { selected: isSel });
        if (isTop && canArcadeHumanAct() && !d.autoCompleting) {
            btn.onclick = () => handleClonWasteTap();
        }
        wasteBox.appendChild(btn);
    }
    topRow.appendChild(wasteBox);

    // 4 Fondazioni (♠ ♥ ♦ ♣)
    SUITS.forEach(s => {
        const pile = d.foundations[s.id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'clon-slot clon-found-slot';
        btn.dataset.clonKey = `found-${s.id}`;
        if (pile.length > 0) {
            btn.innerHTML = renderMiniCardHTML(pile[pile.length - 1]);
        } else {
            btn.innerHTML = `<span class="clon-empty-glyph" style="color:${s.color};opacity:0.45;">${s.icon}</span>`;
        }
        if (canArcadeHumanAct() && !d.autoCompleting) {
            btn.onclick = () => handleClonFoundationTap(s.id);
        }
        topRow.appendChild(btn);
    });
    shell.appendChild(topRow);

    // 2. Tableau 7 colonne (altezza FISSA — overlap verticale dinamico per ogni colonna!)
    const tab = document.createElement('div');
    tab.className = 'clon-tableau';
    const maxColHeight = 290;

    d.tableau.forEach((col, cIdx) => {
        const colEl = document.createElement('div');
        colEl.className = 'clon-col';
        colEl.dataset.clonKey = `col-${cIdx}`;

        if (col.length === 0) {
            const empty = document.createElement('button');
            empty.type = 'button';
            empty.className = 'clon-slot clon-col-empty';
            empty.innerHTML = `<span class="clon-empty-glyph opacity-30">K</span>`;
            if (canArcadeHumanAct() && !d.autoCompleting) {
                empty.onclick = () => handleClonColumnTap(cIdx, -1);
            }
            colEl.appendChild(empty);
        } else {
            const downCnt = col.filter(c => !c.up).length;
            const upCnt = col.length - downCnt;
            const estH = downCnt * 12 + Math.max(0, upCnt - 1) * 24 + 68;
            const scale = estH > maxColHeight ? (maxColHeight - 68) / Math.max(1, estH - 68) : 1;
            const stepDown = Math.max(6, Math.round(12 * scale));
            const stepUp = Math.max(13, Math.round(24 * scale));

            let y = 0;
            col.forEach((card, idx) => {
                const isSel = d.selected && d.selected.src === 'tab' && d.selected.col === cIdx && idx >= d.selected.idx;
                const flippedNow = !!(d._lastFlip && d._lastFlip.col === cIdx && d._lastFlip.idx === idx);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'clon-tab-card';
                btn.style.top = `${y}px`;
                btn.style.zIndex = String(10 + idx);
                btn.innerHTML = renderMiniCardHTML(card, { selected: isSel, flipped: flippedNow });
                if (card.up && canArcadeHumanAct() && !d.autoCompleting) {
                    btn.onclick = (e) => { e.stopPropagation(); handleClonColumnTap(cIdx, idx); };
                }
                colEl.appendChild(btn);
                y += card.up ? stepUp : stepDown;
            });
        }
        tab.appendChild(colEl);
    });
    d._lastFlip = null;
    shell.appendChild(tab);

    // 3. Barra fissa inferiore (Auto-Completa sempre nello stesso slot!)
    const autoReady = isAutoCompleteReady(d);
    const bar = document.createElement('div');
    bar.className = 'clon-action-bar';
    bar.innerHTML = `
        <button type="button" onclick="clonAutoComplete()" ${!autoReady || d.autoCompleting ? 'disabled' : ''} class="clon-auto-btn ${autoReady && !d.autoCompleting ? 'clon-auto-ready' : ''}">
            ${d.autoCompleting ? '✨ Completamento...' : (autoReady ? '⚡ Auto-Completa' : 'Tap = muovi carta • ↻ = ricicla mazzo')}
        </button>
    `;
    shell.appendChild(bar);
    wrap.appendChild(shell);

    if (d._pendingFly) {
        const pf = d._pendingFly;
        d._pendingFly = null;
        const destContainer = shell.querySelector(`[data-clon-key="${pf.toKey}"]`);
        const cards = destContainer ? destContainer.querySelectorAll('.clon-card') : [];
        const destEl = cards.length ? cards[cards.length - 1] : destContainer;
        if (destEl && pf.fromRect) {
            flyCard3D(pf.fromRect, destEl, { duration: 360, flipFromBack: !!pf.flip });
        }
    }
    if (d.justDealt) {
        d.justDealt = false;
        const topCards = shell.querySelectorAll('.clon-col .clon-tab-card:last-child');
        if (topCards.length) dealCards3D(stockBtn, topCards, { stagger: 45, duration: 420 });
    }
}

function captureKeyRect(key) {
    if (typeof document === 'undefined') return null;
    const container = document.querySelector(`#arc-board-wrapper [data-clon-key="${key}"]`);
    if (!container) return null;
    const cards = container.querySelectorAll('.clon-card');
    return captureElementRect(cards.length ? cards[cards.length - 1] : container);
}

export function clonDrawStock() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.autoCompleting) return;
    d.selected = null;
    saveUndo();
    const fromRect = captureKeyRect('stock');
    if (d.stock.length === 0) {
        if (d.waste.length === 0) return;
        d.stock = d.waste.reverse().map(c => ({ ...c, up: false }));
        d.waste = [];
        d.score = Math.max(0, d.score - 20);
        playSound('flip');
    } else {
        const take = Math.min(d.drawCount, d.stock.length);
        for (let i = 0; i < take; i++) {
            const c = d.stock.pop();
            c.up = true;
            d.waste.push(c);
        }
        d._pendingFly = { fromRect, toKey: 'waste', flip: true };
        playSound('flip');
    }
    d.moves++;
    triggerVibe(8);
    updateClonHUD();
    renderClon();
}

function uncoverTopIfNeeded(colIdx) {
    const col = ArcadeState.data.tableau[colIdx];
    if (col.length > 0 && !col[col.length - 1].up) {
        col[col.length - 1].up = true;
        ArcadeState.data._lastFlip = { col: colIdx, idx: col.length - 1 };
        ArcadeState.data.score += 5;
    }
}

function tryAutoMoveCards(movingCards, fromKey, onMoved) {
    const d = ArcadeState.data;
    if (movingCards.length === 1) {
        const c = movingCards[0];
        if (canPlaceOnFoundation(c, d.foundations[c.s])) {
            const fromRect = captureKeyRect(fromKey);
            saveUndo();
            onMoved();
            d.foundations[c.s].push(c);
            d.score += 10;
            d.moves++;
            d._pendingFly = { fromRect, toKey: `found-${c.s}` };
            playSound('win-small');
            triggerVibe(14);
            updateClonHUD();
            renderClon();
            checkWin(d);
            return true;
        }
    }
    // Preferisci colonne NON vuote prima di spostare un Re su colonna vuota
    const card = movingCards[0];
    let targetCol = -1;
    for (let c = 0; c < 7; c++) {
        if (`col-${c}` === fromKey) continue;
        if (d.tableau[c].length > 0 && canPlaceOnTableau(card, d.tableau[c])) {
            targetCol = c;
            break;
        }
    }
    if (targetCol === -1 && card.r === 13) {
        for (let c = 0; c < 7; c++) {
            if (`col-${c}` === fromKey) continue;
            if (d.tableau[c].length === 0) {
                targetCol = c;
                break;
            }
        }
    }
    if (targetCol !== -1) {
        const fromRect = captureKeyRect(fromKey);
        saveUndo();
        onMoved();
        d.tableau[targetCol].push(...movingCards);
        d.score += 5;
        d.moves++;
        d._pendingFly = { fromRect, toKey: `col-${targetCol}` };
        playSound('place');
        triggerVibe(10);
        updateClonHUD();
        renderClon();
        return true;
    }
    return false;
}

export function handleClonWasteTap() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || !d.waste.length || d.autoCompleting) return;
    if (d.selected && d.selected.src === 'waste') {
        d.selected = null;
        renderClon();
        return;
    }
    const card = d.waste[d.waste.length - 1];
    const moved = tryAutoMoveCards([card], 'waste', () => { d.waste.pop(); });
    if (!moved) {
        playSound('error');
        d.selected = null;
        renderClon();
    } else {
        d.selected = null;
    }
}

export function handleClonFoundationTap(suitId) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.autoCompleting || !d.selected) return;
    const sel = d.selected;
    let card = null;
    if (sel.src === 'waste') card = d.waste[d.waste.length - 1];
    else if (sel.src === 'tab' && sel.idx === d.tableau[sel.col].length - 1) card = d.tableau[sel.col][sel.idx];
    if (!card || card.s !== suitId || !canPlaceOnFoundation(card, d.foundations[suitId])) {
        d.selected = null;
        renderClon();
        return;
    }
    const fromKey = sel.src === 'waste' ? 'waste' : `col-${sel.col}`;
    const fromRect = captureKeyRect(fromKey);
    saveUndo();
    if (sel.src === 'waste') d.waste.pop();
    else { d.tableau[sel.col].pop(); uncoverTopIfNeeded(sel.col); }
    d.foundations[suitId].push(card);
    d.selected = null;
    d.moves++;
    d.score += 10;
    d._pendingFly = { fromRect, toKey: `found-${suitId}` };
    playSound('win-small');
    updateClonHUD();
    renderClon();
    checkWin(d);
}

export function handleClonColumnTap(colIdx, cardIdx) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.autoCompleting) return;

    // Se abbiamo una selezione precedente, proviamo prima a spostare qui
    if (d.selected) {
        const sel = d.selected;
        if (sel.src === 'tab' && sel.col === colIdx && sel.idx === cardIdx) {
            d.selected = null;
            renderClon();
            return;
        }
        const moving = sel.src === 'waste' ? [d.waste[d.waste.length - 1]] : d.tableau[sel.col].slice(sel.idx);
        if (moving.length && canPlaceOnTableau(moving[0], d.tableau[colIdx])) {
            const fromKey = sel.src === 'waste' ? 'waste' : `col-${sel.col}`;
            const fromRect = captureKeyRect(fromKey);
            saveUndo();
            if (sel.src === 'waste') d.waste.pop();
            else {
                d.tableau[sel.col].splice(sel.idx);
                uncoverTopIfNeeded(sel.col);
            }
            d.tableau[colIdx].push(...moving);
            d.selected = null;
            d.moves++;
            d.score += 5;
            d._pendingFly = { fromRect, toKey: `col-${colIdx}` };
            playSound('place');
            updateClonHUD();
            renderClon();
            return;
        }
        d.selected = null;
    }

    if (cardIdx < 0) return;
    const col = d.tableau[colIdx];
    const moving = col.slice(cardIdx);
    if (!moving.length || !moving[0].up) return;

    const moved = tryAutoMoveCards(moving, `col-${colIdx}`, () => {
        col.splice(cardIdx);
        uncoverTopIfNeeded(colIdx);
    });
    if (!moved) {
        // Se non esiste mossa automatica ovvia, lascia selezionata la carta (per spostarla manualmente)
        d.selected = { src: 'tab', col: colIdx, idx: cardIdx };
        playSound('pop');
        renderClon();
    }
}

export function clonAutoComplete() {
    const d = ArcadeState.data;
    if (!isAutoCompleteReady(d) || d.autoCompleting) return;
    d.autoCompleting = true;
    showFloatingScoreBadge('⚡ AUTO-COMPLETA!', 'amber');

    const step = () => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'clon') {
            d.autoCompleting = false;
            return;
        }
        for (let c = 0; c < 7; c++) {
            const col = d.tableau[c];
            if (!col.length) continue;
            const card = col[col.length - 1];
            if (canPlaceOnFoundation(card, d.foundations[card.s])) {
                const fromRect = captureKeyRect(`col-${c}`);
                col.pop();
                d.foundations[card.s].push(card);
                d.score += 10;
                d.moves++;
                d._pendingFly = { fromRect, toKey: `found-${card.s}` };
                playSound('pop');
                updateClonHUD();
                renderClon();
                if (checkWin(d)) return;
                ArcadeState.flipTimeout = setTimeout(step, 140);
                return;
            }
        }
        d.autoCompleting = false;
        renderClon();
    };
    step();
}

registerGame('clon', {
    init: initClon,
    render: renderClon,
    updateHUD: updateClonHUD,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || d.autoCompleting || !d.history.length) return;
        const snap = d.history.pop();
        d.stock = snap.stock;
        d.waste = snap.waste;
        d.foundations = snap.foundations;
        d.tableau = snap.tableau;
        d.moves = snap.moves;
        d.score = snap.score;
        d.selected = null;
        playSound('pop');
        updateClonHUD();
        renderClon();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            stock: d.stock, waste: d.waste, foundations: d.foundations,
            tableau: d.tableau, drawCount: d.drawCount, moves: d.moves, score: d.score
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.stock = s.stock || [];
        d.waste = s.waste || [];
        d.foundations = s.foundations || { S: [], H: [], D: [], C: [] };
        d.tableau = s.tableau || Array.from({ length: 7 }, () => []);
        d.drawCount = s.drawCount || 1;
        d.moves = s.moves || 0;
        d.score = s.score || 0;
        d.selected = null;
        d.autoCompleting = false;
        updateClonHUD();
        renderClon();
    }
});
