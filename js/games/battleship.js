// =========================================================================
// BATTAGLIA NAVALE CYBER (8x8 + Screen-Shake on Sunk + Water Ripple!)
// =========================================================================
import { ArcadeState, appStats, registerGame, AppCallbacks } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer, setArcTurnUI,
    finishArcadeGame, showPassDeviceScreen, triggerScreenShake, showFloatingScoreBadge
} from '../core/arcade-engine.js';
import { launchBattleshipShot3D } from '../core/anim3d.js';

// Flotta Ufficiale Hasbro Battleship (5 navi: 5-4-3-3-2 = 17 celle)
const BS_FLEET_SPEC = [
    { name: 'Portaerei', size: 5 },
    { name: 'Corazzata', size: 4 },
    { name: 'Incrociatore', size: 3 },
    { name: 'Sottomarino', size: 3 },
    { name: 'Cacciatorpediniere', size: 2 }
];

function bsGenerateVortices() {
    const set = new Set();
    if (!ArcadeState.variants.bh) return set;
    let guard = 0;
    while (set.size < 4 && guard < 100) {
        guard++;
        const r = Math.floor(Math.random() * 8), c = Math.floor(Math.random() * 8);
        set.add(`${r}-${c}`);
    }
    return set;
}

function bsRandomFleet(vortices) {
    const grid = Array(8).fill(null).map(() => Array(8).fill(-1));
    const ships = [];
    for (let idx = 0; idx < BS_FLEET_SPEC.length; idx++) {
        const spec = BS_FLEET_SPEC[idx];
        let placed = false, guard = 0;
        while (!placed && guard < 300) {
            guard++;
            const horiz = Math.random() < 0.5;
            const r = Math.floor(Math.random() * (horiz ? 8 : (9 - spec.size)));
            const c = Math.floor(Math.random() * (horiz ? (9 - spec.size) : 8));
            const cells = [];
            let ok = true;
            for (let k = 0; k < spec.size; k++) {
                const nr = horiz ? r : r + k, nc = horiz ? c + k : c;
                if (grid[nr][nc] !== -1 || vortices.has(`${nr}-${nc}`)) { ok = false; break; }
                cells.push([nr, nc]);
            }
            if (ok) {
                cells.forEach(([nr, nc]) => { grid[nr][nc] = idx; });
                ships.push({ name: spec.name, size: spec.size, cells, hits: 0, sunk: false });
                placed = true;
            }
        }
    }
    return { grid, ships, shots: Array(8).fill(null).map(() => Array(8).fill(null)), radarPings: new Set() };
}

export function initBattleship() {
    const vortices = bsGenerateVortices();
    ArcadeState.data = {
        vortices,
        phase: 'deploy',
        deployPlayer: 'X',
        selectedShipIdx: 0,
        deployHoriz: true,
        players: {
            X: bsRandomFleet(vortices),
            O: bsRandomFleet(vortices)
        },
        powerups: { X: { radar: 1, double: 1 }, O: { radar: 1, double: 1 } },
        activePowerup: null,
        aiTargets: [],
        lastShotEffects: [], // [{r, c, kind: 'hit'|'sunk'|'miss'}]
        pendingPassCallback: null
    };
    renderBattleship();
    updateBattleshipHUD();
}

export function bsSelectShip(idx) {
    const d = ArcadeState.data;
    if (d.phase !== 'deploy') return;
    d.selectedShipIdx = idx;
    playSound('pop');
    renderBattleship();
}

export function bsToggleDeployOrientation() {
    const d = ArcadeState.data;
    if (d.phase !== 'deploy') return;
    d.deployHoriz = !d.deployHoriz;
    playSound('pop');
    renderBattleship();
}

export function bsPlaceShipAt(r, c) {
    const d = ArcadeState.data;
    if (d.phase !== 'deploy') return;
    const pData = d.players[d.deployPlayer];
    const shipIdx = d.selectedShipIdx ?? 0;
    const ship = pData.ships[shipIdx];
    if (!ship) return;

    const horiz = d.deployHoriz !== false;
    const newCells = [];
    for (let k = 0; k < ship.size; k++) {
        const nr = horiz ? r : r + k;
        const nc = horiz ? c + k : c;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) {
            playSound('error');
            showArcToast('⚠️ Fuori bordo! Ruota o scegli un\'altra cella.');
            return;
        }
        if (d.vortices.has(`${nr}-${nc}`)) {
            playSound('error');
            showArcToast('⚠️ Un Vortice blocca quella posizione!');
            return;
        }
        const occ = pData.grid[nr][nc];
        if (occ !== -1 && occ !== shipIdx) {
            playSound('error');
            showArcToast('⚠️ Posizione occupata da un\'altra nave!');
            return;
        }
        newCells.push([nr, nc]);
    }

    ship.cells.forEach(([or, oc]) => { pData.grid[or][oc] = -1; });
    ship.cells = newCells;
    newCells.forEach(([nr, nc]) => { pData.grid[nr][nc] = shipIdx; });
    playSound('move-x');
    triggerVibe(12);
    renderBattleship();
}

export function bsReshuffleOwnFleet() {
    const d = ArcadeState.data;
    if (d.phase !== 'deploy') return;
    d.players[d.deployPlayer] = bsRandomFleet(d.vortices);
    playSound('pop');
    renderBattleship();
}

export function bsConfirmDeployment() {
    const d = ArcadeState.data;
    playSound('win-small');
    if (ArcadeState.mode === 'local' && d.deployPlayer === 'X') {
        d.deployPlayer = 'O';
        showPassDeviceScreen('O', () => {
            renderBattleship();
            updateBattleshipHUD();
        });
    } else if (ArcadeState.mode === 'local' && d.deployPlayer === 'O') {
        d.phase = 'battle';
        ArcadeState.currentPlayer = 'X';
        showPassDeviceScreen('X', () => {
            renderBattleship();
            updateBattleshipHUD();
            bsStartTurnTimer();
        });
    } else {
        d.phase = 'battle';
        ArcadeState.currentPlayer = 'X';
        renderBattleship();
        updateBattleshipHUD();
        bsStartTurnTimer();
    }
}

function bsStartTurnTimer() {
    startArcTimer(10, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

export function updateBattleshipHUD() {
    const d = ArcadeState.data;
    const who = d.phase === 'deploy' ? d.deployPlayer : ArcadeState.currentPlayer;
    setArcTurnUI(who, who === 'X' ? 'player-x' : 'player-o');
    const xAlive = d.players.X.ships.filter(s => !s.sunk).length;
    const oAlive = d.players.O.ships.filter(s => !s.sunk).length;
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Flotta X: ${xAlive}/${d.players.X.ships.length}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">Flotta O: ${oAlive}/${d.players.O.ships.length}</span>
        `;
    }

    const pBar = document.getElementById('arc-powerups-bar');
    const pBtns = document.getElementById('arc-powerups-buttons');
    if (pBar && pBtns && d.phase === 'battle' && ArcadeState.variants.powerups) {
        pBar.classList.remove('hidden');
        const owner = ArcadeState.mode === 'pc' ? 'X' : who;
        const locked = ArcadeState.mode === 'pc' && who === 'O';
        const p = d.powerups[owner];
        pBtns.innerHTML = `
            <button type="button" onclick="toggleBsPowerup('radar')" class="px-2 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 whitespace-nowrap ${d.activePowerup === 'radar' ? 'bg-amber-600 text-white border-amber-400' : 'bg-amber-500/10 border-amber-500/40 text-amber-400'} ${(p.radar <= 0 || locked) ? 'opacity-50 pointer-events-none' : ''} active:scale-95"><i data-lucide="radar" class="w-3.5 h-3.5 shrink-0"></i> Scan 2×2 (${p.radar})</button>
            <button type="button" onclick="toggleBsPowerup('double')" class="px-2 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 whitespace-nowrap ${d.activePowerup === 'double' ? 'bg-fuchsia-600 text-white border-fuchsia-400' : 'bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-400'} ${(p.double <= 0 || locked) ? 'opacity-50 pointer-events-none' : ''} active:scale-95"><i data-lucide="crosshair" class="w-3.5 h-3.5 shrink-0"></i> Doppio (${p.double})</button>
        `;
        if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
    } else if (pBar) {
        pBar.classList.add('hidden');
    }
}

export function toggleBsPowerup(type) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.phase !== 'battle') return;
    const who = ArcadeState.currentPlayer;
    if (d.powerups[who][type] <= 0) { playSound('error'); return; }
    d.activePowerup = (d.activePowerup === type) ? null : type;
    if (d.activePowerup === 'radar') showArcToast('📡 Clicca sul Radar Nemico per scansionare un\'area 2×2 senza sprecare il turno!');
    else if (d.activePowerup === 'double') showArcToast('🚀 Doppio Siluro armato: il prossimo tiro colpirà 2 celle!');
    else showArcToast('Abilità disattivata.');
    updateBattleshipHUD();
}

function bsShipSegmentSVG(ship, r, c) {
    if (!ship || !ship.cells || !ship.cells.length) return '';
    const segIdx = ship.cells.findIndex(([sr, sc]) => sr === r && sc === c);
    if (segIdx === -1) return '';
    const horiz = ship.cells.length > 1 ? ship.cells[0][0] === ship.cells[1][0] : true;
    const isBow = segIdx === 0;
    const isStern = segIdx === ship.cells.length - 1;
    const rot = horiz ? '' : ' style="transform:rotate(90deg);"';

    let hull = '';
    if (isBow) {
        hull = `
            <path d="M8,50 C24,22 52,14 100,14 L100,86 C52,86 24,78 8,50 Z" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>
            <path d="M26,50 C38,34 58,28 96,28 L96,72 C58,72 38,66 26,50 Z" fill="currentColor" fill-opacity="0.24"/>
            <circle cx="64" cy="50" r="10" fill="currentColor" fill-opacity="0.72"/>
            <line x1="64" y1="50" x2="36" y2="50" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
        `;
    } else if (isStern) {
        hull = `
            <path d="M0,14 L76,14 C90,14 94,26 94,50 C94,74 90,86 76,86 L0,86 Z" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>
            <path d="M4,28 L72,28 C80,28 82,36 82,50 C82,64 80,72 72,72 L4,72 Z" fill="currentColor" fill-opacity="0.24"/>
            <rect x="24" y="37" width="24" height="26" rx="5" fill="currentColor" fill-opacity="0.58"/>
            <circle cx="62" cy="50" r="5" fill="currentColor" fill-opacity="0.5"/>
        `;
    } else {
        const isBridge = segIdx === 1;
        hull = `
            <rect x="0" y="14" width="100" height="72" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="5"/>
            <rect x="0" y="28" width="100" height="44" fill="currentColor" fill-opacity="0.22"/>
            ${isBridge
                ? `<rect x="22" y="30" width="56" height="40" rx="8" fill="currentColor" fill-opacity="0.72"/>
                   <rect x="38" y="39" width="24" height="22" rx="4" fill="#0f172a" fill-opacity="0.45"/>
                   <circle cx="50" cy="50" r="4.5" fill="currentColor"/>`
                : `<line x1="12" y1="50" x2="88" y2="50" stroke="currentColor" stroke-width="3" stroke-dasharray="10 8" stroke-opacity="0.65"/>
                   <circle cx="50" cy="50" r="11" fill="currentColor" fill-opacity="0.55"/>`
            }
        `;
    }
    return `<svg viewBox="0 0 100 100" class="bs-ship-svg"${rot}>${hull}</svg>`;
}

export function renderBattleship() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;
    wrap.innerHTML = '';
    footer.innerHTML = '';

    if (d.phase === 'deploy') {
        const pData = d.players[d.deployPlayer];
        const selIdx = d.selectedShipIdx ?? 0;
        const horiz = d.deployHoriz !== false;
        const label = document.createElement('p');
        label.className = 'text-xs font-bold uppercase text-cyan-400 mb-1.5';
        label.textContent = `Schieramento ${d.deployPlayer} • Tieni premuta una nave per spostarla`;
        wrap.appendChild(label);

        const shipBar = document.createElement('div');
        shipBar.className = 'flex flex-wrap justify-center gap-1 mb-2 w-full';
        shipBar.innerHTML = pData.ships.map((s, idx) => `
            <button type="button" onclick="bsSelectShip(${idx})" class="px-2 py-1 rounded-lg border text-[10px] font-bold active:scale-95 ${idx === selIdx ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-black/20 opacity-80'}" style="${idx === selIdx ? '' : 'border-color: var(--border-color);'}">${s.name.slice(0, 6)} (${s.size})</button>
        `).join('') + `<button type="button" onclick="bsToggleDeployOrientation()" class="px-2 py-1 rounded-lg border border-cyan-500/50 bg-cyan-500/15 text-cyan-400 text-[10px] font-bold active:scale-95">↻ ${horiz ? 'Orizz.' : 'Vert.'}</button>`;
        wrap.appendChild(shipBar);

        const grid = document.createElement('div');
        grid.className = 'bs-grid bs-grid-deploy';
        const cellEls = Array(8).fill(null).map(() => Array(8).fill(null));
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const cell = document.createElement('div');
                cell.dataset.r = String(r);
                cell.dataset.c = String(c);
                const isV = d.vortices.has(`${r}-${c}`);
                const sId = pData.grid[r][c];
                const hasShip = sId !== -1;
                cell.className = 'bs-cell cursor-pointer' + (hasShip ? ' bs-ship-own' : '') + (sId === selIdx ? ' bs-ship-selected' : '');
                if (isV) cell.innerHTML = '<span class="black-hole" style="width:65%;height:65%;"></span>';
                else if (hasShip) cell.innerHTML = bsShipSegmentSVG(pData.ships[sId], r, c);
                cellEls[r][c] = cell;
                grid.appendChild(cell);
            }
        }

        let dragState = null;
        const clearDragPreview = () => {
            for (let r = 0; r < 8; r++) {
                for (let c = 0; c < 8; c++) {
                    cellEls[r][c].classList.remove('bs-drag-valid', 'bs-drag-invalid');
                }
            }
        };
        const computeCandidate = (clientX, clientY) => {
            const rect = grid.getBoundingClientRect();
            const relX = clientX - rect.left;
            const relY = clientY - rect.top;
            if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return null;
            const hc = Math.max(0, Math.min(7, Math.floor((relX / rect.width) * 8)));
            const hr = Math.max(0, Math.min(7, Math.floor((relY / rect.height) * 8)));
            const ship = pData.ships[dragState.shipIdx];
            const ar = dragState.horiz ? hr : hr - dragState.offset;
            const ac = dragState.horiz ? hc - dragState.offset : hc;
            const cells = [];
            let valid = true;
            for (let k = 0; k < ship.size; k++) {
                const nr = dragState.horiz ? ar : ar + k;
                const nc = dragState.horiz ? ac + k : ac;
                if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) { valid = false; continue; }
                if (d.vortices.has(`${nr}-${nc}`)) valid = false;
                const occ = pData.grid[nr][nc];
                if (occ !== -1 && occ !== dragState.shipIdx) valid = false;
                cells.push([nr, nc]);
            }
            return { ar, ac, cells, valid, hr, hc };
        };

        grid.addEventListener('pointerdown', (e) => {
            const cellEl = e.target.closest('.bs-cell');
            if (!cellEl) return;
            const r = parseInt(cellEl.dataset.r, 10);
            const c = parseInt(cellEl.dataset.c, 10);
            const sId = pData.grid[r][c];
            if (sId !== -1) {
                const ship = pData.ships[sId];
                const shipHoriz = ship.cells.length > 1 ? ship.cells[0][0] === ship.cells[1][0] : true;
                const offset = ship.cells.findIndex(([sr, sc]) => sr === r && sc === c);
                dragState = {
                    pointerId: e.pointerId,
                    shipIdx: sId,
                    wasSelected: sId === selIdx,
                    horiz: shipHoriz,
                    offset: Math.max(0, offset),
                    startR: r,
                    startC: c,
                    moved: false,
                    lastAnchor: null
                };
                d.selectedShipIdx = sId;
                d.deployHoriz = shipHoriz;
                grid.setPointerCapture(e.pointerId);
                triggerVibe(8);
            } else {
                bsPlaceShipAt(r, c);
            }
        });

        grid.addEventListener('pointermove', (e) => {
            if (!dragState || e.pointerId !== dragState.pointerId) return;
            const cand = computeCandidate(e.clientX, e.clientY);
            clearDragPreview();
            if (!cand) return;
            if (cand.hr !== dragState.startR || cand.hc !== dragState.startC) dragState.moved = true;
            dragState.lastAnchor = cand;
            const cls = cand.valid ? 'bs-drag-valid' : 'bs-drag-invalid';
            cand.cells.forEach(([nr, nc]) => cellEls[nr][nc].classList.add(cls));
        });

        const endDrag = (e) => {
            if (!dragState || e.pointerId !== dragState.pointerId) return;
            const st = dragState;
            dragState = null;
            clearDragPreview();
            if (grid.hasPointerCapture(e.pointerId)) grid.releasePointerCapture(e.pointerId);

            if (st.moved && st.lastAnchor) {
                if (st.lastAnchor.valid && st.lastAnchor.cells.length === pData.ships[st.shipIdx].size) {
                    const ship = pData.ships[st.shipIdx];
                    ship.cells.forEach(([or, oc]) => { pData.grid[or][oc] = -1; });
                    ship.cells = st.lastAnchor.cells;
                    st.lastAnchor.cells.forEach(([nr, nc]) => { pData.grid[nr][nc] = st.shipIdx; });
                    playSound('move-x');
                    triggerVibe(12);
                } else {
                    playSound('error');
                }
                renderBattleship();
                return;
            }

            // Tocco breve su una nave: se già selezionata prova a ruotarla sul posto, altrimenti selezionala
            if (st.wasSelected) {
                const nextHoriz = !st.horiz;
                d.deployHoriz = nextHoriz;
                const ship = pData.ships[st.shipIdx];
                const [r0, c0] = ship.cells[0];
                const rotCells = [];
                let canRot = true;
                for (let k = 0; k < ship.size; k++) {
                    const nr = nextHoriz ? r0 : r0 + k;
                    const nc = nextHoriz ? c0 + k : c0;
                    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8 || d.vortices.has(`${nr}-${nc}`) || (pData.grid[nr][nc] !== -1 && pData.grid[nr][nc] !== st.shipIdx)) {
                        canRot = false;
                        break;
                    }
                    rotCells.push([nr, nc]);
                }
                if (canRot) {
                    ship.cells.forEach(([or, oc]) => { pData.grid[or][oc] = -1; });
                    ship.cells = rotCells;
                    rotCells.forEach(([nr, nc]) => { pData.grid[nr][nc] = st.shipIdx; });
                    playSound('pop');
                    triggerVibe(10);
                }
            } else {
                playSound('pop');
            }
            renderBattleship();
        };

        grid.addEventListener('pointerup', endDrag);
        grid.addEventListener('pointercancel', endDrag);
        wrap.appendChild(grid);

        footer.innerHTML = `
            <div class="grid grid-cols-2 gap-2 w-full">
                <button type="button" onclick="bsReshuffleOwnFleet()" class="py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1 active:scale-95"><i data-lucide="shuffle" class="w-4 h-4"></i> Ridisponi</button>
                <button type="button" onclick="bsConfirmDeployment()" class="py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1 active:scale-95"><i data-lucide="check" class="w-4 h-4"></i> Conferma</button>
            </div>
        `;
        if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
        return;
    }

    const viewer = ArcadeState.mode === 'online' ? ArcadeState.mySymbol : (ArcadeState.mode === 'pc' ? 'X' : ArcadeState.currentPlayer);
    const enemy = viewer === 'X' ? 'O' : 'X';
    const enemyData = d.players[enemy];
    const ownData = d.players[viewer];

    const effectMap = new Map();
    (d.lastShotEffects || []).forEach(fx => effectMap.set(`${fx.r}-${fx.c}`, fx.kind));

    const topLabel = document.createElement('div');
    topLabel.className = 'bs-radar-header w-full flex justify-between items-center text-xs font-bold uppercase opacity-80 mb-1.5 px-1 flex-nowrap gap-2';
    topLabel.innerHTML = `<span class="text-amber-400 truncate">Radar Bersaglio (Flotta ${enemy})</span><span class="text-[10px] whitespace-nowrap shrink-0">Colpito = Tiro Extra!</span>`;
    wrap.appendChild(topLabel);

    const radar = document.createElement('div');
    radar.className = 'bs-grid';
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = document.createElement('div');
            const key = `${r}-${c}`;
            cell.dataset.bsRc = key;
            const shot = enemyData.shots[r][c];
            const isV = d.vortices.has(key);
            const fx = effectMap.get(key);
            const isReveal = !ArcadeState.isActive && !shot && enemyData.grid[r][c] !== -1;
            let cls = 'bs-cell';
            if (shot) cls += ' bs-fired';
            if (shot === 'hit') cls += ' bs-hit';
            else if (shot === 'sunk') cls += ' bs-sunk';
            else if (shot === 'miss') cls += ' bs-miss';
            else if (isReveal) cls += ' bs-ship-reveal';
            if (fx === 'miss') cls += ' bs-ripple';
            else if (fx === 'hit' || fx === 'sunk') cls += ' bs-hit-burst';
            if (!shot && enemyData.radarPings.has(key)) cls += ' bs-radar-ping';
            cell.className = cls;

            if (isV) cell.innerHTML = '<span class="black-hole" style="width:60%;height:60%;"></span>';
            else if (shot === 'sunk') cell.textContent = '☠';
            else if (shot === 'hit') cell.textContent = '✕';
            else if (shot === 'miss') cell.textContent = '•';
            else if (isReveal) cell.innerHTML = bsShipSegmentSVG(enemyData.ships[enemyData.grid[r][c]], r, c);
            else if (enemyData.radarPings.has(key)) cell.textContent = '⚠';

            cell.addEventListener('click', () => handleBsRadarClick(r, c));
            radar.appendChild(cell);
        }
    }
    wrap.appendChild(radar);

    if (d._pendingShotAnim && d._pendingShotAnim.length > 0) {
        const anims = d._pendingShotAnim;
        d._pendingShotAnim = null;
        anims.forEach(fx => {
            const targetCell = radar.querySelector(`[data-bs-rc="${fx.r}-${fx.c}"]`);
            if (targetCell) launchBattleshipShot3D(targetCell, fx.kind);
        });
    }

    const statusRow = document.createElement('div');
    statusRow.className = 'w-full flex items-center justify-between gap-3 p-3 rounded-xl border';
    statusRow.style.backgroundColor = 'var(--bg-cell)';
    statusRow.style.borderColor = 'var(--border-color)';

    const mini = document.createElement('div');
    mini.className = 'bs-mini-grid';
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const mc = document.createElement('div');
            const shot = ownData.shots[r][c];
            const hasShip = ownData.grid[r][c] !== -1;
            mc.className = 'rounded';
            if (d.vortices.has(`${r}-${c}`)) mc.style.backgroundColor = '#000';
            else if (shot === 'sunk') mc.style.backgroundColor = 'var(--color-o)';
            else if (shot === 'hit') mc.style.backgroundColor = '#ef4444';
            else if (hasShip) mc.style.backgroundColor = 'var(--color-x)';
            else if (shot === 'miss') mc.style.backgroundColor = 'rgba(148,163,184,0.35)';
            else mc.style.backgroundColor = 'var(--bg-body)';
            mini.appendChild(mc);
        }
    }

    const shipsInfo = document.createElement('div');
    shipsInfo.className = 'flex-1 min-w-0 text-left text-xs space-y-1';
    shipsInfo.innerHTML = `<div class="font-bold uppercase text-[10px] text-cyan-400 mb-1 truncate">Flotta Nemica (${enemy})</div>` +
        enemyData.ships.map(s => `
            <div class="flex justify-between gap-1 ${s.sunk ? 'opacity-40' : ''}">
                <span class="truncate">${s.sunk ? '☠ ' : '⚓ '}${s.name}</span>
                <span class="font-mono font-bold shrink-0 ${s.sunk ? 'text-red-400' : 'text-emerald-400'}">${s.sunk ? 'AFFONDATA' : `${s.size}c`}</span>
            </div>
        `).join('');

    statusRow.appendChild(mini);
    statusRow.appendChild(shipsInfo);
    footer.appendChild(statusRow);
}

function bsApplySingleShot(targetData, r, c) {
    if (targetData.shots[r][c] !== null || ArcadeState.data.vortices.has(`${r}-${c}`)) return { valid: false };
    const shipIdx = targetData.grid[r][c];
    if (shipIdx === -1) {
        targetData.shots[r][c] = 'miss';
        return { valid: true, hit: false, sunkShip: null };
    }
    const ship = targetData.ships[shipIdx];
    ship.hits++;
    targetData.shots[r][c] = 'hit';
    if (ship.hits >= ship.size) {
        ship.sunk = true;
        ship.cells.forEach(([sr, sc]) => { targetData.shots[sr][sc] = 'sunk'; });
        return { valid: true, hit: true, sunkShip: ship.name };
    }
    return { valid: true, hit: true, sunkShip: null };
}

export async function handleBsRadarClick(r, c) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.phase !== 'battle' || d._actionPending) return;
    const shooter = ArcadeState.currentPlayer;
    const targetSym = shooter === 'X' ? 'O' : 'X';
    const targetData = d.players[targetSym];

    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        const pw = d.activePowerup;
        if (pw !== 'radar' && (targetData.shots[r][c] !== null || d.vortices.has(`${r}-${c}`))) {
            playSound('error');
            return;
        }
        d.activePowerup = null;
        d._actionPending = true;
        try {
            const res = await callOnlineAction({ action: 'battleshipShot', code: ArcadeState.roomCode, r, c, powerup: pw });
            if (pw === 'radar') {
                playSound('win-small');
                const det = res?.radarDetected || 0;
                showArcToast(det > 0 ? `📡 Scan Radar: rilevati ${det} segnali navali nell'area!` : '📡 Scan Radar: nessun bersaglio nell\'area 2×2.');
            } else if (res?.sunkNames && res.sunkNames.length > 0) {
                playSound('explode');
                triggerVibe([50, 30, 80]);
                triggerScreenShake();
                showFloatingScoreBadge(`🔥 AFFONDATA!`, 'amber');
                showArcToast(`🔥 AFFONDATA: ${res.sunkNames.join(', ')}!`);
            } else if (res?.anyHit) {
                playSound('capture');
                triggerVibe(40);
                showArcToast('💥 COLPITO! Tiro extra guadagnato!');
            } else {
                playSound('miss');
                showArcToast('🌊 Acqua...');
            }
        } catch (e) {
            playSound('error');
            showArcToast(`⚠️ ${e?.message || 'Errore colpo.'}`);
        } finally {
            d._actionPending = false;
        }
        return;
    }

    if (d.activePowerup === 'radar') {
        d.powerups[shooter].radar--;
        d.activePowerup = null;
        let detected = 0;
        for (let dr = 0; dr <= 1; dr++) {
            for (let dc = 0; dc <= 1; dc++) {
                const nr = Math.min(7, r + dr), nc = Math.min(7, c + dc);
                if (targetData.grid[nr][nc] !== -1 && targetData.shots[nr][nc] === null) {
                    targetData.radarPings.add(`${nr}-${nc}`);
                    detected++;
                }
            }
        }
        d._pendingShotAnim = [{ r, c, kind: 'radar' }];
        playSound('win-small');
        showArcToast(detected > 0 ? `📡 Scan Radar: rilevati ${detected} segnali navali nell'area!` : '📡 Scan Radar: nessun bersaglio nell\'area 2×2.');
        renderBattleship();
        updateBattleshipHUD();
        return;
    }

    if (targetData.shots[r][c] !== null || d.vortices.has(`${r}-${c}`)) { playSound('error'); return; }

    let shotsToFire = [[r, c]];
    if (d.activePowerup === 'double') {
        d.powerups[shooter].double--;
        d.activePowerup = null;
        const adj = [[r-1,c], [r+1,c], [r,c-1], [r,c+1]].filter(([nr, nc]) => nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && targetData.shots[nr][nc] === null && !d.vortices.has(`${nr}-${nc}`));
        if (adj.length > 0) shotsToFire.push(adj[Math.floor(Math.random() * adj.length)]);
    }

    let anyHit = false, sunkNames = [];
    d.lastShotEffects = [];
    shotsToFire.forEach(([sr, sc]) => {
        const res = bsApplySingleShot(targetData, sr, sc);
        if (res.valid) {
            if (res.sunkShip) { anyHit = true; sunkNames.push(res.sunkShip); d.lastShotEffects.push({ r: sr, c: sc, kind: 'sunk' }); }
            else if (res.hit) { anyHit = true; d.lastShotEffects.push({ r: sr, c: sc, kind: 'hit' }); }
            else d.lastShotEffects.push({ r: sr, c: sc, kind: 'miss' });
        }
    });
    d._pendingShotAnim = d.lastShotEffects.slice();

    if (sunkNames.length > 0) {
        playSound('explode');
        triggerVibe([50, 30, 80]);
        triggerScreenShake();
        showFloatingScoreBadge(`🔥 AFFONDATA!`, 'amber');
        showArcToast(`🔥 AFFONDATA: ${sunkNames.join(', ')}!`);
    } else if (anyHit) {
        playSound('capture');
        triggerVibe(40);
        showArcToast('💥 COLPITO! Tiro extra guadagnato!');
    } else {
        playSound('miss');
        showArcToast('🌊 Acqua...');
    }

    renderBattleship();
    updateBattleshipHUD();

    if (targetData.ships.every(s => s.sunk)) {
        finishArcadeGame(shooter, `${shooter} VINCE!`, `Flotta nemica completamente affondata!`, `Vittorie Battaglia Navale: ${appStats.arcade.battleship.wins + (shooter === 'X' ? 1 : 0)}`);
        return;
    }

    if (anyHit) {
        if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(shooter) === true) return;
        bsStartTurnTimer();
        return;
    }

    const nextSym = targetSym;
    ArcadeState.currentPlayer = nextSym;
    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(shooter) === true) return;
    if (ArcadeState.mode === 'online') {
        updateBattleshipHUD();
        renderBattleship();
        return;
    }
    if (ArcadeState.mode === 'local') {
        clearTimeout(ArcadeState.timerTimeout);
        setTimeout(() => {
            if (!ArcadeState.isActive) return;
            d.lastShotEffects = [];
            showPassDeviceScreen(nextSym, () => {
                renderBattleship();
                updateBattleshipHUD();
                bsStartTurnTimer();
            });
        }, 480);
    } else {
        updateBattleshipHUD();
        ArcadeState.isThinking = true;
        ArcadeState.aiTimeout = setTimeout(runBsAITurn, 650);
    }
}

function runBsAITurn() {
    if (!ArcadeState.isActive || ArcadeState.currentPlayer !== 'O') return;
    const d = ArcadeState.data;
    const targetData = d.players.X;
    let chosen = null;

    if (ArcadeState.diff !== 'easy') {
        while (d.aiTargets.length > 0) {
            const cand = d.aiTargets.shift();
            if (targetData.shots[cand[0]][cand[1]] === null && !d.vortices.has(`${cand[0]}-${cand[1]}`)) {
                chosen = cand; break;
            }
        }
    }
    if (!chosen) {
        const avail = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                if (targetData.shots[r][c] === null && !d.vortices.has(`${r}-${c}`)) avail.push([r, c]);
            }
        }
        if (avail.length === 0) return;
        if (ArcadeState.diff === 'hard') {
            const targetParity = ArcadeState.botStyle?.parity ?? 0;
            const parity = avail.filter(([r, c]) => (r + c) % 2 === targetParity);
            const pool = parity.length > 0 ? parity : avail;
            chosen = pool[Math.floor(Math.random() * pool.length)];
        } else {
            chosen = avail[Math.floor(Math.random() * avail.length)];
        }
    }

    const res = bsApplySingleShot(targetData, chosen[0], chosen[1]);
    d.lastShotEffects = [];
    if (res.hit) {
        if (res.sunkShip) {
            playSound('explode');
            triggerScreenShake();
            showArcToast(`⚠️ L'IA ha affondato la tua ${res.sunkShip}!`);
        } else {
            playSound('error');
            showArcToast(`💥 L'IA ha colpito una tua nave!`);
            const adj = [[chosen[0]-1, chosen[1]], [chosen[0]+1, chosen[1]], [chosen[0], chosen[1]-1], [chosen[0], chosen[1]+1]]
                .filter(([nr, nc]) => nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && targetData.shots[nr][nc] === null && !d.vortices.has(`${nr}-${nc}`));
            adj.sort(() => Math.random() - 0.5);
            d.aiTargets.unshift(...adj);
        }
        renderBattleship();
        updateBattleshipHUD();
        if (targetData.ships.every(s => s.sunk)) {
            finishArcadeGame('O', 'IA VINCE!', 'La tua flotta è stata affondata. Navi nemiche rivelate sul radar!');
            renderBattleship();
            return;
        }
        ArcadeState.aiTimeout = setTimeout(runBsAITurn, 720);
    } else {
        playSound('pop');
        ArcadeState.isThinking = false;
        ArcadeState.currentPlayer = 'X';
        renderBattleship();
        updateBattleshipHUD();
        bsStartTurnTimer();
    }
}

registerGame('battleship', {
    init: initBattleship,
    render: renderBattleship,
    updateHUD: updateBattleshipHUD,
    serialize() {
        const d = ArcadeState.data;
        return JSON.stringify({
            vortices: [...d.vortices],
            phase: d.phase,
            players: {
                X: { grid: d.players.X.grid, ships: d.players.X.ships, shots: d.players.X.shots, radarPings: [...d.players.X.radarPings] },
                O: { grid: d.players.O.grid, ships: d.players.O.ships, shots: d.players.O.shots, radarPings: [...d.players.O.radarPings] }
            },
            powerups: d.powerups
        });
    },
    applyState(json) {
        const s = JSON.parse(json);
        const d = ArcadeState.data;
        d.vortices = new Set(s.vortices || []);
        d.phase = ArcadeState.mode === 'online' ? 'battle' : (s.phase || 'battle');
        ['X', 'O'].forEach(sym => {
            if (s.secureFleet && ArcadeState.mode === 'online' && sym === ArcadeState.mySymbol && d._privateOwn) {
                d.players[sym] = {
                    grid: d._privateOwn.grid,
                    ships: d._privateOwn.ships,
                    shots: s.players[sym].shots,
                    radarPings: new Set(s.players[sym].radarPings || [])
                };
            } else {
                d.players[sym] = {
                    grid: s.players[sym].grid,
                    ships: s.players[sym].ships,
                    shots: s.players[sym].shots,
                    radarPings: new Set(s.players[sym].radarPings || [])
                };
            }
        });
        if (s.powerups) d.powerups = s.powerups;
        d.lastShotEffects = Array.isArray(s.lastShotEffects) ? s.lastShotEffects : [];
        renderBattleship();
        updateBattleshipHUD();
    }
});
