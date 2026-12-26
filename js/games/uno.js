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

const UNO_COLORS = [
    { id: 'R', name: 'Rosso',  hex: '#ef4444', bg: 'rgba(239,68,68,0.18)' },
    { id: 'B', name: 'Blu',    hex: '#3b82f6', bg: 'rgba(59,130,246,0.18)' },
    { id: 'G', name: 'Verde',  hex: '#22c55e', bg: 'rgba(34,197,94,0.18)' },
    { id: 'Y', name: 'Giallo', hex: '#eab308', bg: 'rgba(234,179,8,0.20)' }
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
    const viewSym = ArcadeState.mode === 'online' ? (ArcadeState.mySymbol || 'X') : 'X';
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
    if (seat === 'X') return 'TU';
    if (seat === 'B1') return 'BOT 1';
    if (seat === 'B2') return 'BOT 2';
    if (seat === 'B3') return 'BOT 3';
    if (seat === 'O') return ArcadeState.mode === 'local' ? 'GIOC. O' : 'BOT';
    return seat;
}

function renderUnoCardHTML(card, opts = {}) {
    const isWild = card.c === 'W';
    const col = isWild
        ? (opts.activeWildColor ? COLOR_BY_ID[opts.activeWildColor] : { hex: '#e2e8f0', bg: 'rgba(15,23,42,0.85)' })
        : (COLOR_BY_ID[card.c] || COLOR_BY_ID.R);
    const glyph = unoGlyph(card.v);
    const cls = [
        'neon-card card-uno',
        opts.playable ? 'card-playable' : '',
        opts.small ? 'card-sm' : '',
        opts.fit ? 'card-uno-fit' : '',
        opts.slam ? 'card-uno-slam' : '',
        isWild ? 'card-uno-wild' : ''
    ].filter(Boolean).join(' ');

    return `
        <div class="${cls}" style="--suit-color:${col.hex}; --suit-bg:${col.bg}; border-color:${col.hex};">
            <div class="card-corner-tl"><span>${glyph}</span></div>
            <div class="card-uno-oval" style="border-color:${col.hex};">${glyph}</div>
            <div class="card-corner-br"><span>${glyph}</span></div>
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
    const players = isFourPlayerOffline ? ['X', 'B1', 'B2', 'B3'] : ['X', 'O'];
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
    const isHuman = ArcadeState.mode === 'online'
        ? cp === (ArcadeState.mySymbol || 'X')
        : (ArcadeState.mode === 'local' || cp === 'X');

    setArcTurnUI(
        ArcadeState.mode === 'online' ? cp : (cp === 'X' ? 'X' : 'O'),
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
        : (ArcadeState.mode === 'local' ? ArcadeState.currentPlayer : 'X');
    const players = d.players || ['X', 'O'];
    const isLocalHidden = ArcadeState.mode === 'local' && !d.handRevealed;
    const canAct = canArcadeHumanAct() && !d._onlineBusy && !isLocalHidden;
    const topCard = d.discard[d.discard.length - 1];
    const col = COLOR_BY_ID[d.activeColor] || COLOR_BY_ID.R;
    const myHand = d.hands[viewSym] || [];

    wrap.innerHTML = '';
    const shell = document.createElement('div');
    shell.className = 'card-table-shell';

    // 1. Riga Avversari (compatta stile UNO ufficiale: 3 posti in 4P, 1 pill in 2P)
    const myIdx = Math.max(0, players.indexOf(viewSym));
    const oppSeats = [];
    for (let i = 1; i < players.length; i++) {
        oppSeats.push(players[(myIdx + i) % players.length]);
    }

    if (oppSeats.length >= 3) {
        const oppsRow = document.createElement('div');
        oppsRow.className = 'uno-opps-3';
        oppSeats.forEach((seat) => {
            const cnt = d.secureHands
                ? (d.handCounts?.[seat] ?? 0)
                : (d.hands[seat]?.length ?? 0);
            const isTurn = ArcadeState.currentPlayer === seat;
            const isUno = cnt === 1;
            const seatEl = document.createElement('div');
            seatEl.className = `uno-opp-seat ${isTurn ? 'uno-seat-active' : ''}`;
            const miniCards = Math.min(cnt, 4);
            let backs = '';
            for (let k = 0; k < miniCards; k++) {
                backs += '<span class="inline-block w-2.5 h-3.5 rounded-[2px] border border-cyan-400/50 bg-slate-800 -ml-1 first:ml-0"></span>';
            }
            seatEl.innerHTML = `
                <div class="w-full flex items-center justify-between gap-1 text-[10px] font-extrabold leading-none">
                    <span class="truncate ${isTurn ? 'text-cyan-300' : 'text-slate-300'}">${getSeatLabel(seat)}</span>
                    <span class="px-1.5 py-0.5 rounded-full font-mono ${isUno ? 'bg-amber-500 text-slate-950 animate-pulse' : 'bg-black/40 text-slate-200'}">${cnt}${isUno ? '!' : ''}</span>
                </div>
                <div class="flex items-center justify-center h-4 mt-0.5">${backs || '<span class="text-[10px] opacity-50">0</span>'}</div>
            `;
            oppsRow.appendChild(seatEl);
        });
        shell.appendChild(oppsRow);
    } else {
        const oppSym = oppSeats[0] || 'O';
        const oppCount = d.secureHands ? (d.handCounts?.[oppSym] ?? 0) : (d.hands[oppSym]?.length ?? 0);
        const isTurn = ArcadeState.currentPlayer === oppSym;
        const oppRow = document.createElement('div');
        oppRow.className = 'w-full flex items-center justify-center mb-1';
        oppRow.innerHTML = `
            <div class="uno-opp-seat px-4 py-1.5 flex-row gap-3 ${isTurn ? 'uno-seat-active' : ''}">
                <span class="text-xs font-extrabold ${isTurn ? 'text-cyan-300' : 'text-slate-300'}">${getSeatLabel(oppSym)}</span>
                <span class="px-2 py-0.5 rounded-full text-xs font-mono font-extrabold ${oppCount === 1 ? 'bg-amber-500 text-slate-950 animate-pulse' : 'bg-black/40 text-slate-200'}">${oppCount} carte${oppCount === 1 ? ' • UNO!' : ''}</span>
            </div>
        `;
        shell.appendChild(oppRow);
    }

    // 2. Arena Centrale Compatta: Mazzo Pesca • Direzione & Colore • Scarti
    const mid = document.createElement('div');
    mid.className = 'card-arena-mid uno-arena-compact relative';

    const deckLen = d.secureHands ? (d.deckCount || 0) : (d.deck ? d.deck.length : 0);
    const canDraw = canAct && !d.drawnPlayable && d.pendingWildIdx === null;
    const drawBtn = document.createElement('button');
    drawBtn.type = 'button';
    drawBtn.className = 'flex flex-col items-center gap-1 focus:outline-none';
    drawBtn.disabled = !canDraw;
    drawBtn.innerHTML = `
        <div class="neon-card card-back card-sm flex items-center justify-center ${canDraw ? 'card-playable' : ''}">
            <span class="text-xs font-mono font-extrabold text-cyan-300">${deckLen}</span>
        </div>
        <span class="text-[10px] font-bold opacity-80">Pesca</span>
    `;
    if (canDraw) drawBtn.onclick = () => unoDraw();
    mid.appendChild(drawBtn);

    const centerCol = document.createElement('div');
    centerCol.className = 'flex flex-col items-center justify-center gap-1';
    if (players.length > 2) {
        centerCol.innerHTML = `
            <div class="uno-dir-badge" style="color:${col.hex}; box-shadow: 0 0 12px ${col.bg};" title="${d.dir === -1 ? 'Senso antiorario' : 'Senso orario'}">${d.dir === -1 ? '↺' : '↻'}</div>
            <span class="text-[10px] font-extrabold uppercase tracking-wider" style="color:${col.hex};">${col.name}</span>
        `;
    } else {
        centerCol.innerHTML = `
            <span class="w-6 h-6 rounded-full border-2 border-white/60 shadow-md" style="background:${col.hex};"></span>
            <span class="text-[10px] font-extrabold uppercase tracking-wider" style="color:${col.hex};">${col.name}</span>
        `;
    }
    mid.appendChild(centerCol);

    const discardWrap = document.createElement('div');
    discardWrap.className = 'flex flex-col items-center gap-1';
    discardWrap.innerHTML = `
        ${renderUnoCardHTML(topCard, { small: true, slam: d.justPlayed, activeWildColor: d.activeColor })}
        <span class="text-[10px] font-bold opacity-80">Scarti</span>
    `;
    d.justPlayed = false;
    mid.appendChild(discardWrap);

    // Picker Colore Jolly inline sopra l'arena (niente tagli!)
    if (d.pendingWildIdx !== null && canAct) {
        const picker = document.createElement('div');
        picker.className = 'absolute inset-0 z-20 rounded-xl bg-slate-950/92 backdrop-blur-sm flex flex-col items-center justify-center gap-2 p-2';
        picker.innerHTML = `<span class="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">Scegli il Colore</span>`;
        const row = document.createElement('div');
        row.className = 'grid grid-cols-4 gap-2 w-full max-w-[260px]';
        UNO_COLORS.forEach(c => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'py-2 rounded-lg font-extrabold text-[11px] text-white border border-white/30 active:scale-95 transition-transform';
            b.style.background = c.hex;
            b.textContent = c.name;
            b.onclick = () => unoConfirmWildColor(c.id);
            row.appendChild(b);
        });
        picker.appendChild(row);
        mid.appendChild(picker);
    }

    shell.appendChild(mid);

    // 3. Barra Controlli Compatta (UNO! + Passa)
    const ctrl = document.createElement('div');
    ctrl.className = 'card-slot-uno-ctrl';

    const canCallUno = canAct && myHand.length === 2 && !d.unoCalled[viewSym];
    const unoBtn = document.createElement('button');
    unoBtn.type = 'button';
    unoBtn.disabled = !canCallUno;
    unoBtn.className = `px-4 py-1 rounded-full text-xs font-black tracking-wider uppercase border transition-all ${
        d.unoCalled[viewSym]
            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
            : canCallUno
                ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-lg shadow-amber-500/35 animate-pulse active:scale-95'
                : 'bg-black/25 border-white/15 text-slate-400 opacity-60'
    }`;
    unoBtn.textContent = d.unoCalled[viewSym] ? 'UNO ✓' : 'UNO!';
    if (canCallUno) unoBtn.onclick = () => unoCallButton();
    ctrl.appendChild(unoBtn);

    if (canAct && d.drawnPlayable) {
        const passBtn = document.createElement('button');
        passBtn.type = 'button';
        passBtn.className = 'px-3.5 py-1 rounded-full text-xs font-extrabold uppercase border border-cyan-400/50 bg-cyan-500/20 text-cyan-200 active:scale-95';
        passBtn.textContent = 'Passa';
        passBtn.onclick = () => unoPassTurn();
        ctrl.appendChild(passBtn);
    }
    shell.appendChild(ctrl);

    // 4. Messaggio Stato su 1 riga
    const status = document.createElement('div');
    status.className = 'card-slot-status';
    status.textContent = d.lastMsg || '';
    shell.appendChild(status);

    // 5. Mano del Giocatore (griglia auto-scalante zero-scroll)
    const nCards = myHand.length;
    const handGrid = document.createElement('div');
    let gridCls = 'uno-hand-up7';
    let cols = Math.max(1, nCards);
    if (nCards >= 8 && nCards <= 9) {
        gridCls = 'uno-hand-8to9';
        cols = nCards;
    } else if (nCards >= 10) {
        gridCls = 'uno-hand-multi';
        cols = Math.min(8, Math.ceil(nCards / 2));
    }
    handGrid.className = `card-slot-uno-hand uno-hand-grid ${gridCls} relative`;
    handGrid.style.setProperty('--uno-cols', String(cols));

    myHand.forEach((card, idx) => {
        if (isLocalHidden) {
            const back = document.createElement('div');
            back.className = 'uno-hand-btn';
            back.innerHTML = `<div class="neon-card card-back card-uno-fit"></div>`;
            handGrid.appendChild(back);
            return;
        }
        const isPlayable = canAct && d.pendingWildIdx === null &&
            (!d.drawnPlayable || idx === myHand.length - 1) &&
            canPlayUno(card, topCard, d.activeColor);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `uno-hand-btn card-btn-wrap${d.justDealt ? ' card-deal-in' : ''}`;
        if (d.justDealt) btn.style.animationDelay = `${idx * 40}ms`;
        btn.disabled = !isPlayable;
        btn.style.opacity = isPlayable ? '1' : (canAct ? '0.62' : '0.88');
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
            playSound(card.c === 'W' || ['skip', 'rev', 'd2', 'd4'].includes(card.v) ? 'place' : 'flip');
            renderUno();
        };
        ov.appendChild(revBtn);
        handGrid.appendChild(ov);
    }
    d.justDealt = false;
    shell.appendChild(handGrid);

    wrap.appendChild(shell);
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
    if (ArcadeState.mode === 'online' && fb.functions) {
        d._onlineBusy = true;
        playSound(card.c === 'W' || ['skip', 'rev', 'd2', 'd4'].includes(card.v) ? 'place' : 'flip');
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

    const hand = d.hands[mover];
    const card = hand.splice(idx, 1)[0];
    d.discard.push(card);
    d.activeColor = card.c === 'W' ? chosenColor : card.c;
    d.drawnPlayable = false;
    d.justPlayed = true;
    playSound(card.c === 'W' || ['skip', 'rev', 'd2', 'd4'].includes(card.v) ? 'place' : 'flip');
    if (!isAuto) triggerVibe(14);

    let msg = `${getSeatLabel(mover)}: ${unoCardName(card)}`;

    // Penalità UNO dimenticato per giocatore umano
    if (mover === 'X' && hand.length === 1 && !d.unoCalled.X) {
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
        const result = mover === 'X' ? 'X' : (ArcadeState.mode === 'local' ? mover : 'O');
        setTimeout(() => {
            finishArcadeGame(result, mover === 'X' ? 'Hai scartato tutte le carte!' : `${getSeatLabel(mover)} ha vinto la mano!`);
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
        steps = 2;
        msg += ` (${getSeatLabel(next1)} +2!)`;
    } else if (card.v === '+4') {
        const drawn = drawFromDeck(4);
        d.hands[next1].push(...drawn);
        d.unoCalled[next1] = false;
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

    const card = drawn[0];
    d.hands[mover].push(card);
    d.unoCalled[mover] = false;
    playSound(card.c === 'W' || ['skip', 'rev', 'd2', 'd4'].includes(card.v) ? 'place' : 'flip');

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
    if ((ArcadeState.mode === 'pc' || ArcadeState.mode === 'campaign') && ArcadeState.currentPlayer !== 'X') {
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
        if (bot === 'X') return;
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
    }, 720);
}

registerGame('uno', {
    init: initUno,
    render: renderUno,
    updateHUD: updateUnoHUD,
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
