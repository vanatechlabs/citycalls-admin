'use client';

import { useEffect, useRef, useState } from 'react';
import { ADMIN_EFFECTS_DEFAULTS, AdminEffects, newYear, newYearShows } from '@/lib/hooks/useSidebarEffects';

/*
 * Winter in the admin sidebar, as in the Moksha admin (Admin Section → Settings → Sidebar Effects):
 *  - Snow in three depths — far (tiny, faint, slow), middle, and near (large soft bokeh, and six-armed
 *    crystals turning slowly) — each flake swaying in a wind that turns now and then, melting away at
 *    the foot of the menu (nothing piles up there).
 *  - Snowballs: now and then (every snowballEverySec) one is thrown at the sidebar from a side — it flies
 *    in an arc, growing as it comes closer, spinning — and splats: a white blob with lobes, powder
 *    flying off, that slowly slides down and melts away.
 *  - New Year fireworks:
 *     · rockets rising from the snow on a wavering, zig-zag path, a glowing tail and falling sparks behind
 *       them, that burst as a peony, a drooping golden willow, a ring, a crossette (its stars burst again),
 *       a twinkling strobe or a palm;
 *     · sky shots — a cake firing small shells one after another in a fan;
 *    how many rockets and sky shots go up at a time, how often, how big a rocket's burst and how many
 *    shells in a sky shot are set there too, as is how much snow falls;
 *    each burst flashes on the menu and tints the snow near it.
 * One canvas behind the menu (never over its words); still while the tab is hidden; none for reduced motion.
 * `light`: the White / Beauty sidebars (a white menu) — the snow is a soft blue-grey and the fireworks are
 * drawn normally instead of as added light, so both show on white.
 */

type RGB = [number, number, number];
type Flake = { x: number; y: number; r: number; speed: number; sway: number; phase: number; spin: number; alpha: number; depth: number; crystal: boolean; angle: number; turn: number };
type Shell = 'peony' | 'willow' | 'ring' | 'crossette' | 'strobe' | 'palm' | 'small';
type Star = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hx: number[];
  hy: number[];
  life: number;
  max: number;
  color: RGB;
  size: number;
  drag: number;
  fall: number;
  strobe: boolean;
  split: boolean;
  tail: number;
};
type Rocket = { x: number; y: number; vx: number; vy: number; age: number; wobble: number; wobbleRate: number; jitter: number; burstY: number; color: RGB; shell: Shell; hx: number[]; hy: number[]; small: boolean };
type Light = { x: number; y: number; color: RGB; power: number };
// A thrown snowball: from (x0, y0) to (tx, ty) in T seconds, on an arc `arc` px above the straight line
type Ball = { x0: number; y0: number; tx: number; ty: number; arc: number; T: number; t: number; r0: number; r1: number; angle: number; spin: number; trail: { x: number; y: number; r: number }[] };
// Its splat where it hit: lobes around a blob, powder flying off, sliding down as it melts
type Splat = { x: number; y: number; r: number; lobes: { dx: number; dy: number; rr: number }[]; powder: { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number }[]; age: number; life: number; slide: number };

// Where the flakes land: this far above the menu's foot (just above the Logout button)
const GROUND_FROM_BOTTOM = 14;
// Never more stars than this at once (the sidebar stays light)
const MOST_STARS = 1100;
const PALETTE: RGB[] = [
  [255, 214, 102],
  [255, 180, 162],
  [127, 231, 218],
  [255, 255, 255],
  [255, 140, 70],
  [196, 160, 255],
  [255, 110, 160],
  [120, 200, 255],
  [140, 255, 150],
];
// (on white: deeper colours, so they show)
const PALETTE_LIGHT: RGB[] = [
  [230, 150, 20],
  [235, 80, 90],
  [20, 160, 150],
  [120, 80, 220],
  [230, 90, 30],
  [210, 50, 130],
  [40, 120, 220],
  [60, 160, 60],
];
const GOLD: RGB = [255, 196, 90];
const GOLD_LIGHT: RGB = [214, 140, 20];

const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a))})`;
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

// bar: the top bar's strip of snow — short, so flakes fall slower and fade only
// at its very bottom edge, and nothing piles up.
// count: how many flakes (else Settings → Sidebar Effects → Snowflakes).
// fire: Settings' live preview — each time a number goes up, its rockets (or
// sky shots) go up at once instead of waiting for their time.
export default function SidebarSnow({ count, effects = ADMIN_EFFECTS_DEFAULTS, light = false, bar = false, fire }: {
  count?: number;
  effects?: AdminEffects;
  light?: boolean;
  bar?: boolean;
  fire?: { rocket: number; skyshot: number };
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fireRef = useRef(fire);
  useEffect(() => {
    fireRef.current = fire;
  }, [fire]);
  const {
    snow, snowballs: snowballsOn, snowballEverySec, rockets: rocketsOn, skyshots: skyshotsOn, rocketEverySec, skyshotEverySec,
    rocketCount, rocketBurstPct, skyshotCount, skyshotShells,
  } = effects;
  const flakeCount = count ?? effects.snowCount;
  const festive = newYearShows(effects);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rocketsNow = festive && rocketsOn;
    const skyshotsNow = festive && skyshotsOn;
    const fireworksOn = rocketsNow || skyshotsNow;
    if (!snow && !fireworksOn && !snowballsOn) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const palette = light ? PALETTE_LIGHT : PALETTE;
    const gold = light ? GOLD_LIGHT : GOLD;
    const glow: GlobalCompositeOperation = light ? 'source-over' : 'lighter';
    // (the snow's colour: white on the dark sidebar, a soft blue-grey on white)
    const flakeRgb = light ? '150,178,205' : '255,255,255';
    const flakeEdge = light ? '170,196,220' : '235,248,255';

    let w = 0;
    let h = 0;
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = box.width;
      h = box.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // A soft flake, drawn once: bright at its heart, melting into the air at its edge
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 32;
    const sc = sprite.getContext('2d');
    if (sc) {
      const g = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, `rgba(${flakeRgb},1)`);
      g.addColorStop(0.35, `rgba(${flakeRgb},0.9)`);
      g.addColorStop(0.7, `rgba(${flakeEdge},0.35)`);
      g.addColorStop(1, `rgba(${flakeEdge},0)`);
      sc.fillStyle = g;
      sc.fillRect(0, 0, 32, 32);
    }
    // A star's glow in each colour, drawn once: a glow without shadowBlur, light to draw
    const glows = new Map<string, HTMLCanvasElement>();
    const glowOf = (c: RGB) => {
      const id = c.join(',');
      let g = glows.get(id);
      if (!g) {
        g = document.createElement('canvas');
        g.width = g.height = 24;
        const gc = g.getContext('2d');
        if (gc) {
          const grad = gc.createRadialGradient(12, 12, 0, 12, 12, 12);
          grad.addColorStop(0, light ? rgba(c, 1) : 'rgba(255,255,255,1)');
          grad.addColorStop(0.18, rgba(c, 1));
          grad.addColorStop(0.5, rgba(c, 0.35));
          grad.addColorStop(1, rgba(c, 0));
          gc.fillStyle = grad;
          gc.fillRect(0, 0, 24, 24);
        }
        glows.set(id, g);
      }
      return g;
    };

    /* ── Snow ── */
    // depth 0 = far away (tiny, faint, slow), 1 = close by (large, soft, quick); a few near ones are crystals
    const make = (fromTop: boolean): Flake => {
      const depth = Math.random() ** 1.7;
      const crystal = depth > 0.62 && Math.random() < 0.35;
      return {
        x: Math.random() * w,
        y: fromTop ? (bar ? -4 - Math.random() * 14 : -14 - Math.random() * 40) : Math.random() * h,
        r: crystal ? 2.6 + Math.random() * 2.2 : 0.6 + depth * 2.9,
        speed: (13 + depth * 44 + Math.random() * 6) * (bar ? 0.45 : 1),
        sway: 4 + depth * 16,
        phase: Math.random() * Math.PI * 2,
        spin: 0.5 + Math.random() * 1.1,
        alpha: 0.3 + depth * 0.6,
        depth,
        crystal,
        angle: Math.random() * Math.PI,
        turn: (Math.random() - 0.5) * 1.2,
      };
    };
    const flakes = snow ? Array.from({ length: flakeCount }, () => make(false)) : [];

    const drawCrystal = (f: Flake, alpha: number, tint: RGB | null, tintAlpha: number) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = tint && tintAlpha > 0.02 ? rgba(tint, 0.6 + tintAlpha * 0.4) : light ? 'rgba(120,155,190,0.95)' : 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 0.75;
      ctx.lineCap = 'round';
      ctx.shadowColor = light ? 'rgba(120,155,190,0.6)' : 'rgba(255,255,255,0.9)';
      ctx.shadowBlur = 5;
      const arm = f.r;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const cx = Math.cos(a);
        const cy = Math.sin(a);
        ctx.moveTo(0, 0);
        ctx.lineTo(cx * arm, cy * arm);
        // (two little branches on each arm)
        const bx = cx * arm * 0.55;
        const by = cy * arm * 0.55;
        const b = arm * 0.32;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.7) * b, by + Math.sin(a + 0.7) * b);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.7) * b, by + Math.sin(a - 0.7) * b);
      }
      ctx.stroke();
      ctx.restore();
    };

    /* ── Snowballs ── */
    const balls: Ball[] = [];
    const splats: Splat[] = [];
    let ballAt = performance.now() + 2500;
    const throwBall = () => {
      const fromLeft = Math.random() < 0.5;
      balls.push({
        x0: fromLeft ? -14 : w + 14,
        y0: h * (0.55 + Math.random() * 0.35),
        tx: w * (0.25 + Math.random() * 0.5),
        ty: h * (0.14 + Math.random() * 0.46),
        arc: 40 + Math.random() * 60,
        T: 0.7 + Math.random() * 0.3,
        t: 0,
        r0: 3.5,
        r1: 9 + Math.random() * 4,
        angle: Math.random() * Math.PI * 2,
        spin: (fromLeft ? 1 : -1) * (6 + Math.random() * 6),
        trail: [],
      });
    };
    const splat = (b: Ball) => {
      const r = b.r1;
      const lobes = Array.from({ length: 8 + Math.floor(Math.random() * 4) }, () => {
        const a = Math.random() * Math.PI * 2;
        const d = r * (0.6 + Math.random() * 0.7);
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.85, rr: r * (0.3 + Math.random() * 0.4) };
      });
      const powder = Array.from({ length: 12 + Math.floor(Math.random() * 6) }, () => {
        const a = Math.random() * Math.PI * 2;
        const v = 60 + Math.random() * 110;
        const max = 0.4 + Math.random() * 0.35;
        return { x: b.tx, y: b.ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0, max, r: 0.8 + Math.random() * 1.4 };
      });
      splats.push({ x: b.tx, y: b.ty, r, lobes, powder, age: 0, life: 2.6 + Math.random() * 0.6, slide: 6 + Math.random() * 6 });
    };
    // (a snowball's colours: white, shaded blue-grey; on white a cooler, deeper shade so it shows)
    const ballLight = light ? '246,250,253' : '255,255,255';
    const ballShade = light ? '150,175,200' : '196,214,232';
    const splatEdge = light ? 'rgba(140,168,196,' : 'rgba(205,222,238,';

    /* ── Fireworks ── */
    const stars: Star[] = [];
    const rockets: Rocket[] = [];
    let lightUp: Light | null = null;
    // (a rocket every rocketEverySec, a sky shot every skyshotEverySec — a little give either way, so it isn't a metronome)
    const every = (sec: number) => sec * 1000 * (0.88 + Math.random() * 0.24);
    let rocketAt = performance.now() + 1200;
    let cakeAt = performance.now() + 1200 + every(skyshotEverySec) / 2;
    // (a sky shot's shells still to fire: when, from where, which way)
    // (the preview's 'now': presses already seen)
    let firedRocket = fireRef.current?.rocket ?? 0;
    let firedSkyshot = fireRef.current?.skyshot ?? 0;
    // (and the rockets of one go, a moment apart: big)
    const queued: { at: number; x: number; vx: number; color: RGB; big?: boolean }[] = [];

    const addStar = (s: Partial<Star> & { x: number; y: number; vx: number; vy: number; color: RGB }) => {
      if (stars.length >= MOST_STARS) return;
      stars.push({ hx: [], hy: [], life: 0, max: 1.4, size: 1.2, drag: 0.35, fall: 60, strobe: false, split: false, tail: 4, ...s });
    };

    const rocket = (o: { x: number; vx?: number; small?: boolean; color?: RGB; shell?: Shell }) => {
      const small = Boolean(o.small);
      rockets.push({
        x: o.x,
        y: h - GROUND_FROM_BOTTOM,
        vx: o.vx ?? (Math.random() - 0.5) * 26,
        vy: small ? -(210 + Math.random() * 60) : -(300 + Math.random() * 100),
        age: 0,
        // (the zig-zag: a sway of its own, and a little shake)
        wobble: small ? 10 + Math.random() * 18 : 26 + Math.random() * 46,
        wobbleRate: 7 + Math.random() * 9,
        jitter: small ? 8 : 22,
        burstY: small ? h * (0.4 + Math.random() * 0.22) : h * (0.1 + Math.random() * 0.33),
        color: o.color || pick(palette),
        shell: o.shell || (small ? 'small' : pick<Shell>(['peony', 'peony', 'willow', 'ring', 'crossette', 'strobe', 'palm'])),
        hx: [],
        hy: [],
        small,
      });
    };

    const burst = (r: Rocket) => {
      const second = Math.random() < 0.5 ? pick(palette) : r.color;
      const at = { x: r.x, y: r.y };
      // (a rocket's burst as big as Settings say — a sky shot's small shells as they are)
      const size = r.small ? 1 : rocketBurstPct / 100;
      const round = (count: number, speed: () => number, extra: Partial<Star> = {}) => {
        const n = Math.max(3, Math.round(count * size));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + Math.random() * 0.15;
          const v = speed();
          addStar({ ...at, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: i % 3 === 0 ? second : r.color, ...extra });
        }
      };
      const white: RGB = light ? [90, 90, 110] : [255, 255, 255];
      switch (r.shell) {
        case 'willow':
          // (long golden strands that hang and droop)
          round(70, () => 40 + Math.random() * 55, { color: gold, max: 2.4 + Math.random() * 0.9, drag: 0.22, fall: 34, tail: 9, size: 1 });
          break;
        case 'ring':
          round(56, () => 92 + Math.random() * 8, { max: 1.5 + Math.random() * 0.3 });
          round(24, () => 30 + Math.random() * 25, { color: white, max: 1 });
          break;
        case 'crossette':
          // (its stars burst again, each into four)
          round(18, () => 70 + Math.random() * 30, { split: true, max: 0.65, size: 1.6, tail: 6 });
          break;
        case 'strobe':
          round(60, () => 35 + Math.random() * 80, { strobe: true, color: white, max: 1.7 + Math.random() * 0.6 });
          round(20, () => 50 + Math.random() * 40, { max: 1.2 });
          break;
        case 'palm':
          // (a few thick comets, then their sparks)
          round(8, () => 95 + Math.random() * 20, { color: gold, size: 2.4, tail: 8, max: 1.6, drag: 0.4 });
          round(30, () => 20 + Math.random() * 60, { max: 1.1 });
          break;
        case 'small':
          round(26 + Math.floor(Math.random() * 12), () => 25 + Math.random() * 45, { max: 0.9 + Math.random() * 0.5, size: 1 });
          break;
        default:
          // peony: a full round bloom, with a bright heart
          round(80 + Math.floor(Math.random() * 40), () => 30 + Math.random() * 95, { max: 1.3 + Math.random() * 0.9 });
          round(18, () => 10 + Math.random() * 25, { color: white, max: 0.7 });
      }
      lightUp = { x: r.x, y: r.y, color: r.color, power: r.small ? 0.55 : 1 };
    };

    let wind = 0;
    let windTo = 0;
    let gustAt = 0;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      if (now > gustAt) {
        windTo = (Math.random() - 0.45) * (Math.random() < 0.2 ? 34 : 14);
        gustAt = now + 2500 + Math.random() * 5500;
      }
      wind += (windTo - wind) * Math.min(1, dt * 0.7);
      const ground = bar ? h + 4 : h - GROUND_FROM_BOTTOM;
      ctx.clearRect(0, 0, w, h);

      /* Fireworks first — far away, behind the snow */
      if (fireworksOn) {
        // rocketCount rockets every rocketEverySec, each in its own part of the sky, a moment apart;
        // skyshotCount sky shots every skyshotEverySec
        const lane = (i: number, n: number, edge: number) => edge + ((i + 0.15 + Math.random() * 0.7) / n) * Math.max(10, w - edge * 2);
        // (the preview's 'Rockets now' / 'Sky shots now': up at once)
        const asked = fireRef.current;
        if (asked && asked.rocket !== firedRocket) {
          firedRocket = asked.rocket;
          rocketAt = 0;
        }
        if (asked && asked.skyshot !== firedSkyshot) {
          firedSkyshot = asked.skyshot;
          cakeAt = 0;
        }
        if (rocketsNow && now > rocketAt) {
          for (let i = 0; i < rocketCount; i++) queued.push({ at: now + i * (160 + Math.random() * 180), x: lane(i, rocketCount, 22), vx: 0, color: pick(palette), big: true });
          rocketAt = now + every(rocketEverySec);
        }
        if (skyshotsNow && now > cakeAt) {
          for (let c = 0; c < skyshotCount; c++) {
            const x = lane(c, skyshotCount, 30);
            const start = now + c * (380 + Math.random() * 220);
            // (up to skyshotShells shells, as many as three fewer: 6–9 by default)
            const fewest = Math.max(1, skyshotShells - 3);
            const n = fewest + Math.floor(Math.random() * (skyshotShells - fewest + 1));
            const color = pick(palette);
            for (let i = 0; i < n; i++) queued.push({ at: start + i * (110 + Math.random() * 60), x, vx: -70 + (140 * i) / Math.max(1, n - 1) + (Math.random() - 0.5) * 14, color: Math.random() < 0.6 ? color : pick(palette) });
          }
          cakeAt = now + every(skyshotEverySec);
        }
        for (let i = queued.length - 1; i >= 0; i--)
          if (now >= queued[i].at) {
            const q = queued.splice(i, 1)[0];
            if (q.big) rocket({ x: q.x });
            else rocket({ x: q.x, vx: q.vx, small: true, color: q.color });
          }

        ctx.globalCompositeOperation = glow;
        // (the burst's flash on the menu)
        const lit = lightUp as Light | null;
        if (lit && lit.power > 0.01) {
          const g = ctx.createRadialGradient(lit.x, lit.y, 0, lit.x, lit.y, 210);
          g.addColorStop(0, rgba(lit.color, (light ? 0.1 : 0.26) * lit.power));
          g.addColorStop(0.5, rgba(lit.color, (light ? 0.03 : 0.08) * lit.power));
          g.addColorStop(1, rgba(lit.color, 0));
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          lit.power *= Math.pow(0.03, dt);
        }

        // rockets: rising on a wavering, zig-zag path, a glowing tail, sparks dropping behind
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.age += dt;
          r.hx.push(r.x);
          r.hy.push(r.y);
          if (r.hx.length > 12) {
            r.hx.shift();
            r.hy.shift();
          }
          r.x += (r.vx + Math.sin(r.age * r.wobbleRate) * r.wobble + (Math.random() - 0.5) * r.jitter) * dt;
          r.y += r.vy * dt;
          r.vy += 95 * dt;
          if (r.x < 6 || r.x > w - 6) r.vx = -r.vx;
          for (let k = 1; k < r.hx.length; k++) {
            ctx.strokeStyle = rgba(gold, (k / r.hx.length) * 0.85);
            ctx.lineWidth = r.small ? 1 : 1.6;
            ctx.beginPath();
            ctx.moveTo(r.hx[k - 1], r.hy[k - 1]);
            ctx.lineTo(r.hx[k], r.hy[k]);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          ctx.drawImage(glowOf(light ? gold : [255, 230, 180]), r.x - 5, r.y - 5, 10, 10);
          if (Math.random() < (r.small ? 0.5 : 0.9))
            addStar({ x: r.x, y: r.y, vx: (Math.random() - 0.5) * 24, vy: 10 + Math.random() * 25, color: gold, max: 0.35 + Math.random() * 0.35, size: 0.8, tail: 2, fall: 80 });
          if (r.y <= r.burstY || r.vy >= -25) {
            burst(r);
            rockets.splice(i, 1);
          }
        }

        // stars: streaking, slowing, falling, fading; strobes blink; crossettes burst again
        for (let i = stars.length - 1; i >= 0; i--) {
          const s = stars[i];
          s.life += dt;
          if (s.life >= s.max) {
            if (s.split)
              for (let k = 0; k < 4; k++) {
                const a = Math.atan2(s.vy, s.vx) + Math.PI / 4 + (k * Math.PI) / 2;
                addStar({ x: s.x, y: s.y, vx: Math.cos(a) * 45, vy: Math.sin(a) * 45, color: s.color, max: 0.8 + Math.random() * 0.3, size: 1 });
              }
            stars.splice(i, 1);
            continue;
          }
          s.hx.push(s.x);
          s.hy.push(s.y);
          if (s.hx.length > s.tail) {
            s.hx.shift();
            s.hy.shift();
          }
          const drag = Math.pow(s.drag, dt);
          s.vx *= drag;
          s.vy = s.vy * drag + s.fall * dt;
          s.x += (s.vx + wind * 0.3) * dt;
          s.y += s.vy * dt;
          const k = 1 - s.life / s.max;
          let a = Math.min(1, k * 1.4) * 0.95;
          if (s.strobe && k < 0.6) a *= Math.sin(t * 40 + i) > 0.2 ? 1.3 : 0.05;
          // (its streak)
          if (s.hx.length > 1) {
            ctx.strokeStyle = rgba(s.color, a * 0.55);
            ctx.lineWidth = s.size * 0.9;
            ctx.beginPath();
            ctx.moveTo(s.hx[0], s.hy[0]);
            for (let j = 1; j < s.hx.length; j++) ctx.lineTo(s.hx[j], s.hy[j]);
            ctx.lineTo(s.x, s.y);
            ctx.stroke();
          }
          // (its glowing head)
          const size = 3 + s.size * 3.2;
          ctx.globalAlpha = Math.min(1, a);
          ctx.drawImage(glowOf(s.color), s.x - size / 2, s.y - size / 2, size, size);
          ctx.globalAlpha = 1;
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      /* Snow */
      const lit = lightUp as Light | null;
      for (const f of flakes) {
        f.phase += dt * f.spin;
        f.angle += dt * f.turn;
        f.y += f.speed * dt;
        f.x += (wind * (0.35 + f.depth * 0.9) + Math.sin(f.phase) * f.sway * 0.7) * dt;
        if (f.x < -10) f.x = w + 10;
        else if (f.x > w + 10) f.x = -10;
        // (melting away at the foot of the menu, then falling again from the top)
        const fade = bar ? 12 : 36;
        const melt = ground - fade;
        let alpha = f.alpha;
        if (f.y > melt) alpha *= Math.max(0, 1 - (f.y - melt) / fade);
        if (f.y > ground || alpha <= 0.01) {
          Object.assign(f, make(true));
          continue;
        }
        // (a burst near it lights it in its colour)
        const near = lit && lit.power > 0.03 ? Math.max(0, 1 - Math.hypot(f.x - lit.x, f.y - lit.y) / 190) * lit.power : 0;
        if (f.crystal) {
          drawCrystal(f, alpha, lit ? lit.color : null, near);
          continue;
        }
        const size = f.r * (f.depth > 0.55 ? 4.6 : 3.2);
        ctx.globalAlpha = alpha * (f.depth > 0.8 ? 0.75 : 1);
        ctx.drawImage(sprite, f.x - size / 2, f.y - size / 2, size, size);
        if (near > 0.05 && lit) {
          ctx.globalAlpha = near * 0.6 * alpha;
          ctx.fillStyle = rgba(lit.color, 1);
          ctx.beginPath();
          ctx.arc(f.x, f.y, Math.max(0.6, f.r * 0.9), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      /* Snowballs: thrown now and then, splatting on the sidebar */
      if (snowballsOn && now > ballAt) {
        throwBall();
        ballAt = now + snowballEverySec * 1000 * (0.85 + Math.random() * 0.3);
      }
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.t += dt;
        const u = Math.min(1, b.t / b.T);
        const x = b.x0 + (b.tx - b.x0) * u;
        const y = b.y0 + (b.ty - b.y0) * u - b.arc * 4 * u * (1 - u);
        // (coming closer: it grows; it spins as it flies)
        const r = b.r0 + (b.r1 - b.r0) * Math.pow(u, 1.6);
        b.angle += b.spin * dt;
        b.trail.push({ x, y, r });
        if (b.trail.length > 7) b.trail.shift();
        // (a puff of powder behind it)
        for (let k = 0; k < b.trail.length - 1; k++) {
          const p = b.trail[k];
          ctx.globalAlpha = (k / b.trail.length) * 0.35;
          ctx.drawImage(sprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        }
        ctx.globalAlpha = 1;
        // (its shadow, then the ball: lit from the top left, shaded below)
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.ellipse(x + r * 0.35, y + r * 0.55, r * 0.95, r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        g.addColorStop(0, `rgba(${ballLight},1)`);
        g.addColorStop(0.6, `rgba(${ballLight},0.97)`);
        g.addColorStop(1, `rgba(${ballShade},1)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        // (packed-snow specks turning with it)
        ctx.fillStyle = `rgba(${ballShade},0.7)`;
        for (let k = 0; k < 5; k++) {
          const a = b.angle + k * 1.37;
          const d = r * (0.25 + (k % 3) * 0.2);
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(0.5, r * 0.09), 0, Math.PI * 2);
          ctx.fill();
        }
        if (u >= 1) {
          splat(b);
          balls.splice(i, 1);
        }
      }
      for (let i = splats.length - 1; i >= 0; i--) {
        const sp = splats[i];
        sp.age += dt;
        if (sp.age >= sp.life) {
          splats.splice(i, 1);
          continue;
        }
        // (pops out, holds, then melts away while sliding down)
        const pop = Math.min(1, 0.55 + sp.age * 7);
        const a = sp.age > sp.life - 1.1 ? (sp.life - sp.age) / 1.1 : 1;
        const cy = sp.y + sp.slide * sp.age;
        const r = sp.r * pop;
        // (a drip running down from it)
        const drip = Math.min(sp.r * 2.4, sp.slide * sp.age * 1.6);
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = `rgba(${ballLight},1)`;
        ctx.beginPath();
        ctx.roundRect(sp.x - r * 0.18, cy, r * 0.36, r * 0.4 + drip, r * 0.18);
        ctx.fill();
        // (the blob: a body and its lobes, one shape)
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(sp.x, cy, r, 0, Math.PI * 2);
        for (const l of sp.lobes) {
          ctx.moveTo(sp.x + l.dx * pop + l.rr * pop, cy + l.dy * pop);
          ctx.arc(sp.x + l.dx * pop, cy + l.dy * pop, l.rr * pop, 0, Math.PI * 2);
        }
        ctx.fillStyle = `rgba(${ballLight},0.96)`;
        ctx.strokeStyle = `${splatEdge}${0.7 * a})`;
        ctx.lineWidth = 0.8;
        ctx.fill();
        ctx.stroke();
        // (its packed middle, shaded)
        const g = ctx.createRadialGradient(sp.x - r * 0.25, cy - r * 0.25, 0, sp.x, cy, r * 0.9);
        g.addColorStop(0, `rgba(${ballLight},0)`);
        g.addColorStop(1, `rgba(${ballShade},0.45)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sp.x, cy, r * 0.9, 0, Math.PI * 2);
        ctx.fill();
        // (powder flying off)
        for (const pw of sp.powder) {
          if (pw.life >= pw.max) continue;
          pw.life += dt;
          pw.vy += 300 * dt;
          pw.x += pw.vx * dt;
          pw.y += pw.vy * dt;
          ctx.globalAlpha = Math.max(0, 1 - pw.life / pw.max);
          ctx.drawImage(sprite, pw.x - pw.r * 2, pw.y - pw.r * 2, pw.r * 4, pw.r * 4);
        }
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // (still while the tab is hidden; on again where it was)
    const onVisible = () => {
      cancelAnimationFrame(raf);
      if (document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVisible);
    const watch = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    watch?.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisible);
      watch?.disconnect();
    };
  }, [flakeCount, snow, snowballsOn, snowballEverySec, rocketsOn, skyshotsOn, rocketEverySec, skyshotEverySec, rocketCount, rocketBurstPct, skyshotCount, skyshotShells, festive, light, bar]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}

/** "Happy New Year 2027" under the logo in the New Year's days: gold letters shimmering, a reflection below, stars twinkling */
export function NewYearBanner({ effects = ADMIN_EFFECTS_DEFAULTS }: { effects?: AdminEffects }) {
  const { year } = newYear();
  if (!effects.newYear || !newYearShows(effects)) return null;
  return (
    <span aria-label={`Happy New Year ${year}`} className="ny-banner pointer-events-none">
      <span className="ny-line">
        <span className="ny-star" aria-hidden>
          ✦
        </span>
        <span className="ny-text">Happy New Year {year}</span>
        <span className="ny-star ny-star-2" aria-hidden>
          ✦
        </span>
      </span>
      <span className="ny-reflection" aria-hidden>
        <span className="ny-text">Happy New Year {year}</span>
      </span>
    </span>
  );
}

/**
 * The effects behind the sidebar's menu: a layer the size of the menu's visible area that stays put while the
 * menu scrolls (sticky at its top, height kept in step with the menu), behind the menu items.
 */
export function SidebarEffectsLayer({ scroller, effects, light }: { scroller: React.RefObject<HTMLElement | null>; effects: AdminEffects; light: boolean }) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // (called once right away, then on every resize)
    const watch = new ResizeObserver(() => setHeight(el.clientHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, [scroller]);
  if (!height) return null;
  return (
    <div aria-hidden className="pointer-events-none sticky top-0 z-0 h-0 w-full shrink-0">
      <div className="absolute inset-x-0 top-0" style={{ height }}>
        <SidebarSnow effects={effects} light={light} />
      </div>
    </div>
  );
}
