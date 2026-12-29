import { celebrationFor, CELEBRATIONS, gradeValues, PBR_MATERIALS, sceneFor, sceneYear, type ThemeGraphics } from './graphics';

/** What a scene is drawn from: the 3D look and the theme's own colours. */
export interface SceneLook {
  graphics: ThemeGraphics;
  /** The preset the theme starts from; picks the scene and celebration on "auto". */
  base: string;
  header: string[];
  accent: string;
  tag: string;
  /** For the New Year scene, when the theme's dates say which; else sceneYear(). */
  year?: number;
}

const linear = (hex: string) => [1, 3, 5].map((i) => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return Number.isNaN(c) ? 0 : c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** The celebration's number for fragmentShader() and uParty; 0 when it is off. */
export const celebrationIndex = (g: ThemeGraphics, base: string) => (g.celebration.on ? CELEBRATIONS.indexOf(celebrationFor(g, base)) : 0);

/** Everything the shader reads, from the theme's settings. */
export function uniformsFor({ graphics: g, base, header, accent, tag, year }: SceneLook) {
  const level = (effect: { on: boolean; strength: number }) => (effect.on ? effect.strength / 100 : 0);
  const grade = gradeValues(g.grading);
  const top = header[0] ?? '#0B0B0B';
  return {
    uTop: linear(top),
    uBottom: linear(header[header.length - 1] ?? top),
    uAccent: linear(accent),
    uTag: linear(tag),
    uFx: [level(g.geometry), level(g.reflections), level(g.bloom), level(g.fog)],
    uMat: [g.pbr.on ? 1 : 0, PBR_MATERIALS.indexOf(g.pbr.material), g.pbr.strength / 100, g.quality === 'battery' ? 0.7 : 1],
    uGrade: [g.grading.on ? 1 : 0, grade.exposure, grade.contrast, grade.saturation],
    uShadowTint: grade.shadow,
    uHighTint: grade.high,
    uParty: [celebrationIndex(g, base), g.celebration.strength / 100, sceneFor(g, base) === 'midnight' ? year ?? sceneYear() : 0, 0],
  };
}
