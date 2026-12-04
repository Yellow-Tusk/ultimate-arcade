// =========================================================================
// 2048 CYBER (4x4 Matrix + Spawn Pop & Merge Pulse Animations!)
// =========================================================================
import { ArcadeState, appStats, saveStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { showArcToast, finishArcadeGame } from '../core/arcade-engine.js';

export function init2048() {
    const grid = Array(4).fill(null).map(() => Array(4).fill(0));
    ArcadeState.data = {
        grid,
        score: 0,
        maxTile: 2,
        moves: 0,
        reached2048: false,
        empCharges: ArcadeState.variants.powerups ? 1 : 0,
        history: [],
        touchStart: null,
        lastSpawn: null,
        lastMerged: []
    };
    if (ArcadeState.variants.bh) {
        const br = Math.floor(Math.random() * 4), bc = Math.floor(Math.random() * 4);
        grid[br][bc] = 'BH';
    }
    spawn2048Tile(grid);
    ArcadeState.data.lastSpawn = spawn2048Tile(grid);
    const tb = document.getElementById('arc-turn-box');
    if (tb) tb.classList.add('hidden');
    render2048();
    update2048HUD();
}

function spawn2048Tile(grid) {
    const empty = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (grid[r][c] === 0) empty.push([r, c]);
    if (empty.length === 0) return null;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    return [r, c];
}

export function update2048HUD() {
    const d = ArcadeState.data;
    const best = Math.max(d.score, appStats.arcade.game2048.bestScore || 0);
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Punti: ${d.score}</span>
            <span class="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">Record: ${best}</span>
            <span class="px-2.5 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">Mosse: ${d.moves}</span>
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        if (d.history.length > 0 && ArcadeState.isActive && ArcadeState.mode !== 'online') undoBtn.classList.remove('hidden');
        else undoBtn.classList.add('hidden');
    }

    const pBar = document.getElementById('arc-powerups-bar');
    const pBtns = document.getElementById('arc-powerups-buttons');
    if (pBar && pBtns && ArcadeState.variants.powerups) {
        pBar.classList.remove('hidden');
        pBtns.innerHTML = `<button onclick="use2048EMP()" class="px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 bg-cyan-500/10 border-cyan-500/40 text-cyan-400 ${d.empCharges <= 0 ? 'opacity-50' : ''} active:scale-95"><i data-lucide="zap" class="w-3.5 h-3.5"></i> Impulso EMP (${d.empCharges})</button>`;
        if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
    } else if (pBar) {
        pBar.classList.add('hidden');
    }
}

export function use2048EMP() {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || d.empCharges <= 0) { playSound('error'); return; }
    let removed = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        if (d.grid[r][c] === 2 || d.grid[r][c] === 4) { d.grid[r][c] = 0; removed++; }
    }
    if (removed === 0) { playSound('error'); showArcToast('Nessuna cella 2 o 4 da rimuovere!'); return; }
    d.empCharges--;
    d.lastMerged = [];
    d.lastSpawn = null;
    playSound('explode');
    showArcToast(`⚡ Impulso EMP: rimosse ${removed} celle minori!`);
    if (!d.grid.some(row => row.some(v => typeof v === 'number' && v > 0))) d.lastSpawn = spawn2048Tile(d.grid);
    render2048();
    update2048HUD();
}

export function undo2048() {
    const d = ArcadeState.data;
    if (!ArcadeState.isActive || d.history.length === 0) return;
    const prev = d.history.pop();
    d.grid = prev.grid;
    d.score = prev.score;
    d.moves = prev.moves;
    d.lastSpawn = null;
    d.lastMerged = [];
    playSound('pop');
    render2048();
    update2048HUD();
}

export function render2048() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    if (!wrap) return;
    wrap.innerHTML = '';
    const board = document.createElement('div');
    board.className = 'g2048-board';

    const mergedSet = new Set((d.lastMerged || []).map(([r, c]) => `${r}-${c}`));
    const spawnKey = d.lastSpawn ? `${d.lastSpawn[0]}-${d.lastSpawn[1]}` : '';

    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const v = d.grid[r][c];
            const key = `${r}-${c}`;
            const cell = document.createElement('div');
            let cls = 'g2048-cell';
            if (v === 'BH') {
                cell.innerHTML = '<span class="black-hole" style="width:55%;height:55%;"></span>';
            } else if (v > 0) {
                cls += ` t2048-${Math.min(v, 2048)}`;
                if (mergedSet.has(key)) cls += ' tile-merge';
                else if (key === spawnKey) cls += ' tile-spawn';
                cell.textContent = v;
            }
            cell.className = cls;
            board.appendChild(cell);
        }
    }

    board.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) d.touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });
    board.addEventListener('touchend', (e) => {
        if (!d.touchStart || e.changedTouches.length === 0) return;
        const dx = e.changedTouches[0].clientX - d.touchStart.x;
        const dy = e.changedTouches[0].clientY - d.touchStart.y;
        d.touchStart = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;
        if (Math.abs(dx) > Math.abs(dy)) move2048(dx > 0 ? 'right' : 'left');
        else move2048(dy > 0 ? 'down' : 'up');
    }, { passive: true });
    wrap.appendChild(board);

    const footer = document.getElementById('arc-controls-footer');
    if (footer) {
        footer.innerHTML = `
            <div class="grid grid-cols-3 gap-2 w-48 mt-1">
                <div></div>
                <button onclick="move2048('up')" class="py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold flex items-center justify-center active:scale-95"><i data-lucide="arrow-up" class="w-5 h-5"></i></button>
                <div></div>
                <button onclick="move2048('left')" class="py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold flex items-center justify-center active:scale-95"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
                <button onclick="move2048('down')" class="py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold flex items-center justify-center active:scale-95"><i data-lucide="arrow-down" class="w-5 h-5"></i></button>
                <button onclick="move2048('right')" class="py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold flex items-center justify-center active:scale-95"><i data-lucide="arrow-right" class="w-5 h-5"></i></button>
            </div>
            <p class="text-[10px] opacity-60 mt-2">Usa Frecce / WASD, Swipe sul tabellone o i tasti direzionali</p>
        `;
    }
    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}

function slide2048Line(line) {
    const out = [...line];
    const mergedIndices = [];
    let gained = 0;
    let segStart = 0;
    for (let i = 0; i <= line.length; i++) {
        if (i === line.length || line[i] === 'BH') {
            const seg = line.slice(segStart, i).filter(v => v !== 0);
            const merged = [];
            for (let j = 0; j < seg.length; j++) {
                if (j + 1 < seg.length && seg[j] === seg[j + 1]) {
                    const nv = seg[j] * 2;
                    mergedIndices.push(segStart + merged.length);
                    merged.push(nv);
                    gained += nv;
                    j++;
                } else {
                    merged.push(seg[j]);
                }
            }
            while (merged.length < (i - segStart)) merged.push(0);
            for (let k = 0; k < merged.length; k++) out[segStart + k] = merged[k];
            segStart = i + 1;
        }
    }
    return { out, gained, mergedIndices };
}

function can2048Move(grid) {
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const v = grid[r][c];
            if (v === 0) return true;
            if (v === 'BH') continue;
            if (r < 3 && grid[r + 1][c] === v) return true;
            if (c < 3 && grid[r][c + 1] === v) return true;
        }
    }
    return false;
}

export function move2048(dir) {
    if (!ArcadeState.isActive || ArcadeState.currentGame !== 'game2048') return;
    const d = ArcadeState.data;
    const snap = d.grid.map(row => [...row]);
    let moved = false, totalGain = 0;
    const mergedCoords = [];

    for (let i = 0; i < 4; i++) {
        let line = [];
        for (let j = 0; j < 4; j++) {
            if (dir === 'left') line.push(d.grid[i][j]);
            else if (dir === 'right') line.push(d.grid[i][3 - j]);
            else if (dir === 'up') line.push(d.grid[j][i]);
            else line.push(d.grid[3 - j][i]);
        }
        const { out, gained, mergedIndices } = slide2048Line(line);
        totalGain += gained;
        const mSet = new Set(mergedIndices);
        for (let j = 0; j < 4; j++) {
            let r = i, c = j;
            if (dir === 'right') c = 3 - j;
            else if (dir === 'up') { r = j; c = i; }
            else if (dir === 'down') { r = 3 - j; c = i; }
            if (d.grid[r][c] !== out[j]) moved = true;
            d.grid[r][c] = out[j];
            if (mSet.has(j)) mergedCoords.push([r, c]);
        }
    }

    if (!moved) return;
    d.history.push({ grid: snap, score: d.score, moves: d.moves });
    if (d.history.length > 5) d.history.shift();
    d.score += totalGain;
    d.moves++;
    d.lastMerged = mergedCoords;
    playSound(totalGain > 0 ? 'merge' : 'pop');
    if (totalGain > 0) triggerVibe(25);

    if (ArcadeState.variants.bh && d.moves % 15 === 0) {
        let bhPos = null;
        const zeros = [];
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
            if (d.grid[r][c] === 'BH') bhPos = [r, c];
            else if (d.grid[r][c] === 0) zeros.push([r, c]);
        }
        if (bhPos && zeros.length > 0) {
            const dest = zeros[Math.floor(Math.random() * zeros.length)];
            d.grid[bhPos[0]][bhPos[1]] = 0;
            d.grid[dest[0]][dest[1]] = 'BH';
            showArcToast('🌀 Il Buco Nero si è teletrasportato!');
        }
    }

    d.lastSpawn = spawn2048Tile(d.grid);

    let maxT = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (typeof d.grid[r][c] === 'number' && d.grid[r][c] > maxT) maxT = d.grid[r][c];
    d.maxTile = Math.max(d.maxTile, maxT);

    if (d.score > (appStats.arcade.game2048.bestScore || 0)) appStats.arcade.game2048.bestScore = d.score;
    if (d.maxTile > (appStats.arcade.game2048.maxTile || 0)) appStats.arcade.game2048.maxTile = d.maxTile;
    saveStats();

    if (maxT >= 2048 && !d.reached2048) {
        d.reached2048 = true;
        showArcToast('🏆 HAI RAGGIUNTO 2048! Continua per il record assoluto!');
        if (window.confetti) window.confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
    }

    render2048();
    update2048HUD();
    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(ArcadeState.mySymbol || 'X') === true) return;

    if (!can2048Move(d.grid)) {
        if (AppCallbacks.on2048NoMoves && AppCallbacks.on2048NoMoves() === true) return;
        finishArcadeGame(d.reached2048 ? 'WIN' : 'LOSE', d.reached2048 ? '2048 CONQUISTATO!' : 'GAME OVER', `Punteggio Finale: ${d.score} • Cella Max: ${d.maxTile}`, `Record Personale: ${appStats.arcade.game2048.bestScore}`);
    }
}

export function bind2048Keyboard() {
    window.addEventListener('keydown', (e) => {
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'game2048') return;
        const map = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
        if (map[e.key]) {
            e.preventDefault();
            move2048(map[e.key]);
        }
    });
}

registerGame('game2048', {
    init: init2048,
    render: render2048,
    updateHUD: update2048HUD,
    undo: undo2048,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({ grid: d.grid, seedGrid: d.seedGrid || d.grid });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        if (s.grid) d.grid = s.grid;
        d.lastSpawn = null;
        d.lastMerged = [];
        render2048();
        update2048HUD();
    }
});
