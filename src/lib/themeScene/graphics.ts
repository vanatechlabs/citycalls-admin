import type { SceneName } from './shader';
export const GRADING_LOOKS = ['natural', 'warm', 'cool', 'cinematic', 'vivid', 'royal'] as const;
export type GradingLook = (typeof GRADING_LOOKS)[number];
export const PBR_MATERIALS = ['gold', 'brass', 'silver', 'copper', 'marble', 'clay'] as const;
export type PbrMaterial = (typeof PBR_MATERIALS)[number];
export const SCENE_CHOICES = [
  'auto', 'podium', 'diyas', 'tree', 'mirrorball', 'gulal', 'dome', 'kites', 'arch', 'rakhi', 'matki', 'modak', 'lamp', 'garba',
  'midnight', 'skyline', 'cottage', 'bonfire', 'pongal', 'flypast', 'redfort', 'pichkari', 'crescent', 'thali', 'jhula', 'dhol',
  'boat', 'bow', 'kandil', 'dhunuchi', 'sieve', 'ghat', 'pavilion', 'trishul', 'dhwaja',
] as const;
export type SceneChoice = (typeof SCENE_CHOICES)[number];
export const SCENE_PLACES = ['top', 'stage'] as const;
export type ScenePlace = (typeof SCENE_PLACES)[number];
export const GRAPHICS_QUALITY = ['auto', 'high', 'battery'] as const;
export type GraphicsQuality = (typeof GRAPHICS_QUALITY)[number];

// The shader is told a kind by its place in this list, so add new ones at the end.
export const CELEBRATIONS = ['auto', 'fireworks', 'confetti', 'tricolour', 'snow', 'petals', 'lanterns', 'sparkles', 'gulal'] as const;
export type Celebration = (typeof CELEBRATIONS)[number];

export const EFFECT_KEYS = ['grading', 'geometry', 'pbr', 'reflections', 'bloom', 'fog', 'celebration'] as const;
export type GraphicsEffect = (typeof EFFECT_KEYS)[number];

/** `strength` is 0–100. */
interface Effect { on: boolean; strength: number }

export interface ThemeGraphics {
  enabled: boolean;
  scene: SceneChoice;
  place: ScenePlace;
  quality: GraphicsQuality;
  grading: Effect & { look: GradingLook };
  geometry: Effect;
  pbr: Effect & { material: PbrMaterial };
  reflections: Effect;
  bloom: Effect;
  fog: Effect;
  celebration: Effect & { kind: Celebration };
}

export const DEFAULT_GRAPHICS: ThemeGraphics = {
  enabled: false,
  scene: 'auto',
  place: 'top',
  quality: 'auto',
  grading: { on: true, strength: 70, look: 'cinematic' },
  geometry: { on: true, strength: 80 },
  pbr: { on: true, strength: 60, material: 'gold' },
  reflections: { on: true, strength: 70 },
  bloom: { on: true, strength: 55 },
  fog: { on: true, strength: 45 },
  celebration: { on: true, strength: 55, kind: 'auto' },
};

/** Which scene each built-in look gets when the scene is left on "auto". */
const SCENE_FOR_BASE: Record<string, SceneName> = {
  christmas: 'tree', newyear: 'midnight', sankranti: 'kites', republicday: 'arch', independenceday: 'redfort', holi: 'gulal', eid: 'dome',
  rakhi: 'rakhi', janmashtami: 'matki', ganesh: 'modak', onam: 'lamp', navratri: 'garba', diwali: 'diyas',
  shivratri: 'trishul', ramnavami: 'dhwaja', dussehra: 'bow', karwachauth: 'sieve', chhath: 'ghat', gurunanak: 'pavilion',
};
/** Every scene, by the festival it belongs to; `bases` are the looks it suits. */
export const SCENE_GROUPS: { title: string; bases: string[]; scenes: SceneName[] }[] = [
  { title: 'New Year', bases: ['newyear'], scenes: ['midnight', 'skyline', 'mirrorball'] },
  { title: 'Lohri, Sankranti & Pongal', bases: ['sankranti'], scenes: ['kites', 'bonfire', 'pongal'] },
  { title: 'Republic & Independence Day', bases: ['republicday', 'independenceday'], scenes: ['arch', 'flypast', 'redfort'] },
  { title: 'Maha Shivratri', bases: ['shivratri'], scenes: ['trishul'] },
  { title: 'Holi', bases: ['holi'], scenes: ['gulal', 'pichkari'] },
  { title: 'Eid', bases: ['eid'], scenes: ['dome', 'crescent'] },
  { title: 'Ram Navami', bases: ['ramnavami'], scenes: ['dhwaja', 'bow'] },
  { title: 'Raksha Bandhan', bases: ['rakhi'], scenes: ['rakhi', 'thali'] },
  { title: 'Janmashtami', bases: ['janmashtami'], scenes: ['matki', 'jhula'] },
  { title: 'Ganesh Chaturthi', bases: ['ganesh'], scenes: ['modak', 'dhol'] },
  { title: 'Onam', bases: ['onam'], scenes: ['lamp', 'boat'] },
  { title: 'Navratri & Durga Puja', bases: ['navratri'], scenes: ['garba', 'dhunuchi'] },
  { title: 'Dussehra', bases: ['dussehra'], scenes: ['bow'] },
  { title: 'Karwa Chauth', bases: ['karwachauth'], scenes: ['sieve'] },
  { title: 'Diwali', bases: ['diwali'], scenes: ['diyas', 'kandil'] },
  { title: 'Chhath Puja', bases: ['chhath'], scenes: ['ghat'] },
  { title: 'Guru Nanak Jayanti', bases: ['gurunanak'], scenes: ['pavilion'] },
  { title: 'Christmas', bases: ['christmas'], scenes: ['tree', 'cottage'] },
  { title: 'Any time', bases: ['classic', 'clappro', 'higlow'], scenes: ['podium'] },
];

/** What flies in the air when the celebration is left on "auto". */
const CELEBRATION_FOR_BASE: Record<string, Exclude<Celebration, 'auto'>> = {
  christmas: 'snow', newyear: 'fireworks', republicday: 'tricolour', independenceday: 'tricolour', holi: 'gulal', rakhi: 'petals',
  janmashtami: 'petals', ganesh: 'petals', onam: 'petals', navratri: 'confetti', diwali: 'fireworks',
  ramnavami: 'petals', dussehra: 'fireworks', gurunanak: 'lanterns',
};
export function celebrationFor(graphics: ThemeGraphics, base: string): Exclude<Celebration, 'auto'> {
  return graphics.celebration.kind === 'auto' ? CELEBRATION_FOR_BASE[base] ?? 'sparkles' : graphics.celebration.kind;
}

/** The year in the New Year scene: the coming one in December, else this one. */
export function sceneYear(now = new Date()) {
  return now.getFullYear() + (now.getMonth() === 11 ? 1 : 0);
}

export function sceneFor(graphics: ThemeGraphics, base: string): SceneName {
  return graphics.scene === 'auto' ? SCENE_FOR_BASE[base] ?? 'podium' : graphics.scene;
}

/** What a festival preset asks of the 3D look; the rest is DEFAULT_GRAPHICS. */
export interface GraphicsHint { scene?: SceneChoice; celebration?: Celebration; material?: PbrMaterial; look?: GradingLook }
export function graphicsFor(hint: GraphicsHint = {}): ThemeGraphics {
  const g = structuredClone(DEFAULT_GRAPHICS);
  return {
    ...g,
    scene: hint.scene ?? g.scene,
    grading: { ...g.grading, look: hint.look ?? g.grading.look },
    pbr: { ...g.pbr, material: hint.material ?? g.pbr.material },
    celebration: { ...g.celebration, kind: hint.celebration ?? g.celebration.kind },
  };
}

/** A saved theme's graphics with anything missing filled in. */
export function withGraphicsDefaults(saved?: Partial<ThemeGraphics> | null): ThemeGraphics {
  const d = DEFAULT_GRAPHICS;
  if (!saved) return structuredClone(d);
  return {
    enabled: saved.enabled ?? d.enabled,
    scene: saved.scene ?? d.scene,
    place: saved.place ?? d.place,
    quality: saved.quality ?? d.quality,
    grading: { ...d.grading, ...saved.grading },
    geometry: { ...d.geometry, ...saved.geometry },
    pbr: { ...d.pbr, ...saved.pbr },
    reflections: { ...d.reflections, ...saved.reflections },
    bloom: { ...d.bloom, ...saved.bloom },
    fog: { ...d.fog, ...saved.fog },
    // Looks saved before this effect existed keep looking as they did.
    celebration: { ...d.celebration, on: false, ...saved.celebration },
  };
}

type Rgb = [number, number, number];
// exposure, contrast, saturation at full strength; tints multiply the shadows
// and the highlights.
const LOOKS: Record<GradingLook, { exposure: number; contrast: number; saturation: number; shadow: Rgb; high: Rgb }> = {
  natural: { exposure: 1.1, contrast: 1.05, saturation: 1.05, shadow: [1, 1, 1], high: [1, 1, 1] },
  warm: { exposure: 1.16, contrast: 1.08, saturation: 1.12, shadow: [1.08, 0.96, 0.86], high: [1.14, 1, 0.82] },
  cool: { exposure: 1.1, contrast: 1.1, saturation: 1, shadow: [0.82, 0.96, 1.2], high: [0.92, 1, 1.12] },
  cinematic: { exposure: 1.14, contrast: 1.24, saturation: 1.1, shadow: [0.9, 0.97, 1.12], high: [1.15, 1, 0.86] },
  vivid: { exposure: 1.18, contrast: 1.16, saturation: 1.42, shadow: [1, 1, 1.02], high: [1.03, 1, 0.97] },
  royal: { exposure: 1.08, contrast: 1.28, saturation: 1.18, shadow: [1.06, 0.86, 1.14], high: [1.18, 1, 0.76] },
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Exposure, contrast, saturation and the two tints for the chosen look and strength. */
export function gradeValues(grading: ThemeGraphics['grading']) {
  const look = LOOKS[grading.look];
  const t = grading.strength / 100;
  const tint = (c: Rgb): Rgb => [mix(1, c[0], t), mix(1, c[1], t), mix(1, c[2], t)];
  return { exposure: mix(1, look.exposure, t), contrast: mix(1, look.contrast, t), saturation: mix(1, look.saturation, t), shadow: tint(look.shadow), high: tint(look.high) };
}

/** The same grade for the header's photos, as a CSS filter. */
export function gradeFilter(graphics: ThemeGraphics): string | undefined {
  if (!graphics.enabled || !graphics.grading.on || graphics.grading.strength === 0) return undefined;
  const g = gradeValues(graphics.grading);
  const warmth = g.high[0] - g.high[2];
  return [
    `contrast(${(1 + (g.contrast - 1) * 0.7).toFixed(3)})`,
    `saturate(${g.saturation.toFixed(3)})`,
    warmth > 0.02 ? `sepia(${Math.min(0.4, warmth * 0.7).toFixed(3)})` : '',
    warmth < -0.02 ? `hue-rotate(${(warmth * 40).toFixed(1)}deg)` : '',
  ].filter(Boolean).join(' ');
}

export const EFFECT_INFO: Record<GraphicsEffect, { title: string; hint: string; low: string; high: string }> = {
  grading: { title: 'Colour grading', hint: 'A film-style colour look over the scene and the header photos.', low: 'Light', high: 'Strong' },
  geometry: { title: 'Detailed geometry', hint: 'Carving, beads, petals and patterns on every object, and the rangoli on the floor.', low: 'Simple', high: 'Rich' },
  pbr: { title: 'PBR textures', hint: 'Real material surfaces: how metal, marble or clay catches the light.', low: 'Matte', high: 'Polished' },
  reflections: { title: 'Planar reflections', hint: 'The floor mirrors the scene, like polished marble.', low: 'Faint', high: 'Mirror' },
  bloom: { title: 'Emissive bloom', hint: 'Flames, bulbs and lamps glow and light up what is around them.', low: 'Soft', high: 'Bright' },
  fog: { title: 'Volumetric fog', hint: 'Mist drifting near the floor, with light beams passing through it.', low: 'Thin', high: 'Thick' },
  celebration: { title: 'Celebration', hint: 'Fireworks, confetti, snow and more in the air around the scene.', low: 'A few', high: 'Lots' },
};

export const LOOK_LABELS: Record<GradingLook, string> = { natural: 'Natural', warm: 'Warm', cool: 'Cool', cinematic: 'Cinematic', vivid: 'Vivid', royal: 'Royal' };
export const MATERIAL_LABELS: Record<PbrMaterial, string> = { gold: 'Gold', brass: 'Antique brass', silver: 'Silver', copper: 'Copper', marble: 'Marble', clay: 'Clay' };
export const SCENE_LABELS: Record<SceneChoice, string> = {
  auto: 'Match the theme', podium: 'Display stage', diyas: 'Diyas and rangoli', tree: 'Christmas tree', mirrorball: 'Party mirror ball', gulal: 'Gulal bowls', dome: 'Dome and lanterns',
  kites: 'Kites and charkhi', arch: 'India Gate', rakhi: 'Rakhi and gifts', matki: 'Matki and flute', modak: 'Modak thali', lamp: 'Brass lamp and pookalam', garba: 'Garba pot and dandiya',
  midnight: 'Midnight clock and year', skyline: 'City at midnight', cottage: 'Snowman and cottage', bonfire: 'Lohri bonfire', pongal: 'Pongal pot and sugarcane',
  flypast: 'Ashoka Chakra and flypast', redfort: 'Red Fort and Tiranga', pichkari: 'Pichkari splash', crescent: 'Big moon and lanterns', thali: 'Rakhi thali and laddoos',
  jhula: 'Flower swing and flute', dhol: 'Dhol tasha', boat: 'Snake boat and parasols', bow: 'Bow and golden arrow', kandil: 'Akash kandil and anar',
  dhunuchi: 'Dhunuchi and dhak', sieve: 'Moon through the sieve', ghat: 'Sunrise at the ghat', pavilion: 'Golden pavilion on water', trishul: 'Trishul and damru', dhwaja: 'Temple flag and lotuses',
};

export const CELEBRATION_LABELS: Record<Celebration, string> = {
  auto: 'Match the theme', fireworks: 'Fireworks', confetti: 'Confetti', tricolour: 'Tricolour confetti', snow: 'Snow', petals: 'Flower petals', lanterns: 'Sky lanterns',
  sparkles: 'Sparkles', gulal: 'Gulal clouds',
};

const level = (grading: number, geometry: number, pbr: number, reflections: number, bloom: number, fog: number, celebration: number) => ({ grading, geometry, pbr, reflections, bloom, fog, celebration });
/** One-click strengths; the look, material and scene stay as chosen. */
export const GRAPHICS_LEVELS: { name: string; strengths: Record<GraphicsEffect, number> }[] = [
  { name: 'Subtle', strengths: level(40, 60, 45, 40, 30, 20, 30) },
  { name: 'Balanced', strengths: level(70, 80, 60, 70, 55, 45, 55) },
  { name: 'Dramatic', strengths: level(100, 100, 80, 90, 85, 75, 90) },
];
