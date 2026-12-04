// =========================================================================
// ULTIMATE ARCADE — VIPER (SNAKE INFINITO • DIFFICOLTÀ PROGRESSIVA NEL TEMPO)
// =========================================================================
import { ArcadeState, appStats, saveStats, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    showArcToast, setArcTurnUI, finishArcadeGame
} from '../core/arcade-engine.js';

const GRID = 16;
const BASE_MS = 150;
const MIN_MS = 72;
const MAX_OBSTACLES = 10;
let _viperKeyHandler = null;

function randomFreeCell(snake, obstacles, avoid = [], minDistFromHead = 0) {
    const head = snake[0];
    const occupied = new Set([
        ...snake.map(s => `${s.x},${s.y}`),
        ...obstacles.map(o => `${o.x},${o.y}`),
        ...avoid.filter(Boolean).map(a => `${a.x},${a.y}`)
    ]);
    const free = [];
    for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
            if (occupied.has(`${x},${y}`)) continue;
            if (minDistFromHead > 0 && head) {
                const dist = Math.abs(x - head.x) + Math.abs(y - head.y);
                if (dist < minDistFromHead) continue;
            }
            free.push({ x, y });
        }
    }
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

export function initViper() {
    clearInterval(ArcadeState.raceInterval);
    const snake = [{ x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }];
    const obstacles = [];
    const food = randomFreeCell(snake, obstacles);

    ArcadeState.data = {
        snake,
        dir: { x: 1, y: 0 },
        nextDir: { x: 1, y: 0 },
        food,
        bonus: null,
        bonusTimer: 0,
        obstacles,
        score: 0,
        tier: 1,
        ms: BASE_MS,
        elapsedMs: 0,
        paused: false,
        dead: false
    };
    ArcadeState.currentPlayer = 'X';
    bindViperKeys();
    updateViperHUD();
    renderViper();
    startViperLoop();
}

function startViperLoop() {
    clearInterval(ArcadeState.raceInterval);
    const d = ArcadeState.data;
    if (!d) return;
    ArcadeState.raceInterval = setInterval(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'viper') {
            clearInterval(ArcadeState.raceInterval);
            return;
        }
        if (d.paused || d.dead) return;
        d.elapsedMs = (d.elapsedMs || 0) + d.ms;
        stepViper();
    }, d.ms);
}

function bindViperKeys() {
    if (_viperKeyHandler) window.removeEventListener('keydown', _viperKeyHandler);
    _viperKeyHandler = (e) => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'viper') return;
        const k = e.key.toLowerCase();
        if (k === 'arrowup' || k === 'w') { e.preventDefault(); setViperDir(0, -1); }
        else if (k === 'arrowdown' || k === 's') { e.preventDefault(); setViperDir(0, 1); }
        else if (k === 'arrowleft' || k === 'a') { e.preventDefault(); setViperDir(-1, 0); }
        else if (k === 'arrowright' || k === 'd') { e.preventDefault(); setViperDir(1, 0); }
        else if (k === ' ') { e.preventDefault(); toggleViperPause(); }
    };
    window.addEventListener('keydown', _viperKeyHandler);
}

function setViperDir(dx, dy) {
    const d = ArcadeState.data;
    if (!d || d.dead || d.paused) return;
    if (d.dir.x === -dx && d.dir.y === -dy) return;
    d.nextDir = { x: dx, y: dy };
}

function toggleViperPause() {
    const d = ArcadeState.data;
    if (!d || d.dead) return;
    d.paused = !d.paused;
    playSound('pop');
    renderViper();
}

function checkDifficultyProgression() {
    const d = ArcadeState.data;
    // Aumenta gradualmente di livello ogni 18 secondi o ogni 60 punti
    const timeTier = 1 + Math.floor((d.elapsedMs || 0) / 18000);
    const scoreTier = 1 + Math.floor((d.score || 0) / 60);
    const nextTier = Math.max(d.tier, Math.max(timeTier, scoreTier));
    if (nextTier > d.tier) {
        d.tier = nextTier;
        const nextMs = Math.max(MIN_MS, BASE_MS - (d.tier - 1) * 9);
        const speedChanged = nextMs !== d.ms;
        d.ms = nextMs;

        let spawnedObs = false;
        if (d.obstacles.length < MAX_OBSTACLES && d.tier >= 2) {
            const obs = randomFreeCell(d.snake, d.obstacles, [d.food, d.bonus], 4);
            if (obs) {
                d.obstacles.push(obs);
                spawnedObs = true;
            }
        }
        showArcToast(spawnedObs ? `⚡ Ritmo ${d.tier}: più veloce + nuovo ostacolo!` : `⚡ Ritmo ${d.tier}: velocità aumentata!`);
        if (speedChanged) startViperLoop();
    }
}

function stepViper() {
    const d = ArcadeState.data;
    d.dir = { ...d.nextDir };
    // Bordi sempre aperti (wrap-around come in Facile)
    const nx = (d.snake[0].x + d.dir.x + GRID) % GRID;
    const ny = (d.snake[0].y + d.dir.y + GRID) % GRID;

    if (d.obstacles.some(o => o.x === nx && o.y === ny)) {
        return endViperCrash('Hai colpito un ostacolo!');
    }

    const willEat = d.food && nx === d.food.x && ny === d.food.y;
    const willBonus = d.bonus && nx === d.bonus.x && ny === d.bonus.y;
    const bodyCheck = willEat ? d.snake : d.snake.slice(0, -1);
    if (bodyCheck.some(s => s.x === nx && s.y === ny)) {
        return endViperCrash('Ti sei morso la coda!');
    }

    d.snake.unshift({ x: nx, y: ny });
    if (willEat) {
        d.score += 10;
        playSound('win-small');
        triggerVibe(14);
        d.food = randomFreeCell(d.snake, d.obstacles, [d.bonus]);
        if (!d.bonus && Math.random() < 0.24) {
            d.bonus = randomFreeCell(d.snake, d.obstacles, [d.food]);
            d.bonusTimer = 38;
        }
    } else {
        d.snake.pop();
    }

    if (willBonus) {
        d.score += 30;
        d.bonus = null;
        playSound('victory');
        triggerVibe([15, 20, 25]);
        showArcToast('⚡ Sfera Oro +30 pt!');
    } else if (d.bonus) {
        d.bonusTimer--;
        if (d.bonusTimer <= 0) d.bonus = null;
    }

    checkDifficultyProgression();
    updateViperHUD();
    drawViperCanvas();
}

function endViperCrash(reason) {
    const d = ArcadeState.data;
    d.dead = true;
    clearInterval(ArcadeState.raceInterval);
    playSound('error');
    triggerVibe([35, 30, 50]);
    drawViperCanvas();
    if (!appStats.arcade.viper) appStats.arcade.viper = { played: 0, wins: 0, losses: 0, draws: 0 };
    appStats.arcade.viper.bestScore = Math.max(appStats.arcade.viper.bestScore || 0, d.score || 0);
    appStats.arcade.viper.bestTier = Math.max(appStats.arcade.viper.bestTier || 1, d.tier || 1);
    saveStats();
    const won = d.score >= 100;
    setTimeout(() => {
        finishArcadeGame(won ? 'X' : 'O', 'GAME OVER!', `${reason} Punteggio finale: ${d.score} pt (Ritmo ${d.tier}).`);
    }, 350);
}

export function updateViperHUD() {
    const d = ArcadeState.data;
    if (!d) return;
    setArcTurnUI('X', `${d.score} pt`);
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-[11px] font-bold">Ritmo ${d.tier}</span>
            <span class="px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-300 text-[11px] font-mono font-bold">${d.score} pt</span>
        `;
    }
}

function drawViperCanvas() {
    const d = ArcadeState.data;
    const canvas = document.getElementById('viper-canvas');
    if (!canvas || !d) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const cell = size / GRID;

    ctx.fillStyle = '#070d1a';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.07)';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID; i++) {
        ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(size, i * cell); ctx.stroke();
    }

    d.obstacles.forEach(o => {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.roundRect(o.x * cell + 2, o.y * cell + 2, cell - 4, cell - 4, 3);
        ctx.fill();
    });

    if (d.food) {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc((d.food.x + 0.5) * cell, (d.food.y + 0.5) * cell, cell * 0.34, 0, Math.PI * 2);
        ctx.fill();
    }

    if (d.bonus) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc((d.bonus.x + 0.5) * cell, (d.bonus.y + 0.5) * cell, cell * 0.38, 0, Math.PI * 2);
        ctx.fill();
    }

    d.snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#34d399' : (idx % 2 === 0 ? '#10b981' : '#059669');
        const pad = idx === 0 ? 1 : 2;
        ctx.beginPath();
        ctx.roundRect(seg.x * cell + pad, seg.y * cell + pad, cell - pad * 2, cell - pad * 2, 4);
        ctx.fill();
    });
}

export function renderViper() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer || !d) return;

    wrap.innerHTML = '';
    footer.innerHTML = '';

    const canvas = document.createElement('canvas');
    canvas.id = 'viper-canvas';
    canvas.width = 288;
    canvas.height = 288;
    canvas.className = 'viper-canvas';

    let touchStart = null;
    canvas.addEventListener('pointerdown', (e) => {
        touchStart = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointerup', (e) => {
        if (!touchStart) return;
        const dx = e.clientX - touchStart.x;
        const dy = e.clientY - touchStart.y;
        touchStart = null;
        if (Math.abs(dx) < 14 && Math.abs(dy) < 14) return;
        if (Math.abs(dx) > Math.abs(dy)) setViperDir(dx > 0 ? 1 : -1, 0);
        else setViperDir(0, dy > 0 ? 1 : -1);
    });

    wrap.appendChild(canvas);
    drawViperCanvas();

    const dpad = document.createElement('div');
    dpad.className = 'viper-dpad';
    dpad.innerHTML = `
        <div></div>
        <button type="button" id="vp-up" class="viper-pad-btn">▲</button>
        <button type="button" id="vp-pause" class="viper-pad-btn viper-pause-btn">${d.paused ? '▶' : '⏸'}</button>
        <button type="button" id="vp-left" class="viper-pad-btn">◀</button>
        <button type="button" id="vp-down" class="viper-pad-btn">▼</button>
        <button type="button" id="vp-right" class="viper-pad-btn">▶</button>
    `;
    footer.appendChild(dpad);
    document.getElementById('vp-up').onclick = () => setViperDir(0, -1);
    document.getElementById('vp-down').onclick = () => setViperDir(0, 1);
    document.getElementById('vp-left').onclick = () => setViperDir(-1, 0);
    document.getElementById('vp-right').onclick = () => setViperDir(1, 0);
    document.getElementById('vp-pause').onclick = () => toggleViperPause();
}

registerGame('viper', {
    init: initViper,
    render: renderViper,
    updateHUD: updateViperHUD,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            snake: d.snake,
            dir: d.dir,
            nextDir: d.nextDir,
            food: d.food,
            bonus: d.bonus,
            bonusTimer: d.bonusTimer,
            obstacles: d.obstacles,
            score: d.score,
            tier: d.tier,
            ms: d.ms,
            elapsedMs: d.elapsedMs
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.snake = s.snake || d.snake;
        d.dir = s.dir || d.dir;
        d.nextDir = s.nextDir || d.nextDir;
        d.food = s.food || d.food;
        d.bonus = s.bonus || null;
        d.bonusTimer = s.bonusTimer || 0;
        d.obstacles = s.obstacles || d.obstacles;
        d.score = s.score || 0;
        d.tier = s.tier || 1;
        d.ms = s.ms || BASE_MS;
        d.elapsedMs = s.elapsedMs || 0;
        d.paused = true;
        d.dead = false;
        updateViperHUD();
        renderViper();
        startViperLoop();
    }
});
