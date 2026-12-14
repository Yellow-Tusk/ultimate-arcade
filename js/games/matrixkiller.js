// =========================================================================
// MATRIX KILLER (Killer Sudoku 9×9 — Gabbie a Somma Unica, Note Matita,
// Auto-Note Intelligenti, Evidenziazione Gabbia & Modalità Zen)
// =========================================================================
import { ArcadeState, appStats, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    finishArcadeGame, updateHintButton
} from '../core/arcade-engine.js';
import { generateSolvedSudoku, isValidSudokuPlacement } from './sudoku.js';

function shuffleArr(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function emptyNotesGrid() {
    return Array(9).fill(null).map(() => Array(9).fill(null).map(() => []));
}

function getCageSizeConfig(diff) {
    if (diff === 'easy') return { minSize: 1, maxSize: 3, singleChance: 0.28 };
    if (diff === 'medium') return { minSize: 2, maxSize: 4, singleChance: 0.08 };
    if (diff === 'extreme') return { minSize: 2, maxSize: 5, singleChance: 0 };
    return { minSize: 2, maxSize: 5, singleChance: 0.03 }; // hard
}

export function generateKillerCages(solution, diff = 'medium') {
    const { minSize, maxSize, singleChance } = getCageSizeConfig(diff);
    const cageGrid = Array(9).fill(null).map(() => Array(9).fill(-1));
    const cages = [];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    const allCells = shuffleArr(Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9]));

    for (const [sr, sc] of allCells) {
        if (cageGrid[sr][sc] !== -1) continue;

        const cid = cages.length;
        const cells = [[sr, sc]];
        const usedDigits = new Set([solution[sr][sc]]);
        cageGrid[sr][sc] = cid;

        let targetLen = minSize + Math.floor(Math.random() * (maxSize - minSize + 1));
        if (minSize === 1 && Math.random() >= singleChance) {
            targetLen = Math.max(2, targetLen);
        }

        while (cells.length < targetLen) {
            const frontier = [];
            for (const [cr, cc] of cells) {
                for (const [dr, dc] of dirs) {
                    const nr = cr + dr;
                    const nc = cc + dc;
                    if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9 && cageGrid[nr][nc] === -1) {
                        const d = solution[nr][nc];
                        if (!usedDigits.has(d)) {
                            frontier.push([nr, nc]);
                        }
                    }
                }
            }
            if (frontier.length === 0) break;
            const [pickR, pickC] = frontier[Math.floor(Math.random() * frontier.length)];
            cageGrid[pickR][pickC] = cid;
            usedDigits.add(solution[pickR][pickC]);
            cells.push([pickR, pickC]);
        }

        cells.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
        const sum = cells.reduce((acc, [r, c]) => acc + solution[r][c], 0);
        cages.push({
            id: cid,
            cells,
            sum,
            anchor: cells[0]
        });
    }

    // Assorbe eventuali celle singole in eccesso nei livelli non-facili se possibile
    if (diff !== 'easy') {
        for (const cage of cages) {
            if (cage.cells.length !== 1) continue;
            const [r, c] = cage.cells[0];
            const val = solution[r][c];
            for (const [dr, dc] of dirs) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= 9 || nc < 0 || nc >= 9) continue;
                const neighborCid = cageGrid[nr][nc];
                if (neighborCid === cage.id) continue;
                const nb = cages[neighborCid];
                if (!nb || nb.cells.length >= maxSize) continue;
                const hasDup = nb.cells.some(([cr, cc]) => solution[cr][cc] === val);
                if (!hasDup) {
                    cageGrid[r][c] = neighborCid;
                    nb.cells.push([r, c]);
                    nb.cells.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
                    nb.anchor = nb.cells[0];
                    nb.sum += val;
                    cage.cells = [];
                    cage.sum = 0;
                    break;
                }
            }
        }
    }

    // Ricompatta gli ID delle gabbie attive
    const activeCages = cages.filter(c => c.cells.length > 0);
    const finalGrid = Array(9).fill(null).map(() => Array(9).fill(0));
    activeCages.forEach((cage, idx) => {
        cage.id = idx;
        cage.cells.forEach(([r, c]) => { finalGrid[r][c] = idx; });
    });

    return { cages: activeCages, cageGrid: finalGrid };
}

function getValidCageDigitSet(cage, board) {
    const used = new Set();
    let placedSum = 0;
    let emptyCount = 0;

    for (const [cr, cc] of cage.cells) {
        const v = board[cr][cc];
        if (v > 0) {
            used.add(v);
            placedSum += v;
        } else {
            emptyCount++;
        }
    }

    const validDigits = new Set();
    if (emptyCount === 0) return validDigits;

    const remSum = cage.sum - placedSum;
    const avail = [];
    for (let d = 1; d <= 9; d++) {
        if (!used.has(d)) avail.push(d);
    }

    function search(idx, countLeft, sumLeft, picked) {
        if (countLeft === 0) {
            if (sumLeft === 0) {
                for (const x of picked) validDigits.add(x);
            }
            return;
        }
        if (sumLeft <= 0 || idx + countLeft > avail.length) return;
        for (let i = idx; i <= avail.length - countLeft; i++) {
            const val = avail[i];
            if (val > sumLeft) break;
            picked.push(val);
            search(i + 1, countLeft - 1, sumLeft - val, picked);
            picked.pop();
        }
    }

    search(0, emptyCount, remSum, []);
    return validDigits;
}

function getKillerCandidates(board, cages, cageGrid, r, c) {
    if (board[r][c] !== 0) return [];
    const cage = cages[cageGrid[r][c]];
    const cageValid = getValidCageDigitSet(cage, board);
    const out = [];
    for (let v = 1; v <= 9; v++) {
        if (cageValid.has(v) && isValidSudokuPlacement(board, r, c, v)) {
            out.push(v);
        }
    }
    return out;
}

export function initMatrixKiller() {
    const solution = generateSolvedSudoku();
    const { cages, cageGrid } = generateKillerCages(solution, ArcadeState.diff);
    const board = Array(9).fill(null).map(() => Array(9).fill(0));
    const fixed = Array(9).fill(null).map(() => Array(9).fill(false));

    // In Facile le gabbie da 1 cella mostrano già la cifra fissa per un avvio immediato
    let totalEmpty = 81;
    if (ArcadeState.diff === 'easy') {
        for (const cage of cages) {
            if (cage.cells.length === 1) {
                const [r, c] = cage.cells[0];
                board[r][c] = solution[r][c];
                fixed[r][c] = true;
                totalEmpty--;
            }
        }
    }

    ArcadeState.data = {
        board,
        fixed,
        solution,
        cages,
        cageGrid,
        notes: emptyNotesGrid(),
        notesMode: false,
        selected: null,
        mistakes: 0,
        maxMistakes: ArcadeState.variants.zen ? 99 : 3,
        errorsMap: {},
        totalEmpty,
        lastPlaced: null,
        history: []
    };

    bindKillerKeyboard();
    renderMatrixKiller();
    updateMatrixKillerHUD();
    scheduleKillerTimer();
}

function scheduleKillerTimer() {
    startArcTimer(18, () => {
        finishArcadeGame('O', 'TEMPO SCADUTO!', 'Il timer Blitz di Matrix Killer è scaduto!');
    });
}

function countRemainingEmpty(board) {
    let rem = 0;
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c] === 0) rem++;
        }
    }
    return rem;
}

export function updateMatrixKillerHUD() {
    const d = ArcadeState.data;
    const turnBox = document.getElementById('arc-turn-box');
    if (turnBox) turnBox.classList.add('hidden');
    const statusEl = document.getElementById('game-status-text');
    const diffNames = { easy: 'Facile', medium: 'Media', hard: 'Difficile', extreme: 'Estrema' };
    if (statusEl && ArcadeState.isActive) {
        statusEl.textContent = `Singolo • ${diffNames[ArcadeState.diff] || 'Media'}${ArcadeState.variants.zen ? ' • Zen' : ''}`;
    }

    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        const rem = countRemainingEmpty(d.board);
        const solvedByPlayer = Math.max(0, (d.totalEmpty || 1) - rem);
        const pct = Math.min(100, Math.round((solvedByPlayer / Math.max(1, d.totalEmpty)) * 100));
        const errStr = d.maxMistakes >= 90 ? 'Zen' : `Errori: ${d.mistakes}/${d.maxMistakes}`;

        let cagePill = '';
        if (d.selected) {
            const [sr, sc] = d.selected;
            const cage = d.cages[d.cageGrid[sr][sc]];
            if (cage) {
                const curSum = cage.cells.reduce((acc, [cr, cc]) => {
                    const err = d.errorsMap?.[`${cr}-${cc}`];
                    return acc + (!err ? d.board[cr][cc] : 0);
                }, 0);
                const left = cage.sum - curSum;
                cagePill = `<span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/40 text-fuchsia-300">Gabbia: ${cage.sum}${left > 0 ? ` (−${left})` : ' ✓'}</span>`;
            }
        }

        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Completato: ${pct}%</span>
            ${cagePill}
            <span class="px-2 py-1 rounded ${d.mistakes > 0 && d.maxMistakes < 90 ? 'bg-red-600/20 border-red-500/50 text-red-300' : 'bg-amber-500/10 border-amber-500/40 text-amber-400'}">${errStr}</span>
        `;
    }

    updateHintButton();

    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) {
        const canU = (d.history || []).length > 0 && ArcadeState.isActive && !ArcadeState.isThinking;
        undoBtn.classList.toggle('hidden', !canU);
    }
}

export function renderMatrixKiller() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (footer) footer.innerHTML = '';

    const canAct = canArcadeHumanAct();
    const sel = d.selected;
    const selVal = sel ? d.board[sel[0]][sel[1]] : 0;
    const selBoxR = sel ? Math.floor(sel[0] / 3) : -1;
    const selBoxC = sel ? Math.floor(sel[1] / 3) : -1;
    const selCageId = sel ? d.cageGrid[sel[0]][sel[1]] : -1;

    const digitCounts = Array(10).fill(0);
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const v = d.board[r][c];
            if (v >= 1 && v <= 9 && !d.errorsMap?.[`${r}-${c}`]) digitCounts[v]++;
        }
    }

    const shell = document.createElement('div');
    shell.className = 'sdk-shell kls-shell';

    const boardEl = document.createElement('div');
    boardEl.className = 'sdk-board kls-board';

    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const val = d.board[r][c];
            const isFixed = d.fixed[r][c];
            const cid = d.cageGrid[r][c];
            const cage = d.cages[cid];
            const isAnchor = cage && cage.anchor[0] === r && cage.anchor[1] === c;

            const isSel = sel && sel[0] === r && sel[1] === c;
            const isPeer = sel && !isSel && (sel[0] === r || sel[1] === c || (Math.floor(r / 3) === selBoxR && Math.floor(c / 3) === selBoxC));
            const isSameCage = sel && !isSel && cid === selCageId;
            const isCageDone = cage && cage.cells.every(([cr, cc]) => d.board[cr][cc] > 0 && !d.errorsMap?.[`${cr}-${cc}`]);
            const isSameNum = selVal > 0 && val === selVal && !isSel;
            const isErr = !!(d.errorsMap && d.errorsMap[`${r}-${c}`]);
            const isLast = d.lastPlaced && d.lastPlaced[0] === r && d.lastPlaced[1] === c;

            const cageTop = r === 0 || d.cageGrid[r - 1][c] !== cid;
            const cageBottom = r === 8 || d.cageGrid[r + 1][c] !== cid;
            const cageLeft = c === 0 || d.cageGrid[r][c - 1] !== cid;
            const cageRight = c === 8 || d.cageGrid[r][c + 1] !== cid;

            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'sdk-cell kls-cell'
                + (c === 2 || c === 5 ? ' sdk-box-r' : '')
                + (r === 2 || r === 5 ? ' sdk-box-b' : '')
                + (isAnchor ? ' kls-anchor-cell' : '')
                + (isFixed ? ' sdk-fixed' : ' sdk-user')
                + (isPeer ? ' sdk-peer' : '')
                + (isSameCage ? ' kls-same-cage' : '')
                + (isCageDone ? ' kls-cage-done' : '')
                + (isSameNum ? ' sdk-same' : '')
                + (isSel ? ' sdk-selected' : '')
                + (isErr ? ' sdk-error' : '')
                + (isLast ? ' sdk-last-pop' : '');

            // Gabbia tratteggiata interna (overlay assoluto per non interferire coi bordi 3×3)
            const cageFrame = document.createElement('span');
            cageFrame.className = 'kls-cage-frame'
                + (cageTop ? ' kls-b-t' : '')
                + (cageRight ? ' kls-b-r' : '')
                + (cageBottom ? ' kls-b-b' : '')
                + (cageLeft ? ' kls-b-l' : '');
            cell.appendChild(cageFrame);

            if (isAnchor) {
                const sumEl = document.createElement('span');
                sumEl.className = 'kls-cage-sum';
                sumEl.textContent = String(cage.sum);
                cell.appendChild(sumEl);
            }

            if (val > 0) {
                const valEl = document.createElement('span');
                valEl.className = 'kls-val';
                valEl.textContent = String(val);
                cell.appendChild(valEl);
            } else {
                const cellNotes = (d.notes[r] && d.notes[r][c]) || [];
                if (cellNotes.length > 0) {
                    const noteWrap = document.createElement('div');
                    if (cellNotes.length <= 4) {
                        noteWrap.className = 'kls-notes-compact';
                        noteWrap.innerHTML = cellNotes
                            .map(n => `<span class="${selVal === n ? 'kls-note-hl' : ''}">${n}</span>`)
                            .join('');
                    } else {
                        noteWrap.className = 'sdk-notes-grid kls-notes-grid';
                        const setN = new Set(cellNotes);
                        let html = '';
                        for (let n = 1; n <= 9; n++) {
                            html += `<span class="${setN.has(n) && selVal === n ? 'kls-note-hl' : ''}">${setN.has(n) ? n : ''}</span>`;
                        }
                        noteWrap.innerHTML = html;
                    }
                    cell.appendChild(noteWrap);
                }
            }

            cell.onclick = () => klsSelectCell(r, c);
            boardEl.appendChild(cell);
        }
    }
    shell.appendChild(boardEl);

    if (ArcadeState.isActive) {
        const ctrl = document.createElement('div');
        ctrl.className = 'sdk-controls-wrap';
        ctrl.innerHTML = `
            <div class="sdk-tools-row">
                <button type="button" onclick="klsToggleNotes()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn ${d.notesMode ? 'sdk-tool-active' : ''}">
                    <span>✏️ Note: ${d.notesMode ? 'ON' : 'OFF'}</span>
                </button>
                <button type="button" onclick="klsAutoFillNotes()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn" title="Compila candidati possibili">
                    <span>✨ Auto-Note</span>
                </button>
                <button type="button" onclick="klsClearCell()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn">
                    <span>⌫ Cancella</span>
                </button>
            </div>
            <div class="sdk-numpad kls-numpad">
                ${[1,2,3,4,5,6,7,8,9].map(n => {
                    const done = digitCounts[n] >= 9;
                    return `
                        <button type="button" onclick="klsInputDigit(${n})" ${!canAct ? 'disabled' : ''} class="sdk-num-btn ${done ? 'sdk-num-done' : ''} ${d.notesMode ? 'sdk-num-note-mode' : ''}">
                            <span>${n}</span>
                        </button>
                    `;
                }).join('')}
            </div>
        `;
        shell.appendChild(ctrl);
    }

    wrap.appendChild(shell);
}

export function klsSelectCell(r, c) {
    if (!ArcadeState.isActive) return;
    ArcadeState.data.selected = [r, c];
    playSound('erase');
    renderMatrixKiller();
    updateMatrixKillerHUD();
}

export function klsToggleNotes() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    d.notesMode = !d.notesMode;
    playSound('flip');
    triggerVibe(10);
    renderMatrixKiller();
}

export function klsAutoFillNotes() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    saveKillerSnap();
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (!d.fixed[r][c] && d.board[r][c] === 0) {
                d.notes[r][c] = getKillerCandidates(d.board, d.cages, d.cageGrid, r, c);
            }
        }
    }
    playSound('merge');
    triggerVibe(12);
    renderMatrixKiller();
}

export function klsClearCell() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (!d.selected) return;
    const [r, c] = d.selected;
    if (d.fixed[r][c]) {
        playSound('error');
        return;
    }
    saveKillerSnap();
    d.board[r][c] = 0;
    d.notes[r][c] = [];
    if (d.errorsMap) delete d.errorsMap[`${r}-${c}`];
    playSound('erase');
    renderMatrixKiller();
    updateMatrixKillerHUD();
}

function pruneAllKillerNotes(d) {
    const cageValidSets = d.cages.map(cage => getValidCageDigitSet(cage, d.board));
    for (let rr = 0; rr < 9; rr++) {
        for (let cc = 0; cc < 9; cc++) {
            const list = d.notes[rr]?.[cc];
            if (!list || list.length === 0) continue;
            if (d.board[rr][cc] !== 0) {
                d.notes[rr][cc] = [];
                continue;
            }
            const cageValid = cageValidSets[d.cageGrid[rr][cc]];
            d.notes[rr][cc] = list.filter(n => cageValid.has(n) && isValidSudokuPlacement(d.board, rr, cc, n));
        }
    }
}

function saveKillerSnap() {
    const d = ArcadeState.data;
    d.history.push({
        board: d.board.map(r => r.slice()),
        notes: d.notes.map(r => r.map(arr => arr.slice())),
        errorsMap: { ...(d.errorsMap || {}) },
        mistakes: d.mistakes
    });
    if (d.history.length > 25) d.history.shift();
}

export function klsInputDigit(digit) {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (!d.selected) {
        playSound('error');
        showArcToast('Seleziona prima una casella vuota!');
        return;
    }
    const [r, c] = d.selected;
    if (d.fixed[r][c]) {
        playSound('error');
        return;
    }

    if (d.notesMode) {
        if (d.board[r][c] !== 0) return;
        saveKillerSnap();
        const cur = new Set(d.notes[r][c] || []);
        if (cur.has(digit)) cur.delete(digit);
        else cur.add(digit);
        d.notes[r][c] = Array.from(cur).sort((a, b) => a - b);
        playSound('flip');
        triggerVibe(8);
        renderMatrixKiller();
        return;
    }

    if (d.board[r][c] === digit) return;
    saveKillerSnap();

    const isCorrect = digit === d.solution[r][c];
    if (!isCorrect) {
        d.mistakes = (d.mistakes || 0) + 1;
        d.board[r][c] = digit;
        d.errorsMap[`${r}-${c}`] = true;

        playSound('error');
        triggerVibe(35);

        if (d.mistakes >= d.maxMistakes) {
            renderMatrixKiller();
            updateMatrixKillerHUD();
            finishArcadeGame('O', 'TROPPI ERRORI!', `Hai commesso ${d.maxMistakes} errori in Matrix Killer.`);
            return;
        }

        showArcToast(`❌ Cifra errata! Errori: ${d.mistakes}/${d.maxMistakes}`);
        renderMatrixKiller();
        updateMatrixKillerHUD();
        return;
    }

    d.board[r][c] = digit;
    d.notes[r][c] = [];
    if (d.errorsMap) delete d.errorsMap[`${r}-${c}`];
    pruneAllKillerNotes(d);
    d.lastPlaced = [r, c];

    const cage = d.cages[d.cageGrid[r][c]];
    const cageDone = cage && cage.cells.every(([cr, cc]) => d.board[cr][cc] > 0 && !d.errorsMap?.[`${cr}-${cc}`]);
    const rowDone = d.board[r].every((v, ci) => v > 0 && !d.errorsMap?.[`${r}-${ci}`]);
    const colDone = d.board.every((row, ri) => row[c] > 0 && !d.errorsMap?.[`${ri}-${c}`]);
    if (cageDone || rowDone || colDone) {
        playSound('merge');
        triggerVibe(20);
    } else {
        playSound('place');
        triggerVibe(12);
    }

    const rem = countRemainingEmpty(d.board);
    const hasErrs = Object.keys(d.errorsMap || {}).length > 0;
    if (rem === 0 && !hasErrs) {
        const st = appStats.arcade.matrixkiller || {};
        if (['medium', 'hard', 'extreme'].includes(ArcadeState.diff)) st.medWins = (st.medWins || 0) + 1;
        if (['hard', 'extreme'].includes(ArcadeState.diff)) st.hardWins = (st.hardWins || 0) + 1;
        if (ArcadeState.diff === 'extreme') st.extremeWins = (st.extremeWins || 0) + 1;
        if (d.mistakes === 0) st.perfectWins = (st.perfectWins || 0) + 1;
        if (ArcadeState.variants.zen) st.zenWins = (st.zenWins || 0) + 1;
        renderMatrixKiller();
        updateMatrixKillerHUD();
        finishArcadeGame('X', 'MATRIX KILLER RISOLTO!', `Griglia Killer 9×9 completata con ${d.mistakes} errori!`, `Griglie completate: ${(st.wins || 0) + 1}`);
        return;
    }

    renderMatrixKiller();
    updateMatrixKillerHUD();
    scheduleKillerTimer();
}

let _klsKeysBound = false;
function bindKillerKeyboard() {
    if (_klsKeysBound || typeof window === 'undefined') return;
    _klsKeysBound = true;
    window.addEventListener('keydown', (e) => {
        if (ArcadeState.currentGame !== 'matrixkiller' || !ArcadeState.isActive) return;
        if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
        if (e.key >= '1' && e.key <= '9') {
            klsInputDigit(Number(e.key));
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
            klsClearCell();
        } else if (e.key === 'n' || e.key === 'N') {
            klsToggleNotes();
        }
    });
}

registerGame('matrixkiller', {
    init: initMatrixKiller,
    render: renderMatrixKiller,
    updateHUD: updateMatrixKillerHUD,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.notes = snap.notes;
        d.errorsMap = snap.errorsMap;
        d.mistakes = snap.mistakes;
        playSound('erase');
        renderMatrixKiller();
        updateMatrixKillerHUD();
    }
});
