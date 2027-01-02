// =========================================================================
// ULTIMATE ARCADE — UNO-X (REGOLE UFFICIALI 108 CARTE • 4 GIOCATORI OFFLINE / 2-4 ONLINE)
// - Mazzo ufficiale 108 carte (R, B, G, Y + Wild & +4)
// - Storyboard & VS Bot sempre a 4 giocatori (TU, BOT 1, BOT 2, BOT 3)
// - Online: 2 giocatori (X vs O) oppure 4 giocatori (X, BOT 1, O, BOT 2)
// =========================================================================
import { ArcadeState, AppCallbacks, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame
} from '../core/arcade-engine.js';
import {
    captureElementRect, flyCard3D, dealCards3D
} from '../core/anim3d.js';

const UNO_COLORS = [
    { id: 'R', name: 'Rosso',  hex: '#ef4444', fill: '#dc2626', bg: 'rgba(239,68,68,0.22)' },
    { id: 'B', name: 'Blu',    hex: '#3b82f6', fill: '#2563eb', bg: 'rgba(59,130,246,0.22)' },
    { id: 'G', name: 'Verde',  hex: '#22c55e', fill: '#16a34a', bg: 'rgba(34,197,94,0.22)' },
    { id: 'Y', name: 'Giallo', hex: '#eab308', fill: '#ca8a04', bg: 'rgba(234,179,8,0.24)' }
];
const COLOR_BY_ID = Object.fromEntries(UNO_COLORS.map(c => [c.id, c]));

function createUnoDeck() {
    const deck = [];
    for (const c of ['R', 'B', 'G', 'Y']) {
        deck.push({ c, v: '0' });
        for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '+2', 'skip', 'rev']) {
            deck.push({ c, v });
            deck.push({ c, v });
        }
    }
    for (let i = 0; i < 4; i++) {
        deck.push({ c: 'W', v: 'wild' });
        deck.push({ c: 'W', v: '+4' });
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function canPlayUno(card, topCard, activeColor) {
    if (!card || !topCard) return false;
    if (card.c === 'W') return true;
    return card.c === activeColor || card.v === topCard.v;
}

function unoGlyph(val) {
    if (val === 'skip') return '⊘';
    if (val === 'rev') return '⇄';
    if (val === 'wild') return '★';
    return val;
}

function unoCardName(card) {
    if (!card) return '';
    if (card.c === 'W') return card.v === '+4' ? 'Jolly +4' : 'Cambio Colore';
    const col = COLOR_BY_ID[card.c]?.name || '';
    return `${unoGlyph(card.v)} ${col}`;
}

function getSeatLabel(seat) {
    const viewSym = (ArcadeState.mode === 'online' || ArcadeState.mode === 'pc') ? (ArcadeState.mySymbol || 'X') : 'X';
    if (ArcadeState.mode === 'online') {
        if (seat === viewSym) return 'TU';
        const is4P = (ArcadeState.data?.players || []).length > 2;
        if (!is4P && (seat === 'X' || seat === 'O')) return 'AVV';
        if (seat === 'X') return 'G1';
        if (seat === 'O') return 'G2';
        if (seat === 'P3') return 'G3';
        if (seat === 'P4') return 'G4';
        return seat;
    }
    if (seat === viewSym && ArcadeState.mode !== 'local') return 'TU';
    if (seat === 'X') return ArcadeState.mode === 'local' ? 'GIOC. X' : 'BOT 1';
    if (seat === 'B1') return 'BOT 1';
    if (seat === 'B2') return 'BOT 2';
    if (seat === 'B3') return 'BOT 3';
    if (seat === 'O') return ArcadeState.mode === 'local' ? 'GIOC. O' : 'BOT';
    return seat;
}

function renderUnoCardHTML(card, opts = {}) {
    const isWild = card.c === 'W';
    const col = isWild
        ? (opts.activeWildColor ? COLOR_BY_ID[opts.activeWildColor] : { hex: '#f8fafc', fill: '#0f172a', bg: 'rgba(15,23,42,0.95)' })
        : (COLOR_BY_ID[card.c] || COLOR_BY_ID.R);
    const glyph = unoGlyph(card.v);
    const cls = [
        'neon-card card-uno-official',
        opts.playable ? 'card-uno-playable' : '',
        opts.small ? 'card-sm' : '',
        opts.fit ? 'card-uno-fan-card' : '',
        opts.slam ? 'card-uno-slam' : '',
        isWild ? 'card-uno-wild' : ''
    ].filter(Boolean).join(' ');

    const cardFill = isWild ? '#111827' : (col.fill || col.hex);
    const rimGlow = isWild && opts.activeWildColor ? `box-shadow: 0 0 18px ${col.hex}, 0 4px 10px rgba(0,0,0,0.5); border-color: ${col.hex};` : '';

    return `
        <div class="${cls}" style="--uno-fill:${cardFill}; --suit-color:${col.hex}; ${rimGlow}">
            <div class="card-corner-tl"><span>${glyph}</span></div>
            <div class="card-uno-oval ${isWild ? 'card-uno-oval-wild' : ''}">
                <span class="card-uno-center-glyph">${glyph}</span>
            </div>
            <div class="card-corner-br"><span>${glyph}</span></div>
        </div>
    `;
}

function renderUnoSeatHTML(seat, posClass, isTurn, count) {
    const isUno = count === 1;
    const fanCount = Math.min(Math.max(0, count), 5);
    const mid = (fanCount - 1) / 2;
    let miniFan = '';
    for (let k = 0; k < fanCount; k++) {
        const ang = (k - mid) * 10;
        miniFan += `<span class="uno-mini-back" style="--mb-rot:${ang}deg;"></span>`;
    }
    const avatarChar = seat === 'B1' ? '1' : (seat === 'B2' ? '2' : (seat === 'B3' ? '3' : seat[0]));
    return `
        <div data-uno-seat="${seat}" class="uno-around-seat ${posClass} ${isTurn ? 'uno-around-seat-active' : ''}">
            <div class="uno-seat-badge">
                <span class="uno-seat-avatar">${avatarChar}</span>
                <div class="uno-seat-meta">
                    <span class="uno-seat-name">${getSeatLabel(seat)}</span>
                    <span class="uno-seat-cnt ${isUno ? 'uno-seat-cnt-alert' : ''}">${count}${isUno ? ' UNO!' : ''}</span>
                </div>
            </div>
            <div class="uno-mini-fan">${miniFan}</div>
        </div>
    `;
}

function getNextSeat(fromSeat, steps = 1) {
    const d = ArcadeState.data;
    const players = d.players || ['X', 'O'];
    const dir = d.dir || 1;
    const idx = Math.max(0, players.indexOf(fromSeat));
    const len = players.length;
    return players[(((idx + dir * steps) % len) + len) % len];
}

function drawFromDeck(count) {
    const d = ArcadeState.data;
    const drawn = [];
    for (let i = 0; i < count; i++) {
        if (d.deck.length === 0 && d.discard.length > 1) {
            const top = d.discard.pop();
            const recycled = d.discard.splice(0);
            for (let k = recycled.length - 1; k > 0; k--) {
                const j = Math.floor(Math.random() * (k + 1));
                [recycled[k], recycled[j]] = [recycled[j], recycled[k]];
            }
            d.deck = recycled;
            d.discard = [top];
        }
        if (d.deck.length === 0) break;
        drawn.push(d.deck.pop());
    }
    return drawn;
}

export function initUno() {
    const isFourPlayerOffline = ArcadeState.mode === 'pc' || ArcadeState.mode === 'campaign';
    const mySym = (ArcadeState.mode === 'pc' && ArcadeState.mySymbol === 'O') ? 'O' : 'X';
    const players = isFourPlayerOffline
        ? (mySym === 'O' ? ['X', 'O', 'B2', 'B3'] : ['X', 'B1', 'B2', 'B3'])
        : ['X', 'O'];
    const deck = createUnoDeck();
    const hands = {};
    const unoCalled = {};
    for (const p of players) {
        hands[p] = [];
        unoCalled[p] = false;
    }
    for (let i = 0; i < 7; i++) {
        for (const p of players) hands[p].push(deck.pop());
    }

    let first = deck.pop();
    let guard = 0;
    while ((first.c === 'W' || ['skip', 'rev', '+2'].includes(first.v)) && guard < 30) {
        guard++;
        deck.unshift(first);
        first = deck.pop();
    }
    const activeColor = first.c === 'W' ? 'R' : first.c;

    ArcadeState.data = {
        players,
        dir: 1,
        deck,
        discard: [first],
        activeColor,
        hands,
        handCounts: Object.fromEntries(players.map(p => [p, 7])),
        drawnPlayable: false,
        pendingWildIdx: null,
        handRevealed: false,
        unoCalled,
        justPlayed: false,
        justDealt: true,
        lastMsg: isFourPlayerOffline
            ? `Tavolo a 4 pronto • ${unoCardName(first)}`
            : `Carta iniziale: ${unoCardName(first)}`
    };
    ArcadeState.currentPlayer = 'X';
    ArcadeState.isThinking = false;
    updateUnoHUD();
    renderUno();
    scheduleTurnTimerOrBot();
}

export function updateUnoHUD() {
    const d = ArcadeState.data;
    if (!d) return;
    const cp = ArcadeState.currentPlayer;
    const col = COLOR_BY_ID[d.activeColor] || COLOR_BY_ID.R;
    const mySym = (ArcadeState.mode === 'online' || ArcadeState.mode === 'pc') ? (ArcadeState.mySymbol || 'X') : 'X';
    const isHuman = ArcadeState.mode === 'online'
        ? cp === mySym
        : (ArcadeState.mode === 'local' || cp === mySym);

    setArcTurnUI(
        ArcadeState.mode === 'online' ? cp : (cp === mySym ? mySym : (mySym === 'O' ? 'X' : 'O')),
        isHuman && ArcadeState.mode !== 'spectator'
            ? (ArcadeState.mode === 'local' ? `Turno ${cp}` : 'Tocca a TE!')
            : `Turno ${getSeatLabel(cp)}`
    );

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        const deckLen = d.secureHands ? (d.deckCount || 0) : (d.deck ? d.deck.length : 0);
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded-full border text-[11px] font-extrabold whitespace-nowrap" style="border-color:${col.hex}; color:${col.hex}; background:${col.bg};">● ${col.name}</span>
            <span class="px-2 py-0.5 rounded-full border bg-black/25 text-[11px] font-mono whitespace-nowrap" style="border-color: var(--border-color);">Mazzo ${deckLen}</span>
        `;
    }
}

export function renderUno() {
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap) return;
    if (footer) footer.innerHTML = '';

    const d = ArcadeState.data;
    if (!d) return;

    const viewSym = ArcadeState.mode === 'online'
        ? (ArcadeState.mySymbol || 'X')
        : (ArcadeState.mode === 'local' ? ArcadeState.currentPlayer : (ArcadeState.mySymbol || 'X'));
    const players = d.players || ['X', 'O'];
    const isLocalHidden = ArcadeState.mode === 'local' && !d.handRevealed;
    const canAct = canArcadeHumanAct() && !d._onlineBusy && !isLocalHidden;
    const topCard = d.discard[d.discard.length - 1];
    const col = COLOR_BY_ID[d.activeColor] || COLOR_BY_ID.R;
    const myHand = d.hands[viewSym] || [];

    wrap.innerHTML = '';
    const shell = document.createElement('div');
    shell.className = 'card-table-shell uno-official-shell w-full';
    shell.style.setProperty('--uno-active', col.hex);

    // 1. TAVOLO STADIO UFFICIALE A 360°: Avversari seduti ATTORNO al tavolo (Sinistra • Alto • Destra)
    const tableStage = document.createElement('div');
    tableStage.className = 'uno-table-stage';

    const myIdx = Math.max(0, players.indexOf(viewSym));
    const oppSeats = [];
    for (let i = 1; i < players.length; i++) {
        oppSeats.push(players[(myIdx + i) % players.length]);
    }

    const getCount = (seat) => d.secureHands ? (d.handCounts?.[seat] ?? 0) : (d.hands[seat]?.length ?? 0);

    let seatsHTML = '';
    if (oppSeats.length >= 3) {
        // Ordine orario attorno al tavolo: Sinistra (seat 1) -> Alto (seat 2) -> Destra (seat 3)
        seatsHTML += renderUnoSeatHTML(oppSeats[0], 'uno-seat-pos-left', ArcadeState.currentPlayer === oppSeats[0], getCount(oppSeats[0]));
        seatsHTML += renderUnoSeatHTML(oppSeats[1], 'uno-seat-pos-top', ArcadeState.currentPlayer === oppSeats[1], getCount(oppSeats[1]));
        seatsHTML += renderUnoSeatHTML(oppSeats[2], 'uno-seat-pos-right', ArcadeState.currentPlayer === oppSeats[2], getCount(oppSeats[2]));
    } else {
        const oppSym = oppSeats[0] || 'O';
        seatsHTML += renderUnoSeatHTML(oppSym, 'uno-seat-pos-top', ArcadeState.currentPlayer === oppSym, getCount(oppSym));
    }

    // Controlla se il giocatore ha almeno una carta giocabile in mano (altrimenti illumina il Mazzo Pesca)
    const hasAnyPlayable = canAct && myHand.some((c, idx) =>
        d.pendingWildIdx === null && (!d.drawnPlayable || idx === myHand.length - 1) && canPlayUno(c, topCard, d.activeColor)
    );
    const deckLen = d.secureHands ? (d.deckCount || 0) : (d.deck ? d.deck.length : 0);
    const canDraw = canAct && !d.drawnPlayable && d.pendingWildIdx === null;

    // Anello luminoso direzionale stile UNO!™ al centro del tavolo
    const cw = (d.dir || 1) >= 0;
    const flowRingSVG = `
        <svg viewBox="0 0 240 150" class="uno-flow-ring-svg ${cw ? 'uno-flow-cw' : 'uno-flow-ccw'}" aria-hidden="true">
            <ellipse cx="120" cy="75" rx="102" ry="58" fill="none" stroke="${col.hex}" stroke-opacity="0.22" stroke-width="4"/>
            <path d="${cw ? 'M 52 27 A 102 58 0 0 1 188 27' : 'M 188 27 A 102 58 0 0 0 52 27'}" fill="none" stroke="${col.hex}" stroke-width="3.2" stroke-linecap="round"/>
            <polygon points="${cw ? '193,31 183,21 181,33' : '47,31 57,21 59,33'}" fill="${col.hex}"/>
            <path d="${cw ? 'M 188 123 A 102 58 0 0 1 52 123' : 'M 52 123 A 102 58 0 0 0 188 123'}" fill="none" stroke="${col.hex}" stroke-width="3.2" stroke-linecap="round"/>
            <polygon points="${cw ? '47,119 57,129 59,117' : '193,119 183,129 181,117'}" fill="${col.hex}"/>
        </svg>
    `;

    // Sotto-pila realistica degli ultimi 2 scarti sotto la carta attiva
    const prevDiscards = (d.discard || []).slice(-3, -1);
    const underPileHTML = prevDiscards.map((pc, pIdx) => {
        const rot = pIdx === 0 ? -13 : 9;
        return `<div class="uno-under-discard" style="transform: rotate(${rot}deg) translate(${pIdx === 0 ? -3 : 3}px, 1px);">${renderUnoCardHTML(pc, { small: true })}</div>`;
    }).join('');

    const useJsDiscardAnim = !!d._pendingDiscardAnim;
    tableStage.innerHTML = `
        ${seatsHTML}
        <div class="uno-center-felt">
            ${flowRingSVG}
            <div class="uno-center-piles">
                <button type="button" id="uno-draw-pile-btn" class="uno-draw-deck-btn ${canDraw && !hasAnyPlayable ? 'uno-draw-highlight' : ''}" ${!canDraw ? 'disabled' : ''}>
                    <div class="uno-deck-3d-stack">
                        <span class="uno-deck-oval-logo">UNO</span>
                        <span class="uno-deck-count-pill">${deckLen}</span>
                    </div>
                </button>
                <div class="uno-discard-stack">
                    ${underPileHTML}
                    <div class="uno-discard-card-slot">${renderUnoCardHTML(topCard, { small: true, slam: d.justPlayed && !useJsDiscardAnim, activeWildColor: d.activeColor })}</div>
                </div>
            </div>
            <div class="uno-active-color-tag" style="background:${col.bg}; border-color:${col.hex}; color:${col.hex};">
                ● ${col.name} ${cw ? '↻' : '↺'}
            </div>
        </div>
    `;
    d.justPlayed = false;

    const drawBtn = tableStage.querySelector('#uno-draw-pile-btn');
    if (canDraw && drawBtn) drawBtn.onclick = () => unoDraw();

    // Pulsante flottante ufficiale "UNO!" nell'angolo basso-destro del tavolo + "PASSA" in basso-sinistra
    const canCallUno = canAct && myHand.length === 2 && !d.unoCalled[viewSym];
    const unoBtn = document.createElement('button');
    unoBtn.type = 'button';
    unoBtn.disabled = !canCallUno;
    unoBtn.className = `uno-shout-fab ${d.unoCalled[viewSym] ? 'uno-shout-called' : (canCallUno ? 'uno-shout-ready' : 'uno-shout-idle')}`;
    unoBtn.textContent = d.unoCalled[viewSym] ? 'UNO ✓' : 'UNO!';
    if (canCallUno) unoBtn.onclick = () => unoCallButton();
    tableStage.appendChild(unoBtn);

    if (canAct && d.drawnPlayable) {
        const passBtn = document.createElement('button');
        passBtn.type = 'button';
        passBtn.className = 'uno-pass-fab';
        passBtn.textContent = 'Passa ⏭';
        passBtn.onclick = () => unoPassTurn();
        tableStage.appendChild(passBtn);
    }

    // Ruota scelta colore Jolly ufficiale a 4 spicchi al centro del tavolo
    if (d.pendingWildIdx !== null && canAct) {
        const picker = document.createElement('div');
        picker.className = 'uno-wild-overlay';
        picker.innerHTML = `<span class="text-xs font-black uppercase tracking-wider text-white mb-1">Scegli il Colore</span>`;
        const wheel = document.createElement('div');
        wheel.className = 'uno-wild-wheel';
        UNO_COLORS.forEach(c => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'uno-wild-quad';
            b.style.background = c.fill || c.hex;
            b.textContent = c.name;
            b.onclick = () => unoConfirmWildColor(c.id);
            wheel.appendChild(b);
        });
        picker.appendChild(wheel);
        tableStage.appendChild(picker);
    }

    shell.appendChild(tableStage);

    // 2. Mano del Giocatore su UNA SOLA RIGA A VENTAGLIO (stile UNO!™ ufficiale, ZERO scroll col dito!):
    // - Fino a 7 carte: tutte e 7 completamente aperte e affiancate.
    // - Più di 7 carte: si sovrappongono progressivamente quanto basta per stare TUTTE nella larghezza dello schermo,
    //   lasciando sempre visibile numero/colore nell'angolo sinistro e sollevando le carte giocabili!
    const nCards = myHand.length;
    const handGrid = document.createElement('div');
    handGrid.className = 'uno-fan-hand relative';

    const rawStageW = wrap.clientWidth || (typeof window !== 'undefined' ? (window.innerWidth || 375) - 18 : 356);
    const availW = Math.max(276, Math.min(480, rawStageW - 22));

    let cardW = 46;
    if (nCards <= 7) {
        const gapsTotal = Math.max(0, nCards - 1) * 2;
        cardW = Math.max(38, Math.min(48, Math.floor((availW - gapsTotal) / Math.max(1, nCards))));
    } else if (nCards <= 11) {
        cardW = 45;
    } else if (nCards <= 15) {
        cardW = 42;
    } else {
        cardW = 39;
    }
    const cardH = Math.round(cardW * 1.48);

    // Calcolo matematico del passo orizzontale (stride):
    // <= 7 carte -> +2px di aria tra le carte (tutte e 7 interamente visibili senza sovrapposizione).
    // > 7 carte  -> overlap negativo esatto per far entrare TUTTE le N carte in availW su 1 sola riga!
    let overlapPx = 2;
    if (nCards > 7) {
        const stride = Math.floor((availW - 6 - cardW) / (nCards - 1));
        overlapPx = Math.min(-2, stride - cardW);
    }

    const midIdx = (nCards - 1) / 2;
    const maxAngle = nCards <= 1 ? 0 : Math.min(8.5, Math.max(3.5, nCards * 0.72));
    const stepDeg = nCards > 1 ? (maxAngle * 2) / (nCards - 1) : 0;

    myHand.forEach((card, idx) => {
        const rel = idx - midIdx;
        const norm = midIdx > 0 ? Math.abs(rel) / midIdx : 0;
        const rotDeg = (rel * stepDeg).toFixed(1);
        const archY = (norm * norm * 5).toFixed(1);

        if (isLocalHidden) {
            const back = document.createElement('div');
            back.className = 'uno-fan-slot';
            back.style.width = `${cardW}px`;
            back.style.height = `${cardH}px`;
            if (idx > 0) back.style.marginLeft = `${overlapPx}px`;
            back.style.zIndex = String(10 + idx);
            back.style.setProperty('--fan-rot', `${rotDeg}deg`);
            back.style.setProperty('--fan-y', `${archY}px`);
            back.innerHTML = `<div class="uno-deck-3d-stack" style="width:${cardW}px;height:${cardH}px;"><span class="uno-deck-oval-logo">UNO</span></div>`;
            handGrid.appendChild(back);
            return;
        }

        const isPlayable = canAct && d.pendingWildIdx === null &&
            (!d.drawnPlayable || idx === myHand.length - 1) &&
            canPlayUno(card, topCard, d.activeColor);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `uno-hand-btn uno-fan-slot ${isPlayable ? 'uno-fan-playable' : (canAct ? 'uno-fan-dim' : '')}`;
        btn.style.width = `${cardW}px`;
        btn.style.height = `${cardH}px`;
        if (idx > 0) btn.style.marginLeft = `${overlapPx}px`;
        // Ordine naturale da ventaglio sinistro->destro così l'angolo top-left di OGNI carta resta sempre scoperto,
        // mentre le carte giocabili svettano verso l'alto di 12px!
        btn.style.zIndex = String(10 + idx);
        btn.style.setProperty('--fan-rot', `${rotDeg}deg`);
        btn.style.setProperty('--fan-y', `${isPlayable ? (Number(archY) - 12).toFixed(1) : archY}px`);
        btn.disabled = !isPlayable;
        btn.innerHTML = renderUnoCardHTML(card, { playable: isPlayable, fit: true });
        if (isPlayable) btn.onclick = () => unoPlayCard(idx);
        handGrid.appendChild(btn);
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
            d.justDealt = true;
            playSound('flip');
            renderUno();
        };
        ov.appendChild(revBtn);
        handGrid.appendChild(ov);
    }
    const wasDealt = !!d.justDealt;
    d.justDealt = false;
    shell.appendChild(handGrid);

    wrap.appendChild(shell);

    // Animazioni 3D post-render (scarto sul tavolo da mano o dal posto Sinistra/Alto/Destra del Bot!)
    const discardWrap = tableStage.querySelector('.uno-discard-stack');
    if (d._pendingDiscardAnim && discardWrap) {
        const pa = d._pendingDiscardAnim;
        d._pendingDiscardAnim = null;
        const discEl = discardWrap.querySelector('.uno-discard-card-slot .neon-card') || discardWrap.querySelector('.uno-discard-card-slot');
        if (discEl) {
            flyCard3D(pa.fromRect, discEl, {
                flipFromBack: pa.flipFromBack,
                slam: pa.slam,
                burstColor: pa.color,
                restAngle: pa.restAngle
            });
        }
    } else if (d.discardAngle && discardWrap) {
        const discEl = discardWrap.querySelector('.uno-discard-card-slot .neon-card');
        if (discEl) discEl.style.transform = `rotateZ(${d.discardAngle}deg)`;
    }

    if (d._pendingDrawAnim && !isLocalHidden) {
        const da = d._pendingDrawAnim;
        d._pendingDrawAnim = null;
        const handBtns = handGrid.querySelectorAll('.uno-hand-btn');
        const startIdx = Math.max(0, handBtns.length - (da.count || 1));
        const newEls = Array.from(handBtns).slice(startIdx);
        if (newEls.length > 0) {
            dealCards3D(da.fromRect || drawBtn, newEls, { stagger: 95, duration: 560 });
        }
    } else {
        d._pendingDrawAnim = null;
    }

    if (wasDealt && !isLocalHidden) {
        const handBtns = handGrid.querySelectorAll('.uno-hand-btn');
        if (handBtns.length > 0) {
            dealCards3D(drawBtn, handBtns, { stagger: 62, duration: 520 });
        }
    }
}

function unoCallButton() {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || !d || d._onlineBusy) return;
    if (!canArcadeHumanAct()) return;
    const viewSym = ArcadeState.mode === 'online' ? ArcadeState.mySymbol : ArcadeState.currentPlayer;
    if ((d.hands[viewSym]?.length || 0) !== 2 || d.unoCalled[viewSym]) return;

    if (ArcadeState.mode === 'online' && fb.functions) {
        d._onlineBusy = true;
        callOnlineAction({ action: 'unoAction', code: ArcadeState.roomCode, subAction: 'callUno' })
            .finally(() => { d._onlineBusy = false; });
        return;
    }

    d.unoCalled[viewSym] = true;
    d.lastMsg = `${getSeatLabel(viewSym)}: UNO!`;
    playSound('win');
    triggerVibe(20);
    renderUno();
}

function unoPlayCard(idx) {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || !d || d._onlineBusy) return;
    if (!canArcadeHumanAct()) return;

    const mover = ArcadeState.currentPlayer;
    const hand = d.hands[mover];
    if (!hand || idx < 0 || idx >= hand.length) return;
    const card = hand[idx];
    const top = d.discard[d.discard.length - 1];
    if (!canPlayUno(card, top, d.activeColor)) { playSound('error'); return; }
    if (d.drawnPlayable && idx !== hand.length - 1) { playSound('error'); return; }

    if (card.c === 'W') {
        if (typeof document !== 'undefined') {
            const handBtns = document.querySelectorAll('#arc-board-wrapper .uno-hand-btn');
            d._pendingWildRect = captureElementRect(handBtns[idx]);
        }
        d.pendingWildIdx = idx;
        playSound('pop');
        renderUno();
        return;
    }
    executePlay(mover, idx, card.c);
}

function unoConfirmWildColor(colorId) {
    const d = ArcadeState.data;
    if (!d || d.pendingWildIdx === null) return;
    const idx = d.pendingWildIdx;
    d.pendingWildIdx = null;
    executePlay(ArcadeState.currentPlayer, idx, colorId);
}

function executePlay(mover, idx, chosenColor, isAuto = false) {
    const d = ArcadeState.data;
    const preCard = d.hands?.[mover]?.[idx];
    if (ArcadeState.mode === 'online' && fb.functions) {
        d._onlineBusy = true;
        playSound(preCard && (preCard.c === 'W' || ['skip', 'rev', '+2', '+4', 'd2', 'd4'].includes(preCard.v)) ? 'place' : 'flip');
        triggerVibe(14);
        callOnlineAction({
            action: 'unoAction',
            code: ArcadeState.roomCode,
            subAction: 'play',
            cardIdx: idx,
            chosenColor
        }).then(res => {
            d._onlineBusy = false;
            if (res && !res.ok && res.error) showArcToast(res.error);
        }).catch(() => { d._onlineBusy = false; });
        return;
    }

    const viewSymBefore = ArcadeState.mode === 'online'
        ? (ArcadeState.mySymbol || 'X')
        : (ArcadeState.mode === 'local' ? mover : (ArcadeState.mySymbol || 'X'));
    let fromRect = d._pendingWildRect || null;
    d._pendingWildRect = null;
    let drawDeckRect = null;
    if (typeof document !== 'undefined') {
        drawDeckRect = captureElementRect(document.getElementById('uno-draw-pile-btn'));
        if (!fromRect) {
            if (mover === viewSymBefore) {
                const handBtns = document.querySelectorAll('#arc-board-wrapper .uno-hand-btn');
                fromRect = captureElementRect(handBtns[idx] || document.querySelector('#arc-board-wrapper .uno-fan-hand'));
            } else {
                fromRect = captureElementRect(document.querySelector(`#arc-board-wrapper [data-uno-seat="${mover}"]`));
            }
        }
    }

    const hand = d.hands[mover];
    const card = hand.splice(idx, 1)[0];
    d.discard.push(card);
    d.activeColor = card.c === 'W' ? chosenColor : card.c;
    d.drawnPlayable = false;
    d.justPlayed = true;
    const isAction = card.c === 'W' || ['skip', 'rev', '+2', '+4', 'd2', 'd4'].includes(card.v);
    const angle = Math.round((Math.random() - 0.5) * 14);
    d.discardAngle = angle;
    d._pendingDiscardAnim = {
        fromRect,
        flipFromBack: mover !== viewSymBefore,
        slam: isAction,
        color: COLOR_BY_ID[d.activeColor]?.hex || '#22d3ee',
        restAngle: angle
    };
    playSound(isAction ? 'place' : 'flip');
    if (!isAuto) triggerVibe(14);

    let msg = `${getSeatLabel(mover)}: ${unoCardName(card)}`;

    // Penalità UNO dimenticato per giocatore umano
    const mySym = (ArcadeState.mode === 'pc' || ArcadeState.mode === 'online') ? (ArcadeState.mySymbol || 'X') : 'X';
    if (mover === mySym && hand.length === 1 && !d.unoCalled[mySym]) {
        const pen = drawFromDeck(2);
        hand.push(...pen);
        msg = 'UNO dimenticato! +2 carte!';
        showArcToast('Hai dimenticato UNO! +2 carte');
    }
    if (hand.length !== 1) d.unoCalled[mover] = false;

    if (hand.length === 0) {
        d.lastMsg = `${getSeatLabel(mover)} ha finito le carte!`;
        updateUnoHUD();
        renderUno();
        const result = mover === mySym ? mySym : (ArcadeState.mode === 'local' ? mover : (mySym === 'O' ? 'X' : 'O'));
        setTimeout(() => {
            finishArcadeGame(result, mover === mySym ? 'Hai scartato tutte le carte!' : `${getSeatLabel(mover)} ha vinto la mano!`);
        }, 550);
        return;
    }

    const players = d.players || ['X', 'O'];
    const numPlayers = players.length;
    let steps = 1;
    const next1 = getNextSeat(mover, 1);

    if (card.v === 'rev') {
        if (numPlayers === 2) {
            steps = 0;
            msg += ' (altro turno)';
        } else {
            d.dir = -(d.dir || 1);
            msg += ' (cambio giro!)';
        }
    } else if (card.v === 'skip') {
        steps = 2;
        msg += ` (salta ${getSeatLabel(next1)}!)`;
    } else if (card.v === '+2') {
        const drawn = drawFromDeck(2);
        d.hands[next1].push(...drawn);
        d.unoCalled[next1] = false;
        if (next1 === viewSymBefore && drawn.length > 0) {
            d._pendingDrawAnim = { fromRect: drawDeckRect, count: drawn.length };
        }
        steps = 2;
        msg += ` (${getSeatLabel(next1)} +2!)`;
    } else if (card.v === '+4') {
        const drawn = drawFromDeck(4);
        d.hands[next1].push(...drawn);
        d.unoCalled[next1] = false;
        if (next1 === viewSymBefore && drawn.length > 0) {
            d._pendingDrawAnim = { fromRect: drawDeckRect, count: drawn.length };
        }
        steps = 2;
        msg += ` (${getSeatLabel(next1)} +4!)`;
    }

    const nextSeat = getNextSeat(mover, steps);
    if (ArcadeState.mode === 'local' && nextSeat !== mover) d.handRevealed = false;
    ArcadeState.currentPlayer = nextSeat;
    d.lastMsg = msg;

    updateUnoHUD();
    renderUno();
    scheduleTurnTimerOrBot();
}

function unoDraw() {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || !d || d._onlineBusy) return;
    if (!canArcadeHumanAct() || d.drawnPlayable) return;

    if (ArcadeState.mode === 'online' && fb.functions) {
        d._onlineBusy = true;
        callOnlineAction({ action: 'unoAction', code: ArcadeState.roomCode, subAction: 'draw' })
            .finally(() => { d._onlineBusy = false; });
        return;
    }

    const mover = ArcadeState.currentPlayer;
    const drawn = drawFromDeck(1);
    if (!drawn.length) {
        const nextSeat = getNextSeat(mover, 1);
        ArcadeState.currentPlayer = nextSeat;
        d.lastMsg = 'Mazzo esaurito, turno passato.';
        updateUnoHUD();
        renderUno();
        scheduleTurnTimerOrBot();
        return;
    }

    const drawRect = typeof document !== 'undefined'
        ? captureElementRect(document.getElementById('uno-draw-pile-btn'))
        : null;
    const card = drawn[0];
    d.hands[mover].push(card);
    d.unoCalled[mover] = false;
    d._pendingDrawAnim = { fromRect: drawRect, count: 1 };
    playSound('flip');

    const top = d.discard[d.discard.length - 1];
    if (canPlayUno(card, top, d.activeColor)) {
        d.drawnPlayable = true;
        d.lastMsg = `Pescata ${unoCardName(card)}: giocala o Passa!`;
        updateUnoHUD();
        renderUno();
    } else {
        d.lastMsg = `${getSeatLabel(mover)} pesca una carta.`;
        const nextSeat = getNextSeat(mover, 1);
        if (ArcadeState.mode === 'local') d.handRevealed = false;
        ArcadeState.currentPlayer = nextSeat;
        updateUnoHUD();
        renderUno();
        scheduleTurnTimerOrBot();
    }
}

function unoPassTurn() {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || !d || !d.drawnPlayable || d._onlineBusy) return;
    if (!canArcadeHumanAct()) return;

    if (ArcadeState.mode === 'online' && fb.functions) {
        d._onlineBusy = true;
        callOnlineAction({ action: 'unoAction', code: ArcadeState.roomCode, subAction: 'pass' })
            .finally(() => { d._onlineBusy = false; });
        return;
    }

    const mover = ArcadeState.currentPlayer;
    d.drawnPlayable = false;
    const nextSeat = getNextSeat(mover, 1);
    if (ArcadeState.mode === 'local') d.handRevealed = false;
    ArcadeState.currentPlayer = nextSeat;
    d.lastMsg = `${getSeatLabel(mover)} passa il turno.`;
    updateUnoHUD();
    renderUno();
    scheduleTurnTimerOrBot();
}

function chooseBestBotMove(hand, topCard, activeColor) {
    const playable = [];
    hand.forEach((c, idx) => {
        if (canPlayUno(c, topCard, activeColor)) playable.push({ c, idx });
    });
    if (!playable.length) return null;

    const counts = { R: 0, B: 0, G: 0, Y: 0 };
    hand.forEach(c => { if (c.c !== 'W') counts[c.c]++; });
    const cols = ['R', 'B', 'G', 'Y'].sort((a, b) => (counts[b] - counts[a]) || (Math.random() - 0.5));
    const bestCol = cols[0];

    const actionBias = (ArcadeState.botStyle?.aggr || 0) * 1.6;
    playable.sort((a, b) => {
        const sc = (x) => {
            let base = 7;
            if (x.c.v === '+4' || x.c.v === 'd4') base = 4;
            else if (x.c.v === 'wild') base = 3.5;
            else if (['+2', 'd2', 'skip', 'rev'].includes(x.c.v)) base = 9.2 + actionBias;
            if (x.c.c !== 'W' && counts[x.c.c] >= 2) base += 1.2;
            return base + (Math.random() - 0.5) * 2.8;
        };
        return sc(b) - sc(a);
    });
    return { idx: playable[0].idx, color: playable[0].c.c === 'W' ? bestCol : playable[0].c.c };
}

function scheduleTurnTimerOrBot() {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || !d) return;
    const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
    if ((ArcadeState.mode === 'pc' || ArcadeState.mode === 'campaign') && ArcadeState.currentPlayer !== mySym) {
        scheduleUnoBot();
        return;
    }
    if (ArcadeState.mode === 'campaign' && ArcadeState.campaignRules?.blitz) {
        startArcTimer(15, () => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'uno') return;
            if (d.pendingWildIdx !== null) {
                unoConfirmWildColor('R');
            } else if (d.drawnPlayable) {
                unoPassTurn();
            } else {
                const hand = d.hands[ArcadeState.currentPlayer] || [];
                const top = d.discard[d.discard.length - 1];
                const mv = chooseBestBotMove(hand, top, d.activeColor);
                if (mv) executePlay(ArcadeState.currentPlayer, mv.idx, mv.color, true);
                else unoDraw();
            }
        });
    }
}

function scheduleUnoBot() {
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.aiTimeout = setTimeout(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'uno') return;
        const bot = ArcadeState.currentPlayer;
        const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : 'X';
        if (bot === mySym) return;
        const d = ArcadeState.data;
        const hand = d.hands[bot] || [];
        const top = d.discard[d.discard.length - 1];
        const move = chooseBestBotMove(hand, top, d.activeColor);
        if (move) {
            if (hand.length === 2) d.unoCalled[bot] = true;
            executePlay(bot, move.idx, move.color, true);
        } else {
            const drawn = drawFromDeck(1);
            if (drawn.length && canPlayUno(drawn[0], top, d.activeColor)) {
                hand.push(drawn[0]);
                const counts = { R: 0, B: 0, G: 0, Y: 0 };
                hand.forEach(c => { if (c.c !== 'W') counts[c.c]++; });
                const bestCol = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
                executePlay(bot, hand.length - 1, drawn[0].c === 'W' ? bestCol : drawn[0].c, true);
            } else {
                if (drawn.length) hand.push(drawn[0]);
                d.unoCalled[bot] = false;
                d.lastMsg = `${getSeatLabel(bot)} pesca una carta.`;
                ArcadeState.currentPlayer = getNextSeat(bot, 1);
                updateUnoHUD();
                renderUno();
                scheduleTurnTimerOrBot();
            }
        }
    }, 860);
}

registerGame('uno', {
    init: initUno,
    render: renderUno,
    updateHUD: updateUnoHUD,
    scheduleAI: scheduleTurnTimerOrBot,
    aiMove: scheduleUnoBot,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            players: d.players,
            dir: d.dir,
            deck: d.deck,
            discard: d.discard,
            activeColor: d.activeColor,
            hands: d.hands,
            unoCalled: d.unoCalled,
            drawnPlayable: d.drawnPlayable,
            lastMsg: d.lastMsg
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.players = s.players || ['X', 'O'];
        d.dir = s.dir || 1;
        d.activeColor = s.activeColor || 'R';
        d.unoCalled = s.unoCalled || { X: false, O: false };
        d.lastMsg = s.lastMsg || '';
        d.justPlayed = !!s.justPlayed;

        if (s.secureHands) {
            d.secureHands = true;
            d.deckCount = s.deckCount || 0;
            d.discard = s.discardTop ? [s.discardTop] : d.discard;
            d.handCounts = s.handCounts || { X: 7, O: 7 };
            const mySym = ArcadeState.mySymbol || 'X';
            d.hands = d.hands || {};
            d.hands[mySym] = Array.isArray(d._privateHand) ? d._privateHand.slice() : (d.hands[mySym] || []);
            d.drawnPlayable = s.drawnPlayableBy === mySym;
        } else {
            d.secureHands = false;
            d.deck = s.deck || [];
            d.discard = s.discard || [];
            d.hands = s.hands || { X: [], O: [] };
            d.drawnPlayable = !!s.drawnPlayable;
        }
        updateUnoHUD();
        renderUno();
    }
});
