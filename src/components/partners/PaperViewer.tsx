'use client';

import { useCallback, useRef, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { ChevronLeft, ChevronRight, ExternalLink, FileText, Loader2, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { usePrivateFile } from '@/lib/hooks/useOnboarding';

// The one place that shows a private document. The file comes with the
// sign-in and lives in memory: its address is given back as soon as the
// picture leaves the screen.

/** A private paper, or a picture that has a public address (the photo of a technician). */
export interface ShownPaper { name: string; fileId?: string | null; src?: string | null }

const ZOOMS = [1, 1.5, 2, 3, 4];

/** Points an image or a frame at the file for as long as it is on screen. */
function useShow(blob?: Blob) {
  return useCallback((element: HTMLImageElement | HTMLIFrameElement | null) => {
    if (!element || !blob) return undefined;
    const url = URL.createObjectURL(blob);
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
}

function openInTab(blob: Blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  // Long enough for the other tab to have read it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const TOOL = 'flex h-10 w-10 items-center justify-center hover:text-[#fdba74] disabled:opacity-40';

function Shown({ paper, zoom, turn }: { paper: ShownPaper; zoom: number; turn: number }) {
  const file = usePrivateFile(paper.fileId);
  const show = useShow(file.data);
  if (paper.fileId && file.isError) return <p className="m-auto max-w-sm bg-white p-4 text-center text-sm font-semibold text-red-600">This document could not be opened. You may not have the right to see it, or it is no longer on the server.</p>;
  if (paper.fileId && !file.data) return <Loader2 className="m-auto h-8 w-8 animate-spin text-white" />;
  if (file.data?.type === 'application/pdf') return <iframe ref={show} title={paper.name} className="mx-auto h-full w-full max-w-4xl bg-white" />;
  const sideways = turn % 180 !== 0;
  return (
    <div className="relative shrink-0" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%`, containerType: 'size' }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a private picture held in memory */}
      <img ref={paper.fileId ? show : undefined} src={paper.fileId ? undefined : paper.src ?? undefined} alt={paper.name} className="absolute top-1/2 left-1/2 max-w-none object-contain"
        style={{ width: sideways ? '100cqh' : '100cqw', height: sideways ? '100cqw' : '100cqh', transform: `translate(-50%, -50%) rotate(${turn}deg)` }} />
    </div>
  );
}

export function PaperViewer({ papers, start = 0, onClose }: { papers: ShownPaper[]; start?: number; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const [zoom, setZoom] = useState(0);
  const [turn, setTurn] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const paper = papers[Math.min(index, papers.length - 1)];
  const file = usePrivateFile(paper.fileId);
  const pdf = file.data?.type === 'application/pdf';

  const go = (step: number) => { setIndex((index + step + papers.length) % papers.length); setZoom(0); setTurn(0); };
  const zoomTo = (next: number) => {
    setZoom(next);
    // Keep the middle in the middle.
    requestAnimationFrame(() => area.current?.scrollTo((area.current.scrollWidth - area.current.clientWidth) / 2, (area.current.scrollHeight - area.current.clientHeight) / 2));
  };

  return (
    <Dialog.Root open onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        {/* Dark by itself: a backdrop is left out when this opens on top of a side sheet. */}
        <Dialog.Popup className="fixed inset-0 z-[70] flex flex-col bg-black/90 p-2 outline-none sm:p-6"
          onKeyDown={(e) => { if (papers.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) go(e.key === 'ArrowLeft' ? -1 : 1); }}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 text-white">
            <Dialog.Title className="min-w-0 truncate text-sm font-bold">{paper.name}{papers.length > 1 && <span className="ml-2 font-medium text-gray-300">{index + 1} of {papers.length}</span>}</Dialog.Title>
            <div className="ml-auto flex shrink-0 items-center">
              {!pdf && (
                <>
                  <button type="button" aria-label="Smaller" disabled={zoom === 0} onClick={() => zoomTo(zoom - 1)} className={TOOL}><ZoomOut className="h-5 w-5" /></button>
                  <button type="button" aria-label="Larger" disabled={zoom === ZOOMS.length - 1} onClick={() => zoomTo(zoom + 1)} className={TOOL}><ZoomIn className="h-5 w-5" /></button>
                  <button type="button" aria-label="Turn" onClick={() => setTurn((turn + 90) % 360)} className={TOOL}><RotateCw className="h-5 w-5" /></button>
                </>
              )}
              {file.data && <button type="button" aria-label="Open in a new tab" onClick={() => openInTab(file.data)} className={TOOL}><ExternalLink className="h-5 w-5" /></button>}
              <Dialog.Close aria-label="Close" className={TOOL}><X className="h-6 w-6" /></Dialog.Close>
            </div>
          </div>
          <div ref={area} className="flex min-h-0 flex-1 overflow-auto"><Shown key={paper.fileId ?? paper.src} paper={paper} zoom={ZOOMS[zoom]} turn={turn} /></div>
          {papers.length > 1 && (
            <div className="mt-2 flex justify-center gap-3 text-white">
              <button type="button" onClick={() => go(-1)} className="inline-flex h-10 items-center gap-1 px-3 text-sm font-bold hover:text-[#fdba74]"><ChevronLeft className="h-5 w-5" />Previous</button>
              <button type="button" onClick={() => go(1)} className="inline-flex h-10 items-center gap-1 px-3 text-sm font-bold hover:text-[#fdba74]">Next<ChevronRight className="h-5 w-5" /></button>
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Small preview; a click enlarges it. */
export function PaperThumb({ paper, onOpen, className = 'h-20 w-28' }: { paper: ShownPaper; onOpen: () => void; className?: string }) {
  const file = usePrivateFile(paper.fileId);
  const show = useShow(file.data);
  const picture = paper.fileId ? file.data?.type.startsWith('image/') : !!paper.src;
  return (
    <button type="button" onClick={onOpen} aria-label={`Open ${paper.name}`} title={paper.name} className={`relative flex shrink-0 items-center justify-center overflow-hidden border-2 border-gray-200 bg-gray-50 hover:border-[#2563eb] ${className}`}>
      {picture
        // eslint-disable-next-line @next/next/no-img-element -- a private picture held in memory
        ? <img ref={paper.fileId ? show : undefined} src={paper.fileId ? undefined : paper.src ?? undefined} alt="" className="h-full w-full object-cover" />
        : paper.fileId && file.isLoading ? <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
          : <span className="flex flex-col items-center gap-1 text-[10px] font-bold text-gray-500"><FileText className="h-6 w-6" />{file.isError ? 'Can’t open' : 'PDF'}</span>}
    </button>
  );
}
