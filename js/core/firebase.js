// =========================================================================
// ULTIMATE ARCADE — FIREBASE AUTH, FIRESTORE CLOUD SYNC & LEADERBOARD
// =========================================================================
import {
    APP_ID, AppNav, AppCallbacks, appStats, normalizeStats,
    GAME_CATALOG, ALL_ARCADE_GAMES, ALL_GAME_IDS, getGameElo, getEloRank, getPlayerName, getTotalWins
} from './state.js';

const firebaseConfig = {
    apiKey: "AIzaSyDzUsFYXK4-e_NZY8ODr7ZGAKSrkLGU6TE",
    authDomain: "ultimate-tris-ita.firebaseapp.com",
    projectId: "ultimate-tris-ita",
    storageBucket: "ultimate-tris-ita.firebasestorage.app",
    messagingSenderId: "538919989564",
    appId: "1:538919989564:web:88ace504be0eac5fb36e39"
};

export const fb = {
    isInit: false,
    auth: null,
    db: null,
    functions: null,
    httpsCallable: null,
    currentUser: null,
    unsubscribeRoom: null,
    unsubscribePrivateHand: null,
    unsubscribePresence: null,
    doc: null,
    setDoc: null,
    getDoc: null,
    deleteDoc: null,
    onSnapshot: null,
    updateDoc: null,
    collection: null,
    query: null,
    where: null,
    limit: null,
    getDocs: null,
    orderBy: null,
    arrayUnion: null,
    signInAnonymously: null,
    signInWithPopup: null,
    signInWithCredential: null,
    GoogleAuthProvider: null,
    onAuthStateChanged: null,
    signOut: null
};

let _initPromise = null;
let _authReadyResolve = null;
const _authReadyPromise = new Promise(resolve => { _authReadyResolve = resolve; });

export function isDeviceOffline() {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export async function hasOnlineConnection(timeoutMs = 2500) {
    if (isDeviceOffline()) return false;
    if (typeof fetch !== 'function') return true;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
        await fetch(`https://ultimate-tris-ita.web.app/sw.js?ping=${Date.now()}`, {
            method: 'HEAD',
            mode: 'no-cors',
            cache: 'no-store',
            signal: ctrl ? ctrl.signal : undefined
        });
        return true;
    } catch (e) {
        return false;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

export async function initFirebase(silent = false) {
    if (fb.isInit) return true;
    if (isDeviceOffline()) {
        if (!silent && AppCallbacks.showAlert) {
            AppCallbacks.showAlert("Connessione assente", "Questa funzione richiede una connessione a Internet.");
        }
        return false;
    }
    if (_initPromise) return _initPromise;
    _initPromise = (async () => {
        try {
            const fbAppModule = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js");
            const fbAuthModule = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js");
            const fbStoreModule = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
            const fbFuncModule = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js");

            const app = fbAppModule.getApps && fbAppModule.getApps().length > 0
                ? fbAppModule.getApp()
                : fbAppModule.initializeApp(firebaseConfig);
            fb.auth = fbAuthModule.getAuth(app);
            fb.db = fbStoreModule.getFirestore(app);
            fb.functions = fbFuncModule.getFunctions(app, 'europe-west1');
            fb.httpsCallable = fbFuncModule.httpsCallable;
            fb.signInAnonymously = fbAuthModule.signInAnonymously;
            fb.signInWithPopup = fbAuthModule.signInWithPopup;
            fb.signInWithCredential = fbAuthModule.signInWithCredential;
            fb.GoogleAuthProvider = fbAuthModule.GoogleAuthProvider;
            fb.onAuthStateChanged = fbAuthModule.onAuthStateChanged;
            fb.signOut = fbAuthModule.signOut;

            fb.doc = fbStoreModule.doc;
            fb.setDoc = fbStoreModule.setDoc;
            fb.getDoc = fbStoreModule.getDoc;
            fb.deleteDoc = fbStoreModule.deleteDoc;
            fb.onSnapshot = fbStoreModule.onSnapshot;
            fb.updateDoc = fbStoreModule.updateDoc;
            fb.arrayUnion = fbStoreModule.arrayUnion;
            fb.collection = fbStoreModule.collection;
            fb.query = fbStoreModule.query;
            fb.where = fbStoreModule.where;
            fb.limit = fbStoreModule.limit;
            fb.getDocs = fbStoreModule.getDocs;
            fb.orderBy = fbStoreModule.orderBy;

            fb.onAuthStateChanged(fb.auth, async (user) => {
                fb.currentUser = user;
                if (_authReadyResolve) { _authReadyResolve(user); _authReadyResolve = null; }
                updateLoginUI();
                if (user) await loadCloudStats();
            });
            fb.isInit = true;
            return true;
        } catch (e) {
            _initPromise = null;
            if (!silent && AppCallbacks.showAlert) {
                AppCallbacks.showAlert("Connessione assente", "Impossibile raggiungere i server online. Controlla la connessione a Internet e riprova.");
            }
            return false;
        }
    })();
    return _initPromise;
}

export async function ensureAuthForOnline() {
    if (!await initFirebase()) return false;
    // Attende il primo stato auth (es. utente Google già loggato) prima di creare sessione anonima
    if (!fb.currentUser) {
        if (fb.auth && typeof fb.auth.authStateReady === 'function') {
            try { await fb.auth.authStateReady(); } catch (e) {}
        } else {
            await Promise.race([_authReadyPromise, new Promise(r => setTimeout(r, 1200))]);
        }
        if (fb.auth && fb.auth.currentUser) fb.currentUser = fb.auth.currentUser;
    }
    if (fb.currentUser) return true;
    try {
        const cred = await fb.signInAnonymously(fb.auth);
        fb.currentUser = cred.user;
        updateLoginUI();
        return true;
    } catch (e) {
        return false;
    }
}

export async function callOnlineAction(payload) {
    if (!await ensureAuthForOnline()) {
        throw new Error('Autenticazione richiesta.');
    }
    if (!fb.functions || !fb.httpsCallable) {
        throw new Error('Cloud Functions non inizializzate.');
    }
    const fn = fb.httpsCallable(fb.functions, 'onlineAction');
    const res = await fn(payload);
    return res.data;
}

// =========================================================================
// CONTATORE GIOCATORI ONLINE IN TEMPO REALE (Presence Heartbeat + Snapshot)
// =========================================================================
let _presenceStarted = false;
let _presenceMap = new Map();
let _presenceBeatTimer = null;
let _presenceRefreshTimer = null;

export function renderGlobalOnlineCount() {
    const countEl = document.getElementById('global-online-count');
    const labelEl = document.getElementById('global-online-label');
    const dotEl = document.querySelector('#global-online-pill .presence-dot');
    if (!countEl) return;
    if (isDeviceOffline()) {
        countEl.textContent = 'Offline';
        countEl.classList.remove('text-emerald-400');
        countEl.classList.add('text-amber-400');
        if (labelEl) labelEl.textContent = '';
        if (dotEl) {
            dotEl.classList.remove('presence-ok');
            dotEl.classList.add('presence-warn');
        }
        return;
    }
    countEl.classList.add('text-emerald-400');
    countEl.classList.remove('text-amber-400');
    if (labelEl) labelEl.textContent = 'online ora';
    if (dotEl) {
        dotEl.classList.add('presence-ok');
        dotEl.classList.remove('presence-warn');
    }
    const now = Date.now();
    let active = 0;
    _presenceMap.forEach((ts) => {
        if (now - ts <= 95000) active++;
    });
    const display = Math.max(fb.currentUser ? 1 : 0, active);
    countEl.textContent = String(display || 1);
}

export async function startGlobalPresence() {
    if (_presenceStarted) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!await ensureAuthForOnline()) return;
    if (!fb.db || !fb.currentUser || !fb.collection || !fb.query || !fb.where || !fb.onSnapshot) return;
    _presenceStarted = true;

    const myUid = fb.currentUser.uid;
    const presCol = fb.collection(fb.db, 'artifacts', APP_ID, 'public', 'data', 'presence');
    const myRef = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'presence', myUid);

    const beat = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        const ts = Date.now();
        _presenceMap.set(myUid, ts);
        renderGlobalOnlineCount();
        fb.setDoc(myRef, {
            lastSeen: ts,
            game: String(AppNav.activeSection || 'hub').slice(0, 32)
        }).catch(() => {});
    };

    const attachListener = () => {
        if (fb.unsubscribePresence) {
            try { fb.unsubscribePresence(); } catch (e) {}
            fb.unsubscribePresence = null;
        }
        const q = fb.query(presCol, fb.where('lastSeen', '>=', Date.now() - 120000));
        fb.unsubscribePresence = fb.onSnapshot(q, (snap) => {
            const next = new Map();
            snap.forEach((docSnap) => {
                const d = docSnap.data();
                if (d && typeof d.lastSeen === 'number') next.set(docSnap.id, d.lastSeen);
            });
            _presenceMap = next;
            renderGlobalOnlineCount();
        }, () => {});
    };

    beat();
    attachListener();

    _presenceBeatTimer = setInterval(beat, 45000);
    _presenceRefreshTimer = setInterval(renderGlobalOnlineCount, 20000);
    setInterval(() => {
        if (typeof document === 'undefined' || document.visibilityState !== 'hidden') attachListener();
    }, 600000);

    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') beat();
        });
    }
    if (typeof window !== 'undefined') {
        const leave = () => {
            if (fb.deleteDoc) fb.deleteDoc(myRef).catch(() => {});
        };
        window.addEventListener('pagehide', leave);
    }
}

export function updateLoginUI() {
    const loggedIn = !!(fb.currentUser && !fb.currentUser.isAnonymous);
    const name = getPlayerName(fb.currentUser);

    [['hub-login-section', 'hub-user-section', 'hub-username']].forEach(([lId, uId, nId]) => {
        const lEl = document.getElementById(lId);
        const uEl = document.getElementById(uId);
        const nEl = document.getElementById(nId);
        if (!lEl || !uEl) return;
        if (loggedIn) {
            lEl.classList.add('hidden');
            uEl.classList.remove('hidden');
            if (nEl) nEl.textContent = name;
        } else {
            lEl.classList.remove('hidden');
            uEl.classList.add('hidden');
        }
    });

    const nickInput = document.getElementById('nickname-input');
    if (nickInput && document.activeElement !== nickInput) {
        nickInput.value = appStats.nickname || '';
    }
}

const GOOGLE_WEB_CLIENT_ID = "538919989564-hh62vo1iik6p9t3tvlm9tqv4n2c5p2f5.apps.googleusercontent.com";
let _socialLoginInitialized = false;

async function loginGoogleNative() {
    const socialLogin = window.Capacitor?.Plugins?.SocialLogin;
    if (!socialLogin) {
        throw new Error("Plugin SocialLogin non disponibile");
    }
    if (!_socialLoginInitialized) {
        await socialLogin.initialize({
            google: {
                webClientId: GOOGLE_WEB_CLIENT_ID,
                mode: 'online',
                skipAuthOnlyAuthorizationAfterSignIn: true
            }
        });
        _socialLoginInitialized = true;
    }
    const res = await socialLogin.login({
        provider: 'google',
        options: {}
    });
    const idToken = res?.result?.idToken;
    if (!idToken) {
        throw new Error("Token Google mancante");
    }
    const credential = fb.GoogleAuthProvider.credential(idToken);
    return fb.signInWithCredential(fb.auth, credential);
}

export async function loginGoogleMain() {
    if (isDeviceOffline() || !await hasOnlineConnection()) {
        if (AppCallbacks.showAlert) {
            AppCallbacks.showAlert("Connessione assente", "L'accesso con Google richiede una connessione a Internet.");
        }
        return;
    }
    if (!await initFirebase()) return;
    try {
        const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
        const cred = isNative
            ? await loginGoogleNative()
            : await fb.signInWithPopup(fb.auth, new fb.GoogleAuthProvider());
        fb.currentUser = cred.user;
        updateLoginUI();
        await loadCloudStats();
        if (AppCallbacks.showAlert) AppCallbacks.showAlert("Accesso Riuscito", "Progressi sincronizzati nel Cloud.");
    } catch (e) {
        if (e?.code === 'USER_CANCELLED' || e?.code === 'auth/popup-closed-by-user') return;
        const detail = e?.code || e?.message || '';
        if (AppCallbacks.showAlert) {
            AppCallbacks.showAlert("Errore", detail ? `Login fallito (${detail}).` : "Login fallito.");
        }
    }
}

export async function logoutGoogle() {
    try {
        if (window.Capacitor?.isNativePlatform?.()) {
            await window.Capacitor?.Plugins?.SocialLogin?.logout?.({ provider: 'google' }).catch(() => {});
        }
        if (fb.signOut && fb.auth) await fb.signOut(fb.auth);
        fb.currentUser = null;
        updateLoginUI();
        if (AppCallbacks.showAlert) AppCallbacks.showAlert("Scollegato", "Sessione terminata.");
    } catch (e) {}
}

export async function loginAnon() {
    if (isDeviceOffline()) {
        if (AppCallbacks.showAlert) {
            AppCallbacks.showAlert("Connessione assente", "La modalità online richiede una connessione a Internet.");
        }
        return;
    }
    if (!await initFirebase()) return;
    try {
        const cred = await fb.signInAnonymously(fb.auth);
        fb.currentUser = cred.user;
        if (AppCallbacks.showOnlineMenu) AppCallbacks.showOnlineMenu();
    } catch (e) {
        if (AppCallbacks.showAlert) AppCallbacks.showAlert("Errore", "Impossibile creare sessione.");
    }
}

function mergeCloudIntoLocalStats(cs) {
    if (!cs || typeof cs !== 'object') return;
    normalizeStats();

    // Non sovrascrivere MAI progressi locali più avanzati con dati Cloud vecchi!
    appStats.campaignProgress = Math.max(appStats.campaignProgress || 0, cs.campaignProgress || 0);
    appStats.bestSurvivalStreak = Math.max(appStats.bestSurvivalStreak || 0, cs.bestSurvivalStreak || 0);
    appStats.onlineMatches = Math.max(appStats.onlineMatches || 0, cs.onlineMatches || 0);
    if (!appStats.nickname && cs.nickname) appStats.nickname = cs.nickname;
    if (cs.dailyPuzzleDate && cs.dailyPuzzleDate > (appStats.dailyPuzzleDate || '')) {
        appStats.dailyPuzzleDate = cs.dailyPuzzleDate;
    }

    if (cs.played && typeof cs.played === 'object') {
        ['local', 'pc', 'online', 'campaign', 'survival', 'puzzle'].forEach(k => {
            if (cs.played[k] !== undefined) appStats.played[k] = Math.max(appStats.played[k] || 0, cs.played[k] || 0);
        });
    }
    if (cs.results && typeof cs.results === 'object') {
        ['wins', 'losses', 'draws'].forEach(k => {
            if (cs.results[k] !== undefined) appStats.results[k] = Math.max(appStats.results[k] || 0, cs.results[k] || 0);
        });
    }
    if (Array.isArray(cs.puzzlesSolved)) {
        appStats.puzzlesSolved = [...new Set([...(appStats.puzzlesSolved || []), ...cs.puzzlesSolved])];
    }
    if (Array.isArray(cs.achievements)) {
        appStats.achievements = [...new Set([...(appStats.achievements || []), ...cs.achievements])];
    }

    if (cs.arcade && typeof cs.arcade === 'object') {
        ALL_ARCADE_GAMES.forEach(g => {
            const ca = cs.arcade[g];
            if (!ca || typeof ca !== 'object') return;
            const la = appStats.arcade[g];
            ['wins', 'losses', 'draws', 'played', 'onlinePlayed', 'bestScore', 'maxTile', 'storyProgress', 'bestSurvivalStreak'].forEach(k => {
                if (typeof ca[k] === 'number') la[k] = Math.max(la[k] || 0, ca[k] || 0);
            });
            if (typeof ca.bestMoves === 'number' && ca.bestMoves > 0) {
                la.bestMoves = la.bestMoves > 0 ? Math.min(la.bestMoves, ca.bestMoves) : ca.bestMoves;
            }
            if (Array.isArray(ca.puzzlesSolved)) {
                la.puzzlesSolved = [...new Set([...(la.puzzlesSolved || []), ...ca.puzzlesSolved])];
            }
            if (ca.dailyDate && ca.dailyDate > (la.dailyDate || '')) la.dailyDate = ca.dailyDate;
        });
    }

    if (cs.eloByGame && typeof cs.eloByGame === 'object') {
        ALL_GAME_IDS.forEach(g => {
            const cElo = Number(cs.eloByGame[g]) || 0;
            const lElo = Number(appStats.eloByGame[g]) || 0;
            if (lElo <= 0 && cElo > 0) appStats.eloByGame[g] = cElo;
            else if (cElo > lElo) appStats.eloByGame[g] = cElo;
        });
    }
    normalizeStats();
}

function buildCleanUserStats(cleanEloByGame, cleanElo) {
    const bInt = (v, max = 1000000) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
    const cleanPuzzles = (arr) => (Array.isArray(arr) ? arr : [])
        .map(x => Math.floor(Number(x)))
        .filter(x => Number.isInteger(x) && x >= 0 && x <= 29)
        .slice(0, 50);

    const cleanArcade = {};
    ALL_ARCADE_GAMES.forEach(g => {
        const s = appStats.arcade?.[g] || {};
        const entry = {
            wins: bInt(s.wins),
            losses: bInt(s.losses),
            draws: bInt(s.draws),
            played: bInt(s.played),
            onlinePlayed: bInt(s.onlinePlayed),
            storyProgress: bInt(s.storyProgress, 1000),
            bestSurvivalStreak: bInt(s.bestSurvivalStreak, 100000),
            puzzlesSolved: cleanPuzzles(s.puzzlesSolved),
            dailyDate: String(s.dailyDate || '').slice(0, 32)
        };
        if (s.bestScore !== undefined) entry.bestScore = bInt(s.bestScore, 100000000);
        if (s.maxTile !== undefined) entry.maxTile = bInt(s.maxTile, 100000000);
        if (s.bestMoves !== undefined) entry.bestMoves = bInt(s.bestMoves);
        cleanArcade[g] = entry;
    });

    const cleanAch = (Array.isArray(appStats.achievements) ? appStats.achievements : [])
        .filter(id => typeof id === 'string' && /^[a-z0-9_]{1,48}$/.test(id))
        .slice(0, 200);

    return {
        played: {
            local: bInt(appStats.played?.local),
            pc: bInt(appStats.played?.pc),
            online: bInt(appStats.played?.online),
            campaign: bInt(appStats.played?.campaign)
        },
        results: {
            wins: bInt(appStats.results?.wins),
            losses: bInt(appStats.results?.losses),
            draws: bInt(appStats.results?.draws)
        },
        elo: cleanElo,
        eloByGame: cleanEloByGame,
        campaignProgress: bInt(appStats.campaignProgress, 1000),
        bestSurvivalStreak: bInt(appStats.bestSurvivalStreak, 100000),
        puzzlesSolved: cleanPuzzles(appStats.puzzlesSolved),
        dailyPuzzleDate: String(appStats.dailyPuzzleDate || '').slice(0, 32),
        arcade: cleanArcade,
        achievements: cleanAch,
        onlineMatches: bInt(appStats.onlineMatches),
        nickname: String(appStats.nickname || '').slice(0, 40)
    };
}

export async function loadCloudStats() {
    if (!fb.currentUser || !fb.db) return;
    const ref = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'users', fb.currentUser.uid);
    try {
        const snap = await fb.getDoc(ref);
        if (snap.exists() && snap.data().stats) {
            mergeCloudIntoLocalStats(snap.data().stats);
            try { localStorage.setItem('tris2_stats', JSON.stringify(appStats)); } catch (e) {}
            if (AppCallbacks.updateHubUI) AppCallbacks.updateHubUI();
        }
        await updateDbUserStats();
    } catch (e) {}
}

export async function updateDbUserStats() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!fb.currentUser) {
        const ok = await ensureAuthForOnline();
        if (!ok) return;
    }
    if (!fb.currentUser || !fb.db) return;

    const cleanEloByGame = {};
    ALL_GAME_IDS.forEach(g => {
        cleanEloByGame[g] = Math.max(0, Math.min(5000, Math.round(getGameElo(g))));
    });
    const cleanElo = Math.max(0, ...Object.values(cleanEloByGame));
    const totalWins = Math.max(0, Math.min(1000000, Math.floor(getTotalWins(appStats))));

    // Se è un utente anonimo senza né partite vinte né ELO né nickname, evita scritture inutili
    if (fb.currentUser.isAnonymous && cleanElo <= 0 && totalWins <= 0 && !appStats.nickname) return;

    const rawName = getPlayerName(fb.currentUser);
    const name = (rawName && rawName !== 'Giocatore'
        ? rawName
        : `Player-${fb.currentUser.uid.slice(0, 4).toUpperCase()}`).slice(0, 40);

    const ref = fb.doc(fb.db, 'artifacts', APP_ID, 'public', 'data', 'users', fb.currentUser.uid);
    const cleanStats = buildCleanUserStats(cleanEloByGame, cleanElo);
    try {
        await fb.setDoc(ref, {
            name,
            wins: totalWins,
            elo: cleanElo,
            eloByGame: cleanEloByGame,
            stats: cleanStats,
            updatedAt: Date.now()
        }, { merge: true });
    } catch (e) {}
}

let _lbGame = 'tris';
let _lbMode = 'online';

export function switchLeaderboardMode(mode) {
    return showLeaderboard(_lbGame, mode === 'local' ? 'local' : 'online');
}

export async function showLeaderboard(gameIdParam = null, modeParam = null) {
    if (isDeviceOffline() || !await hasOnlineConnection()) {
        if (AppCallbacks.showAlert) {
            AppCallbacks.showAlert("Connessione assente", "La classifica online richiede una connessione a Internet.");
        }
        return;
    }
    AppNav.lastMenuOrigin = AppNav.activeSection;
    const targetGame = (gameIdParam && GAME_CATALOG[gameIdParam])
        ? gameIdParam
        : ((AppNav.activeSection && AppNav.activeSection !== 'hub' && GAME_CATALOG[AppNav.activeSection]) ? AppNav.activeSection : 'tris');
    _lbGame = targetGame;
    if (modeParam === 'online' || modeParam === 'local') _lbMode = modeParam;
    const isOnlineMode = _lbMode === 'online';
    const meta = GAME_CATALOG[targetGame] || GAME_CATALOG.tris;

    const tabOn = document.getElementById('lb-tab-online');
    const tabLoc = document.getElementById('lb-tab-local');
    if (tabOn && tabLoc) {
        tabOn.className = isOnlineMode
            ? 'px-3 py-1 rounded-full text-xs font-bold border border-emerald-400/60 bg-emerald-500/20 text-emerald-300 transition-all'
            : 'px-3 py-1 rounded-full text-xs font-bold border border-slate-600/40 text-slate-400 hover:text-slate-200 transition-all';
        tabLoc.className = !isOnlineMode
            ? 'px-3 py-1 rounded-full text-xs font-bold border border-cyan-400/60 bg-cyan-500/20 text-cyan-300 transition-all'
            : 'px-3 py-1 rounded-full text-xs font-bold border border-slate-600/40 text-slate-400 hover:text-slate-200 transition-all';
    }

    if (!await initFirebase()) return;
    if (AppCallbacks.hideAllMenus) AppCallbacks.hideAllMenus();
    const titleEl = document.getElementById('leaderboard-modal-title');
    if (titleEl) titleEl.textContent = `Top 10 • ${meta.short}`;
    const modal = document.getElementById('leaderboard-modal');
    if (modal) modal.classList.remove('hidden');
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    list.innerHTML = "Caricamento...";

    const myLocalElo = getGameElo(targetGame);
    if (!isOnlineMode && myLocalElo > 0) {
        await updateDbUserStats().catch(() => {});
    }

    const extractElo = (u) => {
        if (isOnlineMode) {
            if (u && u.onlineEloByGame && typeof u.onlineEloByGame[targetGame] === 'number') return Math.round(u.onlineEloByGame[targetGame]);
            return 0;
        }
        if (u && u.eloByGame && typeof u.eloByGame[targetGame] === 'number') return Math.round(u.eloByGame[targetGame]);
        if (u && u.stats && u.stats.eloByGame && typeof u.stats.eloByGame[targetGame] === 'number') return Math.round(u.stats.eloByGame[targetGame]);
        return 0;
    };

    const orderField = isOnlineMode ? `onlineEloByGame.${targetGame}` : `eloByGame.${targetGame}`;

    try {
        const byUid = new Map();
        try {
            const q = fb.query(
                fb.collection(fb.db, 'artifacts', APP_ID, 'public', 'data', 'users'),
                fb.orderBy(orderField, 'desc'),
                fb.limit(15)
            );
            const snaps = await fb.getDocs(q);
            snaps.forEach((d) => {
                const u = d.data();
                const elo = extractElo(u);
                if (elo > 0) byUid.set(d.id, { uid: d.id, name: u.name || 'Utente', elo });
            });
        } catch (idxErr) {}

        if (byUid.size === 0) {
            const qAll = fb.query(
                fb.collection(fb.db, 'artifacts', APP_ID, 'public', 'data', 'users'),
                fb.limit(50)
            );
            const snaps = await fb.getDocs(qAll);
            snaps.forEach((d) => {
                const u = d.data();
                const elo = extractElo(u);
                if (elo > 0) byUid.set(d.id, { uid: d.id, name: u.name || 'Utente', elo });
            });
        }

        // In modalità Locale garantisce che il proprio ELO locale compaia subito; in Online mostra solo ELO verificato dal server
        const myUid = fb.currentUser?.uid || 'local-self';
        if (!isOnlineMode && myLocalElo > 0) {
            const rawName = getPlayerName(fb.currentUser);
            const selfName = (rawName && rawName !== 'Giocatore')
                ? rawName
                : (fb.currentUser ? `Player-${fb.currentUser.uid.slice(0, 4).toUpperCase()}` : 'Tu');
            const prev = byUid.get(myUid);
            if (!prev || myLocalElo >= prev.elo) {
                byUid.set(myUid, { uid: myUid, name: selfName, elo: myLocalElo, isMe: true });
            } else {
                prev.isMe = true;
            }
        } else if (byUid.has(myUid)) {
            byUid.get(myUid).isMe = true;
        }

        const rows = [...byUid.values()].sort((a, b) => b.elo - a.elo).slice(0, 10);

        list.innerHTML = "";
        rows.forEach((entry, i) => {
            const idx = i + 1;
            const rank = getEloRank(entry.elo);
            const row = document.createElement('div');
            row.className = `flex items-center justify-between gap-2 border-b pb-2.5 ${entry.isMe ? 'bg-cyan-500/10 rounded-lg px-2 py-1.5 border border-cyan-500/40' : ''}`;
            if (!entry.isMe) row.style.borderColor = 'var(--border-color)';

            const left = document.createElement('div');
            left.className = 'flex items-center gap-2 min-w-0';
            const num = document.createElement('span');
            num.className = 'text-xs font-extrabold w-5 text-center opacity-70';
            num.textContent = idx <= 3 ? ['🥇', '🥈', '🥉'][idx - 1] : `${idx}.`;
            const nm = document.createElement('span');
            nm.className = `font-semibold truncate ${entry.isMe ? 'text-cyan-300' : ''}`;
            nm.textContent = entry.isMe ? `${entry.name} (Tu)` : entry.name;
            left.appendChild(num);
            left.appendChild(nm);

            const right = document.createElement('div');
            right.className = 'flex items-center gap-1.5 shrink-0';
            right.innerHTML = `<span class="rank-pill" style="color:${rank.color};background:${rank.bg};border-color:${rank.border}">${rank.name}</span><span class="text-fuchsia-400 font-bold font-mono text-xs">${entry.elo}</span>`;

            row.appendChild(left);
            row.appendChild(right);
            list.appendChild(row);
        });
        if (list.innerHTML === "") {
            list.innerHTML = isOnlineMode
                ? `<p class="opacity-60 text-center py-4 text-xs">Nessun giocatore ancora classificato Online in ${meta.short}. Gioca una partita Online per ottenere l'ELO verificato!</p>`
                : `<p class="opacity-60 text-center py-4 text-xs">Nessun giocatore ancora classificato in ${meta.short}. Gioca Online o contro l'IA Difficile per entrare in classifica!</p>`;
        }
    } catch (e) {
        list.innerHTML = '<p class="opacity-70 text-center py-4 text-xs">Classifica temporaneamente non disponibile, riprova tra poco.</p>';
    }
    if (AppCallbacks.refreshIcons) AppCallbacks.refreshIcons();
}
