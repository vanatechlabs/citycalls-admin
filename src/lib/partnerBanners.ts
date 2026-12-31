import type { VendorAppBanner } from '@/lib/hooks/useVendorApp';
import { cardProblem, type TipCard } from '@/lib/tips';

// Home banners of the partner app: saved with their own field names, edited
// as the same card as a customer app tip.

/** What a tap on a banner's button opens. */
export const PARTNER_ACTIONS: { type: string; label: string }[] = [
  { type: 'jobs', label: 'Jobs' },
  { type: 'history', label: 'Finished jobs' },
  { type: 'payouts', label: 'Payouts' },
  { type: 'performance', label: 'Performance' },
  { type: 'notifications', label: 'Notifications' },
  { type: 'profile', label: 'Profile' },
  { type: 'support', label: 'Help & support' },
  { type: 'url', label: 'A web page' },
];

export const bannerCard = (b: VendorAppBanner): TipCard => ({
  tag: b.tag, title: b.title, body: b.body, image: b.imageUrl || null,
  imagePosition: b.imagePosition ?? 'background', layout: b.layout ?? 'wide',
  themeId: b.themeId ?? null, style: b.style ?? null, button: b.button ?? null,
});

export const bannerFromCard = (b: VendorAppBanner, { image, ...card }: TipCard): VendorAppBanner => ({ ...b, ...card, imageUrl: image ?? undefined });

/** What the server would refuse, in words. */
export const bannerProblem = (b: VendorAppBanner) => cardProblem(bannerCard(b), (type) => (type === 'url' ? 'write the web link' : undefined));

/** The banner as the server takes it, at its place in the list. */
export function bannerBody(b: VendorAppBanner, order: number): VendorAppBanner {
  const { image, ...card } = bannerCard(b);
  return { ...card, imageUrl: image ?? undefined, active: b.active, order };
}
