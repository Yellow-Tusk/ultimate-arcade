// =========================================================================
// CROWN (Queens Puzzle — 1 Corona per Riga, Colonna e Regione Colorata,
// Nessuna Corona Adiacente anche in Diagonale + Auto-× & Verifica Conflitti)
// =========================================================================
import { ArcadeState, appStats, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer, finishArcadeGame, updateHintButton
} from '../core/arcade-engine.js';

function shuffleArr(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function getGridSizeForDiff(diff) {
    if (diff === 'easy') return 6;
    if (diff === 'medium') return 7;
    if (diff === 'extreme') return 9;
    return 8; // hard
}

// Genera una disposizione valida di N regine (1 per riga/colonna, mai adiacenti)
function generateNonTouchingQueens(n) {
    const cols = new Array(n).fill(-1);
    const usedCol = new Array(n).fill(false);

    function backtrack(r) {
        if (r === n) return true;
        const candidates = shuffleArr(Array.from({ length: n }, (_, i) => i));
        for (const c of candidates) {
            if (usedCol[c]) continue;
            if (r > 0 && Math.abs(c - cols[r - 1]) <= 1) continue;
            cols[r] = c;
            usedCol[c] = true;
            if (backtrack(r + 1)) return true;
            usedCol[c] = false;
            cols[r] = -1;
        }
        return false;
    }

    backtrack(0);
    return cols;
}

// Espande N regioni contigue a partire dalle posizioni delle N regine
function buildRegionsFromSeeds(n, queenCols) {
    const regions = Array(n).fill(null).map(() => Array(n).fill(-1));
    const frontiers = Array.from({ length: n }, () => []);
    const sizes = new Array(n).fill(1);
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (let r = 0; r < n; r++) {
        const c = queenCols[r];
        regions[r][c] = r;
        for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                frontiers[r].push([nr, nc]);
            }
        }
    }

    let remaining = n * n - n;
    while (remaining > 0) {
        // Privilegia le regioni più piccole per mantenere forme equilibrate e interessanti
        const activeRegs = [];
        for (let reg = 0; reg < n; reg++) {
            frontiers[reg] = frontiers[reg].filter(([fr, fc]) => regions[fr][fc] === -1);
            if (frontiers[reg].length > 0) activeRegs.push(reg);
        }
        if (activeRegs.length === 0) break;

        activeRegs.sort((a, b) => sizes[a] - sizes[b]);
        const pool = activeRegs.slice(0, Math.min(3, activeRegs.length));
        const pickReg = pool[Math.floor(Math.random() * pool.length)];
        const fList = frontiers[pickReg];
        const [cr, cc] = fList.splice(Math.floor(Math.random() * fList.length), 1)[0];
        if (regions[cr][cc] !== -1) continue;

        regions[cr][cc] = pickReg;
        sizes[pickReg]++;
        remaining--;

        for (const [dr, dc] of dirs) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] === -1) {
                frontiers[pickReg].push([nr, nc]);
            }
        }
    }

    return regions;
}

function countCrownSolutions(regions, n, limit = 2) {
    const usedCol = new Array(n).fill(false);
    const usedReg = new Array(n).fill(false);
    const placed = new Array(n).fill(-1);
    let count = 0;

    function solve(r) {
        if (count >= limit) return;
        if (r === n) {
            count++;
            return;
        }
        for (let c = 0; c < n; c++) {
            if (usedCol[c]) continue;
            if (r > 0 && Math.abs(c - placed[r - 1]) <= 1) continue;
            const reg = regions[r][c];
            if (usedReg[reg]) continue;

            placed[r] = c;
            usedCol[c] = true;
            usedReg[reg] = true;
            solve(r + 1);
            usedCol[c] = false;
            usedReg[reg] = false;
            placed[r] = -1;
            if (count >= limit) return;
        }
    }

    solve(0);
    return count;
}

export function generateCrownPuzzle(n) {
    let bestPuzzle = null;
    for (let attempt = 0; attempt < 45; attempt++) {
        const solution = generateNonTouchingQueens(n);
        const regions = buildRegionsFromSeeds(n, solution);
        bestPuzzle = { regions, solution };
        if (countCrownSolutions(regions, n, 2) === 1) {
            return bestPuzzle;
        }
    }
    return bestPuzzle;
}

function computeConflicts(grid, regions, n) {
    const queens = [];
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (grid[r][c] === 2) queens.push([r, c, regions[r][c]]);
        }
    }
    const conflicts = new Set();
    for (let i = 0; i < queens.length; i++) {
        const [r1, c1, reg1] = queens[i];
        for (let j = i + 1; j < queens.length; j++) {
            const [r2, c2, reg2] = queens[j];
            const sameRow = r1 === r2;
            const sameCol = c1 === c2;
            const sameReg = reg1 === reg2;
            const touching = Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1;
            if (sameRow || sameCol || sameReg || touching) {
                conflicts.add(`${r1}-${c1}`);
                conflicts.add(`${r2}-${c2}`);
            }
        }
    }
    return { queensCount: queens.length, conflicts };
}

export function initCrown() {
    const n = getGridSizeForDiff(ArcadeState.diff);
    const { regions, solution } = generateCrownPuzzle(n);
    const grid = Array(n).fill(null).map(() => Array(n).fill(0)); // 0=vuoto, 1=X, 2=corona

    ArcadeState.data = {
        n,
        regions,
        solution,
        grid,
        autoX: true,
        hadConflict: false,
        lastPlaced: null,
        history: []
    };

    renderCrown();
    updateCrownHUD();
    startArcTimer(20, () => {
        finishArcadeGame('O', 'TEMPO SCADUTO!', 'Il timer Blitz di Crown è scaduto!');
    });
}

export function updateCrownHUD() {
    const d = ArcadeState.data;
    const turnBox = document.getElementById('arc-turn-box');
    if (turnBox) turnBox.classList.add('hidden');
    const statusEl = document.getElementById('game-status-text');
    const diffNames = { easy: 'Facile 6×6', medium: 'Media 7×7', hard: 'Difficile 8×8', extreme: 'Estrema 9×9' };
    if (statusEl && ArcadeState.isActive) {
        statusEl.textContent = `Singolo • ${diffNames[ArcadeState.diff] || '8×8'}`;
    }

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        const { queensCount, conflicts } = computeConflicts(d.grid, d.regions, d.n);
        const cCount = conflicts.size;
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-300">Corone: ${queensCount}/${d.n}</span>
            <span class="px-2 py-1 rounded ${cCount > 0 ? 'bg-red-600/20 border-red-500/50 text-red-300' : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'}">${cCount > 0 ? `Conflitti: ${cCount}` : 'Pulito ✓'}</span>
        `;
    }

    updateHintButton();

    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking;
        undoBtn.classList.toggle('hidden', !canU);
    }
}

export function renderCrown() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (footer) footer.innerHTML = '';

    const canAct = canArcadeHumanAct();
    const n = d.n;
    const { conflicts } = computeConflicts(d.grid, d.regions, n);

    const shell = document.createElement('div');
    shell.className = 'crn-shell';

    const boardEl = document.createElement('div');
    boardEl.className = 'crn-board';
    boardEl.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
    boardEl.style.gridTemplateRows = `repeat(${n}, minmax(0, 1fr))`;

    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            const reg = d.regions[r][c];
            const val = d.grid[r][c];
            const isConf = conflicts.has(`${r}-${c}`);
            const isLast = d.lastPlaced && d.lastPlaced[0] === r && d.lastPlaced[1] === c;

            const bTop = r === 0 || d.regions[r - 1][c] !== reg;
            const bBottom = r === n - 1 || d.regions[r + 1][c] !== reg;
            const bLeft = c === 0 || d.regions[r][c - 1] !== reg;
            const bRight = c === n - 1 || d.regions[r][c + 1] !== reg;

            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = `crn-cell crn-reg-${reg}`
                + (bTop ? ' crn-b-t' : '')
                + (bRight ? ' crn-b-r' : '')
                + (bBottom ? ' crn-b-b' : '')
                + (bLeft ? ' crn-b-l' : '')
                + (val === 1 ? ' crn-marked-x' : '')
                + (val === 2 ? ' crn-has-queen' : '')
                + (isConf ? ' crn-conflict' : '')
                + (isLast ? ' crn-pop' : '');

            if (val === 1) {
                cell.innerHTML = `<span class="crn-x-glyph${isLast ? ' crn-x-pop' : ''}">×</span>`;
            } else if (val === 2) {
                cell.innerHTML = `<span class="crn-queen-glyph${isLast ? ' crn-queen-drop' : ''}">♛</span>`;
            }

            cell.dataset.r = String(r);
            cell.dataset.c = String(c);
            boardEl.appendChild(cell);
        }
    }
    let dragState = null;
    boardEl.addEventListener('pointerdown', (e) => {
        if (!canArcadeHumanAct()) return;
        const cell = e.target.closest('.crn-cell');
        if (!cell) return;
        const r = Number(cell.dataset.r);
        const c = Number(cell.dataset.c);
        dragState = {
            pointerId: e.pointerId,
            startR: r,
            startC: c,
            dragged: false,
            visited: new Set([`${r}-${c}`])
        };
        try { boardEl.setPointerCapture(e.pointerId); } catch (_) {}
    });

    boardEl.addEventListener('pointermove', (e) => {
        if (!dragState || e.pointerId !== dragState.pointerId) return;
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.crn-cell');
        if (!el || !boardEl.contains(el)) return;
        const r = Number(el.dataset.r);
        const c = Number(el.dataset.c);
        const key = `${r}-${c}`;
        if (dragState.visited.has(key)) return;
        dragState.visited.add(key);

        if (!dragState.dragged) {
            dragState.dragged = true;
            saveCrownSnap();
            if (d.grid[dragState.startR][dragState.startC] === 0) {
                d.grid[dragState.startR][dragState.startC] = 1;
                const startEl = boardEl.querySelector(`.crn-cell[data-r="${dragState.startR}"][data-c="${dragState.startC}"]`);
                if (startEl) {
                    startEl.classList.add('crn-marked-x');
                    startEl.innerHTML = '<span class="crn-x-glyph crn-x-pop">×</span>';
                }
            }
        }

        if (d.grid[r][c] === 0) {
            d.grid[r][c] = 1;
            el.classList.add('crn-marked-x');
            el.innerHTML = '<span class="crn-x-glyph crn-x-pop">×</span>';
            playSound('flip');
        }
    });

    const endDrag = (e) => {
        if (!dragState || e.pointerId !== dragState.pointerId) return;
        const st = dragState;
        dragState = null;
        try { boardEl.releasePointerCapture(e.pointerId); } catch (_) {}
        if (st.dragged) {
            updateCrownHUD();
        } else if (e.type === 'pointerup') {
            crnTapCell(st.startR, st.startC);
        }
    };
    boardEl.addEventListener('pointerup', endDrag);
    boardEl.addEventListener('pointercancel', endDrag);

    shell.appendChild(boardEl);

    if (ArcadeState.isActive) {
        const ctrl = document.createElement('div');
        ctrl.className = 'crn-tools-row';
        ctrl.innerHTML = `
            <button type="button" onclick="crnToggleAutoX()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn ${d.autoX ? 'sdk-tool-active' : ''}">
                <span>⚡ Auto-×: ${d.autoX ? 'ON' : 'OFF'}</span>
            </button>
            <button type="button" onclick="crnClearMarks()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn">
                <span>⌫ Pulisci ×</span>
            </button>
            <button type="button" onclick="crnResetBoard()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn">
                <span>↺ Azzera</span>
            </button>
        `;
        shell.appendChild(ctrl);
    }

    wrap.appendChild(shell);
}

function saveCrownSnap() {
    const d = ArcadeState.data;
    d.history.push({
        grid: d.grid.map(r => r.slice()),
        hadConflict: d.hadConflict
    });
    if (d.history.length > 40) d.history.shift();
}

function applyAutoCrosses(grid, regions, n, qr, qc) {
    const qReg = regions[qr][qc];
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (r === qr && c === qc) continue;
            if (grid[r][c] !== 0) continue;
            const sameRow = r === qr;
            const sameCol = c === qc;
            const sameReg = regions[r][c] === qReg;
            const adj = Math.abs(r - qr) <= 1 && Math.abs(c - qc) <= 1;
            if (sameRow || sameCol || sameReg || adj) {
                grid[r][c] = 1;
            }
        }
    }
}

export function crnTapCell(r, c) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    saveCrownSnap();

    const cur = d.grid[r][c];
    const next = (cur + 1) % 3; // 0 -> 1 (X) -> 2 (Corona) -> 0
    d.grid[r][c] = next;
    d.lastPlaced = [r, c];

    if (next === 2 && d.autoX) {
        applyAutoCrosses(d.grid, d.regions, d.n, r, c);
    }

    const { queensCount, conflicts } = computeConflicts(d.grid, d.regions, d.n);
    if (conflicts.size > 0) {
        d.hadConflict = true;
        if (next === 2) {
            playSound('error');
            triggerVibe(28);
            showArcToast('⚠️ Conflitto! Le corone non possono condividere riga, colonna, colore o toccarsi.');
        } else {
            playSound('pop');
        }
    } else if (next === 2) {
        playSound('place');
        triggerVibe(14);
    } else if (next === 1) {
        playSound('flip');
        triggerVibe(6);
    } else {
        playSound('erase');
    }

    if (queensCount === d.n && conflicts.size === 0) {
        const st = appStats.arcade.crown || {};
        if (['medium', 'hard', 'extreme'].includes(ArcadeState.diff)) st.medWins = (st.medWins || 0) + 1;
        if (['hard', 'extreme'].includes(ArcadeState.diff)) st.hardWins = (st.hardWins || 0) + 1;
        if (ArcadeState.diff === 'extreme') st.extremeWins = (st.extremeWins || 0) + 1;
        if (!d.hadConflict) st.perfectWins = (st.perfectWins || 0) + 1;
        renderCrown();
        updateCrownHUD();
        finishArcadeGame('X', 'CORONE INCORONATE!', `Griglia ${d.n}×${d.n} risolta perfettamente!`, `Griglie risolte: ${(st.wins || 0) + 1}`);
        return;
    }

    renderCrown();
    updateCrownHUD();
    startArcTimer(20, () => {
        finishArcadeGame('O', 'TEMPO SCADUTO!', 'Il timer Blitz di Crown è scaduto!');
    });
}

export function crnToggleAutoX() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    d.autoX = !d.autoX;
    playSound('flip');
    triggerVibe(10);
    renderCrown();
}

export function crnClearMarks() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    saveCrownSnap();
    for (let r = 0; r < d.n; r++) {
        for (let c = 0; c < d.n; c++) {
            if (d.grid[r][c] === 1) d.grid[r][c] = 0;
        }
    }
    playSound('erase');
    renderCrown();
    updateCrownHUD();
    startArcTimer(20, () => {
        finishArcadeGame('O', 'TEMPO SCADUTO!', 'Il timer Blitz di Crown è scaduto!');
    });
}

export function crnResetBoard() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    saveCrownSnap();
    d.grid = Array(d.n).fill(null).map(() => Array(d.n).fill(0));
    d.lastPlaced = null;
    playSound('erase');
    renderCrown();
    updateCrownHUD();
    startArcTimer(20, () => {
        finishArcadeGame('O', 'TEMPO SCADUTO!', 'Il timer Blitz di Crown è scaduto!');
    });
}

registerGame('crown', {
    init: initCrown,
    render: renderCrown,
    updateHUD: updateCrownHUD,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.grid = snap.grid;
        d.hadConflict = snap.hadConflict;
        d.lastPlaced = null;
        playSound('erase');
        renderCrown();
        updateCrownHUD();
    }
});
