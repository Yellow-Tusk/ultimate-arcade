// =========================================================================
// ULTIMATE ARCADE — UNIFIED MODES ENGINE (STORY, SURVIVAL, PUZZLES, LOCAL,
// PC, AUTO-SAVE RESUME, REAL-TIME ONLINE WITH REMATCH / SURRENDER / PRESENCE)
// =========================================================================
import {
    APP_ID, AppNav, AppCallbacks, GAME_CATALOG, ARCADE_META, ARCADE_PUZZLES,
    ARCADE_PERKS_CATALOG, getPerksCatalogForGame, findPerkById, saveSurvivalRuns,
    ArcadeSurvivalState, getArcSurvival,
    GameState, ArcadeState, appStats, getGame, getTodayStr,
    calculateEloChange, getGameElo, applyOnlineMatchElo, applyHardAiMatchElo,
    saveLocalSession, loadLocalSession, clearLocalSession,
    saveActiveOnlineRoom, clearActiveOnlineRoom
} from './state.js';
import { initAudio, playSound } from './audio.js';
import { fb, initFirebase, ensureAuthForOnline, callOnlineAction, isDeviceOffline, hasOnlineConnection } from './firebase.js';

function blockIfOffline(message = 'La modalità online richiede una connessione a Internet. Puoi comunque giocare offline contro il Bot, in Locale o in Solitario!') {
    if (isDeviceOffline()) {
        showAlert('Connessione assente', message);
        return true;
    }
    return false;
}
import {
    startArcadeGame, finishArcadeGame, showArcToast, setArcTurnUI,
    startArcTimer, showPassDeviceScreen, updateHintButton
} from './arcade-engine.js';
import {
    hideAllMenus, showMainMenu, showAlert, refreshIcons, confirmLeaveGame,
    setMenuBackgroundLogo, triggerGameLaunchAnim
} from './ui.js';
import { ensureGameLoaded, isGameModuleLoaded } from './loader.js';

function withGameReady(gameId, fn) {
    const g = gameId || AppNav.activeSection || 'tris';
    if (isGameModuleLoaded(g)) return fn();
    return ensureGameLoaded(g)
        .then(() => fn())
        .catch(() => {
            showAlert('Gioco non disponibile offline', 'Connettiti una volta a Internet per salvare questo gioco nella cache offline.');
        });
}

// =========================================================================
// VARIANTS RENDERING IN LOCAL / PC / ONLINE MENUS
// =========================================================================
export function renderVariantsForCurrentGame(menuId) {
    const cont = document.getElementById(`${menuId}-varianti-container`);
    if (!cont) return;
    cont.innerHTML = '';
    if (AppNav.activeSection === 'tris') {
        const tmpl = document.getElementById('varianti-template');
        if (tmpl) cont.appendChild(tmpl.content.cloneNode(true));
        return;
    }
    const meta = ARCADE_META[AppNav.activeSection];
    if (!meta) return;
    if (GAME_CATALOG[AppNav.activeSection]?.isPureSolo || !meta.variants || meta.variants.length === 0) {
        return;
    }
    let html = '';
    if (AppNav.activeSection === 'memory') {
        html += `
            <div class="mb-3 text-left">
                <label class="block text-[11px] font-bold uppercase opacity-70 mb-1.5">Griglia Carte</label>
                <div class="grid grid-cols-2 gap-2">
                    <label class="cursor-pointer"><input type="radio" name="${menuId}-memsize" value="16" class="peer sr-only" checked><div class="py-1.5 px-2 rounded-xl border text-center opacity-60 peer-checked:opacity-100 peer-checked:bg-indigo-600 peer-checked:text-white text-xs font-bold transition-all" style="border-color: var(--border-color);">4×4 (16)</div></label>
                    <label class="cursor-pointer"><input type="radio" name="${menuId}-memsize" value="24" class="peer sr-only"><div class="py-1.5 px-2 rounded-xl border text-center opacity-60 peer-checked:opacity-100 peer-checked:bg-indigo-600 peer-checked:text-white text-xs font-bold transition-all" style="border-color: var(--border-color);">6×4 (24)</div></label>
                </div>
            </div>
        `;
    }
    html += `
        <div class="mb-4 text-left">
            <p class="text-[11px] font-bold uppercase mb-1.5 opacity-70 text-cyan-400">Varianti Tattiche</p>
            <div class="grid grid-cols-2 gap-2">
                ${meta.variants.map(v => `
                    <label class="cursor-pointer block">
                        <input type="checkbox" class="arc-var-${v.key} peer sr-only">
                        <div class="variant-chip">
                            <i data-lucide="${v.icon}" class="w-3.5 h-3.5 ${v.color} shrink-0"></i>
                            <span class="truncate">${v.label}</span>
                        </div>
                    </label>
                `).join('')}
            </div>
        </div>
    `;
    cont.innerHTML = html;
}

export function readArcadeVariantsFromMenu(menuId) {
    const cont = document.getElementById(`${menuId}-varianti-container`);
    const meta = ARCADE_META[AppNav.activeSection];
    const vars = {};
    if (cont && meta) {
        meta.variants.forEach(v => {
            const cb = cont.querySelector(`.arc-var-${v.key}`);
            vars[v.key] = !!(cb && cb.checked);
        });
    }
    let memSize = 16;
    if (AppNav.activeSection === 'memory' && cont) {
        const r = cont.querySelector(`input[name="${menuId}-memsize"]:checked`);
        if (r) memSize = parseInt(r.value, 10);
    }
    return { vars, memSize };
}

// =========================================================================
// UNIFIED LOCAL, SINGLE VS IA & QUICK RESTART
// =========================================================================
export function showLocalMenu() {
    const meta = GAME_CATALOG[AppNav.activeSection] || GAME_CATALOG.tris;
    renderVariantsForCurrentGame('local');
    const tEl = document.getElementById('local-menu-title');
    if (tEl) tEl.textContent = `Locale • ${meta.short}`;
    const sEl = document.getElementById('local-menu-sub');
    if (sEl) {
        sEl.textContent = AppNav.activeSection === 'game2048'
            ? 'Duello a Punti (20 mosse a testa sullo stesso dispositivo)!'
            : 'Sfida un amico sullo stesso dispositivo.';
    }
    hideAllMenus();
    const lm = document.getElementById('local-menu');
    if (lm) lm.classList.remove('hidden');
    refreshIcons();
}

const PC_DIFF_STEPS = [
    { val: 'easy', label: 'Facile', color: '#22d3ee', bg: 'rgba(34, 211, 238, 0.16)', border: 'rgba(34, 211, 238, 0.5)' },
    { val: 'medium', label: 'Media', color: '#34d399', bg: 'rgba(52, 211, 153, 0.16)', border: 'rgba(52, 211, 153, 0.5)' },
    { val: 'hard', label: 'Difficile', color: '#e879f9', bg: 'rgba(232, 121, 249, 0.16)', border: 'rgba(232, 121, 249, 0.5)' },
    { val: 'extreme', label: 'Estrema', color: '#f87171', bg: 'rgba(248, 113, 113, 0.18)', border: 'rgba(248, 113, 113, 0.55)' }
];

export function onPcDiffSliderInput(rawVal) {
    const slider = document.getElementById('pc-diff-slider');
    const soloSlider = document.getElementById('main-solo-diff-slider');
    const isSoloMenu = soloSlider && !document.getElementById('main-solo-diff-wrap')?.classList.contains('hidden');
    const maxIdx = isSoloMenu ? 3 : (slider ? parseInt(slider.max, 10) : 2);
    const idx = Math.max(0, Math.min(maxIdx, parseInt(rawVal, 10) || 0));
    const step = PC_DIFF_STEPS[idx] || PC_DIFF_STEPS[2];

    [slider, soloSlider].forEach((sl) => {
        if (!sl) return;
        const m = parseInt(sl.max, 10) || 2;
        const clamped = Math.min(m, idx);
        sl.value = String(clamped);
        const pct = m > 0 ? Math.round((clamped / m) * 100) : 0;
        sl.style.setProperty('--slider-color', step.color);
        sl.style.setProperty('--slider-pct', `${pct}%`);
    });

    const radio = document.querySelector(`input[name="pc-diff"][value="${step.val}"]`);
    if (radio) radio.checked = true;

    ['pc-diff-value-pill', 'main-solo-diff-value-pill'].forEach((pillId) => {
        const pill = document.getElementById(pillId);
        if (!pill) return;
        pill.textContent = step.label;
        pill.style.color = step.color;
        pill.style.backgroundColor = step.bg;
        pill.style.borderColor = step.border;
    });
}

export function showPcMenu() {
    const g = AppNav.activeSection;
    const meta = GAME_CATALOG[g] || GAME_CATALOG.tris;
    const isPureSolo = !!meta.isPureSolo;
    const hasExtreme = isPureSolo || g === 'game2048' || g === 'memory';

    setMenuBackgroundLogo('pc-menu-bg-logo', g);
    const tEl = document.getElementById('pc-menu-title');
    if (tEl) tEl.textContent = 'VS BOT';

    const slider = document.getElementById('pc-diff-slider');
    const extTick = document.getElementById('pc-diff-extreme-tick');
    const extLabel = document.getElementById('pc-diff-extreme-label');
    if (extTick) extTick.classList.toggle('hidden', !hasExtreme);
    if (extLabel) extLabel.classList.toggle('hidden', !hasExtreme);
    if (slider) slider.max = hasExtreme ? '3' : '2';

    const checked = document.querySelector('input[name="pc-diff"]:checked');
    let curVal = checked ? checked.value : 'hard';
    if (!hasExtreme && curVal === 'extreme') curVal = 'hard';
    const idx = Math.max(0, PC_DIFF_STEPS.findIndex((s) => s.val === curVal));
    onPcDiffSliderInput(idx);

    const pBox = document.getElementById('pc-player-box');
    if (pBox) pBox.classList.toggle('hidden', isPureSolo || g === 'game2048' || g === 'battleship' || g === 'blackjack');
    hideAllMenus();
    const pm = document.getElementById('pc-menu');
    if (pm) pm.classList.remove('hidden');
    refreshIcons();
}

export function startLocalGame() {
    initAudio();
    const g = AppNav.activeSection;
    return withGameReady(g, () => {
        if (g === 'tris') {
            const res = AppCallbacks.trisStartLocal && AppCallbacks.trisStartLocal();
            triggerGameLaunchAnim();
            return res;
        }
        const { vars, memSize } = readArcadeVariantsFromMenu('local');
        ArcadeState.mode = 'local';
        ArcadeState.subMode = 'normal';
        ArcadeState.mySymbol = 'X';
        ArcadeState.pcStartsFirst = false;
        ArcadeState.variants = vars;
        ArcadeState.memSize = memSize;
        ArcadeState.blitzBonusSec = 0;
        hideAllMenus();
        startArcadeGame(g);
        triggerGameLaunchAnim();
        triggerGameLaunchAnim();
        if (g === 'game2048') setupLocal2048Duel();
    });
}

export function startPcGame() {
    initAudio();
    const g = AppNav.activeSection;
    return withGameReady(g, () => {
        if (g === 'tris') {
            const res = AppCallbacks.trisStartPc && AppCallbacks.trisStartPc();
            triggerGameLaunchAnim();
            return res;
        }
        const { vars, memSize } = readArcadeVariantsFromMenu('pc');
        vars.blitz = false;
        const diffEl = document.querySelector('input[name="pc-diff"]:checked');
        const starterEl = document.querySelector('input[name="pc-player"]:checked');
        const isPureSolo = !!GAME_CATALOG[g]?.isPureSolo;
        const noStarterChoice = isPureSolo || g === 'game2048' || g === 'battleship' || g === 'blackjack';
        const wantsO = !noStarterChoice && !!(starterEl && starterEl.value === 'O');
        ArcadeState.mode = isPureSolo ? 'solo' : 'pc';
        ArcadeState.subMode = 'normal';
        ArcadeState.diff = diffEl ? diffEl.value : 'hard';
        ArcadeState.mySymbol = wantsO ? 'O' : 'X';
        ArcadeState.pcStartsFirst = wantsO;
        ArcadeState.variants = vars;
        ArcadeState.memSize = memSize;
        ArcadeState.blitzBonusSec = 0;
        hideAllMenus();
        startArcadeGame(g);
        triggerGameLaunchAnim();
        triggerGameLaunchAnim();
        if (!isPureSolo && g === 'game2048') {
            const targets = { easy: 600, medium: 1800, hard: 4000, extreme: 7000 };
            ArcadeState.data.pcTargetScore = targets[ArcadeState.diff] || 1800;
            update2048HUDExtra();
            showArcToast(`🎯 Obiettivo (${ArcadeState.diff.toUpperCase()}): supera ${ArcadeState.data.pcTargetScore} punti!`);
        } else {
            applyPcOpeningTurn(g);
        }
    });
}

function applyPcOpeningTurn(g) {
    if (ArcadeState.mode !== 'pc' || !ArcadeState.pcStartsFirst) return;
    if (g === 'battleship' || g === 'blackjack' || g === 'game2048') return;
    ArcadeState.mySymbol = 'O';
    ArcadeState.currentPlayer = 'X';
    const engine = getGame(g);
    if (engine && engine.updateHUD) engine.updateHUD();
    if (engine && engine.render) engine.render();
    if (engine && engine.aiOpeningMove) engine.aiOpeningMove();
    else if (engine && engine.scheduleAI) engine.scheduleAI();
}

export function triggerArcadeAIOpeningMove() {
    ArcadeState.currentPlayer = 'O';
    const engine = getGame(ArcadeState.currentGame);
    if (engine && engine.aiOpeningMove) {
        engine.aiOpeningMove();
    } else if (engine && engine.scheduleAI) {
        if (engine.updateHUD) engine.updateHUD();
        if (engine.render) engine.render();
        engine.scheduleAI();
    }
}

export function setupLocal2048Duel() {
    ArcadeState.data.duelActive = true;
    ArcadeState.data.duelMaxMoves = 20;
    ArcadeState.data.duelTurn = 'X';
    ArcadeState.data.duelScores = { X: 0, O: 0 };
    const tb = document.getElementById('arc-turn-box');
    if (tb) tb.classList.remove('hidden');
    setArcTurnUI('X', 'player-x');
    update2048HUDExtra();
    showArcToast('⚔️ Duello 2048: Giocatore X ha 20 mosse per fare il punteggio migliore!');
}

export function update2048HUDExtra() {
    const d = ArcadeState.data;
    const pills = document.getElementById('arc-info-pills');
    if (!pills) return;
    if (d.duelActive) {
        const left = Math.max(0, d.duelMaxMoves - d.moves);
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Punti: ${d.score}</span>
            <span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">Mosse: ${left}</span>
            ${d.duelTurn === 'O' ? `<span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">Target X: ${d.duelScores.X}</span>` : ''}
        `;
    } else if (d.storyTargetTile) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Punti: ${d.score}</span>
            <span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">Obiettivo: Cella ${d.storyTargetTile}</span>
        `;
    } else if (d.pcTargetScore) {
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">Punti: ${d.score}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">Target IA: ${d.pcTargetScore}</span>
        `;
    } else if (ArcadeState.mode === 'online' || ArcadeState.mode === 'spectator') {
        const oppS = d.onlineScores || { X: 0, O: 0 };
        pills.innerHTML = `
            <span class="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/40 text-cyan-400">X: ${oppS.X || 0}</span>
            <span class="px-2 py-1 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-fuchsia-400">O: ${oppS.O || 0}</span>
            <span class="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/40 text-amber-400">⏱ ${d.raceLeftSec ?? 90}s</span>
        `;
    }
}

export function handleGlobalRestart() {
    const g = AppNav.activeSection;
    if (g === 'hub') return;
    return withGameReady(g, () => {
        if (g === 'tris') {
            if (AppCallbacks.trisRestart) AppCallbacks.trisRestart();
        } else {
            if (ArcadeState.subMode === 'campaign' && ArcadeState.storyLevelIdx >= 0) startArcadeStoryLevel(ArcadeState.storyLevelIdx);
            else {
                startArcadeGame(g);
                if (ArcadeState.mode === 'pc' && g === 'game2048') {
                    const targets = { easy: 600, medium: 1800, hard: 4000, extreme: 7000 };
                    ArcadeState.data.pcTargetScore = targets[ArcadeState.diff] || 1800;
                    update2048HUDExtra();
                } else {
                    applyPcOpeningTurn(g);
                }
            }
        }
    });
}

// =========================================================================
// AUTO-SAVE & RESUME SAVED LOCAL / PC / STORY GAME
// =========================================================================
export function autoSaveCurrentArcadeGame() {
    const g = ArcadeState.currentGame;
    if (!g || !ArcadeState.isActive || ArcadeState.gameEndedHandled) return;
    if (ArcadeState.mode === 'online' || ArcadeState.mode === 'spectator' || ArcadeState.subMode === 'puzzle') return;
    const engine = getGame(g);
    if (!engine || !engine.serialize) return;
    const modeLabel = ArcadeState.subMode === 'campaign'
        ? `Storia • Missione ${(ArcadeState.storyLevelIdx || 0) + 1}`
        : (ArcadeState.subMode === 'survival'
            ? `Scalata • Ondata ${getArcSurvival(g).wave}`
            : (ArcadeState.mode === 'local'
                ? 'Partita Locale 2G'
                : (ArcadeState.mode === 'solo'
                    ? (GAME_CATALOG[g]?.hideSoloDiff ? `Livello ${ArcadeState.data?.level || 1}` : `Solitario (${ArcadeState.diff})`)
                    : `Singolo vs IA (${ArcadeState.diff})`)));
    saveLocalSession(g, {
        gameId: g,
        label: modeLabel,
        mode: ArcadeState.mode,
        subMode: ArcadeState.subMode,
        diff: ArcadeState.diff,
        mySymbol: ArcadeState.mySymbol,
        pcStartsFirst: !!ArcadeState.pcStartsFirst,
        currentPlayer: ArcadeState.currentPlayer,
        variants: ArcadeState.variants,
        memSize: ArcadeState.memSize,
        storyLevelIdx: ArcadeState.storyLevelIdx,
        blitzBonusSec: ArcadeState.blitzBonusSec,
        stateJson: engine.serialize(),
        extra2048: g === 'game2048' ? {
            score: ArcadeState.data.score,
            maxTile: ArcadeState.data.maxTile,
            moves: ArcadeState.data.moves,
            empCharges: ArcadeState.data.empCharges,
            storyTargetTile: ArcadeState.data.storyTargetTile || 0,
            pcTargetScore: ArcadeState.data.pcTargetScore || 0,
            duelActive: !!ArcadeState.data.duelActive,
            duelMaxMoves: ArcadeState.data.duelMaxMoves || 20,
            duelTurn: ArcadeState.data.duelTurn || 'X',
            duelScores: ArcadeState.data.duelScores || { X: 0, O: 0 }
        } : null
    });
}

AppCallbacks.saveCurrentArcadeSession = autoSaveCurrentArcadeGame;
if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => autoSaveCurrentArcadeGame());
}

export function resumeSavedGame() {
    const g = AppNav.activeSection;
    const saved = loadLocalSession(g);
    if (!saved) return;
    if (saved.mode === 'campaign' || saved.subMode === 'campaign') {
        clearLocalSession(g);
        return;
    }
    playSound('win-small');
    return withGameReady(g, () => {
        if (g === 'tris') {
            if (AppCallbacks.trisResumeSaved) AppCallbacks.trisResumeSaved(saved);
            return;
        }
        ArcadeState.mode = saved.mode || 'pc';
        ArcadeState.subMode = saved.subMode || 'normal';
        ArcadeState.diff = saved.diff || 'medium';
        ArcadeState.mySymbol = saved.mySymbol || 'X';
        ArcadeState.pcStartsFirst = !!saved.pcStartsFirst;
        ArcadeState.variants = saved.variants || {};
        ArcadeState.memSize = saved.memSize || 16;
        ArcadeState.storyLevelIdx = saved.storyLevelIdx ?? -1;
        ArcadeState.blitzBonusSec = saved.blitzBonusSec || 0;

        hideAllMenus();
        startArcadeGame(g);
        triggerGameLaunchAnim();
        ArcadeState.currentPlayer = saved.currentPlayer || 'X';
        const engine = getGame(g);
        if (engine && engine.applyState && saved.stateJson) {
            engine.applyState(saved.stateJson);
        }
        if (g === 'game2048' && saved.extra2048) {
            Object.assign(ArcadeState.data, saved.extra2048);
            if (ArcadeState.data.duelActive) {
                const tb = document.getElementById('arc-turn-box');
                if (tb) tb.classList.remove('hidden');
                setArcTurnUI(ArcadeState.data.duelTurn, ArcadeState.data.duelTurn === 'X' ? 'player-x' : 'player-o');
            }
            if (engine && engine.render) engine.render();
            if (engine && engine.updateHUD) engine.updateHUD();
            update2048HUDExtra();
        }
        showArcToast('💾 Partita ripresa dal salvataggio automatico!');
    });
}

// =========================================================================
// MINI MODALITÀ STORIA (6 LIVELLI + BOSS PER TUTTI I GIOCHI ARCADE)
// =========================================================================
let _campaignSlides = [];
let _campaignSlideIdx = 0;
let _campaignGestureBound = false;

function renderActiveCampaignSlide(dir = 0) {
    if (!_campaignSlides.length) return;
    if (_campaignSlideIdx >= _campaignSlides.length) _campaignSlideIdx = 0;
    const s = _campaignSlides[_campaignSlideIdx];

    const btn = document.getElementById('campaign-slide-active-btn');
    const iconEl = document.getElementById('campaign-slide-icon');
    const titleEl = document.getElementById('campaign-slide-title');
    const badgeEl = document.getElementById('campaign-slide-badge');
    const dotsEl = document.getElementById('campaign-slide-dots');

    const accent = s.locked ? 'rgba(100, 116, 139, 0.4)' : (s.done ? 'rgba(16, 185, 129, 0.55)' : (s.isBoss ? 'rgba(245, 158, 11, 0.6)' : 'rgba(129, 140, 248, 0.55)'));
    const color = s.locked ? '#94a3b8' : (s.done ? '#34d399' : (s.isBoss ? '#fbbf24' : '#a5b4fc'));
    const iconBg = s.locked ? 'rgba(51, 65, 85, 0.35)' : (s.done ? 'rgba(16, 185, 129, 0.16)' : (s.isBoss ? 'rgba(245, 158, 11, 0.18)' : 'rgba(99, 102, 241, 0.18)'));
    const glow = s.locked ? 'rgba(15, 23, 42, 0.2)' : (s.done ? 'rgba(16, 185, 129, 0.35)' : (s.isBoss ? 'rgba(245, 158, 11, 0.45)' : 'rgba(99, 102, 241, 0.4)'));

    if (btn) {
        btn.style.setProperty('--mode-accent', accent);
        btn.style.setProperty('--mode-color', color);
        btn.style.setProperty('--mode-icon-bg', iconBg);
        btn.style.setProperty('--mode-glow', glow);
        btn.style.opacity = s.locked ? '0.68' : '1';
        btn.classList.remove('mode-anim-up', 'mode-anim-down');
        if (dir !== 0) {
            void btn.offsetWidth;
            btn.classList.add(dir > 0 ? 'mode-anim-up' : 'mode-anim-down');
        }
    }
    if (iconEl) {
        const iconName = s.locked ? 'lock' : (s.done ? 'check-circle-2' : (s.isBoss ? 'crown' : 'swords'));
        iconEl.innerHTML = `<i data-lucide="${iconName}" class="${s.locked ? 'w-9 h-9' : 'w-8 h-8'}"></i>`;
    }
    if (titleEl) {
        titleEl.textContent = s.title;
        titleEl.style.color = color;
    }
    if (badgeEl) {
        badgeEl.textContent = s.locked ? 'BLOCCATO' : s.badge;
        badgeEl.style.color = color;
    }
    if (dotsEl) {
        dotsEl.innerHTML = _campaignSlides.map((item, i) =>
            `<button type="button" onclick="selectCampaignSlideIndex(${i})" class="mode-dot ${i === _campaignSlideIdx ? 'active' : ''}" aria-label="${item.title}"></button>`
        ).join('');
    }
    refreshIcons();
}

function bindCampaignSlideGestures() {
    if (_campaignGestureBound) return;
    const picker = document.getElementById('campaign-slide-picker');
    if (!picker) return;
    _campaignGestureBound = true;

    let sy = null;
    picker.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) sy = e.touches[0].clientY;
    }, { passive: true });
    picker.addEventListener('touchend', (e) => {
        if (sy === null || !e.changedTouches || !e.changedTouches.length) return;
        const dy = e.changedTouches[0].clientY - sy;
        sy = null;
        if (Math.abs(dy) > 28) stepCampaignSlide(dy < 0 ? 1 : -1);
    }, { passive: true });

    let wheelLock = false;
    picker.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) < 12) return;
        e.preventDefault();
        if (wheelLock) return;
        wheelLock = true;
        stepCampaignSlide(e.deltaY > 0 ? 1 : -1);
        setTimeout(() => { wheelLock = false; }, 220);
    }, { passive: false });
}

export function setCampaignSlides(slides, startIdx = 0) {
    _campaignSlides = slides || [];
    _campaignSlideIdx = Math.max(0, Math.min(_campaignSlides.length - 1, startIdx));
    bindCampaignSlideGestures();
    renderActiveCampaignSlide(0);
}

export function stepCampaignSlide(delta) {
    if (_campaignSlides.length <= 1) return;
    playSound('pop');
    _campaignSlideIdx = (_campaignSlideIdx + delta + _campaignSlides.length) % _campaignSlides.length;
    renderActiveCampaignSlide(delta > 0 ? 1 : -1);
}

export function selectCampaignSlideIndex(idx) {
    if (idx === _campaignSlideIdx || idx < 0 || idx >= _campaignSlides.length) return;
    const dir = idx > _campaignSlideIdx ? 1 : -1;
    _campaignSlideIdx = idx;
    playSound('pop');
    renderActiveCampaignSlide(dir);
}

export function launchSelectedCampaignSlide() {
    const s = _campaignSlides[_campaignSlideIdx];
    if (!s || s.locked) {
        playSound('pop');
        return;
    }
    playSound('pop');
    if (s.onOpen) s.onOpen();
}

export function showCampaignMenu(chapterIdx = null) {
    setMenuBackgroundLogo('campaign-menu-bg-logo', AppNav.activeSection);
    setMenuBackgroundLogo('briefing-bg-logo', AppNav.activeSection);
    if (AppNav.activeSection === 'tris') {
        return withGameReady('tris', () => {
            const t = document.getElementById('campaign-menu-title');
            if (t) t.textContent = 'STORYBOARD';
            const s = document.getElementById('campaign-menu-subtitle');
            if (s) s.textContent = 'Protocollo NEXUS';
            const tabs = document.getElementById('campaign-chapters-tabs');
            if (tabs) tabs.classList.remove('hidden');
            return AppCallbacks.trisShowCampaign && AppCallbacks.trisShowCampaign(chapterIdx);
        });
    }
    const g = AppNav.activeSection;
    const meta = GAME_CATALOG[g];
    if (!meta || !meta.storyLevels) return showMainMenu(true);

    hideAllMenus();
    const prog = appStats.arcade[g].storyProgress || 0;
    const total = meta.storyLevels.length;
    const chapters = meta.storyChapters || [{ idx: 0, name: meta.storyTitle }];
    const activeChap = chapterIdx !== null
        ? Math.max(0, Math.min(chapters.length - 1, chapterIdx))
        : Math.min(chapters.length - 1, Math.floor(prog / 6));
    GameState.selectedCampaignChapter = activeChap;

    document.getElementById('campaign-menu-title').textContent = 'STORYBOARD';
    document.getElementById('campaign-menu-subtitle').textContent = `${meta.short} • ${chapters[activeChap]?.name || meta.storyTitle}`;
    document.getElementById('campaign-progress-label').textContent = `${prog}/${total}`;
    document.getElementById('campaign-progress-bar').style.width = `${Math.round((prog / total) * 100)}%`;

    const tabs = document.getElementById('campaign-chapters-tabs');
    if (tabs) {
        tabs.innerHTML = '';
        if (chapters.length > 1) {
            tabs.classList.remove('hidden');
            chapters.forEach((ch, cIdx) => {
                const startIdx = cIdx * 6;
                const unlocked = prog >= startIdx;
                const completed = prog >= startIdx + 6;
                const isSelected = cIdx === activeChap;
                const tabBtn = document.createElement('button');
                tabBtn.className = `py-1.5 px-1 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1 arcade-press ${isSelected ? 'bg-indigo-600 border-indigo-400 text-white shadow' : (completed ? 'bg-indigo-900 border-indigo-500 text-indigo-300' : (unlocked ? 'bg-slate-700 border-slate-600 text-white' : 'bg-slate-800 border-slate-700 text-slate-500 opacity-50'))}`;
                tabBtn.innerHTML = `${completed ? '<i data-lucide="check-circle-2" class="w-3 h-3 text-emerald-400"></i>' : (!unlocked ? '<i data-lucide="lock" class="w-3 h-3"></i>' : '')}<span>${cIdx + 1}</span>`;
                tabBtn.onclick = () => showCampaignMenu(cIdx);
                tabs.appendChild(tabBtn);
            });
        } else {
            tabs.classList.add('hidden');
        }
    }

    const chapterLevels = chapters.length > 1
        ? meta.storyLevels.slice(activeChap * 6, activeChap * 6 + 6)
        : meta.storyLevels;
    const slides = chapterLevels.map((lvl, localIdx) => {
        const globalIdx = chapters.length > 1 ? activeChap * 6 + localIdx : localIdx;
        return {
            title: lvl.title,
            locked: globalIdx > prog,
            done: globalIdx < prog,
            isBoss: !!lvl.isBoss,
            badge: lvl.isBoss ? (globalIdx === total - 1 ? 'BOSS FINALE' : 'BOSS CAPITOLO') : (globalIdx < prog ? 'COMPLETATO' : `IA ${lvl.diff.toUpperCase()}`),
            onOpen: () => startArcadeStoryLevel(globalIdx)
        };
    });
    const activeInChapter = Math.max(0, Math.min(chapterLevels.length - 1, prog - activeChap * 6));
    setCampaignSlides(slides, activeInChapter);

    document.getElementById('campaign-menu').classList.remove('hidden');
    refreshIcons();
}

export function showArcadeStoryBriefing(idx) {
    const g = AppNav.activeSection;
    const meta = GAME_CATALOG[g];
    const lvl = meta.storyLevels[idx];
    hideAllMenus();
    if (lvl.isBoss) playSound('boss');
    document.getElementById('briefing-chapter-tag').textContent = `${meta.short} • Missione ${idx + 1}/${meta.storyLevels.length}`;
    const bossTag = document.getElementById('briefing-boss-tag');
    if (bossTag) bossTag.classList.toggle('hidden', !lvl.isBoss);
    document.getElementById('briefing-title').textContent = lvl.title;
    document.getElementById('briefing-ai-name').textContent = meta.guardian;
    document.getElementById('briefing-story').textContent = lvl.story;

    const tags = [`IA: ${lvl.diff.toUpperCase()}`];
    if (lvl.targetTile) tags.push(`Obiettivo: Cella ${lvl.targetTile}`);
    if (lvl.bossQueens) tags.push(`IA +${lvl.bossQueens} Regine`);
    if (lvl.memSize) tags.push(`${lvl.memSize} Carte`);
    if (lvl.rules.blitz) tags.push('Blitz');
    if (lvl.rules.bh) tags.push('Buchi Neri');
    if (lvl.rules.inversa) tags.push('Inversa');
    if (lvl.rules.decay) tags.push('Decadimento');
    if (lvl.rules.powerups) tags.push('Power-Up');
    if (lvl.rules.shuffle) tags.push('Scambio Quantico');
    if (lvl.rules.quad2x2) tags.push('Quadrati 2×2');
    if (lvl.rules.nodup) tags.push('Senza Doppi');
    if (lvl.rules.super8) tags.push('8 Colori');
    if (lvl.rules.chess960) tags.push('Chess960');
    if (lvl.rules.noqueen) tags.push('Senza Regina');

    document.getElementById('briefing-tags').innerHTML = tags.map(t => `<span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">${t}</span>`).join('');
    document.getElementById('briefing-start-btn').onclick = () => startArcadeStoryLevel(idx);
    document.getElementById('campaign-briefing-modal').classList.remove('hidden');
    refreshIcons();
}

export function backToCampaignFromBriefing() {
    showCampaignMenu(GameState.selectedCampaignChapter);
}

export function setArcadeCampaignDialogue(line, lvl = null) {
    const bar = document.getElementById('arc-campaign-dialogue-bar');
    const badge = document.getElementById('arc-campaign-ai-badge');
    const text = document.getElementById('arc-campaign-ai-line');
    const varsEl = document.getElementById('arc-campaign-variants-strip');
    if (!bar || !badge || !text) return;
    const meta = GAME_CATALOG[ArcadeState.currentGame];
    badge.textContent = meta ? meta.guardian : 'IA';
    text.textContent = line;
    if (varsEl) {
        if (lvl) {
            const r = lvl.rules || {};
            const tags = [`IA ${(lvl.diff || 'medium').toUpperCase()}`];
            if (lvl.targetTile) tags.push(`Cella ${lvl.targetTile}`);
            if (lvl.bossQueens) tags.push(`+${lvl.bossQueens} Regine`);
            if (lvl.memSize) tags.push(`${lvl.memSize} Carte`);
            if (r.blitz) tags.push('Blitz');
            if (r.bh) tags.push('Buchi Neri');
            if (r.inversa) tags.push('Inversa');
            if (r.decay) tags.push('Decadimento');
            if (r.powerups) tags.push('Power-Up');
            if (r.shuffle) tags.push('Scambio Quantico');
            if (r.quad2x2) tags.push('Quadrati 2×2');
            if (r.nodup) tags.push('Senza Doppi');
            if (r.super8) tags.push('8 Colori');
            if (r.chess960) tags.push('Chess960');
            if (r.noqueen) tags.push('Senza Regina');
            varsEl.innerHTML = tags.map((t) => `<span class="campaign-hud-tag">${t}</span>`).join('');
            varsEl.classList.remove('hidden');
        } else {
            varsEl.innerHTML = '';
            varsEl.classList.add('hidden');
        }
    }
    bar.classList.remove('hidden');
}

export function startArcadeStoryLevel(idx) {
    const g = AppNav.activeSection;
    return withGameReady(g, () => {
        const meta = GAME_CATALOG[g];
        const lvl = meta.storyLevels[idx];
        ArcadeState.mode = g === 'game2048' ? 'solo' : 'pc';
        ArcadeState.subMode = 'campaign';
        ArcadeState.storyLevelIdx = idx;
        ArcadeState.diff = lvl.diff || 'medium';
        ArcadeState.mySymbol = 'X';
        ArcadeState.variants = { ...(lvl.rules || {}) };
        ArcadeState.memSize = lvl.memSize || 16;
        ArcadeState.blitzBonusSec = 0;

        hideAllMenus();
        startArcadeGame(g);
        triggerGameLaunchAnim();
        document.getElementById('game-status-text').textContent = `Storia • ${lvl.title}`;
        setArcadeCampaignDialogue(lvl.story, lvl);

        const engine = getGame(g);
        if (g === 'checkers' && lvl.bossQueens) {
            const b = ArcadeState.data.board;
            if (b[0][3] && b[0][3].sym === 'O') b[0][3].king = true;
            if (b[0][5] && b[0][5].sym === 'O') b[0][5].king = true;
            if (engine && engine.render) engine.render();
        } else if (g === 'game2048' && lvl.targetTile) {
            ArcadeState.data.storyTargetTile = lvl.targetTile;
            update2048HUDExtra();
        }
    });
}

// =========================================================================
// 2048 NO-MOVES & AFTER-MOVE HOOKS
// =========================================================================
export function on2048NoMoves() {
    const d = ArcadeState.data;
    if (d.duelActive) {
        if (d.duelTurn === 'X') {
            d.duelScores.X = d.score;
            d.duelTurn = 'O';
            showPassDeviceScreen('O', () => {
                const engine = getGame('game2048');
                if (engine) engine.init();
                ArcadeState.data.duelActive = true;
                ArcadeState.data.duelMaxMoves = 20;
                ArcadeState.data.duelTurn = 'O';
                ArcadeState.data.duelScores = { X: d.duelScores.X, O: 0 };
                document.getElementById('arc-turn-box').classList.remove('hidden');
                setArcTurnUI('O', 'player-o');
                update2048HUDExtra();
                showArcToast(`⚔️ Griglia di X piena (${d.duelScores.X} pt)! Giocatore O: batti questo punteggio!`);
            });
            return true;
        } else {
            d.duelScores.O = d.score;
            const w = d.duelScores.X > d.duelScores.O ? 'X' : (d.duelScores.O > d.duelScores.X ? 'O' : 'D');
            finishArcadeGame(w, w === 'D' ? 'PAREGGIO!' : `${w} VINCE!`, `Duello 2048: X ${d.duelScores.X} - O ${d.duelScores.O}`);
            return true;
        }
    }
    if (ArcadeState.mode === 'online') {
        syncArcadeOnlineMove();
        showArcToast(`⛔ Griglia piena (${d.score} pt)! Attendi lo scadere dei 90s per il risultato!`);
        return true;
    }
    if (d.pcTargetScore && d.score < d.pcTargetScore) {
        finishArcadeGame('LOSE', 'IA VINCE!', `Punteggio ${d.score} inferiore al bersaglio IA (${d.pcTargetScore}).`);
        return true;
    }
    return false;
}

export function onArcadeAfterMove(mover) {
    const g = ArcadeState.currentGame;
    const d = ArcadeState.data;

    if (g === 'game2048') {
        update2048HUDExtra();
        if (d.storyTargetTile && d.maxTile >= d.storyTargetTile) {
            finishArcadeGame('WIN', `CELLA ${d.storyTargetTile}!`, `Obiettivo raggiunto con ${d.score} punti!`);
            return true;
        }
        if (d.pcTargetScore && d.score >= d.pcTargetScore) {
            finishArcadeGame('X', 'HAI BATTUTO L\'IA!', `Hai superato il bersaglio di ${d.pcTargetScore} punti (${d.score})!`);
            return true;
        }
        if (d.duelActive && d.moves >= d.duelMaxMoves) {
            if (d.duelTurn === 'X') {
                d.duelScores.X = d.score;
                d.duelTurn = 'O';
                showPassDeviceScreen('O', () => {
                    const engine = getGame('game2048');
                    if (engine) engine.init();
                    ArcadeState.data.duelActive = true;
                    ArcadeState.data.duelMaxMoves = 20;
                    ArcadeState.data.duelTurn = 'O';
                    ArcadeState.data.duelScores = { X: d.duelScores.X, O: 0 };
                    document.getElementById('arc-turn-box').classList.remove('hidden');
                    setArcTurnUI('O', 'player-o');
                    update2048HUDExtra();
                    showArcToast(`⚔️ Giocatore O: batti il punteggio di X (${d.duelScores.X}) in 20 mosse!`);
                });
                return true;
            } else {
                d.duelScores.O = d.score;
                const w = d.duelScores.X > d.duelScores.O ? 'X' : (d.duelScores.O > d.duelScores.X ? 'O' : 'D');
                finishArcadeGame(w, w === 'D' ? 'PAREGGIO!' : `${w} VINCE!`, `Duello 2048: X ${d.duelScores.X} - O ${d.duelScores.O}`);
                return true;
            }
        }
        if (ArcadeState.mode === 'online') syncArcadeOnlineMove();
    }

    if (g === 'othello' && ArcadeState.subMode === 'puzzle' && d.puzzleTargetDiscs && mover === 'X') {
        const engine = getGame('othello');
        const cnt = engine && engine.countDiscs ? engine.countDiscs(d.board) : { x: 0 };
        if (cnt.x >= d.puzzleTargetDiscs) {
            finishArcadeGame('X', 'PUZZLE RISOLTO!', `Hai raggiunto ${cnt.x} dischi!`);
            return true;
        }
    }

    if (ArcadeState.subMode === 'puzzle' && (mover === 'X' || ArcadeState.mode === 'solo')) {
        if (ArcadeState.puzzleMovesLeft < 90) {
            ArcadeState.puzzleMovesLeft--;
            const el = document.getElementById('arc-puzzle-moves-left');
            if (el) el.textContent = Math.max(0, ArcadeState.puzzleMovesLeft);
            if (ArcadeState.isActive && ArcadeState.puzzleMovesLeft <= 0) {
                finishArcadeGame('LOSE', 'MOSSE ESAURITE!', 'Obiettivo non raggiunto entro il limite di mosse.');
                return true;
            }
        }
    }

    if (ArcadeState.subMode === 'campaign' && Math.random() < 0.35) {
        const meta = GAME_CATALOG[g];
        if (meta && meta.taunts) {
            setArcadeCampaignDialogue('«' + meta.taunts[Math.floor(Math.random() * meta.taunts.length)] + '»');
        }
    }

    // Auto-save local/PC/story progress after every move
    autoSaveCurrentArcadeGame();

    if (ArcadeState.mode === 'online' && g !== 'game2048') {
        syncArcadeOnlineMove();
        return true;
    }
    return false;
}

// =========================================================================
// GAME OVER MODAL HOOK (STORY, SURVIVAL, PUZZLES, ONLINE REMATCH + ELO)
// =========================================================================
export function onArcadeFinishModal(resultCode, actionsBox, quoteBox) {
    const g = ArcadeState.currentGame;
    const meta = GAME_CATALOG[g];
    const mySym = (ArcadeState.mode === 'online' || ArcadeState.mode === 'pc') ? (ArcadeState.mySymbol || 'X') : 'X';
    const playerWon = (resultCode === mySym || resultCode === 'WIN');

    if (ArcadeState.subMode === 'campaign' && ArcadeState.storyLevelIdx >= 0 && meta && meta.storyLevels) {
        const idx = ArcadeState.storyLevelIdx;
        const lvl = meta.storyLevels[idx];
        if (quoteBox) {
            quoteBox.classList.remove('hidden');
            document.getElementById('campaign-end-ai').textContent = `${meta.guardian} • ${lvl.title}`;
            document.getElementById('campaign-end-quote').textContent = playerWon ? lvl.winQuote : lvl.loseQuote;
        }
        let extra = playerWon ? 'Missione completata!' : 'Missione fallita. Ritenta!';
        if (playerWon && idx === (appStats.arcade[g].storyProgress || 0)) {
            appStats.arcade[g].storyProgress = idx + 1;
            extra = idx + 1 >= meta.storyLevels.length
                ? `🏆 Hai completato tutta la Mini Storia di ${meta.title}!`
                : '✨ Missione superata! Livello successivo sbloccato!';
        }
        if (playerWon && idx + 1 < meta.storyLevels.length) {
            const nextBtn = document.createElement('button');
            nextBtn.className = 'w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2';
            nextBtn.innerHTML = '<i data-lucide="arrow-right" class="w-4 h-4"></i> Missione Successiva';
            nextBtn.onclick = () => showArcadeStoryBriefing(idx + 1);
            actionsBox.appendChild(nextBtn);
        }
        const retryBtn = document.createElement('button');
        retryBtn.className = `w-full py-2.5 ${playerWon ? 'bg-slate-600 hover:bg-slate-500' : 'bg-indigo-600 hover:bg-indigo-500'} text-white rounded-xl font-bold text-sm active:scale-95 transition-transform`;
        retryBtn.textContent = playerWon ? 'Rigioca Missione' : 'Riprova Missione';
        retryBtn.onclick = () => startArcadeStoryLevel(idx);
        actionsBox.appendChild(retryBtn);

        const mapBtn = document.createElement('button');
        mapBtn.className = 'w-full py-2.5 bg-slate-600 hover:bg-slate-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform';
        mapBtn.textContent = 'Mappa Storia';
        mapBtn.onclick = () => showCampaignMenu();
        actionsBox.appendChild(mapBtn);
        return { handled: true, extraInfo: extra };
    }

    if (ArcadeState.mode === 'online') {
        const oppElo = ArcadeState.data.onlineOppElo || 1000;
        const wonFlag = resultCode === 'D' ? null : (resultCode === mySym);
        const { placed, change, total } = applyOnlineMatchElo(g, oppElo, wonFlag);
        const info = placed
            ? `🏅 Classificato! ELO iniziale ${meta.short}: ${total}`
            : `${change >= 0 ? '+' : ''}${change} ELO (${meta.short}: ${total})`;

        const rematchBtn = document.createElement('button');
        rematchBtn.id = 'btn-online-rematch';
        rematchBtn.className = 'w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2';
        rematchBtn.innerHTML = '<i data-lucide="repeat" class="w-4 h-4"></i> Chiedi Rivincita (Stessa Stanza)';
        rematchBtn.onclick = () => requestOnlineRematch();
        actionsBox.appendChild(rematchBtn);

        const newBtn = document.createElement('button');
        newBtn.className = 'w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-sm active:scale-95 transition-transform';
        newBtn.textContent = 'Nuova Stanza Online';
        newBtn.onclick = () => showOnlineMenu();
        actionsBox.appendChild(newBtn);
        return { handled: true, extraInfo: info };
    }

    if (ArcadeState.mode === 'pc' && ArcadeState.diff === 'hard') {
        const wonFlag = resultCode === 'D' ? null : playerWon;
        const { placed, change, total } = applyHardAiMatchElo(g, wonFlag);
        if (placed) return { handled: false, extraInfo: `🏅 Classificato! ELO iniziale ${meta.short}: ${total}` };
        if (change > 0) return { handled: false, extraInfo: `+${change} ELO vs IA Difficile (${meta.short}: ${total})` };
        return { handled: false, extraInfo: `ELO ${meta.short}: ${total}` };
    }

    if (ArcadeState.mode === 'spectator') {
        return { handled: true, extraInfo: 'Modalità Spettatore' };
    }
    return { handled: false };
}

// =========================================================================
// UNIFIED REAL-TIME MULTIPLAYER ONLINE (REMATCH + SURRENDER + PRESENCE + ?room=)
// =========================================================================
function getOnlineModesForGame(g) {
    if (g === 'uno') {
        return [
            { id: 'random2', label: 'PARTITA CASUALE', sub: '(2 giocatori)', unoPlayers: 2, icon: 'globe', color: '#34d399', accent: 'rgba(52, 211, 153, 0.5)', iconBg: 'rgba(16, 185, 129, 0.16)', glow: 'rgba(16, 185, 129, 0.4)' },
            { id: 'random4', label: 'PARTITA CASUALE', sub: '(4 giocatori)', unoPlayers: 4, icon: 'users', color: '#22d3ee', accent: 'rgba(34, 211, 238, 0.5)', iconBg: 'rgba(34, 211, 238, 0.16)', glow: 'rgba(34, 211, 238, 0.4)' },
            { id: 'room', label: 'STANZA', sub: '', icon: 'door-open', color: '#fbbf24', accent: 'rgba(251, 191, 36, 0.5)', iconBg: 'rgba(251, 191, 36, 0.16)', glow: 'rgba(251, 191, 36, 0.4)' }
        ];
    }
    return [
        { id: 'random', label: 'PARTITA CASUALE', sub: '', icon: 'globe', color: '#34d399', accent: 'rgba(52, 211, 153, 0.5)', iconBg: 'rgba(16, 185, 129, 0.16)', glow: 'rgba(16, 185, 129, 0.4)' },
        { id: 'room', label: 'STANZA', sub: '', icon: 'door-open', color: '#fbbf24', accent: 'rgba(251, 191, 36, 0.5)', iconBg: 'rgba(251, 191, 36, 0.16)', glow: 'rgba(251, 191, 36, 0.4)' }
    ];
}
let _onlineModeIdx = 0;
let _onlineGestureBound = false;

function renderActiveOnlineMode(dir = 0) {
    const modes = getOnlineModesForGame(AppNav.activeSection);
    if (_onlineModeIdx >= modes.length) _onlineModeIdx = 0;
    const mode = modes[_onlineModeIdx] || modes[0];
    const btn = document.getElementById('online-mode-active-btn');
    const iconEl = document.getElementById('online-mode-icon');
    const labelEl = document.getElementById('online-mode-label');
    const subEl = document.getElementById('online-mode-sub');
    const dotsEl = document.getElementById('online-mode-dots');

    if (btn) {
        btn.style.setProperty('--mode-accent', mode.accent);
        btn.style.setProperty('--mode-color', mode.color);
        btn.style.setProperty('--mode-icon-bg', mode.iconBg);
        btn.style.setProperty('--mode-glow', mode.glow);
        btn.classList.remove('mode-anim-up', 'mode-anim-down');
        if (dir !== 0) {
            void btn.offsetWidth;
            btn.classList.add(dir > 0 ? 'mode-anim-up' : 'mode-anim-down');
        }
    }
    if (iconEl) iconEl.innerHTML = `<i data-lucide="${mode.icon}" class="w-7 h-7"></i>`;
    if (labelEl) {
        labelEl.textContent = mode.label;
        labelEl.style.color = mode.color;
    }
    if (subEl) {
        if (mode.sub) {
            subEl.textContent = mode.sub;
            subEl.style.color = mode.color;
            subEl.classList.remove('hidden');
        } else {
            subEl.textContent = '';
            subEl.classList.add('hidden');
        }
    }
    if (dotsEl) {
        dotsEl.innerHTML = modes.map((m, i) =>
            `<button type="button" onclick="selectOnlineModeIndex(${i})" class="mode-dot ${i === _onlineModeIdx ? 'active' : ''}" aria-label="${m.label} ${m.sub || ''}"></button>`
        ).join('');
    }
    refreshIcons();
}

function bindOnlineModeGestures() {
    if (_onlineGestureBound) return;
    const stage = document.getElementById('online-actions');
    if (!stage) return;
    _onlineGestureBound = true;

    let sy = null;
    stage.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) sy = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
        if (sy === null || !e.changedTouches || !e.changedTouches.length) return;
        const dy = e.changedTouches[0].clientY - sy;
        sy = null;
        if (Math.abs(dy) > 28) stepOnlineMode(dy < 0 ? 1 : -1);
    }, { passive: true });

    let wheelLock = false;
    stage.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) < 12) return;
        e.preventDefault();
        if (wheelLock) return;
        wheelLock = true;
        stepOnlineMode(e.deltaY > 0 ? 1 : -1);
        setTimeout(() => { wheelLock = false; }, 220);
    }, { passive: false });
}

export function stepOnlineMode(delta) {
    const modes = getOnlineModesForGame(AppNav.activeSection);
    playSound('pop');
    _onlineModeIdx = (_onlineModeIdx + delta + modes.length) % modes.length;
    renderActiveOnlineMode(delta > 0 ? 1 : -1);
}

export function selectOnlineModeIndex(idx) {
    const modes = getOnlineModesForGame(AppNav.activeSection);
    if (idx === _onlineModeIdx || idx < 0 || idx >= modes.length) return;
    const dir = idx > _onlineModeIdx ? 1 : -1;
    _onlineModeIdx = idx;
    playSound('pop');
    renderActiveOnlineMode(dir);
}

export function showOnlineRoomMenu() {
    if (blockIfOffline('Per creare o entrare in una stanza online serve una connessione a Internet.')) return;
    setMenuBackgroundLogo('online-room-bg-logo', AppNav.activeSection);
    const symBox = document.getElementById('online-symbol-box');
    if (symBox) symBox.classList.toggle('hidden', AppNav.activeSection === 'game2048');
    const unoBox = document.getElementById('online-uno-players-box');
    if (unoBox) unoBox.classList.toggle('hidden', AppNav.activeSection !== 'uno');
    hideAllMenus();
    const el = document.getElementById('online-room-menu');
    if (el) el.classList.remove('hidden');
    refreshIcons();
}

export function launchSelectedOnlineMode() {
    const modes = getOnlineModesForGame(AppNav.activeSection);
    const mode = modes[_onlineModeIdx] || modes[0];
    if (!mode) return;
    playSound('pop');
    if (mode.id === 'random') findRandomMatch();
    else if (mode.id === 'random2') findRandomMatch(2);
    else if (mode.id === 'random4') findRandomMatch(4);
    else if (mode.id === 'room') showOnlineRoomMenu();
}

export async function showOnlineMenu() {
    if (blockIfOffline()) return;
    if (!await hasOnlineConnection()) {
        showAlert('Connessione assente', 'La modalità online richiede una connessione a Internet. Puoi comunque giocare offline contro il Bot, in Locale o in Solitario!');
        return;
    }
    setMenuBackgroundLogo('online-menu-bg-logo', AppNav.activeSection);
    const tEl = document.getElementById('online-menu-title');
    if (tEl) tEl.textContent = 'ONLINE';
    const symBox = document.getElementById('online-symbol-box');
    if (symBox) symBox.classList.toggle('hidden', AppNav.activeSection === 'game2048');

    bindOnlineModeGestures();
    renderActiveOnlineMode(0);

    hideAllMenus();
    document.getElementById('online-menu').classList.remove('hidden');
    refreshIcons();
    document.getElementById('online-actions').classList.add('hidden');
    document.getElementById('online-login-req').classList.add('hidden');
    document.getElementById('online-auth-loading').classList.remove('hidden');
    if (!await initFirebase(true)) {
        document.getElementById('online-auth-loading').classList.add('hidden');
        showMainMenu(true);
        showAlert('Connessione assente', 'Impossibile raggiungere il server online. Controlla la connessione a Internet e riprova.');
        return;
    }
    setTimeout(() => {
        document.getElementById('online-auth-loading').classList.add('hidden');
        if (fb.currentUser) {
            document.getElementById('online-actions').classList.remove('hidden');
            renderActiveOnlineMode(0);
        } else {
            document.getElementById('online-login-req').classList.remove('hidden');
        }
    }, 450);
}

export function serializeArcadeStateForOnline() {
    const engine = getGame(ArcadeState.currentGame);
    return engine && engine.serialize ? engine.serialize() : '{}';
}

export function applySerializedArcadeState(g, stateJson) {
    if (!stateJson) return;
    const engine = getGame(g);
    if (engine && engine.applyState) engine.applyState(stateJson);
}

export function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
}

let _onlineMoveChain = Promise.resolve();

export function syncArcadeOnlineMove() {
    if (ArcadeState.mode !== 'online' || !ArcadeState.roomCode || !fb.db) return Promise.resolve();
    const serverOnlyGames = new Set(['yahtzee', 'domino', 'memory', 'battleship', 'briscola', 'scopa', 'uno', 'blackjack', 'mastermind']);
    if (fb.functions && fb.httpsCallable && serverOnlyGames.has(ArcadeState.currentGame)) return Promise.resolve();

    const roomCode = ArcadeState.roomCode;
    const gameId = ArcadeState.currentGame;
    const mySym = ArcadeState.mySymbol;
    const nextPlayer = ArcadeState.currentPlayer;
    const score2048 = gameId === 'game2048' ? ArcadeState.data.score : 0;
    const stateJson = gameId === 'game2048' ? null : serializeArcadeStateForOnline();
    if (stateJson) ArcadeState._lastAppliedStateJson = stateJson;

    ArcadeState._inFlightMoves = (ArcadeState._inFlightMoves || 0) + 1;

    _onlineMoveChain = _onlineMoveChain
        .catch(() => {})
        .then(async () => {
            if (ArcadeState.roomCode !== roomCode) return;
            const moveTs = Date.now();
            try {
                if (fb.functions && fb.httpsCallable) {
                    if (gameId === 'game2048') {
                        await callOnlineAction({ action: 'submitMove', code: roomCode, score: score2048 });
                    } else {
                        const res = await callOnlineAction({
                            action: 'submitMove',
                            code: roomCode,
                            stateJson,
                            nextPlayer
                        });
                        if (res && typeof res.moveSeq === 'number') {
                            ArcadeState._lastServerSeq = Math.max(ArcadeState._lastServerSeq || 0, res.moveSeq);
                        }
                    }
                    return;
                }
                const ref = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', roomCode);
                if (gameId === 'game2048') {
                    await fb.updateDoc(ref, {
                        [`scores2048.${mySym}`]: score2048,
                        [`heartbeats.${mySym}`]: moveTs,
                        lastMoveAt: moveTs
                    });
                } else {
                    await fb.updateDoc(ref, {
                        stateJson,
                        currentPlayer: nextPlayer,
                        [`heartbeats.${mySym}`]: moveTs,
                        lastMoveAt: moveTs
                    });
                }
            } catch (e) {
                console.error('syncArcadeOnlineMove failed:', e);
                showArcToast('⚠️ Connessione instabile: riallineamento partita...');
                // Riallinea subito lo stato dal server per non restare mai con turno bloccato o divergente!
                try {
                    const ref = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', roomCode);
                    const snap = await fb.getDoc(ref);
                    if (snap.exists() && ArcadeState.roomCode === roomCode) {
                        const d = snap.data();
                        ArcadeState._lastServerSeq = d.moveSeq || 0;
                        ArcadeState.currentPlayer = d.currentPlayer || 'X';
                        if (d.stateJson && gameId !== 'game2048') {
                            ArcadeState._lastAppliedStateJson = d.stateJson;
                            applySerializedArcadeState(gameId, d.stateJson);
                        }
                        const eng = getGame(gameId);
                        if (eng) {
                            if (eng.updateHUD) eng.updateHUD();
                            if (eng.render) eng.render();
                        }
                    }
                } catch (_) {}
            } finally {
                ArcadeState._inFlightMoves = Math.max(0, (ArcadeState._inFlightMoves || 1) - 1);
                // Se è arrivato uno snapshot remoto più recente mentre la nostra mossa era in volo, applicalo ora!
                if (ArcadeState._inFlightMoves === 0 && ArcadeState._deferredRoomData && ArcadeState.roomCode === roomCode) {
                    const def = ArcadeState._deferredRoomData;
                    ArcadeState._deferredRoomData = null;
                    if (def.status === 'playing' && gameId !== 'game2048') {
                        const defSeq = def.moveSeq || 0;
                        const needSync = defSeq > (ArcadeState._lastServerSeq || 0)
                            || (def.stateJson && def.stateJson !== ArcadeState._lastAppliedStateJson)
                            || (def.currentPlayer || 'X') !== ArcadeState.currentPlayer;
                        if (needSync) {
                            ArcadeState._lastServerSeq = Math.max(ArcadeState._lastServerSeq || 0, defSeq);
                            ArcadeState.currentPlayer = def.currentPlayer || 'X';
                            if (def.stateJson) {
                                ArcadeState._lastAppliedStateJson = def.stateJson;
                                applySerializedArcadeState(gameId, def.stateJson);
                            }
                            const eng = getGame(gameId);
                            if (eng) {
                                if (eng.updateHUD) eng.updateHUD();
                                if (eng.render) eng.render();
                            }
                        }
                    }
                }
            }
        });

    return _onlineMoveChain;
}

export async function syncArcadeOnlineGameOver(winner) {
    if (ArcadeState.mode !== 'online' || !ArcadeState.roomCode || !fb.db) return;
    try {
        if (fb.functions && fb.httpsCallable) {
            await callOnlineAction({
                action: 'finishMatch',
                code: ArcadeState.roomCode,
                winner,
                stateJson: serializeArcadeStateForOnline()
            });
            return;
        }
        const ref = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', ArcadeState.roomCode);
        await fb.updateDoc(ref, {
            stateJson: serializeArcadeStateForOnline(),
            status: 'finished',
            winner,
            lastMoveAt: Date.now()
        });
    } catch (e) {}
}

export async function requestSurrender() {
    const isTris = AppNav.activeSection === 'tris';
    const isOnline = isTris ? (GameState.mode === 'online' && GameState.isActive) : (ArcadeState.mode === 'online' && ArcadeState.isActive);
    if (!isOnline) return;

    confirmLeaveGame(async () => {
        clearActiveOnlineRoom();
        const mySym = isTris ? GameState.mySymbol : ArcadeState.mySymbol;
        const winner = mySym === 'X' ? 'O' : 'X';
        const code = isTris ? GameState.roomCode : ArcadeState.roomCode;
        if (!code || !fb.db) return;
        try {
            if (fb.functions && fb.httpsCallable) {
                await callOnlineAction({ action: 'surrender', code });
                return;
            }
            const ref = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
            await fb.updateDoc(ref, {
                status: 'finished',
                winner,
                surrenderedBy: mySym,
                lastMoveAt: Date.now()
            });
        } catch (e) {}
    }, 'Vuoi arrenderti? La vittoria verrà assegnata all\'avversario.');
}

export async function requestOnlineRematch() {
    if (blockIfOffline('La rivincita online richiede una connessione a Internet.')) return;
    const isTris = AppNav.activeSection === 'tris';
    const code = isTris ? GameState.roomCode : ArcadeState.roomCode;
    const mySym = isTris ? GameState.mySymbol : ArcadeState.mySymbol;
    if (!code || !fb.db) return;

    const btn = document.getElementById('btn-online-rematch');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i data-lucide="clock" class="w-4 h-4"></i> In attesa dell\'avversario...';
        refreshIcons();
    }

    try {
        if (fb.functions && fb.httpsCallable) {
            const payload = { action: 'rematch', code };
            if (isTris && AppCallbacks.trisBuildFreshOnlineRoomPatch) {
                payload.trisPayload = AppCallbacks.trisBuildFreshOnlineRoomPatch(GameState.rules || {}, 0);
            } else if (!isTris) {
                const g = ArcadeState.currentGame;
                const engine = getGame(g);
                if (engine && engine.init) engine.init();
                if (g === 'game2048') ArcadeState.data.seedGrid = ArcadeState.data.grid.map(r => [...r]);
                payload.stateJson = serializeArcadeStateForOnline();
            }
            await callOnlineAction(payload);
            return;
        }
        const ref = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
        const snap = await fb.getDoc(ref);
        if (!snap.exists()) return;
        const d = snap.data();
        const rem = { ...(d.rematch || {}), [mySym]: true };
        const oppSym = mySym === 'X' ? 'O' : 'X';

        if (rem[mySym] && rem[oppSym]) {
            const nextCount = (d.rematchCount || 0) + 1;
            if (isTris && AppCallbacks.trisBuildFreshOnlineRoomPatch) {
                const patch = AppCallbacks.trisBuildFreshOnlineRoomPatch(d.rules || {}, nextCount);
                await fb.updateDoc(ref, patch);
            } else {
                const g = d.gameType || ArcadeState.currentGame;
                const engine = getGame(g);
                if (engine && engine.init) engine.init();
                if (g === 'battleship') ArcadeState.data.phase = 'battle';
                if (g === 'game2048') ArcadeState.data.seedGrid = ArcadeState.data.grid.map(r => [...r]);
                await fb.updateDoc(ref, {
                    stateJson: serializeArcadeStateForOnline(),
                    currentPlayer: 'X',
                    scores2048: { X: 0, O: 0 },
                    status: 'playing',
                    winner: null,
                    surrenderedBy: null,
                    rematch: { X: false, O: false },
                    rematchCount: nextCount,
                    lastMoveAt: Date.now()
                });
            }
        } else {
            await fb.updateDoc(ref, { [`rematch.${mySym}`]: true, lastMoveAt: Date.now() });
        }
    } catch (e) {
        showAlert('Errore', 'Impossibile avviare la rivincita.');
    }
}

export function startPresenceHeartbeat(code, mySym, pillId) {
    clearInterval(ArcadeState.heartbeatInterval);
    clearInterval(ArcadeState.presenceCheckInterval);
    if (!code || !fb.db || mySym === 'SPECTATOR') return;

    const ref = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
    const beat = () => {
        fb.updateDoc(ref, { [`heartbeats.${mySym}`]: Date.now() }).catch(() => {});
    };
    beat();
    ArcadeState.heartbeatInterval = setInterval(beat, 12000);
    ArcadeState.data._lastOppBeat = Date.now();
    ArcadeState.presenceCheckInterval = setInterval(() => {
        const pill = document.getElementById(pillId);
        if (!pill || pill.classList.contains('hidden')) return;
        const stale = (Date.now() - (ArcadeState.data._lastOppBeat || Date.now())) > 32000;
        pill.innerHTML = stale
            ? '<span class="presence-dot presence-warn"></span> Avversario inattivo'
            : '<span class="presence-dot presence-ok"></span> Online';
    }, 5000);
}

let _lastSeenChatCount = 0;

export function openFullscreenChat() {
    const modal = document.getElementById('fullscreen-chat-modal');
    if (!modal) return;
    const isTris = AppNav.activeSection === 'tris';
    const code = isTris ? GameState.roomCode : ArcadeState.roomCode;
    const titleEl = document.getElementById('fs-chat-title');
    if (titleEl) titleEl.textContent = code ? `Chat Stanza ${code}` : 'Chat Online';
    modal.classList.remove('hidden');
    ['tris-chat-badge', 'arc-chat-badge'].forEach(id => {
        const b = document.getElementById(id);
        if (b) b.classList.add('hidden');
    });
    const box = document.getElementById('fs-chat-messages');
    if (box) box.scrollTop = box.scrollHeight;
    const inp = document.getElementById('fs-chat-input');
    if (inp) setTimeout(() => inp.focus(), 80);
    refreshIcons();
}

export function closeFullscreenChat() {
    const modal = document.getElementById('fullscreen-chat-modal');
    if (modal) modal.classList.add('hidden');
}

export async function sendFullscreenChatMessage() {
    const input = document.getElementById('fs-chat-input');
    const text = input ? input.value.trim().slice(0, 290) : '';
    if (!text) return;
    const isTris = AppNav.activeSection === 'tris';
    const code = isTris ? GameState.roomCode : ArcadeState.roomCode;
    const mode = isTris ? GameState.mode : ArcadeState.mode;
    const mySym = isTris ? GameState.mySymbol : ArcadeState.mySymbol;
    if (!code || (mode !== 'online' && mode !== 'spectator')) return;
    if (isDeviceOffline()) {
        showArcToast('⚠️ Sei offline: impossibile inviare il messaggio.');
        return;
    }
    const senderName = mode === 'spectator' ? 'Spettatore' : mySym;
    input.value = '';
    try {
        await fb.updateDoc(fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code), {
            messages: fb.arrayUnion({ sender: senderName, text })
        });
    } catch (e) {
        showArcToast('⚠️ Impossibile inviare il messaggio.');
    }
}

export async function sendArcadeChatMessage() {
    return sendFullscreenChatMessage();
}

export function renderUnifiedChat(messages, mySym, isSpectator, badgeId) {
    const box = document.getElementById('fs-chat-messages');
    const modal = document.getElementById('fullscreen-chat-modal');
    const msgList = Array.isArray(messages) ? messages : [];

    if (modal && modal.classList.contains('hidden') && msgList.length > _lastSeenChatCount) {
        const lastMsg = msgList[msgList.length - 1];
        const fromMe = lastMsg && (lastMsg.sender === mySym || (isSpectator && lastMsg.sender === 'Spettatore'));
        if (!fromMe && badgeId) {
            const b = document.getElementById(badgeId);
            if (b) b.classList.remove('hidden');
        }
    }
    _lastSeenChatCount = msgList.length;

    if (!box) return;
    box.innerHTML = '';
    if (msgList.length === 0) {
        box.innerHTML = '<span class="opacity-50 italic text-center w-full block mt-6 text-sm">Nessun messaggio. Scrivi per iniziare!</span>';
        return;
    }
    msgList.forEach(m => {
        const isMe = m.sender === mySym || (isSpectator && m.sender === 'Spettatore');
        const isSpec = m.sender === 'Spettatore';
        const div = document.createElement('div');
        div.className = `chat-msg w-fit max-w-[85%] text-sm ${isMe ? 'self-end ml-auto ' : 'self-start '} ${isSpec ? 'chat-spec' : (isMe ? 'chat-me' : 'chat-opp')}`;
        const sp = document.createElement('span');
        sp.className = `text-xs font-bold ${isSpec ? 'text-slate-400' : (m.sender === 'X' ? 'text-cyan-400' : 'text-fuchsia-400')}`;
        sp.textContent = m.sender;
        div.appendChild(sp);
        div.appendChild(document.createElement('br'));
        div.appendChild(document.createTextNode(m.text));
        box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
}

export function renderArcadeChat(messages) {
    renderUnifiedChat(messages, ArcadeState.mySymbol, ArcadeState.mode === 'spectator', 'arc-chat-badge');
}

export function setupArcadeOnlineGame(code, gameType) {
    AppNav.activeSection = gameType;
    ArcadeState.roomCode = code;
    ArcadeState.subMode = 'normal';
    ArcadeState.blitzBonusSec = 0;
    ArcadeState.onlineRematchCount = 0;
    ArcadeState._inFlightMoves = 0;
    ArcadeState._deferredRoomData = null;
    ArcadeState._lastServerSeq = 0;
    ArcadeState._lastAppliedStateJson = null;
    _lastSeenChatCount = 0;

    if (ArcadeState.mode === 'online') {
        saveActiveOnlineRoom(code, gameType, ArcadeState.mySymbol);
    }

    startArcadeGame(gameType);
    // Resta inattivo finché Firestore non conferma status === 'playing' (evita mosse in waiting)
    ArcadeState.isActive = false;
    if (gameType === 'battleship') {
        ArcadeState.data.phase = 'battle';
        const eng = getGame('battleship');
        if (eng) { eng.render(); eng.updateHUD(); }
    } else if (gameType === 'mastermind') {
        const eng = getGame('mastermind');
        if (eng) { eng.render(); eng.updateHUD(); }
    }
    document.getElementById('arc-room-info').classList.remove('hidden');
    document.getElementById('arc-room-code-display').textContent = code;
    const surrBtn = document.getElementById('arc-surrender-btn');
    if (surrBtn) surrBtn.classList.toggle('hidden', ArcadeState.mode !== 'online');
    const presPill = document.getElementById('arc-presence-pill');
    if (presPill) presPill.classList.add('hidden');
    const chatBadge = document.getElementById('arc-chat-badge');
    if (chatBadge) chatBadge.classList.add('hidden');

    const infoTxt = ArcadeState.mode === 'spectator'
        ? `Spettatore • Stanza ${code}`
        : `Online (Tu: ${ArcadeState.mySymbol})`;

    const roomRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
    if (fb.unsubscribeRoom) fb.unsubscribeRoom();
    if (fb.unsubscribePrivateHand) { try { fb.unsubscribePrivateHand(); } catch (e) {} fb.unsubscribePrivateHand = null; }

    // Sottoscrizione sicura alla mano/flotta/codice privato (leggibile SOLO dal proprietario uid!)
    const privHandGames = new Set(['domino', 'battleship', 'briscola', 'scopa', 'uno', 'blackjack', 'mastermind']);
    if (ArcadeState.mode === 'online' && fb.currentUser && privHandGames.has(gameType)) {
        const privRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code, 'privateHands', fb.currentUser.uid);
        fb.unsubscribePrivateHand = fb.onSnapshot(privRef, (pSnap) => {
            if (!pSnap.exists()) return;
            const pd = pSnap.data();
            const eng = getGame(gameType);
            if ((gameType === 'domino' || gameType === 'briscola' || gameType === 'scopa' || gameType === 'uno') && Array.isArray(pd.hand)) {
                ArcadeState.data._privateHand = pd.hand;
                if (ArcadeState.data.hands) ArcadeState.data.hands[ArcadeState.mySymbol] = pd.hand.slice();
                if (eng && eng.render) { eng.updateHUD(); eng.render(); }
            } else if (gameType === 'blackjack' && Array.isArray(pd.hand)) {
                ArcadeState.data._privateHand = pd.hand;
            } else if (gameType === 'battleship' && pd.own) {
                ArcadeState.data._privateOwn = pd.own;
                if (ArcadeState.data.players) {
                    ArcadeState.data.players[ArcadeState.mySymbol] = {
                        ...pd.own,
                        radarPings: new Set(pd.own.radarPings || [])
                    };
                }
                if (eng && eng.render) { eng.updateHUD(); eng.render(); }
            } else if (gameType === 'mastermind') {
                ArcadeState.data.myOwnSecret = Array.isArray(pd.mySecret) ? pd.mySecret.slice() : null;
                if (eng && eng.render) { eng.updateHUD(); eng.render(); }
            }
        });
    }

    let raceStarted = false;
    let prevStatus = null;
    const onlineBlitzSec = { connect4: 10, gomoku: 12, checkers: 15, othello: 12, battleship: 10, memory: 8, backgammon: 20, domino: 18, mancala: 15, yahtzee: 20, briscola: 15, scopa: 18, uno: 15, blackjack: 18, quarto: 15, dots: 12, mastermind: 20, quoridor: 15, chess: 20, sudoku: 20 };

    if (ArcadeState.mode === 'online') startPresenceHeartbeat(code, ArcadeState.mySymbol, 'arc-presence-pill');

    fb.unsubscribeRoom = fb.onSnapshot(roomRef, (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        renderArcadeChat(data.messages);

        const oppSym = ArcadeState.mySymbol === 'X' ? 'O' : 'X';
        ArcadeState.data.onlineOppElo = (data.players && data.players[oppSym] && data.players[oppSym].elo) ? data.players[oppSym].elo : 1200;
        if (data.heartbeats && data.heartbeats[oppSym]) {
            ArcadeState.data._lastOppBeat = data.heartbeats[oppSym];
        }

        // Detect Rematch reset in the same room!
        if ((data.rematchCount || 0) > ArcadeState.onlineRematchCount && data.status === 'playing') {
            ArcadeState.onlineRematchCount = data.rematchCount;
            ArcadeState.gameEndedHandled = false;
            ArcadeState._fromRemoteFinish = false;
            ArcadeState._inFlightMoves = 0;
            ArcadeState._deferredRoomData = null;
            ArcadeState._lastServerSeq = 0;
            raceStarted = false;
            ArcadeState._lastAppliedStateJson = null;
            if (gameType === 'mastermind') {
                ArcadeState.data.setupDraft = [null, null, null, null];
                ArcadeState.data.setupSlot = 0;
                ArcadeState.data.myOwnSecret = null;
            }
            hideAllMenus();
            showArcToast('⚔️ Rivincita avviata!');
        }

        // Update Rematch button text if opponent already asked
        if (data.status === 'finished' && data.rematch && data.rematch[oppSym] && !data.rematch[ArcadeState.mySymbol]) {
            const btn = document.getElementById('btn-online-rematch');
            if (btn && !btn.disabled) {
                btn.innerHTML = '<i data-lucide="repeat" class="w-4 h-4"></i> Accetta Rivincita!';
                refreshIcons();
            }
        }

        if (data.status === 'waiting') {
            ArcadeState.isActive = false;
            clearTimeout(ArcadeState.timerTimeout);
            const tbc = document.getElementById('arc-timer-bar-container');
            if (tbc) tbc.style.display = 'none';
            if (presPill) presPill.classList.add('hidden');
            if (data.stateJson && data.stateJson !== ArcadeState._lastAppliedStateJson && gameType !== 'game2048') {
                ArcadeState._lastAppliedStateJson = data.stateJson;
                applySerializedArcadeState(gameType, data.stateJson);
            }
            const unoTarget = data.unoPlayers || 2;
            const joinedCount = data.players ? Object.values(data.players).filter(Boolean).length : 1;
            document.getElementById('game-status-text').textContent = ArcadeState.mode === 'spectator'
                ? 'In attesa di giocatori...'
                : (gameType === 'uno' && unoTarget === 4
                    ? `In attesa di giocatori (${joinedCount}/4 • Codice: ${code})...`
                    : `In attesa dell'avversario (Codice: ${code})...`);
        } else if (data.status === 'playing') {
            ArcadeState.isActive = ArcadeState.mode !== 'spectator';
            if (ArcadeState.mode === 'online') saveActiveOnlineRoom(code, gameType, ArcadeState.mySymbol);
            document.getElementById('game-status-text').textContent = infoTxt;
            if (presPill && ArcadeState.mode === 'online') {
                presPill.classList.remove('hidden');
                presPill.innerHTML = '<span class="presence-dot presence-ok"></span> Online';
            }
            if (gameType === 'game2048') {
                ArcadeState.data.onlineScores = data.scores2048 || { X: 0, O: 0 };
                if (!raceStarted) {
                    raceStarted = true;
                    if (data.stateJson) {
                        const parsed = JSON.parse(data.stateJson);
                        if (parsed.seedGrid) ArcadeState.data.grid = parsed.seedGrid.map(r => [...r]);
                        ArcadeState.data.score = 0; ArcadeState.data.moves = 0;
                        const eng = getGame('game2048');
                        if (eng) eng.render();
                    }
                    ArcadeState.data.raceLeftSec = 90;
                    clearInterval(ArcadeState.raceInterval);
                    ArcadeState.raceInterval = setInterval(() => {
                        if (!ArcadeState.isActive) { clearInterval(ArcadeState.raceInterval); return; }
                        ArcadeState.data.raceLeftSec = Math.max(0, (ArcadeState.data.raceLeftSec || 90) - 1);
                        update2048HUDExtra();
                        if (ArcadeState.data.raceLeftSec <= 0) {
                            clearInterval(ArcadeState.raceInterval);
                            const sc = { ...(ArcadeState.data.onlineScores || { X: 0, O: 0 }) };
                            if (ArcadeState.mode === 'online') sc[ArcadeState.mySymbol] = ArcadeState.data.score;
                            const w = sc.X > sc.O ? 'X' : (sc.O > sc.X ? 'O' : 'D');
                            finishArcadeGame(w, w === 'D' ? 'PAREGGIO!' : `${w} VINCE!`, `Sfida 2048 (90s): X ${sc.X} - O ${sc.O}`);
                        }
                    }, 1000);
                }
                update2048HUDExtra();
            } else {
                // Evita conflitti solo mentre una propria chiamata di invio mossa è fisicamente in volo;
                // usa un contatore monotono del server (moveSeq) invece dell'orologio locale (mai più blocchi per clock skew!).
                if ((ArcadeState._inFlightMoves || 0) > 0 && prevStatus === 'playing') {
                    ArcadeState._deferredRoomData = data;
                    return;
                }
                const incomingSeq = data.moveSeq || 0;
                if (prevStatus === 'playing' && incomingSeq > 0 && incomingSeq < (ArcadeState._lastServerSeq || 0)) {
                    return;
                }
                ArcadeState._lastServerSeq = Math.max(ArcadeState._lastServerSeq || 0, incomingSeq);

                const serverTurn = data.currentPlayer || 'X';
                const stateChanged = data.stateJson && data.stateJson !== ArcadeState._lastAppliedStateJson;
                const turnedActive = prevStatus !== 'playing' || ArcadeState.currentPlayer !== serverTurn;
                if (stateChanged || turnedActive) {
                    const prevPlayer = ArcadeState.currentPlayer;
                    ArcadeState.currentPlayer = serverTurn;
                    if (data.stateJson) {
                        ArcadeState._lastAppliedStateJson = data.stateJson;
                        applySerializedArcadeState(gameType, data.stateJson);
                    }
                    const eng = getGame(gameType);
                    if (eng) {
                        if (eng.updateHUD) eng.updateHUD();
                        if (eng.render && !stateChanged) eng.render();
                    }
                    if (prevStatus === 'playing' && prevPlayer !== ArcadeState.currentPlayer) playSound('pop');
                    clearTimeout(ArcadeState.timerTimeout);
                    const tbc = document.getElementById('arc-timer-bar-container');
                    if (tbc) tbc.style.display = 'none';
                }
            }
        } else if (data.status === 'finished') {
            clearActiveOnlineRoom();
            if (data.stateJson && data.stateJson !== ArcadeState._lastAppliedStateJson && gameType !== 'game2048') {
                ArcadeState._lastAppliedStateJson = data.stateJson;
                applySerializedArcadeState(gameType, data.stateJson);
            }
            if (!ArcadeState.gameEndedHandled) {
                const w = data.winner || 'D';
                const sub = data.surrenderedBy
                    ? `${data.surrenderedBy} si è arreso!`
                    : 'Partita online terminata.';
                ArcadeState._fromRemoteFinish = true;
                finishArcadeGame(w, w === 'D' ? 'PAREGGIO!' : `${w} VINCE!`, sub);
            }
        }
        prevStatus = data.status;
    });
}

export async function createRoom(isPublic = false, unoPlayersOverride = null) {
    if (blockIfOffline('Per creare una stanza online serve una connessione a Internet.')) return;
    if (!fb.currentUser && !await ensureAuthForOnline()) {
        return showAlert('Errore', 'Accedi per creare una stanza online.');
    }
    const g = AppNav.activeSection || 'tris';
    await ensureGameLoaded(g);
    if (g === 'tris') {
        return AppCallbacks.trisCreateRoom && AppCallbacks.trisCreateRoom(isPublic);
    }
    const code = generateRoomCode();
    const symEl = document.querySelector('input[name="online-creator-symbol"]:checked');
    const creatorSym = (g === 'game2048') ? 'X' : (symEl ? symEl.value : 'X');
    const unoPlEl = document.querySelector('input[name="online-uno-players"]:checked');
    const unoPlayers = g === 'uno' ? (unoPlayersOverride || (unoPlEl ? parseInt(unoPlEl.value, 10) : 4)) : undefined;
    const { vars, memSize } = readArcadeVariantsFromMenu('online');

    ArcadeState.mode = 'online';
    ArcadeState.mySymbol = creatorSym;
    ArcadeState.variants = vars;
    ArcadeState.memSize = memSize;
    ArcadeState.currentGame = g;
    const engine = getGame(g);
    if (engine && engine.init) engine.init();
    if (g === 'battleship') ArcadeState.data.phase = 'battle';
    if (g === 'game2048') ArcadeState.data.seedGrid = ArcadeState.data.grid.map(r => [...r]);

    try {
        if (fb.functions && fb.httpsCallable) {
            const res = await callOnlineAction({
                action: 'createRoom',
                gameType: g,
                creatorSym,
                isPublic,
                rules: vars,
                memSize,
                unoPlayers,
                elo: getGameElo(g),
                stateJson: serializeArcadeStateForOnline()
            });
            hideAllMenus();
            setupArcadeOnlineGame(res.code, g);
            return;
        }
        const roomRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
        await fb.setDoc(roomRef, {
            gameType: g,
            stateJson: serializeArcadeStateForOnline(),
            currentPlayer: ArcadeState.currentPlayer || 'X',
            scores2048: { X: 0, O: 0 },
            memSize,
            players: {
                [creatorSym]: { uid: fb.currentUser.uid, elo: getGameElo(g) },
                [creatorSym === 'X' ? 'O' : 'X']: null
            },
            status: 'waiting',
            isPublic,
            rematch: { X: false, O: false },
            rematchCount: 0,
            heartbeats: { [creatorSym]: Date.now() },
            lastMoveAt: Date.now(),
            messages: [],
            rules: vars
        });
        hideAllMenus();
        setupArcadeOnlineGame(code, g);
    } catch (e) {
        showAlert('Errore Database', e?.message || 'Riprova tra poco.');
    }
}

export async function joinRoom(codeParam = null, silentReconnect = false) {
    const code = (codeParam || (document.getElementById('room-code-input')?.value || '')).trim().toUpperCase();
    if (code.length !== 5) {
        if (silentReconnect) { clearActiveOnlineRoom(); return; }
        return showAlert('Attenzione', 'Codice non valido (servono 5 caratteri).');
    }
    if (isDeviceOffline()) {
        if (silentReconnect) return;
        return showAlert('Connessione assente', 'Per entrare in una stanza online serve una connessione a Internet.');
    }
    if (!fb.currentUser && !await ensureAuthForOnline()) {
        if (silentReconnect) return;
        return showAlert('Errore', 'Impossibile autenticarsi per unirsi alla stanza.');
    }
    try {
        if (fb.functions && fb.httpsCallable) {
            const res = await callOnlineAction({
                action: 'joinRoom',
                code,
                elo: getGameElo(AppNav.activeSection === 'hub' ? 'tris' : AppNav.activeSection)
            });
            if (silentReconnect && res.finished) {
                clearActiveOnlineRoom();
                return;
            }
            const gType = res.gameType || 'tris';
            await ensureGameLoaded(gType);
            if (gType === 'tris') {
                AppNav.activeSection = 'tris';
                if (AppCallbacks.trisEnterOnlineRoom) {
                    AppCallbacks.trisEnterOnlineRoom(code, res.symbol, res.rules || {});
                    return;
                }
            }
            ArcadeState.mode = 'online';
            ArcadeState.mySymbol = res.symbol;
            ArcadeState.variants = res.rules || {};
            ArcadeState.memSize = res.memSize || 16;
            hideAllMenus();
            setupArcadeOnlineGame(code, gType);
            return;
        }
        const roomRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
        const snap = await fb.getDoc(roomRef);
        if (!snap.exists()) {
            clearActiveOnlineRoom();
            if (silentReconnect) return;
            return showAlert('Errore', 'Stanza inesistente.');
        }
        const data = snap.data();
        if (silentReconnect && data.status === 'finished') {
            clearActiveOnlineRoom();
            return;
        }
        const gType = data.gameType || 'tris';
        await ensureGameLoaded(gType);
        const myUid = fb.currentUser.uid;
        const alreadyX = data.players && data.players.X && data.players.X.uid === myUid;
        const alreadyO = data.players && data.players.O && data.players.O.uid === myUid;

        if (alreadyX || alreadyO) {
            if (gType === 'tris') {
                AppNav.activeSection = 'tris';
                return AppCallbacks.trisJoinRoom && AppCallbacks.trisJoinRoom(code);
            }
            ArcadeState.mode = 'online';
            ArcadeState.mySymbol = alreadyX ? 'X' : 'O';
            ArcadeState.variants = data.rules || {};
            ArcadeState.memSize = data.memSize || 16;
            hideAllMenus();
            setupArcadeOnlineGame(code, gType);
            return;
        }

        if (data.status !== 'waiting') {
            clearActiveOnlineRoom();
            if (silentReconnect) return;
            return showAlert('Errore', 'Stanza già in gioco o terminata.');
        }
        if (gType === 'tris') {
            AppNav.activeSection = 'tris';
            return AppCallbacks.trisJoinRoom && AppCallbacks.trisJoinRoom(code);
        }
        const emptySymbol = data.players.X === null ? 'X' : 'O';
        await fb.updateDoc(roomRef, {
            [`players.${emptySymbol}`]: { uid: myUid, elo: getGameElo(gType) },
            [`heartbeats.${emptySymbol}`]: Date.now(),
            status: 'playing',
            lastMoveAt: Date.now()
        });
        ArcadeState.mode = 'online';
        ArcadeState.mySymbol = emptySymbol;
        ArcadeState.variants = data.rules || {};
        ArcadeState.memSize = data.memSize || 16;
        hideAllMenus();
        setupArcadeOnlineGame(code, gType);
    } catch (e) {
        if (silentReconnect) {
            clearActiveOnlineRoom();
            return;
        }
        showAlert('Errore', e?.message || 'Impossibile unirsi alla stanza.');
    }
}

export async function findRandomMatch(unoPlayersOverride = null) {
    if (blockIfOffline('Il matchmaking online richiede una connessione a Internet.')) return;
    if (!fb.currentUser && !await ensureAuthForOnline()) {
        return showAlert('Errore', 'Impossibile connettersi al matchmaking.');
    }
    const g = AppNav.activeSection || 'tris';
    await ensureGameLoaded(g);
    if (g === 'tris') {
        return AppCallbacks.trisFindRandom && AppCallbacks.trisFindRandom();
    }
    const targetUnoPlayers = g === 'uno' ? (unoPlayersOverride || 2) : null;
    const btn = document.getElementById('btn-random-match');
    const origHTML = btn ? btn.innerHTML : '';
    if (btn) { btn.innerHTML = 'Ricerca in corso<span class="dots"></span>'; btn.disabled = true; }
    try {
        const q = fb.query(fb.collection(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms'), fb.where('status', '==', 'waiting'), fb.limit(20));
        const res = await fb.getDocs(q);
        const now = Date.now();
        let foundId = null;
        res.forEach(docSnap => {
            if (foundId) return;
            const d = docSnap.data();
            const isMine = d.players && Object.values(d.players).some(p => p && p.uid === fb.currentUser.uid);
            const unoMatch = g !== 'uno' || ((d.unoPlayers || 2) === targetUnoPlayers);
            if (d.isPublic && d.gameType === g && unoMatch && !isMine && (now - (d.lastMoveAt || 0) < 180000)) {
                foundId = docSnap.id;
            }
        });
        if (foundId) await joinRoom(foundId);
        else await createRoom(true, targetUnoPlayers);
    } catch (e) {
        await createRoom(true, targetUnoPlayers);
    } finally {
        if (btn) { btn.innerHTML = origHTML; btn.disabled = false; refreshIcons(); }
    }
}

export async function spectateRoom(codeParam = null) {
    if (blockIfOffline('Per osservare una stanza online serve una connessione a Internet.')) return;
    const code = (codeParam || (document.getElementById('spectator-code-input')?.value || '')).trim().toUpperCase();
    if (code.length !== 5) return showAlert('Errore', 'Codice non valido.');
    if (!fb.currentUser && !await ensureAuthForOnline()) {
        return showAlert('Errore', 'Impossibile connettersi come spettatore.');
    }
    const roomRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'rooms', code);
    try {
        const snap = await fb.getDoc(roomRef);
        if (!snap.exists()) return showAlert('Errore', 'Stanza inesistente.');
        const data = snap.data();
        const gType = data.gameType || 'tris';
        await ensureGameLoaded(gType);
        if (gType === 'tris') {
            AppNav.activeSection = 'tris';
            return AppCallbacks.trisSpectateRoom && AppCallbacks.trisSpectateRoom(code);
        }
        ArcadeState.mode = 'spectator';
        ArcadeState.mySymbol = 'SPECTATOR';
        ArcadeState.variants = data.rules || {};
        ArcadeState.memSize = data.memSize || 16;
        hideAllMenus();
        setupArcadeOnlineGame(code, gType);
    } catch (e) {
        showAlert('Errore', 'Impossibile osservare la stanza.');
    }
}
