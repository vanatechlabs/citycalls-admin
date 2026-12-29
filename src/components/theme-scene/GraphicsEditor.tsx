'use client';

import { useState } from 'react';
import { Box, Check, ChevronDown, CloudFog, Droplets, Gem, Lightbulb, Palette, PartyPopper, Sparkles, type LucideIcon } from 'lucide-react';

import {
  CELEBRATION_LABELS, celebrationFor, CELEBRATIONS, EFFECT_INFO, EFFECT_KEYS, GRADING_LOOKS, GRAPHICS_LEVELS, LOOK_LABELS, MATERIAL_LABELS, PBR_MATERIALS, SCENE_GROUPS, SCENE_LABELS, sceneFor,
  type GradingLook, type GraphicsEffect, type GraphicsQuality, type PbrMaterial, type SceneChoice, type ScenePlace, type ThemeGraphics,
} from '@/lib/themeScene/graphics';

const ICONS: Record<GraphicsEffect, LucideIcon> = { grading: Palette, geometry: Box, pbr: Gem, reflections: Droplets, bloom: Lightbulb, fog: CloudFog, celebration: PartyPopper };
const LOOK_SWATCH: Record<GradingLook, string> = {
  natural: 'linear-gradient(90deg,#6b7280,#e5e7eb)', warm: 'linear-gradient(90deg,#7c3f1d,#ffd9a0)', cool: 'linear-gradient(90deg,#1e3a5f,#d5ecff)',
  cinematic: 'linear-gradient(90deg,#12404a,#ffb877)', vivid: 'linear-gradient(90deg,#d6006c,#00b4d8,#ffd60a)', royal: 'linear-gradient(90deg,#3b0a57,#e8b84a)',
};
const MATERIAL_SWATCH: Record<PbrMaterial, string> = {
  gold: 'radial-gradient(circle at 32% 28%,#fff6cf,#f0b429 45%,#7a4b05)', brass: 'radial-gradient(circle at 32% 28%,#f2e3b0,#a9843a 50%,#4b3a16)',
  silver: 'radial-gradient(circle at 32% 28%,#ffffff,#b9bec6 50%,#565c66)', copper: 'radial-gradient(circle at 32% 28%,#ffe0cc,#c9683a 50%,#5a2410)',
  marble: 'radial-gradient(circle at 32% 28%,#ffffff,#e3ded6 60%,#a8a29a)', clay: 'radial-gradient(circle at 32% 28%,#dd9470,#9a4a2a 55%,#4f200f)',
};
const SELECT = 'mt-1 w-full border-2 border-gray-300 bg-white px-2 py-1.5 text-sm focus:border-[#3e8914] focus:outline-none';

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-[#3e8914]' : 'bg-gray-300'}`}>
      <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

function SceneTile({ scene, picture, selected, onPick }: { scene: SceneChoice; picture?: string; selected: boolean; onPick: (scene: SceneChoice) => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={() => onPick(scene)}
      className={`overflow-hidden border-2 text-left transition ${selected ? 'border-[#3e8914]' : 'border-gray-200 hover:border-gray-400'}`}>
      <span className="flex aspect-16/7 w-full items-center justify-center bg-gray-800 bg-cover bg-center text-white" style={picture ? { backgroundImage: `url(/theme-scenes/${picture}.jpg)` } : undefined}>
        {!picture && <Sparkles className="h-5 w-5" />}
      </span>
      <span className={`flex items-center gap-1 px-2 py-1 text-[11px] font-semibold ${selected ? 'bg-[#3e8914]/10 text-[#2b6410]' : 'text-gray-700'}`}>
        {selected && <Check className="h-3 w-3 shrink-0" />}{SCENE_LABELS[scene]}
      </span>
    </button>
  );
}

/** Scenes as pictures: this theme's festival first, the others one click away. */
function ScenePicker({ value, base, onPick }: { value: ThemeGraphics; base?: string; onPick: (scene: SceneChoice) => void }) {
  const [showAll, setShowAll] = useState(!base);
  const isOwn = (group: (typeof SCENE_GROUPS)[number]) => Boolean(base && group.bases.includes(base)) || group.scenes.some((scene) => scene === value.scene);
  const own = SCENE_GROUPS.filter(isOwn);
  const others = SCENE_GROUPS.filter((group) => !isOwn(group));
  const tile = (scene: SceneChoice) => <SceneTile key={scene} scene={scene} picture={scene} selected={value.scene === scene} onPick={onPick} />;
  return (
    <div className="mt-4">
      <div className="mb-1.5 text-xs font-medium text-gray-700">Scene</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SceneTile scene="auto" picture={base && sceneFor({ ...value, scene: 'auto' }, base)} selected={value.scene === 'auto'} onPick={onPick} />
        {own.flatMap((group) => group.scenes).map(tile)}
      </div>
      <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)} className="mt-2 flex items-center gap-1 text-xs font-semibold text-[#3e8914] hover:underline">
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAll ? 'rotate-180' : ''}`} />{showAll ? 'Hide other festivals’ scenes' : 'Scenes of other festivals'}
      </button>
      {showAll && (
        <div className="mt-2 max-h-96 space-y-3 overflow-y-auto border-2 border-gray-100 bg-gray-50 p-3">
          {others.map((group) => (
            <div key={group.title}>
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gray-500">{group.title}</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{group.scenes.map(tile)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The 3D look's controls: used by the theme editor and the partner app page. */
export default function GraphicsEditor({ value, onChange, title = '3D look', intro, base }: {
  value: ThemeGraphics; onChange: (next: ThemeGraphics) => void; title?: string; intro?: string;
  /** The theme's preset, when there is one theme: puts its own scenes first. */
  base?: string;
}) {
  const patch = <K extends GraphicsEffect>(key: K, next: Partial<ThemeGraphics[K]>) => onChange({ ...value, [key]: { ...value[key], ...next } });
  const activeLevel = GRAPHICS_LEVELS.find((l) => EFFECT_KEYS.every((key) => value[key].on && value[key].strength === l.strengths[key]))?.name;
  const applyLevel = (strengths: Record<GraphicsEffect, number>) => {
    const next = { ...value };
    const set = <K extends GraphicsEffect>(key: K) => { next[key] = { ...next[key], on: true, strength: strengths[key] }; };
    EFFECT_KEYS.forEach(set);
    onChange(next);
  };

  return (
    <div className="border-2 border-gray-100 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-gray-800">{title}</div>
          <p className="mt-1 text-xs text-gray-500">{intro ?? 'A live 3D festival scene in the header. The phone shows every change as you make it.'}</p>
        </div>
        <Switch on={value.enabled} label="3D look" onChange={(enabled) => onChange({ ...value, enabled })} />
      </div>

      {value.enabled && (
        <>
          <ScenePicker value={value} base={base} onPick={(scene) => onChange({ ...value, scene })} />

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-gray-700">Where it shows
              <select value={value.place} onChange={(e) => onChange({ ...value, place: e.target.value as ScenePlace })} className={SELECT}>
                <option value="top">Top, above the banner</option>
                <option value="stage">Below the offer tiles</option>
              </select>
            </label>
            <label className="text-xs font-medium text-gray-700">Phone quality
              <select value={value.quality} onChange={(e) => onChange({ ...value, quality: e.target.value as GraphicsQuality })} className={SELECT}>
                <option value="auto">Automatic (recommended)</option>
                <option value="high">Always sharp</option>
                <option value="battery">Save battery</option>
              </select>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-gray-600">Set every effect:</span>
            {GRAPHICS_LEVELS.map(({ name, strengths }) => (
              <button key={name} type="button" aria-pressed={activeLevel === name} onClick={() => applyLevel(strengths)}
                className={`flex items-center gap-1 border-2 px-3 py-1 font-semibold ${activeLevel === name ? 'border-[#3e8914] bg-[#3e8914]/10 text-[#2b6410]' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                {activeLevel === name && <Check className="h-3.5 w-3.5" />}{name}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {EFFECT_KEYS.map((key) => {
              const info = EFFECT_INFO[key];
              const effect = value[key];
              const Icon = ICONS[key];
              return (
                <div key={key} className={`border-2 p-3 transition-colors ${key === 'celebration' ? 'md:col-span-2' : ''} ${effect.on ? 'border-[#3e8914]/40 bg-[#3e8914]/3' : 'border-gray-100 bg-gray-50'}`}>
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${effect.on ? 'text-[#3e8914]' : 'text-gray-400'}`} />
                    <span className="flex-1 text-sm font-semibold text-gray-900">{info.title}</span>
                    <Switch on={effect.on} label={info.title} onChange={(on) => patch(key, { on } as Partial<ThemeGraphics[typeof key]>)} />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{info.hint}</p>
                  {effect.on && (
                    <>
                      <label className="mt-2 flex items-center gap-2 text-[11px] text-gray-500">
                        {info.low}
                        <input type="range" min={5} max={100} step={5} value={effect.strength} aria-label={`${info.title} strength`}
                          onChange={(e) => patch(key, { strength: Number(e.target.value) } as Partial<ThemeGraphics[typeof key]>)} className="h-1.5 flex-1 cursor-pointer accent-[#3e8914]" />
                        {info.high}
                        <span className="w-8 text-right font-semibold text-gray-700">{effect.strength}</span>
                      </label>
                      {key === 'grading' && (
                        <div className="mt-2 grid grid-cols-3 gap-1.5">
                          {GRADING_LOOKS.map((look) => (
                            <button key={look} type="button" aria-pressed={value.grading.look === look} onClick={() => patch('grading', { look })}
                              className={`border-2 p-1 text-[11px] font-semibold ${value.grading.look === look ? 'border-[#3e8914] text-[#2b6410]' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                              <span className="mb-1 block h-3" style={{ background: LOOK_SWATCH[look] }} />{LOOK_LABELS[look]}
                            </button>
                          ))}
                        </div>
                      )}
                      {key === 'pbr' && (
                        <div className="mt-2 grid grid-cols-3 gap-1.5">
                          {PBR_MATERIALS.map((material) => (
                            <button key={material} type="button" aria-pressed={value.pbr.material === material} onClick={() => patch('pbr', { material })}
                              className={`flex items-center gap-1.5 border-2 p-1 text-left text-[11px] font-semibold ${value.pbr.material === material ? 'border-[#3e8914] text-[#2b6410]' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                              <span className="h-5 w-5 shrink-0 rounded-full" style={{ background: MATERIAL_SWATCH[material] }} />{MATERIAL_LABELS[material]}
                            </button>
                          ))}
                        </div>
                      )}
                      {key === 'celebration' && (
                        <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                          {CELEBRATIONS.map((kind) => (
                            <button key={kind} type="button" aria-pressed={value.celebration.kind === kind} onClick={() => patch('celebration', { kind })}
                              className={`border-2 px-1.5 py-1.5 text-[11px] font-semibold ${value.celebration.kind === kind ? 'border-[#3e8914] text-[#2b6410]' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                              {CELEBRATION_LABELS[kind]}{kind === 'auto' && base ? ` (${CELEBRATION_LABELS[celebrationFor({ ...value, celebration: { ...value.celebration, kind } }, base)].toLowerCase()})` : ''}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
