'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, FilePlus2, Images, LayoutGrid, MapPin, Plus, Type } from 'lucide-react';
import Swal from 'sweetalert2';

import {
  CITY_CARDS_MAX, CityCardInput, CityCardsInput, CityCardsSaved, CityPageStatus, useCityCards, useCreateCityPages, useSaveCityCards,
} from '@/lib/hooks/useCityCards';
import { WEBSITE_VIEW_ORIGIN } from '@/lib/hooks/useSeoMeta';
import { displayCategoryName, formatDate, formatTime, resolveMediaUrl } from '@/lib/registrations/format';
import { Field } from '@/components/registrations/shared/Field';
import { FormCard } from '@/components/registrations/shared/FormCard';
import { PageShell } from '@/components/registrations/shared/PageShell';
import { CARD, CARD_TITLE, FIELD_INPUT } from '@/components/registrations/shared/styles';
import { ImageField, ItemControls, SaveBar, errorMessage, move, usePickedImages, warn } from '@/components/help-now/HelpNowShared';

// Blog Section → City Cards: the "… in your city" photo cards on the
// citycalls.in service pages — cities, photos, order and text.
// A card opens the city's location page, so a new city also needs its pages:
// "Create pages" publishes the missing ones with ready-made text.

type CityRow = CityCardInput & { key: string };
type CityCardsForm = Omit<CityCardsInput, 'cities'> & { cities: CityRow[] };

let rowCount = 0;
const newRow = (city: CityCardInput): CityRow => ({ ...city, key: `city-${(rowCount += 1)}` });
const formOf = (saved: CityCardsSaved): CityCardsForm => ({
  headingText: saved.headingText,
  description: saved.description,
  cities: saved.cities.map(({ name, image, imageAlt, active }) => newRow({ name, image, imageAlt, active })),
});
const inputOf = (form: CityCardsForm): CityCardsInput => ({
  headingText: form.headingText.trim(),
  description: form.description.trim(),
  cities: form.cities.map(({ name, image, imageAlt, active }) => ({ name: name.trim(), image, imageAlt: imageAlt.trim(), active })),
});

// The built-in photos (/assets/...) are the website's own files.
const photoUrl = (image: string) => (!image ? '' : image.startsWith('/assets/') ? `${WEBSITE_VIEW_ORIGIN}${image}` : resolveMediaUrl(image));
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function PageChip({ serviceName, page }: CityPageStatus) {
  const style = 'border px-1.5 py-0.5 text-[10px] font-bold';
  if (!page) return <span className={`${style} border-red-200 bg-red-50 text-red-600`}>{serviceName}: no page</span>;
  if (page.status !== 'PUBLISHED') return <span className={`${style} border-amber-200 bg-amber-50 text-amber-700`}>{serviceName}: draft</span>;
  return (
    <a href={`${WEBSITE_VIEW_ORIGIN}/${page.slug}`} target="_blank" rel="noopener noreferrer" className={`${style} border-[#3e8914]/30 bg-[#3e8914]/5 text-[#3e8914] hover:bg-[#3e8914]/10`}>
      {serviceName}
    </a>
  );
}

// Which services have a page for the city, menu by menu, and the button that
// creates the missing ones.
function CityPages({ pages, busy, blocked, onCreate }: { pages?: CityPageStatus[]; busy: boolean; blocked: boolean; onCreate: () => void }) {
  if (!pages) return <p className="text-[11px] font-medium text-gray-400">Save to see which pages this city has.</p>;
  const missing = pages.filter((p) => !p.page);
  const live = pages.filter((p) => p.page?.status === 'PUBLISHED').length;
  const menus = [...new Set(pages.map((p) => p.menuName ?? ''))];
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-bold text-gray-600">
        Card shows on {live} of {pages.length} service pages
        {live < pages.length && <span className="font-medium text-gray-400"> — a card needs a published page for that service.</span>}
      </p>
      {menus.map((menu) => (
        <div key={menu} className="flex flex-wrap items-center gap-1.5">
          {menu && <span className="text-[10px] font-bold text-gray-500">{displayCategoryName(menu)}:</span>}
          {pages.filter((p) => (p.menuName ?? '') === menu).map((status) => <PageChip key={status.serviceName} {...status} />)}
        </div>
      ))}
      {missing.length > 0 && (
        <button
          type="button"
          onClick={onCreate}
          disabled={busy || blocked}
          title={blocked ? 'Save your changes first' : undefined}
          className="flex items-center gap-1.5 border-2 border-[#3e8914] bg-[#3e8914] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#347311] disabled:opacity-50"
        >
          <FilePlus2 className="h-3.5 w-3.5" /> {busy ? 'Creating…' : `Create ${missing.length} missing page${missing.length === 1 ? '' : 's'}`}
        </button>
      )}
    </div>
  );
}

function CityCardsEditor({ saved }: { saved: CityCardsSaved }) {
  const [initial, setInitial] = useState(() => formOf(saved));
  const [form, setForm] = useState(initial);
  const images = usePickedImages(saved._id ?? '', 'CITYCALLS_CITY_CARDS');
  const save = useSaveCityCards();
  const createPages = useCreateCityPages();
  const saving = save.isPending || images.isUploading;
  const unsaved = Object.keys(images.picked).length > 0 || JSON.stringify(inputOf(form)) !== JSON.stringify(inputOf(initial));

  const setCities = (update: (cities: CityRow[]) => CityRow[]) => setForm((prev) => ({ ...prev, cities: update(prev.cities) }));
  const updateCity = (key: string, patch: Partial<CityCardInput>) => setCities((cities) => cities.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const addCity = (name = '') => setCities((cities) => [...cities, newRow({ name, image: '', imageAlt: '', active: true })]);
  const previewOf = (city: CityRow) => images.picked[city.key]?.preview ?? photoUrl(city.image);
  const unlisted = saved.unlisted.filter((name) => !form.cities.some((c) => sameName(c.name, name)));

  async function confirmCreatePages(city: string, missing: string[]) {
    const answer = await Swal.fire({
      icon: 'question',
      title: `Create ${city} pages?`,
      text: `${missing.length} page${missing.length === 1 ? '' : 's'} will go live on the website with ready-made text: ${missing.join(', ')}. You can edit them in Location Page List.`,
      showCancelButton: true,
      confirmButtonText: 'Create & publish',
      cancelButtonText: 'Not now',
      confirmButtonColor: '#3e8914',
    });
    if (!answer.isConfirmed) return;
    try {
      const { created, skipped } = await createPages.mutateAsync(city);
      const notes = skipped.map((s) => `${s.serviceName}: ${s.reason}`).join(' ');
      void Swal.fire({
        icon: skipped.length ? 'warning' : 'success',
        title: `${created.length} page${created.length === 1 ? '' : 's'} created`,
        text: skipped.length ? `Not created — ${notes}` : `${city} cards show on the website within a minute or two.`,
        confirmButtonColor: '#3e8914',
      });
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Could not create pages', text: errorMessage(error), confirmButtonColor: '#3e8914' });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input = inputOf(form);
    if (!input.headingText) return warn('Heading Required', 'Enter the heading text, e.g. “in your city”.');
    const unnamed = input.cities.findIndex((c) => c.name.length < 2);
    if (unnamed >= 0) return warn('City Name Required', `Enter a name for city ${unnamed + 1}.`);
    const repeated = input.cities.find((c, i) => input.cities.some((other, j) => j < i && sameName(other.name, c.name)));
    if (repeated) return warn('City Added Twice', `${repeated.name} is in the list more than once.`);

    try {
      // Uploads are filed under the saved record, so the first save makes it.
      const recordId = saved._id ?? (Object.keys(images.picked).length > 0 ? (await save.mutateAsync(input))._id : null) ?? undefined;
      const cities: CityCardInput[] = [];
      for (const [index, city] of input.cities.entries()) {
        cities.push({ ...city, image: await images.resolve(form.cities[index].key, city.image, 'WEBSITE_LOCATION_PAGE_IMAGE', recordId) });
      }
      const result = await save.mutateAsync({ ...input, cities });
      const added = result.cities.filter((c) => c.active && !initial.cities.some((old) => sameName(old.name, c.name)));
      const next = formOf(result);
      images.reset();
      setForm(next);
      setInitial(next);
      await Swal.fire({ icon: 'success', title: 'Saved!', text: 'The website shows it within a minute or two.', confirmButtonColor: '#3e8914', timer: 1600, showConfirmButton: false });
      for (const city of added) {
        const missing = (result.pages[city.name] ?? []).filter((p) => !p.page).map((p) => p.serviceName);
        if (missing.length > 0) await confirmCreatePages(city.name, missing);
      }
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Could not save city cards', text: errorMessage(error), confirmButtonColor: '#3e8914' });
    }
  }

  // Beside the preview, and again under a long list of cities.
  const saveBar = (
    <SaveBar
      saving={saving}
      label="Save City Cards"
      onUndo={() => {
        images.reset();
        setForm(initial);
      }}
    />
  );

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <FormCard icon={Type} title="Heading" hint="The service name is added in front, e.g. “AC Service in your city”.">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Heading Text">
              <input value={form.headingText} maxLength={80} onChange={(e) => setForm((p) => ({ ...p, headingText: e.target.value }))} placeholder="in your city" className={FIELD_INPUT} />
            </Field>
            <Field label="Line Below" hint="Empty hides it.">
              <input value={form.description} maxLength={200} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder="Choose your city to see local service details and book a visit." className={FIELD_INPUT} />
            </Field>
          </div>
        </FormCard>

        {unlisted.length > 0 && (
          <FormCard icon={MapPin} title="Cities Without a Card" hint="These have published pages but aren't in the list below. If a name is misspelt, correct it in Location Page List instead.">
            <div className="flex flex-wrap gap-2">
              {unlisted.map((name) => (
                <button key={name} type="button" onClick={() => addCity(name)} disabled={form.cities.length >= CITY_CARDS_MAX} className="flex items-center gap-1 border-2 border-gray-200 px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:border-[#3e8914] hover:text-[#3e8914] disabled:opacity-50">
                  <Plus className="h-3 w-3" /> {name}
                </button>
              ))}
            </div>
          </FormCard>
        )}

        {form.cities.map((city, index) => (
          <FormCard
            key={city.key}
            icon={MapPin}
            title={`${index + 1}. ${city.name.trim() || 'New City'}`}
            hint={city.active ? undefined : 'Hidden — the card is off; the city’s pages stay live.'}
            actions={
              <>
                <button
                  type="button"
                  onClick={() => updateCity(city.key, { active: !city.active })}
                  className={`flex h-7 items-center gap-1 border-2 px-2 text-[10px] font-bold ${city.active ? 'border-[#3e8914]/30 bg-[#3e8914]/5 text-[#3e8914]' : 'border-gray-200 bg-gray-50 text-gray-500'}`}
                  aria-pressed={city.active}
                  aria-label={`Show ${city.name || 'this city'} on the website`}
                >
                  {city.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />} {city.active ? 'Shown' : 'Hidden'}
                </button>
                <ItemControls
                  index={index}
                  count={form.cities.length}
                  label={city.name || `city ${index + 1}`}
                  onMove={(by) => setCities((cities) => move(cities, index, by))}
                  onRemove={() => {
                    images.clear(city.key);
                    setCities((cities) => cities.filter((c) => c.key !== city.key));
                  }}
                />
              </>
            }
          >
            <div className="space-y-4">
              <Field label="City Name" hint="Same spelling as the city in Location Page List.">
                <input value={city.name} maxLength={60} onChange={(e) => updateCity(city.key, { name: e.target.value })} placeholder="e.g. Gurugram" className={`${FIELD_INPUT} md:w-1/2`} />
              </Field>
              <ImageField
                preview={previewOf(city)}
                alt={city.imageAlt}
                label={`${city.name || 'city'} photo`}
                altPlaceholder="e.g. Cyber Hub, Gurugram"
                onPick={(file) => images.pick(city.key, file)}
                onClear={() => {
                  images.clear(city.key);
                  updateCity(city.key, { image: '' });
                }}
                onAlt={(imageAlt) => updateCity(city.key, { imageAlt })}
              />
              <p className="text-[10px] font-medium text-gray-400">Best size: a wide photo, 1000 × 450 or larger. Without one, the city page’s hero photo or a drawing is shown.</p>
              <CityPages
                pages={saved.pages[city.name.trim()]}
                busy={createPages.isPending}
                blocked={unsaved || saving}
                onCreate={() => void confirmCreatePages(city.name.trim(), (saved.pages[city.name.trim()] ?? []).filter((p) => !p.page).map((p) => p.serviceName))}
              />
            </div>
          </FormCard>
        ))}

        {form.cities.length < CITY_CARDS_MAX && (
          <button type="button" onClick={() => addCity()} className="flex w-full items-center justify-center gap-1.5 border-2 border-dashed border-[#3e8914]/40 px-3 py-3 text-xs font-bold text-[#3e8914] hover:bg-[#3e8914]/5">
            <Plus className="h-4 w-4" /> Add City
          </button>
        )}
        {saveBar}
      </div>

      <div className="lg:col-span-1">
        <div className="space-y-6 lg:sticky lg:top-4">
          <section className={CARD}>
            <h2 className={`${CARD_TITLE} mb-3`}><LayoutGrid className="h-4 w-4" /> Live Preview</h2>
            <div className="space-y-3 bg-[#f7f9f4] p-3">
              <div className="text-center">
                <p className="text-[12px] font-semibold uppercase text-gray-900">AC Service <span className="text-[#3e8914]">{form.headingText}</span></p>
                <p className="text-[8px] text-gray-500">{form.description}</p>
              </div>
              <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto">
                {form.cities.filter((c) => c.active).map((city) => (
                  <div key={city.key} className="overflow-hidden rounded border border-gray-200 bg-white">
                    <div className="flex h-14 items-center justify-center bg-[#e3f1d6]">
                      {previewOf(city)
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={previewOf(city)} alt="" className="h-full w-full object-cover" />
                        : <Images className="h-5 w-5 text-[#3e8914]/50" />}
                    </div>
                    <p className="truncate border-t-2 border-[#3e8914] px-1.5 py-1 text-[10px] font-semibold text-gray-900">{city.name || '—'}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
          {saveBar}
          {unsaved && <p className="text-[11px] font-bold text-amber-700">You have unsaved changes.</p>}
        </div>
      </div>
    </form>
  );
}

export default function CityCardsPage() {
  const { data, isLoading, isError } = useCityCards();
  let body;
  if (isLoading) body = <div className="flex min-h-[40vh] items-center justify-center"><LayoutGrid className="h-6 w-6 animate-pulse text-gray-300" /></div>;
  else if (isError || !data) body = <div className="flex min-h-[40vh] items-center justify-center text-sm font-bold text-red-600">Could not load the city cards.</div>;
  else body = <CityCardsEditor saved={data} />;

  return (
    <PageShell
      title="City Cards"
      description={
        <>
          The “in your city” photo cards on every service page: Home Appliance, Home Cleaning and Pest Control. Each card opens that city’s page from{' '}
          <Link href="/dashboard/location-pages/list" className="font-bold text-[#3e8914] hover:underline">Location Page List</Link>.
          {data?.saved && data.updatedBy && data.updatedAt && (
            <> Last updated by <strong className="text-[#4B1426]">{data.updatedBy.name}</strong>, {formatDate(data.updatedAt)}, {formatTime(data.updatedAt)}.</>
          )}
        </>
      }
    >
      {body}
    </PageShell>
  );
}
