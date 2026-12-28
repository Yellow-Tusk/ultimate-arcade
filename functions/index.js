// =========================================================================
// ULTIMATE ARCADE — SERVER-AUTHORITATIVE ANTI-CHEAT CLOUD FUNCTIONS (GEN 2)
// =========================================================================
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import crypto from 'node:crypto';

initializeApp();
const db = getFirestore();

const APP_ID = 'ultimate-tris-ita';
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;      // 24 ore per stanze in attesa o attive
const FINISHED_TTL_MS = 2 * 60 * 60 * 1000;   // 2 ore per stanze concluse o arrese
const expActive = (ts = Date.now()) => Timestamp.fromMillis(ts + ROOM_TTL_MS);
const expDone = (ts = Date.now()) => Timestamp.fromMillis(ts + FINISHED_TTL_MS);
const ALLOWED_GAMES = new Set([
    'tris', 'connect4', 'gomoku', 'checkers', 'othello', 'battleship',
    'game2048', 'memory', 'backgammon', 'domino', 'mancala', 'yahtzee',
    'briscola', 'scopa', 'uno', 'blackjack',
    'quarto', 'dots', 'mastermind', 'quoridor', 'chess', 'sudoku'
]);

function roomRef(code) {
    return db.doc(`artifacts/${APP_ID}/public/data/rooms/${code}`);
}
function secretRef(code) {
    return db.doc(`artifacts/${APP_ID}/private/secrets/rooms/${code}`);
}
function privateHandRef(code, uid) {
    return db.doc(`artifacts/${APP_ID}/public/data/rooms/${code}/privateHands/${uid}`);
}

function genRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 5; i++) out += chars[crypto.randomInt(0, chars.length)];
    return out;
}

function cryptoShuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function getPlayerSymbol(roomData, uid) {
    for (const sym of ['X', 'O', 'P3', 'P4']) {
        if (roomData?.players?.[sym]?.uid === uid) return sym;
    }
    return null;
}

// =========================================================================
// 1. BACKGAMMON SERVER HELPERS (Crypto Dice + Opening Roll)
// =========================================================================
function initBackgammonServerState() {
    const points = new Array(24).fill(0);
    points[23] = 2; points[12] = 5; points[7] = 3; points[5] = 5;
    points[0] = -2; points[11] = -5; points[16] = -3; points[18] = -5;
    let d1 = crypto.randomInt(1, 7);
    let d2 = crypto.randomInt(1, 7);
    while (d1 === d2) {
        d1 = crypto.randomInt(1, 7);
        d2 = crypto.randomInt(1, 7);
    }
    const starter = d1 > d2 ? 'X' : 'O';
    return {
        currentPlayer: starter,
        state: {
            points,
            bar: { X: 0, O: 0 },
            off: { X: 0, O: 0 },
            rolled: true,
            dice: [d1, d2],
            diceLeft: [d1, d2],
            lastDest: null,
            lastAction: `🎲 Apertura: X tira ${d1}, O tira ${d2} → Inizia ${starter}!`
        }
    };
}

// =========================================================================
// 2. YAHTZEE SERVER HELPERS (Crypto Dice + Official Hasbro Scoring & Joker)
// =========================================================================
const YH_CATS = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'threeK', 'fourK', 'full', 'smStr', 'lgStr', 'yahtzee', 'chance'];
const YH_UPPER = new Set(['ones', 'twos', 'threes', 'fours', 'fives', 'sixes']);
const YH_UPPER_BY_FACE = [null, 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];

function emptyYahtzeeCard() {
    const c = {};
    YH_CATS.forEach(k => { c[k] = null; });
    return c;
}

function initYahtzeeServerState() {
    return {
        currentPlayer: 'X',
        state: {
            dice: [1, 2, 3, 4, 5],
            held: [false, false, false, false, false],
            rollsLeft: 3,
            hasRolled: false,
            lastScored: null,
            scores: { X: emptyYahtzeeCard(), O: emptyYahtzeeCard() },
            yahtzeeBonus: { X: 0, O: 0 }
        }
    };
}

function isYhRoll(dice) {
    return dice.length === 5 && dice.every(v => v === dice[0]);
}

function isYhCategoryAllowed(catId, card, dice) {
    if (!YH_CATS.includes(catId) || card[catId] !== null) return false;
    if (!(isYhRoll(dice) && card.yahtzee !== null)) return true;
    const matchUpper = YH_UPPER_BY_FACE[dice[0]];
    if (card[matchUpper] === null) return catId === matchUpper;
    const hasOpenLower = YH_CATS.some(k => !YH_UPPER.has(k) && card[k] === null);
    if (hasOpenLower) return !YH_UPPER.has(catId);
    return true;
}

function calcYhScore(catId, dice, card) {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    let sum = 0;
    dice.forEach(v => { counts[v]++; sum += v; });
    const vals = counts.slice(1);
    const maxC = Math.max(...vals);
    const uniq = [...new Set(dice)].sort((a, b) => a - b).join('');
    const jokerLower = isYhRoll(dice) && card.yahtzee !== null && card[YH_UPPER_BY_FACE[dice[0]]] !== null;
    switch (catId) {
        case 'ones': return counts[1] * 1;
        case 'twos': return counts[2] * 2;
        case 'threes': return counts[3] * 3;
        case 'fours': return counts[4] * 4;
        case 'fives': return counts[5] * 5;
        case 'sixes': return counts[6] * 6;
        case 'threeK': return maxC >= 3 ? sum : 0;
        case 'fourK': return maxC >= 4 ? sum : 0;
        case 'full': return (vals.includes(3) && vals.includes(2)) || jokerLower ? 25 : 0;
        case 'smStr': return (uniq.includes('1234') || uniq.includes('2345') || uniq.includes('3456')) || jokerLower ? 30 : 0;
        case 'lgStr': return (uniq === '12345' || uniq === '23456') || jokerLower ? 40 : 0;
        case 'yahtzee': return maxC === 5 ? 50 : 0;
        case 'chance': return sum;
        default: return 0;
    }
}

function calcYhTotals(card, yhBonus = 0) {
    let upper = 0, lower = 0, filled = 0;
    YH_CATS.forEach(k => {
        if (card[k] !== null && card[k] !== undefined) {
            filled++;
            if (YH_UPPER.has(k)) upper += card[k];
            else lower += card[k];
        }
    });
    const bonus = upper >= 63 ? 35 : 0;
    return { upper, bonus, lower, total: upper + bonus + lower + (yhBonus || 0), filled };
}

// =========================================================================
// 3. DOMINO SERVER HELPERS (Hidden Hands + Hidden Boneyard + All-Fives Spinner)
// =========================================================================
const DOM_TARGET = 250;

function domHandPipSum(hand) {
    return hand.reduce((acc, [a, b]) => acc + a + b, 0);
}

function domFindStarter(handX, handO) {
    let bestD = -1, starter = 'X', idx = 0;
    handX.forEach(([a, b], i) => { if (a === b && a > bestD) { bestD = a; starter = 'X'; idx = i; } });
    handO.forEach(([a, b], i) => { if (a === b && a > bestD) { bestD = a; starter = 'O'; idx = i; } });
    if (bestD >= 0) return { starter, tileIdx: idx, label: `[${bestD}|${bestD}]` };
    let bestS = -1;
    handX.forEach(([a, b], i) => { if (a + b > bestS) { bestS = a + b; starter = 'X'; idx = i; } });
    handO.forEach(([a, b], i) => { if (a + b > bestS) { bestS = a + b; starter = 'O'; idx = i; } });
    const t = starter === 'X' ? handX[idx] : handO[idx];
    return { starter, tileIdx: idx, label: `[${t[0]}|${t[1]}]` };
}

function domNextPerpDir(dir, sign) {
    if (dir === 'E') return sign > 0 ? 'S' : 'N';
    if (dir === 'W') return sign > 0 ? 'N' : 'S';
    if (dir === 'S') return sign > 0 ? 'W' : 'E';
    return sign > 0 ? 'E' : 'W';
}

function domIsSpinnerOpen(pub) {
    if (!pub.spinner) return false;
    if (pub.spinner.arm === 'root') return pub.leftArm.length > 0 && pub.rightArm.length > 0;
    if (pub.spinner.arm === 'left') return pub.leftArm.length > pub.spinner.idx + 1;
    if (pub.spinner.arm === 'right') return pub.rightArm.length > pub.spinner.idx + 1;
    return false;
}

function domOpenEndsSum(pub) {
    if (!pub.root) return 0;
    if (pub.leftArm.length === 0 && pub.rightArm.length === 0) return pub.root.a + pub.root.b;
    let lVal = pub.leftEnd;
    if (pub.leftArm.length > 0) {
        const lt = pub.leftArm[pub.leftArm.length - 1];
        if (lt.a === lt.b) lVal = lt.a * 2;
    } else if (pub.root.a === pub.root.b) lVal = pub.root.a * 2;

    let rVal = pub.rightEnd;
    if (pub.rightArm.length > 0) {
        const rt = pub.rightArm[pub.rightArm.length - 1];
        if (rt.a === rt.b) rVal = rt.a * 2;
    } else if (pub.root.a === pub.root.b) rVal = pub.root.a * 2;

    let uVal = 0;
    if (pub.upArm.length > 0) {
        const ut = pub.upArm[pub.upArm.length - 1];
        uVal = ut.a === ut.b ? ut.a * 2 : pub.upEnd;
    }
    let dVal = 0;
    if (pub.downArm.length > 0) {
        const dt = pub.downArm[pub.downArm.length - 1];
        dVal = dt.a === dt.b ? dt.a * 2 : pub.downEnd;
    }
    return lVal + rVal + uVal + dVal;
}

function dealDominoServerRound(scores, roundNum) {
    const raw = [];
    for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) raw.push([a, b]);
    const deck = cryptoShuffle(raw);
    const handX = deck.splice(0, 7);
    const handO = deck.splice(0, 7);
    const st = domFindStarter(handX, handO);
    const secret = { hands: { X: handX, O: handO }, boneyard: deck };
    const pub = {
        scores: { X: scores.X || 0, O: scores.O || 0 },
        round: roundNum,
        hands: { X: [], O: [] }, // Sanitized: real hands live in privateHands/{uid}!
        handCounts: { X: handX.length, O: handO.length },
        boneyard: new Array(deck.length).fill([0, 0]), // Sanitized length placeholder for HUD
        boneyardCount: deck.length,
        root: null,
        spinner: null,
        leftArm: [], rightArm: [], upArm: [], downArm: [],
        leftEnd: null, rightEnd: null, upEnd: null, downEnd: null,
        leftDir: 'W', rightDir: 'E', upDir: 'N', downDir: 'S',
        passesInRow: 0,
        lastArm: null,
        mustPlayIdx: st.tileIdx,
        startLabel: st.label,
        secureHands: true
    };
    return { currentPlayer: st.starter, pub, secret };
}

// =========================================================================
// 4. MEMORY SERVER HELPERS (Hidden Deck Symbols)
// =========================================================================
const MEM_SYMS = ['⚡', '💎', '🔥', '🚀', '🛡️', '🎯', '🌟', '🌀', '🔮', '👑', '🧬', '☄️'];

function initMemoryServerState(memSize = 16) {
    const total = memSize === 24 ? 24 : 16;
    const pairCount = total / 2;
    const deck = [];
    for (let i = 0; i < pairCount; i++) {
        deck.push({ id: i * 2, sym: MEM_SYMS[i], flipped: false, matchedBy: null });
        deck.push({ id: i * 2 + 1, sym: MEM_SYMS[i], flipped: false, matchedBy: null });
    }
    const shuffled = cryptoShuffle(deck);
    const secret = { deck: shuffled };
    const pub = sanitizeMemoryState({ total, pairCount, deck: shuffled, scores: { X: 0, O: 0 }, moves: 0, openIndices: [] });
    return { currentPlayer: 'X', pub, secret };
}

function sanitizeMemoryState(full) {
    return {
        total: full.total,
        pairCount: full.pairCount,
        deck: full.deck.map(c => ({
            id: c.id,
            sym: (c.flipped || c.matchedBy) ? c.sym : '?',
            flipped: !!c.flipped,
            matchedBy: c.matchedBy || null
        })),
        scores: full.scores,
        moves: full.moves,
        openIndices: full.openIndices || [],
        secureDeck: true
    };
}

// =========================================================================
// 5. BATTLESHIP SERVER HELPERS (Hidden Hasbro 5-Ship Fleets)
// =========================================================================
const BS_SPEC = [
    { name: 'Portaerei', size: 5 },
    { name: 'Corazzata', size: 4 },
    { name: 'Incrociatore', size: 3 },
    { name: 'Sottomarino', size: 3 },
    { name: 'Cacciatorpediniere', size: 2 }
];

function genBsFleet(vorticesSet) {
    const grid = Array(8).fill(null).map(() => Array(8).fill(-1));
    const ships = [];
    for (let idx = 0; idx < BS_SPEC.length; idx++) {
        const spec = BS_SPEC[idx];
        let placed = false, guard = 0;
        while (!placed && guard < 400) {
            guard++;
            const horiz = crypto.randomInt(0, 2) === 0;
            const r = crypto.randomInt(0, horiz ? 8 : (9 - spec.size));
            const c = crypto.randomInt(0, horiz ? (9 - spec.size) : 8);
            const cells = [];
            let ok = true;
            for (let k = 0; k < spec.size; k++) {
                const nr = horiz ? r : r + k, nc = horiz ? c + k : c;
                if (grid[nr][nc] !== -1 || vorticesSet.has(`${nr}-${nc}`)) { ok = false; break; }
                cells.push([nr, nc]);
            }
            if (ok) {
                cells.forEach(([nr, nc]) => { grid[nr][nc] = idx; });
                ships.push({ name: spec.name, size: spec.size, cells, hits: 0, sunk: false });
                placed = true;
            }
        }
    }
    return { grid, ships, shots: Array(8).fill(null).map(() => Array(8).fill(null)), radarPings: [] };
}

function sanitizeBsPlayer(p, revealAll = false) {
    return {
        grid: revealAll ? p.grid : Array(8).fill(null).map(() => Array(8).fill(-1)),
        ships: p.ships.map(s => ({
            name: s.name, size: s.size, hits: s.hits, sunk: s.sunk,
            cells: (revealAll || s.sunk) ? s.cells : []
        })),
        shots: p.shots,
        radarPings: p.radarPings || []
    };
}

function initBattleshipServerState(rules = {}) {
    const vortices = new Set();
    if (rules.bh) {
        let g = 0;
        while (vortices.size < 4 && g < 100) {
            g++;
            vortices.add(`${crypto.randomInt(0, 8)}-${crypto.randomInt(0, 8)}`);
        }
    }
    const pX = genBsFleet(vortices);
    const pO = genBsFleet(vortices);
    const secret = {
        vortices: [...vortices],
        players: { X: pX, O: pO },
        powerups: { X: { radar: 1, double: 1 }, O: { radar: 1, double: 1 } }
    };
    const pub = {
        phase: 'battle',
        vortices: [...vortices],
        players: { X: sanitizeBsPlayer(pX, false), O: sanitizeBsPlayer(pO, false) },
        powerups: secret.powerups,
        lastShotEffects: [],
        secureFleet: true
    };
    return { currentPlayer: 'X', pub, secret };
}

// =========================================================================
// 6. BRISCOLA SERVER HELPERS (40-Card Deck + Private Hands + 120-pt Rules)
// =========================================================================
const IT_SUIT_META = {
    D: { name: 'Denari', icon: '🪙' },
    C: { name: 'Coppe', icon: '🏆' },
    S: { name: 'Spade', icon: '⚔️' },
    B: { name: 'Bastoni', icon: '🪵' }
};
const IT_RANK_NAME = { 1: 'Asso', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: 'Fante', 9: 'Cavallo', 10: 'Re' };
const BRISCOLA_PTS = { 1: 11, 3: 10, 10: 4, 9: 3, 8: 2, 7: 0, 6: 0, 5: 0, 4: 0, 2: 0 };
const BRISCOLA_POWER = { 1: 10, 3: 9, 10: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };

function makeShuffledItalianDeck() {
    const raw = [];
    for (const s of ['D', 'C', 'S', 'B']) {
        for (let r = 1; r <= 10; r++) raw.push({ s, r });
    }
    return cryptoShuffle(raw);
}

function itCardLabel(c) {
    return `${IT_RANK_NAME[c.r]} di ${IT_SUIT_META[c.s].name}`;
}

function evalBriscolaTrickServer(firstCard, secondCard, briscolaSuit) {
    const fIsB = firstCard.s === briscolaSuit;
    const sIsB = secondCard.s === briscolaSuit;
    if (fIsB && !sIsB) return 0;
    if (!fIsB && sIsB) return 1;
    if (firstCard.s === secondCard.s) {
        return BRISCOLA_POWER[secondCard.r] > BRISCOLA_POWER[firstCard.r] ? 1 : 0;
    }
    return 0;
}

function buildBriscolaPub(sec, extra = {}) {
    return {
        secureHands: true,
        deckCount: sec.deck.length,
        briscolaCard: sec.briscolaCard,
        briscolaSuit: sec.briscolaSuit,
        handCounts: { X: sec.hands.X.length, O: sec.hands.O.length },
        table: sec.table,
        scores: sec.scores,
        takenCount: sec.takenCount,
        resolving: !!sec.resolving,
        trickWinner: sec.trickWinner || null,
        justDealt: !!extra.justDealt,
        lastMsg: sec.lastMsg || ''
    };
}

function initBriscolaServerState() {
    const deck = makeShuffledItalianDeck();
    const handX = [deck.pop(), deck.pop(), deck.pop()];
    const handO = [deck.pop(), deck.pop(), deck.pop()];
    const briscolaCard = deck.pop();
    deck.unshift(briscolaCard);
    const sm = IT_SUIT_META[briscolaCard.s];
    const secret = {
        deck,
        briscolaCard,
        briscolaSuit: briscolaCard.s,
        hands: { X: handX, O: handO },
        table: [],
        scores: { X: 0, O: 0 },
        takenCount: { X: 0, O: 0 },
        resolving: false,
        trickWinner: null,
        lastMsg: `Briscola: ${sm.icon} ${sm.name} (${IT_RANK_NAME[briscolaCard.r]})`
    };
    return { currentPlayer: 'X', pub: buildBriscolaPub(secret), secret };
}

// =========================================================================
// 7. SCOPA SERVER HELPERS (Mandatory Single Capture + Primiera to 11 pt)
// =========================================================================
const SCOPA_TARGET = 11;
const PRIMIERA_VAL = { 7: 21, 6: 18, 1: 16, 5: 15, 4: 14, 3: 13, 2: 12, 8: 10, 9: 10, 10: 10 };

function getLegalScopaCapturesServer(card, table) {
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

function calcPrimieraServer(cards) {
    const best = { D: 0, C: 0, S: 0, B: 0 };
    cards.forEach(c => {
        const v = PRIMIERA_VAL[c.r] || 0;
        if (v > best[c.s]) best[c.s] = v;
    });
    return best.D + best.C + best.S + best.B;
}

function scoreScopaRoundServer(capturedX, capturedO, scopeX, scopeO) {
    const res = { X: scopeX, O: scopeO, details: [] };
    if (scopeX > 0 || scopeO > 0) res.details.push(`Scope: X ${scopeX} - O ${scopeO}`);
    if (capturedX.length > capturedO.length) { res.X++; res.details.push(`Carte: X (${capturedX.length})`); }
    else if (capturedO.length > capturedX.length) { res.O++; res.details.push(`Carte: O (${capturedO.length})`); }
    else res.details.push('Carte: Pari (20-20)');

    const denX = capturedX.filter(c => c.s === 'D').length;
    const denO = capturedO.filter(c => c.s === 'D').length;
    if (denX > denO) { res.X++; res.details.push(`Denari: X (${denX})`); }
    else if (denO > denX) { res.O++; res.details.push(`Denari: O (${denO})`); }
    else res.details.push('Denari: Pari (5-5)');

    if (capturedX.some(c => c.s === 'D' && c.r === 7)) { res.X++; res.details.push('Settebello: X'); }
    else { res.O++; res.details.push('Settebello: O'); }

    const prX = calcPrimieraServer(capturedX);
    const prO = calcPrimieraServer(capturedO);
    if (prX > prO) { res.X++; res.details.push(`Primiera: X (${prX} vs ${prO})`); }
    else if (prO > prX) { res.O++; res.details.push(`Primiera: O (${prO} vs ${prX})`); }
    else res.details.push(`Primiera: Pari (${prX})`);
    return res;
}

function buildScopaPub(sec, extra = {}) {
    return {
        secureHands: true,
        deckCount: sec.deck.length,
        table: sec.table,
        handCounts: { X: sec.hands.X.length, O: sec.hands.O.length },
        capturedCounts: { X: sec.captured.X.length, O: sec.captured.O.length },
        scope: sec.scope,
        scores: sec.scores,
        round: sec.round,
        starter: sec.starter,
        lastCapturer: sec.lastCapturer || null,
        lastCapture: sec.lastCapture || null,
        scopaFlash: !!extra.scopaFlash,
        justDroppedIdx: extra.justDroppedIdx ?? -1,
        lastMover: extra.lastMover || null,
        justDealt: !!extra.justDealt,
        lastMsg: sec.lastMsg || ''
    };
}

function dealScopaServerRound(scores = { X: 0, O: 0 }, round = 1, starter = 'X', customMsg = null) {
    let deck, table, guard = 0;
    do {
        guard++;
        deck = makeShuffledItalianDeck();
        table = [deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    } while (table.filter(c => c.r === 10).length >= 3 && guard < 30);
    const handX = [deck.pop(), deck.pop(), deck.pop()];
    const handO = [deck.pop(), deck.pop(), deck.pop()];
    const secret = {
        deck,
        table,
        hands: { X: handX, O: handO },
        captured: { X: [], O: [] },
        scope: { X: 0, O: 0 },
        scores: { X: scores.X || 0, O: scores.O || 0 },
        round,
        starter,
        lastCapturer: null,
        lastCapture: null,
        lastMsg: customMsg || `Smazzata ${round} • Obiettivo ${SCOPA_TARGET} pt`
    };
    return { currentPlayer: starter, pub: buildScopaPub(secret, { justDealt: round > 1 }), secret };
}

// =========================================================================
// 8. UNO NEON SERVER HELPERS (108-Card Mattel Deck + Private Hands)
// =========================================================================
const UNO_COLOR_NAMES = { R: 'Rosso', B: 'Blu', G: 'Verde', Y: 'Giallo' };

function makeShuffledUnoDeck() {
    const raw = [];
    for (const c of ['R', 'B', 'G', 'Y']) {
        raw.push({ c, v: '0' });
        for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '+2', 'skip', 'rev']) {
            raw.push({ c, v });
            raw.push({ c, v });
        }
    }
    for (let i = 0; i < 4; i++) {
        raw.push({ c: 'W', v: 'wild' });
        raw.push({ c: 'W', v: '+4' });
    }
    return cryptoShuffle(raw);
}

function unoCardLabelServer(card) {
    if (card.c === 'W') return card.v === '+4' ? 'Jolly +4' : 'Cambio Colore';
    const g = card.v === 'skip' ? '⊘' : (card.v === 'rev' ? '⇄' : card.v);
    return `${g} ${UNO_COLOR_NAMES[card.c]}`;
}

function canPlayUnoServer(card, topCard, activeColor) {
    if (!card || !topCard) return false;
    if (card.c === 'W') return true;
    return card.c === activeColor || card.v === topCard.v;
}

function drawUnoServer(sec, sym, count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
        if (sec.deck.length === 0 && sec.discard.length > 1) {
            const top = sec.discard.pop();
            sec.deck = cryptoShuffle(sec.discard.splice(0));
            sec.discard = [top];
        }
        if (sec.deck.length === 0) break;
        const c = sec.deck.pop();
        sec.hands[sym].push(c);
        drawn.push(c);
    }
    return drawn;
}

function nextUnoSeatServer(sec, fromSeat, steps = 1) {
    const players = sec.players || ['X', 'O'];
    const dir = sec.dir || 1;
    const idx = Math.max(0, players.indexOf(fromSeat));
    const len = players.length;
    return players[(((idx + dir * steps) % len) + len) % len];
}

function buildUnoPub(sec, extra = {}) {
    const players = sec.players || ['X', 'O'];
    const handCounts = {};
    for (const p of players) handCounts[p] = (sec.hands[p] || []).length;
    return {
        secureHands: true,
        players,
        dir: sec.dir || 1,
        deckCount: sec.deck.length,
        discardTop: sec.discard[sec.discard.length - 1],
        activeColor: sec.activeColor,
        handCounts,
        drawnPlayableBy: sec.drawnPlayableBy || null,
        drawnPlayableIdx: Number.isInteger(sec.drawnPlayableIdx) ? sec.drawnPlayableIdx : -1,
        unoCalled: sec.unoCalled,
        justPlayed: !!extra.justPlayed,
        lastEvent: extra.lastEvent || null,
        lastMsg: sec.lastMsg || ''
    };
}

function initUnoServerState(unoPlayers = 2) {
    const players = Number(unoPlayers) === 4 ? ['X', 'O', 'P3', 'P4'] : ['X', 'O'];
    const deck = makeShuffledUnoDeck();
    const hands = {};
    const unoCalled = {};
    for (const p of players) {
        hands[p] = [];
        unoCalled[p] = false;
    }
    for (let i = 0; i < 7; i++) {
        for (const p of players) hands[p].push(deck.pop());
    }
    let first = deck.pop(), guard = 0;
    while ((first.c === 'W' || ['skip', 'rev', '+2'].includes(first.v)) && guard < 30) {
        guard++;
        deck.unshift(first);
        first = deck.pop();
    }
    const activeColor = first.c === 'W' ? 'R' : first.c;
    const secret = {
        players,
        dir: 1,
        deck,
        discard: [first],
        activeColor,
        hands,
        drawnPlayableBy: null,
        drawnPlayableIdx: -1,
        unoCalled,
        lastMsg: players.length === 4
            ? `Tavolo a 4 pronto • ${unoCardLabelServer(first)}`
            : `Carta iniziale: ${unoCardLabelServer(first)}`
    };
    return { currentPlayer: 'X', pub: buildUnoPub(secret), secret };
}

// =========================================================================
// 9. BLACKJACK 21 SERVER HELPERS (Hidden 6-Deck Shoe + Hidden Hole Card)
// =========================================================================
const BJ_MAX_ROUNDS = 5;
const BJ_START_CHIPS = 1000;

function makeSixDeckShoeServer() {
    const raw = [];
    for (let d = 0; d < 6; d++) {
        for (const s of ['S', 'H', 'D', 'C']) {
            for (const r of ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']) {
                raw.push({ s, r });
            }
        }
    }
    return cryptoShuffle(raw);
}

function drawBjShoe(sec) {
    if (!sec.shoe || sec.shoe.length < 60) sec.shoe = makeSixDeckShoeServer();
    return sec.shoe.pop();
}

function bjPtVal(r) {
    if (r === 'A') return 11;
    if (r === 'K' || r === 'Q' || r === 'J') return 10;
    return parseInt(r, 10) || 0;
}

function evalBjHandServer(cards) {
    let total = 0, aces = 0;
    cards.forEach(c => {
        if (c.r === 'A') { aces++; total += 11; }
        else total += bjPtVal(c.r);
    });
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return { total, isSoft: aces > 0, isBust: total > 21, isNatural: cards.length === 2 && total === 21 };
}

function buildBlackjackPub(sec, extra = {}) {
    // Nasconde la carta coperta del Banco (dealer[1]) finché dealerRevealed non è true!
    const pubDealer = (sec.dealer || []).map((c, idx) =>
        (!sec.dealerRevealed && idx === 1) ? { s: '?', r: '?', hidden: true } : c
    );
    return {
        secureHands: true,
        shoeCount: sec.shoe.length,
        round: sec.round,
        maxRounds: sec.maxRounds,
        phase: sec.phase,
        chips: sec.chips,
        bets: sec.bets,
        betPlaced: sec.betPlaced,
        dealer: pubDealer,
        dealerRevealed: !!sec.dealerRevealed,
        hands: sec.hands,
        activeHandIdx: sec.activeHandIdx,
        insuranceBet: sec.insuranceBet,
        insuranceAsked: sec.insuranceAsked,
        justDealtRound: !!extra.justDealtRound,
        justRevealed: !!extra.justRevealed,
        justHitKey: extra.justHitKey || null,
        lastMsg: sec.lastMsg || ''
    };
}

function initBlackjackServerState() {
    const secret = {
        shoe: makeSixDeckShoeServer(),
        round: 1,
        maxRounds: BJ_MAX_ROUNDS,
        phase: 'bet',
        chips: { X: BJ_START_CHIPS, O: BJ_START_CHIPS },
        bets: { X: 100, O: 100 },
        betPlaced: { X: false, O: false },
        dealer: [],
        dealerRevealed: false,
        hands: { X: [], O: [] },
        activeHandIdx: { X: 0, O: 0 },
        insuranceBet: { X: 0, O: 0 },
        insuranceAsked: { X: false, O: false },
        lastMsg: `Mano 1/${BJ_MAX_ROUNDS} • Scegli la puntata e distribuisci le carte!`
    };
    return { currentPlayer: 'X', pub: buildBlackjackPub(secret), secret };
}

function resolveBjDealerServer(sec) {
    sec.dealerRevealed = true;
    const anyAlive = ['X', 'O'].some(sym => (sec.hands[sym] || []).some(h => !evalBjHandServer(h.cards).isBust));
    if (anyAlive) {
        while (evalBjHandServer(sec.dealer).total < 17) {
            sec.dealer.push(drawBjShoe(sec));
        }
    }
    const dEval = evalBjHandServer(sec.dealer);
    const notes = [];
    ['X', 'O'].forEach(sym => {
        if (sec.insuranceBet[sym] > 0 && dEval.isNatural) {
            sec.chips[sym] += sec.insuranceBet[sym] * 3;
            notes.push(`🛡️ ${sym} vince Assicurazione!`);
        }
        (sec.hands[sym] || []).forEach(h => {
            const pEval = evalBjHandServer(h.cards);
            if (pEval.isBust) {
                h.result = `-${h.bet}`;
            } else if (pEval.isNatural && !dEval.isNatural) {
                const win = Math.floor(h.bet * 1.5);
                sec.chips[sym] += h.bet + win;
                h.result = `+${win} (BJ 3:2!)`;
            } else if (dEval.isNatural && !pEval.isNatural) {
                h.result = `-${h.bet}`;
            } else if (dEval.isBust || pEval.total > dEval.total) {
                sec.chips[sym] += h.bet * 2;
                h.result = `+${h.bet}`;
            } else if (pEval.total === dEval.total) {
                sec.chips[sym] += h.bet;
                h.result = 'Push (Pari)';
            } else {
                h.result = `-${h.bet}`;
            }
        });
    });
    sec.phase = 'result';
    sec.lastMsg = `Banco: ${dEval.total}${dEval.isBust ? ' (SBALLATO!)' : (dEval.isNatural ? ' (BLACKJACK!)' : '')}${notes.length ? ' • ' + notes.join(' ') : ''}`;
    return 'X';
}

// =========================================================================
// 10. MASTERMIND DUELLO SERVER HELPERS (Hidden Crypto 4-Peg Secret Codes!)
// =========================================================================
function genMastermindSecretServer(numColors = 6, noDup = false) {
    if (noDup) {
        const pool = cryptoShuffle(Array.from({ length: numColors }, (_, i) => i));
        return pool.slice(0, 4);
    }
    return [
        crypto.randomInt(0, numColors),
        crypto.randomInt(0, numColors),
        crypto.randomInt(0, numColors),
        crypto.randomInt(0, numColors)
    ];
}

function evalMastermindGuessServer(secret, guess) {
    let exact = 0, partial = 0;
    const sRem = [0, 0, 0, 0, 0, 0, 0, 0];
    const gRem = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
        if (guess[i] === secret[i]) exact++;
        else {
            if (secret[i] >= 0 && secret[i] < 8) sRem[secret[i]]++;
            if (guess[i] >= 0 && guess[i] < 8) gRem[guess[i]]++;
        }
    }
    for (let c = 0; c < 8; c++) partial += Math.min(sRem[c], gRem[c]);
    return { exact, partial };
}

function buildMastermindPub(sec, reveal = false) {
    const phase = sec.phase || 'battle';
    return {
        phase,
        codeReady: sec.codeReady || { X: phase === 'battle', O: phase === 'battle' },
        secureOnline: true,
        numColors: sec.numColors,
        noDup: sec.noDup,
        maxAttempts: sec.maxAttempts,
        starter: sec.starter,
        attempts: sec.attempts,
        crackedBy: sec.crackedBy,
        lastChance: sec.lastChance,
        lastMsg: sec.lastMsg || '',
        revealedCodes: reveal ? sec.codes : null
    };
}

function initMastermindServerState(rules = {}, starter = 'X') {
    const numColors = rules.super8 ? 8 : 6;
    const noDup = !!rules.nodup;
    const secret = {
        phase: 'setup',
        codeReady: { X: false, O: false },
        numColors,
        noDup,
        maxAttempts: 8,
        starter,
        codes: {
            X: null,
            O: null
        },
        attempts: { X: [], O: [] },
        crackedBy: { X: null, O: null },
        lastChance: false,
        lastMsg: 'Scegli il tuo codice segreto di 4 gemme che l\'avversario dovrà indovinare!'
    };
    return { currentPlayer: starter, pub: buildMastermindPub(secret, false), secret };
}

function clampElo(val) {
    return Math.max(100, Math.min(5000, Math.round(Number(val) || 1200)));
}

async function settleOnlineEloForRoom(code) {
    return await db.runTransaction(async (tx) => {
        const rSnap = await tx.get(roomRef(code));
        if (!rSnap.exists) return null;
        const room = rSnap.data();
        if (room.status !== 'finished') return null;

        const round = Number(room.rematchCount || 0);
        if (room.eloSettledRound === round) return null;

        const winner = room.winner;
        if (!['X', 'O', 'D'].includes(winner)) return null;
        if (room.players?.P3 || room.players?.P4) return null;

        const uidX = room.players?.X?.uid;
        const uidO = room.players?.O?.uid;
        if (!uidX || !uidO || uidX === uidO) return null;

        const gameType = String(room.gameType || 'tris');
        const userRefX = db.doc(`artifacts/${APP_ID}/public/data/users/${uidX}`);
        const userRefO = db.doc(`artifacts/${APP_ID}/public/data/users/${uidO}`);
        const [uSnapX, uSnapO] = await Promise.all([tx.get(userRefX), tx.get(userRefO)]);

        const uDataX = uSnapX.exists ? (uSnapX.data() || {}) : {};
        const uDataO = uSnapO.exists ? (uSnapO.data() || {}) : {};

        const mapX = (uDataX.onlineEloByGame && typeof uDataX.onlineEloByGame === 'object') ? { ...uDataX.onlineEloByGame } : {};
        const mapO = (uDataO.onlineEloByGame && typeof uDataO.onlineEloByGame === 'object') ? { ...uDataO.onlineEloByGame } : {};

        const curX = typeof mapX[gameType] === 'number' ? clampElo(mapX[gameType]) : 1200;
        const curO = typeof mapO[gameType] === 'number' ? clampElo(mapO[gameType]) : 1200;

        const expX = 1 / (1 + Math.pow(10, (curO - curX) / 400));
        const scoreX = winner === 'X' ? 1 : (winner === 'D' ? 0.5 : 0);
        const newX = clampElo(curX + 32 * (scoreX - expX));
        const newO = clampElo(curO + 32 * ((1 - scoreX) - (1 - expX)));

        mapX[gameType] = newX;
        mapO[gameType] = newO;

        const maxElo = (m) => Math.max(0, ...Object.values(m).map(v => Number(v) || 0));
        const patchUser = (uSnap, uData, uid, map, won) => {
            const patch = {
                onlineEloByGame: map,
                onlineElo: maxElo(map),
                onlineWins: Math.max(0, Math.min(1000000, (Number(uData.onlineWins) || 0) + (won ? 1 : 0)))
            };
            if (!uSnap.exists) {
                patch.name = `Player-${String(uid).slice(0, 4).toUpperCase()}`;
                patch.elo = 0;
                patch.wins = 0;
                patch.stats = {};
            }
            return patch;
        };

        tx.set(userRefX, patchUser(uSnapX, uDataX, uidX, mapX, winner === 'X'), { merge: true });
        tx.set(userRefO, patchUser(uSnapO, uDataO, uidO, mapO, winner === 'O'), { merge: true });

        const eloDelta = { X: newX - curX, O: newO - curO };
        tx.update(roomRef(code), { eloSettledRound: round, eloDelta });
        return { gameType, elo: { X: newX, O: newO }, delta: eloDelta };
    });
}

// =========================================================================
// MAIN CALLABLE CLOUD FUNCTION: onlineAction
// =========================================================================
export const onlineAction = onCall({ region: 'europe-west1', cors: true, maxInstances: 40, concurrency: 80 }, async (request) => {
    const result = await handleOnlineAction(request);
    const body = request.data || {};
    const action = String(body.action || '');
    const code = String(body.code || '').trim().toUpperCase();
    if (code && /^[A-Z0-9]{3,16}$/.test(code) && action !== 'createRoom' && action !== 'rematch') {
        try {
            const settled = await settleOnlineEloForRoom(code);
            if (settled && result && typeof result === 'object') {
                result.onlineElo = settled;
            }
        } catch (err) {
            console.error('settleOnlineEloForRoom error:', err);
        }
    }
    return result;
});

async function handleOnlineAction(request) {
    if (!request.auth || !request.auth.uid) {
        throw new HttpsError('unauthenticated', 'Devi essere autenticato per giocare online.');
    }
    const uid = request.auth.uid;
    const body = request.data || {};
    const action = String(body.action || '');
    const now = Date.now();

    // ---------------------------------------------------------------------
    // ACTION 1: CREATE ROOM (Server-side secret generation!)
    // ---------------------------------------------------------------------
    if (action === 'createRoom') {
        const gameType = String(body.gameType || 'tris');
        if (!ALLOWED_GAMES.has(gameType)) throw new HttpsError('invalid-argument', 'Gioco non valido.');
        const creatorSym = (gameType === 'game2048') ? 'X' : (body.creatorSym === 'O' ? 'O' : 'X');
        const otherSym = creatorSym === 'X' ? 'O' : 'X';
        const isPublic = !!body.isPublic;
        const rules = (body.rules && typeof body.rules === 'object') ? body.rules : {};
        const memSize = body.memSize === 24 ? 24 : 16;
        const elo = Math.max(0, Math.min(5000, Number(body.elo) || 0));

        const code = genRoomCode();
        let currentPlayer = 'X';
        let pubDoc = null;
        let secretData = null;
        let creatorPrivate = null;

        if (gameType === 'tris') {
            const tp = body.trisPayload || {};
            pubDoc = {
                gameType: 'tris',
                board: String(tp.board || '[]'),
                mainBoard: String(tp.mainBoard || '[]'),
                moveQueues: String(tp.moveQueues || '{"X":[],"O":[]}'),
                mysteryCells: String(tp.mysteryCells || '[]'),
                totalMoves: Number(tp.totalMoves) || 0,
                activeMainGrid: Number.isInteger(tp.activeMainGrid) ? tp.activeMainGrid : -1,
                lastMoveCell: null,
                currentPlayer: 'X',
                players: { [creatorSym]: { uid, elo }, [otherSym]: null },
                status: 'waiting',
                isPublic,
                rematch: { X: false, O: false },
                rematchCount: 0,
                moveSeq: 0,
                heartbeats: { [creatorSym]: now },
                lastMoveAt: now,
                messages: [],
                rules
            };
        } else {
            let stateObj = null;
            if (gameType === 'backgammon') {
                const bg = initBackgammonServerState();
                currentPlayer = bg.currentPlayer;
                stateObj = bg.state;
            } else if (gameType === 'yahtzee') {
                const yh = initYahtzeeServerState();
                currentPlayer = yh.currentPlayer;
                stateObj = yh.state;
            } else if (gameType === 'domino') {
                const dm = dealDominoServerRound({ X: 0, O: 0 }, 1);
                currentPlayer = dm.currentPlayer;
                stateObj = dm.pub;
                secretData = { gameType: 'domino', ...dm.secret };
                creatorPrivate = { gameType: 'domino', hand: dm.secret.hands[creatorSym] };
            } else if (gameType === 'memory') {
                const mm = initMemoryServerState(memSize);
                currentPlayer = mm.currentPlayer;
                stateObj = mm.pub;
                secretData = { gameType: 'memory', total: mm.pub.total, pairCount: mm.pub.pairCount, deck: mm.secret.deck, scores: { X: 0, O: 0 }, moves: 0, openIndices: [] };
            } else if (gameType === 'battleship') {
                const bs = initBattleshipServerState(rules);
                currentPlayer = bs.currentPlayer;
                stateObj = bs.pub;
                secretData = { gameType: 'battleship', ...bs.secret };
                creatorPrivate = { gameType: 'battleship', own: bs.secret.players[creatorSym] };
            } else if (gameType === 'briscola') {
                const br = initBriscolaServerState();
                currentPlayer = br.currentPlayer;
                stateObj = br.pub;
                secretData = { gameType: 'briscola', ...br.secret };
                creatorPrivate = { gameType: 'briscola', hand: br.secret.hands[creatorSym] };
            } else if (gameType === 'scopa') {
                const sc = dealScopaServerRound({ X: 0, O: 0 }, 1, 'X');
                currentPlayer = sc.currentPlayer;
                stateObj = sc.pub;
                secretData = { gameType: 'scopa', ...sc.secret };
                creatorPrivate = { gameType: 'scopa', hand: sc.secret.hands[creatorSym] };
            } else if (gameType === 'uno') {
                const un = initUnoServerState(body.unoPlayers);
                currentPlayer = un.currentPlayer;
                stateObj = un.pub;
                secretData = { gameType: 'uno', ...un.secret };
                creatorPrivate = { gameType: 'uno', hand: un.secret.hands[creatorSym] };
            } else if (gameType === 'blackjack') {
                const bj = initBlackjackServerState();
                currentPlayer = bj.currentPlayer;
                stateObj = bj.pub;
                secretData = { gameType: 'blackjack', ...bj.secret };
                creatorPrivate = { gameType: 'blackjack', hand: bj.secret.hands[creatorSym] || [] };
            } else if (gameType === 'mastermind') {
                const ms = initMastermindServerState(rules, 'X');
                currentPlayer = ms.currentPlayer;
                stateObj = ms.pub;
                secretData = { gameType: 'mastermind', ...ms.secret };
            }

            const unoPlayersCount = (gameType === 'uno' && Number(body.unoPlayers) === 4) ? 4 : (gameType === 'uno' ? 2 : undefined);
            const playersMap = unoPlayersCount === 4
                ? { X: null, O: null, P3: null, P4: null, [creatorSym]: { uid, elo } }
                : { [creatorSym]: { uid, elo }, [otherSym]: null };
            const rematchMap = unoPlayersCount === 4
                ? { X: false, O: false, P3: false, P4: false }
                : { X: false, O: false };

            const stateJson = stateObj ? JSON.stringify(stateObj) : String(body.stateJson || '{}');
            pubDoc = {
                gameType,
                ...(unoPlayersCount ? { unoPlayers: unoPlayersCount } : {}),
                stateJson,
                currentPlayer,
                scores2048: { X: 0, O: 0 },
                memSize,
                players: playersMap,
                status: 'waiting',
                isPublic,
                rematch: rematchMap,
                rematchCount: 0,
                moveSeq: 0,
                heartbeats: { [creatorSym]: now },
                lastMoveAt: now,
                messages: [],
                rules
            };
        }

        const ttlAt = expActive(now);
        pubDoc.expireAt = ttlAt;
        const batch = db.batch();
        batch.set(roomRef(code), pubDoc);
        if (secretData) batch.set(secretRef(code), { ...secretData, expireAt: ttlAt });
        if (creatorPrivate) batch.set(privateHandRef(code, uid), { ...creatorPrivate, expireAt: ttlAt });
        await batch.commit();
        return { ok: true, code, symbol: creatorSym, gameType };
    }

    // All remaining actions require a valid room code
    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{3,16}$/.test(code)) throw new HttpsError('invalid-argument', 'Codice stanza non valido.');

    // ---------------------------------------------------------------------
    // ACTION 2: JOIN ROOM (Atomic transaction + private hand provisioning + smooth reconnect)
    // ---------------------------------------------------------------------
    if (action === 'joinRoom') {
        const elo = Math.max(0, Math.min(5000, Number(body.elo) || 0));
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            if (!rSnap.exists) throw new HttpsError('not-found', 'Stanza inesistente o scaduta.');
            const data = rSnap.data();
            if (data.expireAt && typeof data.expireAt.toMillis === 'function' && data.expireAt.toMillis() < now) {
                throw new HttpsError('not-found', 'Stanza scaduta.');
            }
            const gType = data.gameType || 'tris';
            const existingSym = getPlayerSymbol(data, uid);
            if (existingSym) {
                if (data.status === 'finished') {
                    return {
                        ok: true,
                        finished: true,
                        code,
                        symbol: existingSym,
                        gameType: gType,
                        status: 'finished',
                        rules: data.rules || {},
                        memSize: data.memSize || 16,
                        reconnected: true
                    };
                }
                const sSnap = await tx.get(secretRef(code));
                const ttlAt = expActive(now);
                tx.update(roomRef(code), {
                    [`heartbeats.${existingSym}`]: now,
                    expireAt: ttlAt
                });
                if (sSnap.exists) {
                    const sec = sSnap.data();
                    if (gType === 'domino' && sec.hands) {
                        tx.set(privateHandRef(code, uid), { gameType: 'domino', hand: sec.hands[existingSym] || [], expireAt: ttlAt });
                    } else if (gType === 'battleship' && sec.players) {
                        tx.set(privateHandRef(code, uid), { gameType: 'battleship', own: sec.players[existingSym], expireAt: ttlAt });
                    } else if ((gType === 'briscola' || gType === 'scopa' || gType === 'uno' || gType === 'blackjack') && sec.hands) {
                        tx.set(privateHandRef(code, uid), { gameType: gType, hand: sec.hands[existingSym] || [], expireAt: ttlAt });
                    } else if (gType === 'mastermind' && sec.codes) {
                        const opp = existingSym === 'X' ? 'O' : 'X';
                        if (Array.isArray(sec.codes[opp])) {
                            tx.set(privateHandRef(code, uid), { gameType: 'mastermind', mySecret: sec.codes[opp], expireAt: ttlAt });
                        }
                    }
                }
                return {
                    ok: true,
                    code,
                    symbol: existingSym,
                    gameType: gType,
                    status: data.status,
                    rules: data.rules || {},
                    memSize: data.memSize || 16,
                    reconnected: true
                };
            }
            if (data.status !== 'waiting') throw new HttpsError('failed-precondition', 'Stanza già in gioco o terminata.');
            const seatOrder = Object.keys(data.players || { X: null, O: null });
            const orderedSeats = ['X', 'O', 'P3', 'P4'].filter(s => seatOrder.includes(s));
            const emptySym = orderedSeats.find(s => data.players[s] === null) || null;
            if (!emptySym) throw new HttpsError('failed-precondition', 'Stanza piena.');

            const remainingEmpty = orderedSeats.some(s => s !== emptySym && data.players[s] === null);
            const nextStatus = remainingEmpty ? 'waiting' : 'playing';

            const sSnap = await tx.get(secretRef(code));
            const ttlAt = expActive(now);
            tx.update(roomRef(code), {
                [`players.${emptySym}`]: { uid, elo },
                [`heartbeats.${emptySym}`]: now,
                status: nextStatus,
                lastMoveAt: now,
                expireAt: ttlAt
            });
            if (sSnap.exists) {
                const sec = sSnap.data();
                tx.set(secretRef(code), { ...sec, expireAt: ttlAt });
                if (gType === 'domino' && sec.hands) {
                    tx.set(privateHandRef(code, uid), { gameType: 'domino', hand: sec.hands[emptySym] || [], expireAt: ttlAt });
                } else if (gType === 'battleship' && sec.players) {
                    tx.set(privateHandRef(code, uid), { gameType: 'battleship', own: sec.players[emptySym], expireAt: ttlAt });
                } else if ((gType === 'briscola' || gType === 'scopa' || gType === 'uno' || gType === 'blackjack') && sec.hands) {
                    tx.set(privateHandRef(code, uid), { gameType: gType, hand: sec.hands[emptySym] || [], expireAt: ttlAt });
                }
            }
            return { ok: true, code, symbol: emptySym, gameType: gType, status: 'playing', rules: data.rules || {}, memSize: data.memSize || 16 };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 3: SERVER-SIDE CRYPTO DICE ROLL (Backgammon & Yahtzee)
    // ---------------------------------------------------------------------
    if (action === 'rollDice') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            if (!rSnap.exists) throw new HttpsError('not-found', 'Stanza non trovata.');
            const data = rSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym) throw new HttpsError('permission-denied', 'Non sei un giocatore di questa stanza.');
            if (data.status !== 'playing' || data.currentPlayer !== mySym) {
                throw new HttpsError('failed-precondition', 'Non è il tuo turno.');
            }
            const state = JSON.parse(data.stateJson || '{}');
            if (data.gameType === 'backgammon') {
                if (state.rolled) throw new HttpsError('failed-precondition', 'Dadi già lanciati in questo turno.');
                const d1 = crypto.randomInt(1, 7);
                const d2 = crypto.randomInt(1, 7);
                state.dice = [d1, d2];
                state.diceLeft = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
                state.rolled = true;
                state.lastDest = null;
                state.lastAction = d1 === d2 ? `🎲 ${mySym} lancia Doppio ${d1}! (4 mosse)` : `🎲 ${mySym} lancia ${d1} e ${d2}`;
                tx.update(roomRef(code), { stateJson: JSON.stringify(state), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, dice: state.dice, diceLeft: state.diceLeft };
            }
            if (data.gameType === 'yahtzee') {
                if ((state.rollsLeft || 0) <= 0) throw new HttpsError('failed-precondition', 'Nessun lancio rimasto.');
                const held = Array.isArray(state.held) ? state.held : [false, false, false, false, false];
                const dice = Array.isArray(state.dice) ? state.dice.slice() : [1, 2, 3, 4, 5];
                for (let i = 0; i < 5; i++) {
                    if (!held[i] || !state.hasRolled) dice[i] = crypto.randomInt(1, 7);
                }
                state.dice = dice;
                state.rollsLeft = (state.rollsLeft || 3) - 1;
                state.hasRolled = true;
                tx.update(roomRef(code), { stateJson: JSON.stringify(state), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, dice, rollsLeft: state.rollsLeft };
            }
            throw new HttpsError('invalid-argument', 'Gioco senza dadi.');
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 4: YAHTZEE HOLD & SCORE (Server-Authoritative!)
    // ---------------------------------------------------------------------
    if (action === 'yahtzeeHold' || action === 'yahtzeeScore') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            if (!rSnap.exists) throw new HttpsError('not-found', 'Stanza non trovata.');
            const data = rSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.currentPlayer !== mySym || data.gameType !== 'yahtzee') {
                throw new HttpsError('permission-denied', 'Azione non consentita.');
            }
            const state = JSON.parse(data.stateJson || '{}');
            if (!state.hasRolled) throw new HttpsError('failed-precondition', 'Lancia prima i dadi.');

            if (action === 'yahtzeeHold') {
                const idx = Number(body.idx);
                if (!Number.isInteger(idx) || idx < 0 || idx > 4 || state.rollsLeft <= 0) {
                    throw new HttpsError('invalid-argument', 'Dado non valido.');
                }
                state.held[idx] = !state.held[idx];
                tx.update(roomRef(code), { stateJson: JSON.stringify(state), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true };
            }

            const catId = String(body.catId || '');
            const card = state.scores[mySym];
            if (!isYhCategoryAllowed(catId, card, state.dice)) {
                throw new HttpsError('invalid-argument', 'Categoria non consentita dalle regole ufficiali.');
            }
            const earnedBonus = isYhRoll(state.dice) && card.yahtzee === 50;
            const pts = calcYhScore(catId, state.dice, card);
            if (earnedBonus) {
                state.yahtzeeBonus = state.yahtzeeBonus || { X: 0, O: 0 };
                state.yahtzeeBonus[mySym] = (state.yahtzeeBonus[mySym] || 0) + 100;
            }
            card[catId] = pts;
            state.lastScored = { sym: mySym, catId };

            const txTot = calcYhTotals(state.scores.X, state.yahtzeeBonus?.X || 0);
            const toTot = calcYhTotals(state.scores.O, state.yahtzeeBonus?.O || 0);
            const update = { [`heartbeats.${mySym}`]: now, lastMoveAt: now };

            if (txTot.filled >= 13 && toTot.filled >= 13) {
                let winner = 'D';
                if (txTot.total !== toTot.total) {
                    winner = data.rules?.inversa ? (txTot.total < toTot.total ? 'X' : 'O') : (txTot.total > toTot.total ? 'X' : 'O');
                }
                update.status = 'finished';
                update.winner = winner;
            } else {
                update.currentPlayer = mySym === 'X' ? 'O' : 'X';
                state.rollsLeft = 3;
                state.hasRolled = false;
                state.held = [false, false, false, false, false];
            }
            update.stateJson = JSON.stringify(state);
            tx.update(roomRef(code), update);
            return { ok: true, pts, earnedBonus };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 5: DOMINO DRAW / PLAY / PASS (Hidden Hands & Boneyard!)
    // ---------------------------------------------------------------------
    if (action === 'dominoDraw' || action === 'dominoPlay' || action === 'dominoPass') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza Domino non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.currentPlayer !== mySym || data.gameType !== 'domino') {
                throw new HttpsError('permission-denied', 'Non è il tuo turno.');
            }
            const pub = JSON.parse(data.stateJson || '{}');
            const myHand = sec.hands[mySym];
            const oppSym = mySym === 'X' ? 'O' : 'X';

            if (action === 'dominoDraw') {
                if (!sec.boneyard || sec.boneyard.length === 0) {
                    throw new HttpsError('failed-precondition', 'Pozzo vuoto.');
                }
                const drawn = sec.boneyard.pop();
                myHand.push(drawn);
                delete pub.lastRoundSummary;
                pub.handCounts = { X: sec.hands.X.length, O: sec.hands.O.length };
                pub.boneyardCount = sec.boneyard.length;
                pub.boneyard = new Array(sec.boneyard.length).fill([0, 0]);
                tx.set(secretRef(code), sec);
                tx.set(privateHandRef(code, uid), { gameType: 'domino', hand: myHand });
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, drawn };
            }

            if (action === 'dominoPass') {
                delete pub.lastRoundSummary;
                pub.passesInRow = (pub.passesInRow || 0) + 1;
                if (pub.passesInRow >= 2 && sec.boneyard.length === 0) {
                    const prevRound = pub.round || 1;
                    const handsSnap = {
                        X: (sec.hands.X || []).map(t => [t[0], t[1]]),
                        O: (sec.hands.O || []).map(t => [t[0], t[1]])
                    };
                    const sx = domHandPipSum(sec.hands.X);
                    const so = domHandPipSum(sec.hands.O);
                    let rw = null;
                    let bonusPts = 0;
                    if (sx !== so) {
                        rw = sx < so ? 'X' : 'O';
                        bonusPts = rw === 'X' ? so : sx;
                        pub.scores[rw] += bonusPts;
                        if (pub.scores[rw] >= DOM_TARGET) {
                            const winner = data.rules?.inversa ? (rw === 'X' ? 'O' : 'X') : rw;
                            pub.lastRoundSummary = {
                                id: `r${prevRound}-${now}`,
                                round: prevRound,
                                reason: 'blocked',
                                winner: rw,
                                bonusPts,
                                handsLeft: handsSnap,
                                scoresAfter: { ...pub.scores },
                                matchOver: true
                            };
                            tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, lastMoveAt: now });
                            return { ok: true, winner };
                        }
                    }
                    const next = dealDominoServerRound(pub.scores, prevRound + 1);
                    next.pub.lastRoundSummary = {
                        id: `r${prevRound}-${now}`,
                        round: prevRound,
                        reason: 'blocked',
                        winner: rw,
                        bonusPts,
                        handsLeft: handsSnap,
                        scoresAfter: { ...pub.scores },
                        matchOver: false
                    };
                    tx.set(secretRef(code), { gameType: 'domino', ...next.secret });
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'domino', hand: next.secret.hands.X });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'domino', hand: next.secret.hands.O });
                    tx.update(roomRef(code), { stateJson: JSON.stringify(next.pub), currentPlayer: next.currentPlayer, lastMoveAt: now });
                    return { ok: true, newRound: next.pub.round };
                }
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: oppSym, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true };
            }

            // dominoPlay
            const tileIdx = Number(body.tileIdx);
            const side = String(body.side || 'left');
            const turnMode = body.turnMode === 'perp' ? 'perp' : 'inline';
            if (!Number.isInteger(tileIdx) || tileIdx < 0 || tileIdx >= myHand.length) {
                throw new HttpsError('invalid-argument', 'Tessera non valida.');
            }
            if (!pub.root && pub.mustPlayIdx >= 0 && tileIdx !== pub.mustPlayIdx) {
                throw new HttpsError('invalid-argument', 'Devi aprire con il doppio più alto.');
            }
            const [a, b] = myHand[tileIdx];

            if (!pub.root) {
                pub.root = { a, b };
                pub.leftEnd = a; pub.rightEnd = b;
                pub.leftDir = 'W'; pub.rightDir = 'E';
                pub.lastArm = 'root';
                if (a === b && !pub.spinner) {
                    pub.spinner = { arm: 'root', idx: -1, val: a };
                    pub.upEnd = a; pub.downEnd = a;
                }
            } else if (side === 'left') {
                if (a !== pub.leftEnd && b !== pub.leftEnd) throw new HttpsError('invalid-argument', 'Tessera non compatibile con Testa.');
                const conn = pub.leftEnd, free = a === conn ? b : a;
                let dir = pub.leftDir;
                if (turnMode === 'perp' || pub.leftArm.length % 4 === 3) { dir = domNextPerpDir(dir, 1); pub.leftDir = dir; }
                pub.leftArm.push({ a: conn, b: free, dir });
                if (a === b && !pub.spinner) { pub.spinner = { arm: 'left', idx: pub.leftArm.length - 1, val: a }; pub.upEnd = a; pub.downEnd = a; }
                pub.leftEnd = free; pub.lastArm = 'left';
            } else if (side === 'right') {
                if (a !== pub.rightEnd && b !== pub.rightEnd) throw new HttpsError('invalid-argument', 'Tessera non compatibile con Coda.');
                const conn = pub.rightEnd, free = a === conn ? b : a;
                let dir = pub.rightDir;
                if (turnMode === 'perp' || pub.rightArm.length % 4 === 3) { dir = domNextPerpDir(dir, 1); pub.rightDir = dir; }
                pub.rightArm.push({ a: conn, b: free, dir });
                if (a === b && !pub.spinner) { pub.spinner = { arm: 'right', idx: pub.rightArm.length - 1, val: a }; pub.upEnd = a; pub.downEnd = a; }
                pub.rightEnd = free; pub.lastArm = 'right';
            } else if (side === 'up' || side === 'down') {
                if (!domIsSpinnerOpen(pub)) throw new HttpsError('invalid-argument', 'Spinner non ancora aperto.');
                const arm = side === 'up' ? pub.upArm : pub.downArm;
                const conn = arm.length > 0 ? (side === 'up' ? pub.upEnd : pub.downEnd) : pub.spinner.val;
                if (a !== conn && b !== conn) throw new HttpsError('invalid-argument', 'Tessera non compatibile con Spinner.');
                const free = a === conn ? b : a;
                let dir = side === 'up' ? (pub.upDir || 'N') : (pub.downDir || 'S');
                if (arm.length % 4 === 3) { dir = domNextPerpDir(dir, 1); if (side === 'up') pub.upDir = dir; else pub.downDir = dir; }
                arm.push({ a: conn, b: free, dir });
                if (side === 'up') pub.upEnd = free; else pub.downEnd = free;
                pub.lastArm = side;
            } else {
                throw new HttpsError('invalid-argument', 'Lato non valido.');
            }

            delete pub.lastRoundSummary;
            myHand.splice(tileIdx, 1);
            pub.passesInRow = 0;
            pub.mustPlayIdx = -1;
            pub.handCounts = { X: sec.hands.X.length, O: sec.hands.O.length };

            const openSum = domOpenEndsSum(pub);
            const scoredFive = (openSum > 0 && openSum % 5 === 0) ? openSum : 0;
            if (scoredFive > 0) {
                pub.scores[mySym] += scoredFive;
                if (myHand.length > 0 && pub.scores[mySym] >= DOM_TARGET) {
                    const winner = data.rules?.inversa ? oppSym : mySym;
                    tx.set(secretRef(code), sec);
                    tx.set(privateHandRef(code, uid), { gameType: 'domino', hand: myHand });
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, lastMoveAt: now });
                    return { ok: true, scored: scoredFive, winner };
                }
            }

            if (myHand.length === 0) {
                const prevRound = pub.round || 1;
                const handsSnap = {
                    X: (sec.hands.X || []).map(t => [t[0], t[1]]),
                    O: (sec.hands.O || []).map(t => [t[0], t[1]])
                };
                const remPts = domHandPipSum(sec.hands[oppSym]);
                pub.scores[mySym] += remPts;
                if (pub.scores[mySym] >= DOM_TARGET) {
                    const winner = data.rules?.inversa ? oppSym : mySym;
                    pub.lastRoundSummary = {
                        id: `r${prevRound}-${now}`,
                        round: prevRound,
                        reason: 'domino',
                        winner: mySym,
                        bonusPts: remPts,
                        playFivePts: scoredFive,
                        handsLeft: handsSnap,
                        scoresAfter: { ...pub.scores },
                        matchOver: true
                    };
                    tx.set(secretRef(code), sec);
                    tx.set(privateHandRef(code, uid), { gameType: 'domino', hand: myHand });
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, lastMoveAt: now });
                    return { ok: true, roundPts: remPts, winner };
                }
                const next = dealDominoServerRound(pub.scores, prevRound + 1);
                next.pub.lastRoundSummary = {
                    id: `r${prevRound}-${now}`,
                    round: prevRound,
                    reason: 'domino',
                    winner: mySym,
                    bonusPts: remPts,
                    playFivePts: scoredFive,
                    handsLeft: handsSnap,
                    scoresAfter: { ...pub.scores },
                    matchOver: false
                };
                tx.set(secretRef(code), { gameType: 'domino', ...next.secret });
                if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'domino', hand: next.secret.hands.X });
                if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'domino', hand: next.secret.hands.O });
                tx.update(roomRef(code), { stateJson: JSON.stringify(next.pub), currentPlayer: next.currentPlayer, lastMoveAt: now });
                return { ok: true, roundPts: remPts, newRound: next.pub.round };
            }

            tx.set(secretRef(code), sec);
            tx.set(privateHandRef(code, uid), { gameType: 'domino', hand: myHand });
            tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: oppSym, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
            return { ok: true, scored: scoredFive };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 6: MEMORY FLIP & RESOLVE (Hidden Deck Symbols!)
    // ---------------------------------------------------------------------
    if (action === 'memoryFlip' || action === 'memoryResolve') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza Memory non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.currentPlayer !== mySym || data.gameType !== 'memory') {
                throw new HttpsError('permission-denied', 'Non è il tuo turno.');
            }
            const oppSym = mySym === 'X' ? 'O' : 'X';

            if (action === 'memoryResolve') {
                if (!sec.openIndices || sec.openIndices.length !== 2) return { ok: true };
                const [i1, i2] = sec.openIndices;
                const c1 = sec.deck[i1], c2 = sec.deck[i2];
                let nextPlayer = mySym;
                let update = { [`heartbeats.${mySym}`]: now, lastMoveAt: now };

                if (c1.sym === c2.sym) {
                    c1.matchedBy = mySym; c2.matchedBy = mySym;
                    sec.scores[mySym]++;
                    if (data.rules?.shuffle) {
                        const hidden = sec.deck.map((c, idx2) => (!c.matchedBy && !c.flipped) ? idx2 : -1).filter(i => i !== -1);
                        if (hidden.length >= 2) {
                            const sh = cryptoShuffle(hidden);
                            const tmp = sec.deck[sh[0]]; sec.deck[sh[0]] = sec.deck[sh[1]]; sec.deck[sh[1]] = tmp;
                        }
                    }
                    if (sec.scores.X + sec.scores.O >= sec.pairCount) {
                        update.status = 'finished';
                        update.winner = sec.scores.X > sec.scores.O ? 'X' : (sec.scores.O > sec.scores.X ? 'O' : 'D');
                    }
                } else {
                    c1.flipped = false; c2.flipped = false;
                    nextPlayer = oppSym;
                }
                sec.openIndices = [];
                update.currentPlayer = nextPlayer;
                update.stateJson = JSON.stringify(sanitizeMemoryState(sec));
                tx.set(secretRef(code), sec);
                tx.update(roomRef(code), update);
                return { ok: true, matched: c1.sym === c2.sym };
            }

            const idx = Number(body.idx);
            if (!Number.isInteger(idx) || idx < 0 || idx >= sec.deck.length) {
                throw new HttpsError('invalid-argument', 'Carta non valida.');
            }
            if ((sec.openIndices || []).length >= 2) throw new HttpsError('failed-precondition', 'Attendi la chiusura delle 2 carte.');
            const card = sec.deck[idx];
            if (card.flipped || card.matchedBy) throw new HttpsError('invalid-argument', 'Carta già scoperta.');
            card.flipped = true;
            sec.openIndices = [...(sec.openIndices || []), idx];
            if (sec.openIndices.length === 2) sec.moves = (sec.moves || 0) + 1;
            const pub = sanitizeMemoryState(sec);
            tx.set(secretRef(code), sec);
            tx.update(roomRef(code), { stateJson: JSON.stringify(pub), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
            return { ok: true, openCount: sec.openIndices.length };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 7: BATTLESHIP SHOT / RADAR / DOUBLE (Hidden Enemy Fleet!)
    // ---------------------------------------------------------------------
    if (action === 'battleshipShot') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza Navale non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.currentPlayer !== mySym || data.gameType !== 'battleship') {
                throw new HttpsError('permission-denied', 'Non è il tuo turno.');
            }
            const r = Number(body.r), c = Number(body.c);
            const powerup = body.powerup || null;
            if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r > 7 || c < 0 || c > 7) {
                throw new HttpsError('invalid-argument', 'Coordinate non valide.');
            }
            const oppSym = mySym === 'X' ? 'O' : 'X';
            const target = sec.players[oppSym];
            const vortSet = new Set(sec.vortices || []);

            if (powerup === 'radar') {
                if (!data.rules?.powerups || (sec.powerups[mySym]?.radar || 0) <= 0) {
                    throw new HttpsError('failed-precondition', 'Radar non disponibile.');
                }
                sec.powerups[mySym].radar--;
                const pings = new Set(target.radarPings || []);
                let detected = 0;
                for (let dr = 0; dr <= 1; dr++) {
                    for (let dc = 0; dc <= 1; dc++) {
                        const nr = Math.min(7, r + dr), nc = Math.min(7, c + dc);
                        if (target.grid[nr][nc] !== -1 && target.shots[nr][nc] === null) {
                            pings.add(`${nr}-${nc}`);
                            detected++;
                        }
                    }
                }
                target.radarPings = [...pings];
                const pub = {
                    phase: 'battle', vortices: sec.vortices,
                    players: { X: sanitizeBsPlayer(sec.players.X, false), O: sanitizeBsPlayer(sec.players.O, false) },
                    powerups: sec.powerups, lastShotEffects: [], secureFleet: true
                };
                tx.set(secretRef(code), sec);
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, radarDetected: detected };
            }

            if (target.shots[r][c] !== null || vortSet.has(`${r}-${c}`)) {
                throw new HttpsError('invalid-argument', 'Cella già colpita o Vortice.');
            }
            const shotsToFire = [[r, c]];
            if (powerup === 'double' && data.rules?.powerups && (sec.powerups[mySym]?.double || 0) > 0) {
                sec.powerups[mySym].double--;
                const adj = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([nr, nc]) =>
                    nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && target.shots[nr][nc] === null && !vortSet.has(`${nr}-${nc}`)
                );
                if (adj.length > 0) shotsToFire.push(adj[crypto.randomInt(0, adj.length)]);
            }

            let anyHit = false;
            const sunkNames = [];
            const fx = [];
            shotsToFire.forEach(([sr, sc]) => {
                const sIdx = target.grid[sr][sc];
                if (sIdx === -1) {
                    target.shots[sr][sc] = 'miss';
                    fx.push({ r: sr, c: sc, kind: 'miss' });
                } else {
                    anyHit = true;
                    const ship = target.ships[sIdx];
                    ship.hits++;
                    target.shots[sr][sc] = 'hit';
                    if (ship.hits >= ship.size) {
                        ship.sunk = true;
                        ship.cells.forEach(([cr, cc]) => { target.shots[cr][cc] = 'sunk'; });
                        sunkNames.push(ship.name);
                        fx.push({ r: sr, c: sc, kind: 'sunk' });
                    } else {
                        fx.push({ r: sr, c: sc, kind: 'hit' });
                    }
                }
            });

            const allSunk = target.ships.every(s => s.sunk);
            const pub = {
                phase: 'battle', vortices: sec.vortices,
                players: { X: sanitizeBsPlayer(sec.players.X, allSunk), O: sanitizeBsPlayer(sec.players.O, allSunk) },
                powerups: sec.powerups, lastShotEffects: fx, secureFleet: true
            };
            const update = {
                stateJson: JSON.stringify(pub),
                currentPlayer: anyHit ? mySym : oppSym,
                [`heartbeats.${mySym}`]: now,
                lastMoveAt: now
            };
            if (allSunk) {
                update.status = 'finished';
                update.winner = mySym;
            }
            tx.set(secretRef(code), sec);
            if (data.players[oppSym]?.uid) {
                tx.set(privateHandRef(code, data.players[oppSym].uid), { gameType: 'battleship', own: target });
            }
            tx.update(roomRef(code), update);
            return { ok: true, anyHit, sunkNames, allSunk };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 7B: BRISCOLA PLAY & RESOLVE (Hidden Deck + Private Hands!)
    // ---------------------------------------------------------------------
    if (action === 'briscolaPlay' || action === 'briscolaResolve') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza Briscola non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.gameType !== 'briscola') {
                throw new HttpsError('permission-denied', 'Azione non consentita.');
            }
            const oppSym = mySym === 'X' ? 'O' : 'X';

            if (action === 'briscolaResolve') {
                if (!sec.resolving || (sec.table || []).length !== 2) return { ok: true, alreadyResolved: true };
                const [first, second] = sec.table;
                const winIdx = evalBriscolaTrickServer(first.card, second.card, sec.briscolaSuit);
                const winner = winIdx === 0 ? first.sym : second.sym;
                const loser = winner === 'X' ? 'O' : 'X';
                const trickPts = BRISCOLA_PTS[first.card.r] + BRISCOLA_PTS[second.card.r];
                sec.scores[winner] += trickPts;
                sec.takenCount[winner] = (sec.takenCount[winner] || 0) + 2;
                sec.table = [];
                sec.resolving = false;
                sec.trickWinner = null;

                let justDealt = false;
                if (sec.deck.length >= 2) {
                    sec.hands[winner].push(sec.deck.pop());
                    sec.hands[loser].push(sec.deck.pop());
                    justDealt = true;
                } else if (sec.deck.length === 1) {
                    sec.hands[winner].push(sec.deck.pop());
                    justDealt = true;
                }

                const pub = buildBriscolaPub(sec, { justDealt });
                const update = { stateJson: JSON.stringify(pub), currentPlayer: winner, [`heartbeats.${mySym}`]: now, lastMoveAt: now };

                if (sec.hands.X.length === 0 && sec.hands.O.length === 0) {
                    let matchWinner = 'D';
                    if (sec.scores.X !== sec.scores.O) {
                        matchWinner = data.rules?.inversa
                            ? (sec.scores.X < sec.scores.O ? 'X' : 'O')
                            : (sec.scores.X > sec.scores.O ? 'X' : 'O');
                    }
                    update.status = 'finished';
                    update.winner = matchWinner;
                }

                tx.set(secretRef(code), sec);
                if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'briscola', hand: sec.hands.X });
                if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'briscola', hand: sec.hands.O });
                tx.update(roomRef(code), update);
                return { ok: true, winner, trickPts };
            }

            // briscolaPlay
            if (data.currentPlayer !== mySym || sec.resolving) {
                throw new HttpsError('failed-precondition', 'Non è il tuo turno.');
            }
            const cardIdx = Number(body.cardIdx);
            const myHand = sec.hands[mySym] || [];
            if (!Number.isInteger(cardIdx) || cardIdx < 0 || cardIdx >= myHand.length) {
                throw new HttpsError('invalid-argument', 'Carta non valida.');
            }
            const card = myHand.splice(cardIdx, 1)[0];
            sec.table.push({ sym: mySym, card });

            let nextPlayer = oppSym;
            if (sec.table.length === 1) {
                sec.lastMsg = `${mySym} gioca ${itCardLabel(card)}`;
            } else {
                const [first, second] = sec.table;
                const winIdx = evalBriscolaTrickServer(first.card, second.card, sec.briscolaSuit);
                const winner = winIdx === 0 ? first.sym : second.sym;
                const trickPts = BRISCOLA_PTS[first.card.r] + BRISCOLA_PTS[second.card.r];
                sec.resolving = true;
                sec.trickWinner = winner;
                nextPlayer = winner;
                sec.lastMsg = trickPts > 0
                    ? `✨ ${winner} prende +${trickPts} pt (${itCardLabel(first.card)} + ${itCardLabel(second.card)})`
                    : `${winner} prende la mano (0 pt)`;
            }

            const pub = buildBriscolaPub(sec);
            tx.set(secretRef(code), sec);
            tx.set(privateHandRef(code, uid), { gameType: 'briscola', hand: myHand });
            tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: nextPlayer, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
            return { ok: true, resolving: !!sec.resolving, trickWinner: sec.trickWinner };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 7C: SCOPA PLAY (Mandatory Single Capture + Hidden Hands/Deck!)
    // ---------------------------------------------------------------------
    if (action === 'scopaPlay') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza Scopa non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.currentPlayer !== mySym || data.gameType !== 'scopa') {
                throw new HttpsError('permission-denied', 'Non è il tuo turno.');
            }
            const oppSym = mySym === 'X' ? 'O' : 'X';
            const myHand = sec.hands[mySym] || [];
            const cardIdx = Number(body.cardIdx);
            if (!Number.isInteger(cardIdx) || cardIdx < 0 || cardIdx >= myHand.length) {
                throw new HttpsError('invalid-argument', 'Carta non valida.');
            }

            const card = myHand[cardIdx];
            const legalCombos = getLegalScopaCapturesServer(card, sec.table);
            let chosenCombo = null;
            if (legalCombos.length > 0) {
                if (Array.isArray(body.comboIndices) && body.comboIndices.length > 0) {
                    const reqKey = body.comboIndices.map(Number).sort((a, b) => a - b).join(',');
                    chosenCombo = legalCombos.find(c => c.slice().sort((a, b) => a - b).join(',') === reqKey) || null;
                    if (!chosenCombo) throw new HttpsError('invalid-argument', 'Combinazione di presa non valida.');
                } else {
                    chosenCombo = legalCombos[0];
                }
            } else if (Array.isArray(body.comboIndices) && body.comboIndices.length > 0) {
                throw new HttpsError('invalid-argument', 'Nessuna presa legale disponibile.');
            }

            myHand.splice(cardIdx, 1);
            const isLastCardOfRound = sec.deck.length === 0 && sec.hands.X.length === 0 && sec.hands.O.length === 0;
            let scopaFlash = false, justDroppedIdx = -1, justDealt = false;

            if (chosenCombo) {
                const sortedDesc = chosenCombo.slice().sort((a, b) => b - a);
                const tableTaken = [];
                sortedDesc.forEach(ti => { tableTaken.push(sec.table.splice(ti, 1)[0]); });
                const taken = [card, ...tableTaken];
                sec.captured[mySym].push(...taken);
                sec.lastCapturer = mySym;
                const isScopaNow = sec.table.length === 0 && !isLastCardOfRound;
                sec.lastCapture = { mover: mySym, card, taken: tableTaken, isScopa: isScopaNow };
                if (isScopaNow) {
                    sec.scope[mySym] = (sec.scope[mySym] || 0) + 1;
                    scopaFlash = true;
                    sec.lastMsg = `🧹 SCOPA di ${mySym} con ${IT_RANK_NAME[card.r]} ${IT_SUIT_META[card.s].icon}!`;
                } else {
                    sec.lastMsg = `${mySym} prende ${taken.length} carte con ${IT_RANK_NAME[card.r]} ${IT_SUIT_META[card.s].icon}`;
                }
            } else {
                sec.table.push(card);
                justDroppedIdx = sec.table.length - 1;
                sec.lastMsg = `${mySym} cala ${IT_RANK_NAME[card.r]} ${IT_SUIT_META[card.s].icon}`;
            }

            if (sec.hands.X.length === 0 && sec.hands.O.length === 0) {
                if (sec.deck.length >= 6) {
                    sec.hands.X = [sec.deck.pop(), sec.deck.pop(), sec.deck.pop()];
                    sec.hands.O = [sec.deck.pop(), sec.deck.pop(), sec.deck.pop()];
                    justDealt = true;
                    const pub = buildScopaPub(sec, { scopaFlash, justDroppedIdx, lastMover: mySym, justDealt });
                    tx.set(secretRef(code), sec);
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'scopa', hand: sec.hands.X });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'scopa', hand: sec.hands.O });
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: oppSym, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                    return { ok: true, redealt: true, scopaFlash };
                }

                // Fine smazzata!
                if (sec.table.length > 0 && sec.lastCapturer) {
                    sec.captured[sec.lastCapturer].push(...sec.table);
                    sec.table = [];
                }
                const roundRes = scoreScopaRoundServer(sec.captured.X, sec.captured.O, sec.scope.X, sec.scope.O);
                sec.scores.X += roundRes.X;
                sec.scores.O += roundRes.O;
                const summary = `Smazzata ${sec.round}: X +${roundRes.X} / O +${roundRes.O} (${roundRes.details.join(' • ')})`;
                sec.lastMsg = summary;

                const reached = sec.scores.X >= SCOPA_TARGET || sec.scores.O >= SCOPA_TARGET;
                if (reached && sec.scores.X !== sec.scores.O) {
                    const winner = data.rules?.inversa
                        ? (sec.scores.X < sec.scores.O ? 'X' : 'O')
                        : (sec.scores.X > sec.scores.O ? 'X' : 'O');
                    const pub = buildScopaPub(sec);
                    tx.set(secretRef(code), sec);
                    tx.set(privateHandRef(code, uid), { gameType: 'scopa', hand: myHand });
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, lastMoveAt: now });
                    return { ok: true, winner, summary };
                }

                const nextStarter = sec.starter === 'X' ? 'O' : 'X';
                const next = dealScopaServerRound(sec.scores, (sec.round || 1) + 1, nextStarter, summary);
                tx.set(secretRef(code), { gameType: 'scopa', ...next.secret });
                if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'scopa', hand: next.secret.hands.X });
                if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'scopa', hand: next.secret.hands.O });
                tx.update(roomRef(code), { stateJson: JSON.stringify(next.pub), currentPlayer: next.currentPlayer, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, newRound: next.secret.round, summary };
            }

            const pub = buildScopaPub(sec, { scopaFlash, justDroppedIdx, lastMover: mySym });
            tx.set(secretRef(code), sec);
            tx.set(privateHandRef(code, uid), { gameType: 'scopa', hand: myHand });
            tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: oppSym, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
            return { ok: true, scopaFlash };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 7D: UNO NEON ACTION (108-Card Hidden Deck + Private Hands!)
    // ---------------------------------------------------------------------
    if (action === 'unoAction') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza UNO non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.currentPlayer !== mySym || data.gameType !== 'uno') {
                throw new HttpsError('permission-denied', 'Non è il tuo turno.');
            }
            const oppSym = mySym === 'X' ? 'O' : 'X';
            const sub = String(body.subAction || '');
            const myHand = sec.hands[mySym] || [];
            const top = sec.discard[sec.discard.length - 1];

            if (sub === 'callUno') {
                if (myHand.length > 2) throw new HttpsError('failed-precondition', 'Puoi gridare UNO solo con 1 o 2 carte.');
                sec.unoCalled[mySym] = true;
                sec.lastMsg = `🔔 ${mySym} dichiara UNO!`;
                const pub = buildUnoPub(sec, { lastEvent: 'uno' });
                tx.set(secretRef(code), sec);
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true };
            }

            if (sub === 'draw') {
                if (sec.drawnPlayableIdx >= 0 && sec.drawnPlayableBy === mySym) {
                    throw new HttpsError('failed-precondition', 'Hai già pescato: gioca la carta o passa.');
                }
                const drawn = drawUnoServer(sec, mySym, 1);
                sec.unoCalled[mySym] = false;
                if (drawn.length > 0 && canPlayUnoServer(drawn[0], top, sec.activeColor)) {
                    sec.drawnPlayableBy = mySym;
                    sec.drawnPlayableIdx = myHand.length - 1;
                    sec.lastMsg = `${mySym} pesca 1 carta dal mazzo...`;
                    const pub = buildUnoPub(sec);
                    tx.set(secretRef(code), sec);
                    tx.set(privateHandRef(code, uid), { gameType: 'uno', hand: myHand });
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                    return { ok: true, playableDrawn: true, drawnCard: drawn[0] };
                }
                sec.drawnPlayableBy = null;
                sec.drawnPlayableIdx = -1;
                sec.lastMsg = `${mySym} pesca 1 carta dal mazzo.`;
                const nextPlayer = nextUnoSeatServer(sec, mySym, 1);
                const pub = buildUnoPub(sec);
                tx.set(secretRef(code), sec);
                tx.set(privateHandRef(code, uid), { gameType: 'uno', hand: myHand });
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: nextPlayer, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, playableDrawn: false };
            }

            if (sub === 'pass') {
                if (sec.drawnPlayableIdx < 0 || sec.drawnPlayableBy !== mySym) {
                    throw new HttpsError('failed-precondition', 'Devi prima pescare una carta.');
                }
                sec.drawnPlayableBy = null;
                sec.drawnPlayableIdx = -1;
                sec.lastMsg = `${mySym} tiene la carta pescata e passa.`;
                const nextPlayer = nextUnoSeatServer(sec, mySym, 1);
                const pub = buildUnoPub(sec);
                tx.set(secretRef(code), sec);
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: nextPlayer, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true };
            }

            if (sub === 'play') {
                const cardIdx = Number(body.cardIdx);
                if (!Number.isInteger(cardIdx) || cardIdx < 0 || cardIdx >= myHand.length) {
                    throw new HttpsError('invalid-argument', 'Carta non valida.');
                }
                if (sec.drawnPlayableIdx >= 0 && sec.drawnPlayableBy === mySym && cardIdx !== sec.drawnPlayableIdx) {
                    throw new HttpsError('invalid-argument', 'Puoi giocare solo la carta appena pescata o passare.');
                }
                const card = myHand[cardIdx];
                if (!canPlayUnoServer(card, top, sec.activeColor)) {
                    throw new HttpsError('invalid-argument', 'Carta non compatibile col colore o valore attivo.');
                }
                const chosenColor = card.c === 'W'
                    ? (['R', 'B', 'G', 'Y'].includes(body.chosenColor) ? body.chosenColor : 'R')
                    : card.c;

                myHand.splice(cardIdx, 1);
                sec.discard.push(card);
                sec.activeColor = chosenColor;
                sec.drawnPlayableBy = null;
                sec.drawnPlayableIdx = -1;

                if (myHand.length === 0) {
                    sec.lastMsg = `🏆 ${mySym} chiude la mano a UNO Neon!`;
                    const winner = data.rules?.inversa ? oppSym : mySym;
                    const pub = buildUnoPub(sec, { justPlayed: true });
                    tx.set(secretRef(code), sec);
                    tx.set(privateHandRef(code, uid), { gameType: 'uno', hand: myHand });
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, lastMoveAt: now });
                    return { ok: true, winner };
                }

                let penaltyNote = '';
                if (myHand.length === 1 && !sec.unoCalled[mySym]) {
                    drawUnoServer(sec, mySym, 2);
                    penaltyNote = ' • ⚠️ Dimenticato UNO! (+2 carte)';
                }
                if (myHand.length > 1) sec.unoCalled[mySym] = false;

                const players = sec.players || ['X', 'O'];
                const next1 = nextUnoSeatServer(sec, mySym, 1);
                let steps = 1;
                let lastEvent = null;
                if (card.v === 'rev') {
                    if (players.length === 2) {
                        steps = 0;
                        sec.lastMsg = `${mySym} gioca ${unoCardLabelServer(card)}: turno extra!${penaltyNote}`;
                    } else {
                        sec.dir = -(sec.dir || 1);
                        sec.lastMsg = `${mySym} gioca ${unoCardLabelServer(card)} (cambio giro!)${penaltyNote}`;
                    }
                    lastEvent = 'rev';
                } else if (card.v === 'skip') {
                    steps = 2;
                    lastEvent = 'skip';
                    sec.lastMsg = `${mySym} salta ${next1}!${penaltyNote}`;
                } else if (card.v === '+2') {
                    drawUnoServer(sec, next1, 2);
                    sec.unoCalled[next1] = false;
                    steps = 2;
                    lastEvent = '+2';
                    sec.lastMsg = `${mySym} gioca +2! ${next1} pesca 2 carte e salta!${penaltyNote}`;
                } else if (card.v === '+4') {
                    drawUnoServer(sec, next1, 4);
                    sec.unoCalled[next1] = false;
                    steps = 2;
                    lastEvent = '+4';
                    sec.lastMsg = `${mySym} gioca +4 (${UNO_COLOR_NAMES[chosenColor]})! ${next1} pesca 4 e salta!${penaltyNote}`;
                } else if (card.v === 'wild') {
                    sec.lastMsg = `${mySym} cambia colore in ${UNO_COLOR_NAMES[chosenColor]}!${penaltyNote}`;
                } else {
                    sec.lastMsg = `${mySym} gioca ${unoCardLabelServer(card)}${penaltyNote}`;
                }

                const nextPlayer = nextUnoSeatServer(sec, mySym, steps);
                const pub = buildUnoPub(sec, { justPlayed: true, lastEvent });
                tx.set(secretRef(code), sec);
                for (const seat of players) {
                    if (data.players[seat]?.uid) {
                        tx.set(privateHandRef(code, data.players[seat].uid), { gameType: 'uno', hand: sec.hands[seat] });
                    }
                }
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: nextPlayer, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, nextPlayer, penalty: !!penaltyNote };
            }

            throw new HttpsError('invalid-argument', 'Sotto-azione UNO non valida.');
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 7E: BLACKJACK 21 ACTION (Hidden 6-Deck Shoe + Hidden Hole Card!)
    // ---------------------------------------------------------------------
    if (action === 'blackjackAction') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza Blackjack non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.gameType !== 'blackjack') {
                throw new HttpsError('permission-denied', 'Azione non consentita.');
            }
            const sub = String(body.subAction || '');

            const syncBjPrivate = () => {
                if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'blackjack', hand: sec.hands.X || [] });
                if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'blackjack', hand: sec.hands.O || [] });
            };

            const advanceFromPlayer = (cp, extra = {}) => {
                const nextH = (sec.hands[cp] || []).findIndex(h => !h.done);
                if (nextH >= 0) {
                    sec.activeHandIdx[cp] = nextH;
                    return { nextPlayer: cp, extra };
                }
                if (cp === 'X') {
                    const evO = evalBjHandServer(sec.hands.O[0].cards);
                    if (evO.isNatural) {
                        sec.hands.O[0].done = true;
                        const np = resolveBjDealerServer(sec);
                        return { nextPlayer: np, extra: { ...extra, justRevealed: true } };
                    }
                    sec.lastMsg = 'Tocca al Giocatore O!';
                    return { nextPlayer: 'O', extra };
                }
                const np = resolveBjDealerServer(sec);
                return { nextPlayer: np, extra: { ...extra, justRevealed: true } };
            };

            if (sub === 'bet') {
                if (sec.phase !== 'bet' || data.currentPlayer !== mySym) {
                    throw new HttpsError('failed-precondition', 'Non è il tuo turno di puntata.');
                }
                const rawAmt = Number(body.amount) || sec.bets[mySym] || 100;
                const bet = Math.max(50, Math.min(sec.chips[mySym], Math.round(rawAmt)));
                if (bet <= 0 || sec.chips[mySym] < 50) throw new HttpsError('failed-precondition', 'Fiches insufficienti.');
                sec.bets[mySym] = bet;
                sec.betPlaced[mySym] = true;

                if (!sec.betPlaced.O) {
                    sec.lastMsg = `X punta ${sec.bets.X}. Ora punta O!`;
                    const pub = buildBlackjackPub(sec);
                    tx.set(secretRef(code), sec);
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: 'O', [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                    return { ok: true, dealt: false };
                }

                // Entrambi hanno puntato: distribuisci dalla scarpa segreta!
                ['X', 'O'].forEach(sym => {
                    const b = Math.min(sec.bets[sym], sec.chips[sym]);
                    sec.chips[sym] -= b;
                    sec.hands[sym] = [{
                        cards: [drawBjShoe(sec), drawBjShoe(sec)],
                        bet: b,
                        done: false,
                        doubled: false,
                        result: ''
                    }];
                    sec.activeHandIdx[sym] = 0;
                    sec.insuranceBet[sym] = 0;
                    sec.insuranceAsked[sym] = false;
                });
                sec.dealer = [drawBjShoe(sec), drawBjShoe(sec)];
                sec.dealerRevealed = false;
                sec.phase = 'play';

                let nextPlayer = 'X';
                let extra = { justDealtRound: true };
                const evX = evalBjHandServer(sec.hands.X[0].cards);
                if (evX.isNatural) {
                    sec.hands.X[0].done = true;
                    const adv = advanceFromPlayer('X', extra);
                    nextPlayer = adv.nextPlayer;
                    extra = adv.extra;
                } else {
                    sec.lastMsg = sec.dealer[0].r === 'A'
                        ? 'Banco mostra Asso! Puoi attivare Assicurazione (2:1) o giocare.'
                        : `Mano ${sec.round}/${sec.maxRounds}: tocca a X!`;
                }

                const pub = buildBlackjackPub(sec, extra);
                tx.set(secretRef(code), sec);
                syncBjPrivate();
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: nextPlayer, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, dealt: true };
            }

            if (sub === 'nextRound') {
                if (sec.phase !== 'result') return { ok: true };
                const bankrupt = sec.chips.X < 50 || sec.chips.O < 50;
                if (sec.round >= sec.maxRounds || bankrupt) {
                    let winner = 'D';
                    if (sec.chips.X !== sec.chips.O) {
                        winner = data.rules?.inversa
                            ? (sec.chips.X < sec.chips.O ? 'X' : 'O')
                            : (sec.chips.X > sec.chips.O ? 'X' : 'O');
                    }
                    const pub = buildBlackjackPub(sec);
                    tx.set(secretRef(code), sec);
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, lastMoveAt: now });
                    return { ok: true, finished: true, winner };
                }
                sec.round++;
                sec.phase = 'bet';
                sec.dealer = [];
                sec.dealerRevealed = false;
                sec.hands = { X: [], O: [] };
                sec.betPlaced = { X: false, O: false };
                sec.bets.X = Math.min(sec.bets.X, sec.chips.X);
                sec.bets.O = Math.min(sec.bets.O, sec.chips.O);
                sec.lastMsg = `Mano ${sec.round}/${sec.maxRounds} • Scegli la puntata!`;
                const pub = buildBlackjackPub(sec);
                tx.set(secretRef(code), sec);
                syncBjPrivate();
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: 'X', [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true, round: sec.round };
            }

            // Play actions: insure, hit, stand, double, split
            if (sec.phase !== 'play' || data.currentPlayer !== mySym) {
                throw new HttpsError('failed-precondition', 'Non è il tuo turno.');
            }
            const hIdx = sec.activeHandIdx[mySym] || 0;
            const h = (sec.hands[mySym] || [])[hIdx];
            if (!h || h.done) throw new HttpsError('failed-precondition', 'Mano già conclusa.');

            if (sub === 'insure') {
                const cost = Math.floor(h.bet / 2);
                if (sec.dealer[0]?.r !== 'A' || sec.insuranceAsked[mySym] || sec.chips[mySym] < cost) {
                    throw new HttpsError('failed-precondition', 'Assicurazione non disponibile.');
                }
                sec.chips[mySym] -= cost;
                sec.insuranceBet[mySym] = cost;
                sec.insuranceAsked[mySym] = true;
                sec.lastMsg = `🛡️ ${mySym} attiva Assicurazione (${cost} fiches).`;
                const pub = buildBlackjackPub(sec);
                tx.set(secretRef(code), sec);
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                return { ok: true };
            }

            sec.insuranceAsked[mySym] = true;
            let nextPlayer = mySym;
            let extra = {};

            if (sub === 'hit') {
                h.cards.push(drawBjShoe(sec));
                extra.justHitKey = `${mySym}-${hIdx}`;
                const ev = evalBjHandServer(h.cards);
                if (ev.isBust) {
                    h.done = true;
                    h.result = 'Sballato!';
                    sec.lastMsg = `💥 ${mySym} sballa con ${ev.total}!`;
                    const adv = advanceFromPlayer(mySym, extra);
                    nextPlayer = adv.nextPlayer; extra = adv.extra;
                } else if (ev.total === 21) {
                    h.done = true;
                    sec.lastMsg = `✨ ${mySym} raggiunge 21!`;
                    const adv = advanceFromPlayer(mySym, extra);
                    nextPlayer = adv.nextPlayer; extra = adv.extra;
                } else {
                    sec.lastMsg = `${mySym} pesca carta → ${ev.total}`;
                }
            } else if (sub === 'stand') {
                h.done = true;
                const ev = evalBjHandServer(h.cards);
                sec.lastMsg = `${mySym} sta con ${ev.total}.`;
                const adv = advanceFromPlayer(mySym, extra);
                nextPlayer = adv.nextPlayer; extra = adv.extra;
            } else if (sub === 'double') {
                if (h.cards.length !== 2 || sec.chips[mySym] < h.bet) {
                    throw new HttpsError('failed-precondition', 'Raddoppio non consentito.');
                }
                sec.chips[mySym] -= h.bet;
                h.bet *= 2;
                h.doubled = true;
                h.cards.push(drawBjShoe(sec));
                h.done = true;
                extra.justHitKey = `${mySym}-${hIdx}`;
                const ev = evalBjHandServer(h.cards);
                if (ev.isBust) h.result = 'Sballato!';
                sec.lastMsg = `×2 ${mySym} raddoppia → ${ev.total}${ev.isBust ? ' (Sballato!)' : ''}`;
                const adv = advanceFromPlayer(mySym, extra);
                nextPlayer = adv.nextPlayer; extra = adv.extra;
            } else if (sub === 'split') {
                if (h.cards.length !== 2 || sec.hands[mySym].length !== 1 ||
                    bjPtVal(h.cards[0].r) !== bjPtVal(h.cards[1].r) || sec.chips[mySym] < h.bet) {
                    throw new HttpsError('failed-precondition', 'Divisione non consentita.');
                }
                sec.chips[mySym] -= h.bet;
                const c2 = h.cards.pop();
                h.cards.push(drawBjShoe(sec));
                sec.hands[mySym].push({
                    cards: [c2, drawBjShoe(sec)],
                    bet: h.bet,
                    done: false,
                    doubled: false,
                    result: ''
                });
                sec.lastMsg = `✂️ ${mySym} divide la coppia in 2 mani!`;
            } else {
                throw new HttpsError('invalid-argument', 'Azione Blackjack non valida.');
            }

            const pub = buildBlackjackPub(sec, extra);
            tx.set(secretRef(code), sec);
            syncBjPrivate();
            tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: nextPlayer, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
            return { ok: true, nextPlayer, phase: sec.phase };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 7F: MASTERMIND DUELLO SET SECRET CODE & GUESS
    // ---------------------------------------------------------------------
    if (action === 'mastermindSetCode') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza Mastermind non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.gameType !== 'mastermind') {
                throw new HttpsError('permission-denied', 'Azione non consentita.');
            }
            if ((sec.phase || 'battle') !== 'setup') {
                throw new HttpsError('failed-precondition', 'I codici segreti sono già stati confermati.');
            }
            const oppSym = mySym === 'X' ? 'O' : 'X';
            const rawSecret = Array.isArray(body.secret) ? body.secret.map(Number) : [];
            const numColors = sec.numColors || 6;
            if (rawSecret.length !== 4 || rawSecret.some(v => !Number.isInteger(v) || v < 0 || v >= numColors)) {
                throw new HttpsError('invalid-argument', 'Codice segreto non valido.');
            }
            if (sec.noDup && new Set(rawSecret).size !== 4) {
                throw new HttpsError('invalid-argument', 'Variante Senza Doppi attiva: scegli 4 colori diversi.');
            }

            sec.codes = sec.codes || { X: null, O: null };
            sec.codeReady = sec.codeReady || { X: false, O: false };
            sec.codes[oppSym] = rawSecret; // L'avversario dovrà indovinare il codice scelto da `mySym`!
            sec.codeReady[mySym] = true;

            const ttlAt = expActive(now);
            tx.set(privateHandRef(code, uid), { gameType: 'mastermind', mySecret: rawSecret, expireAt: ttlAt });

            let nextPlayer = sec.starter || 'X';
            if (sec.codeReady.X && sec.codeReady.O) {
                sec.phase = 'battle';
                sec.lastMsg = '🔐 Entrambi i codici sono impostati! Inizia la sfida!';
            } else {
                nextPlayer = oppSym;
                sec.lastMsg = `${mySym} ha impostato il suo codice segreto. In attesa di ${oppSym}...`;
            }

            const pub = buildMastermindPub(sec, false);
            tx.set(secretRef(code), { ...sec, expireAt: ttlAt });
            tx.update(roomRef(code), {
                stateJson: JSON.stringify(pub),
                currentPlayer: nextPlayer,
                moveSeq: (data.moveSeq || 0) + 1,
                [`heartbeats.${mySym}`]: now,
                lastMoveAt: now,
                expireAt: ttlAt
            });
            return { ok: true, phase: sec.phase, currentPlayer: nextPlayer };
        });
    }

    if (action === 'mastermindGuess') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            const sSnap = await tx.get(secretRef(code));
            if (!rSnap.exists || !sSnap.exists) throw new HttpsError('not-found', 'Stanza Mastermind non trovata.');
            const data = rSnap.data();
            const sec = sSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym || data.status !== 'playing' || data.currentPlayer !== mySym || data.gameType !== 'mastermind') {
                throw new HttpsError('permission-denied', 'Non è il tuo turno.');
            }
            if ((sec.phase || 'battle') !== 'battle' || !Array.isArray(sec.codes?.[mySym])) {
                throw new HttpsError('failed-precondition', 'Attendi che entrambi i giocatori scelgano il codice segreto.');
            }
            const oppSym = mySym === 'X' ? 'O' : 'X';
            const rawGuess = Array.isArray(body.guess) ? body.guess.map(Number) : [];
            const numColors = sec.numColors || 6;
            if (rawGuess.length !== 4 || rawGuess.some(v => !Number.isInteger(v) || v < 0 || v >= numColors)) {
                throw new HttpsError('invalid-argument', 'Tentativo non valido.');
            }
            if (sec.noDup && new Set(rawGuess).size !== 4) {
                throw new HttpsError('invalid-argument', 'Variante Senza Doppi attiva: i 4 colori devono essere diversi.');
            }

            const { exact, partial } = evalMastermindGuessServer(sec.codes[mySym], rawGuess);
            sec.attempts[mySym] = sec.attempts[mySym] || [];
            sec.attempts[mySym].push({ guess: rawGuess, exact, partial });
            const tryNum = sec.attempts[mySym].length;
            if (exact === 4) sec.crackedBy[mySym] = tryNum;

            const inv = !!data.rules?.inversa;
            const maxT = sec.maxAttempts || 8;
            const starter = sec.starter || 'X';
            const secondP = starter === 'X' ? 'O' : 'X';
            const nextSeq = (data.moveSeq || 0) + 1;

            const bestMetric = (arr) => (arr || []).reduce((m, a) => Math.max(m, a.exact * 10 + a.partial), 0);

            if (sec.lastChance) {
                const winner = sec.crackedBy[secondP] !== null
                    ? 'D'
                    : (inv ? secondP : starter);
                const pub = buildMastermindPub(sec, true);
                tx.set(secretRef(code), sec);
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, moveSeq: nextSeq, lastMoveAt: now, expireAt: expDone(now) });
                return { ok: true, finished: true, winner };
            }

            if (exact === 4) {
                if (mySym === starter && (sec.attempts[secondP]?.length || 0) < tryNum) {
                    sec.lastChance = true;
                    sec.lastMsg = `🚨 ${mySym} ha decifrato il codice! Ultimo tentativo di pareggio per ${secondP}!`;
                    const pub = buildMastermindPub(sec, false);
                    tx.set(secretRef(code), sec);
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: secondP, moveSeq: nextSeq, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
                    return { ok: true, lastChance: true, nextPlayer: secondP };
                } else {
                    const winner = inv ? oppSym : mySym;
                    const pub = buildMastermindPub(sec, true);
                    tx.set(secretRef(code), sec);
                    tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, moveSeq: nextSeq, lastMoveAt: now, expireAt: expDone(now) });
                    return { ok: true, finished: true, winner };
                }
            }

            if ((sec.attempts.X?.length || 0) >= maxT && (sec.attempts.O?.length || 0) >= maxT) {
                const bX = bestMetric(sec.attempts.X);
                const bO = bestMetric(sec.attempts.O);
                let winner = 'D';
                if (bX !== bO) winner = inv ? (bX < bO ? 'X' : 'O') : (bX > bO ? 'X' : 'O');
                const pub = buildMastermindPub(sec, true);
                tx.set(secretRef(code), sec);
                tx.update(roomRef(code), { stateJson: JSON.stringify(pub), status: 'finished', winner, moveSeq: nextSeq, lastMoveAt: now, expireAt: expDone(now) });
                return { ok: true, finished: true, winner };
            }

            const pub = buildMastermindPub(sec, false);
            tx.set(secretRef(code), sec);
            tx.update(roomRef(code), { stateJson: JSON.stringify(pub), currentPlayer: oppSym, moveSeq: nextSeq, [`heartbeats.${mySym}`]: now, lastMoveAt: now });
            return { ok: true, exact, partial, nextPlayer: oppSym };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 8: SUBMIT MOVE (Turn-enforced for Perfect-Info Games + Backgammon Steps + 2048)
    // ---------------------------------------------------------------------
    if (action === 'submitMove') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            if (!rSnap.exists) throw new HttpsError('not-found', 'Stanza non trovata.');
            const data = rSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym) throw new HttpsError('permission-denied', 'Non sei un giocatore di questa stanza.');
            if (data.status !== 'playing') throw new HttpsError('failed-precondition', 'Partita non attiva.');

            if (data.gameType === 'game2048') {
                const sc = Math.max(0, Math.min(100000000, Number(body.score) || 0));
                tx.update(roomRef(code), {
                    [`scores2048.${mySym}`]: sc,
                    [`heartbeats.${mySym}`]: now,
                    lastMoveAt: now
                });
                return { ok: true };
            }

            // Reject raw stateJson tampering on all server-authoritative secret-deck / dice games!
            const SECRET_ONLY_GAMES = new Set([
                'yahtzee', 'domino', 'memory', 'battleship',
                'briscola', 'scopa', 'uno', 'blackjack', 'mastermind'
            ]);
            if (SECRET_ONLY_GAMES.has(data.gameType)) {
                throw new HttpsError('permission-denied', 'Questo gioco accetta solo mosse validate lato server.');
            }

            // Enforces strict turn ownership on server!
            if (data.currentPlayer !== mySym) {
                throw new HttpsError('failed-precondition', 'Non è il tuo turno!');
            }
            const nextPlayer = body.nextPlayer === 'O' ? 'O' : 'X';

            if (data.gameType === 'tris' || !data.gameType) {
                const patch = {
                    board: String(body.board || data.board),
                    mainBoard: String(body.mainBoard || data.mainBoard),
                    activeMainGrid: Number.isInteger(body.activeMainGrid) ? body.activeMainGrid : -1,
                    currentPlayer: nextPlayer,
                    moveSeq: (data.moveSeq || 0) + 1,
                    [`heartbeats.${mySym}`]: now,
                    lastMoveAt: now
                };
                if (body.moveQueues !== undefined) patch.moveQueues = String(body.moveQueues);
                if (body.mysteryCells !== undefined) patch.mysteryCells = String(body.mysteryCells);
                if (body.totalMoves !== undefined) patch.totalMoves = Number(body.totalMoves) || 0;
                if (body.lastMoveCell !== undefined) patch.lastMoveCell = body.lastMoveCell;
                if (body.status === 'finished' && ['X', 'O', 'D'].includes(body.winner)) {
                    patch.status = 'finished';
                    patch.winner = body.winner;
                }
                tx.update(roomRef(code), patch);
                return { ok: true, moveSeq: patch.moveSeq };
            }

            // Backgammon: verify dice were rolled by the server (cannot forge dice!)
            if (data.gameType === 'backgammon') {
                const curSt = JSON.parse(data.stateJson || '{}');
                const nextSt = JSON.parse(String(body.stateJson || '{}'));
                if (!curSt.rolled) throw new HttpsError('failed-precondition', 'Devi prima lanciare i dadi dal server!');
                if (nextPlayer === mySym) {
                    // Still mid-turn: dice array MUST match server-rolled dice!
                    if (JSON.stringify(nextSt.dice) !== JSON.stringify(curSt.dice)) {
                        throw new HttpsError('permission-denied', 'Dadi non corrispondenti al lancio del server!');
                    }
                }
            }

            const nextSeq = (data.moveSeq || 0) + 1;
            const patch = {
                stateJson: String(body.stateJson || '{}'),
                currentPlayer: nextPlayer,
                moveSeq: nextSeq,
                [`heartbeats.${mySym}`]: now,
                lastMoveAt: now
            };
            if (body.status === 'finished' && ['X', 'O', 'D'].includes(body.winner)) {
                patch.status = 'finished';
                patch.winner = body.winner;
            }
            tx.update(roomRef(code), patch);
            return { ok: true, moveSeq: nextSeq };
        });
    }

    // ---------------------------------------------------------------------
    // ACTION 9: FINISH / SURRENDER / REMATCH
    // ---------------------------------------------------------------------
    if (action === 'finishMatch' || action === 'surrender' || action === 'rematch') {
        return await db.runTransaction(async (tx) => {
            const rSnap = await tx.get(roomRef(code));
            if (!rSnap.exists) throw new HttpsError('not-found', 'Stanza non trovata.');
            const data = rSnap.data();
            const mySym = getPlayerSymbol(data, uid);
            if (!mySym) throw new HttpsError('permission-denied', 'Non sei un giocatore di questa stanza.');
            const oppSym = mySym === 'X' ? 'O' : 'X';

            if (action === 'surrender') {
                if (data.status !== 'playing') return { ok: true };
                tx.update(roomRef(code), { status: 'finished', winner: oppSym, surrenderedBy: mySym, lastMoveAt: now, expireAt: expDone(now) });
                return { ok: true, winner: oppSym };
            }

            if (action === 'finishMatch') {
                if (data.status === 'finished') return { ok: true };
                const w = ['X', 'O', 'D'].includes(body.winner) ? body.winner : 'D';
                const patch = { status: 'finished', winner: w, lastMoveAt: now, expireAt: expDone(now) };
                const secretGames = new Set(['yahtzee', 'domino', 'memory', 'battleship', 'briscola', 'scopa', 'uno', 'blackjack', 'mastermind']);
                if (body.stateJson && data.gameType !== 'tris' && !secretGames.has(data.gameType)) {
                    patch.stateJson = String(body.stateJson);
                }
                tx.update(roomRef(code), patch);
                return { ok: true, winner: w };
            }

            // rematch
            const rem = { ...(data.rematch || {}), [mySym]: true };
            if (rem.X && rem.O) {
                const nextCount = (data.rematchCount || 0) + 1;
                const g = data.gameType || 'tris';
                const ttlAt = expActive(now);
                let patch = {
                    status: 'playing',
                    winner: null,
                    surrenderedBy: null,
                    rematch: { X: false, O: false },
                    rematchCount: nextCount,
                    moveSeq: 0,
                    lastMoveAt: now,
                    expireAt: ttlAt
                };
                if (g === 'tris') {
                    const tp = body.trisPayload || {};
                    patch = { ...patch, ...tp, currentPlayer: 'X' };
                } else if (g === 'backgammon') {
                    const bg = initBackgammonServerState();
                    patch.stateJson = JSON.stringify(bg.state);
                    patch.currentPlayer = bg.currentPlayer;
                } else if (g === 'yahtzee') {
                    const yh = initYahtzeeServerState();
                    patch.stateJson = JSON.stringify(yh.state);
                    patch.currentPlayer = yh.currentPlayer;
                } else if (g === 'domino') {
                    const dm = dealDominoServerRound({ X: 0, O: 0 }, 1);
                    patch.stateJson = JSON.stringify(dm.pub);
                    patch.currentPlayer = dm.currentPlayer;
                    tx.set(secretRef(code), { gameType: 'domino', ...dm.secret });
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'domino', hand: dm.secret.hands.X });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'domino', hand: dm.secret.hands.O });
                } else if (g === 'memory') {
                    const mm = initMemoryServerState(data.memSize || 16);
                    patch.stateJson = JSON.stringify(mm.pub);
                    patch.currentPlayer = mm.currentPlayer;
                    tx.set(secretRef(code), { gameType: 'memory', total: mm.pub.total, pairCount: mm.pub.pairCount, deck: mm.secret.deck, scores: { X: 0, O: 0 }, moves: 0, openIndices: [] });
                } else if (g === 'battleship') {
                    const bs = initBattleshipServerState(data.rules || {});
                    patch.stateJson = JSON.stringify(bs.pub);
                    patch.currentPlayer = bs.currentPlayer;
                    tx.set(secretRef(code), { gameType: 'battleship', ...bs.secret });
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'battleship', own: bs.secret.players.X });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'battleship', own: bs.secret.players.O });
                } else if (g === 'briscola') {
                    const br = initBriscolaServerState();
                    patch.stateJson = JSON.stringify(br.pub);
                    patch.currentPlayer = br.currentPlayer;
                    tx.set(secretRef(code), { gameType: 'briscola', ...br.secret });
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'briscola', hand: br.secret.hands.X });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'briscola', hand: br.secret.hands.O });
                } else if (g === 'scopa') {
                    const sc = dealScopaServerRound({ X: 0, O: 0 }, 1, 'X');
                    patch.stateJson = JSON.stringify(sc.pub);
                    patch.currentPlayer = sc.currentPlayer;
                    tx.set(secretRef(code), { gameType: 'scopa', ...sc.secret });
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'scopa', hand: sc.secret.hands.X });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'scopa', hand: sc.secret.hands.O });
                } else if (g === 'uno') {
                    const un = initUnoServerState();
                    patch.stateJson = JSON.stringify(un.pub);
                    patch.currentPlayer = un.currentPlayer;
                    tx.set(secretRef(code), { gameType: 'uno', ...un.secret });
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'uno', hand: un.secret.hands.X });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'uno', hand: un.secret.hands.O });
                } else if (g === 'blackjack') {
                    const bj = initBlackjackServerState();
                    patch.stateJson = JSON.stringify(bj.pub);
                    patch.currentPlayer = bj.currentPlayer;
                    tx.set(secretRef(code), { gameType: 'blackjack', ...bj.secret });
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'blackjack', hand: bj.secret.hands.X || [] });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'blackjack', hand: bj.secret.hands.O || [] });
                } else if (g === 'mastermind') {
                    const ms = initMastermindServerState(data.rules || {}, 'X');
                    patch.stateJson = JSON.stringify(ms.pub);
                    patch.currentPlayer = ms.currentPlayer;
                    tx.set(secretRef(code), { gameType: 'mastermind', ...ms.secret, expireAt: ttlAt });
                    if (data.players.X?.uid) tx.set(privateHandRef(code, data.players.X.uid), { gameType: 'mastermind', mySecret: null, expireAt: ttlAt });
                    if (data.players.O?.uid) tx.set(privateHandRef(code, data.players.O.uid), { gameType: 'mastermind', mySecret: null, expireAt: ttlAt });
                } else {
                    patch.stateJson = String(body.stateJson || '{}');
                    patch.currentPlayer = 'X';
                    patch.scores2048 = { X: 0, O: 0 };
                }
                tx.update(roomRef(code), patch);
                return { ok: true, started: true };
            } else {
                tx.update(roomRef(code), { [`rematch.${mySym}`]: true, lastMoveAt: now });
                return { ok: true, started: false };
            }
        });
    }

    throw new HttpsError('invalid-argument', `Azione sconosciuta: ${action}`);
}
