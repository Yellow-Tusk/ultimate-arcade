// =========================================================================
// ULTIMATE ARCADE — SCOPA ITALIANA (REGOLE UFFICIALI 40 CARTE • A 11 PT)
// - Presa singola obbligatoria se esiste carta uguale sul tavolo
// - Selettore combinazioni multiple di somma (es. 7 = 4+3 oppure 5+2)
// - Scopa (+1 pt), non valida sull'ultimissima carta della smazzata
// - Conteggio ufficiale: Carte (>20), Denari (>5), Settebello (7D), Primiera
// - Partita ufficiale a 11 punti su più smazzate (con spareggio se pari)
// =========================================================================
import { ArcadeState, AppCallbacks, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge, pickVariedBestMove
} from '../core/arcade-engine.js';
import {
    captureElementRect, flyCard3D, dealCards3D, sweepCardsToWinner3D
} from '../core/anim3d.js';
import { IT_SUITS, IT_RANK_LABEL, IT_RANK_NAME, renderItalianCardHTML } from './briscola.js';

const SCOPA_TARGET = 11;
// Valori ufficiali Primiera: 7=21, 6=18, A=16, 5=15, 4=14, 3=13, 2=12, Figure(8,9,10)=10
const PRIMIERA_VAL = { 7: 21, 6: 18, 1: 16, 5: 15, 4: 14, 3: 13, 2: 12, 8: 10, 9: 10, 10: 10 };
const SUIT_BY_ID = Object.fromEntries(IT_SUITS.map(s => [s.id, s]));

function createShuffledScopaDeck() {
    const deck = [];
    for (const s of IT_SUITS) {
        for (let r = 1; r <= 10; r++) deck.push({ s: s.id, r });
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

// Restituisce tutte le prese legali secondo la regola ufficiale della Scopa:
// Se esistono carte singole con r === card.r, sono ammesse SOLO prese singole!
// Altrimenti, tutti i sottoinsiemi di carte sul tavolo la cui somma === card.r.
export function getLegalScopaCaptures(card, table) {
    const singles = [];
    table.forEach((tc, idx) => {
        if (tc.r === card.r) singles.push([idx]);
    });
    if (singles.length > 0) return singles;

    const combos = [];
    function backtrack(start, target, path) {
        if (target === 0 && path.length >= 2) {
            combos.push(path.slice());
            return;
        }
        if (target <= 0) return;
        for (let i = start; i < table.length; i++) {
            if (table[i].r <= target) {
                path.push(i);
                backtrack(i + 1, target - table[i].r, path);
                path.pop();
            }
        }
    }
    backtrack(0, card.r, []);
    return combos;
}

function calcPrimiera(cards) {
    const best = { D: 0, C: 0, S: 0, B: 0 };
    cards.forEach(c => {
        const v = PRIMIERA_VAL[c.r] || 0;
        if (v > best[c.s]) best[c.s] = v;
    });
    return best.D + best.C + best.S + best.B;
}

function scoreScopaRound(capturedX, capturedO, scopeX, scopeO) {
    const res = {
        X: scopeX,
        O: scopeO,
        details: []
    };
    if (scopeX > 0 || scopeO > 0) res.details.push(`Scope: X ${scopeX} - O ${scopeO}`);

    // 1. Carte (> 20)
    if (capturedX.length > capturedO.length) { res.X++; res.details.push(`Carte: X (${capturedX.length})`); }
    else if (capturedO.length > capturedX.length) { res.O++; res.details.push(`Carte: O (${capturedO.length})`); }
    else res.details.push('Carte: Pari (20-20)');

    // 2. Denari (> 5)
    const denX = capturedX.filter(c => c.s === 'D').length;
    const denO = capturedO.filter(c => c.s === 'D').length;
    if (denX > denO) { res.X++; res.details.push(`Denari: X (${denX})`); }
    else if (denO > denX) { res.O++; res.details.push(`Denari: O (${denO})`); }
    else res.details.push('Denari: Pari (5-5)');

    // 3. Settebello (7 di Denari)
    const sbX = capturedX.some(c => c.s === 'D' && c.r === 7);
    if (sbX) { res.X++; res.details.push('Settebello: X'); }
    else { res.O++; res.details.push('Settebello: O'); }

    // 4. Primiera ufficiale
    const prX = calcPrimiera(capturedX);
    const prO = calcPrimiera(capturedO);
    if (prX > prO) { res.X++; res.details.push(`Primiera: X (${prX} vs ${prO})`); }
    else if (prO > prX) { res.O++; res.details.push(`Primiera: O (${prO} vs ${prX})`); }
    else res.details.push(`Primiera: Pari (${prX})`);

    return res;
}

function dealScopaRound(scores = { X: 0, O: 0 }, round = 1, starter = 'X') {
    let deck, table;
    let guard = 0;
    do {
        guard++;
        deck = createShuffledScopaDeck();
        table = [deck.pop(), deck.pop(), deck.pop(), deck.pop()];
        // Regola ufficiale: se ci sono 3 o 4 Re sul tavolo iniziale, si rimescola!
    } while (table.filter(c => c.r === 10).length >= 3 && guard < 30);

    const handX = [deck.pop(), deck.pop(), deck.pop()];
    const handO = [deck.pop(), deck.pop(), deck.pop()];

    ArcadeState.data = {
        deck,
        table,
        hands: { X: handX, O: handO },
        captured: { X: [], O: [] },
        scope: { X: 0, O: 0 },
        scores,
        round,
        starter,
        lastCapturer: null,
        lastCapture: null,
        capturePreview: null,
        resolving: false,
        handRevealed: false,
        pendingChoice: null, // { cardIdx, combos }
        roundTransition: false,
        justDealt: true,
        justDealtTable: true,
        lastMsg: `Smazzata ${round} • Obiettivo ${SCOPA_TARGET} pt`
    };
    ArcadeState.currentPlayer = starter;
    updateScopaHUD();
    renderScopa();
    scheduleScopaTimer();
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && starter === aiSym) scheduleScopaAI();
}

export function initScopa() {
    dealScopaRound({ X: 0, O: 0 }, 1, 'X');
}

function scheduleScopaTimer() {
    startArcTimer(18, () => {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || d.roundTransition) return;
        const cp = ArcadeState.currentPlayer;
        if (d.hands[cp] && d.hands[cp].length > 0) {
            playScopaCard(0, true);
        }
    });
}

export function updateScopaHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    const viewSym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : (ArcadeState.mode === 'online' ? (ArcadeState.mySymbol || 'X') : cp);
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (!pills) return;
    pills.innerHTML = `
        <span class="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${d.scores.X}/${SCOPA_TARGET}</span>
        <span class="px-2 py-0.5 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${d.scores.O}/${SCOPA_TARGET}</span>
        <span class="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px]">Prese ${d.captured?.[viewSym]?.length || 0}${d.scope?.[viewSym] ? ` • ★${d.scope[viewSym]}` : ''}</span>
        <span class="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">M.${d.deck.length}</span>
    `;
}

export function renderScopa() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;

    const cp = ArcadeState.currentPlayer;
    const viewSym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : (ArcadeState.mode === 'online' ? ArcadeState.mySymbol : cp);
    const oppSym = viewSym === 'X' ? 'O' : 'X';
    const canAct = canArcadeHumanAct() && !d.roundTransition && !d.resolving && cp === viewSym;

    wrap.innerHTML = '';
    footer.innerHTML = '';

    const board = document.createElement('div');
    board.className = 'card-table-shell w-full';

    // Riga avversario (altezza fissa)
    const oppRow = document.createElement('div');
    oppRow.className = 'card-slot-opp';
    const oppBacks = (d.hands[oppSym] || []).map(() => `<div class="neon-card card-back-italian card-opp-back"></div>`).join('');
    oppRow.innerHTML = `
        <div class="text-[11px] font-bold opacity-80">
            ${ArcadeState.mode === 'pc' ? 'IA' : oppSym} • Prese: ${d.captured[oppSym].length} • Scope: ${d.scope[oppSym]}
        </div>
        <div class="flex gap-1.5 items-center">${oppBacks || '<span class="text-[11px] opacity-40">—</span>'}</div>
    `;
    board.appendChild(oppRow);

    // Tavolo centrale FISSO (contiene fino a 2 righe di carte senza mai cambiare altezza!)
    const tableBox = document.createElement('div');
    tableBox.className = `scopa-table-zone${d.scopaFlash ? ' scopa-table-flash' : ''}`;
    const preview = d.capturePreview;
    if (d.table.length === 0 && !preview) {
        tableBox.innerHTML = `<span class="text-xs opacity-50 italic">Tavolo vuoto!</span>`;
    } else {
        const previewIdxSet = new Set(preview ? preview.indices : []);
        const useJsFly = !!d._pendingPlayAnim;
        let html = d.table.map((c, idx) => {
            const isDropped = d.justDroppedIdx === idx;
            const isTarget = previewIdxSet.has(idx);
            const animCls = (isDropped && !useJsFly) ? (d.lastMover === viewSym ? 'card-fly-bottom' : 'card-fly-top') : '';
            return `<div class="scopa-table-card ${animCls} ${isTarget ? 'scopa-target-glow' : ''}">${renderItalianCardHTML(c, { small: true, winGlow: isTarget })}</div>`;
        }).join('');
        if (preview) {
            const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
            const actorLbl = preview.mover === aiSym && ArcadeState.mode === 'pc' ? 'IA' : preview.mover;
            const flyCls = useJsFly ? '' : (preview.mover === viewSym ? 'card-fly-bottom' : 'card-fly-top');
            html += `
                <div class="scopa-attacker-box ${flyCls}">
                    <span class="text-[9px] font-black uppercase tracking-wider text-cyan-300">${actorLbl} prende</span>
                    ${renderItalianCardHTML(preview.card, { small: true, playable: true })}
                </div>
            `;
        }
        tableBox.innerHTML = html;
    }
    const droppedIdxNow = d.justDroppedIdx;
    const wasTableDeal = !!d.justDealtTable;
    d.scopaFlash = false;
    d.justDroppedIdx = -1;
    d.justDealtTable = false;

    // Selettore prese multiple come OVERLAY sopra il tavolo (ZERO spostamento!)
    if (d.pendingChoice && canAct) {
        const picker = document.createElement('div');
        picker.className = 'card-overlay-sheet';
        const chosenCard = d.hands[viewSym][d.pendingChoice.cardIdx];
        picker.innerHTML = `<div class="text-xs font-extrabold text-amber-300 text-center">Scegli la presa per ${IT_RANK_NAME[chosenCard.r]} di ${SUIT_BY_ID[chosenCard.s].name}:</div>`;
        const btns = document.createElement('div');
        btns.className = 'flex flex-wrap justify-center gap-2';
        d.pendingChoice.combos.forEach((combo, cIdx) => {
            const lbl = combo.map(i => `${IT_RANK_NAME[d.table[i].r]}${SUIT_BY_ID[d.table[i].s].icon}`).join(' + ');
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-lg active:scale-95';
            b.textContent = lbl;
            b.onclick = () => selectScopaCapture(cIdx);
            btns.appendChild(b);
        });
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs';
        cancelBtn.textContent = 'Annulla';
        cancelBtn.onclick = () => { d.pendingChoice = null; renderScopa(); };
        btns.appendChild(cancelBtn);
        picker.appendChild(btns);
        tableBox.appendChild(picker);
    }
    board.appendChild(tableBox);

    // Mano del giocatore (altezza fissa)
    const handRow = document.createElement('div');
    handRow.className = 'card-slot-hand relative';
    const myHand = d.hands[viewSym] || [];
    const isLocalHidden = ArcadeState.mode === 'local' && !d.handRevealed;
    myHand.forEach((card, idx) => {
        if (isLocalHidden) {
            const back = document.createElement('div');
            back.className = 'neon-card card-back-italian';
            handRow.appendChild(back);
            return;
        }
        const captures = canAct ? getLegalScopaCaptures(card, d.table) : [];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'card-btn-wrap relative';
        btn.disabled = !canAct;
        const isSel = d.pendingChoice && d.pendingChoice.cardIdx === idx;
        btn.innerHTML = renderItalianCardHTML(card, { playable: canAct, selected: isSel }) +
            (canAct && captures.length > 0 ? `<span class="scopa-cap-badge">PRESA</span>` : '');
        if (canAct) btn.onclick = () => playScopaCard(idx);
        handRow.appendChild(btn);
    });
    if (isLocalHidden && canAct && myHand.length > 0) {
        const ov = document.createElement('div');
        ov.className = 'local-reveal-overlay';
        const revBtn = document.createElement('button');
        revBtn.type = 'button';
        revBtn.className = 'local-reveal-btn';
        revBtn.textContent = `👁️ Mostra Carte (${viewSym})`;
        revBtn.onclick = () => {
            d.handRevealed = true;
            d.justDealt = true;
            playSound('flip');
            renderScopa();
        };
        ov.appendChild(revBtn);
        handRow.appendChild(ov);
    }
    const wasHandDeal = !!d.justDealt;
    d.justDealt = false;
    board.appendChild(handRow);

    wrap.appendChild(board);

    // Animazioni 3D post-render (distribuzione carte, calata sul panno o attacco presa)
    if (d._pendingPlayAnim) {
        const pa = d._pendingPlayAnim;
        d._pendingPlayAnim = null;
        if (preview) {
            const attEl = tableBox.querySelector('.scopa-attacker-box');
            if (attEl) {
                flyCard3D(pa.fromRect, attEl, {
                    flipFromBack: pa.flipFromBack,
                    slam: true,
                    burstColor: '#22d3ee'
                });
            }
        } else if (droppedIdxNow >= 0) {
            const tableCards = tableBox.querySelectorAll('.scopa-table-card');
            const droppedEl = tableCards[droppedIdxNow];
            if (droppedEl) {
                flyCard3D(pa.fromRect, droppedEl, {
                    flipFromBack: pa.flipFromBack
                });
            }
        }
    }

    if (wasTableDeal) {
        const tableCards = tableBox.querySelectorAll('.scopa-table-card');
        if (tableCards.length > 0) {
            dealCards3D(null, tableCards, { stagger: 85, duration: 540, fallbackDx: -45, fallbackDy: -30 });
        }
    }
    if (wasHandDeal && !isLocalHidden) {
        const handBtns = handRow.querySelectorAll('.card-btn-wrap');
        if (handBtns.length > 0) {
            dealCards3D(null, handBtns, {
                stagger: 95,
                baseDelay: wasTableDeal ? 220 : 0,
                duration: 560,
                fallbackDx: -45,
                fallbackDy: -65
            });
        }
    }

    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

export function playScopaCard(idx, isAuto = false) {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || d.roundTransition || d.resolving) return;
    if (!isAuto && !canArcadeHumanAct()) return;
    const mover = ArcadeState.currentPlayer;
    const hand = d.hands[mover];
    if (!hand || idx < 0 || idx >= hand.length) return;

    const card = hand[idx];
    const combos = getLegalScopaCaptures(card, d.table);
    if (!isAuto && combos.length > 1) {
        d.pendingChoice = { cardIdx: idx, combos };
        playSound('pop');
        renderScopa();
        return;
    }

    d.pendingChoice = null;
    executeScopaMove(mover, idx, combos.length > 0 ? combos[0] : null);
}

export function selectScopaCapture(comboIdx) {
    const d = ArcadeState.data;
    if (!d.pendingChoice || !canArcadeHumanAct()) return;
    const { cardIdx, combos } = d.pendingChoice;
    const combo = combos[comboIdx];
    d.pendingChoice = null;
    if (!combo) return;
    executeScopaMove(ArcadeState.currentPlayer, cardIdx, combo);
}

function executeScopaMove(mover, cardIdx, captureIndices) {
    const d = ArcadeState.data;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        if (d._onlineBusy) return;
        d._onlineBusy = true;
        playSound(captureIndices && captureIndices.length > 0 ? 'win-small' : 'flip');
        triggerVibe(14);
        callOnlineAction({
            action: 'scopaPlay',
            code: ArcadeState.roomCode,
            cardIdx,
            comboIndices: captureIndices || []
        }).then(res => {
            d._onlineBusy = false;
            if (res && res.scopaFlash) {
                playSound('victory');
                showFloatingScoreBadge(`🧹 SCOPA! +1`, 'amber');
            }
            if (res && res.summary) showArcToast(res.summary);
        }).catch(err => {
            d._onlineBusy = false;
            showArcToast(err?.message || '⚠️ Mossa Scopa non valida.');
        });
        return;
    }

    const viewSymBefore = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : (ArcadeState.mode === 'online' ? ArcadeState.mySymbol : mover);
    let fromRect = null;
    if (typeof document !== 'undefined') {
        if (mover === viewSymBefore) {
            const handBtns = document.querySelectorAll('#arc-board-wrapper .card-slot-hand .card-btn-wrap');
            fromRect = captureElementRect(handBtns[cardIdx] || document.querySelector('#arc-board-wrapper .card-slot-hand'));
        } else {
            const oppBacks = document.querySelectorAll('#arc-board-wrapper .card-slot-opp .card-opp-back');
            fromRect = captureElementRect(oppBacks[Math.min(cardIdx, Math.max(0, oppBacks.length - 1))] || document.querySelector('#arc-board-wrapper .card-slot-opp'));
        }
    }
    d._pendingPlayAnim = {
        fromRect,
        flipFromBack: mover !== viewSymBefore
    };

    const card = d.hands[mover].splice(cardIdx, 1)[0];
    const isLastCardOfRound = d.deck.length === 0 && d.hands.X.length === 0 && d.hands.O.length === 0;

    const finalizeTurnAfterMove = () => {
        // Fine delle 3 carte in mano: ridistribuisci se ci sono carte nel mazzo
        if (d.hands.X.length === 0 && d.hands.O.length === 0) {
            if (d.deck.length >= 6) {
                d.hands.X = [d.deck.pop(), d.deck.pop(), d.deck.pop()];
                d.hands.O = [d.deck.pop(), d.deck.pop(), d.deck.pop()];
                d.justDealt = true;
            } else {
                // Fine smazzata: le carte rimaste sul tavolo vanno all'ultimo che ha preso
                if (d.table.length > 0 && d.lastCapturer) {
                    d.captured[d.lastCapturer].push(...d.table);
                    d.table = [];
                }
                const roundRes = scoreScopaRound(d.captured.X, d.captured.O, d.scope.X, d.scope.O);
                d.scores.X += roundRes.X;
                d.scores.O += roundRes.O;
                const summary = `Smazzata ${d.round}: X +${roundRes.X} / O +${roundRes.O} (${roundRes.details.join(' • ')})`;
                d.lastMsg = summary;
                showArcToast(summary);
                updateScopaHUD();
                renderScopa();

                const reached = d.scores.X >= SCOPA_TARGET || d.scores.O >= SCOPA_TARGET;
                if (reached && d.scores.X !== d.scores.O) {
                    const winner = ArcadeState.variants.inversa
                        ? (d.scores.X < d.scores.O ? 'X' : 'O')
                        : (d.scores.X > d.scores.O ? 'X' : 'O');
                    finishArcadeGame(winner, `${winner} VINCE!`, `Finale Scopa: X ${d.scores.X} – O ${d.scores.O}. ${roundRes.details.join(', ')}`);
                    return;
                }

                d.roundTransition = true;
                const nextScores = { X: d.scores.X, O: d.scores.O };
                const nextRound = d.round + 1;
                const nextStarter = d.starter === 'X' ? 'O' : 'X';
                if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
                clearTimeout(ArcadeState.flipTimeout);
                ArcadeState.flipTimeout = setTimeout(() => {
                    if (!ArcadeState.isActive || ArcadeState.currentGame !== 'scopa') return;
                    dealScopaRound(nextScores, nextRound, nextStarter);
                    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
                }, 1800);
                return;
            }
        }

        const next = mover === 'X' ? 'O' : 'X';
        d.handRevealed = false;
        ArcadeState.currentPlayer = next;
        updateScopaHUD();
        renderScopa();
        if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;

        scheduleScopaTimer();
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (ArcadeState.mode === 'pc' && next === aiSym) scheduleScopaAI();
    };

    if (captureIndices && captureIndices.length > 0) {
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        const actorLbl = mover === aiSym && ArcadeState.mode === 'pc' ? 'IA' : mover;
        d.resolving = true;
        d.capturePreview = { mover, card, indices: captureIndices.slice() };
        d.lastMsg = `${actorLbl} prende con ${IT_RANK_NAME[card.r]} ${SUIT_BY_ID[card.s].icon}...`;
        playSound('flip');
        renderScopa();

        clearTimeout(ArcadeState.flipTimeout);
        setTimeout(() => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'scopa' || !d.resolving) return;
            if (typeof document !== 'undefined') {
                const toSweep = document.querySelectorAll('#arc-board-wrapper .scopa-attacker-box, #arc-board-wrapper .scopa-target-glow');
                const targetRow = document.querySelector(mover === viewSymBefore ? '#arc-board-wrapper .card-slot-hand' : '#arc-board-wrapper .card-slot-opp');
                if (toSweep.length > 0) {
                    sweepCardsToWinner3D(toSweep, targetRow || (mover === viewSymBefore ? 'down' : 'up'), { duration: 520 });
                }
            }
        }, 760);

        ArcadeState.flipTimeout = setTimeout(() => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'scopa') return;
            const sortedDesc = captureIndices.slice().sort((a, b) => b - a);
            const tableTaken = [];
            sortedDesc.forEach(ti => {
                tableTaken.push(d.table.splice(ti, 1)[0]);
            });
            const taken = [card, ...tableTaken];
            d.captured[mover].push(...taken);
            d.lastCapturer = mover;
            d.capturePreview = null;
            d.resolving = false;

            const isScopa = d.table.length === 0 && !isLastCardOfRound;
            d.lastCapture = { mover, card, taken: tableTaken, isScopa };

            if (isScopa) {
                d.scope[mover]++;
                d.scopaFlash = true;
                playSound('victory');
                triggerVibe([30, 25, 45]);
                showFloatingScoreBadge(`🧹 SCOPA ${actorLbl}! +1`, 'amber');
                d.lastMsg = `🧹 SCOPA di ${actorLbl} con ${IT_RANK_NAME[card.r]} ${SUIT_BY_ID[card.s].icon}!`;
            } else {
                playSound('win-small');
                triggerVibe(16);
                d.lastMsg = `${actorLbl} prende ${taken.length} carte con ${IT_RANK_NAME[card.r]} ${SUIT_BY_ID[card.s].icon}`;
            }
            finalizeTurnAfterMove();
        }, 1300);
        return;
    }

    d.table.push(card);
    d.justDroppedIdx = d.table.length - 1;
    d.lastMover = mover;
    playSound('flip');
    triggerVibe(10);
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    d.lastMsg = `${mover === aiSym && ArcadeState.mode === 'pc' ? 'IA' : mover} cala ${IT_RANK_NAME[card.r]} ${SUIT_BY_ID[card.s].icon}`;
    finalizeTurnAfterMove();
}

function chooseScopaBestMove(hand, table, diff) {
    if (diff === 'easy' && Math.random() < 0.3) {
        const ri = Math.floor(Math.random() * hand.length);
        const cs = getLegalScopaCaptures(hand[ri], table);
        return { cardIdx: ri, combo: cs.length ? cs[0] : null };
    }
    const scored = [];
    hand.forEach((card, idx) => {
        const combos = getLegalScopaCaptures(card, table);
        if (combos.length > 0) {
            combos.forEach(combo => {
                const taken = [card, ...combo.map(i => table[i])];
                let sc = 20 + taken.length * 4;
                if (combo.length === table.length) sc += 55; // SCOPA!
                if (taken.some(c => c.s === 'D' && c.r === 7)) sc += 50; // Settebello!
                sc += taken.filter(c => c.s === 'D').length * 7;
                sc += taken.filter(c => c.r === 7).length * 9;
                sc += taken.filter(c => c.r === 6).length * 5;
                scored.push({ move: { cardIdx: idx, combo }, score: sc });
            });
        } else {
            const newSum = table.reduce((a, c) => a + c.r, 0) + card.r;
            let sc = 0;
            if (newSum <= 10) sc -= 18;
            if (card.s === 'D' && card.r === 7) sc -= 40;
            if (card.s === 'D') sc -= 7;
            if (card.r === 7) sc -= 9;
            if (card.r === 6) sc -= 5;
            scored.push({ move: { cardIdx: idx, combo: null }, score: sc });
        }
    });
    return pickVariedBestMove(scored, diff, 8, 60) || { cardIdx: 0, combo: null };
}

function scheduleScopaAI() {
    ArcadeState.isThinking = true;
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'scopa' || ArcadeState.currentPlayer !== aiSym) return;
        const d = ArcadeState.data;
        const mv = chooseScopaBestMove(d.hands[aiSym], d.table, ArcadeState.diff);
        executeScopaMove(aiSym, mv.cardIdx, mv.combo);
    }, 880);
}

registerGame('scopa', {
    init: initScopa,
    render: renderScopa,
    updateHUD: updateScopaHUD,
    aiOpeningMove: scheduleScopaAI,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            deck: d.deck, table: d.table, hands: d.hands,
            captured: d.captured, scope: d.scope, scores: d.scores,
            round: d.round, starter: d.starter, lastCapturer: d.lastCapturer,
            lastMsg: d.lastMsg
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.table = s.table || [];
        if (s.secureHands) {
            d.deck = new Array(s.deckCount || 0).fill({ s: 'D', r: 2 });
            if (ArcadeState.mode === 'online' && (ArcadeState.mySymbol === 'X' || ArcadeState.mySymbol === 'O')) {
                const mySym = ArcadeState.mySymbol;
                const oppSym = mySym === 'X' ? 'O' : 'X';
                const myHand = Array.isArray(d._privateHand) ? d._privateHand.slice() : [];
                d.hands = {
                    [mySym]: myHand,
                    [oppSym]: new Array(s.handCounts?.[oppSym] || 0).fill({ s: 'D', r: 2 })
                };
            } else {
                d.hands = {
                    X: new Array(s.handCounts?.X || 0).fill({ s: 'D', r: 2 }),
                    O: new Array(s.handCounts?.O || 0).fill({ s: 'D', r: 2 })
                };
            }
            d.captured = {
                X: new Array(s.capturedCounts?.X || 0).fill({ s: 'D', r: 2 }),
                O: new Array(s.capturedCounts?.O || 0).fill({ s: 'D', r: 2 })
            };
        } else {
            d.deck = s.deck || [];
            d.hands = s.hands || { X: [], O: [] };
            d.captured = s.captured || { X: [], O: [] };
        }
        d.scope = s.scope || { X: 0, O: 0 };
        d.scores = s.scores || { X: 0, O: 0 };
        d.round = s.round || 1; d.starter = s.starter || 'X';
        d.lastCapturer = s.lastCapturer || null;
        d.lastCapture = s.lastCapture || null;
        d.capturePreview = null;
        d.resolving = false;
        d.scopaFlash = !!s.scopaFlash;
        d.justDroppedIdx = s.justDroppedIdx ?? -1;
        d.lastMover = s.lastMover || null;
        d.justDealt = !!s.justDealt;
        d.lastMsg = s.lastMsg || '';
        d.pendingChoice = null; d.roundTransition = false;
        updateScopaHUD();
        renderScopa();
    }
});
