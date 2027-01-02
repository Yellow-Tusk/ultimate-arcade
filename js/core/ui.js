// =========================================================================
// ULTIMATE ARCADE — UNIFIED UI, MODALS, PROFILE, TROPHIES & CONFIRM EXIT
// =========================================================================
import {
    AppNav, AppCallbacks, GAME_CATALOG, ARCADE_META, ALL_ARCADE_GAMES, ALL_GAME_IDS, GAME_TUTORIALS,
    GameState, ArcadeState, SurvivalState, appStats, GAME_ACHIEVEMENTS,
    getGameElo, getEloRank, getArcSurvival, getTodayStr, getPlayerName, setPlayerNickname,
    loadLocalSession, clearLocalSession, getGame,
    userExtras, isFavoriteGame, toggleFavoriteGame, recordRecentGame, getDailyMissions,
    clearActiveOnlineRoom
} from './state.js';
import { playSound, triggerVibe, updateAudioUI } from './audio.js';
import { fb, updateLoginUI } from './firebase.js';
import { stopArcadeEngine, showArcToast } from './arcade-engine.js';
import { getGameIconHTML } from './icons.js';
import { ensureGameLoaded, isGameModuleLoaded } from './loader.js';

let _pendingExitCallback = null;
let _achToastTimer = null;
let _allowHardwareAppExit = false;
let _backGuardArmed = false;

export function armMobileBackGuard() {
    if (typeof window === 'undefined' || !window.history || !window.history.pushState) return;
    try {
        if (!_backGuardArmed) {
            window.history.replaceState({ uaBase: true }, '');
            window.history.pushState({ uaGuard: true }, '');
            _backGuardArmed = true;
        } else if (!window.history.state || !window.history.state.uaGuard) {
            window.history.pushState({ uaGuard: true }, '');
        }
    } catch (e) {}
}

export function refreshIcons() {
    if (window.lucide) window.lucide.createIcons();
}

export function setTopbarVisible(show, allowRestart = false) {
    const tb = document.getElementById('app-topbar');
    if (tb) tb.classList.toggle('hidden', !show);
    const rb = document.getElementById('restart-btn');
    if (rb) rb.classList.toggle('hidden', !(show && allowRestart));
}

export function isMatchInProgress() {
    if (AppNav.activeSection === 'tris' && GameState.isActive && GameState.mode !== 'spectator') return true;
    if (AppNav.activeSection !== 'hub' && AppNav.activeSection !== 'tris' && ArcadeState.isActive && ArcadeState.mode !== 'spectator') return true;
    return false;
}

export function stopAllActiveGames() {
    _pendingExitCallback = null;
    if (AppCallbacks.saveCurrentArcadeSession) AppCallbacks.saveCurrentArcadeSession();
    if (AppCallbacks.stopTrisEngine) AppCallbacks.stopTrisEngine();
    else {
        GameState.isActive = false;
        GameState.isThinking = false;
        GameState.sabotageMode = false;
        GameState.roomCode = null;
    }
    if (fb.unsubscribeRoom) {
        try { fb.unsubscribeRoom(); } catch (e) {}
        fb.unsubscribeRoom = null;
    }
    if (fb.unsubscribePrivateHand) {
        try { fb.unsubscribePrivateHand(); } catch (e) {}
        fb.unsubscribePrivateHand = null;
    }
    stopArcadeEngine();
    const gui = document.getElementById('game-ui');
    if (gui) gui.style.display = 'none';
    const aui = document.getElementById('arcade-ui');
    if (aui) aui.style.display = 'none';
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) undoBtn.classList.add('hidden');
    setTopbarVisible(false, false);
}

// =========================================================================
// THEME MANAGEMENT
// =========================================================================
export function updateThemeSwatchUI(val) {
    ['default', 'theme-light', 'theme-cyber'].forEach(t => {
        const card = document.getElementById(`theme-card-${t}`);
        if (card) card.classList.toggle('active', t === val);
    });
}

export function changeTheme() {
    const sel = document.getElementById('theme-select');
    const val = sel ? sel.value : (localStorage.getItem('tris2_theme') || 'default');
    try { localStorage.setItem('tris2_theme', val); } catch (e) {}
    document.body.className = 'min-h-screen flex flex-col items-center justify-start p-2 sm:p-4 relative console-bg ' + (val === 'default' ? '' : val);
    updateThemeSwatchUI(val);
}

export function selectVisualTheme(val) {
    const sel = document.getElementById('theme-select');
    if (sel) sel.value = val;
    changeTheme();
    playSound('pop');
}

// =========================================================================
// MODALS & ALERTS
// =========================================================================
export function hideAllMenus() {
    [
        'hub-menu', 'pass-device-modal', 'main-menu', 'local-menu', 'pc-menu',
        'online-menu', 'online-room-menu', 'campaign-menu', 'campaign-briefing-modal', 'survival-menu',
        'perk-draft-modal', 'puzzle-menu', 'game-over-modal', 'stats-modal',
        'leaderboard-modal', 'achievements-modal', 'missions-modal', 'confirm-exit-modal',
        'board-review-bar', 'rules-modal', 'settings-modal'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
}

export function showAlert(t, m) {
    playSound('error');
    const titleEl = document.getElementById('alert-title');
    if (titleEl) titleEl.innerHTML = `<i data-lucide="alert-triangle" class="w-5 h-5 text-red-500"></i> ${t}`;
    const msgEl = document.getElementById('alert-message');
    if (msgEl) msgEl.textContent = m;
    const modal = document.getElementById('alert-modal');
    if (modal) modal.classList.remove('hidden');
    refreshIcons();
}

export function closeAlert() {
    const modal = document.getElementById('alert-modal');
    if (modal) modal.classList.add('hidden');
}

let _rulesSlides = [];
let _rulesSlideIdx = 0;
let _rulesGestureBound = false;

function renderActiveRulesSlide(dir = 0) {
    if (!_rulesSlides.length) return;
    if (_rulesSlideIdx >= _rulesSlides.length) _rulesSlideIdx = 0;
    const slide = _rulesSlides[_rulesSlideIdx];

    const card = document.getElementById('rules-slide-card');
    const tagEl = document.getElementById('rules-slide-tag');
    const headEl = document.getElementById('rules-slide-heading');
    const bodyEl = document.getElementById('rules-slide-body');
    const dotsEl = document.getElementById('rules-slide-dots');

    if (card) {
        card.style.setProperty('--mode-accent', slide.accent || 'rgba(34, 211, 238, 0.5)');
        card.style.setProperty('--mode-glow', slide.glow || 'rgba(34, 211, 238, 0.35)');
        card.classList.remove('mode-anim-up', 'mode-anim-down');
        if (dir !== 0) {
            void card.offsetWidth;
            card.classList.add(dir > 0 ? 'mode-anim-up' : 'mode-anim-down');
        }
    }
    if (tagEl) {
        tagEl.textContent = slide.tag;
        tagEl.style.color = slide.color || '#22d3ee';
    }
    if (headEl) {
        headEl.textContent = slide.heading || '';
        headEl.classList.toggle('hidden', !slide.heading);
    }
    if (bodyEl) bodyEl.textContent = slide.body || '';
    if (dotsEl) {
        dotsEl.innerHTML = _rulesSlides.map((s, i) =>
            `<button type="button" onclick="selectRulesSlideIndex(${i})" class="mode-dot ${i === _rulesSlideIdx ? 'active' : ''}" aria-label="${s.tag}"></button>`
        ).join('');
    }
}

export function stepRulesSlide(delta) {
    if (_rulesSlides.length <= 1) return;
    playSound('pop');
    _rulesSlideIdx = (_rulesSlideIdx + delta + _rulesSlides.length) % _rulesSlides.length;
    renderActiveRulesSlide(delta > 0 ? 1 : -1);
}

export function selectRulesSlideIndex(idx) {
    if (idx === _rulesSlideIdx || idx < 0 || idx >= _rulesSlides.length) return;
    const dir = idx > _rulesSlideIdx ? 1 : -1;
    _rulesSlideIdx = idx;
    playSound('pop');
    renderActiveRulesSlide(dir);
}

function bindRulesGestures() {
    if (_rulesGestureBound) return;
    const picker = document.getElementById('rules-slide-picker');
    const modal = document.getElementById('rules-modal');
    if (!picker || !modal) return;
    _rulesGestureBound = true;

    let sy = null;
    picker.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) sy = e.touches[0].clientY;
    }, { passive: true });
    picker.addEventListener('touchend', (e) => {
        if (sy === null || !e.changedTouches || !e.changedTouches.length) return;
        const dy = e.changedTouches[0].clientY - sy;
        sy = null;
        if (Math.abs(dy) > 28) stepRulesSlide(dy < 0 ? 1 : -1);
    }, { passive: true });

    let wheelLock = false;
    picker.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) < 12) return;
        e.preventDefault();
        if (wheelLock) return;
        wheelLock = true;
        stepRulesSlide(e.deltaY > 0 ? 1 : -1);
        setTimeout(() => { wheelLock = false; }, 220);
    }, { passive: false });

    let bx = null, by = null;
    modal.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) {
            bx = e.touches[0].clientX;
            by = e.touches[0].clientY;
        }
    }, { passive: true });
    modal.addEventListener('touchend', (e) => {
        if (bx === null || !e.changedTouches || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - bx;
        const dy = e.changedTouches[0].clientY - by;
        bx = null;
        by = null;
        if (dx > 55 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            playSound('pop');
            modal.classList.add('hidden');
        }
    }, { passive: true });
}

export function showRules() {
    const titleEl = document.getElementById('rules-modal-title');
    const subEl = document.getElementById('rules-modal-subtitle');
    const gameId = (AppNav.activeSection && AppNav.activeSection !== 'hub' && GAME_TUTORIALS[AppNav.activeSection])
        ? AppNav.activeSection
        : 'tris';
    const tut = GAME_TUTORIALS[gameId] || GAME_TUTORIALS.tris;
    const meta = GAME_CATALOG[gameId] || GAME_CATALOG.tris;

    setMenuBackgroundLogo('rules-menu-bg-logo', gameId);
    if (titleEl) titleEl.textContent = meta.short;
    if (subEl) {
        const m = (tut.title || '').match(/\(([^)]+)\)/);
        subEl.textContent = m ? `(${m[1]})` : '';
        subEl.classList.toggle('hidden', !m);
    }

    _rulesSlides = [
        { tag: 'Obiettivo', heading: '', body: tut.goal, color: '#22d3ee', accent: 'rgba(34, 211, 238, 0.5)', glow: 'rgba(34, 211, 238, 0.38)' },
        ...tut.steps.map((s, idx) => ({
            tag: `Passo ${idx + 1} di ${tut.steps.length}`,
            heading: s.title,
            body: s.text,
            color: '#a5b4fc',
            accent: 'rgba(129, 140, 248, 0.5)',
            glow: 'rgba(99, 102, 241, 0.38)'
        })),
        { tag: 'Consiglio Tattico', heading: '', body: tut.tip, color: '#fbbf24', accent: 'rgba(251, 191, 36, 0.5)', glow: 'rgba(251, 191, 36, 0.38)' }
    ];
    _rulesSlideIdx = 0;
    bindRulesGestures();
    renderActiveRulesSlide(0);

    const mm = document.getElementById('missions-modal');
    if (mm) mm.classList.add('hidden');
    const modal = document.getElementById('rules-modal');
    if (modal) modal.classList.remove('hidden');
    refreshIcons();
}

export function showSettings() {
    updateAudioUI();
    updateLoginUI();
    const mm = document.getElementById('missions-modal');
    if (mm) mm.classList.add('hidden');
    const modal = document.getElementById('settings-modal');
    if (modal) { modal.classList.remove('hidden'); modal.scrollTop = 0; }
    refreshIcons();
}

export function saveNicknameFromSettings() {
    const inp = document.getElementById('nickname-input');
    if (!inp) return;
    setPlayerNickname(inp.value);
    updateLoginUI();
    updateHubStatsUI();
    playSound('win-small');
    const fbEl = document.getElementById('nickname-saved-msg');
    if (fbEl) {
        fbEl.classList.remove('hidden', 'ua-pulse-confirm');
        void fbEl.offsetWidth;
        fbEl.classList.add('ua-pulse-confirm');
        setTimeout(() => fbEl.classList.add('hidden'), 1800);
    }
}

// =========================================================================
// CONFIRM EXIT (PREVENTS ACCIDENTAL LOSS OF ACTIVE MATCH)
// =========================================================================
export function confirmLeaveGame(onConfirm, message = 'Vuoi davvero uscire dalla partita in corso?') {
    if (!isMatchInProgress()) {
        onConfirm();
        return;
    }
    const isOnline = (AppNav.activeSection === 'tris' && GameState.mode === 'online') || (AppNav.activeSection !== 'tris' && ArcadeState.mode === 'online');
    _pendingExitCallback = () => {
        if (isOnline) clearActiveOnlineRoom();
        if (onConfirm) onConfirm();
    };
    const msgEl = document.getElementById('confirm-exit-msg');
    if (msgEl) {
        msgEl.textContent = isOnline
            ? 'Sei in una partita Multiplayer Online. Uscendo abbandonerai la stanza corrente.'
            : `${message} (Se in locale/singolo, i progressi vengono salvati automaticamente.)`;
    }
    const modal = document.getElementById('confirm-exit-modal');
    if (modal) modal.classList.remove('hidden');
    refreshIcons();
}

export function confirmExitAction() {
    const modal = document.getElementById('confirm-exit-modal');
    if (modal) modal.classList.add('hidden');
    const cb = _pendingExitCallback;
    _pendingExitCallback = null;
    if (cb) cb();
}

export function cancelExitAction() {
    const modal = document.getElementById('confirm-exit-modal');
    if (modal) modal.classList.add('hidden');
    _pendingExitCallback = null;
    armMobileBackGuard();
}

export function confirmExitApp(onConfirm) {
    _pendingExitCallback = () => {
        if (onConfirm) onConfirm();
    };
    const msgEl = document.getElementById('confirm-exit-msg');
    if (msgEl) {
        msgEl.textContent = 'Vuoi davvero chiudere Ultimate Arcade?';
    }
    const modal = document.getElementById('confirm-exit-modal');
    if (modal) modal.classList.remove('hidden');
    refreshIcons();
}

// =========================================================================
// HUB & UNIFIED MAIN MENU
// =========================================================================
export function updateHubStatsUI() {
    if (AppNav.activeSection && AppNav.activeSection !== 'hub') {
        const gElo = getGameElo(AppNav.activeSection);
        const rank = getEloRank(gElo);
        const badge = document.getElementById('main-menu-rank-badge');
        if (badge) {
            badge.textContent = gElo > 0 ? `${rank.name} • ${gElo} ELO` : 'Non classificato';
            badge.style.color = rank.color;
            badge.style.backgroundColor = rank.bg;
            badge.style.borderColor = rank.border;
        }
    }
}

export function renderHubCatalogGrid() {
    const grid = document.getElementById('hub-launcher-grid');
    if (!grid) return;

    const existingIds = Array.from(grid.querySelectorAll('.hub-app-tile')).map(el => el.dataset.gameId);
    const needsRebuild = existingIds.length !== ALL_GAME_IDS.length || existingIds.some((id, idx) => id !== ALL_GAME_IDS[idx]);

    if (needsRebuild) {
        grid.innerHTML = '';
        ALL_GAME_IDS.forEach(gId => {
            const meta = GAME_CATALOG[gId];
            if (!meta) return;
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'hub-app-tile';
            tile.dataset.gameId = gId;
            tile.onpointerdown = () => { ensureGameLoaded(gId).catch(() => {}); };
            tile.onclick = () => openGameMenu(gId);

            const iconWrap = document.createElement('div');
            iconWrap.className = `hub-icon-box ${meta.iconClass || 'hub-icon-tris'}`;
            iconWrap.innerHTML = getGameIconHTML(gId);

            const label = document.createElement('span');
            label.className = 'hub-app-label';
            label.textContent = meta.short || meta.title;

            tile.appendChild(iconWrap);
            tile.appendChild(label);
            grid.appendChild(tile);
        });
    }

    grid.querySelectorAll('.hub-app-tile').forEach(tile => {
        const gId = tile.dataset.gameId || '';
        let favPin = tile.querySelector('.hub-fav-pin');
        if (isFavoriteGame(gId)) {
            if (!favPin) {
                favPin = document.createElement('span');
                favPin.className = 'hub-fav-pin';
                favPin.textContent = '★';
                tile.appendChild(favPin);
            }
        } else if (favPin) {
            favPin.remove();
        }
    });
}

let _craftBound = false;
function bindVelocityTilt(sliderId, labelId) {
    const slider = document.getElementById(sliderId);
    const label = document.getElementById(labelId);
    if (!slider || !label || slider.dataset.velBound) return;
    slider.dataset.velBound = '1';
    label.classList.add('ua-vel-label');
    let lastVal = Number(slider.value) || 0;
    let lastTime = performance.now();
    let resetTimer = null;

    slider.addEventListener('input', () => {
        const now = performance.now();
        const cur = Number(slider.value) || 0;
        const dt = Math.max(8, now - lastTime);
        const vel = ((cur - lastVal) / dt) * 18;
        const tilt = Math.max(-14, Math.min(14, vel));
        label.style.transform = `rotate(${tilt.toFixed(1)}deg) scale(1.08)`;
        lastVal = cur;
        lastTime = now;
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
            label.style.transform = 'rotate(0deg) scale(1)';
        }, 120);
    });
}

function bindMagneticHero() {
    if (_craftBound || typeof window === 'undefined') return;
    _craftBound = true;
    bindVelocityTilt('audio-volume-slider', 'audio-volume-label');
    bindVelocityTilt('pc-diff-slider', 'pc-diff-label');
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const hero = document.getElementById('main-mode-hero');
    if (!hero) return;
    hero.addEventListener('mousemove', (e) => {
        const rect = hero.getBoundingClientRect();
        const dx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 10;
        const dy = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 8;
        hero.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    hero.addEventListener('mouseleave', () => {
        hero.style.transform = '';
    });
}

export function initHubControls() {
    renderHubCatalogGrid();
    bindMagneticHero();
}

export function updateMainMenuFavBtn(gameId) {
    const btn = document.getElementById('main-menu-fav-btn');
    if (!btn) return;
    const fav = isFavoriteGame(gameId);
    btn.textContent = fav ? '★' : '☆';
    btn.style.color = fav ? '#fbbf24' : '';
    btn.style.borderColor = fav ? 'rgba(251, 191, 36, 0.65)' : '';
    btn.style.backgroundColor = fav ? 'rgba(251, 191, 36, 0.16)' : '';
    btn.title = fav ? 'Rimuovi dai Preferiti' : 'Aggiungi ai Preferiti';
}

export function toggleCurrentGameFavorite() {
    const gId = AppNav.activeSection;
    if (!gId || gId === 'hub') return;
    const added = toggleFavoriteGame(gId);
    playSound(added ? 'win-small' : 'pop');
    triggerVibe(12);
    updateMainMenuFavBtn(gId);
    const favBtn = document.getElementById('main-menu-fav-btn');
    if (favBtn) {
        favBtn.classList.remove('ua-liquid-fav', 'ua-icon-morph');
        void favBtn.offsetWidth;
        favBtn.classList.add(added ? 'ua-liquid-fav' : 'ua-icon-morph');
    }
    initHubControls();
    filterHubGames();
}

export function setHubFilter() {
    filterHubGames();
}

export function clearHubSearch() {
    const qEl = document.getElementById('hub-search-input');
    if (qEl) qEl.value = '';
    playSound('pop');
    filterHubGames();
}

const CLASSIC_GAME_ALIASES = {
    tris: 'tris nel tris ultimate tic tac toe super tris macro tris griglia',
    connect4: 'forza 4 forza quattro connect 4 connect four drop 4 gettoni',
    gomoku: 'gomoku cinque in fila 5 in fila filetta vectra tris 10x10',
    checkers: 'dama dama italiana dama inglese checkers draughts pulse pedine',
    othello: 'othello reversi flip dischi bianco nero angoli',
    battleship: 'battaglia navale battleship navi flotta affonda sonar radar',
    game2048: '2048 core fusione numeri swipe',
    memory: 'memory memoria coppie carte uguali synapse',
    chess: 'scacchi chess re regina torre alfiere cavallo scacco matto',
    quoridor: 'quoridor muri labirinto corridor barriere',
    backgammon: 'backgammon tavola reale triktrak tric trac dadi',
    mancala: 'mancala kalah awale oware semi buche',
    briscola: 'briscola carte italiane napoletane 40 carte',
    scopa: 'scopa scopone carte italiane settebello primiera',
    uno: 'uno carte colorate +4 +2 jolly',
    blackjack: 'blackjack black jack 21 ventuno banco carte',
    yahtzee: 'yahtzee yatzy yam dadi poker di dadi generico',
    domino: 'domino tessere all fives doppio sei',
    dots: 'punti e linee dots and boxes dots & boxes scatole quadrati',
    mastermind: 'mastermind codice segreto pioli colori deduzione',
    quarto: 'quarto pezzi legno 4 caratteristiche',
    sudoku: 'sudoku numeri 9x9 griglia logica',
    matrixkiller: 'matrix killer killer sudoku sum sudoku gabbie kenken',
    crown: 'crown crowns queens regine star battle n regine',
    hexon: 'hex hexon esagoni connessione',
    lexis: 'lexis wordle parola del giorno parole 5 lettere impiccato',
    tetrix: 'tetris tetrix blocchi mattoncini caduta arcade',
    viper: 'snake viper serpente mela verme arcade',
    spark: 'flappy bird flappy spark uccello vola tubi arcade',
    breaker: 'breakout arkanoid brick breaker mattoni pallina racchetta arcade',
    trio: 'tressette tresette trio carte italiane 40 carte obbligo seme',
    clon: 'solitario klondike clon carte francesi 52 carte mazzo',
    mill: 'mulino filetto nine mens morris tria mill pedine tris 24 nodi',
    mines: 'campo minato minesweeper prato fiorito mines bombe mine bandiere'
};

function normalizeSearchText(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

export function filterHubGames() {
    const grid = document.getElementById('hub-launcher-grid');
    if (!grid) return;
    const qEl = document.getElementById('hub-search-input');
    const rawQ = (qEl ? qEl.value : '').trim();
    const q = normalizeSearchText(rawQ);
    const clrBtn = document.getElementById('hub-search-clear');
    if (clrBtn) clrBtn.classList.toggle('hidden', rawQ.length === 0);

    const tiles = Array.from(grid.querySelectorAll('.hub-app-tile'));
    let visible = 0;

    tiles.forEach(tile => {
        const gId = tile.dataset.gameId || '';
        const meta = GAME_CATALOG[gId];
        const aliasStr = CLASSIC_GAME_ALIASES[gId] || '';
        const haystack = normalizeSearchText(`${gId} ${meta ? `${meta.title} ${meta.short} ${meta.desc || ''}` : tile.textContent} ${aliasStr}`);
        const tokens = q ? q.split(' ').filter(Boolean) : [];
        const show = !q || tokens.every(tok => haystack.includes(tok));
        tile.style.display = show ? '' : 'none';
        if (show) {
            visible++;
            tile.style.order = isFavoriteGame(gId) ? '-1' : '0';
        }
    });
    const emptyMsg = document.getElementById('hub-empty-msg');
    if (emptyMsg) emptyMsg.classList.toggle('hidden', visible > 0);
}

export function updateHubMissionsBadge() {
    const items = getDailyMissions();
    const doneCount = items.filter(m => m.done).length;
    const btn = document.getElementById('hub-missions-btn');
    if (btn) btn.title = `Missioni Giornaliere (${doneCount}/${items.length})`;
}

export function showMissionsModal() {
    playSound('pop');
    const items = getDailyMissions();
    const doneCount = items.filter(m => m.done).length;
    const sub = document.getElementById('missions-progress-sub');
    if (sub) sub.textContent = `Completate oggi: ${doneCount}/${items.length} • Si rinnovano ogni giorno!`;
    const list = document.getElementById('missions-list');
    if (list) {
        list.innerHTML = items.map(m => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            return `
                <div class="p-3 rounded-xl border ${m.done ? 'border-emerald-500/50 bg-emerald-500/10' : 'bg-black/20'}" style="${m.done ? '' : 'border-color: var(--border-color);'}">
                    <div class="flex items-center justify-between gap-2 mb-1">
                        <span class="text-xs font-extrabold ${m.done ? 'text-emerald-400' : ''}">${m.done ? '✅ ' : '🎯 '}${m.title}</span>
                        <span class="text-[11px] font-mono font-bold ${m.done ? 'text-emerald-400' : 'text-amber-400'}">${m.progress}/${m.target}</span>
                    </div>
                    <p class="text-[11px] opacity-80 mb-2">${m.desc}</p>
                    <div class="w-full h-1.5 rounded-full overflow-hidden" style="background-color: var(--bg-body);">
                        <div class="h-full ${m.done ? 'bg-emerald-500' : 'bg-amber-500'} transition-all" style="width:${pct}%"></div>
                    </div>
                    ${(!m.done && m.gameId) ? `<button type="button" onclick="document.getElementById('missions-modal').classList.add('hidden');openGameMenu('${m.gameId}')" class="mt-2 px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold active:scale-95">Vai al gioco →</button>` : ''}
                </div>
            `;
        }).join('');
    }
    const modal = document.getElementById('missions-modal');
    if (modal) modal.classList.remove('hidden');
    refreshIcons();
}

export function showHubMenu(skipConfirm = false) {
    if (!skipConfirm && isMatchInProgress()) {
        return confirmLeaveGame(() => showHubMenu(true), 'Vuoi tornare alla Sala Giochi?');
    }
    stopAllActiveGames();
    AppNav.activeSection = 'hub';
    const titleEl = document.getElementById('app-main-title');
    if (titleEl) titleEl.textContent = 'Ultimate Arcade';
    document.title = 'Ultimate Arcade';
    const statusEl = document.getElementById('game-status-text');
    if (statusEl) statusEl.textContent = 'Scegli un gioco dalla Sala Giochi.';
    hideAllMenus();
    updateHubStatsUI();
    initHubControls();
    filterHubGames();
    updateHubMissionsBadge();
    const hub = document.getElementById('hub-menu');
    if (hub) hub.classList.remove('hidden');
    refreshIcons();
}

export function openGameMenu(gameId) {
    playSound('pop');
    armMobileBackGuard();
    const g = gameId || 'tris';
    AppNav.activeSection = g;
    recordRecentGame(g);
    showMainMenu(true);
    return ensureGameLoaded(g).then(() => {
        if (AppNav.activeSection === g) populateMainMenuForGame(g);
    }).catch(() => {
        showAlert('Gioco non disponibile offline', 'Connettiti una volta a Internet per salvare questo gioco nella cache offline.');
    });
}

let _mainModeIdx = 0;
let _mainModesList = [];
let _mainModeGestureBound = false;
let _swipeBackBound = false;

function bindSwipeBackMenus() {
    if (_swipeBackBound) return;
    _swipeBackBound = true;
    const routes = [
        { id: 'main-menu', back: () => showHubMenu() },
        { id: 'pc-menu', back: () => showMainMenu() },
        { id: 'online-menu', back: () => showMainMenu() },
        { id: 'online-room-menu', back: () => AppCallbacks.showOnlineMenu && AppCallbacks.showOnlineMenu() },
        { id: 'campaign-menu', back: () => showMainMenu() },
        { id: 'campaign-briefing-modal', back: () => AppCallbacks.backToCampaignFromBriefing && AppCallbacks.backToCampaignFromBriefing() }
    ];
    routes.forEach(({ id, back }) => {
        const el = document.getElementById(id);
        if (!el) return;
        let sx = null, sy = null, blocked = false;
        el.addEventListener('touchstart', (e) => {
            if (!e.touches || e.touches.length !== 1) return;
            blocked = !!e.target.closest('input[type="range"], input[type="text"]');
            sx = e.touches[0].clientX;
            sy = e.touches[0].clientY;
        }, { passive: true });
        el.addEventListener('touchend', (e) => {
            if (blocked || sx === null || !e.changedTouches || !e.changedTouches.length) return;
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            sx = null;
            sy = null;
            if (dx > 55 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                playSound('pop');
                back();
            }
        }, { passive: true });
    });
}

export function setMenuBackgroundLogo(elId, gameId) {
    const el = document.getElementById(elId);
    if (el) el.innerHTML = getGameIconHTML(gameId || AppNav.activeSection || 'tris');
}

function bindMainModeGestures() {
    if (_mainModeGestureBound) return;
    const stage = document.getElementById('main-mode-picker');
    if (!stage) return;
    _mainModeGestureBound = true;

    let touchStartY = null;
    stage.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) touchStartY = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
        if (touchStartY === null || !e.changedTouches || !e.changedTouches.length) return;
        const dy = e.changedTouches[0].clientY - touchStartY;
        touchStartY = null;
        if (Math.abs(dy) > 28) stepMainMode(dy < 0 ? 1 : -1);
    }, { passive: true });

    let wheelLock = false;
    stage.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) < 12) return;
        e.preventDefault();
        if (wheelLock) return;
        wheelLock = true;
        stepMainMode(e.deltaY > 0 ? 1 : -1);
        setTimeout(() => { wheelLock = false; }, 220);
    }, { passive: false });

    document.addEventListener('click', (e) => {
        const pop = document.getElementById('main-menu-gear-popover');
        const btn = document.getElementById('main-menu-gear-btn');
        if (pop && !pop.classList.contains('hidden') && !pop.contains(e.target) && (!btn || !btn.contains(e.target))) {
            pop.classList.add('hidden');
        }
    });
}

function renderActiveMainMode(dir = 0) {
    if (!_mainModesList.length) return;
    if (_mainModeIdx >= _mainModesList.length) _mainModeIdx = 0;
    const mode = _mainModesList[_mainModeIdx];

    const btn = document.getElementById('main-mode-active-btn');
    const iconEl = document.getElementById('main-mode-icon');
    const labelEl = document.getElementById('main-mode-label');
    const badgeEl = document.getElementById('main-mode-badge');
    const dotsEl = document.getElementById('main-mode-dots');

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
    if (badgeEl) {
        if (mode.badge) {
            badgeEl.textContent = mode.badge;
            badgeEl.style.color = mode.color;
            badgeEl.classList.remove('hidden');
        } else {
            badgeEl.classList.add('hidden');
        }
    }
    if (dotsEl) {
        dotsEl.innerHTML = _mainModesList.map((m, i) =>
            `<button type="button" onclick="selectMainModeIndex(${i})" class="mode-dot ${i === _mainModeIdx ? 'active' : ''}" aria-label="${m.label}"></button>`
        ).join('');
        dotsEl.classList.toggle('hidden', _mainModesList.length <= 1);
    }
    refreshIcons();
}

export function stepMainMode(delta) {
    if (_mainModesList.length <= 1) return;
    playSound('pop');
    _mainModeIdx = (_mainModeIdx + delta + _mainModesList.length) % _mainModesList.length;
    renderActiveMainMode(delta > 0 ? 1 : -1);
}

export function selectMainModeIndex(idx) {
    if (idx === _mainModeIdx || idx < 0 || idx >= _mainModesList.length) return;
    const dir = idx > _mainModeIdx ? 1 : -1;
    _mainModeIdx = idx;
    playSound('pop');
    renderActiveMainMode(dir);
}

export function launchSelectedMainMode() {
    const mode = _mainModesList[_mainModeIdx];
    if (!mode) return;
    playSound('pop');
    if (mode.id === 'bot' && AppCallbacks.showPcMenu) AppCallbacks.showPcMenu();
    else if (mode.id === 'solo' && AppCallbacks.startPcGame) AppCallbacks.startPcGame();
    else if (mode.id === 'human' && AppCallbacks.startLocalGame) AppCallbacks.startLocalGame();
    else if (mode.id === 'online' && AppCallbacks.showOnlineMenu) AppCallbacks.showOnlineMenu();
}

export function toggleMainGearMenu(e) {
    if (e) e.stopPropagation();
    const pop = document.getElementById('main-menu-gear-popover');
    if (!pop) return;
    playSound('pop');
    pop.classList.toggle('hidden');
    refreshIcons();
}

export function closeMainGearMenu() {
    const pop = document.getElementById('main-menu-gear-popover');
    if (pop) pop.classList.add('hidden');
}

export function triggerGameLaunchAnim() {
    ['game-ui', 'arcade-ui'].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.remove('game-launch-anim');
        void el.offsetWidth;
        el.classList.add('game-launch-anim');
    });
}

export function populateMainMenuForGame(gameId) {
    const meta = GAME_CATALOG[gameId] || GAME_CATALOG.tris;
    const isPureSolo = !!meta.isPureSolo;

    setMenuBackgroundLogo('main-menu-bg-logo', gameId);
    const titleEl = document.getElementById('main-menu-title');
    if (titleEl) titleEl.textContent = meta.title;
    updateMainMenuFavBtn(gameId);

    const rankWrap = document.getElementById('main-menu-rank-wrap');
    if (rankWrap) rankWrap.classList.toggle('hidden', isPureSolo);
    const gElo = getGameElo(gameId);
    const gRank = getEloRank(gElo);
    const rankBadge = document.getElementById('main-menu-rank-badge');
    if (rankBadge) {
        rankBadge.textContent = gElo > 0 ? `${gRank.name} • ${gElo} ELO` : 'Non classificato';
        rankBadge.style.color = gRank.color;
        rankBadge.style.backgroundColor = gRank.bg;
        rankBadge.style.borderColor = gRank.border;
    }

    const lbBtn = document.getElementById('btn-leaderboard-main');
    if (lbBtn) lbBtn.classList.toggle('hidden', isPureSolo);

    const soloDiffWrap = document.getElementById('main-solo-diff-wrap');
    const showDiff = isPureSolo && !meta.hideSoloDiff;
    if (soloDiffWrap) soloDiffWrap.classList.toggle('hidden', !showDiff);
    if (showDiff && AppCallbacks.onPcDiffSliderInput) {
        const checked = document.querySelector('input[name="pc-diff"]:checked');
        const map = { easy: 0, medium: 1, hard: 2, extreme: 3 };
        AppCallbacks.onPcDiffSliderInput(map[checked ? checked.value : 'hard'] ?? 2);
    }

    const levelBtn = document.getElementById('main-levels-btn');
    if (levelBtn) {
        const showLevels = isPureSolo && !!meta.hasLevels;
        levelBtn.classList.toggle('hidden', !showLevels);
        if (showLevels) syncMainLevelButton(gameId);
    }

    const prevModeId = _mainModesList[_mainModeIdx]?.id;
    _mainModesList = isPureSolo
        ? [
            { id: 'solo', label: 'GIOCA', icon: 'play', color: '#22d3ee', accent: 'rgba(34, 211, 238, 0.55)', iconBg: 'rgba(34, 211, 238, 0.16)', glow: 'rgba(34, 211, 238, 0.45)' }
        ]
        : [
            { id: 'bot', label: 'VS BOT', icon: 'cpu', color: '#e879f9', accent: 'rgba(217, 70, 239, 0.5)', iconBg: 'rgba(217, 70, 239, 0.16)', glow: 'rgba(217, 70, 239, 0.4)' },
            { id: 'human', label: 'VS UMANO', icon: 'users', color: '#22d3ee', accent: 'rgba(34, 211, 238, 0.5)', iconBg: 'rgba(34, 211, 238, 0.16)', glow: 'rgba(34, 211, 238, 0.4)' },
            { id: 'online', label: 'ONLINE', icon: 'globe', color: '#fbbf24', accent: 'rgba(251, 191, 36, 0.5)', iconBg: 'rgba(251, 191, 36, 0.16)', glow: 'rgba(251, 191, 36, 0.4)' }
        ];

    const restoredIdx = prevModeId ? _mainModesList.findIndex((m) => m.id === prevModeId) : 0;
    _mainModeIdx = restoredIdx >= 0 ? restoredIdx : 0;
    bindMainModeGestures();
    bindSwipeBackMenus();
    closeMainGearMenu();
    renderActiveMainMode(0);

    // Auto-save Resume Banner (ignora vecchi salvataggi Storia)
    const resumeBanner = document.getElementById('main-resume-banner');
    let saved = loadLocalSession(gameId);
    if (saved && (saved.mode === 'campaign' || saved.subMode === 'campaign')) {
        clearLocalSession(gameId);
        saved = null;
    }
    if (resumeBanner) {
        if (saved) {
            resumeBanner.classList.remove('hidden');
            const sub = document.getElementById('main-resume-sub');
            if (sub) sub.textContent = saved.label || 'Partita salvata pronta da riprendere';
        } else {
            resumeBanner.classList.add('hidden');
        }
    }
}

export function syncMainLevelButton(gameId) {
    const unlocked = Math.max(1, appStats.arcade?.[gameId]?.level || 1);
    if (!ArcadeState.selectedLevel || ArcadeState.selectedLevel > unlocked || ArcadeState._levelPickerGame !== gameId) {
        ArcadeState.selectedLevel = unlocked;
        ArcadeState._levelPickerGame = gameId;
    }
    const lbl = document.getElementById('main-levels-btn-label');
    if (lbl) lbl.textContent = `LIVELLI • Liv. ${ArcadeState.selectedLevel}`;
}

export function openLevelsModal() {
    const g = AppNav.activeSection;
    playSound('pop');
    renderMainLevelPicker(g);
    const m = document.getElementById('level-select-modal');
    if (m) m.classList.remove('hidden');
    refreshIcons();
}

export function closeLevelsModal() {
    playSound('pop');
    const m = document.getElementById('level-select-modal');
    if (m) m.classList.add('hidden');
}

export function renderMainLevelPicker(gameId) {
    const unlocked = Math.max(1, appStats.arcade?.[gameId]?.level || 1);
    syncMainLevelButton(gameId);
    const sub = document.getElementById('level-modal-sub');
    if (sub) sub.textContent = `Sbloccati: ${unlocked}`;
    const grid = document.getElementById('main-level-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const totalShow = unlocked + 1;
    const starsMap = appStats.arcade?.[gameId]?.stars || {};
    for (let lv = 1; lv <= totalShow; lv++) {
        const locked = lv > unlocked;
        const active = lv === ArcadeState.selectedLevel;
        const earned = starsMap[lv] || 0;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = locked;
        btn.className = `py-2.5 rounded-xl text-sm font-extrabold border transition-all flex flex-col items-center justify-center leading-tight ${
            locked
                ? 'bg-black/20 border-white/10 text-slate-500 opacity-55 cursor-not-allowed'
                : active
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-sm shadow-cyan-500/30'
                    : 'bg-black/30 border-white/15 text-slate-200 hover:border-cyan-400/50 active:scale-95'
        }`;
        if (locked) {
            btn.textContent = `🔒 ${lv}`;
        } else {
            btn.innerHTML = `<span>${lv}</span>${earned > 0 ? `<span class="text-[10px] text-amber-400 tracking-tighter mt-0.5">${'★'.repeat(earned)}</span>` : ''}`;
        }
        if (!locked) {
            btn.onclick = () => selectSoloLevel(lv);
        }
        grid.appendChild(btn);
    }
}

export function selectSoloLevel(lv) {
    const g = AppNav.activeSection;
    const unlocked = Math.max(1, appStats.arcade?.[g]?.level || 1);
    ArcadeState.selectedLevel = Math.max(1, Math.min(unlocked, lv));
    ArcadeState._levelPickerGame = g;
    playSound('pop');
    syncMainLevelButton(g);
    closeLevelsModal();
}

export function discardSavedGame() {
    clearLocalSession(AppNav.activeSection);
    const resumeBanner = document.getElementById('main-resume-banner');
    if (resumeBanner) resumeBanner.classList.add('hidden');
    playSound('pop');
}

export function showMainMenu(skipConfirm = false) {
    if (!skipConfirm && isMatchInProgress()) {
        return confirmLeaveGame(() => showMainMenu(true), 'Vuoi tornare al Menu del Gioco?');
    }
    stopAllActiveGames();
    if (!AppNav.activeSection || AppNav.activeSection === 'hub') AppNav.activeSection = 'tris';
    const meta = GAME_CATALOG[AppNav.activeSection] || GAME_CATALOG.tris;
    const titleEl = document.getElementById('app-main-title');
    if (titleEl) titleEl.textContent = meta.title;
    const statusEl = document.getElementById('game-status-text');
    if (statusEl) statusEl.textContent = 'Seleziona una modalità per iniziare.';
    populateMainMenuForGame(AppNav.activeSection);
    hideAllMenus();
    const mm = document.getElementById('main-menu');
    if (mm) mm.classList.remove('hidden');
    refreshIcons();
}

export function handleMenuBtn() {
    if (AppNav.activeSection === 'hub') showHubMenu();
    else showMainMenu();
}

export function handleGameOverMenuBtn() {
    if (AppNav.activeSection === 'hub') showHubMenu(true);
    else showMainMenu(true);
}

export function inspectFinalBoard() {
    playSound('pop');
    const gm = document.getElementById('game-over-modal');
    if (gm) gm.classList.add('hidden');
    const bar = document.getElementById('board-review-bar');
    if (bar) bar.classList.remove('hidden');
    refreshIcons();
}

export function reopenGameOverModal() {
    playSound('pop');
    const bar = document.getElementById('board-review-bar');
    if (bar) bar.classList.add('hidden');
    const gm = document.getElementById('game-over-modal');
    if (gm) gm.classList.remove('hidden');
    refreshIcons();
}

export function returnFromSubModal() {
    if (AppNav.lastMenuOrigin === 'hub') showHubMenu(true);
    else showMainMenu(true);
}

export function handleGlobalUndo() {
    const g = AppNav.activeSection === 'tris' ? 'tris' : ArcadeState.currentGame;
    const run = () => {
        if (AppNav.activeSection === 'tris' && AppCallbacks.trisUndo) AppCallbacks.trisUndo();
        else {
            const engine = getGame(ArcadeState.currentGame);
            if (engine && engine.undo) engine.undo();
        }
    };
    if (!g || isGameModuleLoaded(g)) return run();
    return ensureGameLoaded(g).then(run);
}

// =========================================================================
// STATS & ACHIEVEMENTS MODALS
// =========================================================================
export function showStatsModal() {
    const origin = AppNav.activeSection === 'hub' ? 'hub' : AppNav.activeSection;
    AppNav.lastMenuOrigin = origin;
    hideAllMenus();

    const setS = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const trisPuzTotal = AppCallbacks.getTrisPuzzleCount ? AppCallbacks.getTrisPuzzleCount() : 10;

    const eloRow = document.getElementById('stat-elo-row');
    const gameElo = origin === 'hub' ? 0 : getGameElo(origin);
    const rank = getEloRank(gameElo);
    const fmtElo = (g) => {
        const v = getGameElo(g);
        return v > 0 ? `${v} ELO` : 'N/C';
    };

    setS('stat-elo', gameElo > 0 ? gameElo : '—');
    const rankEl = document.getElementById('stat-rank-pill');
    if (rankEl) {
        rankEl.textContent = rank.name;
        rankEl.style.color = rank.color;
        rankEl.style.backgroundColor = rank.bg;
        rankEl.style.borderColor = rank.border;
    }

    const modesRow = document.getElementById('stat-tris-modes-row');
    const storyRow = document.getElementById('stats-story-row');
    const allGamesCard = document.getElementById('stats-all-games-card');
    const summaryCard = document.getElementById('stats-summary-card');
    const primaryLbl = document.getElementById('stats-primary-label');
    const fmtDur = (sec) => {
        const s = Math.max(0, Math.round(sec || 0));
        if (s >= 3600) return `${Math.floor(s / 3600)}h${Math.floor((s % 3600) / 60)}m`;
        if (s >= 60) return `${Math.floor(s / 60)}m`;
        return `${s}s`;
    };
    setS('stat-local', appStats.played.local || 0);
    setS('stat-pc', appStats.played.pc || 0);
    setS('stat-online', appStats.played.online || 0);

    if (storyRow) storyRow.classList.add('hidden');
    if (primaryLbl) primaryLbl.classList.toggle('hidden', origin !== 'hub');
    if (origin === 'hub') {
        if (summaryCard) summaryCard.classList.remove('hidden');
        if (eloRow) eloRow.classList.add('hidden');
        if (allGamesCard) allGamesCard.classList.remove('hidden');
        setS('stats-modal-title', 'Statistiche Globali');
        setS('stats-primary-label', `ULTIMATE ARCADE • ${getPlayerName(fb.currentUser)}`);
        const totPuz = (appStats.puzzlesSolved ? appStats.puzzlesSolved.length : 0) + ALL_ARCADE_GAMES.reduce((acc, k) => acc + (appStats.arcade[k].puzzlesSolved ? appStats.arcade[k].puzzlesSolved.length : 0), 0);
        const totPuzMax = trisPuzTotal + ALL_ARCADE_GAMES.length * 6;
        const totW = (appStats.results.wins || 0) + ALL_ARCADE_GAMES.reduce((acc, k) => acc + (appStats.arcade[k].wins || 0), 0);
        const totL = (appStats.results.losses || 0) + ALL_ARCADE_GAMES.reduce((acc, k) => acc + (appStats.arcade[k].losses || 0), 0);
        const totD = (appStats.results.draws || 0) + ALL_ARCADE_GAMES.reduce((acc, k) => acc + (appStats.arcade[k].draws || 0), 0);
        const totPlayed = (appStats.played.local || 0) + (appStats.played.pc || 0) + (appStats.played.online || 0)
            + ALL_ARCADE_GAMES.reduce((acc, k) => acc + (appStats.arcade[k].played || 0), 0);
        const wr = totPlayed > 0 ? Math.round((totW / totPlayed) * 100) : 0;
        const totTime = ALL_ARCADE_GAMES.reduce((acc, k) => acc + (appStats.arcade[k].totalTimeSec || 0), 0);
        setS('stat-puzzles', `${totPuz}/${totPuzMax}`);
        setS('stat-box-1-lbl', 'Vinte'); setS('stat-wins', totW);
        setS('stat-box-2-lbl', 'Perse'); setS('stat-losses', totL);
        setS('stat-box-3-lbl', 'Pari'); setS('stat-draws', totD);
        setS('stat-ext-1-lbl', 'Partite'); setS('stat-ext-1-val', totPlayed);
        setS('stat-ext-2-lbl', 'Win Rate'); setS('stat-ext-2-val', `${wr}%`);
        setS('stat-ext-3-lbl', 'Tempo'); setS('stat-ext-3-val', fmtDur(totTime));
        if (modesRow) modesRow.classList.add('hidden');
    } else if (origin === 'tris') {
        if (summaryCard) summaryCard.classList.remove('hidden');
        if (eloRow) eloRow.classList.remove('hidden');
        if (allGamesCard) allGamesCard.classList.add('hidden');
        setS('stat-elo-label', 'ELO Tris²:');
        setS('stats-modal-title', 'Statistiche • Tris²');
        const tW = appStats.results.wins || 0;
        const tL = appStats.results.losses || 0;
        const tD = appStats.results.draws || 0;
        const tTot = Math.max(tW + tL + tD, (appStats.played.local || 0) + (appStats.played.pc || 0) + (appStats.played.online || 0));
        const tWr = tTot > 0 ? Math.round((tW / tTot) * 100) : 0;
        setS('stat-puzzles', `${appStats.puzzlesSolved ? appStats.puzzlesSolved.length : 0}/${trisPuzTotal}`);
        setS('stat-box-1-lbl', 'Vinte'); setS('stat-wins', tW);
        setS('stat-box-2-lbl', 'Perse'); setS('stat-losses', tL);
        setS('stat-box-3-lbl', 'Pari'); setS('stat-draws', tD);
        setS('stat-ext-1-lbl', 'Partite'); setS('stat-ext-1-val', tTot);
        setS('stat-ext-2-lbl', 'Win Rate'); setS('stat-ext-2-val', `${tWr}%`);
        setS('stat-ext-3-lbl', 'Online'); setS('stat-ext-3-val', appStats.played.online || 0);
        if (modesRow) modesRow.classList.remove('hidden');
    } else {
        const meta = GAME_CATALOG[origin];
        const st = appStats.arcade[origin] || {};
        const isPureSolo = !!meta?.isPureSolo;
        if (summaryCard) summaryCard.classList.toggle('hidden', isPureSolo);
        if (eloRow) eloRow.classList.toggle('hidden', isPureSolo);
        if (allGamesCard) allGamesCard.classList.add('hidden');
        setS('stat-elo-label', `ELO ${meta ? meta.short : origin}:`);
        setS('stats-modal-title', `Statistiche • ${meta ? meta.short : origin}`);
        setS('stat-puzzles', `${st.puzzlesSolved ? st.puzzlesSolved.length : 0}/6`);
        const gPlayed = st.played || 0;
        const gWins = st.wins || 0;
        const gWr = gPlayed > 0 ? Math.round((gWins / gPlayed) * 100) : 0;
        if (origin === 'game2048') {
            setS('stat-box-1-lbl', 'Record'); setS('stat-wins', st.bestScore || 0);
            setS('stat-box-2-lbl', 'Cella Max'); setS('stat-losses', st.maxTile || 0);
            setS('stat-box-3-lbl', 'Partite'); setS('stat-draws', gPlayed);
        } else if (origin === 'lexis') {
            setS('stat-box-1-lbl', 'Record Pt'); setS('stat-wins', st.bestScore || 0);
            setS('stat-box-2-lbl', 'Max Parole'); setS('stat-losses', st.bestWords || 0);
            setS('stat-box-3-lbl', 'Giocate'); setS('stat-draws', gPlayed);
        } else if (origin === 'viper') {
            setS('stat-box-1-lbl', 'Record Pt'); setS('stat-wins', st.bestScore || 0);
            setS('stat-box-2-lbl', 'Ritmo Max'); setS('stat-losses', st.bestTier || 1);
            setS('stat-box-3-lbl', 'Giocate'); setS('stat-draws', gPlayed);
        } else if (origin === 'tetrix') {
            setS('stat-box-1-lbl', 'Record Pt'); setS('stat-wins', st.bestScore || 0);
            setS('stat-box-2-lbl', 'Max Linee'); setS('stat-losses', st.bestLines || 0);
            setS('stat-box-3-lbl', 'Giocate'); setS('stat-draws', gPlayed);
        } else if (origin === 'clon') {
            setS('stat-box-1-lbl', 'Vinte'); setS('stat-wins', gWins);
            setS('stat-box-2-lbl', 'Min Mosse'); setS('stat-losses', st.bestMoves || '—');
            setS('stat-box-3-lbl', 'Record Pt'); setS('stat-draws', st.bestScore || 0);
        } else if (origin === 'mines') {
            setS('stat-box-1-lbl', 'Vinte'); setS('stat-wins', gWins);
            setS('stat-box-2-lbl', 'Best Tempo'); setS('stat-losses', st.bestTimeSec ? `${st.bestTimeSec}s` : '—');
            setS('stat-box-3-lbl', 'Giocate'); setS('stat-draws', gPlayed);
        } else if (meta?.hasLevels) {
            setS('stat-box-1-lbl', 'Livello'); setS('stat-wins', Math.max(1, st.level || 1));
            setS('stat-box-2-lbl', 'Record Pt'); setS('stat-losses', st.bestScore || 0);
            setS('stat-box-3-lbl', 'Giocate'); setS('stat-draws', gPlayed);
        } else {
            setS('stat-box-1-lbl', 'Vinte'); setS('stat-wins', gWins);
            setS('stat-box-2-lbl', 'Perse'); setS('stat-losses', st.losses || 0);
            setS('stat-box-3-lbl', 'Giocate'); setS('stat-draws', gPlayed);
        }
        setS('stat-ext-1-lbl', 'Win Rate'); setS('stat-ext-1-val', `${gWr}%`);
        setS('stat-ext-2-lbl', 'Serie Max'); setS('stat-ext-2-val', st.bestStreak || 0);
        setS('stat-ext-3-lbl', 'Tempo'); setS('stat-ext-3-val', fmtDur(st.totalTimeSec || 0));
        if (modesRow) modesRow.classList.add('hidden');
    }

    setS('stats-all-games-title', `Tutti i ${ALL_GAME_IDS.length} Giochi (Vinte • ELO)`);
    const allListEl = document.getElementById('stats-all-games-list');
    if (allListEl && origin === 'hub') {
        allListEl.replaceChildren();
        ALL_GAME_IDS.forEach(gId => {
            const meta = GAME_CATALOG[gId];
            if (!meta) return;
            const accent = meta.accent || '#22d3ee';
            let label = meta.title || meta.short || gId;
            let val = '';
            if (gId === 'tris') {
                val = `${appStats.results.wins || 0} • ${fmtElo('tris')}`;
            } else if (gId === 'game2048') {
                const st = appStats.arcade.game2048 || {};
                label = meta.short || meta.title;
                val = `Rec ${st.bestScore || 0} pt • Max ${st.maxTile || 0}`;
            } else if (meta.isPureSolo) {
                const st = appStats.arcade[gId] || {};
                label = meta.short || meta.title;
                if (gId === 'lexis') val = `Rec ${st.bestScore || 0} pt • ${st.bestWords || 0} par`;
                else if (gId === 'viper') val = `Rec ${st.bestScore || 0} pt • Ritmo ${st.bestTier || 1}`;
                else if (gId === 'tetrix') val = `Rec ${st.bestScore || 0} pt • ${st.bestLines || 0} linee`;
                else if (gId === 'clon') val = `${st.wins || 0} vinte • Rec ${st.bestScore || 0} pt`;
                else if (gId === 'mines') val = `${st.wins || 0} vinte${st.bestTimeSec ? ` • ${st.bestTimeSec}s` : ''}`;
                else if (meta.hasLevels) val = `Liv. ${Math.max(1, st.level || 1)} • Rec ${st.bestScore || 0} pt`;
                else val = `${st.wins || 0} vinte • ${st.played || 0} giocate`;
            } else {
                const st = appStats.arcade[gId] || {};
                label = meta.short || meta.title;
                val = `${st.wins || 0} • ${fmtElo(gId)}`;
            }
            const row = document.createElement('div');
            row.className = 'flex items-center justify-between gap-2 py-0.5 border-b last:border-b-0';
            row.style.borderColor = 'var(--border-color)';
            const lblEl = document.createElement('span');
            lblEl.className = 'font-semibold truncate';
            lblEl.textContent = `${label}:`;
            const valEl = document.createElement('strong');
            valEl.className = 'font-mono shrink-0';
            valEl.style.color = accent;
            valEl.textContent = val;
            row.append(lblEl, valEl);
            allListEl.appendChild(row);
        });
    }

    setS('stats-history-title', origin === 'hub' ? 'Ultime 10 Partite' : `Ultime Partite • ${GAME_CATALOG[origin]?.short || origin}`);
    const histEl = document.getElementById('stats-match-history');
    if (histEl) {
        const rawList = userExtras.matchHistory || [];
        const list = (origin === 'hub' ? rawList : rawList.filter(item => item.game === origin)).slice(0, 10);
        if (list.length === 0) {
            histEl.innerHTML = '<span class="opacity-60">Nessuna partita recente registrata.</span>';
        } else {
            histEl.innerHTML = list.map(item => {
                const gName = GAME_CATALOG[item.game]?.short || item.game;
                const resTag = item.result === 'W'
                    ? '<span class="text-emerald-400 font-extrabold">V</span>'
                    : (item.result === 'L' ? '<span class="text-red-400 font-extrabold">P</span>' : '<span class="text-amber-400 font-extrabold">N</span>');
                const dur = item.durationSec >= 60 ? `${Math.floor(item.durationSec / 60)}m${item.durationSec % 60}s` : `${item.durationSec}s`;
                const elo = item.eloDelta !== null && item.eloDelta !== 0
                    ? `<span class="font-mono ${item.eloDelta > 0 ? 'text-emerald-400' : 'text-red-400'}">${item.eloDelta > 0 ? '+' : ''}${item.eloDelta}</span>`
                    : '<span class="opacity-45">—</span>';
                return `<div class="flex items-center justify-between gap-2 py-0.5 border-b" style="border-color: var(--border-color);"><span>${resTag} <strong>${gName}</strong> <span class="opacity-60">(${item.mode})</span></span><span class="font-mono opacity-80">${dur} • ${elo}</span></div>`;
            }).join('');
        }
    }

    const modal = document.getElementById('stats-modal');
    if (modal) { modal.classList.remove('hidden'); modal.scrollTop = 0; }
    refreshIcons();
}

export function showAchievementsModal() {
    const gameId = (AppNav.activeSection && AppNav.activeSection !== 'hub' && GAME_ACHIEVEMENTS[AppNav.activeSection])
        ? AppNav.activeSection
        : 'tris';
    AppNav.lastMenuOrigin = AppNav.activeSection;
    hideAllMenus();
    const list = document.getElementById('achievements-list');
    const progEl = document.getElementById('achievements-progress-label');
    const titleEl = document.getElementById('achievements-modal-title');
    const meta = GAME_CATALOG[gameId] || GAME_CATALOG.tris;
    const gameList = GAME_ACHIEVEMENTS[gameId] || GAME_ACHIEVEMENTS.tris;
    const unlockedCount = gameList.filter(a => appStats.achievements.includes(a.id)).length;

    if (titleEl) titleEl.textContent = `Trofei • ${meta.short}`;
    if (progEl) progEl.textContent = `${unlockedCount}/${gameList.length}`;
    if (list) {
        list.innerHTML = '';
        gameList.forEach(ach => {
            const unlocked = appStats.achievements.includes(ach.id);
            const row = document.createElement('div');
            row.className = `ach-card ${unlocked ? 'ach-unlocked' : 'ach-locked'}`;
            row.innerHTML = `
                <div class="ach-icon" style="color:${unlocked ? ach.color : '#64748b'}; border-color:${unlocked ? ach.color : 'var(--border-color)'};">
                    <i data-lucide="${unlocked ? ach.icon : 'lock'}" class="w-4 h-4"></i>
                </div>
                <div class="min-w-0 flex-1 text-left">
                    <div class="text-xs font-bold flex items-center gap-1.5 leading-snug">
                        <span>${ach.name}</span>
                        ${unlocked ? '<span class="text-[10px] text-emerald-400 font-bold shrink-0">✓</span>' : ''}
                    </div>
                    <div class="text-[11px] opacity-80 leading-snug break-words">${ach.desc}</div>
                </div>
            `;
            list.appendChild(row);
        });
    }
    const modal = document.getElementById('achievements-modal');
    if (modal) { modal.classList.remove('hidden'); modal.scrollTop = 0; }
    refreshIcons();
}

export function showAchievementToast(ach) {
    playSound('achievement');
    triggerVibe([30, 40, 60]);
    const el = document.getElementById('achievement-toast');
    if (!el) return;
    const tagEl = document.getElementById('ach-toast-tag');
    if (tagEl) tagEl.textContent = ach.gameShort ? `Trofeo ${ach.gameShort} Sbloccato!` : 'Trofeo Sbloccato!';
    const titleEl = document.getElementById('ach-toast-name');
    if (titleEl) titleEl.textContent = ach.name;
    const descEl = document.getElementById('ach-toast-desc');
    if (descEl) descEl.textContent = ach.desc;
    el.classList.remove('hidden');
    clearTimeout(_achToastTimer);
    _achToastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
}

// =========================================================================
// 1-CLICK ONLINE INVITE LINK (?room=ABCDE) + CLIPBOARD / NATIVE SHARE
// =========================================================================
export async function shareAppLink(target = 'ios') {
    const isGitHub = target === 'github';
    const url = isGitHub
        ? 'https://github.com/Yellow-Tusk/ultimate-arcade/releases/latest'
        : 'https://ultimate-tris-ita.web.app';
    const title = isGitHub
        ? 'ULTIMATE ARCADE — Download App (Android)'
        : 'ULTIMATE ARCADE — Web App (iOS / Browser)';
    const text = isGitHub
        ? "Scarica l'APK di Ultimate Arcade per Android da GitHub:"
        : 'Gioca a Ultimate Arcade su iPhone/iPad (apri in Safari → Aggiungi a schermata Home):';

    playSound('pop');
    try {
        if (navigator.share) {
            await navigator.share({ title, text, url });
            return;
        }
    } catch (e) {
        if (e && e.name === 'AbortError') return;
    }

    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
            const msgEl = document.getElementById('share-app-copied-msg');
            if (msgEl) {
                msgEl.textContent = isGitHub
                    ? '✓ Link GitHub copiato negli appunti!'
                    : '✓ Link Web App iOS copiato negli appunti!';
                msgEl.classList.remove('hidden');
                setTimeout(() => msgEl.classList.add('hidden'), 2600);
                return;
            }
        }
    } catch (e) {}

    showAlert('Condividi Ultimate Arcade', `${text}\n\n${url}`);
}

export async function shareRoomInvite(codeParam = null) {
    const code = codeParam || (AppNav.activeSection === 'tris' ? GameState.roomCode : ArcadeState.roomCode);
    if (!code) return;
    const meta = GAME_CATALOG[AppNav.activeSection] || GAME_CATALOG.tris;
    const baseUrl = (typeof location !== 'undefined' && location.origin && location.origin.startsWith('http') && !['localhost', '127.0.0.1'].includes(location.hostname))
        ? `${location.origin}${location.pathname}`
        : 'https://ultimate-tris-ita.web.app/';
    const inviteUrl = `${baseUrl}?room=${code}`;
    const shareText = `Sfidami a ${meta.title} su ULTIMATE ARCADE! Codice stanza: ${code}`;

    playSound('pop');
    try {
        if (navigator.share) {
            await navigator.share({ title: `ULTIMATE ARCADE • ${meta.title}`, text: shareText, url: inviteUrl });
            return;
        }
    } catch (e) {
        // User cancelled or share unsupported -> fallback to copy
    }

    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(inviteUrl);
            if (AppNav.activeSection === 'tris' && AppCallbacks.showTrisToast) {
                AppCallbacks.showTrisToast(`🔗 Link invito copiato! (${code})`);
            } else if (meta.isPureSolo) {
                const st = appStats.arcade[gId] || {};
                label = meta.short || meta.title;
                val = `${st.wins || 0} vinte • ${st.played || 0} giocate`;
            } else {
                showArcToast(`🔗 Link invito copiato! (${code})`);
            }
            return;
        }
    } catch (e) {}

    showAlert('Link Invito Stanza', `${inviteUrl}`);
}

// =========================================================================
// KEYBOARD ACCESSIBILITY (ESC) + MOBILE HARDWARE BACK BUTTON (POPSTATE)
// =========================================================================
function promptAppExitFromHub() {
    _pendingExitCallback = () => {
        _allowHardwareAppExit = true;
        try { window.close(); } catch (e) {}
        try {
            if (window.history && window.history.length > 1) {
                window.history.go(-2);
            } else if (window.history) {
                window.history.back();
            }
        } catch (e) {}
    };
    const msgEl = document.getElementById('confirm-exit-msg');
    if (msgEl) {
        msgEl.textContent = 'Sei nella Sala Giochi principale. Vuoi davvero uscire da Ultimate Arcade?';
    }
    const modal = document.getElementById('confirm-exit-modal');
    if (modal) modal.classList.remove('hidden');
    refreshIcons();
}

function handleUnifiedBackStep(fromHardwareBack = false) {
    const isOpen = (id) => {
        const el = document.getElementById(id);
        return !!(el && !el.classList.contains('hidden'));
    };

    // 1. Modali e overlay prioritari
    const closeOrder = [
        'fullscreen-chat-modal', 'alert-modal', 'confirm-exit-modal',
        'rules-modal', 'settings-modal', 'missions-modal'
    ];
    for (const id of closeOrder) {
        if (isOpen(id)) {
            document.getElementById(id).classList.add('hidden');
            if (id === 'confirm-exit-modal') _pendingExitCallback = null;
            return true;
        }
    }

    // 2. Briefing Storia -> torna alla Mappa Storia
    if (isOpen('campaign-briefing-modal')) {
        if (AppCallbacks.backToCampaignFromBriefing) AppCallbacks.backToCampaignFromBriefing();
        return true;
    }

    // 3. Statistiche / Classifica / Trofei -> torna al menu d'origine
    const subModals = ['stats-modal', 'leaderboard-modal', 'achievements-modal'];
    for (const id of subModals) {
        if (isOpen(id)) {
            returnFromSubModal();
            return true;
        }
    }

    // 4. Barra revisione plancia finale -> riapre riepilogo fine partita
    if (isOpen('board-review-bar')) {
        reopenGameOverModal();
        return true;
    }

    // 5. Fine partita o scelta potenziamento -> torna al Menu del Gioco
    if (isOpen('game-over-modal') || isOpen('perk-draft-modal')) {
        showMainMenu(true);
        return true;
    }

    // 6. Partita attiva in corso -> chiede conferma per uscire dalla partita
    if (isMatchInProgress()) {
        confirmLeaveGame(() => showMainMenu(true), 'Vuoi uscire dalla partita e tornare al Menu del Gioco?');
        return true;
    }

    // 7. Sottomenu di modalità -> torna al Menu del Gioco corrente
    const gameSubMenus = ['local-menu', 'pc-menu', 'online-menu', 'online-room-menu', 'campaign-menu', 'survival-menu', 'puzzle-menu'];
    for (const id of gameSubMenus) {
        if (isOpen(id)) {
            showMainMenu(true);
            return true;
        }
    }

    // 8. Menu principale di un gioco selezionato -> torna alla Home (Sala Giochi)!
    if (AppNav.activeSection && AppNav.activeSection !== 'hub') {
        showHubMenu(true);
        return true;
    }

    // 9. Già nella Home (Sala Giochi) con tasto Indietro del telefono -> chiedi conferma uscita dall'app!
    if (fromHardwareBack) {
        promptAppExitFromHub();
        return true;
    }
    return false;
}

export function bindGlobalKeyboardShortcuts() {
    if (typeof window === 'undefined') return;

    window.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        handleUnifiedBackStep(false);
    });

    // Arma la guardia History al primo click reale dell'utente (mai su touchstart per non interferire con slider/select mobile)
    armMobileBackGuard();
    const rearmOnClick = () => {
        if (!_allowHardwareAppExit) armMobileBackGuard();
    };
    window.addEventListener('click', rearmOnClick, { passive: true });

    window.addEventListener('popstate', () => {
        if (_allowHardwareAppExit) return;
        try { window.history.pushState({ uaGuard: true }, ''); } catch (e) {}
        handleUnifiedBackStep(true);
    });
}
