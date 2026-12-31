import { Baloo_2, Playfair_Display, Plus_Jakarta_Sans, Poppins } from 'next/font/google';
import type { HomeFont } from '@/lib/storefrontHomeText';

// The fonts the customer app ships with, so a preview shows the real letters.
// Not preloaded: a browser only fetches one when a preview uses it.
const poppins = Poppins({ weight: ['400', '500', '600', '700', '800'], subsets: ['latin'], preload: false });
const playfair = Playfair_Display({ subsets: ['latin'], preload: false });
const baloo = Baloo_2({ subsets: ['latin'], preload: false });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], preload: false });

export const PREVIEW_FONT: Record<HomeFont, string> = {
  default: 'Roboto, "Segoe UI", system-ui, sans-serif',
  poppins: poppins.style.fontFamily,
  playfair: playfair.style.fontFamily,
  baloo: baloo.style.fontFamily,
  jakarta: jakarta.style.fontFamily,
};
