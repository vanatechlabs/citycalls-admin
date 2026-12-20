// Same name rules the customer app uses (customer-mobile
// lib/storefront/service_groups.dart) to put a service under a sub-category
// heading when the admin hasn't picked one. Keep the two lists in step.

interface GroupRule { label: string; keywords: string[] }

const SALON: GroupRule[] = [
  { label: 'Packages & combos', keywords: ['package', 'combo', 'membership', 'salon at home', 'beauty at home'] },
  { label: 'Makeup & bridal', keywords: ['makeup', 'make up', 'make-up', 'bridal', 'saree', 'engagement', 'reception', 'event'] },
  { label: 'Manicure & pedicure', keywords: ['manicure', 'pedicure', 'nail'] },
  { label: 'Waxing & threading', keywords: ['wax', 'thread'] },
  { label: 'Brows & lashes', keywords: ['eyebrow', 'eyelash', 'lash', 'brow'] },
  { label: 'Hair colour', keywords: ['colour', 'color', 'highlight', 'root touch', 'balayage'] },
  { label: 'Haircut & styling', keywords: ['haircut', 'hair cut', 'styling', 'hairstyl', 'blow dry', 'trim'] },
  { label: 'Hair spa & treatments', keywords: ['hair', 'keratin', 'rebond', 'smoothen', 'straighten', 'dandruff', 'scalp', 'head massage'] },
  { label: 'Bleach, de-tan & body', keywords: ['bleach', 'tan', 'polish', 'scrub', 'body'] },
  { label: 'Facials & cleanup', keywords: ['facial', 'cleanup', 'clean-up', 'clean up', 'skin', 'face', 'glow'] },
];

const HELP: GroupRule[] = [
  { label: 'Laundry & wardrobe', keywords: ['laundry', 'iron', 'wardrobe', 'bedding', 'clothes', 'fold'] },
  { label: 'Kitchen & cooking', keywords: ['dish', 'utensil', 'cook', 'meal', 'kitchen', 'chef', 'roti'] },
  { label: 'Cleaning help', keywords: ['clean', 'sweep', 'mop', 'dust', 'wiping', 'wipe', 'bathroom', 'toilet', 'window', 'trash', 'garbage', 'fridge'] },
  { label: 'Elder & family care', keywords: ['senior', 'elder', 'baby', 'child', 'patient', 'care'] },
  { label: 'Daily & hourly help', keywords: ['maid', 'helper', 'help', 'monthly', 'hourly', 'hour', 'one-time', 'custom', 'house', 'move'] },
];

const APPLIANCES: GroupRule[] = [
  { label: 'AC & cooling', keywords: ['ac', 'air conditioner', 'cooler'] },
  { label: 'Washing machine', keywords: ['washing', 'washer', 'dryer'] },
  { label: 'Kitchen appliances', keywords: ['refrigerator', 'fridge', 'microwave', 'oven', 'chimney', 'dishwasher', 'kitchen', 'hob', 'stove', 'mixer'] },
  { label: 'Water purifier & geyser', keywords: ['ro', 'purifier', 'geyser', 'water heater', 'heater'] },
  { label: 'TV & electronics', keywords: ['tv', 'led', 'lcd', 'television', 'inverter', 'ups', 'battery', 'speaker'] },
];

const CLEANING: GroupRule[] = [
  { label: 'Office & commercial', keywords: ['commercial', 'office', 'shop'] },
  { label: 'Laundry & ironing', keywords: ['laundry', 'iron'] },
  { label: 'Sofa & furnishing', keywords: ['sofa', 'carpet', 'mattress', 'curtain', 'upholstery', 'chair'] },
  { label: 'Kitchen & bathroom', keywords: ['kitchen', 'bathroom', 'toilet', 'dish', 'utensil', 'meal'] },
  { label: 'Full home cleaning', keywords: ['home', 'house', 'residential', 'deep', 'move', 'quick', 'full', 'flat', 'villa', 'dust', 'wiping', 'other'] },
];

const PEST: GroupRule[] = [
  { label: 'Termite & wood borer', keywords: ['termite', 'wood', 'borer'] },
  { label: 'Rats & lizards', keywords: ['rodent', 'rat', 'mice', 'mouse', 'lizard'] },
  { label: 'Cockroach, ants & insects', keywords: ['cockroach', 'ant', 'bed', 'bug', 'mosquito', 'flea', 'fly', 'insect', 'spider'] },
  { label: 'General & disinfection', keywords: ['general', 'disinfect', 'saniti', 'residential', 'commercial', 'office', 'home'] },
];

const HIGLOW_WORDS = ['higlow', 'hi glow', 'salon', 'saloon', 'bliss', 'beauty'];
const CLAPPRO_WORDS = ['clappro', 'clap pro', 'help'];

function rulesFor(category?: { label: string; key?: string }): GroupRule[] {
  if (!category) return [];
  const text = `${category.label} ${(category.key ?? '').replace(/_/g, ' ')}`.toLowerCase();
  if (HIGLOW_WORDS.some((w) => text.includes(w))) return SALON;
  if (CLAPPRO_WORDS.some((w) => text.includes(w))) return HELP;
  if (text.includes('pest')) return PEST;
  if (text.includes('clean')) return CLEANING;
  if (text.includes('appliance') || /(^|[^a-z])ac([^a-z]|$)/.test(text)) return APPLIANCES;
  return [];
}

/** The heading the app shows this service under when no sub-category is set. */
export function automaticGroup(name: string, category?: { label: string; key?: string }): string {
  const lower = name.toLowerCase();
  const words = lower.split(/[^a-z0-9]+/);
  for (const rule of rulesFor(category)) {
    const hit = rule.keywords.some((k) =>
      k.includes(' ') || k.includes('-') ? lower.includes(k) : words.some((w) => w.startsWith(k)),
    );
    if (hit) return rule.label;
  }
  return 'More services';
}
