// =========================================================================
// ULTIMATE ARCADE — MINES (CAMPO MINATO NEON • PURO SOLITARIO)
// - 4 taglie: Facile (8×8, 10 mine), Media (9×9, 14), Difficile (10×12, 24), Estrema (10×14, 34)
// - Prima mossa sempre sicura (3×3 attorno al primo tap privo di mine)
// - Chording sui numeri scoperti + toggle Scopri/Bandiera + pressione lunga
// - Animazione 3D flip ad onda a cascata + griglia fissa (zero layout shift)
// =========================================================================
import { ArcadeState, appStats, saveStats, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, setArcTurnUI, finishArcadeGame, showFloatingScoreBadge
} from '../core/arcade-engine.js';

const PRESETS = {
    easy:    { rows: 8,  cols: 8,  mines: 10 },
    medium:  { rows: 9,  cols: 9,  mines: 14 },
    hard:    { rows: 12, cols: 10, mines: 24 },
    extreme: { rows: 14, cols: 10, mines: 34 }
};

const NUM_COLORS = ['', '#22d3ee', '#34d399', '#f43f5e', '#818cf8', '#fb923c', '#2dd4bf', '#e879f9', '#f8fafc'];

function getCfg() {
    return PRESETS[ArcadeState.diff] || PRESETS.medium;
}

export function generateMineBoard(rows, cols, mineCount, safeR, safeC) {
    const mines = Array.from({ length: rows }, () => Array(cols).fill(false));
    const adj = Array.from({ length: rows }, () => Array(cols).fill(0));
    let placed = 0;
    let guard = 0;
    while (placed < mineCount && guard < 2000) {
        guard++;
        const r = Math.floor(Math.random() * rows);
        const c = Math.floor(Math.random() * cols);
        if (mines[r][c]) continue;
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
        mines[r][c] = true;
        placed++;
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                const nr = r + dr, nc = c + dc;
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) adj[nr][nc]++;
            }
        }
    }
    return { mines, adj };
}

function startLiveTimer() {
    clearInterval(ArcadeState.raceInterval);
    ArcadeState.raceInterval = setInterval(() => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'mines') {
            clearInterval(ArcadeState.raceInterval);
            return;
        }
        const d = ArcadeState.data;
        if (!d || d.finished || !d.started) return;
        d.elapsedSec = Math.floor((Date.now() - d.startTs) / 1000);
        updateMinesHUD();
    }, 1000);
}

export function initMines() {
    clearInterval(ArcadeState.raceInterval);
    const { rows, cols, mines } = getCfg();
    ArcadeState.data = {
        rows,
        cols,
        mineCount: mines,
        mines: Array.from({ length: rows }, () => Array(cols).fill(false)),
        adj: Array.from({ length: rows }, () => Array(cols).fill(0)),
        revealed: Array.from({ length: rows }, () => Array(cols).fill(false)),
        flagged: Array.from({ length: rows }, () => Array(cols).fill(false)),
        waveDelay: null,
        flagMode: false,
        started: false,
        startTs: 0,
        elapsedSec: 0,
        exploded: null,
        finished: false
    };
    ArcadeState.currentPlayer = 'X';
    updateMinesHUD();
    renderMines();
}

export function updateMinesHUD() {
    const d = ArcadeState.data;
    if (!d) return;
    setArcTurnUI('X', 'player-x');
    let flagCnt = 0;
    for (let r = 0; r < d.rows; r++) {
        for (let c = 0; c < d.cols; c++) if (d.flagged[r][c]) flagCnt++;
    }
    const left = d.mineCount - flagCnt;
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 font-mono tabular-nums min-w-[54px] text-center">💣 ${left}</span>
            <span class="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400 font-mono tabular-nums min-w-[60px] text-center">⏱ ${d.elapsedSec}s</span>
            <span class="px-2 py-0.5 rounded bg-black/25 border text-[11px] font-mono tabular-nums" style="border-color: var(--border-color);">${d.cols}×${d.rows}</span>
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) undoBtn.classList.add('hidden');
}

export function toggleMinesMode(mode) {
    const d = ArcadeState.data;
    if (!d || d.finished) return;
    d.flagMode = mode === 'flag';
    playSound('pop');
    triggerVibe(8);
    renderMines();
}

export function renderMines() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !d) return;
    if (footer && footer.innerHTML !== '') footer.innerHTML = '';

    const dimsKey = `${d.rows}x${d.cols}`;
    let shell = wrap.children && wrap.children[0] && wrap.children[0].className === 'mn-shell' ? wrap.children[0] : null;
    let grid = shell ? shell.querySelector('.mn-grid') : null;
    let bar = shell ? shell.querySelector('.mn-controls-bar') : null;

    if (!shell || !grid || grid.dataset.dims !== dimsKey || !grid.children || grid.children.length !== d.rows * d.cols) {
        wrap.innerHTML = '';
        shell = document.createElement('div');
        shell.className = 'mn-shell';

        grid = document.createElement('div');
        grid.className = 'mn-grid';
        grid.dataset.dims = dimsKey;
        const maxH = 'min(60dvh, 460px)';
        grid.style.gridTemplateColumns = `repeat(${d.cols}, minmax(0, 1fr))`;
        grid.style.gridTemplateRows = `repeat(${d.rows}, minmax(0, 1fr))`;
        grid.style.width = `min(100%, calc(${maxH} * ${d.cols} / ${d.rows}))`;
        grid.style.aspectRatio = `${d.cols} / ${d.rows}`;

        for (let r = 0; r < d.rows; r++) {
            for (let c = 0; c < d.cols; c++) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.dataset.rc = `${r}-${c}`;
                let pressTimer = null;
                let longPressed = false;
                btn.addEventListener('pointerdown', () => {
                    const cur = ArcadeState.data;
                    longPressed = false;
                    if (cur && !cur.finished && !cur.revealed[r][c] && canArcadeHumanAct()) {
                        pressTimer = setTimeout(() => {
                            longPressed = true;
                            toggleFlagAt(r, c);
                        }, 360);
                    }
                });
                const cancelPress = () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };
                btn.addEventListener('pointerup', () => {
                    cancelPress();
                    if (longPressed) return;
                    handleMinesTap(r, c);
                });
                btn.addEventListener('pointerleave', cancelPress);
                btn.addEventListener('pointercancel', cancelPress);
                btn.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    const cur = ArcadeState.data;
                    if (cur && !cur.finished && !cur.revealed[r][c] && canArcadeHumanAct()) toggleFlagAt(r, c);
                });
                grid.appendChild(btn);
            }
        }
        shell.appendChild(grid);

        bar = document.createElement('div');
        bar.className = 'mn-controls-bar';
        bar.innerHTML = `
            <button type="button" onclick="toggleMinesMode('dig')" class="mn-mode-btn">🔍 Scopri</button>
            <button type="button" onclick="toggleMinesMode('flag')" class="mn-mode-btn">🚩 Bandiera</button>
        `;
        shell.appendChild(bar);
        wrap.appendChild(shell);
    }

    const nextGridCls = `mn-grid${d.exploded ? ' mn-boom-shake' : ''}`;
    if (grid.className !== nextGridCls) grid.className = nextGridCls;

    const wave = d.waveDelay;
    d.waveDelay = null;

    let idx = 0;
    for (let r = 0; r < d.rows; r++) {
        for (let c = 0; c < d.cols; c++) {
            const btn = grid.children[idx++];
            if (!btn) continue;
            const isRev = d.revealed[r][c];
            const isFlag = d.flagged[r][c];
            const isMine = d.mines[r][c];
            const isBoom = d.exploded && d.exploded[0] === r && d.exploded[1] === c;
            const num = d.adj[r][c];
            const key = `${r}-${c}`;
            const delayMs = wave && wave.has(key) ? wave.get(key) : null;

            let cls = 'mn-cell';
            if (isRev) {
                cls += ' mn-rev';
                if (isMine) cls += isBoom ? ' mn-boom' : ' mn-mine';
                if (delayMs !== null) cls += ' mn-flip-3d';
            } else {
                cls += ' mn-hidden';
                if (isFlag) cls += ' mn-flagged';
                if (d.finished && isFlag && !isMine) cls += ' mn-wrong-flag';
            }
            if (btn.className !== cls) btn.className = cls;
            btn.style.animationDelay = delayMs !== null ? `${delayMs}ms` : '';

            let txt = '';
            let color = '';
            if (isRev) {
                if (isMine) txt = '💣';
                else if (num > 0) {
                    txt = String(num);
                    color = NUM_COLORS[num] || '#f8fafc';
                }
            } else if (isFlag) {
                txt = (d.finished && !isMine) ? '✕' : '🚩';
            }
            if (btn.textContent !== txt) btn.textContent = txt;
            if (btn.style.color !== color) btn.style.color = color;
        }
    }

    if (bar && bar.children && bar.children.length >= 2) {
        const digCls = `mn-mode-btn${!d.flagMode ? ' mn-mode-active-dig' : ''}`;
        const flagCls = `mn-mode-btn${d.flagMode ? ' mn-mode-active-flag' : ''}`;
        if (bar.children[0].className !== digCls) bar.children[0].className = digCls;
        if (bar.children[1].className !== flagCls) bar.children[1].className = flagCls;
    }
}

function toggleFlagAt(r, c) {
    const d = ArcadeState.data;
    if (d.finished || d.revealed[r][c]) return;
    d.flagged[r][c] = !d.flagged[r][c];
    playSound(d.flagged[r][c] ? 'pop' : 'erase');
    triggerVibe(14);
    updateMinesHUD();
    renderMines();
}

export function revealMinesFlood(sr, sc) {
    const d = ArcadeState.data;
    const wave = new Map();
    const queue = [[sr, sc, 0]];
    let hitMine = null;

    while (queue.length > 0) {
        const [r, c, dist] = queue.shift();
        if (d.revealed[r][c] || d.flagged[r][c]) continue;
        d.revealed[r][c] = true;
        wave.set(`${r}-${c}`, Math.min(340, dist * 32));
        if (d.mines[r][c]) {
            hitMine = [r, c];
            break;
        }
        if (d.adj[r][c] === 0) {
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nr < d.rows && nc >= 0 && nc < d.cols && !d.revealed[nr][nc] && !d.flagged[nr][nc]) {
                        queue.push([nr, nc, dist + 1]);
                    }
                }
            }
        }
    }
    return { wave, hitMine };
}

function checkMinesVictory() {
    const d = ArcadeState.data;
    let hiddenSafe = 0;
    for (let r = 0; r < d.rows; r++) {
        for (let c = 0; c < d.cols; c++) {
            if (!d.mines[r][c] && !d.revealed[r][c]) hiddenSafe++;
        }
    }
    if (hiddenSafe === 0) {
        d.finished = true;
        clearInterval(ArcadeState.raceInterval);
        for (let r = 0; r < d.rows; r++) {
            for (let c = 0; c < d.cols; c++) if (d.mines[r][c]) d.flagged[r][c] = true;
        }
        const st = appStats.arcade.mines || (appStats.arcade.mines = { played: 0, wins: 0, losses: 0, draws: 0 });
        if (!st.bestTimeSec || d.elapsedSec < st.bestTimeSec) st.bestTimeSec = d.elapsedSec;
        const score = Math.max(100, d.mineCount * 100 - d.elapsedSec * 2);
        st.bestScore = Math.max(st.bestScore || 0, score);
        saveStats();
        showFloatingScoreBadge('CAMPO BONIFICATO!', 'cyan');
        updateMinesHUD();
        renderMines();
        finishArcadeGame('X', 'CAMPO BONIFICATO!', `Tutte le ${d.mineCount} mine disinnescate in ${d.elapsedSec}s!`, `Record: ${st.bestTimeSec}s`);
        return true;
    }
    return false;
}

function triggerBoom(hitR, hitC) {
    const d = ArcadeState.data;
    d.finished = true;
    d.exploded = [hitR, hitC];
    clearInterval(ArcadeState.raceInterval);
    for (let r = 0; r < d.rows; r++) {
        for (let c = 0; c < d.cols; c++) {
            if (d.mines[r][c] && !d.flagged[r][c]) d.revealed[r][c] = true;
        }
    }
    playSound('explode');
    triggerVibe([45, 30, 55]);
    updateMinesHUD();
    renderMines();
    finishArcadeGame('O', 'MINA ATTIVATA!', `Esplosione dopo ${d.elapsedSec}s • Riprova!`);
}

export function handleMinesTap(r, c) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.finished) return;

    // Chording su numero già scoperto
    if (d.revealed[r][c]) {
        const num = d.adj[r][c];
        if (num <= 0) return;
        let flags = 0;
        const hiddenNeighbors = [];
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                const nr = r + dr, nc = c + dc;
                if (nr < 0 || nr >= d.rows || nc < 0 || nc >= d.cols) continue;
                if (d.flagged[nr][nc]) flags++;
                else if (!d.revealed[nr][nc]) hiddenNeighbors.push([nr, nc]);
            }
        }
        if (flags !== num || !hiddenNeighbors.length) return;
        const wave = new Map();
        for (const [nr, nc] of hiddenNeighbors) {
            const res = revealMinesFlood(nr, nc);
            res.wave.forEach((v, k) => wave.set(k, v));
            if (res.hitMine) {
                d.waveDelay = wave;
                triggerBoom(res.hitMine[0], res.hitMine[1]);
                return;
            }
        }
        d.waveDelay = wave;
        playSound('pop');
        triggerVibe(10);
        if (!checkMinesVictory()) { updateMinesHUD(); renderMines(); }
        return;
    }

    if (d.flagMode) {
        toggleFlagAt(r, c);
        return;
    }
    if (d.flagged[r][c]) return;

    if (!d.started) {
        const gen = generateMineBoard(d.rows, d.cols, d.mineCount, r, c);
        d.mines = gen.mines;
        d.adj = gen.adj;
        d.started = true;
        d.startTs = Date.now();
        startLiveTimer();
    }

    const res = revealMinesFlood(r, c);
    d.waveDelay = res.wave;
    if (res.hitMine) {
        triggerBoom(res.hitMine[0], res.hitMine[1]);
        return;
    }
    playSound(res.wave.size >= 6 ? 'win-small' : 'pop');
    triggerVibe(10);
    if (!checkMinesVictory()) {
        updateMinesHUD();
        renderMines();
    }
}

registerGame('mines', {
    init: initMines,
    render: renderMines,
    updateHUD: updateMinesHUD,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            rows: d.rows, cols: d.cols, mineCount: d.mineCount,
            mines: d.mines, adj: d.adj, revealed: d.revealed, flagged: d.flagged,
            started: d.started, elapsedSec: d.elapsedSec, flagMode: d.flagMode,
            finished: d.finished
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        Object.assign(d, s);
        d.exploded = null;
        d.waveDelay = null;
        d.startTs = d.started ? Date.now() - (d.elapsedSec || 0) * 1000 : 0;
        if (d.started && !d.finished) startLiveTimer();
        updateMinesHUD();
        renderMines();
    }
});
