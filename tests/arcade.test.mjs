import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Minimal browser globals so core/game ES modules can be imported in Node
if (typeof globalThis.localStorage === 'undefined') {
    const store = new Map();
    globalThis.localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
        clear: () => store.clear()
    };
}
if (typeof globalThis.window === 'undefined') {
    globalThis.window = globalThis;
}
if (typeof globalThis.document === 'undefined') {
    const mkDummyEl = () => ({
        style: {},
        dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        appendChild() {},
        removeChild() {},
        setAttribute() {},
        addEventListener() {},
        querySelector: () => null,
        querySelectorAll: () => [],
        innerHTML: '',
        textContent: ''
    });
    globalThis.document = {
        getElementById: () => mkDummyEl(),
        createElement: () => mkDummyEl(),
        createElementNS: () => mkDummyEl(),
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener() {}
    };
}

const { ALL_GAME_IDS, ARCADE_META, ACHIEVEMENTS, ArcadeState, calculateEloChange, getEloRank } = await import('../js/core/state.js');
const { pickVariedBestMove, startArcadeGame } = await import('../js/core/arcade-engine.js');
const { initChess, executeChessMove, computeChessAIMove } = await import('../js/games/chess.js');
const { initConnect4, computeC4AIMove } = await import('../js/games/connect4.js');
const { initGomoku, computeGomokuAIMove } = await import('../js/games/gomoku.js');
const { initCheckers, computeCheckersAIMove } = await import('../js/games/checkers.js');
const { initOthello, computeOthelloAIMove } = await import('../js/games/othello.js');
const { initHexon, computeHexonAIMove } = await import('../js/games/hexon.js');
const { initMastermind, computeMastermindAIGuess } = await import('../js/games/mastermind.js');
const {
    initQuoridor,
    computeQuoridorAIMove,
    bfsQuoridorShortest,
    isQuoridorWallLegal,
    getQuoridorPawnMoves
} = await import('../js/games/quoridor.js');

test('No Story achievements, no Blitz variants, and Expert AI varies moves', () => {
    const storyAchs = ACHIEVEMENTS.filter((a) => a.id.includes('_story_') || /storia|protocollo nexus/i.test(a.desc));
    assert.deepEqual(storyAchs.map((a) => a.id), [], 'All story achievements should be removed');

    for (const [gId, meta] of Object.entries(ARCADE_META)) {
        const hasBlitz = (meta.variants || []).some((v) => v.key === 'blitz');
        assert.equal(hasBlitz, false, `${gId} should not expose blitz variant`);
    }

    const closeMoves = [
        { move: 'A', score: 100 },
        { move: 'B', score: 96 },
        { move: 'C', score: 93 },
        { move: 'BLUNDER', score: 10 }
    ];
    const picked = new Set();
    for (let i = 0; i < 60; i++) {
        const m = pickVariedBestMove(closeMoves, 'hard', 12, 5000);
        assert.notEqual(m, 'BLUNDER', 'Hard AI must never pick a blunder');
        picked.add(m);
    }
    assert.ok(picked.size >= 2, 'Hard AI should vary between near-equal strong moves');

    const forcedMoves = [
        { move: 'MATE', score: 9500 },
        { move: 'GOOD', score: 120 }
    ];
    for (let i = 0; i < 15; i++) {
        assert.equal(pickVariedBestMove(forcedMoves, 'hard', 40, 9000), 'MATE');
    }
});

test('State & ELO: ALL_GAME_IDS has 34 unique games and ELO math works', () => {
    assert.equal(ALL_GAME_IDS.length, 34);
    assert.equal(new Set(ALL_GAME_IDS).size, 34);
    assert.equal(calculateEloChange(1200, 1200, true), 16);
    assert.equal(calculateEloChange(1200, 1200, false), -16);
    assert.equal(calculateEloChange(1200, 1200, null), 0);
    assert.equal(getEloRank(0).name, 'Non classificato');
    assert.equal(getEloRank(1850).name, 'Neon Master');
});

test('Quoridor pure logic: BFS distance, trap prevention, and pawn jumps', () => {
    const mkWallMap = () => Array(8).fill(null).map(() => Array(8).fill(null));
    const emptyWalls = mkWallMap();
    const emptyBh = new Set();
    const res = bfsQuoridorShortest(emptyWalls, emptyBh, 8, 4, 0);
    assert.equal(res.dist, 8);

    const pos = { X: [8, 4], O: [0, 4] };
    assert.equal(isQuoridorWallLegal(emptyWalls, emptyBh, pos, 7, 3, 'H').ok, true);

    // Vertical wall at (7,3) alone still leaves a detour around it; boxing (8,4) on 3 sides + top H wall traps X
    const detourWalls = mkWallMap();
    detourWalls[7][3] = 'V';
    assert.equal(isQuoridorWallLegal(detourWalls, emptyBh, pos, 6, 3, 'H').ok, true);
    const closedWalls = mkWallMap();
    closedWalls[7][3] = 'V';
    closedWalls[7][4] = 'V';
    assert.equal(isQuoridorWallLegal(closedWalls, emptyBh, pos, 6, 3, 'H').ok, false);

    // Adjacent pawn jump when X is directly below O with no wall between
    const jumpPos = { X: [4, 4], O: [3, 4] };
    const moves = getQuoridorPawnMoves(emptyWalls, emptyBh, jumpPos, 'X');
    assert.ok(moves.some((m) => m.r === 2 && m.c === 4 && m.isJump), 'Should allow straight jump over opponent');
});

test('Game modules: no duplicate exported function names across js/games/*.js', () => {
    const gamesDir = path.join(rootDir, 'js', 'games');
    const files = fs.readdirSync(gamesDir).filter((f) => f.endsWith('.js')).sort();
    const seen = new Map();
    const duplicates = [];

    for (const file of files) {
        const src = fs.readFileSync(path.join(gamesDir, file), 'utf8');
        const re = /^export\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)/gm;
        let m;
        while ((m = re.exec(src)) !== null) {
            const fnName = m[1];
            if (seen.has(fnName)) {
                duplicates.push(`${fnName} (${seen.get(fnName)} & ${file})`);
            } else {
                seen.set(fnName, file);
            }
        }
    }
    assert.deepEqual(duplicates, [], `Duplicate exported functions found: ${duplicates.join(', ')}`);
});

test('Alignment: ALL_GAME_IDS matches js/games/*.js, sw.js, and firestore.rules', () => {
    const gamesDir = path.join(rootDir, 'js', 'games');
    const swSrc = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
    const rulesSrc = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');

    for (const id of ALL_GAME_IDS) {
        assert.ok(fs.existsSync(path.join(gamesDir, `${id}.js`)), `Missing js/games/${id}.js`);
        assert.ok(swSrc.includes(`./js/games/${id}.js`), `Missing ./js/games/${id}.js in sw.js`);
        assert.ok(rulesSrc.includes(`'${id}'`), `Missing '${id}' in firestore.rules`);
    }
});

test('Chess Bot & Expert Bots: execute cleanly and play varied replies across consecutive matches', () => {
    ArcadeState.mode = 'pc';
    ArcadeState.diff = 'hard';
    ArcadeState.variants = {};

    // 1. Scacchi: 5 partite consecutive con 1.e4 devono produrre 5 difese diverse + test alpha-beta fuori libro
    const chessReplies = new Set();
    for (let g = 0; g < 5; g++) {
        startArcadeGame('chess', true);
        initChess();
        // Umano gioca 1.e4 (6,4 -> 4,4)
        executeChessMove({ fr: 6, fc: 4, tr: 4, tc: 4, isCap: false });
        const botMv = computeChessAIMove('O', false);
        assert.ok(botMv, 'Chess Bot must return a legal reply to 1.e4');
        chessReplies.add(`${botMv.fr}${botMv.fc}->${botMv.tr}${botMv.tc}`);
    }
    assert.equal(chessReplies.size, 5, 'Chess Bot should rotate through all 5 grandmaster defenses against 1.e4');

    // Verifica anche il motore Alpha-Beta fuori dal libro d'apertura (senza crash su pieceObj.type!)
    ArcadeState.data.coordLog = ['6444', '1232', '7655', '1323', '6343', '3243', '5543', '0625'];
    const midMv = computeChessAIMove('O', false);
    assert.ok(midMv && typeof midMv.fr === 'number', 'Chess Alpha-Beta midgame move must succeed');

    // 2. Forza 4: 3 partite consecutive con disco umano in colonna 3 -> risposte diverse!
    const c4Replies = new Set();
    for (let g = 0; g < 3; g++) {
        startArcadeGame('connect4', true);
        initConnect4();
        ArcadeState.data.board[5][3] = 'X';
        const col = computeC4AIMove();
        assert.ok(col >= 0 && col <= 6);
        c4Replies.add(col);
    }
    assert.equal(c4Replies.size, 3, 'Connect 4 Bot should rotate opening columns');

    // 3. Gomoku, Dama, Othello, Hexon, Quoridor, Mastermind: esecuzione pulita e varietà
    const gmkReplies = new Set();
    for (let g = 0; g < 3; g++) {
        startArcadeGame('gomoku', true);
        initGomoku();
        ArcadeState.data.board[4][4] = 'X';
        const mv = computeGomokuAIMove();
        assert.ok(Array.isArray(mv) && mv.length === 2);
        gmkReplies.add(`${mv[0]},${mv[1]}`);
    }
    assert.ok(gmkReplies.size >= 2, 'Gomoku Bot should vary opening replies');

    const othReplies = new Set();
    for (let g = 0; g < 4; g++) {
        startArcadeGame('othello', true);
        initOthello();
        const mv = computeOthelloAIMove();
        assert.ok(mv && typeof mv.r === 'number');
        othReplies.add(`${mv.r},${mv.c}`);
    }
    assert.ok(othReplies.size >= 3, 'Othello Bot should rotate across symmetric openings');

    const hexReplies = new Set();
    for (let g = 0; g < 3; g++) {
        startArcadeGame('hexon', true);
        initHexon();
        ArcadeState.data.board[4][4] = 'X';
        const mv = computeHexonAIMove();
        assert.ok(Array.isArray(mv));
        hexReplies.add(`${mv[0]},${mv[1]}`);
    }
    assert.ok(hexReplies.size >= 2, 'Hexon Bot should vary opening hexes');

    startArcadeGame('checkers', true);
    initCheckers();
    const chkMv = computeCheckersAIMove();
    assert.ok(chkMv && Array.isArray(chkMv.to), 'Checkers Bot must return valid move');

    startArcadeGame('quoridor', true);
    initQuoridor();
    const qrMv = computeQuoridorAIMove('O', false);
    assert.ok(qrMv && qrMv.type, 'Quoridor Bot must return valid action');

    const mmOpenings = new Set();
    for (let g = 0; g < 4; g++) {
        startArcadeGame('mastermind', true);
        initMastermind();
        const guess = computeMastermindAIGuess('O', false);
        assert.equal(guess.length, 4);
        mmOpenings.add(guess.join(','));
    }
    assert.ok(mmOpenings.size >= 2, 'Mastermind Bot should permute Knuth opening colors');
});
