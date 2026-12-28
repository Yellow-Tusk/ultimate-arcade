// =========================================================================
// ULTIMATE ARCADE — SHARED 3D PIECE PHYSICS & FLIP ANIMATION ENGINE (60FPS)
// Ritmo calibrato in stile 51 Worldwide Classics / Chess.com: sollevamento,
// volo morbido in prospettiva con ombra dinamica, impatto sincronizzato e posa.
// =========================================================================

export function canAnimate3D() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    try {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return false;
        }
    } catch (e) {}
    return true;
}

/**
 * Volo 3D post-render (FLIP) dalla casella sorgente `fromEl` a `pieceEl`.
 * Restituisce la durata in ms così eventuali catture possono sincronizzarsi all'impatto.
 */
export function flyPiece3D(fromEl, pieceEl, opts = {}) {
    if (!canAnimate3D() || !pieceEl || typeof pieceEl.animate !== 'function') return 0;
    if (!fromEl || typeof fromEl.getBoundingClientRect !== 'function' || typeof pieceEl.getBoundingClientRect !== 'function') {
        return dropPiece3D(pieceEl, opts);
    }

    const fromRect = fromEl.getBoundingClientRect();
    const toRect = pieceEl.getBoundingClientRect();
    if (!fromRect.width || !toRect.width) return 0;

    const dx = (fromRect.left + fromRect.width / 2) - (toRect.left + toRect.width / 2);
    const dy = (fromRect.top + fromRect.height / 2) - (toRect.top + toRect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist < 3) {
        return dropPiece3D(pieceEl, opts);
    }

    const isJump = !!opts.isJump;
    const arc = opts.arc ?? (isJump ? Math.min(44, 22 + dist * 0.15) : Math.min(26, 12 + dist * 0.08));
    const peakScale = opts.peakScale ?? (isJump ? 1.24 : 1.14);
    const duration = opts.duration ?? Math.round(Math.min(780, Math.max(520, (isJump ? 570 : 500) + dist * 0.68)));
    const bankZ = Math.max(-10, Math.min(10, (-dx / 22) * (isJump ? 1.2 : 0.7)));
    const tiltX = isJump ? 15 : 8;
    const shadowY = isJump ? 24 : 15;
    const shadowBlur = isJump ? 18 : 12;

    const hostCell = opts.hostCell || pieceEl.parentElement;
    const prevZ = hostCell ? hostCell.style.zIndex : '';
    const prevOv = hostCell ? hostCell.style.overflow : '';
    if (hostCell) {
        hostCell.style.zIndex = '40';
        hostCell.style.overflow = 'visible';
    }

    const liftY = arc * 0.55;
    const anim = pieceEl.animate([
        {
            transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1) rotateX(0deg) rotateZ(0deg)`,
            filter: 'drop-shadow(0 3px 4px rgba(0, 0, 0, 0.36))',
            offset: 0
        },
        {
            // Fase 1: la pedina si stacca e si solleva chiaramente dalla casella di partenza
            transform: `perspective(480px) translate3d(${(dx * 0.92).toFixed(1)}px, ${(dy * 0.92 - liftY).toFixed(1)}px, 0) scale(${(1 + (peakScale - 1) * 0.65).toFixed(2)}) rotateX(${Math.round(tiltX * 0.65)}deg) rotateZ(${(bankZ * 0.5).toFixed(1)}deg)`,
            filter: `drop-shadow(0 ${Math.round(shadowY * 0.68)}px ${Math.round(shadowBlur * 0.75)}px rgba(0, 0, 0, 0.52))`,
            offset: 0.18
        },
        {
            // Fase 2: apice morbido dell'arco 3D sopra la plancia
            transform: `perspective(480px) translate3d(${(dx * 0.36).toFixed(1)}px, ${(dy * 0.36 - arc).toFixed(1)}px, 0) scale(${peakScale}) rotateX(${tiltX}deg) rotateZ(${bankZ.toFixed(1)}deg)`,
            filter: `drop-shadow(0 ${shadowY}px ${shadowBlur}px rgba(0, 0, 0, 0.62))`,
            offset: 0.54
        },
        {
            // Fase 3: discesa e appoggio morbido sulla casella d'arrivo
            transform: 'perspective(480px) translate3d(0px, 1.5px, 0) scale(0.96) rotateX(-2deg) rotateZ(0deg)',
            filter: 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.42))',
            offset: 0.88
        },
        {
            transform: 'translate3d(0, 0, 0) scale(1) rotateX(0deg) rotateZ(0deg)',
            filter: 'drop-shadow(0 3px 5px rgba(0, 0, 0, 0.38))',
            offset: 1
        }
    ], {
        duration,
        easing: 'cubic-bezier(0.25, 0.9, 0.32, 1)'
    });

    const cleanup = () => {
        if (hostCell) {
            hostCell.style.zIndex = prevZ;
            hostCell.style.overflow = prevOv;
        }
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
    return duration;
}

/**
 * Posa 3D dall'alto verso la plancia (pietre Gomoku, dischi Othello, muri Quoridor).
 */
export function dropPiece3D(pieceEl, opts = {}) {
    if (!canAnimate3D() || !pieceEl || typeof pieceEl.animate !== 'function') return 0;
    const dropY = opts.dropY ?? -28;
    const duration = opts.duration ?? 520;
    const hostCell = opts.hostCell || pieceEl.parentElement;
    const prevZ = hostCell ? hostCell.style.zIndex : '';
    if (hostCell) hostCell.style.zIndex = '35';

    const anim = pieceEl.animate([
        {
            transform: `perspective(440px) translate3d(0, ${dropY}px, 0) scale(1.24) rotateX(16deg)`,
            filter: 'drop-shadow(0 20px 15px rgba(0, 0, 0, 0.58))',
            opacity: 0.4,
            offset: 0
        },
        {
            transform: `perspective(440px) translate3d(0, ${(dropY * 0.42).toFixed(1)}px, 0) scale(1.14) rotateX(10deg)`,
            filter: 'drop-shadow(0 12px 10px rgba(0, 0, 0, 0.5))',
            opacity: 1,
            offset: 0.38
        },
        {
            transform: 'perspective(440px) translate3d(0, 2px, 0) scale(0.95) rotateX(-3deg)',
            filter: 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.42))',
            opacity: 1,
            offset: 0.78
        },
        {
            transform: 'perspective(440px) translate3d(0, -1.5px, 0) scale(1.02) rotateX(1deg)',
            filter: 'drop-shadow(0 4px 5px rgba(0, 0, 0, 0.38))',
            opacity: 1,
            offset: 0.91
        },
        {
            transform: 'translate3d(0, 0, 0) scale(1) rotateX(0deg)',
            filter: 'drop-shadow(0 3px 5px rgba(0, 0, 0, 0.36))',
            opacity: 1,
            offset: 1
        }
    ], {
        duration,
        easing: 'cubic-bezier(0.22, 0.88, 0.32, 1)'
    });

    const cleanup = () => { if (hostCell) hostCell.style.zIndex = prevZ; };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
    return duration;
}

/**
 * Caduta gravitazionale fisica con doppio rimbalzo meccanico realistico per Forza 4.
 */
export function dropDiscGravity3D(discEl, rowIndex = 0) {
    if (!canAnimate3D() || !discEl || typeof discEl.animate !== 'function') return;
    const fallPct = -((rowIndex + 1) * 116);
    const duration = Math.min(880, 520 + rowIndex * 66);

    discEl.animate([
        { transform: `translate3d(0, ${fallPct}%, 0) scale(0.98)`, offset: 0, easing: 'cubic-bezier(0.48, 0.03, 0.88, 0.52)' },
        { transform: 'translate3d(0, 0%, 0) scale(1.04, 0.93)', offset: 0.62, easing: 'cubic-bezier(0.22, 0.68, 0.36, 1)' },
        { transform: 'translate3d(0, -15%, 0) scale(0.98, 1.02)', offset: 0.77, easing: 'cubic-bezier(0.52, 0.06, 0.84, 0.5)' },
        { transform: 'translate3d(0, 0%, 0) scale(1.02, 0.97)', offset: 0.89, easing: 'ease-out' },
        { transform: 'translate3d(0, -4.5%, 0) scale(1)', offset: 0.95, easing: 'ease-in' },
        { transform: 'translate3d(0, 0%, 0) scale(1)', offset: 1 }
    ], {
        duration,
        fill: 'both'
    });
}

/**
 * Vero Flip 3D di moneta bicolore per Othello (ritmo leggibile a onda domino).
 */
export function flipCoinDual3D(discEl, oldClass, newClass, delayMs = 0) {
    if (!canAnimate3D() || !discEl || typeof discEl.animate !== 'function') return;
    const duration = 640;
    const hostCell = discEl.parentElement;
    const prevZ = hostCell ? hostCell.style.zIndex : '';
    if (hostCell) hostCell.style.zIndex = '30';

    if (oldClass && oldClass !== newClass) {
        discEl.classList.remove(newClass);
        discEl.classList.add(oldClass);
    }

    let swapped = false;
    const applyNewColor = () => {
        if (swapped) return;
        swapped = true;
        if (oldClass) discEl.classList.remove(oldClass);
        if (newClass) discEl.classList.add(newClass);
    };
    const swapTimer = setTimeout(applyNewColor, delayMs + Math.round(duration * 0.49));

    const anim = discEl.animate([
        {
            transform: 'perspective(440px) translate3d(0, 0, 0) rotateY(0deg) scale(1)',
            filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.35))',
            offset: 0
        },
        {
            transform: 'perspective(440px) translate3d(0, -13px, 0) rotateY(89deg) scale(1.18)',
            filter: 'drop-shadow(0 18px 13px rgba(0,0,0,0.6)) brightness(1.22)',
            offset: 0.49
        },
        {
            transform: 'perspective(440px) translate3d(0, -13px, 0) rotateY(-89deg) scale(1.18)',
            filter: 'drop-shadow(0 18px 13px rgba(0,0,0,0.6)) brightness(1.28)',
            offset: 0.51
        },
        {
            transform: 'perspective(440px) translate3d(0, 1.5px, 0) rotateY(5deg) scale(0.96)',
            filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.4))',
            offset: 0.87
        },
        {
            transform: 'perspective(440px) translate3d(0, 0, 0) rotateY(0deg) scale(1)',
            filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.38))',
            offset: 1
        }
    ], {
        duration,
        delay: delayMs,
        fill: 'both',
        easing: 'cubic-bezier(0.32, 0.08, 0.24, 1)'
    });

    const cleanup = () => {
        clearTimeout(swapTimer);
        applyNewColor();
        if (hostCell) hostCell.style.zIndex = prevZ;
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
}

/**
 * Effetto 3D di cattura / impatto su una casella, sincronizzato col momento dell'impatto (`impactDelayMs`).
 * Finché l'attaccante è in volo, il pezzo catturato resta visibile sulla casella e viene sbalzato via all'arrivo!
 */
export function spawnCaptureBurst3D(cellEl, ghostHtml = '', accentColor = '#22d3ee', impactDelayMs = 0) {
    if (!canAnimate3D() || !cellEl || typeof cellEl.appendChild !== 'function') return;

    const ring = document.createElement('span');
    ring.className = 'ua-3d-impact-ring';
    ring.style.setProperty('--ring-color', accentColor);
    ring.style.opacity = '0';
    cellEl.appendChild(ring);
    if (typeof ring.animate === 'function') {
        const ra = ring.animate([
            { transform: 'translate(-50%, -50%) scale(0.28)', opacity: 0.95 },
            { transform: 'translate(-50%, -50%) scale(1.5)', opacity: 0 }
        ], { duration: 560, delay: impactDelayMs, fill: 'both', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        ra.onfinish = () => { if (ring.parentNode) ring.parentNode.removeChild(ring); };
        ra.oncancel = () => { if (ring.parentNode) ring.parentNode.removeChild(ring); };
    } else {
        setTimeout(() => { if (ring.parentNode) ring.parentNode.removeChild(ring); }, impactDelayMs + 560);
    }

    if (ghostHtml) {
        const ghost = document.createElement('span');
        ghost.className = 'ua-3d-capture-ghost';
        ghost.innerHTML = ghostHtml;
        cellEl.appendChild(ghost);
        if (typeof ghost.animate === 'function') {
            const dir = Math.random() < 0.5 ? -1 : 1;
            const totalDur = impactDelayMs + 520;
            const hitOffset = totalDur > 0 ? Math.min(0.75, Math.max(0, impactDelayMs / totalDur)) : 0;
            const frames = hitOffset > 0.02
                ? [
                    { transform: 'perspective(440px) translate3d(0, 0, 0) scale(1) rotateY(0deg) rotateZ(0deg)', opacity: 1, offset: 0 },
                    { transform: 'perspective(440px) translate3d(0, 0, 0) scale(1) rotateY(0deg) rotateZ(0deg)', opacity: 1, offset: hitOffset },
                    { transform: `perspective(440px) translate3d(${dir * 16}px, -26px, 0) scale(1.22) rotateY(${dir * 115}deg) rotateZ(${dir * 26}deg)`, opacity: 0, offset: 1 }
                ]
                : [
                    { transform: 'perspective(440px) translate3d(0, 0, 0) scale(1) rotateY(0deg) rotateZ(0deg)', opacity: 0.95 },
                    { transform: `perspective(440px) translate3d(${dir * 16}px, -26px, 0) scale(1.22) rotateY(${dir * 115}deg) rotateZ(${dir * 26}deg)`, opacity: 0 }
                ];
            const ga = ghost.animate(frames, { duration: totalDur, easing: 'cubic-bezier(0.22, 0.9, 0.34, 1)' });
            ga.onfinish = () => { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); };
            ga.oncancel = () => { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); };
        } else {
            setTimeout(() => { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, impactDelayMs + 520);
        }
    }
}

/**
 * Rotazione fisica 3D dei dadi su 3 assi con rimbalzo sul panno.
 */
export function tumbleDice3D(diceEls) {
    if (!canAnimate3D() || !diceEls) return;
    const list = Array.from(diceEls);
    list.forEach((el, idx) => {
        if (!el || typeof el.animate !== 'function') return;
        const dir = idx % 2 === 0 ? 1 : -1;
        el.animate([
            {
                transform: `perspective(380px) translate3d(${-dir * 12}px, -18px, 0) rotateX(340deg) rotateY(${dir * 270}deg) rotateZ(${dir * 150}deg) scale(1.22)`,
                filter: 'drop-shadow(0 16px 12px rgba(0,0,0,0.58))',
                offset: 0
            },
            {
                transform: `perspective(380px) translate3d(${-dir * 3}px, 1px, 0) rotateX(-16deg) rotateY(${dir * 14}deg) rotateZ(${dir * 6}deg) scale(0.95)`,
                filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.42))',
                offset: 0.64
            },
            {
                transform: `perspective(380px) translate3d(0, -5px, 0) rotateX(8deg) rotateY(${-dir * 5}deg) rotateZ(0deg) scale(1.05)`,
                filter: 'drop-shadow(0 7px 7px rgba(0,0,0,0.45))',
                offset: 0.82
            },
            {
                transform: 'perspective(380px) translate3d(0, 0, 0) rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(1)',
                filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.35))',
                offset: 1
            }
        ], {
            duration: 740 + idx * 95,
            easing: 'cubic-bezier(0.22, 0.88, 0.32, 1)'
        });
    });
}

// =========================================================================
// BLOCCO 2 — FISICA 3D CARTE & TESSERE (BRISCOLA, SCOPA, UNO, BLACKJACK, MEMORY, DOMINO)
// =========================================================================

/**
 * Cattura in sicurezza il DOMRect di un elemento prima di un re-render del tavolo.
 */
export function captureElementRect(el) {
    if (!canAnimate3D() || !el || typeof el.getBoundingClientRect !== 'function') return null;
    const r = el.getBoundingClientRect();
    if (!r || (!r.width && !r.height)) return null;
    return { left: r.left, top: r.top, width: r.width, height: r.height };
}

function resolveRect(rectOrEl) {
    if (!rectOrEl) return null;
    if (typeof rectOrEl.getBoundingClientRect === 'function') {
        return captureElementRect(rectOrEl);
    }
    if (typeof rectOrEl.left === 'number' && typeof rectOrEl.top === 'number') {
        return rectOrEl;
    }
    return null;
}

function unlockCardFlightAncestors(el, levels = 3) {
    const saved = [];
    let cur = el ? el.parentElement : null;
    let count = 0;
    while (cur && cur !== document.body && count < levels) {
        saved.push({
            el: cur,
            zIndex: cur.style.zIndex,
            overflow: cur.style.overflow
        });
        cur.style.overflow = 'visible';
        if (count === 0) cur.style.zIndex = '45';
        cur = cur.parentElement;
        count++;
    }
    return () => {
        saved.forEach((s) => {
            s.el.style.zIndex = s.zIndex;
            s.el.style.overflow = s.overflow;
        });
    };
}

/**
 * Volo 3D completo di una carta dalla mano, dal mazzo o dal posto avversario fino al tavolo/mano.
 * Supporta `flipFromBack: true` per ruotare la carta in aria (da coperta a scoperta) durante l'arco!
 */
export function flyCard3D(fromRectOrEl, cardEl, opts = {}) {
    if (!canAnimate3D() || !cardEl || typeof cardEl.animate !== 'function') return 0;
    const toRect = captureElementRect(cardEl);
    if (!toRect) return 0;

    const fromRect = resolveRect(fromRectOrEl);
    const dx = fromRect
        ? (fromRect.left + fromRect.width / 2) - (toRect.left + toRect.width / 2)
        : (opts.fallbackDx ?? 0);
    const dy = fromRect
        ? (fromRect.top + fromRect.height / 2) - (toRect.top + toRect.height / 2)
        : (opts.fallbackDy ?? 48);
    const dist = Math.hypot(dx, dy);

    const flipFromBack = !!opts.flipFromBack;
    const isSlam = !!opts.slam;
    const restRot = opts.restAngle ?? 0;
    const delay = opts.delay ?? 0;
    const duration = opts.duration ?? Math.round(Math.min(760, Math.max(540, (isSlam ? 560 : 510) + dist * 0.62)));
    const arc = opts.arc ?? Math.min(36, 16 + dist * 0.09 + (isSlam ? 8 : 0));
    const peakScale = opts.peakScale ?? (isSlam ? 1.22 : 1.13);
    const bankZ = Math.max(-14, Math.min(14, (-dx / 18) * 0.85));
    const startScale = fromRect && toRect.width > 0
        ? Math.max(0.62, Math.min(1.25, fromRect.width / toRect.width))
        : 0.86;

    const restoreAncestors = unlockCardFlightAncestors(cardEl, 4);
    const prevPos = cardEl.style.position;
    const prevZ = cardEl.style.zIndex;
    if (!prevPos) cardEl.style.position = 'relative';
    cardEl.style.zIndex = '50';

    const frames = flipFromBack
        ? [
            {
                transform: `perspective(720px) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${startScale.toFixed(2)}) rotateY(-158deg) rotateX(14deg) rotateZ(${(bankZ * 0.5).toFixed(1)}deg)`,
                filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.4)) brightness(0.86)',
                opacity: 0.82,
                offset: 0
            },
            {
                transform: `perspective(720px) translate3d(${(dx * 0.72).toFixed(1)}px, ${(dy * 0.72 - arc * 0.65).toFixed(1)}px, 0) scale(${(1 + (peakScale - 1) * 0.6).toFixed(2)}) rotateY(-92deg) rotateX(18deg) rotateZ(${bankZ.toFixed(1)}deg)`,
                filter: 'drop-shadow(0 16px 14px rgba(0,0,0,0.55)) brightness(1.12)',
                opacity: 1,
                offset: 0.34
            },
            {
                transform: `perspective(720px) translate3d(${(dx * 0.28).toFixed(1)}px, ${(dy * 0.28 - arc).toFixed(1)}px, 0) scale(${peakScale}) rotateY(-14deg) rotateX(12deg) rotateZ(${(bankZ * 0.6).toFixed(1)}deg)`,
                filter: 'drop-shadow(0 22px 18px rgba(0,0,0,0.62)) brightness(1.06)',
                opacity: 1,
                offset: 0.62
            },
            {
                transform: `perspective(720px) translate3d(0px, 1.5px, 0) scale(0.97) rotateY(0deg) rotateX(-2deg) rotateZ(${restRot}deg)`,
                filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.42)) brightness(1)',
                opacity: 1,
                offset: 0.89
            },
            {
                transform: `perspective(720px) translate3d(0, 0, 0) scale(1) rotateY(0deg) rotateX(0deg) rotateZ(${restRot}deg)`,
                filter: 'drop-shadow(0 5px 10px rgba(0,0,0,0.38)) brightness(1)',
                opacity: 1,
                offset: 1
            }
        ]
        : [
            {
                transform: `perspective(720px) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${startScale.toFixed(2)}) rotateX(0deg) rotateZ(0deg)`,
                filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.38))',
                offset: 0
            },
            {
                transform: `perspective(720px) translate3d(${(dx * 0.82).toFixed(1)}px, ${(dy * 0.82 - arc * 0.62).toFixed(1)}px, 0) scale(${(1 + (peakScale - 1) * 0.65).toFixed(2)}) rotateX(16deg) rotateZ(${(bankZ * 0.65).toFixed(1)}deg)`,
                filter: 'drop-shadow(0 15px 13px rgba(0,0,0,0.54))',
                offset: 0.2
            },
            {
                transform: `perspective(720px) translate3d(${(dx * 0.32).toFixed(1)}px, ${(dy * 0.32 - arc).toFixed(1)}px, 0) scale(${peakScale}) rotateX(11deg) rotateZ(${bankZ.toFixed(1)}deg)`,
                filter: 'drop-shadow(0 22px 18px rgba(0,0,0,0.62))',
                offset: 0.55
            },
            {
                transform: `perspective(720px) translate3d(0px, 1.8px, 0) scale(${isSlam ? 0.94 : 0.97}) rotateX(-3deg) rotateZ(${restRot}deg)`,
                filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.44))',
                offset: 0.88
            },
            {
                transform: `perspective(720px) translate3d(0, 0, 0) scale(1) rotateX(0deg) rotateZ(${restRot}deg)`,
                filter: 'drop-shadow(0 5px 10px rgba(0,0,0,0.38))',
                offset: 1
            }
        ];

    if (restRot !== 0) {
        cardEl.style.transform = `rotateZ(${restRot}deg)`;
    }

    const anim = cardEl.animate(frames, {
        duration,
        delay,
        fill: 'backwards',
        easing: 'cubic-bezier(0.24, 0.9, 0.32, 1)'
    });

    if (isSlam && opts.burstColor) {
        spawnCaptureBurst3D(cardEl, '', opts.burstColor, delay + Math.round(duration * 0.82));
    }

    const cleanup = () => {
        cardEl.style.position = prevPos;
        cardEl.style.zIndex = prevZ;
        if (restRot !== 0) {
            cardEl.style.transform = `rotateZ(${restRot}deg)`;
        }
        restoreAncestors();
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
    return duration;
}

/**
 * Distribuzione sequenziale 3D di più carte dal mazzo/scarpa verso la mano o il tavolo.
 */
export function dealCards3D(deckRectOrEl, cardEls, opts = {}) {
    if (!canAnimate3D() || !cardEls) return 0;
    const list = Array.from(cardEls).filter(Boolean);
    if (!list.length) return 0;
    const deckRect = resolveRect(deckRectOrEl);
    const stagger = opts.stagger ?? 95;
    const baseDelay = opts.baseDelay ?? 0;
    const duration = opts.duration ?? 560;
    list.forEach((el, idx) => {
        flyCard3D(deckRect, el, {
            flipFromBack: opts.flipFromBack !== false,
            duration,
            delay: baseDelay + idx * stagger,
            fallbackDx: opts.fallbackDx ?? 38,
            fallbackDy: opts.fallbackDy ?? -44,
            peakScale: 1.1
        });
    });
    return baseDelay + (list.length - 1) * stagger + duration;
}

/**
 * Raccolta 3D delle carte sul tavolo (presa Briscola / Scopa) verso il vincitore della mano.
 */
export function sweepCardsToWinner3D(cardEls, targetElOrDir, opts = {}) {
    if (!canAnimate3D() || !cardEls) return 0;
    const list = Array.from(cardEls).filter(Boolean);
    if (!list.length) return 0;
    const targetRect = typeof targetElOrDir === 'string' ? null : resolveRect(targetElOrDir);
    const dirSign = targetElOrDir === 'up' ? -1 : 1;
    const duration = opts.duration ?? 560;

    list.forEach((el, idx) => {
        if (typeof el.animate !== 'function') return;
        const r = captureElementRect(el);
        if (!r) return;
        const dx = targetRect
            ? (targetRect.left + targetRect.width / 2) - (r.left + r.width / 2)
            : (idx - (list.length - 1) / 2) * -18;
        const dy = targetRect
            ? (targetRect.top + targetRect.height / 2) - (r.top + r.height / 2)
            : dirSign * 92;

        const restore = unlockCardFlightAncestors(el, 4);
        const tiltZ = (idx % 2 === 0 ? 1 : -1) * (8 + idx * 3);
        const anim = el.animate([
            {
                transform: 'perspective(700px) translate3d(0, 0, 0) scale(1) rotateX(0deg) rotateZ(0deg)',
                filter: 'drop-shadow(0 5px 10px rgba(0,0,0,0.38))',
                opacity: 1,
                offset: 0
            },
            {
                // Le carte si sollevano leggermente e iniziano a convergere
                transform: `perspective(700px) translate3d(${(dx * 0.22).toFixed(1)}px, ${(dy * 0.16 - 14).toFixed(1)}px, 0) scale(1.07) rotateX(${-dirSign * 14}deg) rotateZ(${(tiltZ * 0.5).toFixed(1)}deg)`,
                filter: 'drop-shadow(0 18px 15px rgba(0,0,0,0.58))',
                opacity: 1,
                offset: 0.3
            },
            {
                transform: `perspective(700px) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.68) rotateX(${-dirSign * 22}deg) rotateZ(${tiltZ}deg)`,
                filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.35))',
                opacity: 0.08,
                offset: 1
            }
        ], {
            duration,
            delay: idx * 45,
            fill: 'forwards',
            easing: 'cubic-bezier(0.32, 0.06, 0.24, 1)'
        });
        anim.onfinish = restore;
        anim.oncancel = restore;
    });
    return duration + (list.length - 1) * 45;
}

/**
 * Rivelazione 3D sul posto di una carta coperta (es. hole-card del Banco a Blackjack).
 */
export function flipRevealCard3D(cardEl, opts = {}) {
    if (!canAnimate3D() || !cardEl || typeof cardEl.animate !== 'function') return 0;
    const duration = opts.duration ?? 640;
    const restore = unlockCardFlightAncestors(cardEl, 3);
    const anim = cardEl.animate([
        {
            transform: 'perspective(680px) translate3d(0, 0, 0) rotateY(-94deg) rotateX(8deg) scale(0.94)',
            filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.45)) brightness(0.85)',
            offset: 0
        },
        {
            transform: 'perspective(680px) translate3d(0, -16px, 0) rotateY(-28deg) rotateX(14deg) scale(1.16)',
            filter: 'drop-shadow(0 20px 16px rgba(0,0,0,0.6)) brightness(1.18)',
            offset: 0.48
        },
        {
            transform: 'perspective(680px) translate3d(0, 1.5px, 0) rotateY(3deg) rotateX(-2deg) scale(0.97)',
            filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.42)) brightness(1)',
            offset: 0.86
        },
        {
            transform: 'perspective(680px) translate3d(0, 0, 0) rotateY(0deg) rotateX(0deg) scale(1)',
            filter: 'drop-shadow(0 5px 10px rgba(0,0,0,0.38)) brightness(1)',
            offset: 1
        }
    ], {
        duration,
        easing: 'cubic-bezier(0.24, 0.9, 0.32, 1)'
    });
    anim.onfinish = restore;
    anim.oncancel = restore;
    return duration;
}

/**
 * Memory: celebrazione 3D sincronizzata per coppia trovata + onda luminosa.
 */
export function celebrateMemoryMatch3D(cardEl1, cardEl2, accentColor = '#22d3ee') {
    if (!canAnimate3D()) return;
    [cardEl1, cardEl2].forEach((el, idx) => {
        if (!el || typeof el.animate !== 'function') return;
        const dir = idx === 0 ? -1 : 1;
        const prevZ = el.style.zIndex;
        el.style.zIndex = '35';
        const anim = el.animate([
            { transform: 'translateY(0px) scale(1) rotateZ(0deg)', offset: 0 },
            { transform: `translateY(-10px) scale(1.1) rotateZ(${dir * 3}deg)`, offset: 0.42 },
            { transform: 'translateY(1px) scale(0.97) rotateZ(0deg)', offset: 0.84 },
            { transform: 'translateY(0px) scale(1) rotateZ(0deg)', offset: 1 }
        ], {
            duration: 560,
            easing: 'cubic-bezier(0.22, 0.9, 0.32, 1)'
        });
        const done = () => { el.style.zIndex = prevZ; };
        anim.onfinish = done;
        anim.oncancel = done;
        spawnCaptureBurst3D(el, '', accentColor, 80);
    });
}

/**
 * Memory: lieve oscillazione 3D di errore prima che le due carte si richiudano.
 */
export function shakeMemoryMismatch3D(cardEl1, cardEl2) {
    if (!canAnimate3D()) return;
    [cardEl1, cardEl2].forEach((el) => {
        if (!el || typeof el.animate !== 'function') return;
        el.animate([
            { transform: 'translate3d(0, 0, 0) rotateZ(0deg)', offset: 0 },
            { transform: 'translate3d(-5px, 0, 0) rotateZ(-2.5deg)', offset: 0.25 },
            { transform: 'translate3d(5px, 0, 0) rotateZ(2.5deg)', offset: 0.55 },
            { transform: 'translate3d(-3px, 0, 0) rotateZ(-1.2deg)', offset: 0.8 },
            { transform: 'translate3d(0, 0, 0) rotateZ(0deg)', offset: 1 }
        ], { duration: 360, easing: 'ease-in-out' });
    });
}

/**
 * Domino: dinamica rigida da tessera in plastica acrilica/avorio (scivolata rapida + incastro secco "clack"
 * contro la tessera adiacente, senza svolazzamenti o piegature da carta da gioco!).
 */
export function flyDominoTileToSVG3D(fromRect, tableEl, svgGroupEl, opts = {}) {
    if (!canAnimate3D() || !tableEl || !svgGroupEl || typeof document === 'undefined') return 0;
    const toRect = captureElementRect(svgGroupEl);
    const tblRect = captureElementRect(tableEl);
    if (!toRect || !tblRect) return 0;

    const startRect = resolveRect(fromRect) || {
        left: tblRect.left + tblRect.width / 2 - 14,
        top: tblRect.top - 12,
        width: 28,
        height: 56
    };

    const isHorizTarget = toRect.width > toRect.height * 1.15;
    const ghostW = Math.max(20, Math.round(toRect.width));
    const ghostH = Math.max(20, Math.round(toRect.height));

    const ghost = document.createElement('div');
    ghost.className = 'ua-domino-flight-ghost';
    ghost.style.width = `${ghostW}px`;
    ghost.style.height = `${ghostH}px`;
    ghost.style.left = `${Math.round(toRect.left)}px`;
    ghost.style.top = `${Math.round(toRect.top)}px`;
    const dividerStyle = isHorizTarget
        ? 'width:1.5px;height:76%;'
        : 'width:76%;height:1.5px;';
    ghost.innerHTML = `<span class="ua-domino-ghost-div" style="${dividerStyle}"></span><span class="ua-domino-ghost-pin"></span>`;
    document.body.appendChild(ghost);

    const dx = (startRect.left + startRect.width / 2) - (toRect.left + toRect.width / 2);
    const dy = (startRect.top + startRect.height / 2) - (toRect.top + toRect.height / 2);
    const dist = Math.hypot(dx, dy);
    const duration = Math.round(Math.min(460, Math.max(310, 280 + dist * 0.42)));
    const startRotZ = isHorizTarget ? -90 : 0;
    const unitX = dist > 1 ? (dx / dist) : 0;
    const unitY = dist > 1 ? (dy / dist) : 1;

    svgGroupEl.style.opacity = '0';

    if (typeof ghost.animate === 'function') {
        const anim = ghost.animate([
            {
                transform: `perspective(650px) translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.98) rotateX(8deg) rotateZ(${startRotZ}deg)`,
                boxShadow: '0 3px 0 #9e9178, 0 8px 12px rgba(0,0,0,0.42)',
                offset: 0
            },
            {
                transform: `perspective(650px) translate3d(${(dx * 0.22).toFixed(1)}px, ${(dy * 0.22 - 7).toFixed(1)}px, 0) scale(1.04) rotateX(4deg) rotateZ(${(startRotZ * 0.14).toFixed(1)}deg)`,
                boxShadow: '0 4px 0 #9e9178, 0 12px 14px rgba(0,0,0,0.48)',
                offset: 0.66
            },
            {
                transform: `perspective(650px) translate3d(${(-unitX * 1.8).toFixed(1)}px, ${(-unitY * 1.8).toFixed(1)}px, 0) scale(1) rotateX(0deg) rotateZ(0deg)`,
                boxShadow: '0 2.5px 0 #9e9178, 0 3px 5px rgba(0,0,0,0.4)',
                offset: 0.84
            },
            {
                transform: 'perspective(650px) translate3d(0, 0, 0) scale(1) rotateX(0deg) rotateZ(0deg)',
                boxShadow: '0 2.5px 0 #9e9178, 0 4px 7px rgba(0,0,0,0.38)',
                offset: 1
            }
        ], {
            duration,
            easing: 'cubic-bezier(0.2, 0.88, 0.28, 1)'
        });

        const finish = () => {
            svgGroupEl.style.opacity = '1';
            if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
            const ring = document.createElement('span');
            ring.className = 'ua-3d-impact-ring';
            ring.style.setProperty('--ring-color', opts.scoredPts > 0 ? '#fbbf24' : 'rgba(248, 250, 252, 0.55)');
            ring.style.left = `${Math.round(toRect.left - tblRect.left + toRect.width / 2)}px`;
            ring.style.top = `${Math.round(toRect.top - tblRect.top + toRect.height / 2)}px`;
            tableEl.appendChild(ring);
            if (typeof ring.animate === 'function') {
                const endScale = opts.scoredPts > 0 ? 2.1 : 1.35;
                const ra = ring.animate([
                    { transform: 'translate(-50%, -50%) scale(0.4)', opacity: opts.scoredPts > 0 ? 0.95 : 0.65 },
                    { transform: `translate(-50%, -50%) scale(${endScale})`, opacity: 0 }
                ], { duration: opts.scoredPts > 0 ? 560 : 300, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
                ra.onfinish = () => { if (ring.parentNode) ring.parentNode.removeChild(ring); };
                ra.oncancel = () => { if (ring.parentNode) ring.parentNode.removeChild(ring); };
            } else {
                setTimeout(() => { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 350);
            }
        };
        anim.onfinish = finish;
        anim.oncancel = finish;
    } else {
        svgGroupEl.style.opacity = '1';
        if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
    }
    return duration;
}

/**
 * Domino: inserimento rigido delle tessere di plastica nella rastrelliera (senza flip da carta!).
 */
export function rackDominoTiles3D(tileEls, opts = {}) {
    if (!canAnimate3D() || !tileEls) return;
    const list = Array.from(tileEls).filter(Boolean);
    const stagger = opts.stagger ?? 38;
    list.forEach((el, idx) => {
        if (typeof el.animate !== 'function') return;
        el.animate([
            {
                transform: 'perspective(500px) translate3d(0, 20px, 0) rotateX(-28deg) scale(0.96)',
                opacity: 0,
                offset: 0
            },
            {
                transform: 'perspective(500px) translate3d(0, -2px, 0) rotateX(4deg) scale(1.01)',
                opacity: 1,
                offset: 0.78
            },
            {
                transform: 'perspective(500px) translate3d(0, 0, 0) rotateX(0deg) scale(1)',
                opacity: 1,
                offset: 1
            }
        ], {
            duration: 310,
            delay: idx * stagger,
            fill: 'backwards',
            easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)'
        });
    });
}

// =========================================================================
// BLOCCO 3 — FISICA 3D DADI, SEMI, MISSILI & PIOLI
// (YAHTZEE, MANCALA, BATTAGLIA NAVALE, MASTERMIND)
// =========================================================================

/**
 * Mancala: lancia una biglia 3D luminosa in arco parabolico dalla buca sorgente alla buca bersaglio.
 */
export function flyMancalaSeed3D(fromRectOrEl, toEl, opts = {}) {
    if (!canAnimate3D() || !toEl || typeof toEl.animate !== 'function') return 0;
    const fromRect = resolveRect(fromRectOrEl);
    const toRect = captureElementRect(toEl);
    if (!fromRect || !toRect) return 0;

    const sx = fromRect.left + fromRect.width / 2;
    const sy = fromRect.top + fromRect.height / 2;
    const tx = toRect.left + toRect.width / 2;
    const ty = toRect.top + toRect.height / 2;
    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.hypot(dx, dy);
    const duration = opts.duration ?? Math.round(Math.min(340, Math.max(190, 140 + dist * 0.45)));
    const arc = opts.arc ?? Math.min(38, 16 + dist * 0.14);
    const color = opts.color || '#22d3ee';

    const orb = document.createElement('span');
    orb.className = 'ua-mancala-seed-orb';
    orb.style.left = `${Math.round(sx - 6)}px`;
    orb.style.top = `${Math.round(sy - 6)}px`;
    orb.style.setProperty('--orb-color', color);
    document.body.appendChild(orb);

    if (typeof orb.animate === 'function') {
        const anim = orb.animate([
            { transform: 'translate3d(0, 0, 0) scale(0.95)', opacity: 0.95, offset: 0 },
            { transform: `translate3d(${(dx * 0.5).toFixed(1)}px, ${(dy * 0.5 - arc).toFixed(1)}px, 0) scale(1.28)`, opacity: 1, offset: 0.48 },
            { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.88)`, opacity: 0.9, offset: 1 }
        ], {
            duration,
            delay: opts.delay ?? 0,
            easing: 'cubic-bezier(0.24, 0.85, 0.34, 1)'
        });
        const cleanup = () => { if (orb.parentNode) orb.parentNode.removeChild(orb); };
        anim.onfinish = cleanup;
        anim.oncancel = cleanup;
    } else {
        setTimeout(() => { if (orb.parentNode) orb.parentNode.removeChild(orb); }, duration + (opts.delay ?? 0));
    }
    return duration;
}

/**
 * Mancala: raffica di biglie 3D catturate che volano dalle buche opposte fino al Mancala vincitore.
 */
export function popMancalaCapture3D(fromEls, storeEl, accentColor = '#fbbf24') {
    if (!canAnimate3D() || !storeEl || !fromEls) return;
    const list = Array.from(fromEls).filter(Boolean);
    list.forEach((el, i) => {
        for (let k = 0; k < 2; k++) {
            flyMancalaSeed3D(el, storeEl, {
                color: accentColor,
                delay: i * 65 + k * 70,
                duration: 460,
                arc: 42 + k * 8
            });
        }
    });
}

/**
 * Battaglia Navale: impatto balistico / onda radar 3D sulla cella colpita.
 */
export function launchBattleshipShot3D(cellEl, kind = 'miss') {
    if (!canAnimate3D() || !cellEl || typeof cellEl.appendChild !== 'function') return;

    const ringCount = kind === 'sunk' ? 2 : 1;
    const color = kind === 'sunk'
        ? '#f0abfc'
        : kind === 'hit'
            ? '#ef4444'
            : kind === 'radar'
                ? '#fbbf24'
                : '#38bdf8';

    for (let i = 0; i < ringCount; i++) {
        const ring = document.createElement('span');
        ring.className = 'ua-3d-impact-ring';
        ring.style.setProperty('--ring-color', color);
        cellEl.appendChild(ring);
        if (typeof ring.animate === 'function') {
            const endScale = kind === 'sunk' ? 2.4 + i * 0.7 : kind === 'radar' ? 2.6 : kind === 'hit' ? 1.85 : 1.55;
            const dur = kind === 'sunk' ? 700 + i * 160 : kind === 'radar' ? 760 : 520;
            const anim = ring.animate([
                { transform: 'translate(-50%, -50%) scale(0.25)', opacity: 0.95 },
                { transform: `translate(-50%, -50%) scale(${endScale})`, opacity: 0 }
            ], {
                duration: dur,
                delay: i * 130,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
            });
            const cleanup = () => { if (ring.parentNode) ring.parentNode.removeChild(ring); };
            anim.onfinish = cleanup;
            anim.oncancel = cleanup;
        } else {
            setTimeout(() => { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 650);
        }
    }

    if ((kind === 'hit' || kind === 'sunk' || kind === 'miss') && typeof cellEl.animate === 'function') {
        cellEl.animate([
            { transform: 'perspective(380px) translate3d(0, -10px, 0) scale(1.18) rotateX(10deg)', offset: 0 },
            { transform: 'perspective(380px) translate3d(0, 1.5px, 0) scale(0.92)', offset: 0.52 },
            { transform: 'perspective(380px) translate3d(0, 0, 0) scale(1)', offset: 1 }
        ], {
            duration: kind === 'sunk' ? 540 : 420,
            easing: 'cubic-bezier(0.22, 0.9, 0.32, 1)'
        });
    }
}

/**
 * Mastermind: inserimento tattile 3D del piolo colorato nel foro.
 */
export function dropMastermindPeg3D(pegEl, delayMs = 0) {
    if (!canAnimate3D() || !pegEl || typeof pegEl.animate !== 'function') return;
    pegEl.animate([
        { transform: 'perspective(360px) translate3d(0, -16px, 0) scale(1.32) rotateX(18deg)', opacity: 0.5, offset: 0 },
        { transform: 'perspective(360px) translate3d(0, 1.5px, 0) scale(0.9)', opacity: 1, offset: 0.62 },
        { transform: 'perspective(360px) translate3d(0, -1px, 0) scale(1.05)', opacity: 1, offset: 0.84 },
        { transform: 'perspective(360px) translate3d(0, 0, 0) scale(1)', opacity: 1, offset: 1 }
    ], {
        duration: 360,
        delay: delayMs,
        fill: 'backwards',
        easing: 'cubic-bezier(0.22, 0.9, 0.32, 1)'
    });
}

/**
 * Mastermind: rimbalzo sfalsato dei pioli chiave di risposta (● Oro / ○ Bianco).
 */
export function bounceMastermindClues3D(clueEls, baseDelayMs = 120) {
    if (!canAnimate3D() || !clueEls) return;
    const list = Array.from(clueEls).filter(Boolean);
    list.forEach((el, idx) => {
        if (typeof el.animate !== 'function') return;
        el.animate([
            { transform: 'scale(0.25)', opacity: 0, offset: 0 },
            { transform: 'scale(1.32)', opacity: 1, offset: 0.62 },
            { transform: 'scale(1)', opacity: 1, offset: 1 }
        ], {
            duration: 340,
            delay: baseDelayMs + idx * 75,
            fill: 'backwards',
            easing: 'cubic-bezier(0.22, 1.25, 0.36, 1)'
        });
    });
}
