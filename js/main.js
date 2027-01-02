// =========================================================================
// ULTIMATE ARCADE — MAIN ENTRY POINT (ES MODULES ORCHESTRATOR)
// =========================================================================
import {
    AppNav, AppCallbacks, GameState, ArcadeState, appStats, GameRegistry,
    loadActiveOnlineRoom, clearActiveOnlineRoom, registerArcadeGameManifest
} from './core/state.js';
import { registerGameIcon } from './core/icons.js';
import { ensureGameLoaded, preloadAllGames } from './core/loader.js';
import {
    loadAudioSettings, setAudioMode, setAudioVolume, stepAudioVolume
} from './core/audio.js';
import {
    fb, initFirebase, startGlobalPresence, loginGoogleMain, logoutGoogle, loginAnon,
    updateDbUserStats, showLeaderboard, switchLeaderboardMode, isDeviceOffline, renderGlobalOnlineCount
} from './core/firebase.js';
import { confirmPassDevice, handleGlobalHint } from './core/arcade-engine.js';
import {
    refreshIcons, setTopbarVisible, stopAllActiveGames,
    changeTheme, selectVisualTheme, hideAllMenus, showAlert, closeAlert,
    showRules, showSettings, saveNicknameFromSettings,
    confirmLeaveGame, confirmExitAction, cancelExitAction, confirmExitApp,
    updateHubStatsUI, showHubMenu, openGameMenu, showMainMenu, discardSavedGame,
    handleMenuBtn, handleGameOverMenuBtn, inspectFinalBoard, reopenGameOverModal,
    returnFromSubModal, handleGlobalUndo,
    showStatsModal, showAchievementsModal, showAchievementToast,
    shareRoomInvite, shareAppLink, bindGlobalKeyboardShortcuts,
    setHubFilter, clearHubSearch, filterHubGames, showMissionsModal, toggleCurrentGameFavorite, initHubControls, updateHubMissionsBadge,
    stepMainMode, selectMainModeIndex, launchSelectedMainMode, toggleMainGearMenu, closeMainGearMenu,
    stepRulesSlide, selectRulesSlideIndex, openLevelsModal, closeLevelsModal
} from './core/ui.js';
import {
    showLocalMenu, showPcMenu, showOnlineMenu, showOnlineRoomMenu,
    stepOnlineMode, selectOnlineModeIndex, launchSelectedOnlineMode, onPcDiffSliderInput,
    startLocalGame, startPcGame, handleGlobalRestart, resumeSavedGame,
    showCampaignMenu, showArcadeStoryBriefing, backToCampaignFromBriefing, startArcadeStoryLevel,
    setCampaignSlides, stepCampaignSlide, selectCampaignSlideIndex, launchSelectedCampaignSlide,
    on2048NoMoves, onArcadeAfterMove, onArcadeFinishModal,
    syncArcadeOnlineMove, syncArcadeOnlineGameOver,
    requestSurrender, requestOnlineRematch,
    sendArcadeChatMessage, openFullscreenChat, closeFullscreenChat, sendFullscreenChatMessage,
    createRoom, joinRoom, findRandomMatch, spectateRoom
} from './core/modes.js';

// =========================================================================
// WIRE CROSS-MODULE CALLBACKS (ZERO CIRCULAR IMPORTS, ZERO MONKEY-PATCHING)
// =========================================================================
AppCallbacks.refreshIcons = refreshIcons;
AppCallbacks.setTopbarVisible = setTopbarVisible;
AppCallbacks.stopAllActiveGames = stopAllActiveGames;
AppCallbacks.hideAllMenus = hideAllMenus;
AppCallbacks.showAlert = showAlert;
AppCallbacks.updateHubUI = updateHubStatsUI;
AppCallbacks.showOnlineMenu = showOnlineMenu;
AppCallbacks.showCampaignMenu = showCampaignMenu;
AppCallbacks.setCampaignSlides = setCampaignSlides;
AppCallbacks.showPcMenu = showPcMenu;
AppCallbacks.startPcGame = startPcGame;
AppCallbacks.onPcDiffSliderInput = onPcDiffSliderInput;
AppCallbacks.startLocalGame = startLocalGame;
AppCallbacks.backToCampaignFromBriefing = backToCampaignFromBriefing;
AppCallbacks.handleGlobalRestart = handleGlobalRestart;
AppCallbacks.on2048NoMoves = on2048NoMoves;
AppCallbacks.onArcadeAfterMove = onArcadeAfterMove;
AppCallbacks.onArcadeFinishModal = onArcadeFinishModal;
AppCallbacks.syncArcadeOnlineMove = syncArcadeOnlineMove;
AppCallbacks.syncArcadeOnlineGameOver = syncArcadeOnlineGameOver;
AppCallbacks.onAchievementUnlocked = showAchievementToast;
AppCallbacks.onStatsSaved = () => {
    updateHubStatsUI();
    updateDbUserStats();
};

// =========================================================================
// EXPOSE PUBLIC HANDLERS FOR HTML ONCLICK / EVENT ATTRIBUTES
// =========================================================================
Object.assign(window, {
    // Navigation & Modals
    showHubMenu,
    openGameMenu,
    openTrisMainMenu: () => openGameMenu('tris'),
    openArcadeConfig: openGameMenu,
    showMainMenu,
    stepMainMode,
    selectMainModeIndex,
    launchSelectedMainMode,
    toggleMainGearMenu,
    closeMainGearMenu,
    onPcDiffSliderInput,
    handleMenuBtn,
    handleGameOverMenuBtn,
    inspectFinalBoard,
    reopenGameOverModal,
    returnFromSubModal,
    handleGlobalUndo,
    handleGlobalHint,
    handleGlobalRestart,
    setHubFilter,
    clearHubSearch,
    filterHubGames,
    showMissionsModal,
    toggleCurrentGameFavorite,
    showRules,
    stepRulesSlide,
    selectRulesSlideIndex,
    showSettings,
    showStatsModal,
    showLeaderboard,
    switchLeaderboardMode,
    showAchievementsModal,
    showAlert,
    closeAlert,
    confirmLeaveGame,
    confirmExitAction,
    cancelExitAction,
    confirmPassDevice,
    saveNicknameFromSettings,
    resumeSavedGame,
    discardSavedGame,
    openLevelsModal,
    closeLevelsModal,

    // Settings (Theme & Audio)
    selectVisualTheme,
    changeTheme,
    setAudioMode,
    setAudioVolume,
    stepAudioVolume,

    // Auth
    loginGoogleMain,
    logoutGoogle,
    loginAnon,

    // Unified Modes (All 16+ Games — Lazy Loaded on Demand!)
    showLocalMenu,
    showPcMenu,
    showOnlineMenu,
    showOnlineRoomMenu,
    stepOnlineMode,
    selectOnlineModeIndex,
    launchSelectedOnlineMode,
    startLocalGame,
    startPcGame,
    showCampaignMenu,
    stepCampaignSlide,
    selectCampaignSlideIndex,
    launchSelectedCampaignSlide,
    showCampaignBriefing: (idx) => ensureGameLoaded('tris').then(m => m.showCampaignBriefing(idx)),
    showArcadeStoryBriefing,
    backToCampaignFromBriefing,
    startCampaignLevel: (idx) => ensureGameLoaded('tris').then(m => m.startCampaignLevel(idx)),
    startArcadeStoryLevel,

    // Online Multiplayer (All Games)
    createRoom,
    joinRoom,
    findRandomMatch,
    spectateRoom,
    sendChatMessage: sendFullscreenChatMessage,
    sendArcadeChatMessage,
    openFullscreenChat,
    closeFullscreenChat,
    sendFullscreenChatMessage,
    shareRoomInvite,
    shareAppLink,
    requestSurrender,
    requestOnlineRematch,

    // Static Tris HTML Button Delegator (overwritten automatically once tris.js loads)
    usePowerup: (type) => ensureGameLoaded('tris').then(m => m.usePowerup(type)),

    // Plug-and-Play Lazy Loader & Manifest Helpers
    ensureGameLoaded,
    preloadAllGames,
    registerArcadeGameManifest,
    registerGameIcon,

    // PWA Update Controls
    applyAppUpdate,
    dismissAppUpdate,
    checkForAppUpdates,

    // Debug / Test Accessors
    __ULTIMATE_ARCADE__: {
        AppNav, GameState, ArcadeState, appStats, GameRegistry, fb,
        ensureGameLoaded, preloadAllGames, registerArcadeGameManifest, registerGameIcon
    }
});

// =========================================================================
// PWA AUTO-UPDATE DETECTION + PULSANTE "AGGIORNA"
// =========================================================================
const APP_VERSION = 'v1.88';
const SEEN_VERSION_KEY = 'ua_seen_version';
let _swRegistration = null;
let _updateReloading = false;
let _lastUpdateCheckAt = 0;
let _pendingTargetVersion = APP_VERSION;

function showUpdateBanner(remoteVersion = null) {
    const ver = remoteVersion || APP_VERSION;
    _pendingTargetVersion = ver;
    const banner = document.getElementById('app-update-banner');
    if (!banner) return;
    const sub = document.getElementById('app-update-sub');
    if (sub) {
        sub.textContent = ver
            ? `Versione ${ver} pronta • Tocca Aggiorna`
            : 'Tocca Aggiorna per applicare le novità';
    }
    banner.classList.remove('hidden');
    refreshIcons();
}

export function dismissAppUpdate() {
    try { localStorage.setItem(SEEN_VERSION_KEY, _pendingTargetVersion || APP_VERSION); } catch (e) {}
    const banner = document.getElementById('app-update-banner');
    if (banner) banner.classList.add('hidden');
}

export async function applyAppUpdate() {
    if (_updateReloading) return;
    _updateReloading = true;
    try { localStorage.setItem(SEEN_VERSION_KEY, _pendingTargetVersion || APP_VERSION); } catch (e) {}
    const btn = document.getElementById('btn-apply-update');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Aggiorno...';
    }
    try {
        if (_swRegistration && _swRegistration.waiting) {
            _swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
        } else if (_swRegistration && _swRegistration.update) {
            await _swRegistration.update().catch(() => {});
            if (_swRegistration.waiting) {
                _swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
        }
    } catch (e) {}

    // Pulisce SOLO le cache vecchie prima del reload, preservando sempre quella della versione target per l'uso offline!
    setTimeout(async () => {
        try {
            if (typeof caches !== 'undefined' && caches.keys) {
                const keep = `ultimate-arcade-${_pendingTargetVersion || APP_VERSION}`;
                const keys = await caches.keys();
                if (keys.includes(keep)) {
                    await Promise.all(keys.filter(k => k !== keep).map(k => caches.delete(k)));
                }
            }
        } catch (e) {}
        if (typeof window !== 'undefined' && window.location) {
            window.location.reload();
        }
    }, 550);
}

export async function checkForAppUpdates(manual = false) {
    const now = Date.now();
    if (!manual && now - _lastUpdateCheckAt < 5000) return false;
    _lastUpdateCheckAt = now;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

    let updateFound = false;
    let detectedVersion = null;

    try {
        if (_swRegistration) {
            if (_swRegistration.update) await _swRegistration.update().catch(() => {});
            if (_swRegistration.waiting) updateFound = true;
        }
    } catch (e) {}

    // Controllo diretto su /sw.js (senza cache) per rilevare subito qualsiasi nuovo deploy anche su iOS PWA
    try {
        if (typeof fetch !== 'undefined' && typeof location !== 'undefined' && location.protocol.startsWith('http')) {
            const res = await fetch(`/sw.js?t=${Date.now()}`, { cache: 'no-store' });
            if (res && res.ok) {
                const txt = await res.text();
                const m = txt.match(/CACHE_NAME\s*=\s*['"]ultimate-arcade-(v[\d.]+)['"]/);
                if (m && m[1]) {
                    detectedVersion = m[1];
                    if (m[1] !== APP_VERSION) {
                        updateFound = true;
                    }
                }
            }
        }
    } catch (e) {}

    // Rileva anche eventuali cache Service Worker di versioni precedenti ancora presenti sul dispositivo
    const targetVer = detectedVersion || APP_VERSION;
    try {
        if (!updateFound && typeof caches !== 'undefined' && caches.keys) {
            const keys = await caches.keys();
            const hasStaleCache = keys.some(k => k.startsWith('ultimate-arcade-v') && k !== `ultimate-arcade-${targetVer}`);
            if (hasStaleCache) updateFound = true;
        }
    } catch (e) {}

    // Se l'utente aveva già una versione precedente registrata e non ha ancora confermato la nuova, mostra il banner
    try {
        const seenVer = localStorage.getItem(SEEN_VERSION_KEY);
        if (!seenVer) {
            // Utente già attivo su versioni precedenti o prima visita: se c'è già storico partite e update SW, segnala; altrimenti registra versione attuale
            if (!updateFound) localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION);
        } else if (seenVer !== targetVer) {
            updateFound = true;
        }
    } catch (e) {}

    if (updateFound) {
        showUpdateBanner(targetVer);
        return true;
    }

    if (manual) {
        const btn = document.getElementById('btn-check-update');
        if (btn) {
            const prev = btn.innerHTML;
            btn.textContent = '✓ App già aggiornata';
            setTimeout(() => {
                btn.innerHTML = prev;
                refreshIcons();
            }, 2200);
        }
    }
    return false;
}

function initPwaUpdater() {
    const verEl = document.getElementById('app-version-label');
    if (verEl) verEl.textContent = APP_VERSION;

    // Nell'APK Android / app nativa i file web sono già inclusi nel pacchetto locale
    const isNative = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
    if (isNative) return;

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker) {
        if (typeof navigator.serviceWorker.addEventListener === 'function') {
            navigator.serviceWorker.addEventListener('controllerchange', async () => {
                if (_updateReloading && typeof window !== 'undefined' && window.location) {
                    try {
                        if (typeof caches !== 'undefined' && caches.keys) {
                            const keep = `ultimate-arcade-${_pendingTargetVersion || APP_VERSION}`;
                            const keys = await caches.keys();
                            if (keys.includes(keep)) {
                                await Promise.all(keys.filter(k => k !== keep).map(k => caches.delete(k)));
                            }
                        }
                    } catch (e) {}
                    window.location.reload();
                }
            });
        }

        if (typeof navigator.serviceWorker.register === 'function') {
            navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => {
                _swRegistration = reg;
                // Ripara automaticamente la cache offline se era stata svuotata in precedenza
                const swTarget = navigator.serviceWorker.controller || reg?.active;
                if (!isDeviceOffline() && swTarget && typeof swTarget.postMessage === 'function') {
                    try { swTarget.postMessage({ type: 'ENSURE_CACHE' }); } catch (e) {}
                }
                if (reg && reg.waiting && navigator.serviceWorker.controller) {
                    showUpdateBanner(APP_VERSION);
                }
                if (reg && typeof reg.addEventListener === 'function') {
                    reg.addEventListener('updatefound', () => {
                        const installing = reg.installing;
                        if (!installing || typeof installing.addEventListener !== 'function') return;
                        installing.addEventListener('statechange', () => {
                            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                                showUpdateBanner(APP_VERSION);
                            }
                        });
                    });
                }
                checkForAppUpdates(false);
            }).catch(() => {
                checkForAppUpdates(false);
            });
        } else {
            checkForAppUpdates(false);
        }
    } else {
        checkForAppUpdates(false);
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') checkForAppUpdates(false);
        });
    }
    if (typeof window !== 'undefined') {
        window.addEventListener('focus', () => checkForAppUpdates(false));
        window.addEventListener('pageshow', () => checkForAppUpdates(false));
        window.addEventListener('online', () => checkForAppUpdates(false));
        setInterval(() => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
                checkForAppUpdates(false);
            }
        }, 25000);
    }
}

// =========================================================================
// BOOTSTRAP APP + ?room=ABCDE DEEP-LINK AUTO-JOIN
// =========================================================================
function updateNetworkStatus() {
    const onlineBtns = [
        document.getElementById('btn-online-main'),
        document.getElementById('btn-login-hub')
    ];
    const offline = isDeviceOffline();
    onlineBtns.forEach(btn => {
        if (!btn) return;
        btn.classList.toggle('opacity-60', offline);
        btn.title = offline ? 'Offline — tocca per info' : '';
    });
    renderGlobalOnlineCount();
    if (!offline && !fb.isInit) {
        initFirebase(true).then((ok) => {
            if (ok) startGlobalPresence();
        });
    }
}

async function handleRoomDeepLink() {
    try {
        const params = new URLSearchParams(window.location.search || '');
        const roomCode = (params.get('room') || '').trim().toUpperCase();
        if (roomCode && /^[A-Z0-9]{5}$/.test(roomCode)) {
            if (window.history && window.history.replaceState) {
                window.history.replaceState({}, document.title, window.location.pathname);
            }
            await joinRoom(roomCode);
            return true;
        }
    } catch (e) {}
    return false;
}

function initNativeShell() {
    const cap = typeof window !== 'undefined' ? window.Capacitor : null;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;

    const statusBar = cap.Plugins?.StatusBar;
    if (statusBar) {
        statusBar.setOverlaysWebView?.({ overlay: false }).catch(() => {});
        statusBar.setStyle?.({ style: 'DARK' }).catch(() => {});
        statusBar.setBackgroundColor?.({ color: '#0f172a' }).catch(() => {});
    }

    const capApp = cap.Plugins?.App;
    if (capApp && capApp.addListener) {
        capApp.addListener('backButton', () => {
            const isOpen = (id) => {
                const el = document.getElementById(id);
                return el && !el.classList.contains('hidden');
            };

            if (isOpen('alert-modal')) { closeAlert(); return; }
            if (isOpen('confirm-exit-modal')) { cancelExitAction(); return; }
            if (isOpen('fullscreen-chat-modal')) { closeFullscreenChat(); return; }
            if (isOpen('missions-modal')) {
                document.getElementById('missions-modal')?.classList.add('hidden');
                return;
            }
            if (isOpen('level-select-modal')) { closeLevelsModal(); return; }
            if (
                isOpen('rules-modal') || isOpen('settings-modal') ||
                isOpen('leaderboard-modal') || isOpen('stats-modal') ||
                isOpen('achievements-modal')
            ) {
                returnFromSubModal();
                return;
            }
            if (isOpen('game-over-modal')) { inspectFinalBoard(); return; }
            if (isOpen('campaign-briefing-modal')) { backToCampaignFromBriefing(); return; }
            if (isOpen('pc-menu') || isOpen('campaign-menu') || isOpen('online-menu') || isOpen('online-room-menu')) {
                showMainMenu();
                return;
            }
            if (isOpen('main-menu') || !isOpen('hub-menu')) {
                showHubMenu();
                return;
            }
            confirmExitApp(() => capApp.exitApp?.());
        });
    }
}

function boot() {
    initNativeShell();
    bindGlobalKeyboardShortcuts();

    const savedTheme = localStorage.getItem('tris2_theme') || 'default';
    const sel = document.getElementById('theme-select');
    if (sel) sel.value = savedTheme;
    changeTheme();
    loadAudioSettings();

    updateHubStatsUI();
    showHubMenu(true);
    refreshIcons();
    if (!isDeviceOffline()) {
        initFirebase(true).then(async (ok) => {
            if (!ok) return;
            startGlobalPresence();
            const joinedFromUrl = await handleRoomDeepLink();
            if (!joinedFromUrl) {
                const savedOnline = loadActiveOnlineRoom();
                if (savedOnline && savedOnline.code) {
                    await joinRoom(savedOnline.code, true);
                }
            }
        });
    }

    initPwaUpdater();

    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);
    updateNetworkStatus();
}

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', boot);
} else {
    boot();
}
