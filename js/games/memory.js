// =========================================================================
// MEMORY NEON (16 / 24 Cards + Smooth 3D Front/Back Card Flip!)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame
} from '../core/arcade-engine.js';
import {
    canAnimate3D, dropPiece3D, celebrateMemoryMatch3D, shakeMemoryMismatch3D
} from '../core/anim3d.js';

const MEM_SYMBOLS = ['⚡', '💎', '🔥', '🚀', '🛡️', '🎯', '🌟', '🌀', '🔮', '👑', '🧬', '☄️'];

export function initMemory() {
    const total = ArcadeState.memSize === 24 ? 24 : 16;
    const pairCount = total / 2;
    const deck = [];
    for (let i = 0; i < pairCount; i++) {
        deck.push({ id: i * 2, sym: MEM_SYMBOLS[i], flipped: false, matchedBy: null });
        deck.push({ id: i * 2 + 1, sym: MEM_SYMBOLS[i], flipped: false, matchedBy: null });
    }
    deck.sort(() => Math.random() - 0.5);

    ArcadeState.data = {
        total,
        pairCount,
        deck,
        openIndices: [],
        scores: { X: 0, O: 0 },
        moves: 0,
        locked: false,
        aiMemory: {}
    };
    const tb = document.getElementById('arc-turn-box');
    if (ArcadeState.mode === 'solo' && tb) tb.classList.add('hidden');
    renderMemory(true);
    updateMemoryHUD();
    memStartTimer();
}

function memStartTimer() {
    startArcTimer(8, () => {
        if (ArcadeState.mode === 'solo') {
            finishArcadeGame('LOSE', 'TEMPO SCADUTO!', `Coppie trovate: ${ArcadeState.data.scores.X}/${ArcadeState.data.pairCount}`);
        } else {
            const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
            finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
        }
    });
}

export function updateMemoryHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    if (ArcadeState.mode !== 'solo') setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (!pills) return;
    if (ArcadeState.mode === 'solo') {
        pills.innerHTML = `
            <span class="px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Coppie: ${d.scores.X}/${d.pairCount}</span>
            <span class="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">Mosse: ${d.moves}</span>
        `;
    } else {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${d.scores.X}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${d.scores.O}</span>
        `;
    }
}

function pulseMemoryCardLift3D(idx) {
    if (!canAnimate3D() || typeof document === 'undefined') return;
    const grid = document.querySelector('#arc-board-wrapper .mem-grid-3d');
    const el = grid && grid.children ? grid.children[idx] : null;
    if (!el || typeof el.animate !== 'function') return;
    const prevZ = el.style.zIndex;
    el.style.zIndex = '25';
    const anim = el.animate([
        { transform: 'translateY(0px) scale(1)', offset: 0 },
        { transform: 'translateY(-8px) scale(1.07)', offset: 0.48 },
        { transform: 'translateY(1px) scale(0.98)', offset: 0.88 },
        { transform: 'translateY(0px) scale(1)', offset: 1 }
    ], {
        duration: 580,
        easing: 'cubic-bezier(0.24, 0.88, 0.32, 1)'
    });
    const done = () => { el.style.zIndex = prevZ; };
    anim.onfinish = done;
    anim.oncancel = done;
}

export function renderMemory(forceRebuild = false) {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    if (!wrap) return;

    const existingGrid = !forceRebuild && wrap.querySelector('.mem-grid-3d');
    if (existingGrid && existingGrid.children.length === d.deck.length) {
        // In-place update preserves smooth CSS 3D rotateY transition!
        d.deck.forEach((card, idx) => {
            const el = existingGrid.children[idx];
            if (!el) return;
            const isOpen = !!(card.flipped || card.matchedBy);
            let cls = 'mem-card-3d';
            if (isOpen) cls += ' is-flipped';
            if (card.matchedBy === 'X') cls += ' mem-matched-x';
            else if (card.matchedBy === 'O') cls += ' mem-matched-o';
            el.className = cls;
            const front = el.querySelector('.mem-face-front');
            if (front && front.textContent !== card.sym) front.textContent = card.sym;
        });
        return;
    }

    wrap.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = `mem-grid-3d ${d.total === 24 ? 'memory-board-24' : 'memory-board-16'}`;

    d.deck.forEach((card, idx) => {
        const el = document.createElement('div');
        const isOpen = !!(card.flipped || card.matchedBy);
        let cls = 'mem-card-3d';
        if (isOpen) cls += ' is-flipped';
        if (card.matchedBy === 'X') cls += ' mem-matched-x';
        else if (card.matchedBy === 'O') cls += ' mem-matched-o';
        el.className = cls;

        el.innerHTML = `
            <div class="mem-card-inner">
                <div class="mem-face mem-face-back"><span class="opacity-35 text-sm font-bold">?</span></div>
                <div class="mem-face mem-face-front">${card.sym}</div>
            </div>
        `;
        el.addEventListener('click', () => handleMemoryClick(idx));
        grid.appendChild(el);
    });
    wrap.appendChild(grid);

    if (forceRebuild && canAnimate3D()) {
        Array.from(grid.children).forEach((el, idx) => {
            if (typeof el.animate === 'function') {
                el.animate([
                    { transform: 'translateY(-14px) scale(0.88)', opacity: 0 },
                    { transform: 'translateY(0px) scale(1)', opacity: 1 }
                ], {
                    duration: 420,
                    delay: idx * 20,
                    fill: 'backwards',
                    easing: 'cubic-bezier(0.22, 0.88, 0.32, 1)'
                });
            }
        });
    }
}

export async function handleMemoryClick(idx) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.locked) return;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        const card = d.deck[idx];
        if (!card || card.flipped || card.matchedBy || (d.openIndices && d.openIndices.length >= 2)) return;
        d.locked = true;
        playSound('flip');
        triggerVibe(18);
        try {
            const res = await callOnlineAction({ action: 'memoryFlip', code: ArcadeState.roomCode, idx });
            if (res && res.openCount === 2) {
                clearTimeout(ArcadeState.flipTimeout);
                ArcadeState.flipTimeout = setTimeout(() => {
                    if (!ArcadeState.isActive || ArcadeState.currentGame !== 'memory') return;
                    callOnlineAction({ action: 'memoryResolve', code: ArcadeState.roomCode }).catch(() => {});
                }, 1050);
            } else {
                d.locked = false;
            }
        } catch (e) {
            d.locked = false;
        }
        return;
    }
    flipMemoryCard(idx);
}

function flipMemoryCard(idx) {
    const d = ArcadeState.data;
    const card = d.deck[idx];
    if (!card || card.flipped || card.matchedBy) return;

    card.flipped = true;
    d.openIndices.push(idx);
    const rememberChance = ArcadeState.diff === 'hard' ? 0.95 : (ArcadeState.diff === 'medium' ? 0.65 : 0.25);
    if (Math.random() < rememberChance) d.aiMemory[idx] = card.sym;

    playSound('flip');
    triggerVibe(18);
    renderMemory(false);
    pulseMemoryCardLift3D(idx);

    // Online live: mostra subito all'avversario ogni singola carta girata (sia la 1ª che la 2ª)!
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) {
        AppCallbacks.syncArcadeOnlineMove();
    }

    if (d.openIndices.length < 2) return;

    d.locked = true;
    d.moves++;
    const [i1, i2] = d.openIndices;
    const c1 = d.deck[i1], c2 = d.deck[i2];
    const mover = ArcadeState.currentPlayer;

    if (c1.sym === c2.sym) {
        ArcadeState.flipTimeout = setTimeout(() => {
            if (!ArcadeState.isActive) return;
            c1.matchedBy = mover;
            c2.matchedBy = mover;
            d.scores[mover]++;
            delete d.aiMemory[i1];
            delete d.aiMemory[i2];
            d.openIndices = [];
            d.locked = false;
            playSound('win-small');

            if (ArcadeState.variants.shuffle) {
                const hidden = d.deck.map((c, idx2) => (!c.matchedBy && !c.flipped) ? idx2 : -1).filter(i => i !== -1);
                if (hidden.length >= 2) {
                    hidden.sort(() => Math.random() - 0.5);
                    const a = hidden[0], b = hidden[1];
                    const tmp = d.deck[a]; d.deck[a] = d.deck[b]; d.deck[b] = tmp;
                    delete d.aiMemory[a]; delete d.aiMemory[b];
                    showArcToast('🌀 Scambio Quantico: 2 carte coperte si sono scambiate!');
                }
            }

            renderMemory(false);
            if (typeof document !== 'undefined') {
                const grid = document.querySelector('#arc-board-wrapper .mem-grid-3d');
                if (grid && grid.children) {
                    celebrateMemoryMatch3D(grid.children[i1], grid.children[i2], mover === 'O' ? '#e879f9' : '#22d3ee');
                }
            }
            updateMemoryHUD();

            if (d.scores.X + d.scores.O >= d.pairCount) {
                if (ArcadeState.mode === 'solo') {
                    finishArcadeGame('WIN', 'COMPLETATO!', `Tutte le ${d.pairCount} coppie trovate in ${d.moves} mosse!`, `Record Mosse: ${Math.min(d.moves, appStats.arcade.memory.bestMoves || d.moves)}`);
                } else {
                    const w = d.scores.X > d.scores.O ? 'X' : (d.scores.O > d.scores.X ? 'O' : 'D');
                    finishArcadeGame(w, w === 'D' ? 'PAREGGIO!' : `${w} VINCE!`, `Punteggio finale: X ${d.scores.X} - O ${d.scores.O}`);
                }
                return;
            }

            if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
            memStartTimer();
            const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
            if (ArcadeState.mode === 'pc' && mover === aiSym) {
                ArcadeState.isThinking = true;
                ArcadeState.aiTimeout = setTimeout(runMemoryAITurn, 840);
            }
        }, 580);
    } else {
        const mismatchHoldMs = ArcadeState.mode === 'online' ? 1180 : 1020;
        setTimeout(() => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'memory' || !d.locked) return;
            if (typeof document !== 'undefined') {
                const grid = document.querySelector('#arc-board-wrapper .mem-grid-3d');
                if (grid && grid.children) {
                    shakeMemoryMismatch3D(grid.children[i1], grid.children[i2]);
                }
            }
        }, mismatchHoldMs - 340);

        ArcadeState.flipTimeout = setTimeout(() => {
            if (!ArcadeState.isActive) return;
            c1.flipped = false;
            c2.flipped = false;
            d.openIndices = [];
            d.locked = false;
            playSound('miss');
            if (ArcadeState.mode !== 'solo') {
                ArcadeState.currentPlayer = mover === 'X' ? 'O' : 'X';
            }
            renderMemory(false);
            pulseMemoryCardLift3D(i1);
            pulseMemoryCardLift3D(i2);
            updateMemoryHUD();
            if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
            memStartTimer();
            const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
            if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym) {
                ArcadeState.isThinking = true;
                ArcadeState.aiTimeout = setTimeout(runMemoryAITurn, 860);
            }
        }, mismatchHoldMs);
    }
}

export function runMemoryAITurn() {
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (!ArcadeState.isActive || ArcadeState.currentPlayer !== aiSym) return;
    const d = ArcadeState.data;
    const avail = d.deck.map((c, idx) => (!c.matchedBy && !c.flipped) ? idx : -1).filter(i => i !== -1);
    if (avail.length < 2) { ArcadeState.isThinking = false; return; }

    const bySym = {};
    let knownPair = null;
    for (const idx of avail) {
        const sym = d.aiMemory[idx];
        if (sym) {
            if (bySym[sym] !== undefined) { knownPair = [bySym[sym], idx]; break; }
            bySym[sym] = idx;
        }
    }

    let pick1, pick2;
    if (knownPair) {
        [pick1, pick2] = knownPair;
    } else {
        const unknown = avail.filter(i => !d.aiMemory[i]);
        const pool1 = unknown.length > 0 ? unknown : avail;
        pick1 = pool1[Math.floor(Math.random() * pool1.length)];
        const sym1 = d.deck[pick1].sym;
        const knownMatch = avail.find(i => i !== pick1 && d.aiMemory[i] === sym1);
        if (knownMatch !== undefined) {
            pick2 = knownMatch;
        } else {
            const pool2 = avail.filter(i => i !== pick1);
            pick2 = pool2[Math.floor(Math.random() * pool2.length)];
        }
    }

    ArcadeState.isThinking = false;
    flipMemoryCard(pick1);
    ArcadeState.aiTimeout = setTimeout(() => {
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentPlayer !== aiSym) return;
        flipMemoryCard(pick2);
    }, 780);
}

registerGame('memory', {
    init: initMemory,
    render: () => renderMemory(false),
    updateHUD: updateMemoryHUD,
    aiOpeningMove() {
        updateMemoryHUD();
        ArcadeState.isThinking = true;
        ArcadeState.aiTimeout = setTimeout(runMemoryAITurn, 620);
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            total: d.total,
            pairCount: d.pairCount,
            deck: d.deck,
            scores: d.scores,
            moves: d.moves,
            openIndices: d.openIndices || []
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        const prevFlipped = (d.deck || []).map(c => !!(c && c.flipped));
        const rebuild = d.total !== s.total;
        d.total = s.total; d.pairCount = s.pairCount; d.deck = s.deck; d.scores = s.scores; d.moves = s.moves;
        d.openIndices = Array.isArray(s.openIndices) ? s.openIndices : [];
        d.locked = false;
        const newlyFlipped = (d.deck || []).some((c, i) => c && c.flipped && !prevFlipped[i]);
        if (newlyFlipped && !rebuild) playSound('flip');
        renderMemory(rebuild);
        updateMemoryHUD();
    }
});
