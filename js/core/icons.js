// =========================================================================
// ULTIMATE ARCADE — CENTRALIZED NEON SVG GAME ICONS REGISTRY
// Ogni gioco registra qui (o via registerGameIcon) la sua icona vettoriale
// usata automaticamente sia nella Sala Giochi sia nel Menu Principale!
// =========================================================================

export const GAME_ICONS = {
    tris: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="7" y="7" width="14" height="14" rx="3" stroke="#22d3ee" stroke-opacity="0.7" stroke-width="2" fill="rgba(34,211,238,0.12)"/>
        <rect x="25" y="7" width="14" height="14" rx="3" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.8"/>
        <rect x="43" y="7" width="14" height="14" rx="3" stroke="#e879f9" stroke-opacity="0.7" stroke-width="2" fill="rgba(232,121,249,0.12)"/>
        <rect x="7" y="25" width="14" height="14" rx="3" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.8"/>
        <rect x="25" y="25" width="14" height="14" rx="3" stroke="#fbbf24" stroke-width="2.2" fill="rgba(251,191,36,0.16)"/>
        <rect x="43" y="25" width="14" height="14" rx="3" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.8"/>
        <rect x="7" y="43" width="14" height="14" rx="3" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.8"/>
        <rect x="25" y="43" width="14" height="14" rx="3" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.8"/>
        <rect x="43" y="43" width="14" height="14" rx="3" stroke="#22d3ee" stroke-opacity="0.7" stroke-width="2" fill="rgba(34,211,238,0.12)"/>
        <path d="M11 11L17 17M17 11L11 17" stroke="#22d3ee" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M29 29L35 35M35 29L29 35" stroke="#22d3ee" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M47 47L53 53M53 47L47 53" stroke="#22d3ee" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="50" cy="14" r="3.5" stroke="#e879f9" stroke-width="2.2"/>
    </svg>`,
    connect4: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="6" y="10" width="52" height="44" rx="8" stroke="currentColor" stroke-opacity="0.35" stroke-width="2.5" fill="rgba(15,23,42,0.45)"/>
        <circle cx="18" cy="44" r="5" fill="#22d3ee"/><circle cx="32" cy="44" r="5" fill="#e879f9"/><circle cx="46" cy="44" r="5" fill="#22d3ee"/>
        <circle cx="18" cy="32" r="5" fill="#e879f9"/><circle cx="32" cy="32" r="5" fill="#22d3ee"/><circle cx="46" cy="32" r="5" fill="#e879f9"/>
        <circle cx="18" cy="20" r="5" fill="rgba(148,163,184,0.22)"/><circle cx="32" cy="20" r="5" fill="#22d3ee"/><circle cx="46" cy="20" r="5" fill="rgba(148,163,184,0.22)"/>
    </svg>`,
    gomoku: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <path d="M16 10V54M32 10V54M48 10V54M10 16H54M10 32H54M10 48H54" stroke="currentColor" stroke-opacity="0.25" stroke-width="2" stroke-linecap="round"/>
        <path d="M12 12L20 20M20 12L12 20" stroke="#22d3ee" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M28 28L36 36M36 28L28 36" stroke="#22d3ee" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M44 44L52 52M52 44L44 52" stroke="#22d3ee" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="48" cy="16" r="5.5" stroke="#e879f9" stroke-width="3"/>
        <circle cx="16" cy="48" r="5.5" stroke="#e879f9" stroke-width="3"/>
    </svg>`,
    checkers: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="24" height="24" rx="4" fill="rgba(251,191,36,0.14)"/>
        <rect x="32" y="32" width="24" height="24" rx="4" fill="rgba(251,191,36,0.14)"/>
        <circle cx="20" cy="20" r="9" fill="#e879f9" fill-opacity="0.25" stroke="#e879f9" stroke-width="2.5"/>
        <circle cx="44" cy="44" r="10" fill="#22d3ee" fill-opacity="0.25" stroke="#22d3ee" stroke-width="2.5"/>
        <path d="M39 46L41 40L44 43L47 40L49 46H39Z" fill="#fbbf24"/>
    </svg>`,
    othello: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="48" height="48" rx="8" stroke="currentColor" stroke-opacity="0.28" stroke-width="2"/>
        <path d="M32 8V56M8 32H56" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.8"/>
        <circle cx="20" cy="20" r="8" fill="#22d3ee"/>
        <circle cx="44" cy="44" r="8" fill="#22d3ee"/>
        <circle cx="44" cy="20" r="8" fill="#e879f9"/>
        <circle cx="20" cy="44" r="8" fill="#e879f9"/>
    </svg>`,
    battleship: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <circle cx="32" cy="32" r="22" stroke="#10b981" stroke-opacity="0.35" stroke-width="2"/>
        <circle cx="32" cy="32" r="12" stroke="#10b981" stroke-opacity="0.55" stroke-width="2"/>
        <path d="M32 6V58M6 32H58" stroke="#10b981" stroke-opacity="0.3" stroke-width="1.8"/>
        <path d="M32 32L47 17" stroke="#22d3ee" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="42" cy="22" r="3.5" fill="#ef4444"/>
        <circle cx="23" cy="39" r="3" fill="#22d3ee"/>
    </svg>`,
    game2048: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="7" y="7" width="22" height="22" rx="6" fill="rgba(34,211,238,0.18)" stroke="#22d3ee" stroke-width="2"/>
        <rect x="35" y="7" width="22" height="22" rx="6" fill="rgba(232,121,249,0.18)" stroke="#e879f9" stroke-width="2"/>
        <rect x="7" y="35" width="22" height="22" rx="6" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="2"/>
        <rect x="35" y="35" width="22" height="22" rx="6" fill="rgba(99,102,241,0.32)" stroke="#818cf8" stroke-width="2.2"/>
        <text x="18" y="22" text-anchor="middle" fill="#22d3ee" font-size="11" font-weight="800" font-family="Inter,sans-serif">2</text>
        <text x="46" y="22" text-anchor="middle" fill="#e879f9" font-size="11" font-weight="800" font-family="Inter,sans-serif">4</text>
        <text x="18" y="50" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="800" font-family="Inter,sans-serif">8</text>
        <text x="46" y="49" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800" font-family="Inter,sans-serif">2048</text>
    </svg>`,
    memory: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="10" y="14" width="26" height="36" rx="6" transform="rotate(-8 10 14)" fill="rgba(232,121,249,0.18)" stroke="#e879f9" stroke-width="2.2"/>
        <rect x="28" y="14" width="26" height="36" rx="6" transform="rotate(6 28 14)" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" stroke-width="2.2"/>
        <path d="M40 25L35 34H41L37 42L46 31H40L44 25H40Z" fill="#fbbf24"/>
    </svg>`,
    backgammon: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="7" y="9" width="50" height="46" rx="7" stroke="currentColor" stroke-opacity="0.32" stroke-width="2.2" fill="rgba(15,23,42,0.45)"/>
        <path d="M32 9V55" stroke="currentColor" stroke-opacity="0.35" stroke-width="2.2"/>
        <path d="M12 11L17 30L22 11Z" fill="#22d3ee" fill-opacity="0.55"/>
        <path d="M42 11L47 30L52 11Z" fill="#e879f9" fill-opacity="0.55"/>
        <path d="M12 53L17 34L22 53Z" fill="#e879f9" fill-opacity="0.55"/>
        <path d="M42 53L47 34L52 53Z" fill="#22d3ee" fill-opacity="0.55"/>
        <circle cx="17" cy="48" r="4" fill="#22d3ee"/>
        <circle cx="47" cy="16" r="4" fill="#e879f9"/>
        <rect x="27" y="27" width="10" height="10" rx="2.5" fill="#fbbf24"/>
        <circle cx="30" cy="30" r="1.2" fill="#0f172a"/><circle cx="34" cy="34" r="1.2" fill="#0f172a"/>
    </svg>`,
    domino: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="19" y="7" width="26" height="50" rx="6" fill="rgba(34,211,238,0.14)" stroke="#22d3ee" stroke-width="2.4"/>
        <line x1="22" y1="32" x2="42" y2="32" stroke="#22d3ee" stroke-opacity="0.65" stroke-width="2"/>
        <circle cx="27" cy="16" r="2.7" fill="#22d3ee"/><circle cx="37" cy="24" r="2.7" fill="#22d3ee"/>
        <circle cx="27" cy="40" r="2.7" fill="#e879f9"/><circle cx="37" cy="40" r="2.7" fill="#e879f9"/>
        <circle cx="27" cy="49" r="2.7" fill="#e879f9"/><circle cx="37" cy="49" r="2.7" fill="#e879f9"/>
    </svg>`,
    mancala: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="5" y="16" width="54" height="32" rx="14" stroke="#10b981" stroke-opacity="0.65" stroke-width="2.3" fill="rgba(16,185,129,0.12)"/>
        <rect x="9" y="21" width="8" height="22" rx="4" fill="rgba(232,121,249,0.28)" stroke="#e879f9" stroke-width="1.6"/>
        <rect x="47" y="21" width="8" height="22" rx="4" fill="rgba(34,211,238,0.28)" stroke="#22d3ee" stroke-width="1.6"/>
        <circle cx="24" cy="26" r="3.4" fill="#fbbf24"/><circle cx="32" cy="26" r="3.4" fill="#22d3ee"/><circle cx="40" cy="26" r="3.4" fill="#e879f9"/>
        <circle cx="24" cy="38" r="3.4" fill="#22d3ee"/><circle cx="32" cy="38" r="3.4" fill="#fbbf24"/><circle cx="40" cy="38" r="3.4" fill="#10b981"/>
    </svg>`,
    yahtzee: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="9" y="12" width="28" height="28" rx="6" transform="rotate(-7 9 12)" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="2.3"/>
        <rect x="27" y="24" width="28" height="28" rx="6" transform="rotate(6 27 24)" fill="rgba(34,211,238,0.2)" stroke="#22d3ee" stroke-width="2.3"/>
        <circle cx="19" cy="20" r="2.4" fill="#fbbf24"/><circle cx="29" cy="29" r="2.4" fill="#fbbf24"/>
        <circle cx="36" cy="34" r="2.3" fill="#22d3ee"/><circle cx="46" cy="35" r="2.3" fill="#22d3ee"/>
        <circle cx="40.5" cy="40" r="2.3" fill="#22d3ee"/>
        <circle cx="35" cy="45" r="2.3" fill="#22d3ee"/><circle cx="45" cy="46" r="2.3" fill="#22d3ee"/>
    </svg>`,
    briscola: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="10" y="10" width="28" height="40" rx="5" transform="rotate(-7 10 10)" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-width="2.2"/>
        <rect x="25" y="13" width="28" height="40" rx="5" transform="rotate(6 25 13)" fill="rgba(244,63,94,0.18)" stroke="#f43f5e" stroke-width="2.2"/>
        <circle cx="38" cy="33" r="7" fill="#fbbf24" fill-opacity="0.28" stroke="#fbbf24" stroke-width="2"/>
        <path d="M38 28L39.6 31.3L43.2 31.8L40.6 34.3L41.2 38L38 36.2L34.8 38L35.4 34.3L32.8 31.8L36.4 31.3Z" fill="#fbbf24"/>
    </svg>`,
    scopa: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="16" y="8" width="32" height="48" rx="6" fill="rgba(251,191,36,0.15)" stroke="#fbbf24" stroke-width="2.3"/>
        <circle cx="32" cy="32" r="10" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="2.2"/>
        <text x="32" y="37" text-anchor="middle" fill="#fbbf24" font-size="14" font-weight="900" font-family="monospace">7</text>
        <circle cx="22" cy="15" r="2" fill="#22d3ee"/><circle cx="42" cy="49" r="2" fill="#22d3ee"/>
    </svg>`,
    uno: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="14" y="8" width="36" height="48" rx="7" fill="rgba(239,68,68,0.2)" stroke="#ef4444" stroke-width="2.3"/>
        <ellipse cx="32" cy="32" rx="13" ry="19" transform="rotate(24 32 32)" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="2"/>
        <text x="32" y="37" text-anchor="middle" fill="#ffffff" font-size="14" font-weight="900" font-family="sans-serif">+4</text>
    </svg>`,
    blackjack: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="9" y="12" width="27" height="39" rx="5" transform="rotate(-8 9 12)" fill="rgba(16,185,129,0.16)" stroke="#10b981" stroke-width="2.2"/>
        <rect x="27" y="13" width="27" height="39" rx="5" transform="rotate(7 27 13)" fill="rgba(34,211,238,0.18)" stroke="#22d3ee" stroke-width="2.2"/>
        <text x="21" y="34" text-anchor="middle" fill="#10b981" font-size="13" font-weight="900" font-family="sans-serif">A♠</text>
        <text x="41" y="37" text-anchor="middle" fill="#22d3ee" font-size="13" font-weight="900" font-family="monospace">21</text>
    </svg>`,
    quarto: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="21" height="21" rx="5" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" stroke-width="2.3"/>
        <circle cx="18.5" cy="18.5" r="4.5" fill="#0f172a" stroke="#f8fafc" stroke-width="1.5"/>
        <circle cx="45.5" cy="18.5" r="10.5" fill="rgba(232,121,249,0.24)" stroke="#e879f9" stroke-width="2.3"/>
        <circle cx="45.5" cy="18.5" r="4.2" fill="#0f172a" stroke="#f8fafc" stroke-width="1.5"/>
        <circle cx="18.5" cy="45.5" r="7.5" fill="#22d3ee"/>
        <rect x="38" y="38" width="15" height="15" rx="4" fill="#fbbf24" stroke="#fde68a" stroke-width="1.8"/>
    </svg>`,
    dots: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="14" y="14" width="18" height="18" rx="3" fill="rgba(34,211,238,0.2)" stroke="#22d3ee" stroke-width="2.4"/>
        <rect x="32" y="32" width="18" height="18" rx="3" fill="rgba(232,121,249,0.2)" stroke="#e879f9" stroke-width="2.4"/>
        <line x1="32" y1="14" x2="50" y2="14" stroke="#fbbf24" stroke-width="2.4" stroke-dasharray="3 3"/>
        <line x1="50" y1="14" x2="50" y2="32" stroke="#fbbf24" stroke-width="2.4" stroke-dasharray="3 3"/>
        <circle cx="14" cy="14" r="3.4" fill="#f8fafc"/><circle cx="32" cy="14" r="3.4" fill="#f8fafc"/><circle cx="50" cy="14" r="3.4" fill="#fbbf24"/>
        <circle cx="14" cy="32" r="3.4" fill="#f8fafc"/><circle cx="32" cy="32" r="3.8" fill="#22d3ee"/><circle cx="50" cy="32" r="3.4" fill="#f8fafc"/>
        <circle cx="14" cy="50" r="3.4" fill="#f8fafc"/><circle cx="32" cy="50" r="3.4" fill="#f8fafc"/><circle cx="50" cy="50" r="3.4" fill="#e879f9"/>
    </svg>`,
    mastermind: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="7" y="9" width="50" height="46" rx="8" fill="rgba(15,23,42,0.55)" stroke="currentColor" stroke-opacity="0.32" stroke-width="2.2"/>
        <circle cx="16" cy="22" r="4.8" fill="#22d3ee"/><circle cx="28" cy="22" r="4.8" fill="#e879f9"/><circle cx="40" cy="22" r="4.8" fill="#fbbf24"/>
        <circle cx="50" cy="19" r="2.2" fill="#fbbf24"/><circle cx="50" cy="25" r="2.2" fill="#f8fafc"/>
        <circle cx="16" cy="39" r="4.8" fill="#10b981"/><circle cx="28" cy="39" r="4.8" fill="#818cf8"/><circle cx="40" cy="39" r="4.8" fill="#f43f5e"/>
        <circle cx="50" cy="36" r="2.2" fill="#fbbf24"/><circle cx="50" cy="42" r="2.2" fill="#fbbf24"/>
    </svg>`,
    quoridor: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="48" height="48" rx="7" fill="rgba(15,23,42,0.48)" stroke="currentColor" stroke-opacity="0.3" stroke-width="2"/>
        <path d="M24 8V56M40 8V56M8 24H56M8 40H56" stroke="currentColor" stroke-opacity="0.2" stroke-width="1.6"/>
        <line x1="10" y1="24" x2="38" y2="24" stroke="#fbbf24" stroke-width="4.2" stroke-linecap="round"/>
        <line x1="40" y1="26" x2="40" y2="54" stroke="#f59e0b" stroke-width="4.2" stroke-linecap="round"/>
        <circle cx="32" cy="48" r="5.5" fill="#22d3ee" stroke="#ecfeff" stroke-width="1.6"/>
        <circle cx="32" cy="16" r="5.5" fill="#e879f9" stroke="#fdf4ff" stroke-width="1.6"/>
    </svg>`,
    chess: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="48" height="48" rx="8" fill="rgba(15,23,42,0.5)" stroke="currentColor" stroke-opacity="0.32" stroke-width="2"/>
        <path d="M32 11V19M27.5 14.5H36.5" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
        <path d="M20 46C17 34 19 22 26 22C29 22 30.8 24.2 32 26.5C33.2 24.2 35 22 38 22C45 22 47 34 44 46Z" fill="rgba(34,211,238,0.25)" stroke="#22d3ee" stroke-width="2.6" stroke-linejoin="round"/>
        <rect x="16" y="46" width="32" height="5.5" rx="2.5" fill="#e879f9" fill-opacity="0.7" stroke="#f0abfc" stroke-width="1.8"/>
    </svg>`,
    sudoku: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="48" height="48" rx="8" fill="rgba(15,23,42,0.52)" stroke="#38bdf8" stroke-opacity="0.65" stroke-width="2.2"/>
        <path d="M24 8V56M40 8V56M8 24H56M8 40H56" stroke="#38bdf8" stroke-opacity="0.65" stroke-width="2"/>
        <text x="16" y="19" text-anchor="middle" fill="#22d3ee" font-size="11" font-weight="900">9</text>
        <text x="32" y="35" text-anchor="middle" fill="#fbbf24" font-size="12" font-weight="900">5</text>
        <text x="48" y="51" text-anchor="middle" fill="#e879f9" font-size="11" font-weight="900">1</text>
        <text x="48" y="19" text-anchor="middle" fill="#10b981" font-size="10" font-weight="800">4</text>
        <text x="16" y="51" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="800">7</text>
    </svg>`,
    matrixkiller: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="48" height="48" rx="8" fill="rgba(15,23,42,0.56)" stroke="#f43f5e" stroke-opacity="0.72" stroke-width="2.2"/>
        <path d="M13 13 H39 V29 H27 V42 H13 Z" stroke="#fb7185" stroke-width="2" stroke-dasharray="3.2 2.4" fill="rgba(244,63,94,0.14)"/>
        <path d="M31 33 H51 V51 H31 Z" stroke="#22d3ee" stroke-width="2" stroke-dasharray="3.2 2.4" fill="rgba(34,211,238,0.12)"/>
        <text x="17" y="21" text-anchor="middle" fill="#fda4af" font-size="7.5" font-weight="900">15</text>
        <text x="24" y="35" text-anchor="middle" fill="#f43f5e" font-size="12" font-weight="900">8</text>
        <text x="41" y="47" text-anchor="middle" fill="#22d3ee" font-size="12" font-weight="900">9</text>
        <text x="36" y="40" text-anchor="middle" fill="#67e8f9" font-size="7.5" font-weight="900">17</text>
    </svg>`,
    crown: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="48" height="48" rx="10" fill="rgba(15,23,42,0.56)" stroke="#fbbf24" stroke-opacity="0.7" stroke-width="2.2"/>
        <rect x="10" y="10" width="22" height="22" rx="4" fill="rgba(251,191,36,0.18)"/>
        <rect x="32" y="10" width="22" height="22" rx="4" fill="rgba(168,85,247,0.22)"/>
        <rect x="10" y="32" width="22" height="22" rx="4" fill="rgba(34,211,238,0.18)"/>
        <rect x="32" y="32" width="22" height="22" rx="4" fill="rgba(244,63,94,0.2)"/>
        <path d="M18 42 L21 24 L28 31 L32 20 L36 31 L43 24 L46 42 Z" fill="#fbbf24" stroke="#fef08a" stroke-width="1.8" stroke-linejoin="round"/>
        <rect x="18" y="44" width="28" height="4" rx="2" fill="#f59e0b"/>
    </svg>`,
    lexis: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="12" width="14" height="14" rx="3" fill="#10b981" fill-opacity="0.35" stroke="#10b981" stroke-width="2"/>
        <rect x="25" y="12" width="14" height="14" rx="3" fill="#f59e0b" fill-opacity="0.35" stroke="#f59e0b" stroke-width="2"/>
        <rect x="42" y="12" width="14" height="14" rx="3" fill="#10b981" fill-opacity="0.35" stroke="#10b981" stroke-width="2"/>
        <text x="15" y="23" text-anchor="middle" fill="#34d399" font-size="10" font-weight="900">L</text>
        <text x="32" y="23" text-anchor="middle" fill="#fbbf24" font-size="10" font-weight="900">E</text>
        <text x="49" y="23" text-anchor="middle" fill="#34d399" font-size="10" font-weight="900">X</text>
        <rect x="16" y="34" width="14" height="14" rx="3" fill="#10b981" fill-opacity="0.35" stroke="#10b981" stroke-width="2"/>
        <rect x="34" y="34" width="14" height="14" rx="3" fill="#10b981" fill-opacity="0.35" stroke="#10b981" stroke-width="2"/>
        <text x="23" y="45" text-anchor="middle" fill="#34d399" font-size="10" font-weight="900">I</text>
        <text x="41" y="45" text-anchor="middle" fill="#34d399" font-size="10" font-weight="900">S</text>
    </svg>`,
    viper: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="8" y="8" width="48" height="48" rx="10" fill="rgba(15,23,42,0.52)" stroke="#34d399" stroke-opacity="0.55" stroke-width="2"/>
        <path d="M16 42 H32 V24 H46" stroke="#34d399" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="46" cy="24" r="4.5" fill="#10b981" stroke="#a7f3d0" stroke-width="1.5"/>
        <circle cx="20" cy="20" r="4" fill="#fbbf24"/>
    </svg>`,
    spark: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <path d="M22 10 L32 20 L22 30 L12 20 Z" fill="#f43f5e" fill-opacity="0.38" stroke="#fb7185" stroke-width="2"/>
        <circle cx="44" cy="20" r="9" fill="#3b82f6" fill-opacity="0.38" stroke="#60a5fa" stroke-width="2"/>
        <path d="M32 32 L36 42 L46 44 L38 50 L40 58 L32 53 L24 58 L26 50 L18 44 L28 42 Z" fill="#e879f9" fill-opacity="0.45" stroke="#f0abfc" stroke-width="2"/>
    </svg>`,
    breaker: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="10" y="12" width="13" height="7" rx="2" fill="#f43f5e"/>
        <rect x="25.5" y="12" width="13" height="7" rx="2" fill="#f59e0b"/>
        <rect x="41" y="12" width="13" height="7" rx="2" fill="#22d3ee"/>
        <rect x="10" y="22" width="13" height="7" rx="2" fill="#a855f7"/>
        <rect x="41" y="22" width="13" height="7" rx="2" fill="#34d399"/>
        <circle cx="32" cy="37" r="4.5" fill="#f8fafc"/>
        <rect x="18" y="49" width="28" height="6" rx="3" fill="#22d3ee"/>
    </svg>`,
    hexon: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <polygon points="32,8 50,18.5 50,45.5 32,56 14,45.5 14,18.5" fill="rgba(15,23,42,0.58)" stroke="#22d3ee" stroke-width="2.4"/>
        <polygon points="32,16 42,22 42,34 32,40 22,34 22,22" fill="rgba(34,211,238,0.28)" stroke="#22d3ee" stroke-width="1.8"/>
        <polygon points="21,34 31,40 31,50 21,44" fill="rgba(232,121,249,0.28)" stroke="#e879f9" stroke-width="1.6"/>
        <circle cx="32" cy="28" r="4" fill="#22d3ee"/>
    </svg>`,
    tetrix: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="10" y="10" width="44" height="44" rx="8" fill="rgba(15,23,42,0.58)" stroke="#a855f7" stroke-opacity="0.7" stroke-width="2.2"/>
        <rect x="16" y="20" width="10" height="10" rx="2" fill="#e879f9"/>
        <rect x="27" y="20" width="10" height="10" rx="2" fill="#e879f9"/>
        <rect x="38" y="20" width="10" height="10" rx="2" fill="#e879f9"/>
        <rect x="27" y="31" width="10" height="10" rx="2" fill="#e879f9"/>
        <rect x="16" y="42" width="10" height="9" rx="2" fill="#22d3ee"/>
        <rect x="27" y="42" width="10" height="9" rx="2" fill="#fbbf24"/>
        <rect x="38" y="42" width="10" height="9" rx="2" fill="#34d399"/>
    </svg>`,
    trio: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="11" y="14" width="22" height="34" rx="4" transform="rotate(-10 22 31)" fill="rgba(15,23,42,0.8)" stroke="#fbbf24" stroke-width="2.2"/>
        <rect x="21" y="12" width="22" height="36" rx="4" fill="rgba(15,23,42,0.9)" stroke="#10b981" stroke-width="2.4"/>
        <rect x="31" y="14" width="22" height="34" rx="4" transform="rotate(10 42 31)" fill="rgba(15,23,42,0.8)" stroke="#f43f5e" stroke-width="2.2"/>
        <text x="32" y="37" text-anchor="middle" font-size="18" font-weight="900" fill="#10b981">3</text>
    </svg>`,
    clon: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="14" y="12" width="26" height="36" rx="4.5" fill="rgba(15,23,42,0.82)" stroke="#38bdf8" stroke-width="2.2"/>
        <rect x="24" y="16" width="26" height="36" rx="4.5" fill="rgba(15,23,42,0.94)" stroke="#f43f5e" stroke-width="2.3"/>
        <text x="37" y="40" text-anchor="middle" font-size="18" fill="#f43f5e">♥</text>
        <text x="27" y="29" text-anchor="middle" font-size="11" font-weight="800" fill="#38bdf8">A</text>
    </svg>`,
    mill: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="10" y="10" width="44" height="44" rx="3" stroke="#94a3b8" stroke-width="2.2"/>
        <rect x="20" y="20" width="24" height="24" rx="2" stroke="#94a3b8" stroke-width="2"/>
        <line x1="32" y1="10" x2="32" y2="20" stroke="#94a3b8" stroke-width="2"/>
        <line x1="32" y1="44" x2="32" y2="54" stroke="#94a3b8" stroke-width="2"/>
        <line x1="10" y1="32" x2="20" y2="32" stroke="#94a3b8" stroke-width="2"/>
        <line x1="44" y1="32" x2="54" y2="32" stroke="#94a3b8" stroke-width="2"/>
        <circle cx="10" cy="10" r="4.5" fill="#22d3ee"/>
        <circle cx="32" cy="10" r="4.5" fill="#22d3ee"/>
        <circle cx="54" cy="10" r="4.5" fill="#22d3ee"/>
        <circle cx="20" cy="44" r="4.5" fill="#e879f9"/>
        <circle cx="44" cy="44" r="4.5" fill="#e879f9"/>
    </svg>`,
    mines: `<svg viewBox="0 0 64 64" class="w-11 h-11" fill="none">
        <rect x="10" y="10" width="44" height="44" rx="8" fill="rgba(15,23,42,0.62)" stroke="#f43f5e" stroke-opacity="0.7" stroke-width="2.2"/>
        <line x1="32" y1="16" x2="32" y2="48" stroke="#f43f5e" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="16" y1="32" x2="48" y2="32" stroke="#f43f5e" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="21" y1="21" x2="43" y2="43" stroke="#f43f5e" stroke-width="3" stroke-linecap="round"/>
        <line x1="43" y1="21" x2="21" y2="43" stroke="#f43f5e" stroke-width="3" stroke-linecap="round"/>
        <circle cx="32" cy="32" r="10.5" fill="#1e293b" stroke="#fb7185" stroke-width="2.4"/>
        <circle cx="28.5" cy="28.5" r="2.8" fill="#fef2f2"/>
    </svg>`
};

export function registerGameIcon(gameId, svgMarkup) {
    if (gameId && svgMarkup) GAME_ICONS[gameId] = svgMarkup;
}

export function getGameIconHTML(gameId) {
    return GAME_ICONS[gameId] || GAME_ICONS.tris;
}
