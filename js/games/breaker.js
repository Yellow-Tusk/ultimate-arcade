// =========================================================================
// ULTIMATE ARCADE — BREAKER (ARKANOID NEON A LIVELLI PROGRESSIVI)
// =========================================================================
import { ArcadeState, appStats, saveStats, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    showArcToast, setArcTurnUI, finishArcadeGame, showFloatingScoreBadge
} from '../core/arcade-engine.js';

const W = 320;
const H = 370;
let _breakerRaf = null;
let _breakerKeyHandler = null;
let _keys = { left: false, right: false };

function getBreakerLevel() {
    const unlocked = Math.max(1, appStats.arcade?.breaker?.level || 1);
    const sel = ArcadeState.selectedLevel;
    return (Number.isInteger(sel) && sel >= 1 && sel <= unlocked) ? sel : unlocked;
}

function getLevelCfg(level) {
    return {
        level,
        rows: Math.min(8, 3 + level),
        armoredRows: Math.min(4, Math.floor(level / 2)),
        speed: Math.min(5.5, 2.95 + (level - 1) * 0.25),
        lives: 3,
        paddleW: Math.max(56, 82 - (level - 1) * 2)
    };
}

function buildLevelBricks(cfg) {
    const cols = 8;
    const padX = 12, gap = 4;
    const bw = (W - padX * 2 - gap * (cols - 1)) / cols;
    const bh = 15;
    const rowColors = ['#f43f5e', '#f59e0b', '#22d3ee', '#34d399', '#a855f7', '#3b82f6', '#ec4899', '#eab308'];
    const pattern = (cfg.level - 1) % 4;
    const bricks = [];

    for (let r = 0; r < cfg.rows; r++) {
        for (let c = 0; c < cols; c++) {
            // Pattern varietà stile Arkanoid sui livelli superiori
            if (pattern === 1 && (r + c) % 2 === 1 && r === cfg.rows - 1) continue;
            if (pattern === 2 && (c === 0 || c === cols - 1) && r % 2 === 1) continue;
            if (pattern === 3 && (c === 3 || c === 4) && r === Math.floor(cfg.rows / 2)) continue;

            const hp = r < cfg.armoredRows ? (cfg.level >= 5 && r === 0 ? 3 : 2) : 1;
            bricks.push({
                x: padX + c * (bw + gap),
                y: 34 + r * (bh + gap),
                w: bw,
                h: bh,
                hp,
                maxHp: hp,
                color: rowColors[r % rowColors.length]
            });
        }
    }
    return bricks;
}

export function initBreaker() {
    if (_breakerRaf) cancelAnimationFrame(_breakerRaf);
    _keys = { left: false, right: false };
    const level = getBreakerLevel();
    const cfg = getLevelCfg(level);
    const bricks = buildLevelBricks(cfg);

    ArcadeState.data = {
        cfg,
        level,
        bricks,
        paddle: { x: (W - cfg.paddleW) / 2, y: H - 24, w: cfg.paddleW, h: 11, wideTimer: 0 },
        balls: [{ x: W / 2, y: H - 36, vx: cfg.speed * 0.65, vy: -cfg.speed, r: 6, stuck: true }],
        powerups: [],
        score: 0,
        lives: cfg.lives,
        finished: false
    };
    ArcadeState.currentPlayer = 'X';
    bindBreakerKeys();
    updateBreakerHUD();
    renderBreaker();
    startBreakerLoop();
}

function bindBreakerKeys() {
    if (_breakerKeyHandler) window.removeEventListener('keydown', _breakerKeyHandler);
    _breakerKeyHandler = (e) => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'breaker') return;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') _keys.left = true;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') _keys.right = true;
        if (e.key === ' ') launchStuckBalls();
    };
    window.addEventListener('keydown', _breakerKeyHandler);
    window.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') _keys.left = false;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') _keys.right = false;
    });
}

function launchStuckBalls() {
    const d = ArcadeState.data;
    if (!d || d.finished) return;
    let launched = false;
    d.balls.forEach(b => {
        if (b.stuck) {
            b.stuck = false;
            launched = true;
        }
    });
    if (launched) playSound('flip');
}

function startBreakerLoop() {
    const tick = () => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'breaker') {
            _breakerRaf = null;
            return;
        }
        const d = ArcadeState.data;
        if (d && !d.finished) {
            stepBreaker();
            drawBreakerCanvas();
        }
        _breakerRaf = requestAnimationFrame(tick);
    };
    _breakerRaf = requestAnimationFrame(tick);
}

function stepBreaker() {
    const d = ArcadeState.data;
    const p = d.paddle;

    if (_keys.left) p.x = Math.max(4, p.x - 5.5);
    if (_keys.right) p.x = Math.min(W - p.w - 4, p.x + 5.5);
    if (p.wideTimer > 0) {
        p.wideTimer--;
        if (p.wideTimer === 0) p.w = d.cfg.paddleW;
    }

    for (let i = d.powerups.length - 1; i >= 0; i--) {
        const pu = d.powerups[i];
        pu.y += 2.2;
        if (pu.y + 10 >= p.y && pu.y - 10 <= p.y + p.h && pu.x >= p.x && pu.x <= p.x + p.w) {
            if (pu.kind === 'W') {
                p.w = Math.min(126, d.cfg.paddleW + 34);
                p.wideTimer = 480;
                showArcToast('🔷 Barra Larga!');
            } else if (pu.kind === 'M') {
                const base = d.balls[0];
                if (base) d.balls.push({ x: base.x, y: base.y, vx: -base.vx || 2.5, vy: -Math.abs(base.vy), r: 6, stuck: false });
                showArcToast('⚡ Multi-Palla!');
            } else if (pu.kind === '♥') {
                d.lives = Math.min(5, d.lives + 1);
                showFloatingScoreBadge('+1 VITA ♥', 'emerald');
            } else {
                d.score += 100;
                showArcToast('★ Bonus +100 pt!');
            }
            playSound('win-small');
            d.powerups.splice(i, 1);
            updateBreakerHUD();
        } else if (pu.y > H + 16) {
            d.powerups.splice(i, 1);
        }
    }

    for (let bi = d.balls.length - 1; bi >= 0; bi--) {
        const b = d.balls[bi];
        if (b.stuck) {
            b.x = p.x + p.w / 2;
            b.y = p.y - b.r - 1;
            continue;
        }
        b.x += b.vx;
        b.y += b.vy;

        if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); playSound('pop'); }
        if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); playSound('pop'); }
        if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); playSound('pop'); }

        if (b.vy > 0 && b.y + b.r >= p.y && b.y - b.r <= p.y + p.h && b.x >= p.x - 4 && b.x <= p.x + p.w + 4) {
            const hit = ((b.x - (p.x + p.w / 2)) / (p.w / 2));
            const angle = Math.max(-1.1, Math.min(1.1, hit)) * (Math.PI / 3);
            const spd = Math.hypot(b.vx, b.vy);
            b.vx = spd * Math.sin(angle);
            b.vy = -Math.abs(spd * Math.cos(angle));
            b.y = p.y - b.r;
            playSound('flip');
        }

        for (let k = d.bricks.length - 1; k >= 0; k--) {
            const br = d.bricks[k];
            if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
                const overlapL = (b.x + b.r) - br.x;
                const overlapR = (br.x + br.w) - (b.x - b.r);
                const overlapT = (b.y + b.r) - br.y;
                const overlapB = (br.y + br.h) - (b.y - b.r);
                if (Math.min(overlapL, overlapR) < Math.min(overlapT, overlapB)) b.vx = -b.vx;
                else b.vy = -b.vy;

                br.hp--;
                if (br.hp <= 0) {
                    d.score += br.maxHp * 20;
                    if (Math.random() < 0.17) {
                        const kinds = ['W', 'M', '+', '♥'];
                        d.powerups.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, kind: kinds[Math.floor(Math.random() * kinds.length)] });
                    }
                    d.bricks.splice(k, 1);
                    playSound('win-small');
                    triggerVibe(10);
                } else {
                    d.score += 10;
                    playSound('pop');
                }
                updateBreakerHUD();
                break;
            }
        }

        if (b.y - b.r > H) {
            d.balls.splice(bi, 1);
        }
    }

    if (d.bricks.length === 0) {
        d.finished = true;
        playSound('victory');
        if (!appStats.arcade.breaker) appStats.arcade.breaker = { played: 0, wins: 0, losses: 0, draws: 0 };
        const prevUnlocked = Math.max(1, appStats.arcade.breaker.level || 1);
        appStats.arcade.breaker.level = Math.max(prevUnlocked, d.level + 1);
        appStats.arcade.breaker.bestScore = Math.max(appStats.arcade.breaker.bestScore || 0, d.score);
        const stars = d.lives >= 3 ? 3 : (d.lives === 2 ? 2 : 1);
        if (!appStats.arcade.breaker.stars) appStats.arcade.breaker.stars = {};
        appStats.arcade.breaker.stars[d.level] = Math.max(appStats.arcade.breaker.stars[d.level] || 0, stars);
        ArcadeState.selectedLevel = d.level + 1;
        saveStats();
        finishArcadeGame('X', `LIVELLO ${d.level} COMPLETATO!`, `${'★'.repeat(stars)} • ${d.score} punti! Prossimo: Livello ${d.level + 1}.`);
        return;
    }

    if (d.balls.length === 0) {
        d.lives--;
        playSound('error');
        triggerVibe([30, 30, 45]);
        updateBreakerHUD();
        if (d.lives <= 0) {
            d.finished = true;
            finishArcadeGame('O', 'VITE ESAURITE!', `Livello ${d.level} • Punteggio: ${d.score} punti.`);
            return;
        }
        d.balls.push({ x: p.x + p.w / 2, y: p.y - 7, vx: d.cfg.speed * 0.65, vy: -d.cfg.speed, r: 6, stuck: true });
    }
}

export function updateBreakerHUD() {
    const d = ArcadeState.data;
    if (!d) return;
    setArcTurnUI('X', `Liv. ${d.level} • ${d.score} pt`);
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-300 text-[11px] font-bold">Liv. ${d.level}</span>
            <span class="px-2 py-0.5 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-300 text-[11px] font-bold">♥ ${d.lives}</span>
            <span class="px-2 py-0.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 text-[11px] font-mono font-bold">${d.score} pt</span>
        `;
    }
}

function drawBreakerCanvas() {
    const d = ArcadeState.data;
    const canvas = document.getElementById('breaker-canvas');
    if (!canvas || !d) return;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#070d1a';
    ctx.fillRect(0, 0, W, H);

    d.bricks.forEach(br => {
        ctx.fillStyle = br.color;
        ctx.globalAlpha = br.hp > 1 ? 1 : 0.85;
        ctx.beginPath();
        ctx.roundRect(br.x, br.y, br.w, br.h, 3);
        ctx.fill();
        if (br.hp >= 2) {
            ctx.strokeStyle = br.hp === 3 ? '#fbbf24' : '#ffffff';
            ctx.lineWidth = br.hp === 3 ? 2 : 1.4;
            ctx.stroke();
        }
    });
    ctx.globalAlpha = 1;

    d.powerups.forEach(pu => {
        ctx.fillStyle = pu.kind === 'M' ? '#fbbf24' : (pu.kind === 'W' ? '#22d3ee' : (pu.kind === '♥' ? '#f43f5e' : '#34d399'));
        ctx.beginPath();
        ctx.arc(pu.x, pu.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pu.kind, pu.x, pu.y + 0.5);
    });

    const p = d.paddle;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 5);
    ctx.fill();

    d.balls.forEach(b => {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
    });

    if (d.balls.some(b => b.stuck)) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Livello ${d.level} • Tocca per lanciare!`, W / 2, H / 2 + 25);
    }
}

export function renderBreaker() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer || !d) return;

    wrap.innerHTML = '';
    footer.innerHTML = '';

    const canvas = document.createElement('canvas');
    canvas.id = 'breaker-canvas';
    canvas.width = W;
    canvas.height = H;
    canvas.className = 'breaker-canvas';

    const movePaddleToClientX = (clientX) => {
        const rect = canvas.getBoundingClientRect();
        const relX = ((clientX - rect.left) / rect.width) * W;
        d.paddle.x = Math.max(4, Math.min(W - d.paddle.w - 4, relX - d.paddle.w / 2));
    };

    canvas.addEventListener('pointerdown', (e) => {
        movePaddleToClientX(e.clientX);
        launchStuckBalls();
    });
    canvas.addEventListener('pointermove', (e) => {
        if (e.buttons > 0 || e.pointerType === 'touch') movePaddleToClientX(e.clientX);
    });

    wrap.appendChild(canvas);
    drawBreakerCanvas();

    footer.innerHTML = `<div class="text-[11px] opacity-75 text-center">Trascina il dito per muovere la barra • W Larga • M Multi-Palla • ♥ +1 Vita</div>`;
}

registerGame('breaker', {
    init: initBreaker,
    render: renderBreaker,
    updateHUD: updateBreakerHUD,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            level: d.level,
            cfg: d.cfg,
            bricks: d.bricks,
            paddle: d.paddle,
            balls: d.balls,
            powerups: d.powerups,
            score: d.score,
            lives: d.lives
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.level = s.level || d.level;
        d.cfg = s.cfg || d.cfg;
        d.bricks = s.bricks || d.bricks;
        d.paddle = s.paddle || d.paddle;
        d.balls = s.balls || d.balls;
        d.powerups = s.powerups || [];
        d.score = s.score || 0;
        d.lives = s.lives ?? d.cfg.lives;
        d.finished = false;
        updateBreakerHUD();
        renderBreaker();
    }
});
