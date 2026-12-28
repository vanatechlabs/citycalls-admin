'use client';

import * as React from 'react';

/**
 * Liquid glass under the mouse in the sidebar (as in the Moksha Voyage admin):
 * a spring carries one frosted drop from item to item — it stretches while it
 * flows and settles with a little wobble —, the light inside follows the
 * pointer and its rim shines towards it, a shine sweeps across as it lands and
 * a press squeezes it with a ripple. The item under it gets `data-glass-on`
 * (its icon lifts, its words nudge; see globals.css). Moved by hand in one
 * animation-frame loop, so no re-render per mouse move; with reduced motion it
 * just jumps.
 */
export function useLiquidGlass<T extends HTMLElement>(navRef: React.RefObject<T | null>) {
  const glassRef = React.useRef<HTMLDivElement>(null);
  const glassOn = React.useRef<HTMLElement | null>(null);
  // c / h: its centre and height (vc / vh their speeds, tc / th where they go); x / w: its side and width; mx / my: the light
  const spring = React.useRef({ c: 0, vc: 0, tc: 0, h: 0, vh: 0, th: 0, x: 0, w: 0, mx: 0, my: 0, tmx: 0, tmy: 0, raf: 0, last: 0 });

  React.useEffect(() => {
    const s = spring.current;
    return () => cancelAnimationFrame(s.raf);
  }, []);

  return React.useMemo(() => {
    const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const body = () => (glassRef.current?.firstElementChild as HTMLElement | null) ?? null;

    const paint = () => {
      const glass = glassRef.current;
      const s = spring.current;
      if (!glass) return;
      // (the faster it flows, the longer and a little narrower it gets — up to 14px)
      const stretch = Math.min(Math.abs(s.vc) * 0.028, 14);
      const height = Math.max(0, s.h + stretch);
      const width = s.w * (1 - Math.min(Math.abs(s.vc) / 9000, 0.05));
      glass.style.transform = `translate3d(${s.x + (s.w - width) / 2}px, ${s.c - height / 2}px, 0)`;
      glass.style.width = `${width}px`;
      glass.style.height = `${height}px`;
      glass.style.setProperty('--mx', `${s.mx}px`);
      glass.style.setProperty('--my', `${s.my}px`);
      glass.style.setProperty('--rim', `${(Math.atan2(s.mx - width / 2, -(s.my - height / 2)) * 180) / Math.PI}deg`);
    };

    function step(now: number) {
      const s = spring.current;
      const dt = Math.min(0.032, s.last ? (now - s.last) / 1000 : 0.016);
      s.last = now;
      // Stiffness 520 and damping 30 (critical is ~46): quick, with one small wobble as it settles
      s.vc += (520 * (s.tc - s.c) - 30 * s.vc) * dt;
      s.c += s.vc * dt;
      s.vh += (520 * (s.th - s.h) - 30 * s.vh) * dt;
      s.h += s.vh * dt;
      const ease = Math.min(1, dt * 14);
      s.mx += (s.tmx - s.mx) * ease;
      s.my += (s.tmy - s.my) * ease;
      const still =
        Math.abs(s.tc - s.c) < 0.3 && Math.abs(s.vc) < 2 && Math.abs(s.th - s.h) < 0.3 && Math.abs(s.vh) < 2 &&
        Math.abs(s.tmx - s.mx) < 0.5 && Math.abs(s.tmy - s.my) < 0.5;
      if (still) {
        Object.assign(s, { c: s.tc, h: s.th, vc: 0, vh: 0, mx: s.tmx, my: s.tmy, raf: 0, last: 0 });
        paint();
        return;
      }
      paint();
      s.raf = requestAnimationFrame(step);
    }
    const run = () => {
      const s = spring.current;
      if (!s.raf) s.raf = requestAnimationFrame(step);
    };

    const onPointerOver = (e: React.PointerEvent) => {
      const nav = navRef.current;
      const glass = glassRef.current;
      if (!nav || !glass || e.pointerType === 'touch') return;
      const item = (e.target as HTMLElement).closest<HTMLElement>('[data-glass]');
      if (!item || !nav.contains(item) || item === glassOn.current) return;
      const n = nav.getBoundingClientRect();
      const r = item.getBoundingClientRect();
      const s = spring.current;
      const appearing = !glassOn.current;
      glassOn.current?.removeAttribute('data-glass-on');
      item.setAttribute('data-glass-on', '');
      glassOn.current = item;
      s.x = r.left - n.left + nav.scrollLeft;
      s.w = r.width;
      s.tc = r.top - n.top + nav.scrollTop + r.height / 2;
      s.th = r.height;
      const quiet = calm();
      // From nothing it appears where the mouse is; from one item to the next it flows
      if (appearing || quiet) {
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        Object.assign(s, { c: s.tc, h: s.th, vc: 0, vh: 0, mx, my, tmx: mx, tmy: my });
        paint();
      } else run();
      glass.style.opacity = '1';
      const b = body();
      if (quiet || !b) return;
      if (appearing) {
        b.animate([{ transform: 'scale(0.86)', opacity: 0.35 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
      }
      // (the shine sweeps across as it lands)
      b.querySelector<HTMLElement>('.glass-sheen')?.animate(
        [{ transform: 'translateX(-130%) skewX(-18deg)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'translateX(230%) skewX(-18deg)', opacity: 0 }],
        { duration: 760, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
      );
    };

    const onPointerMove = (e: React.PointerEvent) => {
      const glass = glassRef.current;
      if (!glass || !glassOn.current) return;
      const g = glass.getBoundingClientRect();
      const s = spring.current;
      s.tmx = e.clientX - g.left;
      s.tmy = e.clientY - g.top;
      if (calm()) {
        s.mx = s.tmx;
        s.my = s.tmy;
        paint();
      } else run();
    };

    const onPointerLeave = () => {
      glassOn.current?.removeAttribute('data-glass-on');
      glassOn.current = null;
      const glass = glassRef.current;
      if (!glass) return;
      glass.style.opacity = '0';
      if (!calm()) body()?.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.9)' }], { duration: 260, easing: 'ease-in' });
    };

    // A press: the drop squeezes and springs back, and a ripple of light spreads from the pointer
    const onPointerDown = (e: React.PointerEvent) => {
      const b = body();
      if (!b || !glassOn.current || e.pointerType === 'touch' || calm()) return;
      b.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.95, 0.88)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
      const g = b.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'glass-ripple';
      ripple.style.left = `${e.clientX - g.left}px`;
      ripple.style.top = `${e.clientY - g.top}px`;
      b.appendChild(ripple);
      ripple.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0)', opacity: 0.6 },
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
        ],
        { duration: 650, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
      ).onfinish = () => ripple.remove();
    };

    return { glassRef, handlers: { onPointerOver, onPointerMove, onPointerLeave, onPointerDown } };
  }, [navRef]);
}
