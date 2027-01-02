// =========================================================================
// ULTIMATE ARCADE — YAHTZEE NEON (REGOLE UFFICIALI HASBRO: BONUS +100 & JOKER)
// =========================================================================
import { ArcadeState, AppCallbacks, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showFloatingScoreBadge
} from '../core/arcade-engine.js';
import { tumbleDice3D } from '../core/anim3d.js';

const YAHTZEE_CATS = [
    { id: 'ones',    label: 'Uni (1)',        upper: true },
    { id: 'twos',    label: 'Due (2)',        upper: true },
    { id: 'threes',  label: 'Tre (3)',        upper: true },
    { id: 'fours',   label: 'Quattro (4)',    upper: true },
    { id: 'fives',   label: 'Cinque (5)',     upper: true },
    { id: 'sixes',   label: 'Sei (6)',        upper: true },
    { id: 'threeK',  label: 'Tris',           upper: false },
    { id: 'fourK',   label: 'Poker',          upper: false },
    { id: 'full',    label: 'Full (25)',      upper: false },
    { id: 'smStr',   label: 'Scala Pic. (30)',upper: false },
    { id: 'lgStr',   label: 'Scala Gr. (40)', upper: false },
    { id: 'yahtzee', label: 'YAHTZEE (50)',   upper: false },
    { id: 'chance',  label: 'Chance',         upper: false }
];

function emptyCard() {
    const c = {};
    YAHTZEE_CATS.forEach(cat => { c[cat.id] = null; });
    return c;
}

const UPPER_BY_FACE = [null, 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];

function isYahtzeeRoll(dice) {
    return dice.length === 5 && dice.every(v => v === dice[0]);
}

function isJokerActive(card, dice) {
    return !!card && isYahtzeeRoll(dice) && card.yahtzee !== null;
}

// Regola Ufficiale Hasbro Joker: con un Yahtzee extra (casella Yahtzee già compilata):
// 1) Se la casella Superiore corrispondente al numero uscito è libera, è obbligatorio segnarla.
// 2) Se è già occupata, si può usare come Joker in qualsiasi casella Inferiore libera (Full=25, Scala P.=30, Scala G.=40).
// 3) Se anche tutte le Inferiori sono occupate, si può segnare 0 in qualsiasi casella Superiore libera.
export function isCategoryAllowed(catId, card, dice) {
    if (!card || card[catId] !== null) return false;
    if (!isJokerActive(card, dice)) return true;
    const matchUpper = UPPER_BY_FACE[dice[0]];
    if (card[matchUpper] === null) return catId === matchUpper;
    const hasOpenLower = YAHTZEE_CATS.some(c => !c.upper && card[c.id] === null);
    if (hasOpenLower) {
        const meta = YAHTZEE_CATS.find(c => c.id === catId);
        return !!(meta && !meta.upper);
    }
    return true;
}

export function calcCategoryScore(catId, dice, card = null) {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    let sum = 0;
    dice.forEach(v => { counts[v]++; sum += v; });
    const vals = counts.slice(1);
    const maxC = Math.max(...vals);
    const uniq = [...new Set(dice)].sort((a, b) => a - b).join('');
    const jokerLower = isJokerActive(card, dice) && card[UPPER_BY_FACE[dice[0]]] !== null;

    switch (catId) {
        case 'ones':    return counts[1] * 1;
        case 'twos':    return counts[2] * 2;
        case 'threes':  return counts[3] * 3;
        case 'fours':   return counts[4] * 4;
        case 'fives':   return counts[5] * 5;
        case 'sixes':   return counts[6] * 6;
        case 'threeK':  return maxC >= 3 ? sum : 0;
        case 'fourK':   return maxC >= 4 ? sum : 0;
        case 'full':    return (vals.includes(3) && vals.includes(2)) || jokerLower ? 25 : 0;
        case 'smStr':   return (uniq.includes('1234') || uniq.includes('2345') || uniq.includes('3456')) || jokerLower ? 30 : 0;
        case 'lgStr':   return (uniq === '12345' || uniq === '23456') || jokerLower ? 40 : 0;
        case 'yahtzee': return maxC === 5 ? 50 : 0;
        case 'chance':  return sum;
        default:        return 0;
    }
}

function calcCardTotals(card, yhBonus = 0) {
    let upper = 0, lower = 0, filled = 0;
    YAHTZEE_CATS.forEach(cat => {
        const v = card[cat.id];
        if (v !== null && v !== undefined) {
            filled++;
            if (cat.upper) upper += v;
            else lower += v;
        }
    });
    const bonus = upper >= 63 ? 35 : 0;
    const yb = yhBonus || 0;
    return { upper, bonus, yhBonus: yb, lower, total: upper + bonus + lower + yb, filled };
}

function dieFaceSVG(val) {
    const pos = {
        1: [[50, 50]],
        2: [[28, 28], [72, 72]],
        3: [[28, 28], [50, 50], [72, 72]],
        4: [[28, 28], [72, 28], [28, 72], [72, 72]],
        5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
        6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
    }[val] || [[50, 50]];
    return `<svg viewBox="0 0 100 100" class="yh-die-svg">${pos.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10.5" fill="currentColor"/>`).join('')}</svg>`;
}

export function initYahtzee() {
    ArcadeState.data = {
        dice: [1, 2, 3, 4, 5],
        held: [false, false, false, false, false],
        rollsLeft: 3,
        hasRolled: false,
        rollingAnim: false,
        oppDice: [1, 2, 3, 4, 5],
        oppHeld: [false, false, false, false, false],
        oppHasRolled: false,
        oppRollingAnim: false,
        lastScored: null,
        scores: { X: emptyCard(), O: emptyCard() },
        yahtzeeBonus: { X: 0, O: 0 }
    };
    ArcadeState.currentPlayer = 'X';
    updateYahtzeeHUD();
    renderYahtzee();
    scheduleYahtzeeTimer();
}

function scheduleYahtzeeTimer() {
    startArcTimer(20, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

export function updateYahtzeeHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const tx = calcCardTotals(d.scores.X, d.yahtzeeBonus?.X || 0);
    const to = calcCardTotals(d.scores.O, d.yahtzeeBonus?.O || 0);
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        // Nessun conteggio del turno: solo punteggi puliti di X e O!
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${tx.total}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${to.total}</span>
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) undoBtn.classList.add('hidden');
}

export function renderYahtzee() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;
    wrap.innerHTML = '';
    footer.innerHTML = '';

    const canAct = canArcadeHumanAct();
    const cp = ArcadeState.currentPlayer;
    const mySym = ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : cp;
    const aiSym = mySym === 'O' ? 'X' : 'O';
    // Schermata unica coerente: contro il PC la prospettiva resta sempre fissa su entrambi i punteggi (X e O)!
    const interactiveSym = ArcadeState.mode === 'pc' ? mySym : cp;

    const shell = document.createElement('div');
    shell.className = 'yh-shell';

    // 0. Dadi Avversario sempre visibili in alto del tabellone
    const oppDice = d.oppDice || [1, 2, 3, 4, 5];
    const oppHeld = d.oppHeld || [false, false, false, false, false];
    const oppBar = document.createElement('div');
    oppBar.className = 'yh-opp-bar';
    const oppLabel = ArcadeState.mode === 'pc' ? `Dadi Bot (${aiSym})` : 'Dadi O';
    oppBar.innerHTML = `<span class="yh-opp-label">${oppLabel}</span><div class="yh-opp-dice">${oppDice.map((val, idx) => {
        const isH = !!oppHeld[idx];
        const isR = !!d.oppRollingAnim && !isH;
        return `<div class="yh-die-opp${isH ? ' yh-die-held' : ''}${isR ? ' yh-die-roll' : ''}${!d.oppHasRolled ? ' opacity-40' : ''}">${dieFaceSVG(val)}</div>`;
    }).join('')}</div>`;
    shell.appendChild(oppBar);

    // 1. Vassoio 5 Dadi QUADRATI fissi
    const tray = document.createElement('div');
    tray.className = 'yh-dice-tray';
    for (let i = 0; i < 5; i++) {
        const die = document.createElement('button');
        die.type = 'button';
        const isHeld = d.held[i];
        die.className = `yh-die${isHeld ? ' yh-die-held' : ''}${d.rollingAnim && !isHeld ? ' yh-die-roll' : ''}${!d.hasRolled ? ' opacity-60' : ''}`;
        die.innerHTML = `${dieFaceSVG(d.dice[i])}${isHeld ? '<span class="yh-lock-tag">BLOCCATO</span>' : ''}`;
        if (canAct && d.hasRolled && d.rollsLeft > 0) {
            die.onclick = () => toggleYahtzeeHold(i);
        }
        tray.appendChild(die);
    }
    shell.appendChild(tray);

    // 2. Pulsante Lancia Dadi + Bonus di ENTRAMBI visibili sulla stessa schermata
    const tx = calcCardTotals(d.scores.X, d.yahtzeeBonus?.X || 0);
    const to = calcCardTotals(d.scores.O, d.yahtzeeBonus?.O || 0);
    const rollRow = document.createElement('div');
    rollRow.className = 'yh-roll-row';
    const canRoll = canAct && d.rollsLeft > 0;
    rollRow.innerHTML = `
        <button type="button" onclick="rollYahtzeeDice()" class="yh-roll-btn ${canRoll ? 'bg-cyan-600 hover:bg-cyan-500 text-white active:scale-95' : 'bg-slate-700 text-slate-400 opacity-50 pointer-events-none'}">
            <i data-lucide="dices" class="w-4 h-4 shrink-0"></i> ${d.hasRolled && cp === interactiveSym ? `Rilancia (${d.rollsLeft})` : 'Lancia Dadi'}
        </button>
        <div class="flex items-center gap-1.5 shrink-0">
            <span class="yh-bonus-pill ${tx.bonus > 0 ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' : 'text-cyan-400'}">B.X ${tx.upper}/63</span>
            <span class="yh-bonus-pill ${to.bonus > 0 ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' : 'text-fuchsia-400'}">B.O ${to.upper}/63</span>
        </div>
    `;
    shell.appendChild(rollRow);

    // 3. Scheda Punti Unica a 2 colonne con punteggi di ENTRAMBI (X | O) sempre visibili
    const card = document.createElement('div');
    card.className = 'yh-scorecard';
    YAHTZEE_CATS.forEach(cat => {
        const valX = d.scores.X[cat.id];
        const valO = d.scores.O[cat.id];
        const myCard = d.scores[interactiveSym];
        const selectable = canAct && cp === interactiveSym && d.hasRolled && isCategoryAllowed(cat.id, myCard, d.dice);
        const preview = selectable ? calcCategoryScore(cat.id, d.dice, myCard) : null;
        const justPopX = d.lastScored && d.lastScored.sym === 'X' && d.lastScored.catId === cat.id;
        const justPopO = d.lastScored && d.lastScored.sym === 'O' && d.lastScored.catId === cat.id;

        const row = document.createElement('button');
        row.type = 'button';
        row.className = `yh-cat-row${selectable ? ' yh-cat-selectable' : ''}${valX !== null && valO !== null ? ' yh-cat-done' : ''}${justPopX || justPopO ? ' yh-score-pop' : ''}`;
        const xDisp = valX !== null
            ? `<span class="text-cyan-400 font-mono">${valX}</span>`
            : (interactiveSym === 'X' && preview !== null ? `<span class="yh-preview">+${preview}</span>` : '<span class="opacity-35">·</span>');
        const oDisp = valO !== null
            ? `<span class="text-fuchsia-400 font-mono">${valO}</span>`
            : (interactiveSym === 'O' && preview !== null ? `<span class="yh-preview">+${preview}</span>` : '<span class="opacity-35">·</span>');

        row.innerHTML = `
            <span class="yh-cat-name">${cat.label}</span>
            <span class="yh-cat-vals">${xDisp}<span class="opacity-30">|</span>${oDisp}</span>
        `;
        if (selectable) row.onclick = () => selectYahtzeeCategory(cat.id);
        card.appendChild(row);
    });

    const sumCell = document.createElement('div');
    sumCell.className = 'yh-cat-row yh-cat-total';
    const ybNote = (tx.yhBonus > 0 || to.yhBonus > 0) ? ` (+${tx.yhBonus}/${to.yhBonus})` : '';
    sumCell.innerHTML = `<span class="yh-cat-name text-amber-400">TOTALE${ybNote}</span><span class="yh-cat-vals"><span class="text-cyan-400 font-mono">${tx.total}</span><span class="opacity-30">|</span><span class="text-fuchsia-400 font-mono">${to.total}</span></span>`;
    card.appendChild(sumCell);

    shell.appendChild(card);
    wrap.appendChild(shell);
    if (d._pendingDiceTumble) {
        const target = d._pendingDiceTumble;
        d._pendingDiceTumble = null;
        if (target === 'opp') {
            const oppEls = oppBar.querySelectorAll('.yh-die-opp:not(.yh-die-held)');
            tumbleDice3D(oppEls);
        } else {
            const myEls = tray.querySelectorAll('.yh-die:not(.yh-die-held)');
            tumbleDice3D(myEls);
        }
    }
    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

export async function toggleYahtzeeHold(idx) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || !d.hasRolled || d.rollsLeft <= 0) return;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d.held[idx] = !d.held[idx];
        playSound('pop');
        triggerVibe(8);
        renderYahtzee();
        try {
            await callOnlineAction({ action: 'yahtzeeHold', code: ArcadeState.roomCode, idx });
        } catch (e) {
            showArcToast('⚠️ Errore sincronizzazione dado.');
        }
        return;
    }
    d.held[idx] = !d.held[idx];
    playSound('pop');
    triggerVibe(8);
    renderYahtzee();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
}

export async function rollYahtzeeDice() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.rollsLeft <= 0 || d._actionPending) return;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._actionPending = true;
        try {
            const res = await callOnlineAction({ action: 'rollDice', code: ArcadeState.roomCode });
            d.lastScored = null;
            playSound('move-x');
            triggerVibe(14);
            if (res && res.rollsLeft === 0) {
                showArcToast('🎯 Ultimo lancio! Scegli una categoria nella scheda.');
            }
        } catch (e) {
            showArcToast('⚠️ Errore lancio dadi dal server.');
        } finally {
            d._actionPending = false;
        }
        return;
    }
    performRoll();
    if (d.rollsLeft === 0) {
        showArcToast('🎯 Ultimo lancio! Scegli una categoria nella scheda.');
    }
}

function performRoll() {
    const d = ArcadeState.data;
    d.lastScored = null;
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    const isPcBot = ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym;
    if (isPcBot) {
        d.oppDice = d.oppDice || [1, 2, 3, 4, 5];
        d.oppHeld = d.oppHeld || [false, false, false, false, false];
        for (let i = 0; i < 5; i++) {
            if (!d.oppHeld[i]) d.oppDice[i] = 1 + Math.floor(Math.random() * 6);
        }
        d.rollsLeft--;
        d.oppHasRolled = true;
        d.oppRollingAnim = false;
        d._pendingDiceTumble = 'opp';
        playSound('move-x');
        triggerVibe(14);
        renderYahtzee();
        return;
    }
    for (let i = 0; i < 5; i++) {
        if (!d.held[i]) d.dice[i] = 1 + Math.floor(Math.random() * 6);
    }
    d.rollsLeft--;
    d.hasRolled = true;
    d.rollingAnim = false;
    d._pendingDiceTumble = 'player';
    if (ArcadeState.mode !== 'pc' && ArcadeState.currentPlayer === 'O') {
        d.oppDice = d.dice.slice();
        d.oppHeld = d.held.slice();
        d.oppHasRolled = true;
    }
    playSound('move-x');
    triggerVibe(14);
    renderYahtzee();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
}

export async function selectYahtzeeCategory(catId) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    if (!d.hasRolled || !isCategoryAllowed(catId, d.scores[cp], d.dice) || d._actionPending) return;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._actionPending = true;
        try {
            const res = await callOnlineAction({ action: 'yahtzeeScore', code: ArcadeState.roomCode, catId });
            const catMeta = YAHTZEE_CATS.find(c => c.id === catId);
            if (res && res.earnedBonus) {
                playSound('victory');
                triggerVibe([30, 30, 60]);
                showFloatingScoreBadge('🎲 YAHTZEE +100!', 'amber');
                showArcToast(`🎲 YAHTZEE BONUS!! +100 pt extra + ${res.pts} pt in ${catMeta ? catMeta.label : catId}!`);
            } else if (res && catId === 'yahtzee' && res.pts === 50) {
                playSound('victory');
                showFloatingScoreBadge('🎲 YAHTZEE +50!', 'amber');
            } else if (res && res.pts >= 25) {
                playSound('win-small');
                showArcToast(`✨ ${cp} segna ${res.pts} pt in ${catMeta ? catMeta.label : catId}!`);
            } else {
                playSound('pop');
            }
        } catch (e) {
            showArcToast('⚠️ Errore registrazione punteggio.');
        } finally {
            d._actionPending = false;
        }
        return;
    }
    commitYahtzeeScore(catId);
}

function commitYahtzeeScore(catId) {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    const card = d.scores[mover];
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    const activeDice = (ArcadeState.mode === 'pc' && mover === aiSym) ? (d.oppDice || d.dice) : d.dice;
    const earnedYahtzeeBonus = isYahtzeeRoll(activeDice) && card.yahtzee === 50;
    const pts = calcCategoryScore(catId, activeDice, card);
    if (earnedYahtzeeBonus) {
        d.yahtzeeBonus = d.yahtzeeBonus || { X: 0, O: 0 };
        d.yahtzeeBonus[mover] = (d.yahtzeeBonus[mover] || 0) + 100;
    }
    card[catId] = pts;
    d.lastScored = { sym: mover, catId };
    const catMeta = YAHTZEE_CATS.find(c => c.id === catId);

    if (earnedYahtzeeBonus) {
        playSound('victory');
        triggerVibe([30, 30, 60]);
        showFloatingScoreBadge('🎲 YAHTZEE +100!', 'amber');
        showArcToast(`🎲 YAHTZEE BONUS!! +100 pt extra + ${pts} pt in ${catMeta ? catMeta.label : catId}!`);
    } else if (catId === 'yahtzee' && pts === 50) {
        playSound('victory');
        triggerVibe([30, 30, 60]);
        showFloatingScoreBadge('🎲 YAHTZEE +50!', 'amber');
        showArcToast(`🎲 YAHTZEE!! ${mover} segna 50 punti!`);
    } else if (pts >= 25) {
        playSound('win-small');
        showArcToast(`✨ ${mover} segna ${pts} pt in ${catMeta ? catMeta.label : catId}!`);
    } else {
        playSound('pop');
        showArcToast(`${mover}: ${pts} pt in ${catMeta ? catMeta.label : catId}`);
    }

    const tx = calcCardTotals(d.scores.X, d.yahtzeeBonus?.X || 0);
    const to = calcCardTotals(d.scores.O, d.yahtzeeBonus?.O || 0);
    if (tx.filled >= 13 && to.filled >= 13) {
        updateYahtzeeHUD();
        renderYahtzee();
        let winner = 'D';
        if (tx.total !== to.total) {
            winner = ArcadeState.variants.inversa ? (tx.total < to.total ? 'X' : 'O') : (tx.total > to.total ? 'X' : 'O');
        }
        const sub = winner === 'D'
            ? `Pareggio perfetto: ${tx.total} a ${to.total}!`
            : `${winner} vince ${ArcadeState.variants.inversa ? '(Inversa) ' : ''}${tx.total} a ${to.total}!`;
        finishArcadeGame(winner, winner === 'D' ? 'PAREGGIO!' : `${winner} VINCE!`, sub);
        return;
    }

    ArcadeState.currentPlayer = mover === 'X' ? 'O' : 'X';
    d.rollsLeft = 3;
    d.hasRolled = false;
    d.held = [false, false, false, false, false];
    updateYahtzeeHUD();
    renderYahtzee();
    scheduleYahtzeeTimer();

    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover)) return;

    if (ArcadeState.isActive && ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym) {
        scheduleYahtzeeAI();
    }
}

function chooseAIHold(dice, card) {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    dice.forEach(v => counts[v]++);
    let bestVal = 1, bestCnt = 0;
    for (let v = 6; v >= 1; v--) {
        if (counts[v] > bestCnt) { bestCnt = counts[v]; bestVal = v; }
    }
    if (bestCnt >= 2) return dice.map(v => v === bestVal);
    if (card.lgStr === null || card.smStr === null) {
        const seen = new Set();
        return dice.map(v => {
            if (v >= 2 && v <= 5 && !seen.has(v)) { seen.add(v); return true; }
            return false;
        });
    }
    return dice.map(v => v >= 5);
}

function chooseAICategory(dice, card, diff, inversa) {
    const open = YAHTZEE_CATS.filter(c => isCategoryAllowed(c.id, card, dice));
    if (diff === 'easy') return open[Math.floor(Math.random() * open.length)].id;

    const scored = open.map(cat => {
        const pts = calcCategoryScore(cat.id, dice, card);
        let weight = inversa ? -pts : pts;
        if (diff === 'hard' && !inversa) {
            if (pts === 0) {
                if (cat.id === 'yahtzee') weight -= 18;
                else if (cat.id === 'lgStr') weight -= 14;
                else if (cat.id === 'ones') weight += 6;
                else if (cat.id === 'twos') weight += 4;
            }
            if (cat.upper && pts >= (YAHTZEE_CATS.indexOf(cat) + 1) * 3) weight += 6;
        }
        return { id: cat.id, weight: weight + (Math.random() - 0.5) * 2.4 };
    }).sort((a, b) => b.weight - a.weight);
    return scored[0].id;
}

export function scheduleYahtzeeAI() {
    ArcadeState.isThinking = true;
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.aiTimeout = setTimeout(() => {
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'yahtzee' || ArcadeState.currentPlayer !== aiSym) {
            ArcadeState.isThinking = false;
            return;
        }
        const d = ArcadeState.data;
        d.oppHeld = [false, false, false, false, false];
        const rollsToMake = ArcadeState.diff === 'easy' ? 1 : (ArcadeState.diff === 'medium' ? 2 : 3);

        const stepRoll = (step) => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'yahtzee') {
                ArcadeState.isThinking = false;
                return;
            }
            performRoll();
            if (step < rollsToMake && d.rollsLeft > 0) {
                const hasBig = (d.scores[aiSym].yahtzee === null && calcCategoryScore('yahtzee', d.oppDice) === 50)
                    || (d.scores[aiSym].lgStr === null && calcCategoryScore('lgStr', d.oppDice) === 40);
                if (!hasBig) {
                    ArcadeState.aiTimeout = setTimeout(() => {
                        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'yahtzee') {
                            ArcadeState.isThinking = false;
                            return;
                        }
                        d.oppHeld = chooseAIHold(d.oppDice, d.scores[aiSym]);
                        renderYahtzee();
                        ArcadeState.aiTimeout = setTimeout(() => stepRoll(step + 1), 600);
                    }, 620);
                    return;
                }
            }
            ArcadeState.aiTimeout = setTimeout(() => {
                ArcadeState.isThinking = false;
                if (!ArcadeState.isActive || ArcadeState.currentGame !== 'yahtzee') return;
                const catId = chooseAICategory(d.oppDice, d.scores[aiSym], ArcadeState.diff, ArcadeState.variants.inversa);
                commitYahtzeeScore(catId);
            }, 800);
        };
        stepRoll(1);
    }, 650);
}

registerGame('yahtzee', {
    init: initYahtzee,
    render: renderYahtzee,
    updateHUD: updateYahtzeeHUD,
    scheduleAI: scheduleYahtzeeAI,
    serialize: () => JSON.stringify({
        dice: ArcadeState.data.dice,
        held: ArcadeState.data.held,
        rollsLeft: ArcadeState.data.rollsLeft,
        hasRolled: ArcadeState.data.hasRolled,
        oppDice: ArcadeState.data.oppDice || [1, 2, 3, 4, 5],
        oppHeld: ArcadeState.data.oppHeld || [false, false, false, false, false],
        oppHasRolled: !!ArcadeState.data.oppHasRolled,
        lastScored: ArcadeState.data.lastScored,
        scores: ArcadeState.data.scores,
        yahtzeeBonus: ArcadeState.data.yahtzeeBonus || { X: 0, O: 0 }
    }),
    applyState: (json) => {
        const s = JSON.parse(json);
        ArcadeState.data.dice = s.dice;
        ArcadeState.data.held = s.held;
        ArcadeState.data.rollsLeft = s.rollsLeft;
        ArcadeState.data.hasRolled = s.hasRolled;
        ArcadeState.data.oppDice = s.oppDice || [1, 2, 3, 4, 5];
        ArcadeState.data.oppHeld = s.oppHeld || [false, false, false, false, false];
        ArcadeState.data.oppHasRolled = !!s.oppHasRolled;
        ArcadeState.data.lastScored = s.lastScored || null;
        ArcadeState.data.scores = s.scores;
        ArcadeState.data.yahtzeeBonus = s.yahtzeeBonus || { X: 0, O: 0 };
        updateYahtzeeHUD();
        renderYahtzee();
    }
});
