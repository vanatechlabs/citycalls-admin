import { contrastRatio } from './storefrontHomeText';

// Tip cards of both phone apps: the same names and limits as the backend's
// app-content module, and how the apps draw a look.

export const TIP_PATTERNS = ['none', 'dots', 'rays', 'waves', 'confetti', 'leaves'] as const;
export const TIP_FINISHES = ['flat', 'glass', 'raised'] as const;
export const TIP_IMAGE_POSITIONS = ['right', 'left', 'top', 'background'] as const;
export const TIP_LAYOUTS = ['wide', 'tall'] as const;
export const PATTERN_LABELS: Record<(typeof TIP_PATTERNS)[number], string> = { none: 'Plain', dots: 'Dots', rays: 'Sun rays', waves: 'Waves', confetti: 'Confetti', leaves: 'Leaves' };
export const FINISH_LABELS: Record<(typeof TIP_FINISHES)[number], string> = { flat: 'Flat', glass: 'Glass shine', raised: 'Raised, with shadow' };
export const IMAGE_POSITION_LABELS: Record<(typeof TIP_IMAGE_POSITIONS)[number], string> = { right: 'Right', left: 'Left', top: 'Top', background: 'Whole card' };
export const LAYOUT_LABELS: Record<(typeof TIP_LAYOUTS)[number], string> = { wide: 'Wide (full width)', tall: 'Tall (several side by side)' };

export interface TipStyle { from: string; to: string; text: string; accent: string; pattern: (typeof TIP_PATTERNS)[number]; finish: (typeof TIP_FINISHES)[number] }
export interface CardAction { type: string; value?: string }

/** One card as the editor and the preview know it; a customer tip and a partner banner both fit. */
export interface TipCard {
  tag: string;
  title: string;
  body: string;
  image: string | null;
  imagePosition: (typeof TIP_IMAGE_POSITIONS)[number];
  layout: (typeof TIP_LAYOUTS)[number];
  themeId: string | null;
  style: TipStyle | null;
  button: { text: string; action: CardAction } | null;
}
export const TIP_LIMITS = { tag: 24, title: 60, body: 160, button: 24 } as const;

/** What a card without a theme looks like. The server has the same one. */
export const DEFAULT_TIP_STYLE: TipStyle = { from: '#0F4C2A', to: '#3E8914', text: '#FFFFFF', accent: '#FFD166', pattern: 'none', finish: 'flat' };

/** Colour of the words on the button: whichever of the two reads better. */
export const buttonTextColor = (style: TipStyle) => (contrastRatio(style.from, style.accent) >= contrastRatio(style.text, style.accent) ? style.from : style.text);

/** What is hard to read with these colours, in words. */
export function styleWarnings(style: TipStyle): string[] {
  const onCard = (color: string) => Math.min(contrastRatio(color, style.from), contrastRatio(color, style.to));
  return [
    ...(onCard(style.text) < 4.5 ? ['The text is hard to read on these colours. Make the text lighter or the card darker, or the other way round.'] : []),
    ...(onCard(style.accent) < 3 ? ['The highlight colour is hard to see on this card.'] : []),
    ...(contrastRatio(buttonTextColor(style), style.accent) < 4.5 ? ['The words on the button are hard to read on the highlight colour.'] : []),
  ];
}

/** What the server would refuse, in words; null when the card can be saved. */
export function cardProblem(card: TipCard, needsValue: (type: string) => string | undefined): string | null {
  if (card.title.trim().length < 2) return 'Write a heading for the card';
  if ([card.tag, card.title, card.body, card.button?.text ?? ''].some((text) => /[<>]/.test(text))) return 'The texts can’t contain < or >';
  if (!card.button) return null;
  if (!card.button.text.trim()) return 'Write the text on the button, or switch the button off';
  const { type, value } = card.button.action;
  if (needsValue(type) && !value?.trim()) return `Button: ${needsValue(type)}`;
  if (type === 'url' && !/^https:\/\//.test(value ?? '')) return 'Button: the web link must start with https://';
  return null;
}

const svg = (width: number, height: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`)}")`;

/** The pattern drawn over the card in the highlight colour. */
export function patternImage({ pattern, accent }: TipStyle): string | undefined {
  switch (pattern) {
    case 'dots': return svg(22, 22, `<circle cx="4" cy="4" r="2.2" fill="${accent}"/><circle cx="15" cy="15" r="2.2" fill="${accent}"/>`);
    case 'rays': return `repeating-conic-gradient(from 0deg at 100% 0%, ${accent} 0deg 6deg, transparent 6deg 15deg)`;
    case 'waves': return svg(60, 24, `<path d="M0 12 Q15 0 30 12 T60 12" fill="none" stroke="${accent}" stroke-width="2.5"/>`);
    case 'confetti': return svg(64, 64, `<g fill="${accent}"><rect x="6" y="10" width="9" height="4" transform="rotate(30 6 10)"/><rect x="40" y="6" width="9" height="4" transform="rotate(-40 40 6)"/><rect x="24" y="34" width="9" height="4" transform="rotate(70 24 34)"/><rect x="50" y="44" width="9" height="4" transform="rotate(15 50 44)"/><circle cx="12" cy="52" r="2.5"/><circle cx="34" cy="20" r="2.5"/></g>`);
    case 'leaves': return svg(60, 60, `<g fill="${accent}"><path d="M8 22 C8 8 22 8 26 8 C26 22 16 26 8 22Z"/><path d="M36 50 C36 36 50 36 54 36 C54 50 44 54 36 50Z"/></g>`);
    default: return undefined;
  }
}

export const indiaDateTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
