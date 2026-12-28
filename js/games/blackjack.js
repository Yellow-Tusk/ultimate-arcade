// =========================================================================
// ULTIMATE ARCADE — BLACKJACK 21 NEON (REGOLE UFFICIALI CASINÒ • 6 MAZZI)
// - Scarpa ufficiale 6 mazzi (312 carte), rimescolata sotto 60 carte
// - Blackjack Naturale paga 3:2; Banco sta su tutti i 17 (S17)
// - Azioni complete: Carta (Hit), Stai (Stand), Raddoppia (Double Down),
//   Dividi (Split su coppia), Assicurazione (Insurance 2:1 su Asso del Banco)
// - Sfida a 5 mani (1.000 fiches iniziali): vs Banco (PC/Storia) o Duello X vs O (Locale/Online)
// =========================================================================
import { ArcadeState, AppCallbacks, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge
} from '../core/arcade-engine.js';
import {
    flyCard3D, dealCards3D, flipRevealCard3D
} from '../core/anim3d.js';

const FR_SUITS = [
    { id: 'S', icon: '♠', color: '#e2e8f0' },
    { id: 'H', icon: '♥', color: '#f43f5e' },
    { id: 'D', icon: '♦', color: '#fb7185' },
    { id: 'C', icon: '♣', color: '#38bdf8' }
];
const FR_SUIT_MAP = Object.fromEntries(FR_SUITS.map(s => [s.id, s]));
const FR_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const MAX_ROUNDS = 5;
const START_CHIPS = 1000;

function createSixDeckShoe() {
    const shoe = [];
    for (let d = 0; d < 6; d++) {
        for (const s of FR_SUITS) {
            for (const r of FR_RANKS) shoe.push({ s: s.id, r });
        }
    }
    for (let i = shoe.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
    }
    return shoe;
}

export function cardPointValue(r) {
    if (r === 'A') return 11;
    if (r === 'K' || r === 'Q' || r === 'J') return 10;
    return parseInt(r, 10) || 0;
}

export function evalBlackjackHand(cards) {
    let total = 0;
    let aces = 0;
    cards.forEach(c => {
        if (c.r === 'A') { aces++; total += 11; }
        else total += cardPointValue(c.r);
    });
    while (total > 21 && aces > 0) {
        total -= 10;
        aces--;
    }
    const isSoft = aces > 0;
    const isNatural = cards.length === 2 && total === 21;
    return { total, isSoft, isBust: total > 21, isNatural };
}

function drawShoeCard(d) {
    if (!d.shoe || d.shoe.length < 60) d.shoe = createSixDeckShoe();
    return d.shoe.pop();
}

function renderFrenchCardHTML(card, hidden = false) {
    if (hidden || !card || card.hidden || card.s === '?') return `<div class="neon-card card-back card-sm"></div>`;
    const sm = FR_SUIT_MAP[card.s] || FR_SUITS[0];
    return `
        <div class="neon-card card-french card-sm" style="--suit-color:${sm.color};">
            <div class="card-corner-tl"><span>${card.r}</span><span class="text-[10px]">${sm.icon}</span></div>
            <div class="card-center-suit">${sm.icon}</div>
            <div class="card-corner-br"><span>${card.r}</span></div>
        </div>
    `;
}

function isDuelMode() {
    return ArcadeState.mode === 'local' || ArcadeState.mode === 'online';
}

export function initBlackjack() {
    const shoe = createSixDeckShoe();
    ArcadeState.data = {
        shoe,
        round: 1,
        maxRounds: MAX_ROUNDS,
        phase: 'bet', // 'bet' | 'play' | 'result'
        chips: { X: START_CHIPS, O: START_CHIPS },
        bets: { X: 100, O: 100 },
        betPlaced: { X: false, O: false },
        dealer: [],
        dealerRevealed: false,
        // Ogni giocatore ha 1 o 2 mani (in caso di Split): [{ cards, bet, done, doubled, result }]
        hands: { X: [], O: [] },
        activeHandIdx: { X: 0, O: 0 },
        insuranceBet: { X: 0, O: 0 },
        insuranceAsked: { X: false, O: false },
        lastMsg: `Mano 1/${MAX_ROUNDS} • Scegli la puntata e distribuisci le carte!`
    };
    ArcadeState.currentPlayer = 'X';
    updateBlackjackHUD();
    renderBlackjack();
}

export function updateBlackjackHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (!pills) return;
    if (isDuelMode()) {
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${d.chips.X}</span>
            <span class="px-2 py-0.5 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${d.chips.O}</span>
            <span class="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">M.${d.round}/${d.maxRounds}</span>
        `;
    } else {
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Fiches: ${d.chips.X}</span>
            <span class="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">Mano ${d.round}/${d.maxRounds}</span>
        `;
    }
}

export function renderBlackjack() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;

    const cp = ArcadeState.currentPlayer;
    const canAct = canArcadeHumanAct();

    wrap.innerHTML = '';
    footer.innerHTML = '';

    const board = document.createElement('div');
    board.className = 'card-table-shell w-full';

    // 1. Area Banco (altezza fissa — zero spostamento!)
    const dealerBox = document.createElement('div');
    dealerBox.className = 'bj-dealer-zone';
    const dEval = d.dealer.length > 0 ? evalBlackjackHand(d.dealerRevealed ? d.dealer : [d.dealer[0]]) : null;
    const dScoreText = dEval ? (d.dealerRevealed ? `${dEval.total}${dEval.isNatural ? ' BLACKJACK!' : (dEval.isBust ? ' SBALLATO' : '')}` : `${dEval.total} + ?`) : 'In attesa';
    const dCardsHTML = d.dealer.length > 0
        ? d.dealer.map((c, idx) => {
            return `<div class="bj-dealer-card-wrap" data-d-idx="${idx}">${renderFrenchCardHTML(c, !d.dealerRevealed && idx === 1)}</div>`;
        }).join('')
        : `<span class="text-xs opacity-50 italic">Banco pronto (sta su tutti i 17)</span>`;
    dealerBox.innerHTML = `
        <div class="flex items-center justify-between w-full px-1">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">🏛️ BANCO</span>
            <span class="text-xs font-mono font-bold text-amber-400">${dScoreText}</span>
        </div>
        <div class="flex items-center justify-center gap-2 flex-1 min-h-0">${dCardsHTML}</div>
    `;
    board.appendChild(dealerBox);

    // 2. Area Giocatore/i (flex-1 fisso, zero spostamento!)
    const playersZone = document.createElement('div');
    playersZone.className = 'bj-players-zone';
    const syms = isDuelMode() ? ['X', 'O'] : ['X'];
    syms.forEach(sym => {
        const pBox = document.createElement('div');
        const isTurn = d.phase === 'play' && cp === sym;
        pBox.className = `bj-player-card${isTurn ? ' ring-2 ring-cyan-400/70' : ''}`;

        const pHands = d.hands[sym] || [];
        let handsHTML = '';
        if (pHands.length === 0) {
            handsHTML = `<div class="flex-1 flex items-center justify-center text-xs opacity-65 py-2">Puntata selezionata: <strong class="text-amber-300 font-mono ml-1">${d.bets[sym]}</strong>&nbsp;fiches</div>`;
        } else {
            handsHTML = `<div class="flex flex-wrap justify-center items-center gap-2.5 flex-1 min-h-0">` + pHands.map((h, hIdx) => {
                const ev = evalBlackjackHand(h.cards);
                const activeMark = isTurn && d.activeHandIdx[sym] === hIdx ? 'border-cyan-400/70 bg-cyan-500/10' : 'border-white/10';
                const shakeCls = ev.isBust && d.justHitKey === `${sym}-${hIdx}` ? 'card-bust-shake' : '';
                const badge = h.result ? `<span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-black/40 ${h.result.includes('+') ? 'text-emerald-400' : (h.result.includes('Push') ? 'text-amber-300' : 'text-red-400')}">${h.result}</span>` : '';
                return `
                    <div class="flex flex-col items-center gap-1 p-1.5 rounded-lg border ${activeMark} ${shakeCls}" data-bj-hand="${sym}-${hIdx}">
                        <div class="flex -space-x-2">${h.cards.map((c, cIdx) => {
                            return `<div class="bj-player-card-item" data-c-idx="${cIdx}">${renderFrenchCardHTML(c)}</div>`;
                        }).join('')}</div>
                        <div class="flex items-center gap-1.5 text-[11px] font-mono font-bold">
                            <span class="${ev.isBust ? 'text-red-400' : (ev.total === 21 ? 'text-emerald-400' : 'text-cyan-300')}">${ev.total}${ev.isSoft && ev.total <= 21 ? ' (Soft)' : ''}</span>
                            <span class="opacity-60">• ${h.bet}</span>
                            ${badge}
                        </div>
                    </div>
                `;
            }).join('') + `</div>`;
        }

        pBox.innerHTML = `
            <div class="flex items-center justify-between w-full px-1">
                <span class="text-[11px] font-extrabold ${sym === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'}">${sym === 'X' ? 'GIOCATORE X' : 'GIOCATORE O'}</span>
                <span class="text-xs font-mono font-bold text-amber-300">🪙 ${d.chips[sym]}</span>
            </div>
            ${handsHTML}
        `;
        playersZone.appendChild(pBox);
    });
    const wasDealtRound = !!d.justDealtRound;
    const wasRevealed = !!d.justRevealed;
    const wasDealerHit = !!d.justDealerHit;
    const hitKeyNow = d.justHitKey;
    const hitSlamNow = !!d.justHitSlam;
    const splitSymNow = d.justSplitSym;
    d.justDealtRound = false;
    d.justRevealed = false;
    d.justDealerHit = false;
    d.justHitKey = null;
    d.justHitSlam = false;
    d.justSplitSym = null;
    board.appendChild(playersZone);

    // 3. Controlli dinamici in slot di altezza FISSA (zero spostamento!)
    const ctrl = document.createElement('div');
    ctrl.className = 'bj-ctrl-slot';

    if (d.phase === 'bet' && canAct) {
        const myChips = d.chips[cp];
        const betRow = document.createElement('div');
        betRow.className = 'flex flex-wrap justify-center gap-1.5';
        [50, 100, 250, 500].forEach(amt => {
            const disabled = amt > myChips;
            const active = d.bets[cp] === amt;
            const b = document.createElement('button');
            b.type = 'button';
            b.disabled = disabled;
            b.className = `px-3 py-1.5 rounded-lg font-mono font-extrabold text-xs border transition-all ${active ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-slate-800 text-amber-300 border-amber-500/30'} ${disabled ? 'opacity-35' : 'active:scale-95'}`;
            b.textContent = `${amt}`;
            b.onclick = () => bjSetBet(amt);
            betRow.appendChild(b);
        });
        ctrl.appendChild(betRow);

        const dealBtn = document.createElement('button');
        dealBtn.type = 'button';
        dealBtn.className = 'px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs active:scale-95 transition-transform';
        dealBtn.textContent = isDuelMode() && cp === 'X' ? `Conferma Puntata X (${d.bets.X})` : `🃏 Distribuisci Carte (${d.bets[cp]})`;
        dealBtn.onclick = () => bjConfirmBet();
        ctrl.appendChild(dealBtn);
    } else if (d.phase === 'play' && canAct) {
        const h = d.hands[cp][d.activeHandIdx[cp]];
        if (h) {
            const canDouble = h.cards.length === 2 && d.chips[cp] >= h.bet;
            const canSplit = h.cards.length === 2 && d.hands[cp].length === 1 &&
                cardPointValue(h.cards[0].r) === cardPointValue(h.cards[1].r) && d.chips[cp] >= h.bet;
            const canInsure = !d.insuranceAsked[cp] && d.dealer[0]?.r === 'A' && h.cards.length === 2 &&
                d.hands[cp].length === 1 && d.chips[cp] >= Math.floor(h.bet / 2);

            const actRow = document.createElement('div');
            actRow.className = 'flex flex-wrap justify-center gap-2';
            actRow.innerHTML = `
                <button type="button" onclick="bjAction('hit')" class="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs active:scale-95">➕ Carta</button>
                <button type="button" onclick="bjAction('stand')" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs active:scale-95">✋ Stai</button>
                ${canDouble ? `<button type="button" onclick="bjAction('double')" class="px-3.5 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-extrabold text-xs active:scale-95">×2 Raddoppia</button>` : ''}
                ${canSplit ? `<button type="button" onclick="bjAction('split')" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs active:scale-95">✂️ Dividi</button>` : ''}
                ${canInsure ? `<button type="button" onclick="bjAction('insure')" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs active:scale-95">🛡️ Assicura (${Math.floor(h.bet / 2)})</button>` : ''}
            `;
            ctrl.appendChild(actRow);
        }
    } else if (d.phase === 'result' && canAct) {
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs active:scale-95';
        nextBtn.textContent = d.round < d.maxRounds ? `Prossima Mano (${d.round + 1}/${d.maxRounds}) →` : '🏁 Vedi Risultato Finale';
        nextBtn.onclick = () => bjNextRound();
        ctrl.appendChild(nextBtn);
    }

    board.appendChild(ctrl);
    wrap.appendChild(board);

    // Origine virtuale della scarpa del croupier (angolo superiore destro del tavolo)
    const tblR = board.getBoundingClientRect ? board.getBoundingClientRect() : null;
    const shoeRect = tblR && tblR.width > 0
        ? { left: tblR.right - 56, top: tblR.top + 8, width: 48, height: 68 }
        : null;

    if (wasDealtRound) {
        const playerCards = playersZone.querySelectorAll('.bj-player-card-item');
        const dealerCards = dealerBox.querySelectorAll('.bj-dealer-card-wrap');
        const dealOrder = [...Array.from(playerCards), ...Array.from(dealerCards)];
        dealOrder.forEach((el, idx) => {
            const isHole = el.classList.contains('bj-dealer-card-wrap') && el.dataset.dIdx === '1' && !d.dealerRevealed;
            flyCard3D(shoeRect, el, {
                flipFromBack: !isHole,
                duration: 560,
                delay: idx * 105,
                fallbackDx: 65,
                fallbackDy: -55
            });
        });
    } else {
        if (hitKeyNow) {
            const handWrap = playersZone.querySelector(`[data-bj-hand="${hitKeyNow}"]`);
            const cards = handWrap ? handWrap.querySelectorAll('.bj-player-card-item') : [];
            const lastCard = cards[cards.length - 1];
            if (lastCard) {
                flyCard3D(shoeRect, lastCard, {
                    flipFromBack: true,
                    slam: hitSlamNow,
                    burstColor: hitSlamNow ? '#e879f9' : undefined,
                    duration: 580,
                    fallbackDx: 65,
                    fallbackDy: -75
                });
            }
        }
        if (splitSymNow) {
            const splitCards = playersZone.querySelectorAll(`[data-bj-hand^="${splitSymNow}-"] .bj-player-card-item[data-c-idx="1"]`);
            dealCards3D(shoeRect, splitCards, { stagger: 120, duration: 560, fallbackDx: 65, fallbackDy: -75 });
        }
        if (wasRevealed) {
            const holeEl = dealerBox.querySelector('.bj-dealer-card-wrap[data-d-idx="1"]');
            if (holeEl) flipRevealCard3D(holeEl, { duration: 640 });
        }
        if (wasDealerHit) {
            const dCards = dealerBox.querySelectorAll('.bj-dealer-card-wrap');
            const newestD = dCards[dCards.length - 1];
            if (newestD) {
                flyCard3D(shoeRect, newestD, {
                    flipFromBack: true,
                    duration: 560,
                    fallbackDx: 65,
                    fallbackDy: -25
                });
            }
        }
    }

    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

export function bjSetBet(amt) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.phase !== 'bet') return;
    const cp = ArcadeState.currentPlayer;
    if (amt > d.chips[cp]) return;
    d.bets[cp] = amt;
    playSound('pop');
    renderBlackjack();
}

export function bjConfirmBet() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.phase !== 'bet' || d._onlineBusy) return;
    const cp = ArcadeState.currentPlayer;
    const bet = Math.min(d.bets[cp], d.chips[cp]);
    if (bet <= 0) return;

    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._onlineBusy = true;
        playSound('pop');
        callOnlineAction({ action: 'blackjackAction', code: ArcadeState.roomCode, subAction: 'bet', amount: bet })
            .then(res => {
                d._onlineBusy = false;
                if (res && res.dealt) { playSound('flip'); triggerVibe(14); }
            })
            .catch(err => {
                d._onlineBusy = false;
                showArcToast(err?.message || '⚠️ Puntata non valida.');
            });
        return;
    }

    d.bets[cp] = bet;
    d.betPlaced[cp] = true;
    playSound('pop');

    if (isDuelMode() && !d.betPlaced.O) {
        ArcadeState.currentPlayer = 'O';
        d.lastMsg = `X punta ${d.bets.X}. Ora punta O!`;
        updateBlackjackHUD();
        renderBlackjack();
        if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
        return;
    }

    // Distribuisci le carte!
    const syms = isDuelMode() ? ['X', 'O'] : ['X'];
    syms.forEach(sym => {
        const b = Math.min(d.bets[sym], d.chips[sym]);
        d.chips[sym] -= b;
        d.hands[sym] = [{
            cards: [drawShoeCard(d), drawShoeCard(d)],
            bet: b,
            done: false,
            doubled: false,
            result: ''
        }];
        d.activeHandIdx[sym] = 0;
        d.insuranceBet[sym] = 0;
        d.insuranceAsked[sym] = false;
    });
    d.dealer = [drawShoeCard(d), drawShoeCard(d)];
    d.dealerRevealed = false;
    d.justDealtRound = true;
    d.phase = 'play';
    ArcadeState.currentPlayer = 'X';
    playSound('flip');
    triggerVibe(14);

    // Controlla Blackjack naturale immediato su X
    const evX = evalBlackjackHand(d.hands.X[0].cards);
    if (evX.isNatural) {
        d.hands.X[0].done = true;
        showFloatingScoreBadge('🃏 BLACKJACK 21!', 'amber');
        advanceBlackjackTurn();
        return;
    }

    d.lastMsg = d.dealer[0].r === 'A'
        ? 'Banco mostra Asso! Puoi attivare Assicurazione (2:1) o giocare.'
        : `Mano ${d.round}/${d.maxRounds}: tocca a X!`;
    updateBlackjackHUD();
    renderBlackjack();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
}

export function bjAction(type) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.phase !== 'play' || d._onlineBusy) return;
    const cp = ArcadeState.currentPlayer;
    const h = d.hands[cp][d.activeHandIdx[cp]];
    if (!h || h.done) return;

    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._onlineBusy = true;
        playSound(type === 'hit' ? 'flip' : 'pop');
        triggerVibe(14);
        callOnlineAction({ action: 'blackjackAction', code: ArcadeState.roomCode, subAction: type })
            .then(() => { d._onlineBusy = false; })
            .catch(err => {
                d._onlineBusy = false;
                showArcToast(err?.message || '⚠️ Azione Blackjack non consentita.');
            });
        return;
    }

    if (type === 'insure') {
        const cost = Math.floor(h.bet / 2);
        if (d.chips[cp] < cost || d.insuranceAsked[cp]) return;
        d.chips[cp] -= cost;
        d.insuranceBet[cp] = cost;
        d.insuranceAsked[cp] = true;
        playSound('win-small');
        d.lastMsg = `🛡️ ${cp} attiva Assicurazione (${cost} fiches, paga 2:1 su Blackjack del Banco).`;
        updateBlackjackHUD();
        renderBlackjack();
        if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
        return;
    }

    d.insuranceAsked[cp] = true;

    if (type === 'hit') {
        h.cards.push(drawShoeCard(d));
        d.justHitKey = `${cp}-${d.activeHandIdx[cp]}`;
        playSound('flip');
        triggerVibe(12);
        const ev = evalBlackjackHand(h.cards);
        if (ev.isBust) {
            h.done = true;
            h.result = 'Sballato!';
            playSound('error');
            d.lastMsg = `💥 ${cp} sballa con ${ev.total}!`;
            advanceBlackjackTurn();
            return;
        }
        if (ev.total === 21) {
            h.done = true;
            playSound('win-small');
            d.lastMsg = `✨ ${cp} raggiunge 21!`;
            advanceBlackjackTurn();
            return;
        }
        d.lastMsg = `${cp} pesca carta → ${ev.total}`;
    } else if (type === 'stand') {
        h.done = true;
        playSound('pop');
        const ev = evalBlackjackHand(h.cards);
        d.lastMsg = `${cp} sta con ${ev.total}.`;
        advanceBlackjackTurn();
        return;
    } else if (type === 'double') {
        if (h.cards.length !== 2 || d.chips[cp] < h.bet) return;
        d.chips[cp] -= h.bet;
        h.bet *= 2;
        h.doubled = true;
        h.cards.push(drawShoeCard(d));
        d.justHitKey = `${cp}-${d.activeHandIdx[cp]}`;
        d.justHitSlam = true;
        h.done = true;
        playSound('win-small');
        triggerVibe(20);
        const ev = evalBlackjackHand(h.cards);
        if (ev.isBust) h.result = 'Sballato!';
        d.lastMsg = `×2 ${cp} raddoppia → ${ev.total}${ev.isBust ? ' (Sballato!)' : ''}`;
        advanceBlackjackTurn();
        return;
    } else if (type === 'split') {
        if (h.cards.length !== 2 || d.hands[cp].length !== 1 || d.chips[cp] < h.bet) return;
        d.chips[cp] -= h.bet;
        const c2 = h.cards.pop();
        h.cards.push(drawShoeCard(d));
        d.hands[cp].push({
            cards: [c2, drawShoeCard(d)],
            bet: h.bet,
            done: false,
            doubled: false,
            result: ''
        });
        d.justSplitSym = cp;
        playSound('win-small');
        d.lastMsg = `✂️ ${cp} divide la coppia in 2 mani!`;
    }

    updateBlackjackHUD();
    renderBlackjack();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
}

function advanceBlackjackTurn() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;

    // Altra mano dello stesso giocatore (dopo Split)?
    const nextH = d.hands[cp].findIndex(h => !h.done);
    if (nextH >= 0) {
        d.activeHandIdx[cp] = nextH;
        updateBlackjackHUD();
        renderBlackjack();
        if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
        return;
    }

    // In modalità Duello, tocca a O?
    if (isDuelMode() && cp === 'X') {
        ArcadeState.currentPlayer = 'O';
        const evO = evalBlackjackHand(d.hands.O[0].cards);
        if (evO.isNatural) {
            d.hands.O[0].done = true;
            resolveDealerAndPayouts();
            return;
        }
        d.lastMsg = 'Tocca al Giocatore O!';
        updateBlackjackHUD();
        renderBlackjack();
        if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
        return;
    }

    resolveDealerAndPayouts();
}

function resolveDealerAndPayouts() {
    const d = ArcadeState.data;
    d.dealerRevealed = true;
    d.justRevealed = true;
    const syms = isDuelMode() ? ['X', 'O'] : ['X'];
    const anyAlive = syms.some(sym => d.hands[sym].some(h => !evalBlackjackHand(h.cards).isBust));

    const finishPayouts = () => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'blackjack') return;
        const dEval = evalBlackjackHand(d.dealer);
        const notes = [];

        syms.forEach(sym => {
            if (d.insuranceBet[sym] > 0 && dEval.isNatural) {
                d.chips[sym] += d.insuranceBet[sym] * 3;
                notes.push(`🛡️ ${sym} vince Assicurazione!`);
            }

            d.hands[sym].forEach(h => {
                const pEval = evalBlackjackHand(h.cards);
                if (pEval.isBust) {
                    h.result = `-${h.bet}`;
                } else if (pEval.isNatural && !dEval.isNatural) {
                    const win = Math.floor(h.bet * 1.5);
                    d.chips[sym] += h.bet + win;
                    h.result = `+${win} (BJ 3:2!)`;
                    playSound('victory');
                } else if (dEval.isNatural && !pEval.isNatural) {
                    h.result = `-${h.bet}`;
                } else if (dEval.isBust || pEval.total > dEval.total) {
                    d.chips[sym] += h.bet * 2;
                    h.result = `+${h.bet}`;
                    playSound('win-small');
                } else if (pEval.total === dEval.total) {
                    d.chips[sym] += h.bet;
                    h.result = 'Push (Pari)';
                } else {
                    h.result = `-${h.bet}`;
                }
            });
        });

        d.phase = 'result';
        ArcadeState.isThinking = false;
        ArcadeState.currentPlayer = 'X';
        d.lastMsg = `Banco: ${dEval.total}${dEval.isBust ? ' (SBALLATO!)' : (dEval.isNatural ? ' (BLACKJACK!)' : '')}${notes.length ? ' • ' + notes.join(' ') : ''}`;
        updateBlackjackHUD();
        renderBlackjack();
        if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
    };

    if (anyAlive && evalBlackjackHand(d.dealer).total < 17) {
        ArcadeState.isThinking = true;
        d.lastMsg = 'Il Banco gira la carta...';
        updateBlackjackHUD();
        renderBlackjack();
        const stepDealerDraw = () => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'blackjack') {
                ArcadeState.isThinking = false;
                return;
            }
            if (evalBlackjackHand(d.dealer).total < 17) {
                d.dealer.push(drawShoeCard(d));
                d.justDealerHit = true;
                playSound('flip');
                renderBlackjack();
                clearTimeout(ArcadeState.aiTimeout);
                ArcadeState.aiTimeout = setTimeout(stepDealerDraw, 780);
            } else {
                clearTimeout(ArcadeState.aiTimeout);
                ArcadeState.aiTimeout = setTimeout(finishPayouts, 620);
            }
        };
        clearTimeout(ArcadeState.aiTimeout);
        ArcadeState.aiTimeout = setTimeout(stepDealerDraw, 760);
        return;
    }

    finishPayouts();
}

export function bjNextRound() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.phase !== 'result' || d._onlineBusy) return;

    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._onlineBusy = true;
        playSound('pop');
        callOnlineAction({ action: 'blackjackAction', code: ArcadeState.roomCode, subAction: 'nextRound' })
            .then(() => { d._onlineBusy = false; })
            .catch(err => {
                d._onlineBusy = false;
                showArcToast(err?.message || '⚠️ Impossibile avanzare.');
            });
        return;
    }

    const duel = isDuelMode();
    const bankrupt = duel ? (d.chips.X < 50 || d.chips.O < 50) : (d.chips.X < 50);

    if (d.round >= d.maxRounds || bankrupt) {
        if (duel) {
            let winner = 'D';
            if (d.chips.X !== d.chips.O) {
                winner = ArcadeState.variants.inversa
                    ? (d.chips.X < d.chips.O ? 'X' : 'O')
                    : (d.chips.X > d.chips.O ? 'X' : 'O');
            }
            finishArcadeGame(winner, winner === 'D' ? 'PAREGGIO!' : `${winner} VINCE!`, `Fiches finali dopo ${d.round} mani: X ${d.chips.X} – O ${d.chips.O}`);
        } else {
            const won = d.chips.X > START_CHIPS;
            const draw = d.chips.X === START_CHIPS;
            const winner = draw ? 'D' : (won ? 'X' : 'O');
            finishArcadeGame(winner, won ? 'BANCO BATTUTO!' : (draw ? 'IN PARI!' : 'IL BANCO VINCE'), `Saldo finale: ${d.chips.X} fiches (partenza: ${START_CHIPS})`);
        }
        return;
    }

    d.round++;
    d.phase = 'bet';
    d.dealer = [];
    d.dealerRevealed = false;
    d.hands = { X: [], O: [] };
    d.betPlaced = { X: false, O: false };
    d.bets.X = Math.min(d.bets.X, d.chips.X);
    d.bets.O = Math.min(d.bets.O, d.chips.O);
    ArcadeState.currentPlayer = 'X';
    d.lastMsg = `Mano ${d.round}/${d.maxRounds} • Scegli la puntata!`;
    updateBlackjackHUD();
    renderBlackjack();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
}

registerGame('blackjack', {
    init: initBlackjack,
    render: renderBlackjack,
    updateHUD: updateBlackjackHUD,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            shoe: d.shoe.slice(-80),
            round: d.round, maxRounds: d.maxRounds, phase: d.phase,
            chips: d.chips, bets: d.bets, betPlaced: d.betPlaced,
            dealer: d.dealer, dealerRevealed: d.dealerRevealed,
            hands: d.hands, activeHandIdx: d.activeHandIdx,
            insuranceBet: d.insuranceBet, insuranceAsked: d.insuranceAsked,
            lastMsg: d.lastMsg
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        Object.assign(d, s);
        if (s.secureHands) {
            d.shoe = new Array(s.shoeCount || 0).fill({ s: 'S', r: '2' });
        }
        updateBlackjackHUD();
        renderBlackjack();
    }
});
