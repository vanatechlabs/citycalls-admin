'use client';

import { useState } from 'react';
import { ExternalLink, FileCode, FileText, Globe, Save, Trash2, Upload } from 'lucide-react';
import Swal from 'sweetalert2';
import {
  MAX_SEO_FILE_BYTES, RESERVED_SEO_FILES, SEO_FILE_NAME, SeoFile, useDeleteSeoFile, useSaveSeoFile, useSeoFiles,
} from '@/lib/hooks/useSeoFiles';
import { WebsiteNotConnected } from '@/components/settings/WebsiteNotConnected';
import { useMe } from '@/lib/hooks/useAuth';
import { type SiteSettingsResponse, useSiteSettings, useUpdateSiteSettings } from '@/lib/hooks/useSiteSettings';
import { WEBSITE_ORIGIN } from '@/lib/hooks/useSeoMeta';
import { errorMessage } from '@/components/help-now/HelpNowShared';
import { formatDate } from '@/lib/registrations/format';

const sizeLabel = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`);

function ScriptsCard() {
  const settings = useSiteSettings();
  if (settings.isError) return <p className="border-2 border-gray-200 p-5 text-sm font-semibold text-red-700">Could not load the scripts. Reload the page to try again.</p>;
  if (!settings.data) return <div className="h-72 animate-pulse bg-gray-100" aria-busy />;
  return <ScriptsForm key={settings.data.updatedAt ?? 'default'} saved={settings.data} />;
}

function ScriptsForm({ saved }: { saved: SiteSettingsResponse }) {
  const update = useUpdateSiteSettings();
  const isSaving = update.isPending;
  const canEdit = useMe().data?.role === 'SUPER_ADMIN';
  const [scripts, setScripts] = useState({ gaMeasurementId: saved.gaMeasurementId, headerScripts: saved.headerScripts, footerScripts: saved.footerScripts });

  const handleSaveScripts = async () => {
    try {
      await update.mutateAsync({ ...scripts, gaMeasurementId: scripts.gaMeasurementId.trim().toUpperCase() });
      void Swal.fire({ icon: 'success', title: 'Saved!', confirmButtonColor: '#3e8914', timer: 1800, showConfirmButton: false });
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Not saved', text: errorMessage(error), confirmButtonColor: '#3e8914' });
    }
  };

  return (
    <div className="border-2 border-gray-200 bg-white p-5 shadow-lg">
      <div className="mb-3 flex items-center gap-2">
        <div className="bg-[#3e8914]/10 p-1.5">
          <FileCode className="h-3.5 w-3.5 text-[#3e8914]" />
        </div>
        <h2 className="text-sm font-semibold text-gray-900">Global Script Configuration</h2>
      </div>

      <WebsiteNotConnected />
      <div className="mb-4 space-y-1.5">
        <label htmlFor="ga-id" className="block text-[11px] font-bold uppercase tracking-tight text-gray-700">Google Analytics ID</label>
        <input id="ga-id" value={scripts.gaMeasurementId} disabled={!canEdit} onChange={(e) => setScripts((prev) => ({ ...prev, gaMeasurementId: e.target.value }))} placeholder="G-XXXXXXXXXX" className="w-full rounded border-2 border-gray-200 px-3 py-2 font-mono text-xs outline-none focus:border-[#3e8914] disabled:bg-gray-100 sm:w-64" />
        <p className="text-[10px] italic text-gray-400">Empty: no visitor counting. Do not paste the same Analytics code below as well, or every visit counts twice.</p>
      </div>

      <div className="mb-4 space-y-1.5">
        <label className="block text-[11px] font-bold uppercase tracking-tight text-gray-700">Header Scripts (Inside &lt;head&gt;)</label>
        <p className="mb-1.5 text-[10px] italic text-gray-400">Paste Google Tag Manager or Pixel codes here</p>
        <textarea
          value={scripts.headerScripts}
          onChange={(e) => setScripts((prev) => ({ ...prev, headerScripts: e.target.value }))}
          placeholder="<!-- Paste <script> tags here -->"
          spellCheck={false}
          disabled={!canEdit}
          className="min-h-[140px] w-full overflow-auto rounded border-2 border-gray-200 bg-[#1e1e1e] p-3 font-mono text-[10px] text-[#d4d4d4] shadow-inner outline-none focus:ring-2 focus:ring-[#3e8914]"
        />
      </div>

      <div className="mb-4 space-y-1.5">
        <label className="block text-[11px] font-bold uppercase tracking-tight text-gray-700">Footer Scripts (Before &lt;/body&gt;)</label>
        <p className="mb-1.5 text-[10px] italic text-gray-400">Scripts that should load after page content</p>
        <textarea
          value={scripts.footerScripts}
          onChange={(e) => setScripts((prev) => ({ ...prev, footerScripts: e.target.value }))}
          placeholder="<!-- Paste <script> tags here -->"
          spellCheck={false}
          disabled={!canEdit}
          className="min-h-[140px] w-full overflow-auto rounded border-2 border-gray-200 bg-[#1e1e1e] p-3 font-mono text-[10px] text-[#d4d4d4] shadow-inner outline-none focus:ring-2 focus:ring-[#3e8914]"
        />
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-gray-100 pt-3">
        {!canEdit && <span className="text-xs text-gray-500">Only a Super Admin can change these.</span>}
        <button
          onClick={() => void handleSaveScripts()}
          disabled={isSaving || !canEdit}
          className="flex items-center gap-1.5 bg-[#4B1426] px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-white shadow-lg transition-all hover:bg-[#3a0f1d] hover:shadow-xl disabled:opacity-50"
        >
          {isSaving ? <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Save className="h-3.5 w-3.5" />}
          <span>Save Scripts</span>
        </button>
      </div>
    </div>
  );
}

export default function AdvancedSeoPage() {
  // SEO files are saved in the backend and served at citycalls.in/<name>.
  const { data: seoFiles = [], isLoading: filesLoading } = useSeoFiles();
  const saveFile = useSaveSeoFile();
  const deleteFile = useDeleteSeoFile();
  const uploading = saveFile.isPending;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const name = file.name.trim().toLowerCase();
    if (RESERVED_SEO_FILES.includes(name)) {
      void Swal.fire({ icon: 'info', title: 'Made automatically', text: 'robots.txt and sitemap.xml are made by the website itself, so they can\'t be uploaded here.', confirmButtonColor: '#3e8914' });
      return;
    }
    if (!SEO_FILE_NAME.test(name)) {
      void Swal.fire({ icon: 'error', title: 'Invalid File', text: 'Use a .txt, .xml or .html file with a simple name, e.g. llms.txt or google123abc.html (letters, numbers, - _ . only).', confirmButtonColor: '#3e8914' });
      return;
    }
    if (file.size > MAX_SEO_FILE_BYTES) {
      void Swal.fire({ icon: 'error', title: 'File too large', text: 'SEO files can be up to 1 MB.', confirmButtonColor: '#3e8914' });
      return;
    }
    if (seoFiles.some((f) => f.name === name)) {
      const replace = await Swal.fire({
        icon: 'question',
        title: `Replace ${name}?`,
        text: 'A file with this name is already live — the new one replaces it.',
        showCancelButton: true,
        confirmButtonText: 'Yes, replace it',
        confirmButtonColor: '#3e8914',
      });
      if (!replace.isConfirmed) return;
    }

    try {
      await saveFile.mutateAsync({ name, content: await file.text() });
      void Swal.fire({
        icon: 'success',
        title: 'Uploaded!',
        html: `Live at <b>${WEBSITE_ORIGIN.replace(/^https?:\/\//, '')}/${name}</b> within a minute.`,
        confirmButtonColor: '#3e8914',
      });
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Upload failed', text: errorMessage(error), confirmButtonColor: '#3e8914' });
    }
  };

  const handleDeleteFile = async (file: SeoFile) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `${file.name} will be removed from the website.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Yes, delete it!',
    });
    if (!result.isConfirmed) return;
    try {
      await deleteFile.mutateAsync(file.name);
      void Swal.fire({ icon: 'success', title: 'Deleted!', text: 'File has been deleted.', confirmButtonColor: '#3e8914', timer: 1200, showConfirmButton: false });
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Could not delete', text: errorMessage(error), confirmButtonColor: '#3e8914' });
    }
  };

  return (
    <div className="bg-white p-6 shadow-md min-h-screen">
      <div className="mb-[20px] border-b-[2px] border-[#293681] pb-[8px]">
        <h1 className="text-[19px] font-bold leading-[1.15] tracking-[-0.018em] text-[#23471d]">Advanced SEO Settings</h1>
        <p className="mt-0.5 text-[12px] font-medium text-[#6c7587]">Manage global scripts and static SEO files (Sitemap, Robots, etc.)</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* LEFT: SCRIPT EDITORS */}
        <div className="space-y-5 lg:col-span-2">
          <ScriptsCard />
        </div>

        {/* RIGHT: FILE UPLOADS */}
        <div className="space-y-5">
          <div className="border-2 border-gray-200 bg-white p-5 shadow-lg">
            <div className="mb-4 flex items-center gap-2">
              <div className="bg-[#3e8914]/10 p-1.5">
                <Upload className="h-3.5 w-3.5 text-[#3e8914]" />
              </div>
              <h2 className="text-sm font-semibold text-gray-900">SEO Files</h2>
            </div>

            <div className="mb-4">
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-tighter text-gray-700">Upload Static Files (.xml, .html, .txt)</label>
              <div className="group relative rounded-xl border-2 border-dashed border-gray-300 p-4 text-center transition-all hover:bg-gray-50">
                <input type="file" onChange={(e) => void handleFileUpload(e)} accept=".xml,.html,.txt" className="absolute inset-0 z-10 cursor-pointer opacity-0" />
                <div className="space-y-1.5">
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#3e8914]/10 transition-transform group-hover:scale-110">
                    <Upload className="h-4 w-4 text-[#3e8914]" />
                  </div>
                  <div className="text-[11px] font-bold text-gray-600">Click to upload</div>
                  <p className="text-[9px] font-medium uppercase tracking-widest text-gray-400">llms.txt, Verification files</p>
                </div>
                {uploading && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-white/80">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#3e8914] border-t-transparent" />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <h3 className="border-b pb-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#293681]">Uploaded Files</h3>
              {filesLoading ? (
                <div className="py-6 text-center"><div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-[#3e8914] border-t-transparent" /></div>
              ) : seoFiles.length === 0 ? (
                <div className="rounded-lg border-2 border-dashed border-gray-200 bg-gray-50 py-6 text-center">
                  <Globe className="mx-auto mb-1.5 h-6 w-6 text-gray-200" />
                  <p className="text-[9px] font-bold uppercase text-gray-400">No files uploaded yet</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {seoFiles.map((file) => (
                    <div key={file._id} className="group flex items-center justify-between rounded-lg border-2 border-gray-100 bg-white p-2.5 shadow-sm transition-colors hover:border-[#3e8914]/30">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <div className="rounded-lg bg-gray-50 p-1.5 group-hover:bg-[#3e8914]/10">
                          <FileText className="h-3.5 w-3.5 text-[#293681]" />
                        </div>
                        <div className="overflow-hidden">
                          <p className="truncate text-[10px] font-bold text-gray-800">{file.name}</p>
                          <p className="text-[8px] font-bold uppercase tracking-tighter text-[#DE802B]">
                            Serving at /{file.name} · {sizeLabel(file.sizeBytes)} · {formatDate(file.updatedAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <a
                          href={`${WEBSITE_ORIGIN}/${file.name}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open on the website"
                          className="rounded-md p-1 text-gray-400 transition-all hover:bg-blue-50 hover:text-blue-600"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button type="button" onClick={() => void handleDeleteFile(file)} className="rounded-md p-1 text-gray-300 transition-all hover:bg-red-50 hover:text-red-500" title="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 rounded-r-lg border-l-4 border-[#3e8914] bg-[#3e8914]/5 p-3">
              <p className="mb-1 text-[9px] font-bold uppercase text-[#23471d]">Notice</p>
              <p className="text-[9px] font-medium leading-relaxed text-[#23471d]/80">
                Files are served from the root of the website — e.g. llms.txt opens at citycalls.in/llms.txt (within a minute).
                Uploading a file with the same name replaces it. robots.txt, sitemap.xml and llms.txt are made automatically;
                upload an llms.txt only if you want your own in its place. Please keep the file named with a long code:
                it proves to Bing that the website is yours.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
