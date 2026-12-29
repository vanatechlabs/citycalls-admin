'use client';

import { type DragEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import { toast } from 'sonner';
import { CloudDownload, Copy, History, Info, KeyRound, Pause, Play, Rocket, Save, Smartphone, Trash2, TriangleAlert, UploadCloud, X } from 'lucide-react';
import { ActionButton, AdminPage, EmptyNote, INPUT, LABEL, NavyPanel, Panel, Pill, type PillTone, StatBox } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { type AppRelease, type AppReleaseList, downloadLink, type ReleaseApp, releaseErrorCode, uploadApk, useAppReleases, useReleaseActions } from '@/lib/hooks/useAppReleases';

// Upload a new APK here and every phone with the app offers it as an update.
// The same page serves both apps.

const APPS: Record<ReleaseApp, { title: string; subtitle: string; people: string }> = {
  CUSTOMER: { title: 'Customer App Updates', subtitle: 'Upload a new APK once. Every customer’s phone offers it by itself.', people: 'customers' },
  VENDOR: { title: 'Partner App Updates', subtitle: 'Upload a new APK once. Every partner’s and technician’s phone offers it by itself.', people: 'partners and technicians' },
};
const MAX_BYTES = 250 * 1024 * 1024;
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const day = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '–');
const confirm = async (title: string, text: string, confirmButtonText: string, confirmButtonColor = '#3e8914') =>
  (await Swal.fire({ icon: 'warning', title, text, showCancelButton: true, confirmButtonText, cancelButtonText: 'Cancel', confirmButtonColor, cancelButtonColor: '#6b7280' })).isConfirmed;

function stateOf(release: AppRelease, liveId: string | null): { label: string; tone: PillTone } {
  if (release._id === liveId) return { label: 'Live on phones', tone: 'green' };
  if (release.status === 'LIVE') return { label: 'Replaced', tone: 'gray' };
  if (release.status === 'PAUSED') return { label: 'Stopped', tone: 'amber' };
  if (release.status === 'ARCHIVED') return { label: 'Deleted', tone: 'gray' };
  return { label: 'Not published', tone: 'blue' };
}

// ─── Upload ──────────────────────────────────────────────────────────────────

function UploadPanel({ app, onUploaded }: { app: ReleaseApp; onUploaded: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const [upload, setUpload] = useState<{ name: string; size: number; sent: number } | null>(null);
  const [problem, setProblem] = useState('');
  const [over, setOver] = useState(false);
  const busy = upload !== null;

  // Closing the tab would lose the upload.
  useEffect(() => {
    if (!busy) return undefined;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);
  useEffect(() => () => abort.current?.abort(), []);

  const send = async (file?: File) => {
    if (!file || busy) return;
    setProblem('');
    if (!/\.apk$/i.test(file.name)) { setProblem('Choose the .apk file.'); return; }
    if (file.size > MAX_BYTES) { setProblem(`This file is ${mb(file.size)}. The limit is ${mb(MAX_BYTES)}.`); return; }
    const controller = new AbortController();
    abort.current = controller;
    setUpload({ name: file.name, size: file.size, sent: 0 });
    try {
      const release = await uploadApk(app, file, controller.signal, (sent) => setUpload((u) => u && { ...u, sent: Math.max(u.sent, sent) }));
      toast.success(`Version ${release.versionName} is uploaded. Write what is new, then publish it.`);
      onUploaded();
    } catch (error) {
      if (!controller.signal.aborted) setProblem(apiErrorMessage(error, 'The upload stopped. Check the internet connection and try again.'));
    } finally {
      setUpload(null);
      if (input.current) input.current.value = '';
    }
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void send(e.dataTransfer.files[0]); };
  const percent = upload ? Math.floor((upload.sent / upload.size) * 100) : 0;

  return (
    <Panel title="Upload a new version" icon={<UploadCloud className="h-5 w-5" />}>
      {upload ? (
        <div className="border-2 border-gray-200 p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate font-bold text-[#233D4D]">{upload.name}</p>
            <ActionButton size="sm" tone="outline" icon={<X className="h-3.5 w-3.5" />} onClick={() => abort.current?.abort()}>Cancel</ActionButton>
          </div>
          <div className="mt-3 h-3 overflow-hidden bg-gray-100" role="progressbar" aria-label="Upload" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-[#3e8914] transition-[width]" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 text-xs font-semibold text-gray-500">{percent < 100 ? `${mb(upload.sent)} of ${mb(upload.size)} · ${percent}%` : 'Reading the APK…'}</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={`flex w-full cursor-pointer flex-col items-center border-2 border-dashed px-6 py-9 text-center transition-colors ${over ? 'border-[#3e8914] bg-[#3e8914]/5' : 'border-gray-300 hover:border-[#3e8914]'}`}
        >
          <UploadCloud className="h-9 w-9 text-[#3e8914]" />
          <span className="mt-2 font-bold text-[#233D4D]">Choose the APK or drop it here</span>
          <span className="mt-1 text-xs text-gray-500">Phones see nothing until you publish it.</span>
        </button>
      )}
      <input ref={input} type="file" accept=".apk,application/vnd.android.package-archive" className="hidden" aria-label="APK file" onChange={(e) => void send(e.target.files?.[0])} />
      {problem && <p role="alert" className="mt-3 flex items-start gap-2 border-2 border-[#fca5a5] bg-[#fee2e2] px-3 py-2 text-sm font-semibold text-[#b91c1c]"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />{problem}</p>}
    </Panel>
  );
}

// ─── One version ─────────────────────────────────────────────────────────────

function ReleaseCard({ release, list, app }: { release: AppRelease; list: AppReleaseList; app: ReleaseApp }) {
  const { update, publish, pause, remove } = useReleaseActions(app);
  const [notes, setNotes] = useState(release.notes);
  const [mandatory, setMandatory] = useState(release.mandatory);
  const state = stateOf(release, list.liveId);
  const live = list.items.find((r) => r._id === list.liveId);
  const dirty = notes.trim() !== release.notes || mandatory !== release.mandatory;
  const editable = release.status !== 'ARCHIVED' && !(release.status === 'LIVE' && release._id !== list.liveId);
  const newKey = !release.publishedAt && live && live.certSha256 !== release.certSha256;
  const fail = (error: unknown) => toast.error(apiErrorMessage(error, 'That did not work. Try again.'));

  const save = async () => {
    try {
      await update.mutateAsync({ id: release._id, notes: notes.trim(), mandatory });
      toast.success('Saved');
    } catch (error) { fail(error); }
  };
  const goLive = async (acceptNewKey = false) => {
    try {
      if (dirty) await update.mutateAsync({ id: release._id, notes: notes.trim(), mandatory });
      await publish.mutateAsync({ id: release._id, acceptNewKey });
      toast.success(`Version ${release.versionName} is live. Phones offer it the next time the app opens.`);
    } catch (error) {
      if (releaseErrorCode(error) === 'SIGNING_KEY_CHANGED') {
        if (await confirm('Signed with a different key', `Android will not install this over the app people have now. Everyone would have to uninstall the old app first.${mandatory ? ' Because “Everyone must update” is on, nobody could use the app until they do, and work not yet sent from the phone would be lost.' : ''} Publish it anyway?`, 'Publish anyway', '#dc2626')) await goLive(true);
      } else fail(error);
    }
  };
  const askPublish = async () => {
    const text = mandatory ? `Everyone on an older version must update to ${release.versionName} before they can use the app.` : `Everyone on an older version will be offered ${release.versionName}.`;
    if (await confirm(`Publish ${release.versionName}?`, text, 'Publish')) await goLive();
  };
  const stop = async () => {
    if (!(await confirm(`Stop ${release.versionName}?`, 'Phones that have not updated yet will no longer be offered it. Phones that already updated keep it.', 'Stop', '#dc2626'))) return;
    try { await pause.mutateAsync(release._id); toast.success('Stopped'); } catch (error) { fail(error); }
  };
  const erase = async () => {
    if (!(await confirm(`Delete ${release.versionName}?`, 'The APK file is removed from the server.', 'Delete', '#dc2626'))) return;
    try { await remove.mutateAsync(release._id); toast.success('Deleted'); } catch (error) { fail(error); }
  };

  return (
    <article className={`p-5 ${state.tone === 'gray' ? 'bg-gray-50' : ''}`} aria-label={`Version ${release.versionName}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-bold text-[#233D4D]">{release.versionName}</h3>
        <span className="text-xs font-semibold text-gray-500">build {release.versionCode}</span>
        <Pill tone={state.tone}>{state.label}</Pill>
        {release.mandatory && <Pill tone="red">Must update</Pill>}
        <span className="ml-auto text-xs text-gray-500">{mb(release.sizeBytes)} · {release.publishedAt ? `published ${day(release.publishedAt)}` : `uploaded ${day(release.createdAt)}`} · {release.downloads} {release.downloads === 1 ? 'download' : 'downloads'}</span>
      </div>

      {release.debuggable && editable && <Warning icon={<TriangleAlert className="h-4 w-4" />}>This is a debug build: slow and very large. Build it with “flutter build apk --release”.</Warning>}
      {newKey && <Warning icon={<KeyRound className="h-4 w-4" />}>Signed with a different key than the live version. Phones cannot install it over the app they have. Build it on the same computer, or with the same key, as before.</Warning>}

      {editable ? (
        <>
          <label className="mt-4 block">
            <span className={LABEL}>What is new (people see this)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={1000} placeholder={'New festival look\nFaster booking'} className={INPUT} />
          </label>
          <label className="mt-3 flex cursor-pointer items-start gap-2.5">
            <input type="checkbox" checked={mandatory} onChange={(e) => setMandatory(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#dc2626]" />
            <span className="text-sm"><span className="font-bold text-[#233D4D]">Everyone must update</span><span className="block text-xs text-gray-500">The app stays blocked until it is updated. Use it only when the old version no longer works.</span></span>
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {release.status !== 'LIVE' && <ActionButton tone="green" icon={release.status === 'PAUSED' ? <Play className="h-4 w-4" /> : <Rocket className="h-4 w-4" />} loading={publish.isPending} onClick={() => void askPublish()}>{release.status === 'PAUSED' ? 'Offer it again' : 'Publish to phones'}</ActionButton>}
            <ActionButton tone={release.status === 'LIVE' ? 'orange' : 'outline'} icon={<Save className="h-4 w-4" />} disabled={!dirty} loading={update.isPending && !publish.isPending} onClick={() => void save()}>Save</ActionButton>
            {release.status === 'LIVE' && <ActionButton tone="outline" icon={<Pause className="h-4 w-4" />} loading={pause.isPending} onClick={() => void stop()}>Stop this version</ActionButton>}
            {release.status !== 'LIVE' && <ActionButton tone="ghostRed" icon={<Trash2 className="h-4 w-4" />} loading={remove.isPending} onClick={() => void erase()}>Delete</ActionButton>}
          </div>
        </>
      ) : release.notes ? <p className="mt-2 text-sm whitespace-pre-line text-gray-600">{release.notes}</p> : null}
    </article>
  );
}

function Warning({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <p className="mt-3 flex items-start gap-2 border-2 border-[#fcd34d] bg-[#fef3c7] px-3 py-2 text-sm font-semibold text-[#92400e]"><span className="mt-0.5 shrink-0">{icon}</span><span>{children}</span></p>;
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AppUpdatesPage({ app }: { app: ReleaseApp }) {
  const query = useAppReleases(app);
  const list = query.data;
  const live = list?.items.find((r) => r._id === list.liveId);
  const link = downloadLink(app);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast.success('Link copied'); } catch { toast.error('Could not copy. Select the link and copy it.'); }
  };

  return (
    <AdminPage title={APPS[app].title} subtitle={APPS[app].subtitle}>
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <UploadPanel app={app} onUploaded={() => void query.refetch()} />
          <NavyPanel title="Versions" icon={<History className="h-5 w-5" />}>
            {query.isLoading ? <div className="space-y-3 p-5">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse bg-gray-100" />)}</div>
              : !list ? <div className="p-5"><EmptyNote title="Could not load the versions" text={apiErrorMessage(query.error, 'Try again.')} /></div>
              : list.items.length === 0 ? <div className="p-5"><EmptyNote icon={<CloudDownload className="h-5 w-5" />} title="No version uploaded yet" text="Upload the first APK above." /></div>
              : <div className="divide-y-2 divide-gray-100">{list.items.map((release) => <ReleaseCard key={`${release._id}-${release.status}`} release={release} list={list} app={app} />)}</div>}
          </NavyPanel>
        </div>

        <div className="space-y-6 xl:sticky xl:top-4 xl:col-span-2 xl:self-start">
          <Panel title="On phones now" icon={<Smartphone className="h-5 w-5" />} tone="navy">
            <div className="grid grid-cols-3 gap-3">
              <StatBox label="Version" value={live?.versionName ?? '–'} tone="green" hint={live ? `build ${live.versionCode}` : undefined} />
              <StatBox label="Downloads" value={live?.downloads ?? 0} />
              <StatBox label="Size" value={live ? mb(live.sizeBytes) : '–'} />
            </div>
            {live?.debugCert && <Warning icon={<KeyRound className="h-4 w-4" />}>Signed with one computer’s test key. If that computer is lost, no new version can be installed over this one. Make a release key before many people have the app.</Warning>}
            {live && (
              <div className="mt-4">
                <span className={LABEL}>Link for a first install</span>
                <div className="flex gap-2">
                  <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Install link" className={`${INPUT} min-w-0 bg-gray-50 text-xs`} />
                  <ActionButton tone="navy" icon={<Copy className="h-4 w-4" />} onClick={() => void copy()}>Copy</ActionButton>
                </div>
                <p className="mt-1.5 text-xs text-gray-500">Send it to new {APPS[app].people}. It always gives the live version.</p>
              </div>
            )}
          </Panel>
          <Panel title="Before you build" icon={<Info className="h-5 w-5" />} tone="orange">
            <ol className="list-decimal space-y-2 pl-5 text-sm text-gray-700">
              <li>In pubspec.yaml raise the version, for example <b>{live ? `${live.versionName}+${live.versionCode + 1}` : '1.1.0+2'}</b>. The number after the + must be higher every time.</li>
              <li>Build with <b>flutter build apk --release</b>, on the same computer or with the same key as before.</li>
              <li>Upload it here, write what is new, and publish.</li>
            </ol>
            <p className="mt-3 text-xs text-gray-500">The first time, Android asks each person to allow installs from this app. They need version 1.1.0 or later for updates to appear by themselves.</p>
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
