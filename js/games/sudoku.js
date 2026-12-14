// =========================================================================
// SUDOKU NEON (Regole Ufficiali 9×9 a Soluzione Unica + Note Matita 3×3,
// Evidenziazione Pari/Riga/Colonna/Box, Auto-Pulizia Note & Duello 2G/IA)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, updateHintButton
} from '../core/arcade-engine.js';

function shuffleArr(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

export function isValidSudokuPlacement(board, r, c, val) {
    for (let i = 0; i < 9; i++) {
        if (i !== c && board[r][i] === val) return false;
        if (i !== r && board[i][c] === val) return false;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let rr = br; rr < br + 3; rr++) {
        for (let cc = bc; cc < bc + 3; cc++) {
            if ((rr !== r || cc !== c) && board[rr][cc] === val) return false;
        }
    }
    return true;
}

export function getSudokuCandidates(board, r, c) {
    if (board[r][c] !== 0) return [];
    const used = new Set();
    for (let i = 0; i < 9; i++) {
        if (board[r][i]) used.add(board[r][i]);
        if (board[i][c]) used.add(board[i][c]);
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let rr = br; rr < br + 3; rr++) {
        for (let cc = bc; cc < bc + 3; cc++) {
            if (board[rr][cc]) used.add(board[rr][cc]);
        }
    }
    const out = [];
    for (let v = 1; v <= 9; v++) {
        if (!used.has(v)) out.push(v);
    }
    return out;
}

export function countSudokuSolutions(grid, limit = 2) {
    const b = grid.map(r => r.slice());
    let count = 0;

    function solve() {
        if (count >= limit) return;
        let bestR = -1, bestC = -1, bestCands = null;
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                if (b[r][c] === 0) {
                    const cands = getSudokuCandidates(b, r, c);
                    if (cands.length === 0) return;
                    if (!bestCands || cands.length < bestCands.length) {
                        bestR = r; bestC = c; bestCands = cands;
                        if (cands.length === 1) break;
                    }
                }
            }
            if (bestCands && bestCands.length === 1) break;
        }
        if (bestR === -1) {
            count++;
            return;
        }
        for (const v of bestCands) {
            b[bestR][bestC] = v;
            solve();
            b[bestR][bestC] = 0;
            if (count >= limit) return;
        }
    }
    solve();
    return count;
}

export function generateSolvedSudoku() {
    const b = Array(9).fill(null).map(() => Array(9).fill(0));
    function fill(pos) {
        if (pos === 81) return true;
        const r = Math.floor(pos / 9), c = pos % 9;
        const nums = shuffleArr([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const v of nums) {
            if (isValidSudokuPlacement(b, r, c, v)) {
                b[r][c] = v;
                if (fill(pos + 1)) return true;
                b[r][c] = 0;
            }
        }
        return false;
    }
    fill(0);
    return b;
}

export function generateSudokuPuzzle(targetClues = 34) {
    const solution = generateSolvedSudoku();
    const puzzle = solution.map(r => r.slice());
    const coords = shuffleArr(Array.from({ length: 81 }, (_, i) => i));
    let clues = 81;

    for (const idx of coords) {
        if (clues <= targetClues) break;
        const r = Math.floor(idx / 9), c = idx % 9;
        const backup = puzzle[r][c];
        puzzle[r][c] = 0;
        if (countSudokuSolutions(puzzle, 2) !== 1) {
            puzzle[r][c] = backup;
        } else {
            clues--;
        }
    }
    return { puzzle, solution };
}

function emptyNotesGrid() {
    return Array(9).fill(null).map(() => Array(9).fill(null).map(() => []));
}

function getTargetCluesForMode() {
    if (ArcadeState.diff === 'easy') return 42;
    if (ArcadeState.diff === 'medium') return 33;
    if (ArcadeState.diff === 'extreme') return 22;
    return 27; // hard
}

export function initSudoku() {
    const clues = getTargetCluesForMode();
    const { puzzle, solution } = generateSudokuPuzzle(clues);
    const fixed = puzzle.map(row => row.map(v => v !== 0));
    const totalEmpty = puzzle.reduce((a, row) => a + row.filter(v => v === 0).length, 0);

    ArcadeState.data = {
        board: puzzle.map(r => r.slice()),
        fixed,
        solution,
        notes: emptyNotesGrid(),
        notesMode: false,
        selected: null, // [r, c]
        mistakes: 0,
        maxMistakes: ArcadeState.variants.zen ? 99 : 3,
        errorsMap: {}, // "r-c": true
        totalEmpty,
        lastPlaced: null,
        history: []
    };

    bindSudokuKeyboard();
    renderSudoku();
    updateSudokuHUD();
    scheduleSudokuTimer();
}

function scheduleSudokuTimer() {
    startArcTimer(18, () => {
        finishArcadeGame('O', 'TEMPO SCADUTO!', 'Il timer Blitz di Sudoku è scaduto!');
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

export function updateSudokuHUD() {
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
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Completato: ${pct}%</span>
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

export function renderSudoku() {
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

    // Conta quante volte è presente ogni cifra 1..9 (corrette o piazzate) per oscurare i tasti completati
    const digitCounts = Array(10).fill(0);
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const v = d.board[r][c];
            if (v >= 1 && v <= 9 && !d.errorsMap?.[`${r}-${c}`]) digitCounts[v]++;
        }
    }

    const shell = document.createElement('div');
    shell.className = 'sdk-shell';

    // 1. Griglia 9×9
    const boardEl = document.createElement('div');
    boardEl.className = 'sdk-board';

    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const val = d.board[r][c];
            const isFixed = d.fixed[r][c];
            const isSel = sel && sel[0] === r && sel[1] === c;
            const isPeer = sel && !isSel && (sel[0] === r || sel[1] === c || (Math.floor(r / 3) === selBoxR && Math.floor(c / 3) === selBoxC));
            const isSameNum = selVal > 0 && val === selVal && !isSel;
            const isErr = !!(d.errorsMap && d.errorsMap[`${r}-${c}`]);
            const isLast = d.lastPlaced && d.lastPlaced[0] === r && d.lastPlaced[1] === c;

            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'sdk-cell'
                + (c === 2 || c === 5 ? ' sdk-box-r' : '')
                + (r === 2 || r === 5 ? ' sdk-box-b' : '')
                + (isFixed ? ' sdk-fixed' : ' sdk-user')
                + (isPeer ? ' sdk-peer' : '')
                + (isSameNum ? ' sdk-same' : '')
                + (isSel ? ' sdk-selected' : '')
                + (isErr ? ' sdk-error' : '')
                + (isLast ? ' sdk-last-pop' : '');

            if (val > 0) {
                cell.textContent = String(val);
            } else {
                const cellNotes = (d.notes[r] && d.notes[r][c]) || [];
                if (cellNotes.length > 0) {
                    const noteGrid = document.createElement('div');
                    noteGrid.className = 'sdk-notes-grid';
                    const setN = new Set(cellNotes);
                    let html = '';
                    for (let n = 1; n <= 9; n++) {
                        html += `<span class="${setN.has(n) && selVal === n ? 'sdk-note-hl' : ''}">${setN.has(n) ? n : ''}</span>`;
                    }
                    noteGrid.innerHTML = html;
                    cell.appendChild(noteGrid);
                }
            }

            cell.onclick = () => sdkSelectCell(r, c);
            boardEl.appendChild(cell);
        }
    }
    shell.appendChild(boardEl);

    // 2. Strumenti Note / Cancella / Auto-Note + Tastierino 1–9 dentro .sdk-shell
    if (ArcadeState.isActive) {
        const ctrl = document.createElement('div');
        ctrl.className = 'sdk-controls-wrap';
        ctrl.innerHTML = `
            <div class="sdk-tools-row">
                <button type="button" onclick="sdkToggleNotes()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn ${d.notesMode ? 'sdk-tool-active' : ''}">
                    <span>✏️ Note: ${d.notesMode ? 'ON' : 'OFF'}</span>
                </button>
                <button type="button" onclick="sdkAutoFillNotes()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn" title="Compila candidati possibili">
                    <span>✨ Auto-Note</span>
                </button>
                <button type="button" onclick="sdkClearCell()" ${!canAct ? 'disabled' : ''} class="sdk-tool-btn">
                    <span>⌫ Cancella</span>
                </button>
            </div>
            <div class="sdk-numpad">
                ${[1,2,3,4,5,6,7,8,9].map(n => {
                    const done = digitCounts[n] >= 9;
                    return `
                        <button type="button" onclick="sdkInputDigit(${n})" ${!canAct ? 'disabled' : ''} class="sdk-num-btn ${done ? 'sdk-num-done' : ''} ${d.notesMode ? 'sdk-num-note-mode' : ''}">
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

export function sdkSelectCell(r, c) {
    if (!ArcadeState.isActive) return;
    const d = ArcadeState.data;
    d.selected = [r, c];
    playSound('erase');
    renderSudoku();
}

export function sdkToggleNotes() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    d.notesMode = !d.notesMode;
    playSound('flip');
    triggerVibe(10);
    renderSudoku();
}

export function sdkAutoFillNotes() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    saveSudokuSnap();
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (!d.fixed[r][c] && d.board[r][c] === 0) {
                d.notes[r][c] = getSudokuCandidates(d.board, r, c);
            }
        }
    }
    playSound('merge');
    triggerVibe(12);
    renderSudoku();
}

export function sdkClearCell() {
    if (!canArcadeHumanAct()) return;
    const d = ArcadeState.data;
    if (!d.selected) return;
    const [r, c] = d.selected;
    if (d.fixed[r][c]) {
        playSound('error');
        return;
    }
    saveSudokuSnap();
    d.board[r][c] = 0;
    d.notes[r][c] = [];
    if (d.errorsMap) delete d.errorsMap[`${r}-${c}`];
    playSound('erase');
    renderSudoku();
    updateSudokuHUD();
}

function cleanPeerNotes(notes, r, c, digit) {
    for (let i = 0; i < 9; i++) {
        if (notes[r][i]?.length) notes[r][i] = notes[r][i].filter(x => x !== digit);
        if (notes[i][c]?.length) notes[i][c] = notes[i][c].filter(x => x !== digit);
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let rr = br; rr < br + 3; rr++) {
        for (let cc = bc; cc < bc + 3; cc++) {
            if (notes[rr][cc]?.length) notes[rr][cc] = notes[rr][cc].filter(x => x !== digit);
        }
    }
}

function saveSudokuSnap() {
    const d = ArcadeState.data;
    if (ArcadeState.mode === 'online') return;
    d.history.push({
        board: d.board.map(r => r.slice()),
        notes: d.notes.map(r => r.map(arr => arr.slice())),
        errorsMap: { ...(d.errorsMap || {}) },
        mistakes: d.mistakes,
        scores: { ...d.scores },
        cp: ArcadeState.currentPlayer
    });
    if (d.history.length > 25) d.history.shift();
}

export function sdkInputDigit(digit) {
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

    // Modalità NOTE (Matita 3×3)
    if (d.notesMode) {
        if (d.board[r][c] !== 0) return;
        saveSudokuSnap();
        const cur = new Set(d.notes[r][c] || []);
        if (cur.has(digit)) cur.delete(digit);
        else cur.add(digit);
        d.notes[r][c] = Array.from(cur).sort((a, b) => a - b);
        playSound('flip');
        triggerVibe(8);
        renderSudoku();
        return;
    }

    if (d.board[r][c] === digit) return;
    saveSudokuSnap();

    const expected = d.solution ? d.solution[r][c] : 0;
    const isCorrect = expected > 0 ? (digit === expected) : isValidSudokuPlacement(d.board, r, c, digit);

    if (!isCorrect) {
        d.mistakes = (d.mistakes || 0) + 1;
        d.board[r][c] = digit;
        d.errorsMap[`${r}-${c}`] = true;

        playSound('error');
        triggerVibe(35);

        if (d.mistakes >= d.maxMistakes) {
            renderSudoku();
            updateSudokuHUD();
            finishArcadeGame('O', 'TROPPI ERRORI!', `Hai commesso ${d.maxMistakes} errori nel Sudoku.`);
            return;
        }

        showArcToast(`❌ Cifra errata! Errori: ${d.mistakes}/${d.maxMistakes}`);
        renderSudoku();
        updateSudokuHUD();
        return;
    }

    // Numero corretto!
    d.board[r][c] = digit;
    d.notes[r][c] = [];
    if (d.errorsMap) delete d.errorsMap[`${r}-${c}`];
    cleanPeerNotes(d.notes, r, c, digit);
    d.lastPlaced = [r, c];

    // Controlla se riga o colonna appena completata!
    const rowDone = d.board[r].every((v, ci) => v > 0 && !d.errorsMap?.[`${r}-${ci}`]);
    const colDone = d.board.every((row, ri) => row[c] > 0 && !d.errorsMap?.[`${ri}-${c}`]);
    if (rowDone || colDone) {
        playSound('merge');
        triggerVibe(20);
    } else {
        playSound('place');
        triggerVibe(12);
    }

    // Controlla completamento totale 81/81
    const rem = countRemainingEmpty(d.board);
    const hasErrs = Object.keys(d.errorsMap || {}).length > 0;
    if (rem === 0 && !hasErrs) {
        const st = appStats.arcade.sudoku || {};
        if (['medium', 'hard', 'extreme'].includes(ArcadeState.diff)) st.medWins = (st.medWins || 0) + 1;
        if (['hard', 'extreme'].includes(ArcadeState.diff)) st.hardWins = (st.hardWins || 0) + 1;
        if (ArcadeState.diff === 'extreme') st.extremeWins = (st.extremeWins || 0) + 1;
        if (d.mistakes === 0) st.perfectWins = (st.perfectWins || 0) + 1;
        if (ArcadeState.variants.zen) st.zenWins = (st.zenWins || 0) + 1;
        renderSudoku();
        updateSudokuHUD();
        finishArcadeGame('X', 'SUDOKU COMPLETATO!', `Griglia 9×9 risolta con ${d.mistakes} errori!`, `Griglie completate: ${(st.wins || 0) + 1}`);
        return;
    }

    renderSudoku();
    updateSudokuHUD();
    if (AppCallbacks.onArcadeAfterMove) AppCallbacks.onArcadeAfterMove('X');
    scheduleSudokuTimer();
}

let _sdkKeysBound = false;
function bindSudokuKeyboard() {
    if (_sdkKeysBound || typeof window === 'undefined') return;
    _sdkKeysBound = true;
    window.addEventListener('keydown', (e) => {
        if (ArcadeState.currentGame !== 'sudoku' || !ArcadeState.isActive) return;
        if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
        if (e.key >= '1' && e.key <= '9') {
            sdkInputDigit(Number(e.key));
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
            sdkClearCell();
        } else if (e.key === 'n' || e.key === 'N') {
            sdkToggleNotes();
        }
    });
}

registerGame('sudoku', {
    init: initSudoku,
    render: renderSudoku,
    updateHUD: updateSudokuHUD,
    undo() {
        const d = ArcadeState.data;
        if (!ArcadeState.isActive || ArcadeState.isThinking || !d.history || d.history.length === 0) return;
        const snap = d.history.pop();
        d.board = snap.board;
        d.notes = snap.notes;
        d.errorsMap = snap.errorsMap;
        d.mistakes = snap.mistakes;
        d.scores = snap.scores;
        ArcadeState.currentPlayer = snap.cp;
        playSound('erase');
        renderSudoku();
        updateSudokuHUD();
    },
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            board: d.board,
            fixed: d.fixed,
            solution: d.solution,
            notes: d.notes,
            mistakes: d.mistakes,
            maxMistakes: d.maxMistakes,
            scores: d.scores,
            totalEmpty: d.totalEmpty,
            aiSolvedCount: d.aiSolvedCount || 0,
            lastPlaced: d.lastPlaced
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.board = s.board;
        d.fixed = s.fixed;
        d.solution = s.solution;
        d.notes = s.notes || emptyNotesGrid();
        d.mistakes = s.mistakes || 0;
        d.maxMistakes = s.maxMistakes || 3;
        d.scores = s.scores || { X: 0, O: 0 };
        d.totalEmpty = s.totalEmpty || 40;
        d.aiSolvedCount = s.aiSolvedCount || 0;
        d.lastPlaced = s.lastPlaced || null;
        renderSudoku();
        updateSudokuHUD();
    }
});
