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
