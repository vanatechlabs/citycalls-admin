import { animatedWebp } from './animatedWebp';
import { gradeFilter, sceneFor, type ThemeGraphics } from './graphics';
import { compileScene, drawScene, startScene } from './renderer';
import { celebrationIndex, type SceneLook, uniformsFor } from './uniforms';

// Phones don't draw the 3D scene: that would be slow and hot on cheaper ones.
// When a look is saved, this films it here, in the admin's browser, into a
// short looping picture with a see-through background, and phones play that.

/** What phones get (backend: sceneClipSchema). */
export interface SceneClip {
  image: string;
  /** What it was filmed from, so an unchanged look isn't filmed again. */
  look: string;
  /** Colour matrix for the header photos, as Flutter's ColorFilter.matrix. */
  tint?: number[];
}

const VERSION = 1; // raise when the scenes change, so saved looks are filmed again
const SECONDS = 4;
const SEAM_SECONDS = 0.7; // the end melts into the start for this long
const START = 2.3; // where the scenes are in full swing
const ASPECT = 390 / 168; // as wide as the phone, as high as in the preview
const FILMS: Record<ThemeGraphics['quality'], { width: number; frameMs: number }> = {
  auto: { width: 640, frameMs: 70 },
  high: { width: 800, frameMs: 60 },
  battery: { width: 480, frameMs: 100 },
};

function hash(text: string) {
  let a = 0x811c9dc5;
  let b = 0x1000193;
  for (let i = 0; i < text.length; i += 1) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b + text.charCodeAt(i), 0x5bd1e995) ^ (b >>> 15);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** A short name for everything a clip depends on. */
export function lookId(look: SceneLook) {
  const { graphics, base } = look;
  return `${VERSION}-${hash(JSON.stringify([sceneFor(graphics, base), graphics.quality, uniformsFor(look), gradeFilter(graphics) ?? '']))}`;
}

type Matrix = number[]; // 5 × 4: r, g, b, a and an offset (0–255) per row
const row3 = (m: number[]): Matrix => [m[0], m[1], m[2], 0, 0, m[3], m[4], m[5], 0, 0, m[6], m[7], m[8], 0, 0, 0, 0, 0, 1, 0];
// The CSS filter functions, as the Filter Effects specification defines them.
const FILTERS: Record<string, (v: number) => Matrix> = {
  contrast: (v) => { const m = row3([v, 0, 0, 0, v, 0, 0, 0, v]); for (const i of [4, 9, 14]) m[i] = 127.5 * (1 - v); return m; },
  saturate: (v) => row3([0.213 + 0.787 * v, 0.715 * (1 - v), 0.072 * (1 - v), 0.213 * (1 - v), 0.715 + 0.285 * v, 0.072 * (1 - v), 0.213 * (1 - v), 0.715 * (1 - v), 0.072 + 0.928 * v]),
  sepia: (v) => { const k = 1 - v; return row3([0.393 + 0.607 * k, 0.769 * v, 0.189 * v, 0.349 * v, 0.686 + 0.314 * k, 0.168 * v, 0.272 * v, 0.534 * v, 0.131 + 0.869 * k]); },
  'hue-rotate': (v) => {
    const c = Math.cos((v * Math.PI) / 180);
    const s = Math.sin((v * Math.PI) / 180);
    return row3([
      0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
    ]);
  },
};
/** `next` applied after `first`. */
const then = (first: Matrix, next: Matrix): Matrix => first.map((_, i) => {
  const r = Math.floor(i / 5) * 5;
  const c = i % 5;
  return [0, 1, 2, 3].reduce((sum, k) => sum + next[r + k] * first[k * 5 + c], c === 4 ? next[r + 4] : 0);
});

/** The colour grade of the header photos as one matrix; undefined when there is none. */
export function tintFor(graphics: ThemeGraphics): number[] | undefined {
  const steps = [...(gradeFilter(graphics) ?? '').matchAll(/([a-z-]+)\((-?[\d.]+)/g)].map(([, name, value]) => FILTERS[name](Number(value)));
  return steps.length ? steps.reduce(then).map((n) => Number(n.toFixed(4))) : undefined;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Films one loop of the scene. `onProgress` runs from 0 to 1. */
export async function filmScene(look: SceneLook, onProgress?: (done: number) => void): Promise<File> {
  const { width, frameMs } = FILMS[look.graphics.quality];
  const height = Math.round(width / ASPECT);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  const film = Object.assign(document.createElement('canvas'), { width, height });
  const pen = film.getContext('2d');
  if (!gl || !pen) throw new Error('This browser cannot draw the 3D scene. Use Chrome or Edge on a computer.');
  try {
    const { program, compiled } = compileScene(gl, sceneFor(look.graphics, look.base), celebrationIndex(look.graphics, look.base));
    while (!compiled()) await pause(40);
    if (!startScene(gl, program, gl.createBuffer())) throw new Error('This browser cannot draw the 3D scene. Use Chrome or Edge on a computer.');
    const uniforms = uniformsFor(look);
    const count = Math.round((SECONDS * 1000) / frameMs);
    const seam = Math.round((SEAM_SECONDS * 1000) / frameMs);
    const add = (frame: number, weight: number) => {
      drawScene(gl, program, uniforms, START + (frame * frameMs) / 1000);
      pen.globalAlpha = weight;
      pen.drawImage(canvas, 0, 0);
    };
    const frames: Uint8Array[] = [];
    for (let i = 0; i < count; i += 1) {
      pen.globalCompositeOperation = 'source-over';
      pen.clearRect(0, 0, width, height);
      const weight = Math.min(1, i / seam);
      // Adding the two shares keeps see-through parts right as they melt.
      pen.globalCompositeOperation = 'lighter';
      if (weight > 0) add(i, weight);
      if (weight < 1) add(i + count, 1 - weight);
      const blob = await new Promise<Blob | null>((resolve) => film.toBlob(resolve, 'image/webp', 0.78));
      if (blob?.type !== 'image/webp') throw new Error('This browser cannot save the 3D clip. Use Chrome or Edge on a computer.');
      if (gl.isContextLost()) throw new Error('The graphics card stopped while making the 3D clip. Save again.');
      frames.push(new Uint8Array(await blob.arrayBuffer()));
      onProgress?.((i + 1) / count);
    }
    return new File([animatedWebp(frames, width, height, frameMs)], `scene-${lookId(look)}.webp`, { type: 'image/webp' });
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
