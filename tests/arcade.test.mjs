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

const { ALL_GAME_IDS, ARCADE_META, ACHIEVEMENTS, calculateEloChange, getEloRank } = await import('../js/core/state.js');
const { pickVariedBestMove } = await import('../js/core/arcade-engine.js');
const {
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

test('State & ELO: ALL_GAME_IDS has 30 unique games and ELO math works', () => {
    assert.equal(ALL_GAME_IDS.length, 30);
    assert.equal(new Set(ALL_GAME_IDS).size, 30);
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
