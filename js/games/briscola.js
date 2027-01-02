// =========================================================================
// ULTIMATE ARCADE — BRISCOLA ITALIANA (REGOLE UFFICIALI 40 CARTE • 120 PT)
// - Mazzo 40 carte (Denari, Coppe, Spade, Bastoni)
// - Valori ufficiali: Asso=11, Tre=10, Re=4, Cavallo=3, Fante=2, 7..2=0
// - Nessun obbligo di risposta al seme; Briscola scoperta pescata per ultima
// - Vince chi raggiunge >= 61 punti (60-60 = Pareggio)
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

export const IT_SUITS = [
    { id: 'D', name: 'Denari',  icon: '🪙', color: '#fbbf24', bg: 'rgba(251,191,36,0.14)' },
    { id: 'C', name: 'Coppe',   icon: '🏆', color: '#f43f5e', bg: 'rgba(244,63,94,0.14)' },
    { id: 'S', name: 'Spade',   icon: '⚔️', color: '#22d3ee', bg: 'rgba(34,211,238,0.14)' },
    { id: 'B', name: 'Bastoni', icon: '🪵', color: '#10b981', bg: 'rgba(16,185,129,0.14)' }
];

const SUIT_BY_ID = Object.fromEntries(IT_SUITS.map(s => [s.id, s]));

// Valore in punti ufficiale Briscola
export const BRISCOLA_PTS = { 1: 11, 3: 10, 10: 4, 9: 3, 8: 2, 7: 0, 6: 0, 5: 0, 4: 0, 2: 0 };
// Forza di presa ufficiale Briscola (più alto vince)
export const BRISCOLA_POWER = { 1: 10, 3: 9, 10: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };
export const IT_RANK_LABEL = { 1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: 'F', 9: 'C', 10: 'R' };
export const IT_RANK_NAME = { 1: 'Asso', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: 'Fante', 9: 'Cavallo', 10: 'Re' };

function createItalianDeck() {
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

export function briscolaCardLabel(c) {
    const sm = SUIT_BY_ID[c.s];
    return `${IT_RANK_NAME[c.r]} di ${sm.name}`;
}

export function evalBriscolaTrick(firstCard, secondCard, briscolaSuit) {
    const fIsB = firstCard.s === briscolaSuit;
    const sIsB = secondCard.s === briscolaSuit;
    if (fIsB && !sIsB) return 0; // vince il primo
    if (!fIsB && sIsB) return 1; // vince il secondo
    if (firstCard.s === secondCard.s) {
        return BRISCOLA_POWER[secondCard.r] > BRISCOLA_POWER[firstCard.r] ? 1 : 0;
    }
    return 0; // seme diverso non di briscola: vince sempre il primo
}

export function renderItalianSuitSVG(suitId) {
    if (suitId === 'D') {
        return `<svg viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="16" cy="16" r="13" fill="#f59e0b" stroke="#92400e" stroke-width="2"/>
            <circle cx="16" cy="16" r="9.5" fill="#fde68a" stroke="#b45309" stroke-width="1.2"/>
            <path d="M16 7.5 L18.2 13.4 L24.5 13.6 L19.5 17.4 L21.2 23.5 L16 19.8 L10.8 23.5 L12.5 17.4 L7.5 13.6 L13.8 13.4 Z" fill="#d97706" stroke="#92400e" stroke-width="0.9"/>
        </svg>`;
    }
    if (suitId === 'C') {
        return `<svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M8 6 H24 L22 14 C21.2 18.2 18.8 20 16 20 C13.2 20 10.8 18.2 10 14 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.6"/>
            <ellipse cx="16" cy="6" rx="8" ry="2.2" fill="#fbbf24" stroke="#7f1d1d" stroke-width="1.2"/>
            <rect x="14.2" y="20" width="3.6" height="5.5" fill="#d97706" stroke="#7f1d1d" stroke-width="1.1"/>
            <path d="M10 27.5 Q16 24.5 22 27.5 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.4"/>
        </svg>`;
    }
    if (suitId === 'S') {
        return `<svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3 L19 19 L16 21 L13 19 Z" fill="#60a5fa" stroke="#1e3a8a" stroke-width="1.5"/>
            <line x1="16" y1="5" x2="16" y2="19" stroke="#eff6ff" stroke-width="1.1"/>
            <path d="M9 20 Q16 22.5 23 20" fill="none" stroke="#b45309" stroke-width="2.6" stroke-linecap="round"/>
            <rect x="14.5" y="21" width="3" height="5.5" rx="1" fill="#1e3a8a"/>
            <circle cx="16" cy="27.8" r="2.2" fill="#f59e0b" stroke="#78350f" stroke-width="1"/>
        </svg>`;
    }
    return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M13 27 L14.4 9 C14.5 6.5 17.5 6.5 17.6 9 L19 27 Z" fill="#854d0e" stroke="#422006" stroke-width="1.5"/>
        <ellipse cx="16" cy="7" rx="3.4" ry="2.6" fill="#a16207" stroke="#422006" stroke-width="1.3"/>
        <path d="M13.5 15 Q10 13 10.5 10.5 Q13 11.5 14 13.5" fill="#16a34a" stroke="#14532d" stroke-width="1"/>
        <path d="M18.5 19 Q22 17 21.5 14.5 Q19 15.5 18 17.5" fill="#16a34a" stroke="#14532d" stroke-width="1"/>
    </svg>`;
}

function renderItalianCourtSVG(rank, suitId) {
    const suitSvg = renderItalianSuitSVG(suitId);
    const ink = { D: '#92400e', C: '#991b1b', S: '#1e3a8a', B: '#14532d' }[suitId] || '#1e293b';
    if (rank === 10) {
        return `<div class="it-court-wrap">
            <svg viewBox="0 0 32 28" aria-hidden="true">
                <path d="M5 20 L7 8 L12.5 13 L16 6 L19.5 13 L25 8 L27 20 Z" fill="#f59e0b" stroke="#78350f" stroke-width="1.6"/>
                <rect x="5" y="20" width="22" height="3.5" rx="1" fill="#b45309" stroke="#78350f" stroke-width="1.1"/>
                <circle cx="16" cy="15.5" r="2.1" fill="#dc2626"/>
            </svg>
            <div style="width:14px;height:14px;">${suitSvg}</div>
        </div>`;
    }
    if (rank === 9) {
        return `<div class="it-court-wrap">
            <svg viewBox="0 0 32 28" aria-hidden="true">
                <path d="M9 24 C9 16 11 11 16 8 L21 5 L20 9 L25 11 L23 15 L18 14 C17 17 18 20 21 24 Z" fill="${ink}" opacity="0.9"/>
            </svg>
            <div style="width:13px;height:13px;">${suitSvg}</div>
        </div>`;
    }
    return `<div class="it-court-wrap">
        <svg viewBox="0 0 32 28" aria-hidden="true">
            <circle cx="16" cy="10" r="4.2" fill="${ink}" opacity="0.88"/>
            <path d="M9 24 C10 17 22 17 23 24 Z" fill="${ink}" opacity="0.88"/>
            <path d="M11 7 L21 7 L19 4 L13 4 Z" fill="#d97706"/>
        </svg>
        <div style="width:13px;height:13px;">${suitSvg}</div>
    </div>`;
}

export function renderItalianCardHTML(card, opts = {}) {
    const sm = SUIT_BY_ID[card.s];
    const rankLbl = IT_RANK_LABEL[card.r];
    const ink = { D: '#92400e', C: '#991b1b', S: '#1e3a8a', B: '#14532d' }[card.s] || '#1e293b';
    const pts = opts.showPts ? BRISCOLA_PTS[card.r] : 0;
    const cls = [
        'neon-card card-italian',
        opts.playable ? 'card-playable' : '',
        opts.selected ? 'card-selected' : '',
        opts.small ? 'card-sm' : '',
        opts.briscola ? 'card-briscola-glow' : '',
        opts.winGlow ? 'card-win-glow' : ''
    ].filter(Boolean).join(' ');

    const suitSvg = renderItalianSuitSVG(card.s);
    let innerHtml = '';
    if (card.r === 1) {
        innerHtml = `<div class="it-ace-svg">${suitSvg}</div>`;
    } else if (card.r >= 8) {
        innerHtml = renderItalianCourtSVG(card.r, card.s);
    } else {
        const pips = new Array(card.r).fill(suitSvg).join('');
        const gridCls = card.r <= 3 ? 'it-pips-grid it-pips-3' : 'it-pips-grid';
        innerHtml = `<div class="${gridCls}">${pips}</div>`;
    }

    return `
        <div class="${cls}" style="--suit-color:${sm.color}; --suit-bg:${sm.bg}; --suit-ink:${ink};">
            <div class="card-corner-tl"><span>${rankLbl}</span></div>
            <div class="it-card-inner">${innerHtml}</div>
            ${pts > 0 ? `<span class="card-pts-tag">+${pts}</span>` : ''}
            <div class="card-corner-br"><span>${rankLbl}</span></div>
        </div>
    `;
}

export function initBriscola() {
    const deck = createItalianDeck();
    const handX = [deck.pop(), deck.pop(), deck.pop()];
    const handO = [deck.pop(), deck.pop(), deck.pop()];
    // La 7ª carta è la Briscola scoperta, posta in fondo al mazzo (index 0)
    const briscolaCard = deck.pop();
    deck.unshift(briscolaCard);

    ArcadeState.data = {
        deck,
        briscolaCard,
        briscolaSuit: briscolaCard.s,
        hands: { X: handX, O: handO },
        table: [], // [{ sym, card }]
        scores: { X: 0, O: 0 },
        takenCount: { X: 0, O: 0 },
        resolving: false,
        handRevealed: false,
        justDealtInitial: true,
        lastMsg: `Briscola: ${SUIT_BY_ID[briscolaCard.s].icon} ${SUIT_BY_ID[briscolaCard.s].name} (${IT_RANK_NAME[briscolaCard.r]})`
    };
    ArcadeState.currentPlayer = 'X';
    updateBriscolaHUD();
    renderBriscola();
    scheduleBriscolaTimer();
}

function scheduleBriscolaTimer() {
    startArcTimer(15, () => {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || d.resolving) return;
        const cp = ArcadeState.currentPlayer;
        if (d.hands[cp] && d.hands[cp].length > 0) {
            playBriscolaCard(0, true);
        }
    });
}

export function updateBriscolaHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (!pills) return;
    const sm = SUIT_BY_ID[d.briscolaSuit];
    pills.innerHTML = `
        <span class="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${d.scores.X}</span>
        <span class="px-2 py-0.5 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${d.scores.O}</span>
        <span class="px-2 py-0.5 rounded border text-xs font-bold" style="color:${sm.color};border-color:${sm.color};background:${sm.bg};">${sm.icon} ${d.deck.length}</span>
    `;
}

export function renderBriscola() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;

    const cp = ArcadeState.currentPlayer;
    const viewSym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : (ArcadeState.mode === 'online' ? ArcadeState.mySymbol : cp);
    const oppSym = viewSym === 'X' ? 'O' : 'X';
    const canAct = canArcadeHumanAct() && !d.resolving && cp === viewSym;
    const sm = SUIT_BY_ID[d.briscolaSuit];

    wrap.innerHTML = '';
    footer.innerHTML = '';

    const board = document.createElement('div');
    board.className = 'card-table-shell w-full';

    // Riga avversario (altezza fissa — zero layout shift)
    const oppRow = document.createElement('div');
    oppRow.className = 'card-slot-opp';
    const oppBacks = (d.hands[oppSym] || []).map(() => `<div class="neon-card card-back-italian card-opp-back"></div>`).join('');
    oppRow.innerHTML = `
        <div class="text-[11px] font-bold opacity-80">${ArcadeState.mode === 'pc' ? 'IA' : oppSym} (${(d.hands[oppSym] || []).length}) • ${d.scores[oppSym]} pt</div>
        <div class="flex gap-1.5 items-center">${oppBacks || '<span class="text-[11px] opacity-40">—</span>'}</div>
    `;
    board.appendChild(oppRow);

    // Zona centrale fissa: Mazzo + Briscola scoperta a sinistra, Carte giocate al centro
    const mid = document.createElement('div');
    mid.className = 'card-arena-mid';

    const deckArea = document.createElement('div');
    deckArea.className = 'flex flex-col items-center justify-center gap-1 w-[86px] shrink-0';
    if (d.deck.length > 0) {
        deckArea.innerHTML = `
            <div class="relative flex items-center">
                <div class="briscola-under-card">${renderItalianCardHTML(d.briscolaCard, { small: true, briscola: true })}</div>
                ${d.deck.length > 1 ? `<div class="neon-card card-back-italian card-sm -ml-6 relative z-10 flex items-center justify-center"><span class="text-xs font-mono font-extrabold text-amber-200 bg-black/55 px-1.5 py-0.5 rounded">${d.deck.length}</span></div>` : ''}
            </div>
            <span class="text-[10px] font-bold whitespace-nowrap" style="color:${sm.color};">Briscola ${sm.icon}</span>
        `;
    } else {
        deckArea.innerHTML = `
            <div class="px-2 py-2 rounded-xl border text-center text-[10px] font-bold opacity-75" style="border-color:${sm.color};color:${sm.color};background:${sm.bg};">
                Mazzo 0<br>${sm.icon} ${sm.name}
            </div>
        `;
    }
    mid.appendChild(deckArea);

    const trickArea = document.createElement('div');
    trickArea.className = 'flex items-center justify-center gap-4 flex-1 h-full';
    if (d.table.length === 0) {
        trickArea.innerHTML = `<span class="text-xs opacity-50 italic">Tavolo libero — gioca una carta</span>`;
    } else {
        const useJsPlayAnim = !!d._pendingPlayAnim && !d.sweepDir;
        trickArea.innerHTML = d.table.map((item, tIdx) => {
            const isNewest = tIdx === d.table.length - 1 && !d.sweepDir;
            const flyCls = (isNewest && !useJsPlayAnim) ? (item.sym === viewSym ? 'card-fly-bottom' : 'card-fly-top') : '';
            const sweepCls = d.sweepDir === 'down' ? 'card-sweep-down' : (d.sweepDir === 'up' ? 'card-sweep-up' : '');
            const isWinCard = d.trickWinner && item.sym === d.trickWinner;
            return `
                <div class="flex flex-col items-center gap-1 briscola-trick-card ${flyCls} ${sweepCls}">
                    ${renderItalianCardHTML(item.card, { showPts: true, briscola: item.card.s === d.briscolaSuit, winGlow: isWinCard })}
                    <span class="text-[10px] font-extrabold ${item.sym === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'}">${item.sym}</span>
                </div>
            `;
        }).join('');
    }
    mid.appendChild(trickArea);
    board.appendChild(mid);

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
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'card-btn-wrap';
        btn.disabled = !canAct;
        btn.innerHTML = renderItalianCardHTML(card, {
            playable: canAct,
            showPts: true,
            briscola: card.s === d.briscolaSuit
        });
        if (canAct) btn.onclick = () => playBriscolaCard(idx);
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
            d.justDealtInitial = true;
            playSound('flip');
            renderBriscola();
        };
        ov.appendChild(revBtn);
        handRow.appendChild(ov);
    }
    const wasInitialDeal = !!d.justDealtInitial;
    const wasSingleDraw = !!d.justDealt;
    d.justDealtInitial = false;
    d.justDealt = false;
    board.appendChild(handRow);

    wrap.appendChild(board);

    // Animazioni 3D post-render (volo carta giocata o distribuzione dal mazzo)
    if (d._pendingPlayAnim && !d.sweepDir) {
        const pa = d._pendingPlayAnim;
        d._pendingPlayAnim = null;
        const trickCards = trickArea.querySelectorAll('.briscola-trick-card');
        const newestEl = trickCards[trickCards.length - 1];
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
        const handBtns = handRow.querySelectorAll('.card-btn-wrap');
        if (wasInitialDeal && handBtns.length > 0) {
            dealCards3D(deckArea, handBtns, { stagger: 105, duration: 560 });
        } else if (wasSingleDraw && handBtns.length > 0) {
            flyCard3D(deckArea, handBtns[handBtns.length - 1], { flipFromBack: true, duration: 580 });
        }
    }
    if (wasSingleDraw) {
        const oppBacksEls = oppRow.querySelectorAll('.card-opp-back');
        if (oppBacksEls.length > 0) {
            flyCard3D(deckArea, oppBacksEls[oppBacksEls.length - 1], { flipFromBack: false, duration: 560, delay: 90 });
        }
    }

    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

export function playBriscolaCard(idx, isAuto = false) {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || d.resolving || d._onlineBusy) return;
    if (!isAuto && !canArcadeHumanAct()) return;
    const mover = ArcadeState.currentPlayer;
    const hand = d.hands[mover];
    if (!hand || idx < 0 || idx >= hand.length) return;

    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._onlineBusy = true;
        playSound('flip');
        triggerVibe(14);
        callOnlineAction({ action: 'briscolaPlay', code: ArcadeState.roomCode, cardIdx: idx })
            .then(res => {
                d._onlineBusy = false;
                if (res && res.resolving) {
                    setTimeout(() => {
                        if (ArcadeState.mode === 'online' && ArcadeState.roomCode) {
                            callOnlineAction({ action: 'briscolaResolve', code: ArcadeState.roomCode }).catch(() => {});
                        }
                    }, 980);
                }
            })
            .catch(err => {
                d._onlineBusy = false;
                showArcToast(err?.message || '⚠️ Mossa non valida.');
            });
        return;
    }

    const viewSymBefore = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : (ArcadeState.mode === 'online' ? ArcadeState.mySymbol : mover);
    let fromRect = null;
    if (typeof document !== 'undefined') {
        if (mover === viewSymBefore) {
            const handBtns = document.querySelectorAll('#arc-board-wrapper .card-slot-hand .card-btn-wrap');
            fromRect = captureElementRect(handBtns[idx] || document.querySelector('#arc-board-wrapper .card-slot-hand'));
        } else {
            const oppBacks = document.querySelectorAll('#arc-board-wrapper .card-slot-opp .card-opp-back');
            fromRect = captureElementRect(oppBacks[Math.min(idx, Math.max(0, oppBacks.length - 1))] || document.querySelector('#arc-board-wrapper .card-slot-opp'));
        }
    }

    const card = hand.splice(idx, 1)[0];
    d._pendingPlayAnim = {
        fromRect,
        flipFromBack: mover !== viewSymBefore,
        slam: card.s === d.briscolaSuit || BRISCOLA_PTS[card.r] >= 10,
        color: SUIT_BY_ID[card.s]?.color || '#fbbf24',
        restAngle: d.table.length === 0 ? -3.5 : 4
    };
    d.table.push({ sym: mover, card });
    playSound('flip');
    triggerVibe(14);

    if (d.table.length === 1) {
        const next = mover === 'X' ? 'O' : 'X';
        d.lastMsg = `${mover} gioca ${briscolaCardLabel(card)}`;
        d.handRevealed = false;
        ArcadeState.currentPlayer = next;
        updateBriscolaHUD();
        renderBriscola();
        if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;
        scheduleBriscolaTimer();
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (ArcadeState.mode === 'pc' && next === aiSym) scheduleBriscolaAI();
        return;
    }

    // Seconda carta: risolvi la mano con evidenziazione vincitore + animazione raccolta fluida
    d.resolving = true;
    const first = d.table[0];
    const second = d.table[1];
    const winIdx = evalBriscolaTrick(first.card, second.card, d.briscolaSuit);
    const winner = winIdx === 0 ? first.sym : second.sym;
    const loser = winner === 'X' ? 'O' : 'X';
    const trickPts = BRISCOLA_PTS[first.card.r] + BRISCOLA_PTS[second.card.r];
    d.trickWinner = winner;
    d.sweepDir = null;

    d.lastMsg = trickPts > 0
        ? `✨ ${winner} prende +${trickPts} pt (${briscolaCardLabel(first.card)} + ${briscolaCardLabel(second.card)})`
        : `${winner} prende la mano (0 pt)`;
    updateBriscolaHUD();
    renderBriscola();

    if (trickPts >= 10) {
        playSound('win-small');
        showFloatingScoreBadge(`${winner} +${trickPts} pt!`, winner === 'X' ? 'cyan' : 'amber');
    }

    // Online: mostra subito entrambe le carte sul tavolo prima di raccogliere
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) {
        AppCallbacks.syncArcadeOnlineMove();
    }

    const viewSymNow = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : (ArcadeState.mode === 'online' ? ArcadeState.mySymbol : mover);
    clearTimeout(ArcadeState.flipTimeout);
    // Dopo 820ms raccoglie in 3D le 2 carte verso il vincitore, poi pesca dal mazzo a 1380ms
    setTimeout(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'briscola' || !d.resolving) return;
        const trickEls = typeof document !== 'undefined' ? document.querySelectorAll('#arc-board-wrapper .briscola-trick-card') : [];
        const targetEl = typeof document !== 'undefined'
            ? document.querySelector(winner === viewSymNow ? '#arc-board-wrapper .card-slot-hand' : '#arc-board-wrapper .card-slot-opp')
            : null;
        if (trickEls && trickEls.length > 0) {
            sweepCardsToWinner3D(trickEls, targetEl || (winner === viewSymNow ? 'down' : 'up'), { duration: 540 });
        } else {
            d.sweepDir = winner === viewSymNow ? 'down' : 'up';
            renderBriscola();
        }
    }, 820);

    ArcadeState.flipTimeout = setTimeout(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'briscola') return;
        d.scores[winner] += trickPts;
        d.takenCount[winner] += 2;
        d.table = [];
        d.trickWinner = null;
        d.sweepDir = null;
        d.resolving = false;
        d.justDealt = true;

        // Pesca ufficiale: prima chi ha vinto la mano, poi il perdente (che all'ultima pescata prende la Briscola!)
        if (d.deck.length >= 2) {
            d.hands[winner].push(d.deck.pop());
            d.hands[loser].push(d.deck.pop());
        } else if (d.deck.length === 1) {
            d.hands[winner].push(d.deck.pop());
        }

        // Fine partita: mani vuote
        if (d.hands.X.length === 0 && d.hands.O.length === 0) {
            updateBriscolaHUD();
            renderBriscola();
            let matchWinner = 'D';
            if (d.scores.X !== d.scores.O) {
                matchWinner = ArcadeState.variants.inversa
                    ? (d.scores.X < d.scores.O ? 'X' : 'O')
                    : (d.scores.X > d.scores.O ? 'X' : 'O');
            }
            const head = matchWinner === 'D' ? 'PAREGGIO 60-60!' : `${matchWinner} VINCE!`;
            finishArcadeGame(matchWinner, head, `Punteggio finale: X ${d.scores.X} – O ${d.scores.O} (su 120 pt)`);
            return;
        }

        d.handRevealed = false;
        ArcadeState.currentPlayer = winner;
        updateBriscolaHUD();
        renderBriscola();
        if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover) === true) return;

        scheduleBriscolaTimer();
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (ArcadeState.mode === 'pc' && winner === aiSym) scheduleBriscolaAI();
    }, 1380);
}

function chooseBriscolaBestIdx(hand, table, briscolaSuit, diff) {
    if (hand.length <= 1) return 0;
    if (diff === 'easy' && Math.random() < 0.35) {
        return Math.floor(Math.random() * hand.length);
    }

    // Rispondendo a una carta già sul tavolo
    if (table.length === 1) {
        const oppCard = table[0].card;
        const oppPts = BRISCOLA_PTS[oppCard.r];
        const scored = hand.map((c, i) => {
            const wins = evalBriscolaTrick(oppCard, c, briscolaSuit) === 1;
            const myPts = BRISCOLA_PTS[c.r];
            const isB = c.s === briscolaSuit;
            let sc = 0;
            if (wins) {
                const gain = oppPts + myPts;
                sc = 40 + gain * 3 - (isB ? (12 + myPts * 1.4) : 0);
                if (oppPts >= 10) sc += 35;
                if (isB && oppPts === 0 && diff !== 'easy') sc -= 28;
            } else {
                sc = -myPts * 4 - (isB ? 25 : 0) - BRISCOLA_POWER[c.r] * 0.5;
            }
            return { move: i, score: sc };
        });
        return pickVariedBestMove(scored, diff, 9, 75) ?? 0;
    }

    // Aprendo la mano: gioca lisci non di briscola, conserva Asso/3 e briscole (con varietà naturale tra lisci)
    const scored = hand.map((c, i) => {
        const pts = BRISCOLA_PTS[c.r];
        const isB = c.s === briscolaSuit;
        let sc = -pts * 3 - (isB ? 22 : 0) - BRISCOLA_POWER[c.r] * 0.6;
        if (pts === 0 && !isB) sc += 15;
        return { move: i, score: sc };
    });
    return pickVariedBestMove(scored, diff, 8, 75) ?? 0;
}

function scheduleBriscolaAI() {
    ArcadeState.isThinking = true;
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.aiTimeout = setTimeout(() => {
        ArcadeState.isThinking = false;
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'briscola' || ArcadeState.currentPlayer !== aiSym) return;
        const d = ArcadeState.data;
        const idx = chooseBriscolaBestIdx(d.hands[aiSym], d.table, d.briscolaSuit, ArcadeState.diff);
        playBriscolaCard(idx, true);
    }, 880);
}

registerGame('briscola', {
    init: initBriscola,
    render: renderBriscola,
    updateHUD: updateBriscolaHUD,
    aiOpeningMove: scheduleBriscolaAI,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            deck: d.deck,
            briscolaCard: d.briscolaCard,
            briscolaSuit: d.briscolaSuit,
            hands: d.hands,
            table: d.table,
            scores: d.scores,
            takenCount: d.takenCount,
            lastMsg: d.lastMsg
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.briscolaCard = s.briscolaCard;
        d.briscolaSuit = s.briscolaSuit;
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
        } else {
            d.deck = s.deck || [];
            d.hands = s.hands || { X: [], O: [] };
        }
        d.table = s.table || [];
        d.scores = s.scores || { X: 0, O: 0 };
        d.takenCount = s.takenCount || { X: 0, O: 0 };
        d.lastMsg = s.lastMsg || '';
        d.resolving = !!s.resolving;
        d.trickWinner = s.trickWinner || null;
        d.sweepDir = null;
        d.justDealt = !!s.justDealt;
        updateBriscolaHUD();
        renderBriscola();
        if (d.resolving && d.table.length === 2) {
            const viewSymNow = ArcadeState.mode === 'online' ? ArcadeState.mySymbol : 'X';
            setTimeout(() => {
                if (!ArcadeState.isActive || ArcadeState.currentGame !== 'briscola' || !d.resolving) return;
                d.sweepDir = d.trickWinner === viewSymNow ? 'down' : 'up';
                renderBriscola();
            }, 600);
            if (ArcadeState.mode === 'online' && ArcadeState.roomCode) {
                setTimeout(() => {
                    if (ArcadeState.isActive && ArcadeState.currentGame === 'briscola' && d.resolving) {
                        callOnlineAction({ action: 'briscolaResolve', code: ArcadeState.roomCode }).catch(() => {});
                    }
                }, 1350);
            }
        }
    }
});
