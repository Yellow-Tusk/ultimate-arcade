import test from 'node:test';
import assert from 'node:assert/strict';

const fakeEl = () => ({
    className: '',
    style: { setProperty() {}, removeProperty() {} },
    dataset: {},
    innerHTML: '',
    textContent: '',
    value: '',
    disabled: false,
    offsetWidth: 0,
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    append(...cs) { this.children.push(...cs); },
    replaceChildren(...cs) { this.children = [...cs]; },
    removeChild() {},
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getAttribute() { return null; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 320 }; },
    animate() { return { onfinish: null, oncancel: null, cancel() {} }; },
    classList: {
        _s: new Set(),
        add(...xs) { xs.forEach((x) => this._s.add(x)); },
        remove(...xs) { xs.forEach((x) => this._s.delete(x)); },
        toggle(x, force) {
            if (force === true) this._s.add(x);
            else if (force === false) this._s.delete(x);
            else if (this._s.has(x)) this._s.delete(x);
            else this._s.add(x);
        },
        contains(x) { return this._s.has(x); }
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    closest: () => null,
    getContext: () => ({
        clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
        stroke() {}, fill() {}, arc() {}, save() {}, restore() {}, translate() {}, rotate() {},
        scale() {}, fillText() {}, measureText: () => ({ width: 10 }), roundRect() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} })
    }),
    firstElementChild: null
});

if (typeof globalThis.localStorage === 'undefined') {
    const store = new Map();
    globalThis.localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
        clear: () => store.clear()
    };
}
if (typeof globalThis.sessionStorage === 'undefined') globalThis.sessionStorage = globalThis.localStorage;
if (typeof globalThis.matchMedia === 'undefined') globalThis.matchMedia = () => ({ matches: false });
if (typeof globalThis.requestAnimationFrame === 'undefined') globalThis.requestAnimationFrame = () => 1;
if (typeof globalThis.cancelAnimationFrame === 'undefined') globalThis.cancelAnimationFrame = () => {};

const turnInd = fakeEl();
const toastEl = fakeEl();
toastEl.classList.add('hidden');
const boardWrapEl = fakeEl();

const origGetById = globalThis.document?.getElementById;
if (typeof globalThis.document === 'undefined') {
    globalThis.document = {
        readyState: 'complete',
        body: fakeEl(),
        getElementById: (id) => {
            if (id === 'arc-turn-indicator') return turnInd;
            if (id === 'arc-toast-banner') return toastEl;
            if (id === 'arc-board-wrapper') return boardWrapEl;
            return fakeEl();
        },
        createElement: fakeEl,
        createElementNS: fakeEl,
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener() {},
        removeEventListener() {}
    };
}
if (typeof globalThis.window === 'undefined') {
    globalThis.window = {
        innerWidth: 390,
        innerHeight: 844,
        addEventListener() {},
        removeEventListener() {},
        matchMedia: globalThis.matchMedia
    };
}

const { ArcadeState, ALL_ARCADE_GAMES, getGame } = await import('../js/core/state.js');
const { setArcTurnUI, showArcToast } = await import('../js/core/arcade-engine.js');
const { ensureGameLoaded } = await import('../js/core/loader.js');
const { handleCheckersClick, executeCheckersMove, computeCheckersAIMove } = await import('../js/games/checkers.js');
const { computeChessAIMove, executeChessMove, getLegalChessMoves } = await import('../js/games/chess.js');
const { computeQuoridorAIMove, executeQuoridorAction } = await import('../js/games/quoridor.js');

test('All 29 arcade games init, render, updateHUD, serialize, and applyState cleanly for X and O start', async () => {
    for (const g of ALL_ARCADE_GAMES) {
        await ensureGameLoaded(g);
        const eng = getGame(g);
        assert.ok(eng, `Missing engine for ${g}`);
        for (const wantsO of [false, true]) {
            const isFlip = g === 'chess' || g === 'checkers' || g === 'quoridor';
            ArcadeState.currentGame = g;
            ArcadeState.isActive = true;
            ArcadeState.isThinking = false;
            ArcadeState.gameEndedHandled = false;
            ArcadeState.mode = 'pc';
            ArcadeState.diff = 'medium';
            ArcadeState.variants = {};
            ArcadeState.pcStartsFirst = wantsO;
            ArcadeState.mySymbol = (isFlip && wantsO) ? 'O' : 'X';
            ArcadeState.currentPlayer = 'X';
            if (eng.init) eng.init();
            if (eng.render) eng.render();
            if (eng.updateHUD) eng.updateHUD();
            if (eng.serialize && eng.applyState) {
                eng.applyState(eng.serialize());
            }
            clearTimeout(ArcadeState.aiTimeout);
            clearTimeout(ArcadeState.flipTimeout);
            clearTimeout(ArcadeState.timerTimeout);
            clearInterval(ArcadeState.raceInterval);
        }
    }
});

test('O-side Checkers triple-jump preserves lockedPiece across online echo and crowns cleanly', () => {
    const eng = getGame('checkers');
    ArcadeState.currentGame = 'checkers';
    ArcadeState.isActive = true;
    ArcadeState.isThinking = false;
    ArcadeState.mode = 'pc';
    ArcadeState.mySymbol = 'O';
    ArcadeState.currentPlayer = 'O';
    eng.init();

    const b = Array(8).fill(null).map(() => Array(8).fill(null));
    b[1][2] = { sym: 'O', king: false };
    b[2][3] = { sym: 'X', king: false };
    b[4][3] = { sym: 'X', king: false };
    b[6][1] = { sym: 'X', king: false };
    b[7][6] = { sym: 'X', king: false };
    ArcadeState.data.board = b;

    handleCheckersClick(1, 2);
    handleCheckersClick(3, 4);
    assert.deepEqual(ArcadeState.data.lockedPiece, [3, 4]);

    ArcadeState.mode = 'online';
    eng.applyState(eng.serialize());
    assert.deepEqual(ArcadeState.data.lockedPiece, [3, 4]);
    assert.equal(ArcadeState.data.validMoves.length, 1);

    handleCheckersClick(5, 2);
    assert.deepEqual(ArcadeState.data.lockedPiece, [5, 2]);

    handleCheckersClick(7, 0);
    assert.equal(ArcadeState.data.lockedPiece, null);
    assert.equal(ArcadeState.data.board[7][0]?.king, true);
    assert.equal(ArcadeState.currentPlayer, 'X');
    clearTimeout(ArcadeState.aiTimeout);
});

test('O-side Checkers AI-as-X executes forced double-jump, Chess & Quoridor AI-as-X open cleanly', () => {
    const chk = getGame('checkers');
    ArcadeState.currentGame = 'checkers';
    ArcadeState.isActive = true;
    ArcadeState.isThinking = false;
    ArcadeState.mode = 'pc';
    ArcadeState.mySymbol = 'O';
    ArcadeState.currentPlayer = 'X';
    chk.init();

    const b = Array(8).fill(null).map(() => Array(8).fill(null));
    b[6][1] = { sym: 'X', king: false };
    b[5][2] = { sym: 'O', king: false };
    b[3][2] = { sym: 'O', king: false };
    b[0][7] = { sym: 'O', king: false };
    ArcadeState.data.board = b;

    const mv1 = computeCheckersAIMove();
    assert.ok(mv1 && mv1.to[0] === 4 && mv1.to[1] === 3);
    executeCheckersMove(mv1);
    assert.deepEqual(ArcadeState.data.lockedPiece, [4, 3]);
    assert.equal(ArcadeState.isThinking, true);
    clearTimeout(ArcadeState.aiTimeout);

    const chs = getGame('chess');
    ArcadeState.currentGame = 'chess';
    ArcadeState.isActive = true;
    ArcadeState.isThinking = false;
    ArcadeState.mode = 'pc';
    ArcadeState.mySymbol = 'O';
    ArcadeState.currentPlayer = 'X';
    chs.init();
    const xm = computeChessAIMove('X', false);
    assert.ok(xm);
    executeChessMove(xm);
    assert.equal(ArcadeState.currentPlayer, 'O');
    assert.ok(getLegalChessMoves(ArcadeState.data, 'O').length >= 16);
    clearTimeout(ArcadeState.aiTimeout);

    const qr = getGame('quoridor');
    ArcadeState.currentGame = 'quoridor';
    ArcadeState.isActive = true;
    ArcadeState.isThinking = false;
    ArcadeState.mode = 'pc';
    ArcadeState.mySymbol = 'O';
    ArcadeState.currentPlayer = 'X';
    qr.init();
    const xa = computeQuoridorAIMove('X', false);
    assert.ok(xa);
    executeQuoridorAction(xa);
    assert.equal(ArcadeState.currentPlayer, 'O');
    clearTimeout(ArcadeState.aiTimeout);
});

test('setArcTurnUI respects mySymbol=O in PC mode and showArcToast filters commentary vs errors', () => {
    ArcadeState.mode = 'pc';
    ArcadeState.mySymbol = 'O';
    ArcadeState.currentPlayer = 'O';
    setArcTurnUI('O', 'player-o');
    assert.equal(turnInd.textContent, 'È il tuo turno');
    ArcadeState.currentPlayer = 'X';
    setArcTurnUI('X', 'player-x');
    assert.equal(turnInd.textContent, 'Turno avversario');

    // Note: arcade-engine resolves document.getElementById lazily; only assert when wired
    if (origGetById === undefined) {
        showArcToast('X gioca 7 di Coppe');
        assert.equal(toastEl.classList.contains('hidden'), true);
        showArcToast('⚠️ Parola non nel vocabolario!');
        assert.equal(toastEl.classList.contains('hidden'), false);
        clearTimeout(ArcadeState.toastTimeout);
    }
});
