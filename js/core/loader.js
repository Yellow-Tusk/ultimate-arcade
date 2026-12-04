// =========================================================================
// ULTIMATE ARCADE — PLUG-AND-PLAY DYNAMIC LAZY GAME LOADER
// Carica su richiesta (import()) il modulo js/games/<gameId>.js solo quando
// l'utente apre o avvia quel gioco, collegando automaticamente gli handler window!
// =========================================================================
import { ALL_GAME_IDS, GameRegistry } from './state.js';

const _loadPromises = new Map();
const _loadedIds = new Set();

export function isGameModuleLoaded(gameId) {
    return _loadedIds.has(gameId) || (gameId !== 'tris' && !!GameRegistry[gameId]);
}

export function ensureGameLoaded(gameId) {
    const id = String(gameId || 'tris').trim();
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) return Promise.resolve(null);
    if (_loadedIds.has(id)) return _loadPromises.get(id) || Promise.resolve(true);
    if (_loadPromises.has(id)) return _loadPromises.get(id);

    const p = import(`../games/${id}.js`)
        .then((mod) => {
            _loadedIds.add(id);
            if (typeof window !== 'undefined' && mod) {
                Object.entries(mod).forEach(([k, val]) => {
                    if (typeof val === 'function') {
                        window[k] = val;
                    }
                });
            }
            if (id === 'game2048' && mod && typeof mod.bind2048Keyboard === 'function') {
                mod.bind2048Keyboard();
            }
            return mod;
        })
        .catch((err) => {
            _loadPromises.delete(id);
            console.error(`Impossibile caricare il modulo di gioco "${id}":`, err);
            throw err;
        });

    _loadPromises.set(id, p);
    return p;
}

export async function preloadAllGames() {
    await Promise.all(ALL_GAME_IDS.map(id => ensureGameLoaded(id)));
}
