// =========================================================================
// ULTIMATE ARCADE — TRIO (TRESSETTE ITALIANO • 40 CARTE • 11 PUNTI)
// - Nessuna briscola; OBBLIGO di rispondere al seme di guida se posseduto
// - Gerarchia forza: 3 > 2 > A > R > C > F > 7 > 6 > 5 > 4
// - Valori a terzi: Asso = 1 (3 terzi), 3/2/R/C/F = 1/3, 7..4 = 0, Ultima presa = +1
// - Prima a raggiungere 11 punti vince (con variante Inversa)
// - Regola globale O-side: scegliendo O giochi per secondo (rosa), IA è X (prima)
// =========================================================================
import { ArcadeState, AppCallbacks, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge, pickVariedBestMove
} from '../core/arcade-engine.js';
import {
    captureElementRect, flyCard3D, dealCards3D, sweepCardsToWinner3D
} from '../core/anim3d.js';
import {
    IT_SUITS, IT_RANK_LABEL, IT_RANK_NAME, renderItalianCardHTML
} from './briscola.js';

const SUIT_BY_ID = Object.fromEntries(IT_SUITS.map(s => [s.id, s]));
const TRIO_TARGET = 11;

// Forza di presa ufficiale Tressette (più alto vince)
export const TRIO_POWER = { 3: 10, 2: 9, 1: 8, 10: 7, 9: 6, 8: 5, 7: 4, 6: 3, 5: 2, 4: 1 };
// Valori in terzi di punto (3 terzi = 1 punto pieno)
export const TRIO_THIRDS = { 1: 3, 3: 1, 2: 1, 10: 1, 9: 1, 8: 1, 7: 0, 6: 0, 5: 0, 4: 0 };

const SUIT_ORDER = { D: 0, C: 1, S: 2, B: 3 };

function createDeck() {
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

function sortHand(hand) {
    hand.sort((a, b) => {
        if (SUIT_ORDER[a.s] !== SUIT_ORDER[b.s]) return SUIT_ORDER[a.s] - SUIT_ORDER[b.s];
        return TRIO_POWER[b.r] - TRIO_POWER[a.r];
    });
    return hand;
}

export function evalTrioTrick(firstCard, secondCard) {
    if (secondCard.s !== firstCard.s) return 0;
    return TRIO_POWER[secondCard.r] > TRIO_POWER[firstCard.r] ? 1 : 0;
}

export function getLegalTrioIndices(hand, table) {
    if (!hand || !hand.length) return [];
    if (!table || table.length === 0) return hand.map((_, i) => i);
    const leadSuit = table[0].card.s;
    const matching = [];
    hand.forEach((c, i) => { if (c.s === leadSuit) matching.push(i); });
    return matching.length > 0 ? matching : hand.map((_, i) => i);
}

function formatPtsThirds(thirds) {
    const whole = Math.floor(thirds / 3);
    const rem = thirds % 3;
    return rem === 0 ? `${whole}` : `${whole}.${rem === 1 ? '3' : '6'}`;
}

function getAISym() {
    return ArcadeState.mySymbol === 'O' ? 'X' : 'O';
}

function dealTrioRound(scores = { X: 0, O: 0 }, round = 1, starter = 'X') {
    const deck = createDeck();
    const handX = sortHand(deck.splice(0, 10));
    const handO = sortHand(deck.splice(0, 10));

    ArcadeState.data = {
        deck,
        hands: { X: handX, O: handO },
        table: [],
        roundThirds: { X: 0, O: 0 },
        takenCount: { X: 0, O: 0 },
        scores: { X: scores.X || 0, O: scores.O || 0 },
        round,
        starter,
        resolving: false,
        roundTransition: false,
        trickWinner: null,
        sweepDir: null,
        handRevealed: false,
        justDealtInitial: true,
        justDealt: false,
        lastMsg: `Smazzata ${round} • Obiettivo ${TRIO_TARGET} pt`
    };
    ArcadeState.currentPlayer = starter;
    updateTrioHUD();
    renderTrio();
    scheduleTrioTimer();

    if (ArcadeState.mode === 'pc' && starter === getAISym()) {
        scheduleTrioAI();
    }
}

export function initTrio() {
    dealTrioRound({ X: 0, O: 0 }, 1, 'X');
}

function scheduleTrioTimer() {
    startArcTimer(18, () => {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || d.resolving || d.roundTransition) return;
        const cp = ArcadeState.currentPlayer;
        const legal = getLegalTrioIndices(d.hands[cp], d.table);
        if (legal.length > 0) playTrioCard(legal[0], true);
    });
}

export function updateTrioHUD() {
    const d = ArcadeState.data;
    if (!d) return;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (!pills) return;
    pills.innerHTML = `
        <span class="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${d.scores.X}/${TRIO_TARGET}</span>
        <span class="px-2 py-0.5 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${d.scores.O}/${TRIO_TARGET}</span>
        <span class="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">M.${d.deck.length}</span>
    `;
}

export function renderTrio() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer || !d) return;

    const cp = ArcadeState.currentPlayer;
    const viewSym = ArcadeState.mode === 'pc'
        ? (ArcadeState.mySymbol || 'X')
        : (ArcadeState.mode === 'online' ? (ArcadeState.mySymbol || 'X') : cp);
    const oppSym = viewSym === 'X' ? 'O' : 'X';
    const canAct = canArcadeHumanAct() && !d.resolving && !d.roundTransition && cp === viewSym;
    const legalSet = new Set(canAct ? getLegalTrioIndices(d.hands[viewSym], d.table) : []);

    wrap.innerHTML = '';
    footer.innerHTML = '';

    const board = document.createElement('div');
    board.className = 'card-table-shell trio-shell w-full';

    // 1. Riga avversario fissa
    const oppRow = document.createElement('div');
    oppRow.className = 'card-slot-opp';
    const oppLen = (d.hands[oppSym] || []).length;
    const shownBacks = Math.min(oppLen, 6);
    const oppBacks = Array.from({ length: shownBacks }).map(() => `<div class="neon-card card-back-italian card-opp-back -ml-2 first:ml-0"></div>`).join('');
    oppRow.innerHTML = `
        <div class="text-[11px] font-bold opacity-85 whitespace-nowrap">
            ${ArcadeState.mode === 'pc' ? 'IA' : oppSym} (${oppLen}) • ${formatPtsThirds(d.roundThirds[oppSym])} pt
        </div>
        <div class="flex items-center pl-2">${oppBacks || '<span class="text-[11px] opacity-40">—</span>'}</div>
    `;
    board.appendChild(oppRow);

    // 2. Arena centrale fissa: Mazzo + Prese + Regola Seme di Guida
    const mid = document.createElement('div');
    mid.className = 'card-arena-mid';

    const deckArea = document.createElement('div');
    deckArea.className = 'flex flex-col items-center justify-center gap-1 w-[78px] shrink-0';
    if (d.deck.length > 0) {
        deckArea.innerHTML = `
            <div class="neon-card card-back-italian card-sm flex items-center justify-center">
                <span class="text-xs font-mono font-extrabold text-amber-200 bg-black/55 px-1.5 py-0.5 rounded">${d.deck.length}</span>
            </div>
            <span class="text-[10px] font-bold opacity-75">Mazzo</span>
        `;
    } else {
        deckArea.innerHTML = `
            <div class="px-2 py-2 rounded-xl border border-white/15 bg-black/25 text-center text-[10px] font-bold opacity-75">
                Mazzo 0<br>Ultime
            </div>
        `;
    }
    mid.appendChild(deckArea);

    const trickArea = document.createElement('div');
    trickArea.className = 'flex items-center justify-center gap-4 flex-1 h-full';
    if (d.table.length === 0) {
        trickArea.innerHTML = `<span class="text-xs opacity-50 italic">Obbligo di seme • ${formatPtsThirds(d.roundThirds[viewSym])} pt</span>`;
    } else {
        const leadMeta = SUIT_BY_ID[d.table[0].card.s];
        const useJsFly = !!d._pendingPlayAnim && !d.sweepDir;
        trickArea.innerHTML = d.table.map((item, tIdx) => {
            const isNewest = tIdx === d.table.length - 1 && !d.sweepDir;
            const flyCls = (isNewest && !useJsFly) ? (item.sym === viewSym ? 'card-fly-bottom' : 'card-fly-top') : '';
            const sweepCls = d.sweepDir === 'down' ? 'card-sweep-down' : (d.sweepDir === 'up' ? 'card-sweep-up' : '');
            const isWinCard = d.trickWinner && item.sym === d.trickWinner;
            return `
                <div class="flex flex-col items-center gap-1 trio-trick-card ${flyCls} ${sweepCls}">
                    ${renderItalianCardHTML(item.card, { winGlow: isWinCard, showPts: false })}
                    <span class="text-[10px] font-extrabold ${item.sym === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'}">${item.sym}${tIdx === 0 ? ` ${leadMeta.icon}` : ''}</span>
                </div>
            `;
        }).join('');
    }
    mid.appendChild(trickArea);
    board.appendChild(mid);

    // 3. Mano giocatore in ventaglio dinamico su UNA sola riga (fino a 10 carte, ZERO scroll!)
    const myHand = d.hands[viewSym] || [];
    const isLocalHidden = ArcadeState.mode === 'local' && !d.handRevealed;
    const handRow = document.createElement('div');
    handRow.className = 'trio-fan-hand relative';

    const nCards = myHand.length;
    const rawStageW = wrap.clientWidth || (typeof window !== 'undefined' ? (window.innerWidth || 375) - 18 : 356);
    const availW = Math.max(276, Math.min(480, rawStageW - 18));
    const cardW = nCards <= 5 ? 54 : (nCards <= 7 ? 48 : 44);
    const cardH = Math.round(cardW * 1.48);
    let overlapPx = 2;
    if (nCards > 1 && nCards * cardW + (nCards - 1) * 2 > availW) {
        const stride = Math.floor((availW - 4 - cardW) / (nCards - 1));
        overlapPx = Math.min(-2, stride - cardW);
    }

    myHand.forEach((card, idx) => {
        if (isLocalHidden) {
            const back = document.createElement('div');
            back.className = 'trio-fan-slot';
            back.style.width = `${cardW}px`;
            back.style.height = `${cardH}px`;
            if (idx > 0) back.style.marginLeft = `${overlapPx}px`;
            back.style.zIndex = String(10 + idx);
            back.innerHTML = `<div class="neon-card card-back-italian" style="width:${cardW}px;height:${cardH}px;"></div>`;
            handRow.appendChild(back);
            return;
        }
        const isPlayable = canAct && legalSet.has(idx);
        const isBlocked = canAct && !legalSet.has(idx);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `trio-fan-slot trio-hand-btn${isPlayable ? ' trio-playable' : ''}${isBlocked ? ' trio-dim' : ''}`;
        btn.style.width = `${cardW}px`;
        btn.style.height = `${cardH}px`;
        if (idx > 0) btn.style.marginLeft = `${overlapPx}px`;
        btn.style.zIndex = String(10 + idx);
        btn.innerHTML = renderItalianCardHTML(card, { playable: isPlayable, small: nCards > 6 });
        if (canAct) {
            btn.onclick = () => {
                if (!legalSet.has(idx)) {
                    playSound('error');
                    showArcToast(`⚠️ Obbligo di seme: devi giocare ${SUIT_BY_ID[d.table[0].card.s].name}!`);
                    return;
                }
                playTrioCard(idx);
            };
        }
        handRow.appendChild(btn);
    });

    if (isLocalHidden && canArcadeHumanAct() && myHand.length > 0) {
        const ov = document.createElement('div');
        ov.className = 'local-reveal-overlay';
        const revBtn = document.createElement('button');
        revBtn.type = 'button';
        revBtn.className = 'local-reveal-btn';
        revBtn.textContent = `👁️ Mostra Carte (${viewSym})`;
        revBtn.onclick = () => {
            d.handRevealed = true;
            d.justDealtInitial = true;
            playSound('flip');
            renderTrio();
        };
        ov.appendChild(revBtn);
        handRow.appendChild(ov);
    }

    const wasInitial = !!d.justDealtInitial;
    const wasSingleDraw = !!d.justDealt;
    d.justDealtInitial = false;
    d.justDealt = false;
    board.appendChild(handRow);

    wrap.appendChild(board);

    if (d._pendingPlayAnim && !d.sweepDir) {
        const pa = d._pendingPlayAnim;
        d._pendingPlayAnim = null;
        const trickEls = trickArea.querySelectorAll('.trio-trick-card');
        const newestEl = trickEls[trickEls.length - 1];
        if (newestEl) {
            flyCard3D(pa.fromRect, newestEl, {
                flipFromBack: pa.flipFromBack,
                slam: pa.slam,
                burstColor: pa.color,
                restAngle: pa.restAngle
            });
        }
    } else {
        d._pendingPlayAnim = null;
    }

    if (!isLocalHidden) {
        const handBtns = handRow.querySelectorAll('.trio-hand-btn');
        if (wasInitial && handBtns.length > 0) {
            dealCards3D(deckArea, handBtns, { stagger: 55, duration: 500 });
        } else if (wasSingleDraw && handBtns.length > 0) {
            flyCard3D(deckArea, handBtns[handBtns.length - 1], { flipFromBack: true, duration: 520 });
        }
    }
    if (wasSingleDraw) {
        const oppBacksEls = oppRow.querySelectorAll('.card-opp-back');
        if (oppBacksEls.length > 0) {
            flyCard3D(deckArea, oppBacksEls[oppBacksEls.length - 1], { flipFromBack: false, duration: 520, delay: 80 });
        }
    }
    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

export function playTrioCard(idx, isAuto = false) {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || d.resolving || d.roundTransition) return;
    if (!isAuto && !canArcadeHumanAct()) return;
    const mover = ArcadeState.currentPlayer;
    const hand = d.hands[mover];
    if (!hand || idx < 0 || idx >= hand.length) return;

    const legal = getLegalTrioIndices(hand, d.table);
    if (!legal.includes(idx)) {
        if (!isAuto) {
            playSound('error');
            showArcToast(`⚠️ Obbligo di seme: devi giocare ${SUIT_BY_ID[d.table[0].card.s].name}!`);
        }
        return;
    }

    const viewSymBefore = ArcadeState.mode === 'pc'
        ? (ArcadeState.mySymbol || 'X')
        : (ArcadeState.mode === 'online' ? (ArcadeState.mySymbol || 'X') : mover);
    let fromRect = null;
    if (typeof document !== 'undefined') {
        if (mover === viewSymBefore) {
            const handBtns = document.querySelectorAll('#arc-board-wrapper .trio-fan-hand .trio-hand-btn');
            fromRect = captureElementRect(handBtns[idx] || document.querySelector('#arc-board-wrapper .trio-fan-hand'));
        } else {
            const oppBacks = document.querySelectorAll('#arc-board-wrapper .card-slot-opp .card-opp-back');
            fromRect = captureElementRect(oppBacks[Math.min(idx, Math.max(0, oppBacks.length - 1))] || document.querySelector('#arc-board-wrapper .card-slot-opp'));
        }
    }

    const card = hand.splice(idx, 1)[0];
    d._pendingPlayAnim = {
        fromRect,
        flipFromBack: mover !== viewSymBefore,
        slam: card.r === 3 || card.r === 1,
        color: SUIT_BY_ID[card.s]?.color || '#fbbf24',
        restAngle: d.table.length === 0 ? -3.5 : 4
    };
    d.table.push({ sym: mover, card });
    playSound('flip');
    triggerVibe(14);

    if (d.table.length === 1) {
        const next = mover === 'X' ? 'O' : 'X';
        d.handRevealed = false;
        ArcadeState.currentPlayer = next;
        updateTrioHUD();
        renderTrio();
        if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
        scheduleTrioTimer();
        if (ArcadeState.mode === 'pc' && next === getAISym()) scheduleTrioAI();
        return;
    }

    d.resolving = true;
    const first = d.table[0];
    const second = d.table[1];
    const winIdx = evalTrioTrick(first.card, second.card);
    const winner = winIdx === 0 ? first.sym : second.sym;
    const loser = winner === 'X' ? 'O' : 'X';
    const trickThirds = TRIO_THIRDS[first.card.r] + TRIO_THIRDS[second.card.r];
    d.trickWinner = winner;
    d.sweepDir = null;

    updateTrioHUD();
    renderTrio();

    if (trickThirds >= 3) {
        playSound('win-small');
        showFloatingScoreBadge(`${winner} +${formatPtsThirds(trickThirds)}!`, winner === 'X' ? 'cyan' : 'amber');
    }
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) {
        AppCallbacks.syncArcadeOnlineMove();
    }

    const viewSymNow = viewSymBefore;
    clearTimeout(ArcadeState.flipTimeout);
    setTimeout(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'trio' || !d.resolving) return;
        const trickEls = typeof document !== 'undefined' ? document.querySelectorAll('#arc-board-wrapper .trio-trick-card') : [];
        const targetEl = typeof document !== 'undefined'
            ? document.querySelector(winner === viewSymNow ? '#arc-board-wrapper .trio-fan-hand' : '#arc-board-wrapper .card-slot-opp')
            : null;
        if (trickEls && trickEls.length > 0) {
            sweepCardsToWinner3D(trickEls, targetEl || (winner === viewSymNow ? 'down' : 'up'), { duration: 540 });
        } else {
            d.sweepDir = winner === viewSymNow ? 'down' : 'up';
            renderTrio();
        }
    }, 820);

    ArcadeState.flipTimeout = setTimeout(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'trio') return;
        d.roundThirds[winner] += trickThirds;
        d.takenCount[winner] += 2;
        d.table = [];
        d.trickWinner = null;
        d.sweepDir = null;
        d.resolving = false;

        if (d.deck.length >= 2) {
            d.hands[winner].push(d.deck.pop());
            d.hands[loser].push(d.deck.pop());
            sortHand(d.hands[winner]);
            sortHand(d.hands[loser]);
            d.justDealt = true;
        }

        if (d.hands.X.length === 0 && d.hands.O.length === 0) {
            // Ultima presa (+1 punto pieno = 3 terzi!)
            d.roundThirds[winner] += 3;
            const addX = Math.floor(d.roundThirds.X / 3);
            const addO = Math.floor(d.roundThirds.O / 3);
            d.scores.X += addX;
            d.scores.O += addO;
            showFloatingScoreBadge(`Smazzata: X +${addX} • O +${addO}`, 'amber');
            updateTrioHUD();
            renderTrio();

            const reached = d.scores.X >= TRIO_TARGET || d.scores.O >= TRIO_TARGET;
            if (reached && d.scores.X !== d.scores.O) {
                const matchWinner = ArcadeState.variants.inversa
                    ? (d.scores.X < d.scores.O ? 'X' : 'O')
                    : (d.scores.X > d.scores.O ? 'X' : 'O');
                finishArcadeGame(matchWinner, `${matchWinner} VINCE!`, `Finale Tressette: X ${d.scores.X} – O ${d.scores.O} (obiettivo ${TRIO_TARGET})`);
                return;
            }

            d.roundTransition = true;
            const nextScores = { X: d.scores.X, O: d.scores.O };
            const nextRound = d.round + 1;
            const nextStarter = d.starter === 'X' ? 'O' : 'X';
            ArcadeState.flipTimeout = setTimeout(() => {
                if (!ArcadeState.isActive || ArcadeState.currentGame !== 'trio') return;
                dealTrioRound(nextScores, nextRound, nextStarter);
                if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
            }, 1700);
            return;
        }

        d.handRevealed = false;
        ArcadeState.currentPlayer = winner;
        updateTrioHUD();
        renderTrio();
        if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
        scheduleTrioTimer();
        if (ArcadeState.mode === 'pc' && winner === getAISym()) scheduleTrioAI();
    }, 1380);
}

export function chooseTrioBestIdx(hand, table, diff = 'medium') {
    const legal = getLegalTrioIndices(hand, table);
    if (legal.length <= 1) return legal[0] ?? 0;
    if (diff === 'easy' && Math.random() < 0.35) {
        return legal[Math.floor(Math.random() * legal.length)];
    }

    const inv = !!ArcadeState.variants.inversa;
    if (table.length === 1) {
        const oppCard = table[0].card;
        const oppVal = TRIO_THIRDS[oppCard.r];
        const scored = legal.map(idx => {
            const c = hand[idx];
            const wins = evalTrioTrick(oppCard, c) === 1;
            const myVal = TRIO_THIRDS[c.r];
            let sc = wins ? (18 + (oppVal + myVal) * 6 - TRIO_POWER[c.r] * 0.4) : (-myVal * 6 - TRIO_POWER[c.r] * 0.3);
            if (!wins && oppCard.r === 1) sc -= 8;
            if (inv) sc = -sc;
            return { move: idx, score: sc };
        });
        return pickVariedBestMove(scored, diff, 7, 60) ?? legal[0];
    }

    const scored = legal.map(idx => {
        const c = hand[idx];
        let sc = (c.r === 1 ? -14 : (c.r === 3 ? 6 : (c.r === 2 ? 4 : 0))) - TRIO_THIRDS[c.r] * 2;
        if (inv) sc = -sc;
        return { move: idx, score: sc };
    });
    return pickVariedBestMove(scored, diff, 8, 60) ?? legal[0];
}

export function scheduleTrioAI() {
    ArcadeState.isThinking = true;
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        const aiSym = getAISym();
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'trio' || ArcadeState.currentPlayer !== aiSym) return;
        const d = ArcadeState.data;
        if (d.resolving || d.roundTransition) return;
        const idx = chooseTrioBestIdx(d.hands[aiSym], d.table, ArcadeState.diff);
        playTrioCard(idx, true);
    }, 840);
}

registerGame('trio', {
    init: initTrio,
    render: renderTrio,
    updateHUD: updateTrioHUD,
    scheduleAI: scheduleTrioAI,
    aiOpeningMove: scheduleTrioAI,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            deck: d.deck, hands: d.hands, table: d.table,
            roundThirds: d.roundThirds, takenCount: d.takenCount,
            scores: d.scores, round: d.round, starter: d.starter
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.deck = s.deck || [];
        d.hands = s.hands || { X: [], O: [] };
        d.table = s.table || [];
        d.roundThirds = s.roundThirds || { X: 0, O: 0 };
        d.takenCount = s.takenCount || { X: 0, O: 0 };
        d.scores = s.scores || { X: 0, O: 0 };
        d.round = s.round || 1;
        d.starter = s.starter || 'X';
        d.resolving = false;
        d.roundTransition = false;
        d.trickWinner = null;
        d.sweepDir = null;
        updateTrioHUD();
        renderTrio();
    }
});
