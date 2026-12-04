// =========================================================================
// ULTIMATE ARCADE — HYBRID AUDIO ENGINE (PCM WAV <audio> + WEB AUDIO FALLBACK)
// Funziona su iOS (anche con selettore silenzioso attivo), Android, Desktop
// e durante chiamate vocali / sessioni microfono attive!
// =========================================================================

let audioCtx = null;
let audioMode = 'full'; // 'full' | 'moves' | 'mute'
let audioVolume = 0.8;  // 0.0 .. 1.0
let vibeEnabled = true;
let bgmEnabled = true;
let _unlockBound = false;
let _poolUnlocked = false;
let _bgmAudioEl = null;
let _bgmWavUri = null;

const MOVE_SOUNDS = new Set([
    'pop', 'drop', 'flip', 'merge', 'capture', 'miss',
    'move-x', 'move-o', 'wall', 'vault'
]);

// =========================================================================
// SINTETIZZATORE PCM WAV 16-BIT DSP AVANZATO (FM + NOISE + FILTRI + VARIANTI)
// Zero richieste rete, 100% offline, zero-latency con pool <audio> + WebAudio
// =========================================================================
const SAMPLE_RATE = 22050;
const WAV_CACHE = {};
const AUDIO_POOL = [];
const POOL_SIZE = 5;
let _poolIdx = 0;
let _unlockAudioEl = null;
const _lastVariantIdx = {};

function sampleWave(wave, phase, fmRatio = 2, fmDepth = 0, t = 0) {
    const p = phase - Math.floor(phase);
    if (wave === 'fm') {
        const mod = Math.sin(phase * fmRatio * Math.PI * 2) * fmDepth * Math.exp(-t * 3.5);
        return Math.sin(phase * Math.PI * 2 + mod);
    }
    if (wave === 'sine') return Math.sin(p * Math.PI * 2);
    if (wave === 'square') return p < 0.5 ? 0.8 : -0.8;
    if (wave === 'sawtooth') return 2 * p - 1;
    // triangle
    return 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25));
}

function encodeWavBase64(samples, sampleRate = SAMPLE_RATE) {
    const numSamples = samples.length;
    const dataSize = numSamples * 2;
    const buf = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buf);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    for (let i = 0; i < numSamples; i++) {
        // Warm soft-clipping saturation per suoni pieni senza distorsione digitale
        const warm = Math.tanh(samples[i] * 1.05);
        const clamped = Math.max(-1, Math.min(1, warm));
        view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF, true);
    }

    const bytes = new Uint8Array(buf);
    let bin = '';
    const chunk = 8192;
    for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    const b64 = typeof btoa === 'function'
        ? btoa(bin)
        : Buffer.from(bytes).toString('base64');
    return `data:audio/wav;base64,${b64}`;
}

function synthNotesToWav(notes) {
    let maxEnd = 0.02;
    notes.forEach(n => {
        const end = (n.delay || 0) + n.dur;
        if (end > maxEnd) maxEnd = end;
    });
    const totalSamples = Math.ceil((maxEnd + 0.02) * SAMPLE_RATE);
    const mix = new Float32Array(totalSamples);

    notes.forEach(({
        wave = 'sine',
        f1 = 440,
        f2 = f1,
        dur = 0.1,
        vol = 0.45,
        delay = 0,
        fmRatio = 2,
        fmDepth = 1.6,
        cutoff = 0.25,
        attackMs = 4,
        decay = 0.015,
        shimmer = 0
    }) => {
        const startIdx = Math.floor(delay * SAMPLE_RATE);
        const len = Math.max(1, Math.floor(dur * SAMPLE_RATE));
        const attSamples = Math.max(1, (attackMs / 1000) * SAMPLE_RATE);
        let phase = 0;
        let phase2 = 0;
        let lp = 0;
        const ratio = Math.max(30, f2) / Math.max(30, f1);

        for (let i = 0; i < len && (startIdx + i) < totalSamples; i++) {
            const t = i / len;
            const attack = Math.min(1, i / attSamples);
            const env = attack * Math.pow(decay, t);
            let sample = 0;

            if (wave === 'noise') {
                // Rumore bianco filtrato con sweep di filtro morbido (carte, acqua, esplosioni)
                const raw = Math.random() * 2 - 1;
                const c = Math.max(0.02, Math.min(0.95, cutoff * (1 - t * 0.45)));
                lp += c * (raw - lp);
                sample = lp;
            } else {
                const freq = f1 === f2 ? f1 : f1 * Math.pow(ratio, t);
                phase += freq / SAMPLE_RATE;
                sample = sampleWave(wave, phase, fmRatio, fmDepth, t);
                if (shimmer > 0) {
                    phase2 += (freq * (1 + shimmer)) / SAMPLE_RATE;
                    sample = (sample + sampleWave('sine', phase2) * 0.55) * 0.72;
                }
            }
            mix[startIdx + i] += sample * vol * env;
        }
    });
    return encodeWavBase64(mix);
}

// Ogni suono ha più varianti armoniche o timbriche per evitare ripetitività!
const SOUND_RECIPES = {
    unlock: [[{ wave: 'sine', f1: 440, f2: 440, dur: 0.01, vol: 0.0001, delay: 0 }]],

    // Goccia cristallina / Marimba neon in scala pentatonica (4 varianti)
    pop: [
        [
            { wave: 'fm', f1: 523, f2: 659, dur: 0.085, vol: 0.46, fmRatio: 2, fmDepth: 1.1, decay: 0.01 },
            { wave: 'sine', f1: 1046, f2: 1046, dur: 0.05, vol: 0.16, delay: 0.005, decay: 0.02 }
        ],
        [
            { wave: 'fm', f1: 587, f2: 740, dur: 0.085, vol: 0.46, fmRatio: 2, fmDepth: 1.1, decay: 0.01 },
            { wave: 'sine', f1: 1174, f2: 1174, dur: 0.05, vol: 0.16, delay: 0.005, decay: 0.02 }
        ],
        [
            { wave: 'fm', f1: 659, f2: 830, dur: 0.085, vol: 0.45, fmRatio: 2, fmDepth: 1.0, decay: 0.01 },
            { wave: 'sine', f1: 1318, f2: 1318, dur: 0.05, vol: 0.15, delay: 0.005, decay: 0.02 }
        ],
        [
            { wave: 'fm', f1: 494, f2: 622, dur: 0.085, vol: 0.46, fmRatio: 2, fmDepth: 1.15, decay: 0.01 },
            { wave: 'sine', f1: 988, f2: 988, dur: 0.05, vol: 0.16, delay: 0.005, decay: 0.02 }
        ]
    ],

    // Posizionamento tattile legno/vetro (usato in Battaglia Navale, Mancala, Domino)
    'move-x': [
        [
            { wave: 'fm', f1: 392, f2: 466, dur: 0.09, vol: 0.44, fmRatio: 3, fmDepth: 0.9, decay: 0.012 },
            { wave: 'noise', dur: 0.025, vol: 0.16, cutoff: 0.35, attackMs: 1, decay: 0.02 }
        ],
        [
            { wave: 'fm', f1: 440, f2: 523, dur: 0.09, vol: 0.44, fmRatio: 3, fmDepth: 0.9, decay: 0.012 },
            { wave: 'noise', dur: 0.025, vol: 0.16, cutoff: 0.4, attackMs: 1, decay: 0.02 }
        ]
    ],
    'move-o': [
        [
            { wave: 'fm', f1: 349, f2: 415, dur: 0.09, vol: 0.44, fmRatio: 3, fmDepth: 0.9, decay: 0.012 },
            { wave: 'noise', dur: 0.025, vol: 0.16, cutoff: 0.3, attackMs: 1, decay: 0.02 }
        ]
    ],

    // Pedina che cade / rimbalza con corpo percussivo (Forza 4, Quarto!)
    drop: [
        [
            { wave: 'triangle', f1: 310, f2: 110, dur: 0.11, vol: 0.52, attackMs: 2, decay: 0.01 },
            { wave: 'noise', dur: 0.035, vol: 0.22, cutoff: 0.28, delay: 0.08, attackMs: 1, decay: 0.02 },
            { wave: 'fm', f1: 220, f2: 280, dur: 0.07, vol: 0.32, delay: 0.09, fmRatio: 1.5, fmDepth: 0.8 }
        ],
        [
            { wave: 'triangle', f1: 340, f2: 124, dur: 0.11, vol: 0.52, attackMs: 2, decay: 0.01 },
            { wave: 'noise', dur: 0.035, vol: 0.22, cutoff: 0.32, delay: 0.08, attackMs: 1, decay: 0.02 },
            { wave: 'fm', f1: 246, f2: 310, dur: 0.07, vol: 0.32, delay: 0.09, fmRatio: 1.5, fmDepth: 0.8 }
        ],
        [
            { wave: 'triangle', f1: 285, f2: 102, dur: 0.11, vol: 0.52, attackMs: 2, decay: 0.01 },
            { wave: 'noise', dur: 0.035, vol: 0.22, cutoff: 0.25, delay: 0.08, attackMs: 1, decay: 0.02 },
            { wave: 'fm', f1: 196, f2: 255, dur: 0.07, vol: 0.32, delay: 0.09, fmRatio: 1.5, fmDepth: 0.8 }
        ]
    ],

    // Muro Quoridor: colpo solido + risonanza neon
    wall: [
        [
            { wave: 'noise', dur: 0.055, vol: 0.34, cutoff: 0.22, attackMs: 1, decay: 0.015 },
            { wave: 'triangle', f1: 185, f2: 88, dur: 0.13, vol: 0.5, attackMs: 2, decay: 0.01 },
            { wave: 'fm', f1: 370, f2: 290, dur: 0.09, vol: 0.22, delay: 0.02, fmRatio: 2.5, fmDepth: 1.2 }
        ],
        [
            { wave: 'noise', dur: 0.055, vol: 0.34, cutoff: 0.26, attackMs: 1, decay: 0.015 },
            { wave: 'triangle', f1: 205, f2: 96, dur: 0.13, vol: 0.5, attackMs: 2, decay: 0.01 },
            { wave: 'fm', f1: 410, f2: 320, dur: 0.09, vol: 0.22, delay: 0.02, fmRatio: 2.5, fmDepth: 1.2 }
        ]
    ],

    // Carta / Tessera girata con fruscio d'aria filtrato (3 varianti)
    flip: [
        [
            { wave: 'noise', dur: 0.045, vol: 0.28, cutoff: 0.62, attackMs: 2, decay: 0.015 },
            { wave: 'sine', f1: 540, f2: 860, dur: 0.065, vol: 0.34, delay: 0.01, decay: 0.02 }
        ],
        [
            { wave: 'noise', dur: 0.045, vol: 0.28, cutoff: 0.68, attackMs: 2, decay: 0.015 },
            { wave: 'sine', f1: 600, f2: 940, dur: 0.065, vol: 0.34, delay: 0.01, decay: 0.02 }
        ],
        [
            { wave: 'noise', dur: 0.045, vol: 0.28, cutoff: 0.56, attackMs: 2, decay: 0.015 },
            { wave: 'sine', f1: 490, f2: 780, dur: 0.065, vol: 0.34, delay: 0.01, decay: 0.02 }
        ]
    ],

    // Acqua / Colpo a vuoto (sonar morbido + spruzzo filtrato, 2 varianti)
    miss: [
        [
            { wave: 'sine', f1: 310, f2: 145, dur: 0.14, vol: 0.42, decay: 0.012 },
            { wave: 'noise', dur: 0.14, vol: 0.24, cutoff: 0.2, delay: 0.03, attackMs: 8, decay: 0.02 }
        ],
        [
            { wave: 'sine', f1: 280, f2: 130, dur: 0.14, vol: 0.42, decay: 0.012 },
            { wave: 'noise', dur: 0.14, vol: 0.24, cutoff: 0.17, delay: 0.03, attackMs: 8, decay: 0.02 }
        ]
    ],

    // Cattura / Salto / Colpo a segno (3 varianti)
    capture: [
        [
            { wave: 'fm', f1: 340, f2: 180, dur: 0.09, vol: 0.42, fmRatio: 1.5, fmDepth: 1.8, decay: 0.015 },
            { wave: 'fm', f1: 587, f2: 880, dur: 0.13, vol: 0.44, delay: 0.045, fmRatio: 2, fmDepth: 1.2, shimmer: 0.004 }
        ],
        [
            { wave: 'fm', f1: 370, f2: 195, dur: 0.09, vol: 0.42, fmRatio: 1.5, fmDepth: 1.8, decay: 0.015 },
            { wave: 'fm', f1: 659, f2: 988, dur: 0.13, vol: 0.44, delay: 0.045, fmRatio: 2, fmDepth: 1.2, shimmer: 0.004 }
        ],
        [
            { wave: 'fm', f1: 311, f2: 165, dur: 0.09, vol: 0.42, fmRatio: 1.5, fmDepth: 1.8, decay: 0.015 },
            { wave: 'fm', f1: 523, f2: 784, dur: 0.13, vol: 0.44, delay: 0.045, fmRatio: 2, fmDepth: 1.2, shimmer: 0.004 }
        ]
    ],

    // Esplosione / Bomba / Buco Nero / Affondata: sub-bass + crackle filtrato + sweep
    explode: [
        [
            { wave: 'sine', f1: 120, f2: 34, dur: 0.36, vol: 0.62, attackMs: 3, decay: 0.008 },
            { wave: 'noise', dur: 0.34, vol: 0.48, cutoff: 0.32, attackMs: 2, decay: 0.01 },
            { wave: 'sawtooth', f1: 170, f2: 46, dur: 0.24, vol: 0.28, delay: 0.02, decay: 0.015 }
        ],
        [
            { wave: 'sine', f1: 135, f2: 38, dur: 0.36, vol: 0.62, attackMs: 3, decay: 0.008 },
            { wave: 'noise', dur: 0.34, vol: 0.48, cutoff: 0.38, attackMs: 2, decay: 0.01 },
            { wave: 'sawtooth', f1: 190, f2: 52, dur: 0.24, vol: 0.28, delay: 0.02, decay: 0.015 }
        ]
    ],

    // Fusione cristallina (2048, doppia chiusura Punti & Linee, 3 varianti)
    merge: [
        [
            { wave: 'fm', f1: 523, f2: 784, dur: 0.11, vol: 0.42, fmRatio: 2, fmDepth: 0.9, shimmer: 0.003 },
            { wave: 'sine', f1: 1046, f2: 1174, dur: 0.14, vol: 0.32, delay: 0.04, decay: 0.015 }
        ],
        [
            { wave: 'fm', f1: 587, f2: 880, dur: 0.11, vol: 0.42, fmRatio: 2, fmDepth: 0.9, shimmer: 0.003 },
            { wave: 'sine', f1: 1174, f2: 1318, dur: 0.14, vol: 0.32, delay: 0.04, decay: 0.015 }
        ],
        [
            { wave: 'fm', f1: 659, f2: 988, dur: 0.11, vol: 0.42, fmRatio: 2, fmDepth: 0.9, shimmer: 0.003 },
            { wave: 'sine', f1: 1318, f2: 1568, dur: 0.14, vol: 0.32, delay: 0.04, decay: 0.015 }
        ]
    ],

    // Cassaforte / Codice confermato (Mastermind)
    vault: [
        [
            { wave: 'noise', dur: 0.02, vol: 0.24, cutoff: 0.7, attackMs: 1, decay: 0.01 },
            { wave: 'fm', f1: 660, f2: 660, dur: 0.08, vol: 0.36, delay: 0.02, fmRatio: 3.5, fmDepth: 1.4 },
            { wave: 'fm', f1: 990, f2: 1320, dur: 0.16, vol: 0.4, delay: 0.09, fmRatio: 2, fmDepth: 0.8, shimmer: 0.004 }
        ]
    ],

    // Piccola vittoria / Punto / Conferma importante
    'win-small': [
        [
            { wave: 'fm', f1: 523, f2: 523, dur: 0.12, vol: 0.42, fmRatio: 2, fmDepth: 0.8, delay: 0 },
            { wave: 'fm', f1: 659, f2: 659, dur: 0.12, vol: 0.42, fmRatio: 2, fmDepth: 0.8, delay: 0.065 },
            { wave: 'sine', f1: 988, f2: 1046, dur: 0.24, vol: 0.44, delay: 0.13, shimmer: 0.005, decay: 0.012 }
        ],
        [
            { wave: 'fm', f1: 587, f2: 587, dur: 0.12, vol: 0.42, fmRatio: 2, fmDepth: 0.8, delay: 0 },
            { wave: 'fm', f1: 740, f2: 740, dur: 0.12, vol: 0.42, fmRatio: 2, fmDepth: 0.8, delay: 0.065 },
            { wave: 'sine', f1: 1108, f2: 1174, dur: 0.24, vol: 0.44, delay: 0.13, shimmer: 0.005, decay: 0.012 }
        ]
    ],

    // Boss Battle: ottone synth grave + risonanza epica
    boss: [
        [
            { wave: 'sawtooth', f1: 110, f2: 110, dur: 0.18, vol: 0.34, shimmer: 0.007, decay: 0.04 },
            { wave: 'sawtooth', f1: 131, f2: 131, dur: 0.18, vol: 0.34, delay: 0.15, shimmer: 0.007, decay: 0.04 },
            { wave: 'sawtooth', f1: 165, f2: 82, dur: 0.42, vol: 0.42, delay: 0.30, shimmer: 0.008, decay: 0.01 },
            { wave: 'noise', dur: 0.22, vol: 0.2, cutoff: 0.25, delay: 0.30, decay: 0.02 }
        ]
    ],

    // Trofeo sbloccato: campane cosmiche shimmer
    achievement: [
        [
            { wave: 'fm', f1: 587, f2: 587, dur: 0.14, vol: 0.38, fmRatio: 3, fmDepth: 1.0, delay: 0 },
            { wave: 'fm', f1: 740, f2: 740, dur: 0.14, vol: 0.38, fmRatio: 3, fmDepth: 1.0, delay: 0.075 },
            { wave: 'fm', f1: 880, f2: 880, dur: 0.16, vol: 0.4, fmRatio: 3, fmDepth: 1.0, delay: 0.15 },
            { wave: 'fm', f1: 1174, f2: 1174, dur: 0.36, vol: 0.44, fmRatio: 2, fmDepth: 0.7, delay: 0.225, shimmer: 0.006, decay: 0.01 },
            { wave: 'sine', f1: 1760, f2: 1760, dur: 0.32, vol: 0.2, delay: 0.24, shimmer: 0.008, decay: 0.012 }
        ]
    ],

    // Vittoria finale: fanfara armonica con accordo finale brillante
    victory: [
        [
            { wave: 'triangle', f1: 440, f2: 440, dur: 0.14, vol: 0.44, shimmer: 0.004, delay: 0 },
            { wave: 'triangle', f1: 554, f2: 554, dur: 0.14, vol: 0.44, shimmer: 0.004, delay: 0.085 },
            { wave: 'triangle', f1: 659, f2: 659, dur: 0.16, vol: 0.46, shimmer: 0.004, delay: 0.17 },
            { wave: 'fm', f1: 880, f2: 880, dur: 0.44, vol: 0.46, fmRatio: 2, fmDepth: 0.6, shimmer: 0.006, delay: 0.26, decay: 0.01 },
            { wave: 'sine', f1: 1108, f2: 1108, dur: 0.4, vol: 0.24, delay: 0.28, shimmer: 0.005, decay: 0.012 },
            { wave: 'sine', f1: 1318, f2: 1318, dur: 0.4, vol: 0.22, delay: 0.30, shimmer: 0.005, decay: 0.012 }
        ]
    ],

    // Errore morbido (doppio colpetto sordo, non fastidioso)
    error: [
        [
            { wave: 'triangle', f1: 165, f2: 115, dur: 0.09, vol: 0.38, attackMs: 2, decay: 0.02 },
            { wave: 'triangle', f1: 130, f2: 88, dur: 0.12, vol: 0.36, delay: 0.075, attackMs: 2, decay: 0.015 }
        ]
    ]
};

function pickRecipeVariant(type) {
    const list = SOUND_RECIPES[type];
    if (!Array.isArray(list) || list.length === 0) return null;
    if (list.length === 1) return { key: `${type}#0`, notes: list[0] };
    const prev = _lastVariantIdx[type] ?? -1;
    let idx = Math.floor(Math.random() * list.length);
    if (idx === prev) idx = (idx + 1) % list.length;
    _lastVariantIdx[type] = idx;
    return { key: `${type}#${idx}`, notes: list[idx] };
}

function getWavUri(type) {
    const picked = pickRecipeVariant(type);
    if (!picked) return null;
    if (!WAV_CACHE[picked.key]) {
        WAV_CACHE[picked.key] = synthNotesToWav(picked.notes);
    }
    return { uri: WAV_CACHE[picked.key], notes: picked.notes };
}

function ensureAudioPool() {
    if (typeof Audio === 'undefined' || AUDIO_POOL.length > 0) return;
    for (let i = 0; i < POOL_SIZE; i++) {
        try {
            const el = new Audio();
            el.preload = 'auto';
            el.setAttribute('playsinline', '');
            el.setAttribute('webkit-playsinline', '');
            AUDIO_POOL.push(el);
        } catch (e) {
            break;
        }
    }
}

export function loadAudioSettings() {
    try {
        const savedMode = localStorage.getItem('ua_audio_mode');
        const legacySound = localStorage.getItem('tris2_sound');
        if (savedMode && ['full', 'moves', 'mute'].includes(savedMode)) {
            audioMode = savedMode;
        } else if (legacySound === '0') {
            audioMode = 'mute';
        }
        const savedVol = localStorage.getItem('ua_audio_vol');
        if (savedVol !== null && !isNaN(Number(savedVol))) {
            audioVolume = Math.max(0, Math.min(1, Number(savedVol) / 100));
            if (audioVolume === 0 && audioMode !== 'mute') audioVolume = 0.8;
        }
        const savedVibe = localStorage.getItem('tris2_vibe');
        if (savedVibe === '0') vibeEnabled = false;
        const savedBgm = localStorage.getItem('ua_bgm_enabled');
        if (savedBgm === '0') bgmEnabled = false;
    } catch (e) {}
    ensureAudioPool();
    // Pre-genera i suoni più frequenti
    ['unlock', 'pop', 'flip', 'win-small', 'victory', 'error'].forEach(getWavUri);
    updateAudioUI();
    bindGlobalAudioUnlock();
}

export function updateAudioUI() {
    const modeSel = document.getElementById('audio-mode-select');
    if (modeSel) modeSel.value = audioMode;
    ['full', 'moves', 'mute'].forEach(m => {
        const pill = document.getElementById(`audio-pill-${m}`);
        if (pill) pill.classList.toggle('active', m === audioMode);
    });
    const volSlider = document.getElementById('audio-volume-slider');
    if (volSlider) volSlider.value = Math.round(audioVolume * 100);
    const volLbl = document.getElementById('audio-volume-label');
    if (volLbl) volLbl.textContent = `${Math.round(audioVolume * 100)}%`;
    const vibeEl = document.getElementById('vibe-toggle');
    if (vibeEl) vibeEl.checked = vibeEnabled;
    const vibePill = document.getElementById('vibe-status-pill');
    if (vibePill) {
        vibePill.textContent = vibeEnabled ? 'ON' : 'OFF';
        vibePill.className = vibeEnabled
            ? 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
            : 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-700/60 border border-slate-500/40 text-slate-400';
    }
    const bgmEl = document.getElementById('bgm-toggle');
    if (bgmEl) bgmEl.checked = bgmEnabled;
    const bgmPill = document.getElementById('bgm-status-pill');
    if (bgmPill) {
        bgmPill.textContent = bgmEnabled ? 'ON' : 'OFF';
        bgmPill.className = bgmEnabled
            ? 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
            : 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-700/60 border border-slate-500/40 text-slate-400';
    }
}

function buildAmbientCyberBgmUri() {
    if (_bgmWavUri) return _bgmWavUri;
    // Composizione Cyber-Arcade completa da 3m 12s (80 battute a 100 BPM = 192s, 6 sezioni)
    const SR = 11025;
    const BEAT = 0.6;
    const BAR = BEAT * 4; // 2.4s
    const TOTAL_BARS = 80;
    const totalDur = TOTAL_BARS * BAR; // 192s
    const totalSamples = Math.floor(totalDur * SR);
    const mix = new Float32Array(totalSamples);

    const N = {
        E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00, B2: 123.47,
        C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, Gs3: 207.65, A3: 220.00, B3: 246.94,
        C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, Gs4: 415.30, A4: 440.00, B4: 493.88,
        C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00
    };

    const addTone = (f, startSec, durSec, vol, wave = 'sine', attackSec = 0.05, cutoff = 0.22) => {
        const startIdx = Math.floor(startSec * SR);
        const len = Math.max(1, Math.floor(durSec * SR));
        const att = Math.max(1, Math.floor(attackSec * SR));
        const rel = Math.max(1, Math.floor(Math.min(0.45, durSec * 0.48) * SR));
        let phase = 0;
        let lp = 0;
        for (let i = 0; i < len; i++) {
            const idx = (startIdx + i) % totalSamples;
            const envA = Math.min(1, i / att);
            const envR = i > (len - rel) ? Math.max(0, (len - i) / rel) : 1;
            const env = envA * envR;
            phase += f / SR;
            const p = phase - Math.floor(phase);
            let raw;
            if (wave === 'triangle') raw = 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25));
            else if (wave === 'softsaw') raw = Math.sin(p * Math.PI * 2) * 0.72 + (2 * p - 1) * 0.28;
            else raw = Math.sin(p * Math.PI * 2);
            lp = lp + cutoff * (raw - lp);
            mix[idx] += lp * env * vol;
        }
    };

    const addSoftKick = (startSec, vol = 0.16) => {
        const startIdx = Math.floor(startSec * SR);
        const len = Math.floor(0.16 * SR);
        let phase = 0;
        for (let i = 0; i < len; i++) {
            const t = i / len;
            const f = 115 * Math.pow(0.32, t);
            phase += f / SR;
            const env = Math.min(1, i / 25) * Math.pow(0.01, t);
            mix[(startIdx + i) % totalSamples] += Math.sin(phase * Math.PI * 2) * env * vol;
        }
    };

    const addSoftHat = (startSec, vol = 0.035) => {
        const startIdx = Math.floor(startSec * SR);
        const len = Math.floor(0.05 * SR);
        let hp = 0;
        let prev = 0;
        for (let i = 0; i < len; i++) {
            const n = Math.random() * 2 - 1;
            hp = 0.78 * (hp + n - prev);
            prev = n;
            const env = Math.pow(0.02, i / len);
            mix[(startIdx + i) % totalSamples] += hp * env * vol;
        }
    };

    const progMain = [
        { bass: N.A2, pad: [N.A3, N.C4, N.E4, N.G4], arp: [N.A3, N.E4, N.G4, N.C5, N.E5, N.C5, N.G4, N.E4] },
        { bass: N.F2, pad: [N.F3, N.A3, N.C4, N.E4], arp: [N.F3, N.C4, N.E4, N.A4, N.C5, N.A4, N.E4, N.C4] },
        { bass: N.C3, pad: [N.C4, N.E4, N.G4, N.B4], arp: [N.C4, N.G4, N.B4, N.E5, N.G5, N.E5, N.B4, N.G4] },
        { bass: N.G2, pad: [N.G3, N.B3, N.D4, N.E4], arp: [N.G3, N.D4, N.E4, N.B4, N.D5, N.B4, N.E4, N.D4] }
    ];
    const progAlt = [
        { bass: N.D3, pad: [N.D4, N.F4, N.A4, N.C5], arp: [N.D4, N.A4, N.C5, N.F5, N.A4, N.F4, N.C5, N.A4] },
        { bass: N.A2, pad: [N.A3, N.C4, N.E4, N.G4], arp: [N.A3, N.E4, N.G4, N.C5, N.E5, N.C5, N.G4, N.E4] },
        { bass: N.F2, pad: [N.F3, N.A3, N.C4, N.E4], arp: [N.F3, N.C4, N.E4, N.A4, N.C5, N.A4, N.E4, N.C4] },
        { bass: N.E2, pad: [N.E3, N.Gs3, N.B3, N.D4], arp: [N.E3, N.B3, N.D4, N.Gs4, N.B4, N.Gs4, N.D4, N.B3] }
    ];
    const progBridge = [
        { bass: N.F2, pad: [N.F3, N.A3, N.C4, N.E4], arp: [N.F4, N.A4, N.C5, N.E5, N.C5, N.A4, N.F4, N.C4] },
        { bass: N.G2, pad: [N.G3, N.B3, N.D4, N.F4], arp: [N.G4, N.B4, N.D5, N.F5, N.D5, N.B4, N.G4, N.D4] },
        { bass: N.E2, pad: [N.E3, N.G3, N.B3, N.D4], arp: [N.E4, N.G4, N.B4, N.D5, N.B4, N.G4, N.E4, N.B3] },
        { bass: N.A2, pad: [N.A3, N.C4, N.E4, N.G4], arp: [N.A4, N.C5, N.E5, N.G5, N.E5, N.C5, N.A4, N.E4] }
    ];

    const leadChorus = [
        [N.E5, N.G5, N.E5, N.C5, N.D5, N.C5, N.A4, null],
        [N.A4, N.C5, N.E5, N.F5, N.E5, N.C5, N.A4, null],
        [N.G4, N.C5, N.E5, N.G5, N.E5, N.D5, N.C5, null],
        [N.D5, N.E5, N.D5, N.B4, N.G4, N.A4, N.B4, null]
    ];
    const leadClimax = [
        [N.A5, N.G5, N.E5, N.C5, N.D5, N.E5, N.G5, N.E5],
        [N.F5, N.E5, N.C5, N.A4, N.C5, N.E5, N.F5, N.E5],
        [N.G5, N.E5, N.D5, N.C5, N.E5, N.G5, N.A5, N.G5],
        [N.E5, N.D5, N.B4, N.G4, N.A4, N.B4, N.D5, N.B4]
    ];

    for (let bar = 0; bar < TOTAL_BARS; bar++) {
        const tBar = bar * BAR;
        const isIntro = bar < 8;
        const isGrooveA = bar >= 8 && bar < 24;
        const isChorus = bar >= 24 && bar < 40;
        const isBridge = bar >= 40 && bar < 56;
        const isClimax = bar >= 56 && bar < 72;
        const isOutro = bar >= 72;

        const phraseBar = bar % 8;
        let ch;
        if (isBridge) ch = progBridge[bar % 4];
        else if ((isGrooveA || isClimax) && phraseBar >= 4) ch = progAlt[bar % 4];
        else ch = progMain[bar % 4];

        // Warm Pad
        const padVol = isIntro || isOutro ? 0.08 : (isBridge ? 0.075 : 0.095);
        ch.pad.forEach((pf, pi) => {
            addTone(pf, tBar + pi * 0.04, BAR * 0.98, padVol, 'sine', 0.32, 0.16);
        });

        // Bassline
        if (!isIntro && !isOutro) {
            if (isBridge) {
                addTone(ch.bass, tBar, BAR * 0.9, 0.18, 'triangle', 0.08, 0.14);
            } else {
                for (let b = 0; b < 4; b++) {
                    const f = (b === 2 && (isChorus || isClimax)) ? ch.bass * 1.5 : ch.bass;
                    addTone(f, tBar + b * BEAT, BEAT * 0.82, 0.19, 'triangle', 0.03, 0.16);
                }
            }
        } else {
            addTone(ch.bass, tBar, BAR * 0.95, 0.14, 'sine', 0.25, 0.12);
        }

        // Arpeggio / Pluck
        if (isIntro || isOutro) {
            [0, 2, 4, 6].forEach((step) => {
                addTone(ch.arp[step], tBar + step * (BEAT * 0.5), 0.75, 0.085, 'sine', 0.03, 0.26);
            });
        } else {
            ch.arp.forEach((af, ai) => {
                const vel = isBridge ? 0.08 : 0.095;
                addTone(af, tBar + ai * (BEAT * 0.5), 0.45, vel, isChorus || isClimax ? 'softsaw' : 'sine', 0.02, 0.25);
            });
        }

        // Melodia Lead (Chorus & Climax)
        if (isChorus || isClimax) {
            const mel = (isClimax ? leadClimax : leadChorus)[bar % 4];
            mel.forEach((mf, mi) => {
                if (mf) addTone(mf, tBar + mi * (BEAT * 0.5), 0.55, isClimax ? 0.11 : 0.095, 'triangle', 0.03, 0.28);
            });
        }

        // Soft Percussion (Groove, Chorus, Climax)
        if (!isIntro && !isOutro && !isBridge) {
            addSoftKick(tBar, 0.14);
            addSoftKick(tBar + BEAT * 2, 0.12);
            for (let h = 0; h < 8; h++) {
                if (h % 2 === 1) addSoftHat(tBar + h * (BEAT * 0.5), isClimax ? 0.04 : 0.028);
            }
        }
    }

    const fadeSamples = Math.floor(0.04 * SR);
    for (let i = 0; i < fadeSamples; i++) {
        const k = i / fadeSamples;
        mix[i] *= k;
        mix[totalSamples - 1 - i] *= k;
    }

    _bgmWavUri = encodeWavBase64(mix, SR);
    return _bgmWavUri;
}

export function syncBgmPlayback() {
    if (typeof Audio === 'undefined') return;
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
    const shouldPlay = audioMode === 'full' && audioVolume > 0.01 && visible;
    if (!shouldPlay) {
        if (_bgmAudioEl && !_bgmAudioEl.paused) _bgmAudioEl.pause();
        return;
    }
    try {
        if (!_bgmAudioEl) {
            _bgmAudioEl = new Audio();
            _bgmAudioEl.loop = true;
            _bgmAudioEl.preload = 'auto';
            _bgmAudioEl.setAttribute('playsinline', '');
            _bgmAudioEl.setAttribute('webkit-playsinline', '');
            _bgmAudioEl.src = buildAmbientCyberBgmUri();
        }
        _bgmAudioEl.volume = Math.max(0.03, Math.min(0.32, audioVolume * 0.24));
        if (_bgmAudioEl.paused) {
            const p = _bgmAudioEl.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
        }
    } catch (e) {}
}

export function initAudio() {
    try {
        ensureAudioPool();
        if (!_poolUnlocked && typeof Audio !== 'undefined') {
            const silent = getWavUri('unlock');
            if (silent?.uri) {
                if (!_unlockAudioEl) {
                    _unlockAudioEl = new Audio();
                    _unlockAudioEl.preload = 'auto';
                    _unlockAudioEl.setAttribute('playsinline', '');
                    _unlockAudioEl.setAttribute('webkit-playsinline', '');
                }
                _unlockAudioEl.src = silent.uri;
                _unlockAudioEl.volume = 0.01;
                const pr = _unlockAudioEl.play();
                if (pr && typeof pr.then === 'function') {
                    pr.then(() => { _poolUnlocked = true; }).catch(() => {});
                } else {
                    _poolUnlocked = true;
                }
            }
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx || audioCtx.state === 'closed') {
            audioCtx = new AC();
        }
        if (audioCtx.state !== 'running') {
            audioCtx.resume().catch(() => {});
        }
    } catch (e) {}
    syncBgmPlayback();
}

export function bindGlobalAudioUnlock() {
    if (_unlockBound || typeof window === 'undefined') return;
    _unlockBound = true;
    const unlock = () => {
        if (audioMode === 'mute') return;
        initAudio();
    };
    ['pointerdown', 'touchend', 'click', 'keydown'].forEach(ev => {
        window.addEventListener(ev, unlock, { passive: true, capture: true });
    });
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && audioMode !== 'mute') {
                _poolUnlocked = false;
                if (audioCtx && audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
            }
            syncBgmPlayback();
        });
    }
}

export function triggerVibe(ms = 35) {
    try {
        if (vibeEnabled && navigator.vibrate) navigator.vibrate(ms);
    } catch (e) {}
}

function playWebAudioFallback(type, prePickedNotes = null) {
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AC();
        const notes = prePickedNotes || pickRecipeVariant(type)?.notes;
        if (!notes) return;

        const emit = () => {
            if (!audioCtx || audioCtx.state !== 'running') return;
            const now = audioCtx.currentTime;
            notes.forEach(({ wave = 'sine', f1 = 440, f2 = f1, dur = 0.1, vol = 0.45, delay = 0, cutoff = 0.25 }) => {
                const start = now + delay;
                const peak = Math.max(0.008, vol * 0.42 * audioVolume);
                const gain = audioCtx.createGain();
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.linearRampToValueAtTime(peak, start + 0.004);
                gain.gain.exponentialRampToValueAtTime(0.002, start + dur);
                gain.connect(audioCtx.destination);

                if (wave === 'noise') {
                    const len = Math.max(1, Math.floor(dur * audioCtx.sampleRate));
                    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
                    const ch = buf.getChannelData(0);
                    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
                    const src = audioCtx.createBufferSource();
                    src.buffer = buf;
                    const filter = audioCtx.createBiquadFilter();
                    filter.type = 'lowpass';
                    filter.frequency.setValueAtTime(Math.max(250, cutoff * 6000), start);
                    src.connect(filter);
                    filter.connect(gain);
                    src.start(start);
                    src.stop(start + dur);
                } else {
                    const osc = audioCtx.createOscillator();
                    osc.type = wave === 'fm' ? 'sine' : wave;
                    osc.connect(gain);
                    osc.frequency.setValueAtTime(f1, start);
                    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), start + dur);
                    osc.start(start);
                    osc.stop(start + dur);
                }
            });
        };

        if (audioCtx.state === 'running') emit();
        else audioCtx.resume().then(emit).catch(() => {});
    } catch (e) {}
}

export function playSound(type) {
    if (audioMode === 'mute' || audioVolume <= 0.01) return;
    if (audioMode === 'moves' && !MOVE_SOUNDS.has(type)) return;
    const res = getWavUri(type);
    if (!res) return;

    ensureAudioPool();
    if (AUDIO_POOL.length > 0) {
        const el = AUDIO_POOL[_poolIdx % AUDIO_POOL.length];
        _poolIdx = (_poolIdx + 1) % AUDIO_POOL.length;
        try {
            el.pause();
            el.src = res.uri;
            el.volume = Math.max(0.05, Math.min(1, audioVolume));
            const p = el.play();
            if (p && typeof p.then === 'function') {
                p.then(() => { _poolUnlocked = true; }).catch(() => {
                    playWebAudioFallback(type, res.notes);
                });
                return;
            }
            return;
        } catch (e) {
            playWebAudioFallback(type, res.notes);
            return;
        }
    }
    playWebAudioFallback(type, res.notes);
}

export function testAudioNow() {
    if (audioMode === 'mute') setAudioMode('full');
    if (audioVolume < 0.2) setAudioVolume(80);
    _poolUnlocked = false;
    initAudio();
    playSound('win-small');
    triggerVibe([20, 30, 40]);
}

export function setAudioMode(mode) {
    if (!['full', 'moves', 'mute'].includes(mode)) return;
    audioMode = mode;
    try {
        localStorage.setItem('ua_audio_mode', audioMode);
        localStorage.setItem('tris2_sound', audioMode === 'mute' ? '0' : '1');
    } catch (e) {}
    updateAudioUI();
    syncBgmPlayback();
    if (audioMode !== 'mute') { initAudio(); playSound('pop'); }
}

export function setAudioVolume(val) {
    const num = Math.max(0, Math.min(100, parseInt(val, 10) || 0));
    audioVolume = num / 100;
    try { localStorage.setItem('ua_audio_vol', String(num)); } catch (e) {}
    updateAudioUI();
    syncBgmPlayback();
    if (audioMode !== 'mute' && num > 0) { initAudio(); playSound('pop'); }
}

export function stepAudioVolume(delta) {
    const cur = Math.round(audioVolume * 100);
    setAudioVolume(Math.max(0, Math.min(100, cur + (Number(delta) || 0))));
}

export function toggleVibration() {
    const el = document.getElementById('vibe-toggle');
    vibeEnabled = el ? el.checked : true;
    try { localStorage.setItem('tris2_vibe', vibeEnabled ? '1' : '0'); } catch (e) {}
    updateAudioUI();
    if (vibeEnabled) triggerVibe(30);
    playSound('pop');
}

export function toggleBgm() {
    const el = document.getElementById('bgm-toggle');
    bgmEnabled = el ? el.checked : !bgmEnabled;
    try { localStorage.setItem('ua_bgm_enabled', bgmEnabled ? '1' : '0'); } catch (e) {}
    updateAudioUI();
    syncBgmPlayback();
    playSound('pop');
}
