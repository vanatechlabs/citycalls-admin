import type { StoreItem, StoreSection } from './hooks/useStorefront';

// The pages the customer app ships with (customer-mobile
// lib/storefront/store_defaults.dart). "Start from the app's current page"
// copies these into the editor so a new design begins from what customers see
// today instead of a blank page. Keep in step with the Dart file.

const HOME_BANNERS = '/public/customer-app/home-banners';
const CLAPPRO_BANNERS = '/public/customer-app/helpnow-banners';
const HIGLOW_BANNERS = '/public/customer-app/salon-banners';

export const CLAPPRO_KEYWORDS = 'clappro, clap pro, help';
export const HIGLOW_KEYWORDS = 'higlow, hi glow, salon, saloon, bliss, beauty';

const cat = (keywords: string) => ({ type: 'category' as const, value: keywords });
const toClapPro = { type: 'tab' as const, value: 'clappro' };
const toHiGlow = { type: 'tab' as const, value: 'higlow' };

const TRUST_CHIPS: StoreItem[] = [
  { icon: 'verified', title: 'Verified experts at your door' },
  { icon: 'price', title: 'Upfront, transparent pricing' },
  { icon: 'live', title: 'Track your technician live' },
  { icon: 'warranty', title: 'Service warranty on eligible jobs' },
];

const ALL: StoreSection[] = [
  {
    type: 'hero',
    props: { bannerPath: HOME_BANNERS },
    items: [
      { eyebrow: 'Trusted Professionals', title: 'AC Service\n& Repair', subtitle: 'Cooling, gas refill and installation.', cta: 'Book a Service', image: 'assets/home_top_bannar/ac-bannar.png', action: cat('ac,air condition') },
      { eyebrow: 'Doorstep Service', title: 'Washing Machine\nRepair', subtitle: 'Front-load, top-load — all brands.', cta: 'Book a Service', image: 'assets/home_top_bannar/wosing-bannar.png', action: cat('washing,appliance') },
      { eyebrow: 'Brand Experts', title: 'Refrigerator\nRepair', subtitle: 'Cooling issues, gas refill, compressor.', cta: 'Book a Service', image: 'assets/home_top_bannar/frez-bannar.png', action: cat('refrigerator,fridge,appliance') },
      { eyebrow: 'Pure Water', title: 'RO Purifier\nService', subtitle: 'Filter change, repair, maintenance.', cta: 'Book a Service', image: 'assets/home_top_bannar/ro-bannar.png', action: cat('ro,purifier,appliance') },
      { eyebrow: 'Deep Cleaning', title: 'Kitchen Chimney\nService', subtitle: 'Deep cleaning for a smoke-free kitchen.', cta: 'Book a Service', image: 'assets/home_top_bannar/chemni-bannar.png', action: cat('chimney,appliance') },
    ],
  },
  { type: 'promoChips', items: TRUST_CHIPS },
  {
    type: 'offerTiles',
    items: [
      { eyebrow: 'ClapPro', title: 'Helpers\nby the hour', subtitle: 'Cleaning · cooking · chores', image: 'assets/home/clappro_helpers.jpg', action: toClapPro },
      { eyebrow: 'From', badge: '{price}', title: 'AC Service', image: 'assets/home_top_bannar/ac-bannar.png', action: cat('ac,air condition') },
      { eyebrow: 'HiGlow', title: 'Beauty at Home', image: 'assets/salon_top_bannar/cuting.png', action: toHiGlow },
      { eyebrow: 'From', badge: '{price}', title: 'Appliance Repair', image: 'assets/home/hero_appliances.png', action: cat('appliance,repair') },
      { eyebrow: 'From', badge: '{price}', title: 'Home Cleaning', image: 'assets/home_top_bannar/chemni-bannar.png', action: cat('clean') },
    ],
  },
  { type: 'spotlight', onlyThemes: ['christmas'], items: [{ eyebrow: 'Christmas Ready', title: 'Sparkling home for the holidays', subtitle: 'Deep cleaning & party help from ClapPro', cta: 'Book', action: toClapPro }] },
  { type: 'spotlight', onlyThemes: ['newyear'], items: [{ eyebrow: 'New Year, New Home', title: 'Start the year spotless', subtitle: 'Full-home deep cleaning by verified pros', cta: 'Book', action: cat('clean') }] },
  { type: 'spotlight', onlyThemes: ['republicday', 'independenceday'], items: [{ eyebrow: 'Jai Hind', title: 'Celebrate with a happy home', subtitle: 'Festive deals on home services', cta: 'Explore', action: { type: 'browse' } }] },
  { type: 'spotlight', onlyThemes: ['diwali'], items: [{ eyebrow: 'Diwali Ready', title: 'Shine bright this Diwali', subtitle: 'Deep cleaning, repairs & salon at home', cta: 'Book', action: cat('clean') }] },
  { type: 'spotlight', onlyThemes: ['sankranti'], items: [{ eyebrow: 'Sankranti Specials', title: 'A fresh start this harvest season', subtitle: 'Home cleaning & appliance check-ups', cta: 'Book', action: cat('clean') }] },
  { type: 'spotlight', onlyThemes: ['holi'], items: [{ eyebrow: 'Holi Ready', title: 'Colour-proof your home', subtitle: 'Post-Holi deep cleaning & sofa shampoo', cta: 'Book', action: cat('clean') }] },
  { type: 'spotlight', onlyThemes: ['eid'], items: [{ eyebrow: 'Eid Mubarak', title: 'Get your home Eid-ready', subtitle: 'Deep cleaning, kitchen help & salon at home', cta: 'Book', action: toClapPro }] },
  { type: 'spotlight', onlyThemes: ['rakhi'], items: [{ eyebrow: 'Raksha Bandhan', title: 'Look your best this Rakhi', subtitle: 'HiGlow salon at home for the whole family', cta: 'Book', action: toHiGlow }] },
  { type: 'spotlight', onlyThemes: ['janmashtami'], items: [{ eyebrow: 'Janmashtami', title: 'Ready your home for the celebrations', subtitle: 'Cleaning & festive help from ClapPro', cta: 'Book', action: toClapPro }] },
  { type: 'spotlight', onlyThemes: ['ganesh'], items: [{ eyebrow: 'Ganpati Bappa Morya', title: 'Welcome Bappa to a spotless home', subtitle: 'Deep cleaning & pest control before the festival', cta: 'Book', action: cat('clean') }] },
  { type: 'spotlight', onlyThemes: ['onam'], items: [{ eyebrow: 'Happy Onam', title: 'Celebrate Onam at a sparkling home', subtitle: 'Cleaning, kitchen help & salon at home', cta: 'Book', action: toClapPro }] },
  { type: 'spotlight', onlyThemes: ['navratri'], items: [{ eyebrow: 'Navratri Specials', title: 'Glow through all nine nights', subtitle: 'HiGlow makeup & salon at home', cta: 'Book', action: toHiGlow }] },
  { type: 'spotlight', onlyThemes: ['karwachauth'], items: [{ eyebrow: 'Karwa Chauth', title: 'Glow for the big evening', subtitle: 'HiGlow makeup & salon at home', cta: 'Book', action: toHiGlow }] },
  { type: 'spotlight', onlyThemes: ['shivratri', 'ramnavami', 'dussehra', 'chhath', 'gurunanak'], items: [{ eyebrow: 'Festival Ready', title: 'A spotless home for the celebration', subtitle: 'Cleaning, repairs & help at home', cta: 'Book', action: cat('clean') }] },
  {
    type: 'serviceRail',
    title: 'Handpicked for you',
    themedTitles: { christmas: "The Season's Best", newyear: 'New Year Specials', republicday: 'Republic Day Picks', independenceday: 'Freedom Picks', diwali: 'Diwali Specials', holi: 'Holi Specials', sankranti: 'Sankranti Specials', eid: 'Eid Specials', rakhi: 'Rakhi Specials', janmashtami: 'Janmashtami Picks', ganesh: 'Ganeshotsav Picks', onam: 'Onam Specials', navratri: 'Navratri Specials', shivratri: 'Shivratri Picks', ramnavami: 'Ram Navami Picks', dussehra: 'Dussehra Specials', karwachauth: 'Karwa Chauth Specials', chhath: 'Chhath Picks', gurunanak: 'Gurpurab Picks' },
    props: { panel: true, badge: 'Popular', limit: 10 },
  },
  { type: 'topPicks', title: 'Top picks for your home', props: { limit: 6 } },
  { type: 'recentlyViewed', title: 'Continue browsing' },
  {
    type: 'featured',
    title: 'Featured this week',
    items: [
      { title: 'We are just\na call away', image: 'assets/home/home_bannar.png', action: { type: 'browse' } },
      { title: 'Geyser\nRepair', image: 'assets/home/home_bannar2.png', action: cat('geyser,appliance') },
      { title: 'Deep\nCleaning', image: 'assets/home/home_bannar3.png', action: cat('clean') },
      { title: 'TV Repair &\nInstallation', image: 'assets/home_top_bannar/tv-bannar.png', action: cat('tv,television,appliance') },
    ],
  },
  { type: 'categoryGrid', title: 'All services' },
  {
    type: 'stores',
    title: 'Stores in spotlight',
    items: [
      { title: 'ClapPro\nHelpers', icon: 'clappro', color: '#FFF1C7', action: toClapPro },
      { title: 'HiGlow\nSalon', icon: 'higlow', color: '#F1EBD8', action: toHiGlow },
      { title: 'AC\nCare', icon: 'ac', color: '#DCEBFF', action: cat('ac,air condition') },
      { title: 'Appliance\nRepair', icon: 'appliance', color: '#E3F5E1', action: cat('appliance,repair') },
      { title: 'Cleaning\nStore', icon: 'clean', color: '#E0F4F4', action: cat('clean') },
      { title: 'Pest\nControl', icon: 'pest', color: '#F1E6FA', action: cat('pest') },
      { title: 'Electrician\n& Plumber', icon: 'electric', color: '#FFE9DC', action: cat('electric,plumb') },
      { title: 'Painting\nStore', icon: 'paint', color: '#FCE4EC', action: cat('paint') },
    ],
  },
  {
    type: 'adCarousel',
    items: [
      { title: 'We are just a call away', subtitle: 'Trusted professionals at your doorstep', cta: 'Book now', image: 'assets/home/home_bannar.png', color: '#16A34A', action: { type: 'browse' } },
      { title: 'Beat the heat', subtitle: 'AC service by expert technicians', cta: 'Book now', image: 'assets/home/home_bannar2.png', color: '#2563EB', action: cat('ac,air condition') },
      { title: 'Give your home the shine', subtitle: 'Deep cleaning by verified pros', cta: 'Book now', image: 'assets/home/home_bannar3.png', color: '#DC2626', action: cat('clean') },
    ],
  },
  { type: 'footer' },
];

const CLAPPRO: StoreSection[] = [
  {
    type: 'hero',
    props: { bannerPath: CLAPPRO_BANNERS },
    items: [
      { eyebrow: 'Premium Home Help', title: 'Your Home,\nOur Priority.', subtitle: 'Background-checked helpers for daily comfort.', cta: 'Book ClapPro', icon: 'clean' },
      { eyebrow: 'Same-day Hourly Booking', title: 'Book in Minutes,\nRelax for Hours.', subtitle: 'Choose your slot — we handle the rest.', cta: 'Book ClapPro', icon: 'clock' },
      { eyebrow: '100% Satisfaction', title: 'Expert Helpers,\nSpotless Homes.', subtitle: 'On time, transparent pricing, zero hidden fees.', cta: 'Book ClapPro', icon: 'verified' },
    ],
  },
  { type: 'promoChips', items: [{ icon: 'verified', title: 'Background-verified helpers' }, { icon: 'clock', title: 'Book by the hour' }, { icon: 'price', title: 'No hidden fees' }] },
  { type: 'serviceRail', title: 'Most loved on ClapPro', props: { keywords: CLAPPRO_KEYWORDS, panel: true, badge: 'ClapPro', limit: 8 } },
  { type: 'serviceGrid', title: 'All ClapPro services', props: { keywords: CLAPPRO_KEYWORDS } },
  { type: 'footer', props: { brand: 'clappro' } },
];

const HIGLOW: StoreSection[] = [
  {
    type: 'hero',
    props: { bannerPath: HIGLOW_BANNERS },
    items: [
      { eyebrow: 'Premium Beauty', title: 'The Art of Hair\n& Styling', subtitle: 'Precision cuts, colour & bespoke care.', cta: 'Explore HiGlow', image: 'assets/salon_top_bannar/cuting.png' },
      { eyebrow: 'Rejuvenation', title: 'Glow From Within\nLuxury Facials', subtitle: 'Therapies that refresh and restore.', cta: 'Explore Rituals', icon: 'higlow' },
      { eyebrow: 'Bridal & Artistry', title: 'Flawless Beauty\n& Perfection', subtitle: 'Bridal artistry in the comfort of home.', cta: 'Book Artist', icon: 'spa' },
    ],
  },
  { type: 'promoChips', items: [{ icon: 'verified', title: 'Expert stylists at your door' }, { icon: 'spa', title: 'Salon-grade care at home' }, { icon: 'price', title: 'Upfront pricing' }] },
  { type: 'serviceRail', title: 'HiGlow bestsellers', props: { keywords: HIGLOW_KEYWORDS, panel: true, badge: 'HiGlow', limit: 8 } },
  { type: 'serviceGrid', title: 'All HiGlow services', props: { keywords: HIGLOW_KEYWORDS } },
  { type: 'footer', props: { brand: 'higlow' } },
];

/** A fresh copy of the app's built-in page for a tab (a category tab gets chips + its services). */
export function builtInSections(tabId: string, keywords?: string): StoreSection[] {
  const source = tabId === 'all' ? ALL : tabId === 'clappro' ? CLAPPRO : tabId === 'higlow' ? HIGLOW : [
    { type: 'promoChips', items: TRUST_CHIPS },
    { type: 'serviceGrid', title: 'All services', props: { keywords: keywords ?? '' } },
    { type: 'footer' },
  ];
  return JSON.parse(JSON.stringify(source)) as StoreSection[];
}

export const BANNER_SOURCES = [
  { value: '', label: 'Only the cards below' },
  { value: HOME_BANNERS, label: 'Home banners (Customer App → Home Banner)' },
  { value: CLAPPRO_BANNERS, label: 'ClapPro banners (ClapPro Banner page)' },
  { value: HIGLOW_BANNERS, label: 'HiGlow banners (HiGlow Banner page)' },
];
