// =========================================================================
// ULTIMATE ARCADE — SPARK (MATCH-3 A LIVELLI PROGRESSIVI STILE CANDY CRUSH)
// =========================================================================
import { ArcadeState, appStats, saveStats, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, setArcTurnUI, finishArcadeGame, showFloatingScoreBadge
} from '../core/arcade-engine.js';

const SIZE = 8;
const GEMS = [
    { id: 0, color: '#ef4444', hi: '#fca5a5', kind: 'diamond' },
    { id: 1, color: '#3b82f6', hi: '#93c5fd', kind: 'orb' },
    { id: 2, color: '#22c55e', hi: '#86efac', kind: 'tri' },
    { id: 3, color: '#eab308', hi: '#fef08a', kind: 'star' },
    { id: 4, color: '#a855f7', hi: '#d8b4fe', kind: 'pent' },
    { id: 5, color: '#06b6d4', hi: '#67e8f9', kind: 'hex' }
];

function renderGemSVG(gem) {
    if (gem.sp === 'prism') {
        return `<svg viewBox="0 0 40 40" class="spark-svg spark-prism-svg" aria-hidden="true">
            <defs>
                <radialGradient id="spPrism" cx="35%" cy="35%" r="70%">
                    <stop offset="0%" stop-color="#ffffff"/>
                    <stop offset="45%" stop-color="#f0abfc"/>
                    <stop offset="100%" stop-color="#6366f1"/>
                </radialGradient>
            </defs>
            <circle cx="20" cy="20" r="15" fill="url(#spPrism)" stroke="#ffffff" stroke-width="2"/>
            <path d="M20 5 L23 17 L35 20 L23 23 L20 35 L17 23 L5 20 L17 17 Z" fill="#fef08a" opacity="0.9"/>
        </svg>`;
    }
    const meta = GEMS[gem.t] || GEMS[0];
    let shape = '';
    if (meta.kind === 'diamond') {
        shape = `<polygon points="20,4 35,20 20,36 5,20" fill="${meta.color}" stroke="${meta.hi}" stroke-width="2" stroke-linejoin="round"/>
                 <polygon points="20,9 28,20 20,31 12,20" fill="${meta.hi}" opacity="0.32"/>`;
    } else if (meta.kind === 'orb') {
        shape = `<circle cx="20" cy="20" r="14.5" fill="${meta.color}" stroke="${meta.hi}" stroke-width="2"/>
                 <ellipse cx="15" cy="14" rx="4.5" ry="2.8" transform="rotate(-25 15 14)" fill="#ffffff" opacity="0.55"/>`;
    } else if (meta.kind === 'tri') {
        shape = `<polygon points="20,5 35,33 5,33" fill="${meta.color}" stroke="${meta.hi}" stroke-width="2" stroke-linejoin="round"/>
                 <polygon points="20,12 28,29 12,29" fill="${meta.hi}" opacity="0.28"/>`;
    } else if (meta.kind === 'star') {
        shape = `<polygon points="20,4 24.8,14.2 36,15.6 27.8,23.4 29.9,34.5 20,29.1 10.1,34.5 12.2,23.4 4,15.6 15.2,14.2" fill="${meta.color}" stroke="${meta.hi}" stroke-width="1.8" stroke-linejoin="round"/>`;
    } else if (meta.kind === 'pent') {
        shape = `<polygon points="20,5 35,16 29,34 11,34 5,16" fill="${meta.color}" stroke="${meta.hi}" stroke-width="2" stroke-linejoin="round"/>
                 <polygon points="20,10 28,17 25,29 15,29 12,17" fill="${meta.hi}" opacity="0.26"/>`;
    } else {
        shape = `<polygon points="20,4 34,12 34,28 20,36 6,28 6,12" fill="${meta.color}" stroke="${meta.hi}" stroke-width="2" stroke-linejoin="round"/>
                 <polygon points="20,10 28,15 28,25 20,30 12,25 12,15" fill="${meta.hi}" opacity="0.26"/>`;
    }
    let overlay = '';
    if (gem.sp === 'row') {
        overlay = `<rect x="3" y="18" width="34" height="4" rx="2" fill="#ffffff" opacity="0.92"/>`;
    } else if (gem.sp === 'col') {
        overlay = `<rect x="18" y="3" width="4" height="34" rx="2" fill="#ffffff" opacity="0.92"/>`;
    } else if (gem.sp === 'bomb') {
        overlay = `<circle cx="20" cy="20" r="17" fill="none" stroke="#fbbf24" stroke-width="2.4" stroke-dasharray="4 3"/>`;
    }
    return `<svg viewBox="0 0 40 40" class="spark-svg" style="color:${meta.color};" aria-hidden="true">${shape}${overlay}</svg>`;
}

let _idleHintTimer = null;

function getSparkLevel() {
    const unlocked = Math.max(1, appStats.arcade?.spark?.level || 1);
    const sel = ArcadeState.selectedLevel;
    return (Number.isInteger(sel) && sel >= 1 && sel <= unlocked) ? sel : unlocked;
}

function getLevelCfg(level) {
    return {
        level,
        gemTypes: level <= 2 ? 5 : 6,
        moves: Math.max(15, 26 - Math.floor((level - 1) / 2)),
        target: 1000 + (level - 1) * 650
    };
}

function makeGem(type, sp = null) {
    return { t: type, sp };
}

function createCleanGrid(gemTypes) {
    const g = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            const bad = new Set();
            if (c >= 2 && g[r][c - 1].t === g[r][c - 2].t) bad.add(g[r][c - 1].t);
            if (r >= 2 && g[r - 1][c].t === g[r - 2][c].t) bad.add(g[r - 1][c].t);
            const pool = [];
            for (let t = 0; t < gemTypes; t++) if (!bad.has(t)) pool.push(t);
            g[r][c] = makeGem(pool[Math.floor(Math.random() * pool.length)]);
        }
    }
    return g;
}

function findMatches(grid) {
    const horiz = [];
    const vert = [];
    for (let r = 0; r < SIZE; r++) {
        let c = 0;
        while (c < SIZE) {
            const t = grid[r][c]?.t;
            let e = c + 1;
            while (e < SIZE && grid[r][e]?.t === t && t !== -1) e++;
            if (t >= 0 && e - c >= 3) {
                const cells = [];
                for (let k = c; k < e; k++) cells.push([r, k]);
                horiz.push(cells);
            }
            c = e;
        }
    }
    for (let c = 0; c < SIZE; c++) {
        let r = 0;
        while (r < SIZE) {
            const t = grid[r][c]?.t;
            let e = r + 1;
            while (e < SIZE && grid[e][c]?.t === t && t !== -1) e++;
            if (t >= 0 && e - r >= 3) {
                const cells = [];
                for (let k = r; k < e; k++) cells.push([k, c]);
                vert.push(cells);
            }
            r = e;
        }
    }
    return { horiz, vert };
}

function findAnyValidSwap(grid) {
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            for (const [dr, dc] of [[0, 1], [1, 0]]) {
                const nr = r + dr, nc = c + dc;
                if (nr >= SIZE || nc >= SIZE) continue;
                if (grid[r][c].sp === 'prism' || grid[nr][nc].sp === 'prism') return [[r, c], [nr, nc]];
                const tmp = grid[r][c]; grid[r][c] = grid[nr][nc]; grid[nr][nc] = tmp;
                const m = findMatches(grid);
                grid[nr][nc] = grid[r][c]; grid[r][c] = tmp;
                if (m.horiz.length || m.vert.length) return [[r, c], [nr, nc]];
            }
        }
    }
    return null;
}

function scheduleIdleHint() {
    clearTimeout(_idleHintTimer);
    _idleHintTimer = setTimeout(() => {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'spark' || !d || d.resolving || d.finished) return;
        const pair = findAnyValidSwap(d.grid);
        if (pair) {
            d.hintPair = pair;
            renderSpark();
        }
    }, 4200);
}

export function initSpark() {
    clearTimeout(_idleHintTimer);
    const level = getSparkLevel();
    const cfg = getLevelCfg(level);
    let grid = createCleanGrid(cfg.gemTypes);
    while (!findAnyValidSwap(grid)) grid = createCleanGrid(cfg.gemTypes);

    ArcadeState.data = {
        cfg,
        level,
        grid,
        score: 0,
        movesLeft: cfg.moves,
        selected: null,
        hintPair: null,
        invalidPair: null,
        clearingSet: null,
        droppingSet: null,
        resolving: false,
        finished: false
    };
    ArcadeState.currentPlayer = 'X';
    updateSparkHUD();
    renderSpark();
    scheduleIdleHint();
}

export function updateSparkHUD() {
    const d = ArcadeState.data;
    if (!d) return;
    setArcTurnUI('X', `Liv. ${d.level} • ${d.score}/${d.cfg.target}`);
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 text-[11px] font-bold">Liv. ${d.level}</span>
            <span class="px-2 py-0.5 rounded-full border border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300 text-[11px] font-bold">Mosse ${d.movesLeft}</span>
            <span class="px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-300 text-[11px] font-mono font-bold">${d.score}/${d.cfg.target}</span>
        `;
    }
}

export function renderSpark() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer || !d) return;

    wrap.innerHTML = '';
    footer.innerHTML = '';

    const board = document.createElement('div');
    board.className = 'spark-grid';

    const hintSet = new Set((d.hintPair || []).map(([r, c]) => `${r},${c}`));
    const invSet = new Set((d.invalidPair || []).map(([r, c]) => `${r},${c}`));
    const clrSet = d.clearingSet || new Set();
    const drpSet = d.droppingSet || new Set();

    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            const key = `${r},${c}`;
            const gem = d.grid[r][c];
            const cell = document.createElement('button');
            cell.type = 'button';
            const isSel = d.selected && d.selected[0] === r && d.selected[1] === c;
            cell.className = [
                'spark-cell',
                isSel ? 'spark-sel' : '',
                hintSet.has(key) ? 'spark-hint' : '',
                invSet.has(key) ? 'spark-invalid-shake' : '',
                clrSet.has(key) ? 'spark-pop-out' : '',
                drpSet.has(key) ? 'spark-drop-in' : ''
            ].filter(Boolean).join(' ');

            if (gem) {
                const spCls = gem.sp ? ` spark-sp-${gem.sp}` : '';
                cell.innerHTML = `<span class="spark-gem${spCls}">${renderGemSVG(gem)}</span>`;
            }

            let swipeStart = null;
            cell.addEventListener('pointerdown', (e) => {
                swipeStart = { x: e.clientX, y: e.clientY };
            });
            cell.addEventListener('pointerup', (e) => {
                if (!swipeStart) return;
                const dx = e.clientX - swipeStart.x;
                const dy = e.clientY - swipeStart.y;
                swipeStart = null;
                if (Math.abs(dx) > 16 || Math.abs(dy) > 16) {
                    const nr = r + (Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 1 : -1) : 0);
                    const nc = c + (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : -1) : 0);
                    if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) trySparkSwap(r, c, nr, nc);
                    return;
                }
                handleSparkTap(r, c);
            });
            board.appendChild(cell);
        }
    }
    d.droppingSet = null;
    wrap.appendChild(board);

    const pct = Math.min(100, Math.round((d.score / d.cfg.target) * 100));
    footer.innerHTML = `
        <div class="w-full max-w-[320px] flex flex-col gap-1">
            <div class="w-full h-2.5 rounded-full bg-black/40 border border-white/10 overflow-hidden">
                <div class="h-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-amber-400 transition-all duration-300" style="width:${pct}%"></div>
            </div>
            <div class="text-[11px] opacity-80 text-center">Livello ${d.level} • 4 in fila = Laser • L/T = Bomba • 5 = Prisma</div>
        </div>
    `;
}

function handleSparkTap(r, c) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.resolving || d.finished) return;
    d.hintPair = null;
    scheduleIdleHint();
    if (!d.selected) {
        d.selected = [r, c];
        playSound('pop');
        renderSpark();
        return;
    }
    const [sr, sc] = d.selected;
    if (sr === r && sc === c) {
        d.selected = null;
        renderSpark();
        return;
    }
    if (Math.abs(sr - r) + Math.abs(sc - c) === 1) {
        d.selected = null;
        trySparkSwap(sr, sc, r, c);
    } else {
        d.selected = [r, c];
        playSound('pop');
        renderSpark();
    }
}

function trySparkSwap(r1, c1, r2, c2) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.resolving || d.finished) return;
    const g = d.grid;
    const a = g[r1][c1], b = g[r2][c2];
    if (!a || !b) return;

    clearTimeout(_idleHintTimer);
    d.selected = null;
    d.hintPair = null;

    if (a.sp === 'prism' || b.sp === 'prism') {
        const targetType = a.sp === 'prism' ? b.t : a.t;
        d.movesLeft--;
        d.resolving = true;
        const toClear = new Set([`${r1},${c1}`, `${r2},${c2}`]);
        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
                if (g[r][c]?.t === targetType) toClear.add(`${r},${c}`);
            }
        }
        clearAndCascade(toClear, [], 1);
        return;
    }

    g[r1][c1] = b; g[r2][c2] = a;
    const m = findMatches(g);
    if (!m.horiz.length && !m.vert.length) {
        g[r1][c1] = a; g[r2][c2] = b;
        d.invalidPair = [[r1, c1], [r2, c2]];
        playSound('error');
        triggerVibe(18);
        renderSpark();
        setTimeout(() => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'spark') return;
            d.invalidPair = null;
            renderSpark();
            scheduleIdleHint();
        }, 360);
        return;
    }

    d.movesLeft--;
    d.resolving = true;
    resolveMatchesLoop(m, [r2, c2], 1);
}

function clearAndCascade(clearSet, spawnSpecials, combo) {
    const d = ArcadeState.data;
    const g = d.grid;

    const queue = [...clearSet];
    const seen = new Set(clearSet);
    while (queue.length) {
        const key = queue.shift();
        const [r, c] = key.split(',').map(Number);
        const gem = g[r][c];
        if (!gem || !gem.sp) continue;
        if (gem.sp === 'row') {
            for (let k = 0; k < SIZE; k++) {
                const nk = `${r},${k}`;
                if (!seen.has(nk)) { seen.add(nk); queue.push(nk); }
            }
        } else if (gem.sp === 'col') {
            for (let k = 0; k < SIZE; k++) {
                const nk = `${k},${c}`;
                if (!seen.has(nk)) { seen.add(nk); queue.push(nk); }
            }
        } else if (gem.sp === 'bomb') {
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
                        const nk = `${nr},${nc}`;
                        if (!seen.has(nk)) { seen.add(nk); queue.push(nk); }
                    }
                }
            }
        }
    }

    d.clearingSet = seen;
    playSound(combo > 1 ? 'victory' : 'win-small');
    triggerVibe(14);
    if (combo >= 2) {
        const word = combo === 2 ? 'Dolce!' : (combo === 3 ? 'Ottimo!' : 'DIVINO!');
        showFloatingScoreBadge(`${word} x${combo}`, 'amber');
    }
    renderSpark();

    clearTimeout(ArcadeState.flipTimeout);
    ArcadeState.flipTimeout = setTimeout(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'spark') return;
        const pts = seen.size * 15 * combo;
        d.score += pts;
        d.clearingSet = null;

        seen.forEach(k => {
            const [r, c] = k.split(',').map(Number);
            g[r][c] = null;
        });
        spawnSpecials.forEach(({ r, c, gem }) => { g[r][c] = gem; });

        const dropped = new Set();
        for (let c = 0; c < SIZE; c++) {
            let write = SIZE - 1;
            for (let r = SIZE - 1; r >= 0; r--) {
                if (g[r][c]) {
                    if (write !== r) {
                        g[write][c] = g[r][c];
                        g[r][c] = null;
                        dropped.add(`${write},${c}`);
                    }
                    write--;
                }
            }
            while (write >= 0) {
                g[write][c] = makeGem(Math.floor(Math.random() * d.cfg.gemTypes));
                dropped.add(`${write},${c}`);
                write--;
            }
        }
        d.droppingSet = dropped;
        updateSparkHUD();
        renderSpark();

        ArcadeState.flipTimeout = setTimeout(() => {
            if (!ArcadeState.isActive || ArcadeState.currentGame !== 'spark') return;
            const nextM = findMatches(g);
            if (nextM.horiz.length || nextM.vert.length) {
                resolveMatchesLoop(nextM, null, combo + 1);
                return;
            }
            if (!findAnyValidSwap(g)) {
                d.grid = createCleanGrid(d.cfg.gemTypes);
                while (!findAnyValidSwap(d.grid)) d.grid = createCleanGrid(d.cfg.gemTypes);
                showArcToast('🔄 Nessuna mossa: griglia rimescolata!');
                renderSpark();
            }
            d.resolving = false;
            if (d.score >= d.cfg.target) {
                d.finished = true;
                if (!appStats.arcade.spark) appStats.arcade.spark = { played: 0, wins: 0, losses: 0, draws: 0 };
                const prevUnlocked = Math.max(1, appStats.arcade.spark.level || 1);
                appStats.arcade.spark.level = Math.max(prevUnlocked, d.level + 1);
                appStats.arcade.spark.bestScore = Math.max(appStats.arcade.spark.bestScore || 0, d.score);
                const stars = (d.score >= d.cfg.target * 1.5 || d.movesLeft >= 5) ? 3 : (d.score >= d.cfg.target * 1.2 ? 2 : 1);
                if (!appStats.arcade.spark.stars) appStats.arcade.spark.stars = {};
                appStats.arcade.spark.stars[d.level] = Math.max(appStats.arcade.spark.stars[d.level] || 0, stars);
                ArcadeState.selectedLevel = d.level + 1;
                saveStats();
                finishArcadeGame('X', `LIVELLO ${d.level} COMPLETATO!`, `${'★'.repeat(stars)} • ${d.score} punti! Prossimo: Livello ${d.level + 1}.`);
                return;
            }
            if (d.movesLeft <= 0) {
                d.finished = true;
                finishArcadeGame('O', 'MOSSE ESAURITE!', `Livello ${d.level}: ${d.score}/${d.cfg.target} pt.`);
                return;
            }
            updateSparkHUD();
            renderSpark();
            scheduleIdleHint();
        }, 230);
    }, 200);
}

function resolveMatchesLoop(m, pivot, combo) {
    const d = ArcadeState.data;
    const clearSet = new Set();
    const spawnSpecials = [];

    const allGroups = [...m.horiz.map(cells => ({ dir: 'h', cells })), ...m.vert.map(cells => ({ dir: 'v', cells }))];
    allGroups.forEach(grp => {
        grp.cells.forEach(([r, c]) => clearSet.add(`${r},${c}`));
        const [pr, pc] = (pivot && grp.cells.some(([r, c]) => r === pivot[0] && c === pivot[1]))
            ? pivot
            : grp.cells[Math.floor(grp.cells.length / 2)];
        const type = d.grid[pr][pc]?.t ?? 0;
        if (grp.cells.length >= 5) {
            spawnSpecials.push({ r: pr, c: pc, gem: makeGem(-1, 'prism') });
        } else if (grp.cells.length === 4) {
            spawnSpecials.push({ r: pr, c: pc, gem: makeGem(type, grp.dir === 'h' ? 'col' : 'row') });
        }
    });

    const hSet = new Set(m.horiz.flat().map(([r, c]) => `${r},${c}`));
    m.vert.flat().forEach(([r, c]) => {
        if (hSet.has(`${r},${c}`) && !spawnSpecials.some(s => s.r === r && s.c === c)) {
            spawnSpecials.push({ r, c, gem: makeGem(d.grid[r][c]?.t ?? 0, 'bomb') });
        }
    });

    clearAndCascade(clearSet, spawnSpecials, combo);
}

registerGame('spark', {
    init: initSpark,
    render: renderSpark,
    updateHUD: updateSparkHUD,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            level: d.level,
            cfg: d.cfg,
            grid: d.grid,
            score: d.score,
            movesLeft: d.movesLeft
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.level = s.level || d.level;
        d.cfg = s.cfg || d.cfg;
        d.grid = s.grid || d.grid;
        d.score = s.score || 0;
        d.movesLeft = s.movesLeft ?? d.cfg.moves;
        d.selected = null;
        d.hintPair = null;
        d.resolving = false;
        d.finished = false;
        updateSparkHUD();
        renderSpark();
    }
});
