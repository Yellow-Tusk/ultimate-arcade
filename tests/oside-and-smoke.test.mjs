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
const { setArcTurnUI, showArcToast, canArcadeHumanAct } = await import('../js/core/arcade-engine.js');
const { ensureGameLoaded } = await import('../js/core/loader.js');
const { handleCheckersClick, executeCheckersMove, computeCheckersAIMove } = await import('../js/games/checkers.js');
const { computeChessAIMove, executeChessMove, getLegalChessMoves } = await import('../js/games/chess.js');
const { computeQuoridorAIMove, executeQuoridorAction } = await import('../js/games/quoridor.js');
const { initMancala, renderMancala, handleMancalaClick, computeMancalaAIMove } = await import('../js/games/mancala.js');

test('All 33 arcade games init, render, updateHUD, serialize, and applyState cleanly for X and O start', async () => {
    for (const g of ALL_ARCADE_GAMES) {
        await ensureGameLoaded(g);
        const eng = getGame(g);
        assert.ok(eng, `Missing engine for ${g}`);
        for (const wantsO of [false, true]) {
            const isFlip = !['game2048', 'battleship', 'blackjack', 'sudoku', 'matrixkiller', 'crown', 'lexis', 'viper', 'spark', 'breaker', 'tetrix', 'clon', 'mines'].includes(g);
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

test('O-side Mancala flips board to O on bottom, AI starts and plays as X, human acts as O', () => {
    ArcadeState.currentGame = 'mancala';
    ArcadeState.isActive = true;
    ArcadeState.isThinking = false;
    ArcadeState.gameEndedHandled = false;
    ArcadeState.mode = 'pc';
    ArcadeState.diff = 'hard';
    ArcadeState.variants = {};
    ArcadeState.mySymbol = 'O';
    ArcadeState.pcStartsFirst = true;

    boardWrapEl.children = [];
    initMancala();
    assert.equal(ArcadeState.currentPlayer, 'X');
    assert.equal(canArcadeHumanAct(), false);

    boardWrapEl.children = [];
    renderMancala();
    const board = boardWrapEl.children[0];
    assert.ok(board);
    assert.equal(board.children[0].dataset.pit, '6');
    assert.equal(board.children[board.children.length - 1].dataset.pit, '13');
    // Verify opposite pit rows stay aligned (7<->5 .. 12<->0)
    assert.equal(board.children[1].dataset.pit, '7');
    assert.equal(board.children[2].dataset.pit, '5');
    assert.equal(board.children[11].dataset.pit, '12');
    assert.equal(board.children[12].dataset.pit, '0');

    // AI as X must choose from X_PITS (0..5) and pick the winning capture (pit 3 -> lands in empty 4, captures opp pit 8 = 12 seeds)
    ArcadeState.data.pits = [1, 0, 0, 1, 0, 0, 0, 0, 12, 0, 0, 0, 0, 0];
    const aiPit = computeMancalaAIMove('X');
    assert.equal(aiPit, 3, `Expected AI(X) to capture O's 12 seeds via pit 3, got ${aiPit}`);
    ArcadeState.diff = 'medium';
    const aiPitMed = computeMancalaAIMove('X');
    assert.ok(aiPitMed >= 0 && aiPitMed <= 5);
    assert.equal(aiPitMed, 3);

    // Extra turn + human turn as O
    ArcadeState.currentPlayer = 'O';
    ArcadeState.data.pits = [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0];
    ArcadeState.data.animating = false;
    ArcadeState.data.history = [];
    assert.equal(canArcadeHumanAct(), true);
    handleMancalaClick(2);
    assert.equal(ArcadeState.data.history.length, 0);
    assert.equal(ArcadeState.data.animating, false);
    handleMancalaClick(9);
    assert.equal(ArcadeState.data.history.length, 1);
    assert.equal(ArcadeState.data.animating, true);
    clearTimeout(ArcadeState.flipTimeout);
    clearTimeout(ArcadeState.aiTimeout);

    // Also verify default X-side mode still leaves AI on O_PITS (7..12)
    ArcadeState.mySymbol = 'X';
    ArcadeState.pcStartsFirst = false;
    ArcadeState.data.pits = [0, 0, 0, 0, 12, 0, 0, 1, 0, 0, 1, 0, 0, 0];
    ArcadeState.diff = 'hard';
    // pit 10 -> 11 (opp 1=0), pit 7 -> 8 (opp 4=12 -> capture 13!)
    assert.equal(computeMancalaAIMove('O'), 7);
});

test('ALL 20 arcade games with X/O selector obey global O-side rule (player=O second, AI=X first)', async () => {
    const xoGames = [
        'chess', 'checkers', 'quoridor', 'mancala',
        'connect4', 'othello', 'gomoku', 'hexon', 'quarto', 'dots',
        'memory', 'briscola', 'scopa', 'domino', 'uno', 'backgammon', 'yahtzee', 'mastermind',
        'trio', 'mill'
    ];
    for (const g of xoGames) {
        await ensureGameLoaded(g);
        const eng = getGame(g);
        assert.ok(eng, `Missing engine for ${g}`);
        ArcadeState.currentGame = g;
        ArcadeState.isActive = true;
        ArcadeState.isThinking = false;
        ArcadeState.gameEndedHandled = false;
        ArcadeState.mode = 'pc';
        ArcadeState.subMode = 'normal';
        ArcadeState.diff = 'medium';
        ArcadeState.variants = {};
        ArcadeState.mySymbol = 'O';
        ArcadeState.pcStartsFirst = true;
        ArcadeState.currentPlayer = 'X';
        if (eng.init) eng.init();
        if (eng.aiOpeningMove) eng.aiOpeningMove();
        else if (eng.scheduleAI) eng.scheduleAI();

        if (g === 'mastermind') {
            assert.equal(ArcadeState.data.starter, 'X', 'Mastermind starter must be AI X when user picks O');
            assert.equal(ArcadeState.data.phase, 'setup');
            assert.equal(ArcadeState.currentPlayer, 'O', 'Mastermind lets O pick secret first before AI X guesses');
        } else {
            assert.equal(ArcadeState.currentPlayer, 'X', `${g} must start with AI X when user picks O`);
            assert.equal(canArcadeHumanAct(), false, `${g} must block human O input during AI X opening turn`);
        }
        if (g === 'uno') {
            assert.deepEqual(ArcadeState.data.players, ['X', 'O', 'B2', 'B3'], 'UNO PC O-side must put player O second after X');
        }
        clearTimeout(ArcadeState.aiTimeout);
        clearTimeout(ArcadeState.flipTimeout);
        clearTimeout(ArcadeState.timerTimeout);
        clearInterval(ArcadeState.raceInterval);
    }

    // Verify AI-as-X move helpers return valid X moves in connect4, othello, gomoku, hexon
    const { computeC4AIMove } = await import('../js/games/connect4.js');
    const { computeOthelloAIMove } = await import('../js/games/othello.js');
    const { computeGomokuAIMove } = await import('../js/games/gomoku.js');
    const { computeHexonAIMove } = await import('../js/games/hexon.js');

    ArcadeState.mode = 'pc';
    ArcadeState.mySymbol = 'O';
    ArcadeState.pcStartsFirst = true;
    ArcadeState.currentPlayer = 'X';
    ArcadeState.diff = 'hard';

    ArcadeState.currentGame = 'connect4';
    getGame('connect4').init();
    const c4m = computeC4AIMove('X');
    assert.ok(c4m >= 0 && c4m <= 6, `connect4 AI(X) invalid col ${c4m}`);

    ArcadeState.currentGame = 'othello';
    getGame('othello').init();
    const othm = computeOthelloAIMove('X');
    assert.ok(othm && othm.flips.length > 0, 'othello AI(X) must find legal opening move');

    ArcadeState.currentGame = 'gomoku';
    getGame('gomoku').init();
    const gmkm = computeGomokuAIMove('X');
    assert.ok(gmkm && gmkm.length === 2, 'gomoku AI(X) must find legal opening move');

    ArcadeState.currentGame = 'hexon';
    getGame('hexon').init();
    const hexm = computeHexonAIMove('X');
    assert.ok(hexm && hexm.length === 2, 'hexon AI(X) must find legal opening move');
    clearTimeout(ArcadeState.aiTimeout);
    clearTimeout(ArcadeState.flipTimeout);
    clearTimeout(ArcadeState.timerTimeout);
});

test('New games TRIO, CLON, MILL, MINES core mechanics work cleanly', async () => {
    const { evalTrioTrick, getLegalTrioIndices, chooseTrioBestIdx } = await import('../js/games/trio.js');
    const { canPlaceOnTableau, canPlaceOnFoundation } = await import('../js/games/clon.js');
    const { isPartOfMill, getRemovableNodes, computeMillAIAction, initMill } = await import('../js/games/mill.js');
    const { generateMineBoard, revealMinesFlood, initMines } = await import('../js/games/mines.js');

    // TRIO: 3 beats 2 beats Ace; must follow lead suit
    assert.equal(evalTrioTrick({ s: 'D', r: 1 }, { s: 'D', r: 3 }), 1);
    assert.equal(evalTrioTrick({ s: 'D', r: 3 }, { s: 'C', r: 3 }), 0);
    assert.deepEqual(getLegalTrioIndices([{ s: 'C', r: 1 }, { s: 'D', r: 4 }, { s: 'S', r: 3 }], [{ card: { s: 'D', r: 7 } }]), [1]);
    assert.equal(chooseTrioBestIdx([{ s: 'C', r: 1 }, { s: 'D', r: 4 }], [{ card: { s: 'D', r: 7 } }], 'hard'), 1);

    // CLON: opposite color descending on tableau, same suit ascending on foundation
    assert.equal(canPlaceOnTableau({ s: 'H', r: 6 }, [{ s: 'S', r: 7, up: true }]), true);
    assert.equal(canPlaceOnTableau({ s: 'C', r: 6 }, [{ s: 'S', r: 7, up: true }]), false);
    assert.equal(canPlaceOnTableau({ s: 'S', r: 13 }, []), true);
    assert.equal(canPlaceOnTableau({ s: 'S', r: 12 }, []), false);
    assert.equal(canPlaceOnFoundation({ s: 'H', r: 1 }, []), true);
    assert.equal(canPlaceOnFoundation({ s: 'H', r: 2 }, [{ s: 'H', r: 1 }]), true);
    assert.equal(canPlaceOnFoundation({ s: 'D', r: 2 }, [{ s: 'H', r: 1 }]), false);

    // MILL: mill detection + protected capture + AI-as-X opening move
    ArcadeState.currentGame = 'mill';
    ArcadeState.mode = 'pc';
    ArcadeState.mySymbol = 'O';
    ArcadeState.currentPlayer = 'X';
    initMill();
    ArcadeState.data.board[0] = 'O';
    ArcadeState.data.board[1] = 'O';
    ArcadeState.data.board[2] = 'O';
    ArcadeState.data.board[8] = 'O';
    assert.equal(isPartOfMill(ArcadeState.data.board, 1, 'O'), true);
    assert.deepEqual(getRemovableNodes(ArcadeState.data.board, 'O'), [8]);
    const mmMove = computeMillAIAction('X');
    assert.ok(mmMove && mmMove.type === 'place' && typeof mmMove.to === 'number');

    // MINES: first click safe 3x3 + flood fill
    ArcadeState.currentGame = 'mines';
    ArcadeState.mode = 'solo';
    ArcadeState.diff = 'easy';
    initMines();
    const { mines, adj } = generateMineBoard(8, 8, 10, 4, 4);
    ArcadeState.data.mines = mines;
    ArcadeState.data.adj = adj;
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            assert.equal(mines[4 + dr][4 + dc], false, '3x3 around first click must be mine-free');
        }
    }
    const { hitMine, wave } = revealMinesFlood(4, 4);
    assert.equal(hitMine, null);
    assert.ok(wave.size >= 9, 'First safe tap must open at least its 3x3 zone');
    clearInterval(ArcadeState.raceInterval);
    clearTimeout(ArcadeState.aiTimeout);
    clearTimeout(ArcadeState.timerTimeout);
});
