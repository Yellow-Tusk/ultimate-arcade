// =========================================================================
// ULTIMATE ARCADE — DOMINO NEON (ALL-FIVES UFFICIALE A 250 PT • SPINNER 4 VIE)
// =========================================================================
import { ArcadeState, AppCallbacks, registerGame } from '../core/state.js';
import { playSound, triggerVibe } from '../core/audio.js';
import { fb, callOnlineAction } from '../core/firebase.js';
import {
    canArcadeHumanAct, showArcToast, startArcTimer,
    setArcTurnUI, finishArcadeGame, showPassDeviceScreen, showFloatingScoreBadge, pickVariedBestMove
} from '../core/arcade-engine.js';
import {
    captureElementRect, flyDominoTileToSVG3D, rackDominoTiles3D
} from '../core/anim3d.js';

const TARGET_SCORE = 250;
const TILE_LONG = 52;
const TILE_SHORT = 26;
const TILE_GAP = 2.5;
const FIXED_CAM_W = 286;
const FIXED_CAM_H = 262;

function createDominoDeck() {
    const deck = [];
    for (let a = 0; a <= 6; a++) {
        for (let b = a; b <= 6; b++) deck.push([a, b]);
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function handPipSum(hand) {
    return hand.reduce((acc, [a, b]) => acc + a + b, 0);
}

// Regola autentica Domino: inizia chi possiede il doppio più alto (6|6 -> 0|0),
// altrimenti chi ha la tessera con somma punti più alta.
function findStartingPlayerAndTile(handX, handO) {
    let bestDouble = -1;
    let starter = 'X';
    let starterTileIdx = 0;

    handX.forEach(([a, b], i) => {
        if (a === b && a > bestDouble) { bestDouble = a; starter = 'X'; starterTileIdx = i; }
    });
    handO.forEach(([a, b], i) => {
        if (a === b && a > bestDouble) { bestDouble = a; starter = 'O'; starterTileIdx = i; }
    });
    if (bestDouble >= 0) {
        return { starter, tileIdx: starterTileIdx, isDouble: true, label: `[${bestDouble}|${bestDouble}]` };
    }

    let bestSum = -1;
    handX.forEach(([a, b], i) => {
        if (a + b > bestSum) { bestSum = a + b; starter = 'X'; starterTileIdx = i; }
    });
    handO.forEach(([a, b], i) => {
        if (a + b > bestSum) { bestSum = a + b; starter = 'O'; starterTileIdx = i; }
    });
    const t = starter === 'X' ? handX[starterTileIdx] : handO[starterTileIdx];
    return { starter, tileIdx: starterTileIdx, isDouble: false, label: `[${t[0]}|${t[1]}]` };
}

export function isSpinnerOpen(d) {
    if (!d || !d.spinner) return false;
    if (d.spinner.arm === 'root') return d.leftArm.length > 0 && d.rightArm.length > 0;
    if (d.spinner.arm === 'left') return d.leftArm.length > d.spinner.idx + 1;
    if (d.spinner.arm === 'right') return d.rightArm.length > d.spinner.idx + 1;
    return false;
}

function tileFitsAll(tile, d) {
    if (!d.root) return { left: true, right: false, up: false, down: false };
    const [a, b] = tile;
    const spOpen = isSpinnerOpen(d);
    const upTarget = d.upArm.length > 0 ? d.upEnd : (d.spinner ? d.spinner.val : null);
    const downTarget = d.downArm.length > 0 ? d.downEnd : (d.spinner ? d.spinner.val : null);
    return {
        left: a === d.leftEnd || b === d.leftEnd,
        right: a === d.rightEnd || b === d.rightEnd,
        up: spOpen && (a === upTarget || b === upTarget),
        down: spOpen && (a === downTarget || b === downTarget)
    };
}

// Somma di tutte le estremità aperte (Testa + Coda + eventuali rami Nord/Sud dello Spinner).
// I doppi alle estremità contano entrambe le facce; i lati Nord/Sud dello Spinner contano solo quando giocati.
export function computeOpenEndsSum(d) {
    if (!d.root) return 0;
    if (d.leftArm.length === 0 && d.rightArm.length === 0) {
        return d.root.a + d.root.b;
    }
    let leftVal = d.leftEnd;
    if (d.leftArm.length > 0) {
        const lt = d.leftArm[d.leftArm.length - 1];
        if (lt.a === lt.b) leftVal = lt.a * 2;
    } else if (d.root.a === d.root.b) {
        leftVal = d.root.a * 2;
    }

    let rightVal = d.rightEnd;
    if (d.rightArm.length > 0) {
        const rt = d.rightArm[d.rightArm.length - 1];
        if (rt.a === rt.b) rightVal = rt.a * 2;
    } else if (d.root.a === d.root.b) {
        rightVal = d.root.a * 2;
    }

    let upVal = 0;
    if (d.upArm && d.upArm.length > 0) {
        const ut = d.upArm[d.upArm.length - 1];
        upVal = ut.a === ut.b ? ut.a * 2 : d.upEnd;
    }

    let downVal = 0;
    if (d.downArm && d.downArm.length > 0) {
        const dt = d.downArm[d.downArm.length - 1];
        downVal = dt.a === dt.b ? dt.a * 2 : d.downEnd;
    }

    return leftVal + rightVal + upVal + downVal;
}

function halfPipSVG(val) {
    const pos = {
        0: [],
        1: [[50, 50]],
        2: [[28, 28], [72, 72]],
        3: [[28, 28], [50, 50], [72, 72]],
        4: [[28, 28], [72, 28], [28, 72], [72, 72]],
        5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
        6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
    }[val] || [];
    return `<svg viewBox="0 0 100 100" class="dom-pip-svg">${pos.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="currentColor"/>`).join('')}</svg>`;
}

function pipDotsSVG(val, ox, oy, size) {
    const pos = {
        0: [],
        1: [[0.5, 0.5]],
        2: [[0.28, 0.28], [0.72, 0.72]],
        3: [[0.28, 0.28], [0.5, 0.5], [0.72, 0.72]],
        4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
        5: [[0.28, 0.28], [0.72, 0.28], [0.5, 0.5], [0.28, 0.72], [0.72, 0.72]],
        6: [[0.28, 0.23], [0.72, 0.23], [0.28, 0.5], [0.72, 0.5], [0.28, 0.77], [0.72, 0.77]]
    }[val] || [];
    const r = size * 0.11;
    return pos.map(([px, py]) => `<circle cx="${ox + px * size}" cy="${oy + py * size}" r="${r}" fill="currentColor"/>`).join('');
}

function nextPerpDir(dir, preferSign) {
    if (dir === 'E') return preferSign > 0 ? 'S' : 'N';
    if (dir === 'W') return preferSign > 0 ? 'N' : 'S';
    if (dir === 'S') return preferSign > 0 ? 'W' : 'E';
    return preferSign > 0 ? 'E' : 'W';
}

function stepCoords(prev, a, b, dir, isSpinnerBranch = false) {
    const isDouble = a === b;
    const prevW = prev.w;
    const prevH = prev.h;
    const horizontal = (dir === 'E' || dir === 'W');
    const w = horizontal ? (isDouble ? TILE_SHORT : TILE_LONG) : (isDouble ? TILE_LONG : TILE_SHORT);
    const h = horizontal ? (isDouble ? TILE_LONG : TILE_SHORT) : (isDouble ? TILE_SHORT : TILE_LONG);

    // Exact center of the connecting (free) half on `prev` so 90° turns attach to the matching number, never the middle
    let anchorX = prev.x;
    let anchorY = prev.y;
    if (!isSpinnerBranch) {
        if (prev.horizontal && prev.w === TILE_LONG) {
            anchorX = prev.dir === 'W' ? (prev.x - TILE_SHORT / 2) : (prev.x + TILE_SHORT / 2);
        } else if (!prev.horizontal && prev.h === TILE_LONG) {
            anchorY = prev.dir === 'N' ? (prev.y - TILE_SHORT / 2) : (prev.y + TILE_SHORT / 2);
        }
    }

    let x = prev.x;
    let y = prev.y;
    if (dir === 'E') {
        x = prev.x + prevW / 2 + TILE_GAP + w / 2;
        y = (prev.dir === 'E' || prev.dir === 'W') ? prev.y : anchorY;
    } else if (dir === 'W') {
        x = prev.x - prevW / 2 - TILE_GAP - w / 2;
        y = (prev.dir === 'E' || prev.dir === 'W') ? prev.y : anchorY;
    } else if (dir === 'S') {
        y = prev.y + prevH / 2 + TILE_GAP + h / 2;
        x = (prev.dir === 'S' || prev.dir === 'N') ? prev.x : anchorX;
    } else if (dir === 'N') {
        y = prev.y - prevH / 2 - TILE_GAP - h / 2;
        x = (prev.dir === 'S' || prev.dir === 'N') ? prev.x : anchorX;
    }

    const v1 = (dir === 'E' || dir === 'S') ? a : b;
    const v2 = (dir === 'E' || dir === 'S') ? b : a;
    return { x, y, w, h, v1, v2, horizontal: w > h, dir };
}

function rectsOverlap(n1, n2, pad = 2) {
    return Math.abs(n1.x - n2.x) < (n1.w + n2.w) / 2 + pad &&
           Math.abs(n1.y - n2.y) < (n1.h + n2.h) / 2 + pad;
}

function chooseSnakeDir(prev, a, b, curDir, primaryDir, placed, isSpinnerBranch = false) {
    // Limiti compatti calibrati sul tavolo fisso portrait così la catena serpente si ripiega
    // ordinatamente dentro il tavolo senza mai rimpicciolire le tessere!
    const LIMIT_X = 86;
    const LIMIT_Y = 82;
    const candidates = [];

    if (curDir === 'E') {
        if (prev.x < LIMIT_X) candidates.push('E', 'S', 'N');
        else candidates.push('S', 'N', 'W', 'E');
    } else if (curDir === 'W') {
        if (prev.x > -LIMIT_X) candidates.push('W', 'N', 'S');
        else candidates.push('N', 'S', 'E', 'W');
    } else if (curDir === 'S') {
        if (prev.y < LIMIT_Y && Math.abs(prev.x) < LIMIT_X + 26) {
            const turn = primaryDir === 'E' ? 'W' : 'E';
            candidates.push('S', turn, primaryDir);
        } else {
            const turn = prev.x >= 0 ? 'W' : 'E';
            candidates.push(turn, 'S', turn === 'W' ? 'E' : 'W');
        }
    } else if (curDir === 'N') {
        if (prev.y > -LIMIT_Y && Math.abs(prev.x) < LIMIT_X + 26) {
            const turn = primaryDir === 'W' ? 'E' : 'W';
            candidates.push('N', turn, primaryDir);
        } else {
            const turn = prev.x <= 0 ? 'E' : 'W';
            candidates.push(turn, 'N', turn === 'E' ? 'W' : 'E');
        }
    }

    for (const dir of candidates) {
        const cand = stepCoords(prev, a, b, dir, isSpinnerBranch);
        if (!placed.some(p => rectsOverlap(cand, p))) {
            return { dir, node: cand };
        }
    }
    const fallbackDir = candidates[0] || curDir;
    return { dir: fallbackDir, node: stepCoords(prev, a, b, fallbackDir, isSpinnerBranch) };
}

function buildTableGeometry(d) {
    if (!d.root) return [];
    const items = [];
    const r = d.root;
    const rootDouble = r.a === r.b;
    const rootNode = {
        x: 0, y: 0,
        w: rootDouble ? TILE_SHORT : TILE_LONG,
        h: rootDouble ? TILE_LONG : TILE_SHORT,
        v1: r.a, v2: r.b,
        horizontal: !rootDouble,
        dir: 'E',
        isEdge: d.leftArm.length === 0 || d.rightArm.length === 0,
        isNewest: d.lastArm === 'root',
        isSpinner: d.spinner && d.spinner.arm === 'root'
    };
    items.push(rootNode);
    let spinnerNode = (d.spinner && d.spinner.arm === 'root') ? rootNode : null;

    let prevR = rootNode;
    let curDirR = 'E';
    d.rightArm.forEach((t, idx) => {
        const picked = chooseSnakeDir(prevR, t.a, t.b, curDirR, 'E', items);
        curDirR = picked.dir;
        const node = picked.node;
        node.isEdge = idx === d.rightArm.length - 1;
        node.edgeSide = 'right';
        node.isNewest = d.lastArm === 'right' && idx === d.rightArm.length - 1;
        if (d.spinner && d.spinner.arm === 'right' && d.spinner.idx === idx) {
            node.isSpinner = true;
            spinnerNode = node;
        }
        items.push(node);
        prevR = node;
    });

    let prevL = rootNode;
    let curDirL = 'W';
    d.leftArm.forEach((t, idx) => {
        const picked = chooseSnakeDir(prevL, t.a, t.b, curDirL, 'W', items);
        curDirL = picked.dir;
        const node = picked.node;
        node.isEdge = idx === d.leftArm.length - 1;
        node.edgeSide = 'left';
        node.isNewest = d.lastArm === 'left' && idx === d.leftArm.length - 1;
        if (d.spinner && d.spinner.arm === 'left' && d.spinner.idx === idx) {
            node.isSpinner = true;
            spinnerNode = node;
        }
        items.push(node);
        prevL = node;
    });

    if (spinnerNode && d.upArm && d.upArm.length > 0) {
        let prevU = spinnerNode;
        let curDirU = 'N';
        d.upArm.forEach((t, idx) => {
            const picked = chooseSnakeDir(prevU, t.a, t.b, curDirU, 'N', items, idx === 0);
            curDirU = picked.dir;
            const node = picked.node;
            node.isEdge = idx === d.upArm.length - 1;
            node.edgeSide = 'up';
            node.isNewest = d.lastArm === 'up' && idx === d.upArm.length - 1;
            items.push(node);
            prevU = node;
        });
    }

    if (spinnerNode && d.downArm && d.downArm.length > 0) {
        let prevD = spinnerNode;
        let curDirD = 'S';
        d.downArm.forEach((t, idx) => {
            const picked = chooseSnakeDir(prevD, t.a, t.b, curDirD, 'S', items, idx === 0);
            curDirD = picked.dir;
            const node = picked.node;
            node.isEdge = idx === d.downArm.length - 1;
            node.edgeSide = 'down';
            node.isNewest = d.lastArm === 'down' && idx === d.downArm.length - 1;
            items.push(node);
            prevD = node;
        });
    }

    return items;
}

function computeGhostSlotNodes(d, items, selTile) {
    if (!d.root || !selTile || !items.length) return [];
    const fits = tileFitsAll(selTile, d);
    const validSides = ['left', 'right', 'up', 'down'].filter(s => fits[s]);
    if (validSides.length < 2) return [];

    const rootNode = items[0];
    const rightEndNode = items.slice().reverse().find(it => it.edgeSide === 'right') || rootNode;
    const leftEndNode = items.slice().reverse().find(it => it.edgeSide === 'left') || rootNode;
    const spinnerNode = items.find(it => it.isSpinner) || null;
    const upEndNode = items.slice().reverse().find(it => it.edgeSide === 'up') || spinnerNode;
    const downEndNode = items.slice().reverse().find(it => it.edgeSide === 'down') || spinnerNode;

    const ghosts = [];
    validSides.forEach(side => {
        const [a, b] = selTile;
        let prev = null;
        let curDir = 'E';
        let primaryDir = 'E';
        let conn = 0;
        let isSpBranch = false;

        if (side === 'left') {
            prev = leftEndNode;
            curDir = prev === rootNode ? 'W' : prev.dir;
            primaryDir = 'W';
            conn = d.leftEnd;
        } else if (side === 'right') {
            prev = rightEndNode;
            curDir = prev === rootNode ? 'E' : prev.dir;
            primaryDir = 'E';
            conn = d.rightEnd;
        } else if (side === 'up' && upEndNode) {
            prev = upEndNode;
            isSpBranch = (!d.upArm || d.upArm.length === 0);
            curDir = isSpBranch ? 'N' : prev.dir;
            primaryDir = 'N';
            conn = (!isSpBranch) ? d.upEnd : d.spinner.val;
        } else if (side === 'down' && downEndNode) {
            prev = downEndNode;
            isSpBranch = (!d.downArm || d.downArm.length === 0);
            curDir = isSpBranch ? 'S' : prev.dir;
            primaryDir = 'S';
            conn = (!isSpBranch) ? d.downEnd : d.spinner.val;
        }
        if (!prev) return;
        const free = (a === conn) ? b : a;
        const picked = chooseSnakeDir(prev, conn, free, curDir, primaryDir, items, isSpBranch);
        const pts = previewAllFivesGain(d, selTile, side);
        ghosts.push({ side, node: picked.node, pts });
    });
    return ghosts;
}

function renderDominoTableSVG(d, activeSelTile = null) {
    const items = buildTableGeometry(d);
    if (!items.length) {
        return `<div class="dom-empty-felt-hint">
            <span class="text-sm font-extrabold text-emerald-100">Round ${d.round || 1}</span>
            <span class="text-[11px] text-emerald-200/75">Tocca ${d.startLabel || 'il doppio più alto'} nella tua rastrelliera per aprire la mano</span>
        </div>`;
    }

    const ghosts = activeSelTile ? computeGhostSlotNodes(d, items, activeSelTile) : [];
    const allBounds = [...items, ...ghosts.map(g => g.node)];

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    allBounds.forEach(it => {
        minX = Math.min(minX, it.x - it.w / 2);
        maxX = Math.max(maxX, it.x + it.w / 2);
        minY = Math.min(minY, it.y - it.h / 2);
        maxY = Math.max(maxY, it.y + it.h / 2);
    });

    // SCALA FISSA COSTANTE: il viewBox ha dimensione fissa (non si allarga mai quando si aggiungono tessere),
    // così ogni tessera mantiene SEMPRE la stessa dimensione medio-grande sul panno da gioco!
    const zoom = Math.max(0.65, Math.min(1.65, d.zoom || 1));
    let gMinX = Infinity, gMaxX = -Infinity, gMinY = Infinity, gMaxY = -Infinity;
    ghosts.forEach(g => {
        gMinX = Math.min(gMinX, g.node.x - g.node.w / 2);
        gMaxX = Math.max(gMaxX, g.node.x + g.node.w / 2);
        gMinY = Math.min(gMinY, g.node.y - g.node.h / 2);
        gMaxY = Math.max(gMaxY, g.node.y + g.node.h / 2);
    });
    const ghostSpanW = ghosts.length >= 2 ? (gMaxX - gMinX + 36) : 0;
    const ghostSpanH = ghosts.length >= 2 ? (gMaxY - gMinY + 36) : 0;
    const rawW = Math.max(FIXED_CAM_W / zoom, ghostSpanW);
    const rawH = Math.max(FIXED_CAM_H / zoom, ghostSpanH);

    let baseCx = ghosts.length >= 2 && (ghostSpanW > FIXED_CAM_W / zoom || ghostSpanH > FIXED_CAM_H / zoom)
        ? (gMinX + gMaxX) / 2
        : (minX + maxX) / 2;
    let baseCy = ghosts.length >= 2 && (ghostSpanW > FIXED_CAM_W / zoom || ghostSpanH > FIXED_CAM_H / zoom)
        ? (gMinY + gMaxY) / 2
        : (minY + maxY) / 2;
    const newest = items.find(it => it.isNewest);
    const spanW = maxX - minX + 20;
    const spanH = maxY - minY + 20;
    // Se una catena molto lunga supera il riquadro fisso, segue dolcemente l'ultima tessera giocata
    if (newest && spanW > rawW) {
        const maxShiftX = (spanW - rawW) / 2;
        baseCx += Math.max(-maxShiftX, Math.min(maxShiftX, (newest.x - baseCx) * 0.72));
    }
    if (newest && spanH > rawH) {
        const maxShiftY = (spanH - rawH) / 2;
        baseCy += Math.max(-maxShiftY, Math.min(maxShiftY, (newest.y - baseCy) * 0.72));
    }

    const cx = baseCx - (d.panX || 0);
    const cy = baseCy - (d.panY || 0);
    const vbX = (cx - rawW / 2).toFixed(1);
    const vbY = (cy - rawH / 2).toFixed(1);

    const defs = `
        <defs>
            <linearGradient id="domIvoryFace" x1="0" y1="0" x2="0.3" y2="1">
                <stop offset="0%" stop-color="#fefcf6"/>
                <stop offset="100%" stop-color="#e7dec6"/>
            </linearGradient>
        </defs>
    `;

    const tilesSVG = items.map(it => {
        const x0 = it.x - it.w / 2;
        const y0 = it.y - it.h / 2;
        const rimColor = it.isNewest ? '#f59e0b' : (it.isSpinner ? '#d97706' : '#b5a78c');
        const sw = it.isNewest ? 1.9 : 1.1;
        const cls = it.isNewest ? ' class="dom-svg-pop"' : '';
        let inner = '';
        if (it.horizontal) {
            inner = `
                <line x1="${it.x}" y1="${y0 + 3.5}" x2="${it.x}" y2="${y0 + it.h - 3.5}" stroke="#8c7e65" stroke-width="1.3"/>
                <circle cx="${it.x}" cy="${it.y}" r="1.7" fill="#d97706"/>
                ${pipDotsSVG(it.v1, x0, y0, TILE_SHORT)}
                ${pipDotsSVG(it.v2, x0 + TILE_SHORT, y0, TILE_SHORT)}
            `;
        } else {
            inner = `
                <line x1="${x0 + 3.5}" y1="${it.y}" x2="${x0 + it.w - 3.5}" y2="${it.y}" stroke="#8c7e65" stroke-width="1.3"/>
                <circle cx="${it.x}" cy="${it.y}" r="1.7" fill="#d97706"/>
                ${pipDotsSVG(it.v1, x0, y0, TILE_SHORT)}
                ${pipDotsSVG(it.v2, x0, y0 + TILE_SHORT, TILE_SHORT)}
            `;
        }
        return `<g${cls} style="color:#1e293b">
            <rect x="${x0}" y="${y0 + 2.6}" width="${it.w}" height="${it.h}" rx="4.8" fill="rgba(0,0,0,0.42)"/>
            <rect x="${x0}" y="${y0 + 1.8}" width="${it.w}" height="${it.h}" rx="4.8" fill="#8f826a"/>
            <rect x="${x0}" y="${y0}" width="${it.w}" height="${it.h}" rx="4.8" fill="url(#domIvoryFace)" stroke="${rimColor}" stroke-width="${sw}"/>
            ${inner}
        </g>`;
    }).join('');

    // Slot fantasma interattivi direttamente sulle estremità della catena sul panno!
    const ghostsSVG = ghosts.map(g => {
        const n = g.node;
        const x0 = n.x - n.w / 2;
        const y0 = n.y - n.h / 2;
        const stroke = g.pts > 0 ? '#fbbf24' : '#38bdf8';
        const fill = g.pts > 0 ? 'rgba(251, 191, 36, 0.28)' : 'rgba(56, 189, 248, 0.25)';
        const lbl = g.pts > 0 ? `+${g.pts}` : '+';
        return `<g class="dom-ghost-target" data-dom-side="${g.side}" style="cursor:pointer;">
            <rect x="${x0 - 8}" y="${y0 - 8}" width="${n.w + 16}" height="${n.h + 16}" rx="8" fill="transparent"/>
            <rect x="${x0}" y="${y0}" width="${n.w}" height="${n.h}" rx="4.8" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-dasharray="3.5 2.5"/>
            <text x="${n.x}" y="${n.y + 3.5}" text-anchor="middle" font-size="10" font-weight="900" fill="${stroke}" style="pointer-events:none;">${lbl}</text>
        </g>`;
    }).join('');

    return `<svg viewBox="${vbX} ${vbY} ${rawW.toFixed(1)} ${rawH.toFixed(1)}" class="dom-table-svg" preserveAspectRatio="xMidYMid meet">${defs}${tilesSVG}${ghostsSVG}</svg>`;
}

function dealDominoRound(scores, roundNum) {
    const deck = createDominoDeck();
    let handX = deck.splice(0, 7);
    let handO = deck.splice(0, 7);
    let startInfo = findStartingPlayerAndTile(handX, handO);
    if (ArcadeState.mode === 'pc' && roundNum === 1 && ArcadeState.pcStartsFirst && startInfo.starter !== 'X') {
        [handX, handO] = [handO, handX];
        startInfo = { ...startInfo, starter: 'X' };
    }

    ArcadeState.data = {
        scores: { X: scores.X || 0, O: scores.O || 0 },
        round: roundNum,
        hands: { X: handX, O: handO },
        boneyard: deck,
        root: null,
        spinner: null,
        leftArm: [],
        rightArm: [],
        upArm: [],
        downArm: [],
        leftEnd: null,
        rightEnd: null,
        upEnd: null,
        downEnd: null,
        leftDir: 'W',
        rightDir: 'E',
        upDir: 'N',
        downDir: 'S',
        selectedIdx: -1,
        passesInRow: 0,
        lastArm: null,
        mustPlayIdx: startInfo.tileIdx,
        startLabel: startInfo.label,
        roundTransition: false,
        roundSummary: null,
        justDealt: true,
        zoom: 1,
        panX: 0,
        panY: 0
    };
    ArcadeState.currentPlayer = startInfo.starter;
    showArcToast(`🎲 Round ${roundNum}: ${startInfo.starter} inizia con ${startInfo.isDouble ? 'il doppio più alto' : 'la tessera più alta'} ${startInfo.label}!`);
    updateDominoHUD();
    renderDomino();
    scheduleDominoTimer();
    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym) {
        scheduleDominoAI();
    }
}

export function initDomino() {
    dealDominoRound({ X: 0, O: 0 }, 1);
}

function scheduleDominoTimer() {
    startArcTimer(18, () => {
        const w = ArcadeState.currentPlayer === 'X' ? 'O' : 'X';
        finishArcadeGame(w, `${w} VINCE!`, `Tempo Blitz scaduto per ${ArcadeState.currentPlayer}!`);
    });
}

export function updateDominoHUD() {
    const d = ArcadeState.data;
    const cp = ArcadeState.currentPlayer;
    setArcTurnUI(cp, cp === 'X' ? 'player-x' : 'player-o');
    const pills = document.getElementById('arc-info-pills');
    if (pills) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${d.scores.X}/${TARGET_SCORE}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${d.scores.O}/${TARGET_SCORE}</span>
        `;
    }
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) undoBtn.classList.add('hidden');
}

function domPlayerLabel(sym) {
    if (!sym) return '';
    if (ArcadeState.mode === 'pc') return sym === (ArcadeState.mySymbol || 'X') ? 'TU' : 'IA';
    if (ArcadeState.mode === 'online') return sym === ArcadeState.mySymbol ? `TU (${sym})` : `AVV (${sym})`;
    return `Gioc. ${sym}`;
}

function renderDominoRemTileHTML(tile, idx, awardToWinner = true) {
    const a = Number(tile?.[0] ?? 0);
    const b = Number(tile?.[1] ?? 0);
    const pts = a + b;
    const chipCls = awardToWinner ? 'dom-rem-pts dom-rem-pts-gold' : 'dom-rem-pts dom-rem-pts-muted';
    return `<div class="dom-rem-item" style="animation-delay:${idx * 65}ms">
        <div class="dom-rem-tile">
            <div class="dom-half">${halfPipSVG(a)}</div>
            <div class="dom-div-h"></div>
            <div class="dom-half">${halfPipSVG(b)}</div>
        </div>
        <span class="${chipCls}">${awardToWinner ? '+' : ''}${pts} pt</span>
    </div>`;
}

function renderDominoRoundSummaryHTML(d) {
    const rs = d.roundSummary;
    if (!rs) return '';
    const xTiles = rs.handsLeft?.X || [];
    const oTiles = rs.handsLeft?.O || [];
    const sx = handPipSum(xTiles);
    const so = handPipSum(oTiles);
    const isBlocked = rs.reason === 'blocked';

    let kicker = isBlocked ? `🔒 TAVOLO BLOCCATO • MANO ${rs.round}` : `🏆 DOMINO! • MANO ${rs.round}`;
    let headline = '';
    let bonusBadge = '';
    let bodyRowsHTML = '';

    if (!isBlocked) {
        const winSym = rs.winner || 'X';
        const loseSym = winSym === 'X' ? 'O' : 'X';
        const loseTiles = winSym === 'X' ? oTiles : xTiles;
        headline = `${domPlayerLabel(winSym)} svuota la mano!`;
        bonusBadge = `<span class="dom-round-bonus-pill">+${rs.bonusPts} pt${rs.playFivePts > 0 ? ` <small>(+${rs.playFivePts} ×5)</small>` : ''}</span>`;
        const tilesHTML = loseTiles.length > 0
            ? loseTiles.map((t, i) => renderDominoRemTileHTML(t, i, true)).join('')
            : `<span class="text-[11px] opacity-70">Nessuna tessera rimasta</span>`;
        bodyRowsHTML = `
            <div class="dom-rem-section">
                <div class="dom-rem-sec-hdr">
                    <span>Tessere rimaste a <strong>${domPlayerLabel(loseSym)}</strong></span>
                    <span class="text-amber-300 font-extrabold">→ +${rs.bonusPts} pt a ${domPlayerLabel(winSym)}</span>
                </div>
                <div class="dom-rem-tiles-row">${tilesHTML}</div>
            </div>
        `;
    } else if (rs.winner) {
        const winSym = rs.winner;
        const loseSym = winSym === 'X' ? 'O' : 'X';
        const winTiles = winSym === 'X' ? xTiles : oTiles;
        const loseTiles = winSym === 'X' ? oTiles : xTiles;
        const winSum = winSym === 'X' ? sx : so;
        const loseSum = winSym === 'X' ? so : sx;
        headline = `${domPlayerLabel(winSym)} vince (${winSum} pt vs ${loseSum} pt)`;
        bonusBadge = `<span class="dom-round-bonus-pill">+${rs.bonusPts} pt</span>`;
        bodyRowsHTML = `
            <div class="dom-rem-section">
                <div class="dom-rem-sec-hdr">
                    <span>Tessere di <strong>${domPlayerLabel(loseSym)}</strong> (${loseSum} pt)</span>
                    <span class="text-amber-300 font-extrabold">→ +${rs.bonusPts} pt a ${domPlayerLabel(winSym)}</span>
                </div>
                <div class="dom-rem-tiles-row">${loseTiles.map((t, i) => renderDominoRemTileHTML(t, i, true)).join('')}</div>
            </div>
            <div class="dom-rem-section dom-rem-section-sub">
                <div class="dom-rem-sec-hdr">
                    <span>Tessere di <strong>${domPlayerLabel(winSym)}</strong> (mano più bassa: ${winSum} pt)</span>
                </div>
                <div class="dom-rem-tiles-row">${winTiles.map((t, i) => renderDominoRemTileHTML(t, i, false)).join('')}</div>
            </div>
        `;
    } else {
        headline = `Mano bloccata in parità (${sx} pt a testa)`;
        bonusBadge = `<span class="dom-round-bonus-pill dom-round-bonus-tie">+0 pt</span>`;
        bodyRowsHTML = `
            <div class="dom-rem-section dom-rem-section-sub">
                <div class="dom-rem-sec-hdr"><span>Tessere di <strong>${domPlayerLabel('X')}</strong> (${sx} pt)</span></div>
                <div class="dom-rem-tiles-row">${xTiles.map((t, i) => renderDominoRemTileHTML(t, i, false)).join('')}</div>
            </div>
            <div class="dom-rem-section dom-rem-section-sub">
                <div class="dom-rem-sec-hdr"><span>Tessere di <strong>${domPlayerLabel('O')}</strong> (${so} pt)</span></div>
                <div class="dom-rem-tiles-row">${oTiles.map((t, i) => renderDominoRemTileHTML(t, i, false)).join('')}</div>
            </div>
        `;
    }

    const nextBtnLbl = rs.onlineOverlay
        ? `Continua Mano ${d.round} →`
        : rs.matchOver
            ? `🏆 Risultato Finale →`
            : `Mano ${rs.round + 1} →`;

    return `<div class="dom-round-overlay">
        <div class="dom-round-card">
            <div class="dom-round-hdr">
                <div class="min-w-0">
                    <div class="dom-round-kicker">${kicker}</div>
                    <div class="dom-round-title">${headline}</div>
                </div>
                ${bonusBadge}
            </div>
            <div class="dom-round-body">${bodyRowsHTML}</div>
            <div class="dom-round-ftr">
                <div class="dom-round-scores">
                    <span class="dom-round-sc-x">${domPlayerLabel('X')}: <strong>${rs.scoresAfter.X}</strong>/${TARGET_SCORE}</span>
                    <span class="dom-round-sc-o">${domPlayerLabel('O')}: <strong>${rs.scoresAfter.O}</strong>/${TARGET_SCORE}</span>
                </div>
                <button type="button" onclick="dominoNextRound()" class="dom-round-next-btn">${nextBtnLbl}</button>
            </div>
        </div>
    </div>`;
}

export function renderDomino() {
    const d = ArcadeState.data;
    const wrap = document.getElementById('arc-board-wrapper');
    const footer = document.getElementById('arc-controls-footer');
    if (!wrap || !footer) return;
    wrap.innerHTML = '';
    footer.innerHTML = '';

    const canAct = canArcadeHumanAct() && !d.roundTransition;
    const cp = ArcadeState.currentPlayer;
    const viewer = ArcadeState.mode === 'online' ? ArcadeState.mySymbol : (ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : cp);
    const hand = d.hands[viewer] || [];
    const isEmpty = !d.root;
    const openSum = computeOpenEndsSum(d);

    const shell = document.createElement('div');
    shell.className = 'dom-shell';

    const oppSym = viewer === 'X' ? 'O' : 'X';
    const oppHandArr = d.roundSummary?.handsLeft?.[oppSym] || d.hands[oppSym] || [];
    const oppCount = oppHandArr.length;
    const oppLbl = ArcadeState.mode === 'pc' ? 'IA' : oppSym;

    // Calcola in anticipo il miglior punteggio All-Fives per ogni tessera giocabile in mano
    let maxHandPts = 0;
    const handHints = hand.map((tile, idx) => {
        const fits = tileFitsAll(tile, d);
        const allowedFirst = !isEmpty || d.mustPlayIdx < 0 || idx === d.mustPlayIdx;
        const playable = canAct && viewer === cp && allowedFirst && (fits.left || fits.right || fits.up || fits.down);
        let bestPts = 0;
        if (playable) {
            if (isEmpty) {
                bestPts = previewAllFivesGain(d, tile, 'left');
            } else {
                if (fits.left) bestPts = Math.max(bestPts, previewAllFivesGain(d, tile, 'left'));
                if (fits.right) bestPts = Math.max(bestPts, previewAllFivesGain(d, tile, 'right'));
                if (fits.up) bestPts = Math.max(bestPts, previewAllFivesGain(d, tile, 'up'));
                if (fits.down) bestPts = Math.max(bestPts, previewAllFivesGain(d, tile, 'down'));
            }
            if (bestPts > maxHandPts) maxHandPts = bestPts;
        }
        return { fits, playable, bestPts };
    });
    const anyPlayable = handHints.some(h => h.playable);
    const mustDrawNow = canAct && viewer === cp && !anyPlayable && d.boneyard.length > 0;
    const mustPassNow = canAct && viewer === cp && !anyPlayable && d.boneyard.length === 0;

    // 1. Barra superiore stile Domino Ufficiale: Rastrelliera Avversario (mini tessere avorio) • Somma Σ • Pozzo
    const endsBar = document.createElement('div');
    endsBar.className = 'dom-top-strip';
    const miniTilesHTML = Array.from({ length: Math.min(oppCount, 7) })
        .map(() => `<span class="dom-opp-mini-tile"></span>`).join('') +
        (oppCount > 7 ? `<span class="text-[10px] font-mono font-extrabold text-amber-200 ml-0.5">+${oppCount - 7}</span>` : '');
    const isMult5 = !isEmpty && openSum > 0 && openSum % 5 === 0;
    const sumChip = isEmpty
        ? `<span class="dom-sum-badge">Round ${d.round}</span>`
        : `<span class="dom-sum-badge ${isMult5 ? 'dom-sum-mult5' : ''}">Σ <strong>${openSum}</strong>${isMult5 ? ' (×5)' : ''}</span>`;
    const pozzoBtnHTML = mustDrawNow
        ? `<button type="button" onclick="drawDominoTile()" class="dom-boneyard-pill dom-boneyard-draw">🁢 Pesca <strong>${d.boneyard.length}</strong></button>`
        : mustPassNow
            ? `<button type="button" onclick="passDominoTurn()" class="dom-boneyard-pill dom-boneyard-draw">Passa ⏭</button>`
            : `<span class="dom-boneyard-pill">🁢 Pozzo <strong>${d.boneyard.length}</strong></span>`;

    const oppSummaryPts = d.roundSummary ? `<span class="text-[10px] font-extrabold text-amber-300 ml-1">(${handPipSum(oppHandArr)} pt)</span>` : '';
    endsBar.innerHTML = `
        <div class="dom-opp-rack-info">
            <span class="text-[10px] font-extrabold text-slate-300">${oppLbl}</span>
            <div class="flex items-center gap-0.5">${miniTilesHTML || '<span class="text-[10px] opacity-40">0</span>'}${oppSummaryPts}</div>
        </div>
        ${sumChip}
        ${pozzoBtnHTML}
    `;
    shell.appendChild(endsBar);

    // 2. Grande Tavolo Fisso da Torneo (selezione estremità direttamente sul tavolo!)
    const activeSelTile = (canAct && viewer === cp && d.selectedIdx >= 0 && hand[d.selectedIdx] && !isEmpty)
        ? hand[d.selectedIdx]
        : null;
    const table = document.createElement('div');
    table.className = 'dom-table-2d';
    const floatingDrawOrPass = mustDrawNow
        ? `<button type="button" onclick="drawDominoTile()" class="dom-felt-action-fab">🁢 Pesca dal Pozzo (${d.boneyard.length})</button>`
        : mustPassNow
            ? `<button type="button" onclick="passDominoTurn()" class="dom-felt-action-fab dom-felt-pass-fab">Passa Turno ⏭</button>`
            : '';
    table.innerHTML = renderDominoTableSVG(d, activeSelTile) + (d.root && !d.roundSummary ? `
        <div class="dom-zoom-bar">
            <button type="button" onclick="dominoZoom(-0.15)" class="dom-zoom-btn" title="Riduci">−</button>
            <button type="button" onclick="dominoResetView()" class="dom-zoom-btn" title="Centra">◎</button>
            <button type="button" onclick="dominoZoom(0.15)" class="dom-zoom-btn" title="Ingrandisci">+</button>
        </div>
    ` : '') + floatingDrawOrPass + renderDominoRoundSummaryHTML(d);

    let dragStart = null;
    table.addEventListener('pointerdown', (ev) => {
        if (d.roundSummary) return;
        if (ev.target.closest && (ev.target.closest('.dom-zoom-bar') || ev.target.closest('.dom-felt-action-fab') || ev.target.closest('.dom-round-overlay') || ev.target.closest('[data-dom-side]'))) return;
        dragStart = { x: ev.clientX, y: ev.clientY, px: d.panX || 0, py: d.panY || 0, moved: false };
    });
    table.addEventListener('pointermove', (ev) => {
        if (!dragStart) return;
        const dx = ev.clientX - dragStart.x;
        const dy = ev.clientY - dragStart.y;
        if (Math.hypot(dx, dy) < 4 && !dragStart.moved) return;
        dragStart.moved = true;
        const z = d.zoom || 1;
        d.panX = dragStart.px + dx / z;
        d.panY = dragStart.py + dy / z;
        const svg = table.querySelector('svg');
        if (svg) {
            const tmp = document.createElement('div');
            tmp.innerHTML = renderDominoTableSVG(d, activeSelTile);
            const nextSvg = tmp.querySelector('svg');
            if (nextSvg) svg.setAttribute('viewBox', nextSvg.getAttribute('viewBox'));
        }
    });
    const endDrag = () => { dragStart = null; };
    table.addEventListener('pointerup', (ev) => {
        const ghostEl = ev.target.closest ? ev.target.closest('[data-dom-side]') : null;
        if (ghostEl && (!dragStart || !dragStart.moved)) {
            const side = ghostEl.getAttribute('data-dom-side');
            dragStart = null;
            if (side) playDominoSide(side, 'inline');
            return;
        }
        dragStart = null;
    });
    table.addEventListener('pointercancel', endDrag);
    shell.appendChild(table);

    // 3. Rastrelliera Giocatore 3D con Tessere in Plastica Avorio Smussate
    const handBox = document.createElement('div');
    handBox.className = 'dom-hand-grid';
    if (hand.length === 0 && d.roundSummary) {
        handBox.innerHTML = `<div class="col-span-7 text-center py-2 text-xs font-extrabold text-amber-300 tracking-wide">✨ Rastrelliera svuotata — DOMINO!</div>`;
    } else {
        hand.forEach((tile, idx) => {
            const { playable, bestPts } = handHints[idx];
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `dom-hand-tile${playable ? ' dom-playable' : ' dom-tile-dim'}${d.selectedIdx === idx ? ' dom-selected' : ''}`;
            const endRoundPipBadge = d.roundSummary
                ? `<span class="dom-pts-badge">${tile[0] + tile[1]} pt</span>`
                : (bestPts > 0 ? `<span class="dom-pts-badge">+${bestPts}</span>` : '');
            btn.innerHTML = `${endRoundPipBadge}<div class="dom-half">${halfPipSVG(tile[0])}</div><div class="dom-div-h"></div><div class="dom-half">${halfPipSVG(tile[1])}</div>`;
            if (playable) btn.onclick = () => handleDominoTileClick(idx);
            handBox.appendChild(btn);
        });
    }
    shell.appendChild(handBox);

    wrap.appendChild(shell);

    // Dinamica rigida da tessera plastica (scivolata + incastro secco sul tavolo, o inserimento rigido in rastrelliera)
    if (d._pendingTileFlight) {
        const pf = d._pendingTileFlight;
        d._pendingTileFlight = null;
        const newestSvgG = table.querySelector('.dom-svg-pop');
        if (newestSvgG) {
            flyDominoTileToSVG3D(pf.fromRect, table, newestSvgG, { scoredPts: pf.scoredPts });
        }
    }
    if (d._pendingDrawTileRect) {
        d._pendingDrawTileRect = null;
        const handTiles = handBox.querySelectorAll('.dom-hand-tile');
        const lastTile = handTiles[handTiles.length - 1];
        if (lastTile) {
            rackDominoTiles3D([lastTile], { stagger: 0 });
        }
    }
    if (d.justDealt) {
        d.justDealt = false;
        const handTiles = handBox.querySelectorAll('.dom-hand-tile');
        if (handTiles.length > 0) {
            rackDominoTiles3D(handTiles, { stagger: 36 });
        }
    }
}

export function dominoZoom(delta) {
    const d = ArcadeState.data;
    if (!d) return;
    d.zoom = Math.max(0.65, Math.min(1.65, Math.round(((d.zoom || 1) + delta) * 100) / 100));
    playSound('pop');
    renderDomino();
}

export function dominoResetView() {
    const d = ArcadeState.data;
    if (!d) return;
    d.zoom = 1;
    d.panX = 0;
    d.panY = 0;
    playSound('pop');
    renderDomino();
}

export function handleDominoTileClick(idx) {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.roundTransition) return;
    const cp = ArcadeState.currentPlayer;
    const tile = d.hands[cp][idx];
    if (!tile) return;

    const isEmpty = !d.root;
    if (typeof document !== 'undefined') {
        const handTiles = document.querySelectorAll('#arc-board-wrapper .dom-hand-tile');
        d._selectedTileRect = captureElementRect(handTiles[idx]);
    }
    if (isEmpty) {
        if (d.mustPlayIdx >= 0 && idx !== d.mustPlayIdx) return;
        d.selectedIdx = -1;
        executeDominoPlay(idx, 'left', 'inline');
        return;
    }

    const fits = tileFitsAll(tile, d);
    const validSides = ['left', 'right', 'up', 'down'].filter(s => fits[s]);
    if (validSides.length === 0) return;

    // Stile app ufficiale: se la tessera si collega a un solo lato, posizionala subito con 1 tap!
    if (validSides.length === 1) {
        d.selectedIdx = -1;
        executeDominoPlay(idx, validSides[0], 'inline');
        return;
    }

    d.selectedIdx = (d.selectedIdx === idx) ? -1 : idx;
    playSound('pop');
    triggerVibe(8);
    renderDomino();
}

export function playDominoSide(side, turnMode = 'inline') {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.roundTransition || d.selectedIdx < 0) return;
    const idx = d.selectedIdx;
    d.selectedIdx = -1;
    executeDominoPlay(idx, side, turnMode);
}

function checkDominoMatchVictory(scorer) {
    const d = ArcadeState.data;
    if (d.scores[scorer] >= TARGET_SCORE) {
        updateDominoHUD();
        renderDomino();
        const winner = ArcadeState.variants.inversa ? (scorer === 'X' ? 'O' : 'X') : scorer;
        finishArcadeGame(
            winner,
            `${winner} VINCE!`,
            `${scorer} raggiunge ${d.scores[scorer]} punti (obiettivo ${TARGET_SCORE})! Finale: X ${d.scores.X} - O ${d.scores.O}`
        );
        return true;
    }
    return false;
}

function endDominoRoundAndContinue(roundWinner, bonusPts, reasonMsg, opts = {}) {
    const d = ArcadeState.data;
    clearTimeout(ArcadeState.timerTimeout);
    clearTimeout(ArcadeState.aiTimeout);
    clearTimeout(ArcadeState.flipTimeout);

    if (roundWinner && bonusPts > 0) {
        d.scores[roundWinner] += bonusPts;
    }

    const matchOver = !!(
        (roundWinner && d.scores[roundWinner] >= TARGET_SCORE) ||
        d.scores.X >= TARGET_SCORE ||
        d.scores.O >= TARGET_SCORE
    );

    d.roundTransition = true;
    d.selectedIdx = -1;
    d.roundSummary = {
        id: `local-r${d.round}-${Date.now()}`,
        round: d.round,
        reason: opts.reason || 'domino',
        winner: roundWinner,
        bonusPts: bonusPts || 0,
        playFivePts: opts.playFivePts || 0,
        handsLeft: {
            X: (d.hands.X || []).map(t => [t[0], t[1]]),
            O: (d.hands.O || []).map(t => [t[0], t[1]])
        },
        scoresAfter: { X: d.scores.X, O: d.scores.O },
        matchOver
    };

    playSound('win-small');
    triggerVibe([20, 25, 25]);
    showArcToast(reasonMsg);
    updateDominoHUD();
    renderDomino();
}

export function dominoNextRound() {
    const d = ArcadeState.data;
    if (!d || !d.roundSummary) return;
    const rs = d.roundSummary;
    playSound('pop');
    triggerVibe(10);

    if (rs.onlineOverlay) {
        d._dismissedRoundSummaryId = rs.id;
        d.roundSummary = null;
        d.roundTransition = false;
        updateDominoHUD();
        renderDomino();
        return;
    }

    d.roundSummary = null;
    if (rs.matchOver) {
        d.roundTransition = false;
        const scorer = rs.winner || (d.scores.X >= TARGET_SCORE ? 'X' : 'O');
        checkDominoMatchVictory(scorer);
        return;
    }

    const nextScores = { X: rs.scoresAfter.X, O: rs.scoresAfter.O };
    const nextRound = rs.round + 1;
    dealDominoRound(nextScores, nextRound);
    if (AppCallbacks.onArcadeAfterMove) AppCallbacks.onArcadeAfterMove(rs.winner || 'X');
}

async function executeDominoPlay(idx, side, turnMode = 'inline') {
    const d = ArcadeState.data;
    const mover = ArcadeState.currentPlayer;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        if (d._actionPending) return;
        d._actionPending = true;
        try {
            const res = await callOnlineAction({ action: 'dominoPlay', code: ArcadeState.roomCode, tileIdx: idx, side, turnMode });
            if (res && res.scored > 0) {
                playSound('win-small');
                triggerVibe([15, 20, 20]);
                showFloatingScoreBadge(`+${res.scored} pt!`, 'amber');
                showArcToast(`✨ Multiplo di 5! +${res.scored} pt a ${mover}!`);
            } else {
                playSound('move-x');
                triggerVibe(12);
            }
            if (res && res.newRound) {
                showArcToast(`🏆 Round chiuso! Inizia Round ${res.newRound}!`);
            }
        } catch (e) {
            playSound('error');
            showArcToast(`⚠️ ${e?.message || 'Mossa non valida.'}`);
        } finally {
            d._actionPending = false;
        }
        return;
    }
    const viewerBefore = ArcadeState.mode === 'online' ? ArcadeState.mySymbol : (ArcadeState.mode === 'pc' ? (ArcadeState.mySymbol || 'X') : mover);
    let fromRect = null;
    if (mover === viewerBefore) {
        fromRect = d._selectedTileRect || null;
        if (!fromRect && typeof document !== 'undefined') {
            const handTiles = document.querySelectorAll('#arc-board-wrapper .dom-hand-tile');
            fromRect = captureElementRect(handTiles[idx]);
        }
    }
    d._selectedTileRect = null;

    const [a, b] = d.hands[mover].splice(idx, 1)[0];
    d.passesInRow = 0;
    d.mustPlayIdx = -1;

    if (!d.root) {
        d.root = { a, b };
        d.leftEnd = a;
        d.rightEnd = b;
        d.leftDir = 'W';
        d.rightDir = 'E';
        d.lastArm = 'root';
        if (a === b && !d.spinner) {
            d.spinner = { arm: 'root', idx: -1, val: a };
            d.upEnd = a;
            d.downEnd = a;
        }
    } else if (side === 'left') {
        const conn = d.leftEnd;
        const free = (a === conn) ? b : a;
        d.leftArm.push({ a: conn, b: free, dir: 'W' });
        if (a === b && !d.spinner) {
            d.spinner = { arm: 'left', idx: d.leftArm.length - 1, val: a };
            d.upEnd = a;
            d.downEnd = a;
        }
        d.leftEnd = free;
        d.lastArm = 'left';
    } else if (side === 'right') {
        const conn = d.rightEnd;
        const free = (a === conn) ? b : a;
        d.rightArm.push({ a: conn, b: free, dir: 'E' });
        if (a === b && !d.spinner) {
            d.spinner = { arm: 'right', idx: d.rightArm.length - 1, val: a };
            d.upEnd = a;
            d.downEnd = a;
        }
        d.rightEnd = free;
        d.lastArm = 'right';
    } else if (side === 'up') {
        const conn = d.upArm.length > 0 ? d.upEnd : d.spinner.val;
        const free = (a === conn) ? b : a;
        let dir = d.upDir || 'N';
        if (d.upArm.length % 4 === 3) {
            dir = nextPerpDir(dir, 1);
            d.upDir = dir;
        }
        d.upArm.push({ a: conn, b: free, dir });
        d.upEnd = free;
        d.lastArm = 'up';
    } else if (side === 'down') {
        const conn = d.downArm.length > 0 ? d.downEnd : d.spinner.val;
        const free = (a === conn) ? b : a;
        let dir = d.downDir || 'S';
        if (d.downArm.length % 4 === 3) {
            dir = nextPerpDir(dir, 1);
            d.downDir = dir;
        }
        d.downArm.push({ a: conn, b: free, dir });
        d.downEnd = free;
        d.lastArm = 'down';
    }

    // Regola Multipli di 5 (Testa + Coda): se multiplo di 5, va subito al punteggio di chi ha giocato la tessera!
    const openSum = computeOpenEndsSum(d);
    const scoredNow = (openSum > 0 && openSum % 5 === 0) ? openSum : 0;
    d._pendingTileFlight = { fromRect, scoredPts: scoredNow };
    if (scoredNow > 0) {
        d.scores[mover] += openSum;
        playSound('win-small');
        triggerVibe([15, 20, 20]);
        showFloatingScoreBadge(`+${openSum} pt!`, 'amber');
        showArcToast(`✨ Multiplo di 5! +${openSum} pt a ${mover} (${d.scores[mover]}/${TARGET_SCORE})`);
        if (d.hands[mover].length > 0 && checkDominoMatchVictory(mover)) return;
    } else {
        playSound('place');
        triggerVibe(12);
    }

    // Fine Round: se il giocatore finisce le tessere, mostra le tessere rimaste all'avversario e i punti di ogni tessera!
    if (d.hands[mover].length === 0) {
        const opp = mover === 'X' ? 'O' : 'X';
        const remPts = handPipSum(d.hands[opp]);
        endDominoRoundAndContinue(
            mover,
            remPts,
            `🏆 ${mover} chiude il Round ${d.round}! +${remPts} pt dalle tessere rimaste a ${opp}!`,
            { reason: 'domino', playFivePts: scoredNow }
        );
        return;
    }

    advanceDominoTurn(mover);
}

export async function drawDominoTile() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.roundTransition || d._actionPending) return;
    const cp = ArcadeState.currentPlayer;
    if (d.boneyard.length === 0) return;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._actionPending = true;
        try {
            const res = await callOnlineAction({ action: 'dominoDraw', code: ArcadeState.roomCode });
            playSound('pop');
            triggerVibe(10);
            if (res && Array.isArray(res.drawn)) {
                showArcToast(`🎴 Hai pescato [${res.drawn[0]}|${res.drawn[1]}] dal Pozzo!`);
            }
        } catch (e) {
            showArcToast(`⚠️ ${e?.message || 'Impossibile pescare.'}`);
        } finally {
            d._actionPending = false;
        }
        return;
    }
    const drawn = d.boneyard.pop();
    d.hands[cp].push(drawn);
    d._pendingDrawTileRect = true;
    playSound('place');
    triggerVibe(10);
    showArcToast(`🎴 ${cp} pesca [${drawn[0]}|${drawn[1]}] dal Pozzo!`);
    updateDominoHUD();
    renderDomino();
    if (ArcadeState.mode === 'online' && AppCallbacks.syncArcadeOnlineMove) AppCallbacks.syncArcadeOnlineMove();
}

export async function passDominoTurn() {
    const d = ArcadeState.data;
    if (!canArcadeHumanAct() || d.roundTransition || d._actionPending) return;
    const mover = ArcadeState.currentPlayer;
    if (ArcadeState.mode === 'online' && fb.functions && fb.httpsCallable) {
        d._actionPending = true;
        try {
            await callOnlineAction({ action: 'dominoPass', code: ArcadeState.roomCode });
            playSound('error');
            showArcToast(`⏭️ ${mover} passa il turno!`);
        } catch (e) {
            showArcToast(`⚠️ ${e?.message || 'Errore passo turno.'}`);
        } finally {
            d._actionPending = false;
        }
        return;
    }
    d.passesInRow++;
    playSound('error');
    showArcToast(`⏭️ ${mover} passa il turno!`);
    if (d.passesInRow >= 2 && d.boneyard.length === 0) {
        finishBlockedDominoRound();
        return;
    }
    advanceDominoTurn(mover);
}

function finishBlockedDominoRound() {
    const d = ArcadeState.data;
    const sx = handPipSum(d.hands.X);
    const so = handPipSum(d.hands.O);
    if (sx === so) {
        endDominoRoundAndContinue(
            null,
            0,
            `Round ${d.round} bloccato in parità (${sx} pt): si passa al prossimo round!`,
            { reason: 'blocked' }
        );
        return;
    }
    const rw = sx < so ? 'X' : 'O';
    const pts = rw === 'X' ? so : sx;
    endDominoRoundAndContinue(
        rw,
        pts,
        `🔒 Round ${d.round} bloccato! ${rw} ha meno punti e guadagna +${pts} pt dalle tessere avversarie!`,
        { reason: 'blocked' }
    );
}

function advanceDominoTurn(mover) {
    const next = mover === 'X' ? 'O' : 'X';
    ArcadeState.currentPlayer = next;
    ArcadeState.data.selectedIdx = -1;

    if (AppCallbacks.onArcadeAfterMove && AppCallbacks.onArcadeAfterMove(mover)) {
        updateDominoHUD();
        renderDomino();
        return;
    }

    if (ArcadeState.mode === 'local') {
        showPassDeviceScreen(next, () => {
            updateDominoHUD();
            renderDomino();
            scheduleDominoTimer();
        });
        return;
    }

    updateDominoHUD();
    renderDomino();
    scheduleDominoTimer();

    const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
    if (ArcadeState.isActive && ArcadeState.mode === 'pc' && ArcadeState.currentPlayer === aiSym) {
        scheduleDominoAI();
    }
}

function previewAllFivesGain(d, tile, side) {
    const [a, b] = tile;
    if (!d.root) return ((a + b) % 5 === 0) ? (a + b) : 0;
    let newLeftVal = d.leftEnd;
    if (d.leftArm.length > 0 && d.leftArm[d.leftArm.length - 1].a === d.leftArm[d.leftArm.length - 1].b) newLeftVal = d.leftEnd * 2;
    else if (d.leftArm.length === 0 && d.root.a === d.root.b) newLeftVal = d.root.a * 2;

    let newRightVal = d.rightEnd;
    if (d.rightArm.length > 0 && d.rightArm[d.rightArm.length - 1].a === d.rightArm[d.rightArm.length - 1].b) newRightVal = d.rightEnd * 2;
    else if (d.rightArm.length === 0 && d.root.a === d.root.b) newRightVal = d.root.a * 2;

    let newUpVal = 0;
    if (d.upArm && d.upArm.length > 0) {
        const ut = d.upArm[d.upArm.length - 1];
        newUpVal = ut.a === ut.b ? ut.a * 2 : d.upEnd;
    }

    let newDownVal = 0;
    if (d.downArm && d.downArm.length > 0) {
        const dt = d.downArm[d.downArm.length - 1];
        newDownVal = dt.a === dt.b ? dt.a * 2 : d.downEnd;
    }

    if (side === 'left') {
        const free = (a === d.leftEnd) ? b : a;
        newLeftVal = (a === b) ? free * 2 : free;
    } else if (side === 'right') {
        const free = (a === d.rightEnd) ? b : a;
        newRightVal = (a === b) ? free * 2 : free;
    } else if (side === 'up') {
        const conn = d.upArm.length > 0 ? d.upEnd : d.spinner.val;
        const free = (a === conn) ? b : a;
        newUpVal = (a === b) ? free * 2 : free;
    } else if (side === 'down') {
        const conn = d.downArm.length > 0 ? d.downEnd : d.spinner.val;
        const free = (a === conn) ? b : a;
        newDownVal = (a === b) ? free * 2 : free;
    }
    const sum = newLeftVal + newRightVal + newUpVal + newDownVal;
    return (sum > 0 && sum % 5 === 0) ? sum : 0;
}

export function scheduleDominoAI() {
    ArcadeState.isThinking = true;
    clearTimeout(ArcadeState.aiTimeout);
    ArcadeState.aiTimeout = setTimeout(() => {
        const aiSym = ArcadeState.mySymbol === 'O' ? 'X' : 'O';
        if (!ArcadeState.isActive || ArcadeState.currentGame !== 'domino' || ArcadeState.currentPlayer !== aiSym) {
            ArcadeState.isThinking = false;
            return;
        }
        const d = ArcadeState.data;
        if (d.roundTransition) { ArcadeState.isThinking = false; return; }
        const isEmpty = !d.root;

        if (isEmpty && d.mustPlayIdx >= 0) {
            ArcadeState.isThinking = false;
            executeDominoPlay(d.mustPlayIdx, 'left', 'inline');
            return;
        }

        const findPlayable = () => {
            const list = [];
            d.hands[aiSym].forEach((t, idx) => {
                const f = tileFitsAll(t, d);
                if (f.left) list.push({ idx, side: 'left', tile: t });
                if (f.right) list.push({ idx, side: 'right', tile: t });
                if (f.up) list.push({ idx, side: 'up', tile: t });
                if (f.down) list.push({ idx, side: 'down', tile: t });
            });
            return list;
        };

        let plays = findPlayable();
        while (plays.length === 0 && d.boneyard.length > 0) {
            d.hands[aiSym].push(d.boneyard.pop());
            plays = findPlayable();
        }
        updateDominoHUD();

        ArcadeState.isThinking = false;
        if (plays.length === 0) {
            d.passesInRow++;
            showArcToast('⏭️ L\'IA non ha mosse valide e passa!');
            if (d.passesInRow >= 2 && d.boneyard.length === 0) {
                finishBlockedDominoRound();
                return;
            }
            advanceDominoTurn(aiSym);
            return;
        }

        let pick = plays[0];
        if (ArcadeState.diff === 'easy') {
            pick = plays[Math.floor(Math.random() * plays.length)];
        } else {
            const scoredPlays = plays.map(p => {
                const [a, b] = p.tile;
                const fives = previewAllFivesGain(d, p.tile, p.side);
                let sc = fives * 5 + (a + b) + (a === b ? 3 : 0);
                if (ArcadeState.diff === 'hard' && !isEmpty) {
                    const targetEnd = p.side === 'left' ? d.leftEnd
                        : p.side === 'right' ? d.rightEnd
                        : p.side === 'up' ? (d.upArm.length > 0 ? d.upEnd : d.spinner.val)
                        : (d.downArm.length > 0 ? d.downEnd : d.spinner.val);
                    const newEnd = a === targetEnd ? b : a;
                    const ownMatches = d.hands[aiSym].filter((t, i) => i !== p.idx && (t[0] === newEnd || t[1] === newEnd)).length;
                    sc += ownMatches * 4;
                }
                return { move: p, score: sc };
            });
            pick = pickVariedBestMove(scoredPlays, ArcadeState.diff, 7, 500) || plays[0];
        }
        const turnMode = Math.random() < 0.25 ? 'perp' : 'inline';
        executeDominoPlay(pick.idx, pick.side, turnMode);
    }, 880);
}

registerGame('domino', {
    init: initDomino,
    render: renderDomino,
    updateHUD: updateDominoHUD,
    scheduleAI: scheduleDominoAI,
    serialize: () => JSON.stringify({
        scores: ArcadeState.data.scores,
        round: ArcadeState.data.round,
        hands: ArcadeState.data.hands,
        boneyard: ArcadeState.data.boneyard,
        root: ArcadeState.data.root,
        spinner: ArcadeState.data.spinner || null,
        leftArm: ArcadeState.data.leftArm,
        rightArm: ArcadeState.data.rightArm,
        upArm: ArcadeState.data.upArm || [],
        downArm: ArcadeState.data.downArm || [],
        leftEnd: ArcadeState.data.leftEnd,
        rightEnd: ArcadeState.data.rightEnd,
        upEnd: ArcadeState.data.upEnd ?? null,
        downEnd: ArcadeState.data.downEnd ?? null,
        leftDir: ArcadeState.data.leftDir,
        rightDir: ArcadeState.data.rightDir,
        upDir: ArcadeState.data.upDir || 'N',
        downDir: ArcadeState.data.downDir || 'S',
        passesInRow: ArcadeState.data.passesInRow,
        lastArm: ArcadeState.data.lastArm,
        mustPlayIdx: ArcadeState.data.mustPlayIdx
    }),
    applyState: (json) => {
        const s = JSON.parse(json);
        ArcadeState.data.scores = s.scores || { X: 0, O: 0 };
        ArcadeState.data.round = s.round || 1;
        if (s.secureHands && ArcadeState.mode === 'online') {
            const mySym = ArcadeState.mySymbol;
            const oppSym = mySym === 'X' ? 'O' : 'X';
            const myHand = Array.isArray(ArcadeState.data._privateHand) ? ArcadeState.data._privateHand : [];
            const oppCount = (s.handCounts && Number.isInteger(s.handCounts[oppSym])) ? s.handCounts[oppSym] : 0;
            ArcadeState.data.hands = {
                [mySym]: myHand,
                [oppSym]: new Array(oppCount).fill([0, 0])
            };
        } else {
            ArcadeState.data.hands = s.hands;
        }
        const dismissedId = ArcadeState.data?._dismissedRoundSummaryId || null;
        ArcadeState.data.boneyard = s.boneyard;
        ArcadeState.data.root = s.root;
        ArcadeState.data.spinner = s.spinner || null;
        ArcadeState.data.leftArm = s.leftArm || [];
        ArcadeState.data.rightArm = s.rightArm || [];
        ArcadeState.data.upArm = s.upArm || [];
        ArcadeState.data.downArm = s.downArm || [];
        ArcadeState.data.leftEnd = s.leftEnd;
        ArcadeState.data.rightEnd = s.rightEnd;
        ArcadeState.data.upEnd = s.upEnd ?? null;
        ArcadeState.data.downEnd = s.downEnd ?? null;
        ArcadeState.data.leftDir = s.leftDir || 'W';
        ArcadeState.data.rightDir = s.rightDir || 'E';
        ArcadeState.data.upDir = s.upDir || 'N';
        ArcadeState.data.downDir = s.downDir || 'S';
        ArcadeState.data.passesInRow = s.passesInRow || 0;
        ArcadeState.data.lastArm = s.lastArm || null;
        ArcadeState.data.mustPlayIdx = s.mustPlayIdx ?? -1;
        ArcadeState.data.selectedIdx = -1;
        ArcadeState.data._dismissedRoundSummaryId = dismissedId;
        if (s.lastRoundSummary && s.lastRoundSummary.id && s.lastRoundSummary.id !== dismissedId && !s.lastRoundSummary.matchOver) {
            ArcadeState.data.roundSummary = { ...s.lastRoundSummary, onlineOverlay: true };
            ArcadeState.data.roundTransition = true;
        } else {
            ArcadeState.data.roundSummary = null;
            ArcadeState.data.roundTransition = false;
        }
        updateDominoHUD();
        renderDomino();
    }
});
