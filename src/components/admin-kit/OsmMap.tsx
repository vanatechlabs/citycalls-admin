'use client';

import { useCallback, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react';
import { Locate, Minus, Plus } from 'lucide-react';

// A small OpenStreetMap view with coloured pins — enough for "where is
// everyone" and "which PINs are covered", without pulling in a map library.
// Tiles come from tile.openstreetmap.org (attribution shown, as OSM asks).

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label?: string;
  title: string;
  size?: number;
  ring?: boolean;
}

const TILE = 256;
const DEFAULT_CENTER = { lat: 28.6139, lng: 77.209 }; // Delhi NCR

function project(lat: number, lng: number, z: number) {
  const scale = TILE * 2 ** z;
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale };
}

function fit(points: MapPoint[], width: number, height: number) {
  if (!points.length) return { z: 10, ...project(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng, 10) };
  for (let z = 15; z >= 3; z--) {
    const ps = points.map((p) => project(p.lat, p.lng, z));
    const xs = ps.map((p) => p.x);
    const ys = ps.map((p) => p.y);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    if (w <= width - 80 && h <= height - 80) {
      return { z, x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 };
    }
  }
  const p = project(points[0].lat, points[0].lng, 3);
  return { z: 3, ...p };
}

// Container width without setState-in-effect: a tiny external store fed by a
// ResizeObserver on the element.
function useElementWidth(ref: React.RefObject<HTMLDivElement | null>) {
  const subscribe = useCallback((notify: () => void) => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return () => undefined;
    const ro = new ResizeObserver(notify);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return useSyncExternalStore(subscribe, () => ref.current?.clientWidth ?? 0, () => 0);
}

export function OsmMap({ points, height = 420, selectedId, onSelect, emptyText }: {
  points: MapPoint[];
  height?: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  emptyText?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useElementWidth(box) || 800;
  const auto = useMemo(() => fit(points, width, height), [points, width, height]);
  const [manual, setManual] = useState<{ z: number; x: number; y: number } | null>(null);
  const view = manual ?? auto;
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);

  const zoomBy = (d: number) => {
    const z = Math.min(18, Math.max(3, view.z + d));
    const f = 2 ** (z - view.z);
    setManual({ z, x: view.x * f, y: view.y * f });
  };

  const left = view.x - width / 2;
  const top = view.y - height / 2;
  const n = 2 ** view.z;
  const tiles: { key: string; src: string; x: number; y: number }[] = [];
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
      if (ty < 0 || ty >= n) continue;
      const wx = ((tx % n) + n) % n;
      tiles.push({ key: `${view.z}-${tx}-${ty}`, src: `https://tile.openstreetmap.org/${view.z}/${wx}/${ty}.png`, x: tx * TILE - left, y: ty * TILE - top });
    }
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
    d.moved = true;
    setManual({ z: view.z, x: d.vx - dx, y: d.vy - dy });
  };
  const onUp = () => { drag.current = null; };

  return (
    <div ref={box} className="relative w-full touch-none overflow-hidden border-2 border-gray-200 bg-[#e8eef2] select-none" style={{ height }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}
      onWheel={(e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1 : -1); } }}
    >
      {tiles.map((t) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={t.key} src={t.src} alt="" draggable={false} className="pointer-events-none absolute" style={{ left: t.x, top: t.y, width: TILE, height: TILE }} />
      ))}

      {points.map((p) => {
        const pos = project(p.lat, p.lng, view.z);
        const x = pos.x - left;
        const y = pos.y - top;
        if (x < -40 || y < -40 || x > width + 40 || y > height + 40) return null;
        const size = p.size ?? 14;
        const selected = selectedId === p.id;
        return (
          <button
            key={p.id}
            type="button"
            title={p.title}
            onClick={(e) => { e.stopPropagation(); onSelect?.(p.id); }}
            className="group absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: x, top: y, zIndex: selected ? 30 : 10 }}
          >
            <span
              className={`block rounded-full border-2 border-white shadow-[0_2px_6px_rgba(0,0,0,0.35)] ${p.ring ? 'animate-pulse' : ''}`}
              style={{ width: selected ? size + 6 : size, height: selected ? size + 6 : size, background: p.color, outline: selected ? `3px solid ${p.color}55` : undefined }}
            />
            {p.label && (
              <span className={`absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded bg-white/95 px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap text-[#233D4D] shadow ${selected ? '' : 'opacity-0 group-hover:opacity-100'}`}>
                {p.label}
              </span>
            )}
          </button>
        );
      })}

      {!points.length && emptyText && (
        <div className="absolute inset-x-0 top-4 mx-auto w-fit rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#475569] shadow">{emptyText}</div>
      )}

      <div className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-lg border border-gray-300 bg-white shadow" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => zoomBy(1)} className="flex h-8 w-8 items-center justify-center hover:bg-gray-50" aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
        <button type="button" onClick={() => zoomBy(-1)} className="flex h-8 w-8 items-center justify-center border-t border-gray-200 hover:bg-gray-50" aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
        <button type="button" onClick={() => setManual(null)} className="flex h-8 w-8 items-center justify-center border-t border-gray-200 hover:bg-gray-50" aria-label="Fit all pins" title="Fit all pins"><Locate className="h-4 w-4" /></button>
      </div>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute right-0 bottom-0 bg-white/85 px-1.5 py-0.5 text-[10px] text-[#475569]" onPointerDown={(e) => e.stopPropagation()}>
        © OpenStreetMap contributors
      </a>
    </div>
  );
}
