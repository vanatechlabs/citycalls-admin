'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Swal from 'sweetalert2';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  useSidebar,
} from '@/components/ui/sidebar';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { itemPermitted } from '@/lib/menuPermissions';
import { clearSession, useMe, usePermission } from '@/lib/hooks/useAuth';
import {
  LayoutDashboard,
  LayoutTemplate,
  Lightbulb,
  CreditCard,
  Palette,
  Settings,
  Building2,
  Network,
  Users2,
  Wrench,
  Tags,
  Target,
  Upload,
  Ticket,
  MapPin,
  MapPinned,
  UsersRound,
  Clock,
  Briefcase,
  CalendarCheck2,
  CalendarDays,
  Store,
  Receipt,
  IndianRupee,
  SmilePlus,
  RefreshCcw,
  Bell,
  MessageSquare,
  Megaphone,
  BrainCircuit,
  BarChart4,
  FileKey,
  FileStack,
  Database,
  Sparkles,
  MessageSquareWarning,
  ChevronDown,
  ChevronLeft,
  LogOut,
  Search,
  Cog,
  HelpCircle,
  Server,
  House,
  UserCog,
  ClipboardPlus,
  PhoneIncoming,
  ListChecks,
  Refrigerator,
  Bug,
  Sofa,
  SprayCan,
  LayoutGrid,
  Layers,
  Images,
  Smartphone,
  Zap,
  Mail,
  Newspaper,
  Bath,
  ChefHat,
  Fan,
  Home,
  Shirt,
  Utensils,
  UserPlus,
  ShieldCheck,
  Radar,
  Map as MapIcon,
  Wallet,
  SlidersHorizontal,
  CloudDownload,
} from 'lucide-react';
import { useHiGlowServices, useRegistrationServices, useUnreadRegistrations } from '@/lib/hooks/useRegistrations';
import { useEnquiryPendingCounts, type EnquiryType } from '@/lib/hooks/useEnquiries';
import {
  ALL_CATEGORIES, HELP_NOW_CALL_SERVICES, helpNowCallListPath, higlowCallListPath, registrationListPath, SIDEBAR_STAGE_SLUGS, STAGE_TITLE,
} from '@/lib/registrations/constants';
import { displayCategoryName } from '@/lib/registrations/format';
import { useBeautyMode, type AdminTheme } from '@/lib/hooks/useBeautyMode';
import { useSidebarEffects, ADMIN_EFFECTS_DEFAULTS } from '@/lib/hooks/useSidebarEffects';
import { NewYearBanner, SidebarEffectsLayer } from '@/components/layout/SidebarSnow';
import { useLiquidGlass } from '@/components/layout/useLiquidGlass';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

// module/action values here match citycalls-api's real RBAC vocabulary
// exactly (src/modules/*/​*.routes.ts's requirePermission(module, action)
// calls) — not a frontend-invented naming scheme. Cross-check against
// docs/openapi/citycalls.yaml before adding a new item.
export interface NavItem {
  // Also the item's Menu Access key ("<Section>::<title>"), so it never changes.
  title: string;
  // Shown instead of the title, when it should read differently (e.g. a
  // category typed in capitals in Navbar List).
  label?: string;
  url?: string;
  icon: React.ComponentType<{ className?: string }>;
  module?: string;
  action?: string;
  anyOf?: { module: string; action?: string }[];
  alwaysVisible?: boolean;
  // A parent item that expands into its own sub-links (e.g. "SEO Manager")
  // instead of navigating anywhere itself — url is unused when this is set.
  // accessKey: the child's Menu Access name when its title alone would clash
  // with another menu's in the same section (HiGlow's "Hero Carousel" vs the
  // CityCalls one).
  // section: children sharing one show under a dropdown of that name inside
  // this one (HiGlow → Home Page → …); Menu Access still lists them one by one.
  children?: { title: string; url: string; badge?: number; module?: string; action?: string; accessKey?: string; section?: string }[];
  // Children are separate entries in Menu Access ("<Section>::<Child>")
  // instead of the parent counting as one menu.
  childAccess?: boolean;
  // Red count pill on the item (e.g. unread registrations).
  badge?: number;
}

// A dropdown's children in display order: runs of children sharing a section
// become one inner dropdown; the rest stay as plain links.
function childSegments(children: NonNullable<NavItem['children']>) {
  const segments: { section?: string; children: NonNullable<NavItem['children']> }[] = [];
  for (const child of children) {
    const last = segments[segments.length - 1];
    if (child.section && last?.section === child.section) last.children.push(child);
    else segments.push({ section: child.section, children: [child] });
  }
  return segments;
}

// Key a menu is saved under in a user's Menu Access list.
export function menuKey(group: string, title: string) {
  return `${group}::${title}`;
}

// Key of one sub-menu of a childAccess item.
export function childMenuKey(group: string, child: { title: string; accessKey?: string }) {
  return menuKey(group, child.accessKey ?? child.title);
}

// Menus that moved section keep working for lists saved before the move
// (Employees / Availability / Vendors left Workforce, Teams left
// Organization — all now live under Vendor App; the Blog Section menus are
// now the Blogs and Locations dropdowns of Website Section).
const MOVED_MENUS: Record<string, string | string[]> = {
  // All Customers (with its Requests view) became All Customer List + All Bookings.
  'Customer Section::All Customers': ['Customer Section::All Customer List', 'Customer Section::All Bookings'],
  'Workforce::Employees': 'Vendor App::Employees',
  'Workforce::Availability': 'Vendor App::Availability',
  'Workforce::Vendors': 'Vendor App::Vendors',
  'Organization::Teams': 'Vendor App::Teams',
  'Blog Section::Add Blog': 'Website Section::Add Blog',
  'Blog Section::Blog List': 'Website Section::Blog List',
  'Blog Section::Add Location Page': 'Website Section::Add Location Page',
  'Blog Section::Location Page List': 'Website Section::Location Page List',
  'Blog Section::City Cards': 'Website Section::City Cards',
  'Blog Section::Add Sub Location Page': 'Website Section::Add Sub Location Page',
  'Blog Section::Sub Location Page List': 'Website Section::Sub Location Page List',
  // Background / SEO / Pages Section became the Backgrounds / SEO / Pages
  // dropdowns of Website Section.
  'Background Section::Add BG Image': 'Website Section::Add BG Image',
  'Background Section::BG List': 'Website Section::BG List',
  'Background Section::Add Parallax Image': 'Website Section::Add Parallax Image',
  'Background Section::Parallax List': 'Website Section::Parallax List',
  'SEO Section::SEO Manager': ['Website Section::Add Meta', 'Website Section::Meta List', 'Website Section::Advanced SEO'],
  'SEO Section::Social Media': 'Website Section::Social Media',
  'Pages Section::Add Page': 'Website Section::Add Page',
  'Pages Section::Page List': 'Website Section::Page List',
  'Pages Section::Launch Spotlight': 'Website Section::Launch Spotlight',
  'Pages Section::Testimonials': 'Website Section::Testimonials',
  'Pages Section::All Services': 'Website Section::All Services',
};

/** A saved Menu Access list as a set, with moved menus under their new key. */
export function menuAccessSet(list: string[]): Set<string> {
  const set = new Set(list);
  for (const [old, now] of Object.entries(MOVED_MENUS)) if (set.has(old)) for (const key of [now].flat()) set.add(key);
  return set;
}

// Help Now Call Section: one menu per Help Now service, then "All
// Categories", each expanding into New / Active / Pending / Reopen / Closed /
// Cancelled. Unread badges are added at render time.
const HELP_NOW_CALL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'house-cleaning': Home,
  'dish-washing': Utensils,
  'kitchen-assistance': ChefHat,
  'bathroom-cleaning': Bath,
  'laundry-ironing': Shirt,
  'dusting-wiping': Fan,
  'everyday-home-help': Sparkles,
};
const HELP_NOW_ALL_TITLE = 'All Categories';
const helpNowCallItems: NavItem[] = [
  ...HELP_NOW_CALL_SERVICES.map((service) => ({ slug: service.slug, title: service.name, icon: HELP_NOW_CALL_ICONS[service.slug] ?? Layers })),
  { slug: ALL_CATEGORIES, title: HELP_NOW_ALL_TITLE, icon: LayoutGrid },
].map(({ slug, title, icon }) => ({
  title,
  icon,
  module: 'customers',
  children: SIDEBAR_STAGE_SLUGS.map((stage) => ({ title: STAGE_TITLE[stage], url: helpNowCallListPath(slug, stage) })),
}));

// HiGlow Call Section: HiGlow salon bookings, New / Active / Pending / … lists.
// One menu per HiGlow menu category (added at render time by
// useHiGlowCallItems()), then "All Categories".
const HIGLOW_ALL_TITLE = 'All HiGlow Calls';
const higlowCallItems: NavItem[] = [{
  title: HIGLOW_ALL_TITLE,
  label: 'All Categories',
  icon: LayoutGrid,
  module: 'customers',
  children: SIDEBAR_STAGE_SLUGS.map((stage) => ({ title: STAGE_TITLE[stage], url: higlowCallListPath(ALL_CATEGORIES, stage) })),
}];

// Admin → Website Section → HiGlow: [menu title, section key].
// [title, section key, dropdown inside HiGlow]
export const HIGLOW_WEBSITE_MENUS: [string, string, string?][] = [
  ['Hero Carousel', 'hero', 'Home Page'],
  ['Quick Book', 'quickBook', 'Home Page'],
  ['Offers & Promotions', 'offers', 'Home Page'],
  ['Features', 'features', 'Home Page'],
  ['About', 'about', 'Home Page'],
  ['Popular Packages', 'packages', 'Home Page'],
  ['Our Services', 'priceList', 'Home Page'],
  ['Counters', 'stats', 'Home Page'],
  ['How It Works', 'howItWorks', 'Home Page'],
  ['Why Choose Us', 'whyChooseUs', 'Home Page'],
  ['Testimonials', 'testimonials', 'Home Page'],
  ['FAQ', 'faq', 'Home Page'],
  ['Marquee Strip', 'marquee', 'Home Page'],
  ['Parallax Banner', 'cta', 'Home Page'],
  ['About Hero', 'aboutHero', 'About Page'],
  ['Our Story', 'aboutStory', 'About Page'],
  ['Mission & Vision', 'aboutMission', 'About Page'],
  ['Our Values', 'aboutValues', 'About Page'],
  ['Our Journey', 'aboutJourney', 'About Page'],
  ['Our Team', 'aboutTeam', 'About Page'],
  ['Services Page Banner', 'servicesHero', 'Services Page'],
  ['Services & Prices', 'catalog', 'Services Page'],
  ['Gallery Page Banner', 'galleryHero', 'Gallery Page'],
  ['Gallery', 'gallery', 'Gallery Page'],
  ['Contact Page Banner', 'contactHero', 'Contact Page'],
  ['Blogs Page Banner', 'blogsHero', 'Blogs Page'],
  ['Location Pages', 'locations', 'Location Pages'],
  ['Sub Location Pages', 'subLocations', 'Location Pages'],
  ['Footer', 'settings'],
];
export const higlowSectionPath = (key: string) => `/dashboard/website/higlow/${key}`;

export const navItems: { group: string; items: NavItem[] }[] = [
  {
    group: 'Main',
    items: [
      { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard, alwaysVisible: true },
    ],
  },
  {
    group: 'Website Section',
    items: [
      {
        // citycalls.in: the home page sections, the About page and the footer.
        // (Each keeps its Menu Access name from when they were separate menus.)
        title: 'CityCalls Web',
        icon: House,
        module: 'marketing',
        childAccess: true,
        children: [
          { title: 'Hero Carousel', url: '/dashboard/website/hero-slides', module: 'marketing' },
          { title: 'Offers & Promotions', url: '/dashboard/website/offers', module: 'marketing' },
          { title: 'Features', url: '/dashboard/website/features', module: 'marketing' },
          { title: 'About', url: '/dashboard/website/about', module: 'marketing' },
          { title: 'Popular Packages', url: '/dashboard/website/popular-packages', module: 'marketing' },
          { title: 'Our Services', url: '/dashboard/website/our-services', module: 'marketing' },
          { title: 'Counters', url: '/dashboard/website/counters', module: 'marketing' },
          { title: 'How It Works', url: '/dashboard/website/how-it-works', module: 'marketing' },
          { title: 'Why Choose Us', url: '/dashboard/website/key-features', module: 'marketing' },
          { title: 'FAQ', url: '/dashboard/website/faq', module: 'marketing' },
          { title: 'About Hero', url: '/dashboard/website/about-page/hero', module: 'marketing' },
          { title: 'Our Story', url: '/dashboard/website/about-page/story', module: 'marketing' },
          { title: 'Our Values', url: '/dashboard/website/about-page/values', module: 'marketing' },
          { title: 'Parallax Image', url: '/dashboard/website/about-page/parallax', module: 'marketing' },
          { title: 'Our Journey', url: '/dashboard/website/about-page/journey', module: 'marketing' },
          { title: 'Footer', url: '/dashboard/website/footer', module: 'marketing' },
        ],
      },
      {
        // The Help Now site (helpnow.citycalls.in), now called ClapPro.
        title: 'ClapPro Web',
        icon: HelpCircle,
        module: 'marketing',
        childAccess: true,
        children: [
          { title: 'Hero Slides', url: '/dashboard/website/help-now/hero', module: 'marketing' },
          { title: 'Marquee Strip', url: '/dashboard/website/help-now/marquee', module: 'marketing' },
          { title: 'About HelpNow', url: '/dashboard/website/help-now/about', module: 'marketing' },
          { title: 'Service Cards', url: '/dashboard/website/help-now/services', module: 'marketing' },
          { title: 'Help Now FAQ', url: '/dashboard/website/help-now/faq', module: 'marketing' },
          { title: 'Service Page Hero', url: '/dashboard/website/help-now/service-heroes', module: 'marketing' },
          { title: 'Popular Services', url: '/dashboard/website/help-now/popular-services', module: 'marketing' },
          { title: 'Booking Steps', url: '/dashboard/website/help-now/booking-steps', module: 'marketing' },
          { title: 'Pricing Section', url: '/dashboard/website/help-now/pricing', module: 'marketing' },
          { title: 'Footer', url: '/dashboard/website/help-now/footer', module: 'marketing', accessKey: 'ClapPro › Footer' },
        ],
      },
      {
        // The whole HiGlow website (higlow.in), one editor per section.
        title: 'HiGlow Web',
        icon: Sparkles,
        module: 'marketing',
        childAccess: true,
        children: HIGLOW_WEBSITE_MENUS.map(([title, key, section]) => ({ title, url: higlowSectionPath(key), module: 'marketing', accessKey: `HiGlow › ${title}`, section })),
      },
      {
        // citycalls.in/blogs.
        title: 'Blogs',
        icon: Newspaper,
        module: 'marketing',
        childAccess: true,
        children: [
          { title: 'Add Blog', url: '/dashboard/blogs/add', module: 'marketing' },
          { title: 'Blog List', url: '/dashboard/blogs/list', module: 'marketing' },
          // The HiGlow website's blog (salon site /blogs).
          { title: 'Add Blog', url: '/dashboard/website/higlow/blogs/add', module: 'marketing', accessKey: 'HiGlow › Add Blog', section: 'HiGlow' },
          { title: 'Blog List', url: '/dashboard/website/higlow/blogs/list', module: 'marketing', accessKey: 'HiGlow › Blog List', section: 'HiGlow' },
        ],
      },
      {
        // citycalls.in location pages, and the areas inside a location page's
        // city (citycalls.in/<location page>/<area>).
        title: 'Locations',
        icon: MapPinned,
        module: 'marketing',
        childAccess: true,
        children: [
          { title: 'Add Location Page', url: '/dashboard/location-pages/add', module: 'marketing' },
          { title: 'Location Page List', url: '/dashboard/location-pages/list', module: 'marketing' },
          { title: 'City Cards', url: '/dashboard/location-pages/city-cards', module: 'marketing' },
          { title: 'Add Sub Location Page', url: '/dashboard/sub-location-pages/add', module: 'marketing' },
          { title: 'Sub Location Page List', url: '/dashboard/sub-location-pages/list', module: 'marketing' },
        ],
      },
      {
        // citycalls.in service pages (made from navbar links), plus the home
        // page's Launch Spotlight / Testimonials and the All Services cards.
        // (Was its own "Pages Section".)
        title: 'Pages',
        icon: FileStack,
        module: 'marketing',
        childAccess: true,
        children: [
          { title: 'Add Page', url: '/dashboard/pages/add', module: 'marketing' },
          { title: 'Page List', url: '/dashboard/pages/list', module: 'marketing' },
          { title: 'Launch Spotlight', url: '/dashboard/pages/launch-spotlight', module: 'marketing' },
          { title: 'Testimonials', url: '/dashboard/pages/testimonials', module: 'marketing' },
          // A card for every service (image, description, price).
          { title: 'All Services', url: '/dashboard/pages/all-services', module: 'marketing' },
        ],
      },
      {
        // The hero background and the parallax banner of each service page.
        // (Was its own "Background Section".)
        title: 'Backgrounds',
        icon: Images,
        module: 'marketing',
        childAccess: true,
        children: [
          { title: 'Add BG Image', url: '/dashboard/backgrounds/add', module: 'marketing' },
          { title: 'BG List', url: '/dashboard/backgrounds/list', module: 'marketing' },
          { title: 'Add Parallax Image', url: '/dashboard/backgrounds/parallax-add', module: 'marketing' },
          { title: 'Parallax List', url: '/dashboard/backgrounds/parallax-list', module: 'marketing' },
        ],
      },
      {
        // Page meta tags, robots / sitemap files and the social links.
        // (Was its own "SEO Section": SEO Manager + Social Media.)
        title: 'SEO',
        icon: Search,
        module: 'marketing',
        childAccess: true,
        children: [
          { title: 'Add Meta', url: '/dashboard/seo/add-meta', module: 'marketing' },
          { title: 'Meta List', url: '/dashboard/seo/meta-list', module: 'marketing' },
          { title: 'Advanced SEO', url: '/dashboard/seo/advanced-seo', module: 'marketing' },
          { title: 'Social Media', url: '/dashboard/seo/social-media', module: 'marketing' },
        ],
      },
    ],
  },
  {
    group: 'Customer App',
    items: [
      { title: 'App Themes', url: '/dashboard/customer-app/themes', icon: Palette, module: 'marketing' },
      { title: 'App Storefront', url: '/dashboard/customer-app/storefront', icon: LayoutTemplate, module: 'marketing' },
      { title: 'App Tips', url: '/dashboard/customer-app/tips', icon: Lightbulb, module: 'marketing' },
      { title: 'App Updates', url: '/dashboard/customer-app/updates', icon: CloudDownload, module: 'config', action: 'manageSettings' },
      { title: 'App Payments', url: '/dashboard/customer-app/payments', icon: CreditCard, module: 'finance' },
      { title: 'Home Banner', url: '/dashboard/customer-app/home-banner', icon: Smartphone, module: 'marketing' },
      { title: 'HiGlow Banner', url: '/dashboard/customer-app/salon-banner', icon: Sparkles, module: 'marketing' },
      { title: 'ClapPro Banner', url: '/dashboard/customer-app/helpnow-banner', icon: HelpCircle, module: 'marketing' },
    ],
  },
  {
    // The whole field force on the CityCalls Field app: our own employees,
    // partner vendors, and teams that mix both (any of them can be given a
    // job), plus who joins, KYC, who is out now, coverage, payouts and how
    // the app looks and behaves.
    group: 'Vendor App',
    items: [
      { title: 'Employees', url: '/dashboard/employees', icon: Briefcase, module: 'employees' },
      { title: 'Availability', url: '/dashboard/employees/availability', icon: CalendarDays, module: 'employees' },
      { title: 'Vendors', url: '/dashboard/vendors', icon: Store, module: 'vendors' },
      { title: 'Teams', url: '/dashboard/organization/teams', icon: Users2, module: 'organization' },
      { title: 'Live Technicians', url: '/dashboard/vendor-app/live', icon: Radar, module: 'serviceRequests', action: 'assign' },
      { title: 'Partner Requests', url: '/dashboard/vendor-app/signups', icon: UserPlus, module: 'vendors', action: 'create' },
      { title: 'KYC Review', url: '/dashboard/vendor-app/kyc', icon: ShieldCheck, module: 'vendors', action: 'edit' },
      { title: 'Coverage Map', url: '/dashboard/vendor-app/coverage', icon: MapIcon, module: 'vendors' },
      { title: 'Payouts', url: '/dashboard/vendor-app/payouts', icon: Wallet, module: 'vendors', action: 'viewFinancial' },
      { title: 'App Themes', url: '/dashboard/vendor-app/themes', icon: Palette, module: 'vendors', action: 'edit' },
      { title: 'App Updates', url: '/dashboard/vendor-app/updates', icon: CloudDownload, module: 'config', action: 'manageSettings' },
      { title: 'App Settings', url: '/dashboard/vendor-app/settings', icon: SlidersHorizontal, module: 'vendors', action: 'edit' },
    ],
  },
  {
    group: 'Service Call Section',
    items: [
      { title: 'Add New Call', url: '/dashboard/registrations/new', icon: ClipboardPlus, module: 'customers', action: 'create' },
      // + "All Categories" and one dropdown per Navbar List menu, added at
      // render time by useRegistrationCategoryItems().
    ],
  },
  {
    // Help Now website bookings (calls with category "Help Now"), per service.
    group: 'Help Now Call Section',
    items: helpNowCallItems,
  },
  {
    // HiGlow (beauty & salon, higlow.in) website bookings — calls with category "HiGlow".
    group: 'HiGlow Call Section',
    items: higlowCallItems,
  },
  {
    // Phone calls that only asked about a service (name, mobile, service, source).
    group: 'Call Enquiry Section',
    items: [
      { title: 'Add Call Enquiry', url: '/dashboard/call-enquiries/add', icon: PhoneIncoming, module: 'customers', action: 'create' },
      { title: 'Call Enquiry List', url: '/dashboard/call-enquiries/list', icon: ListChecks, module: 'customers' },
    ],
  },
  {
    // All Customer List: one profile per customer — website, app and phone
    // (also opened from the top-bar search). All Bookings: every booking from
    // the websites, the app and the phone, with assigning and tracking.
    group: 'Customer Section',
    items: [
      { title: 'All Customer List', url: '/dashboard/customer-profiles', icon: UsersRound, module: 'customers' },
      { title: 'All Bookings', url: '/dashboard/bookings', icon: CalendarCheck2, module: 'customers' },
    ],
  },
  {
    group: 'Enquiry Section',
    items: [
      // Red badges (Pending count) added at render time from useEnquiryPendingCounts().
      { title: 'Quick Booking', url: '/dashboard/enquiries/quick-booking', icon: Zap, module: 'leads' },
      { title: 'Contact Enquiry', url: '/dashboard/enquiries/contact', icon: Mail, module: 'leads' },
      { title: 'Help Now Booking', url: '/dashboard/enquiries/helpnow-booking', icon: HelpCircle, module: 'leads' },
      { title: 'HiGlow Quick Booking', url: '/dashboard/enquiries/higlow-quick-booking', icon: Sparkles, module: 'leads' },
      // The HiGlow website's "Book an appointment" form (each booking is also a HiGlow Call).
      { title: 'HiGlow Book Appointment', url: '/dashboard/enquiries/higlow-book-appointment', icon: CalendarCheck2, module: 'leads' },
    ],
  },
  {
    group: 'Customers',
    items: [
      { title: 'Duplicate Review', url: '/dashboard/customers/duplicate-review', icon: Users2, module: 'customers' },
    ],
  },
  {
    group: 'Catalog',
    items: [
      { title: 'Services', url: '/dashboard/catalog/services', icon: Wrench, module: 'catalog' },
      { title: 'Brands & Models', url: '/dashboard/catalog/brands', icon: Tags, module: 'catalog' },
      { title: 'Service Area Waitlist', url: '/dashboard/customers/waitlist', icon: Clock, module: 'customers' },
    ],
  },
  {
    group: 'Leads',
    items: [
      { title: 'Pipeline', url: '/dashboard/leads', icon: Target, module: 'leads' },
      { title: 'Bulk Import', url: '/dashboard/leads/import', icon: Upload, module: 'leads', action: 'import' },
    ],
  },
  {
    group: 'Finance',
    items: [
      { title: 'Estimates', url: '/dashboard/finance/estimates', icon: Receipt, module: 'finance' },
      { title: 'Proforma Invoices', url: '/dashboard/finance/proforma', icon: FileStack, module: 'finance' },
      { title: 'Invoices', url: '/dashboard/finance/invoices', icon: IndianRupee, module: 'finance' },
    ],
  },
  {
    group: 'Operations',
    items: [
      { title: 'Service Requests', url: '/dashboard/service-requests', icon: Ticket, module: 'serviceRequests' },
      { title: 'Dispatch Board', url: '/dashboard/dispatch', icon: MapPin, module: 'serviceRequests', action: 'assign' },
    ],
  },
  {
    group: 'Quality Assurance',
    items: [
      { title: 'Happy Calls', url: '/dashboard/happy-calls', icon: SmilePlus, module: 'happyCalls' },
      { title: 'Reopen Requests', url: '/dashboard/reopen-requests', icon: RefreshCcw, module: 'happyCalls' },
      { title: 'Complaints', url: '/dashboard/complaints', icon: MessageSquareWarning, module: 'complaints' },
    ],
  },
  {
    group: 'Communications',
    items: [
      { title: 'Notifications', url: '/dashboard/notifications', icon: Bell, alwaysVisible: true },
      { title: 'Templates', url: '/dashboard/notifications/templates', icon: MessageSquare, module: 'config', action: 'manageSettings' },
      { title: 'Campaigns', url: '/dashboard/marketing/campaigns', icon: Megaphone, module: 'marketing' },
    ],
  },
  {
    group: 'Analytics & Intelligence',
    items: [
      { title: 'Reports', url: '/dashboard/reports', icon: BarChart4, module: 'reports' },
      { title: 'AI Settings', url: '/dashboard/ai-settings', icon: BrainCircuit, module: 'ai', action: 'manageSettings' },
    ],
  },
  {
    group: 'System & Data',
    items: [
      { title: 'Audit Logs', url: '/dashboard/audit-logs', icon: FileKey, module: 'config', action: 'manageSettings' },
      {
        title: 'Import/Export',
        url: '/dashboard/import-export',
        icon: Database,
        anyOf: [
          { module: 'customers', action: 'export' },
          { module: 'leads', action: 'export' },
          { module: 'serviceRequests', action: 'export' },
          { module: 'calls', action: 'export' },
          { module: 'finance', action: 'export' },
        ],
      },
    ],
  },
  {
    group: 'Organization',
    items: [
      { title: 'Branches', url: '/dashboard/organization/branches', icon: Building2, module: 'organization' },
      { title: 'Sub-Branches', url: '/dashboard/organization/sub-branches', icon: Network, module: 'organization' },
    ],
  },
  {
    group: 'Admin Section',
    items: [
      {
        title: 'Manage Admin User',
        icon: UserCog,
        anyOf: [{ module: 'users' }, { module: 'config' }],
        childAccess: true,
        children: [
          { title: 'Roles & Permissions', url: '/dashboard/roles', module: 'users' },
          { title: 'Staff & Team Members', url: '/dashboard/staff', module: 'users' },
          { title: 'Navbar List', url: '/dashboard/navbar-list', module: 'config' },
          { title: 'Menu Access', url: '/dashboard/menu-access', module: 'users', action: 'manageSettings' },
        ],
      },
      { title: 'Masters', url: '/dashboard/masters', icon: Settings, module: 'config' },
      { title: 'Server Management', url: '/dashboard/server-management', icon: Server, module: 'config' },
      { title: 'Settings', url: '/dashboard/settings', icon: Cog, module: 'config' },
    ],
  },
];

// Service Call Section's list menus: "All Categories" plus one per Navbar List
// menu, each expanding into All / Pending / Active / Completed. Built from
// Navbar List so a new menu there gets its own entry here automatically.
function categoryIcon(slug: string): React.ComponentType<{ className?: string }> {
  if (/appliance/.test(slug)) return Refrigerator;
  if (/pest/.test(slug)) return Bug;
  if (/sofa/.test(slug)) return Sofa;
  if (/clean/.test(slug)) return SprayCan;
  return Layers;
}

export function useRegistrationCategoryItems(): NavItem[] {
  const { data: menus = [] } = useRegistrationServices();
  // Red badges: registrations nobody has opened yet, per category.
  const { data: unread } = useUnreadRegistrations();
  // Each category from Navbar List, then "All Categories" last.
  const categories = [
    ...menus.map((m) => ({
      slug: m.slug,
      name: m.name,
      icon: categoryIcon(m.slug),
      badge: unread?.byCategory[m.name],
      newBadge: unread?.newByCategory?.[m.name],
    })),
    { slug: ALL_CATEGORIES, name: 'All Categories', icon: LayoutGrid, badge: unread?.total, newBadge: unread?.newTotal },
  ];
  return categories.map((category) => ({
    title: category.name,
    // Live menus were typed in capitals — shown as "Home Appliance"; the
    // title (Menu Access key) stays as it is.
    label: displayCategoryName(category.name),
    icon: category.icon,
    module: 'customers',
    badge: category.badge,
    children: SIDEBAR_STAGE_SLUGS.map((stage) => ({
      title: STAGE_TITLE[stage],
      url: registrationListPath(category.slug, stage),
      // Unopened calls still waiting in New.
      badge: stage === 'new' ? category.newBadge : undefined,
    })),
  }));
}

// HiGlow Call Section: one menu per HiGlow menu category (Admin → HiGlow →
// Services & Prices), with unread badges; "All Categories" is the static item.
export function useHiGlowCallItems(): NavItem[] {
  const { data: categories = [] } = useHiGlowServices();
  const { data: unread } = useUnreadRegistrations();
  return categories.map((category) => ({
    title: category.name,
    icon: Sparkles,
    module: 'customers',
    badge: unread?.higlow?.byService[category.name],
    children: SIDEBAR_STAGE_SLUGS.map((stage) => ({
      title: STAGE_TITLE[stage],
      url: higlowCallListPath(category.slug, stage),
      badge: stage === 'new' ? unread?.higlow?.newByService[category.name] : undefined,
    })),
  }));
}

// Enquiry Section menu → which pending count its badge shows.
const ENQUIRY_BADGE: Record<string, EnquiryType> = {
  'Quick Booking': 'QUICK_BOOKING',
  'Contact Enquiry': 'CONTACT',
  'Help Now Booking': 'HELP_NOW_QUICK_BOOKING',
  'HiGlow Quick Booking': 'HIGLOW_QUICK_BOOKING',
};

// Red pill with white count, e.g. unread registrations in a category.
function CountBadge({ count, className = '' }: { count?: number; className?: string }) {
  if (!count) return null;
  return (
    <span className={`flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold leading-none text-white shadow-sm ${className}`}>
      {count > 99 ? '99+' : count}
    </span>
  );
}

// Sidebar look for each admin theme (the White / Black / Beauty switch in the top bar).
const SIDEBAR_THEMES: Record<AdminTheme, {
  root: string;
  header: string;
  logo: string;
  collapse: string;
  content: string;
  scrollbar: string;
  group: string;
  label: string;
  menu: string;
  // --sg-* colours of the liquid glass (hover pill + open page's item), see globals.css.
  glass: Record<`--sg-${string}`, string>;
  text: string;
  activeText: string;
  icon: string;
  rail: string;
  footer: string;
}> = {
  white: {
    root: 'border-r-4 border-[#8cc63f] [&_[data-sidebar=sidebar]]:bg-white text-gray-800',
    header: 'border-b border-[#3e8914]/30 bg-gradient-to-r from-white to-[#3e8914]/5',
    logo: '/logo-dark.png',
    collapse: 'bg-[#3e8914] hover:bg-[#347311]',
    content: 'bg-white [&::-webkit-scrollbar-thumb]:bg-[#3e8914]',
    scrollbar: '#3e8914',
    group: 'border-black/15',
    label: '!text-[#4B1426] hover:!text-[#7a1f3d]',
    menu: 'text-gray-800 hover:bg-transparent hover:text-gray-900',
    glass: {
      '--sg-fill': 'linear-gradient(180deg, rgba(62,137,20,0.10) 0%, rgba(62,137,20,0.04) 60%, rgba(62,137,20,0.08) 100%)',
      '--sg-light': 'rgba(62,137,20,0.16)',
      '--sg-line': 'rgba(62,137,20,0.28)',
      '--sg-shine': 'rgba(255,255,255,0.9)',
      '--sg-drop': 'rgba(62,137,20,0.16)',
      '--sg-sheen': 'rgba(255,255,255,0.75)',
      '--sg-active': 'linear-gradient(90deg, rgba(62,137,20,0.22) 0%, rgba(62,137,20,0.12) 60%, rgba(62,137,20,0.06) 100%)',
      '--sg-active-line': 'rgba(62,137,20,0.45)',
      '--sg-marker': '#3e8914',
      '--sg-edge-a': 'rgba(62,137,20,0.30)',
      '--sg-edge-b': 'rgba(140,198,63,0.30)',
      '--sg-glow': 'rgba(62,137,20,0.18)',
      '--sg-rim': 'rgba(62,137,20,0.55)',
      '--sg-rim-dim': 'rgba(62,137,20,0.10)',
      '--sg-sheen-band': 'rgba(255,255,255,0.85)',
      '--sg-ripple': 'rgba(62,137,20,0.28)',
      '--sg-shine-a': '#3e8914',
      '--sg-shine-mid': '#8cc63f',
      '--sg-shine-b': '#2f6b0f',
      '--sg-underline': 'linear-gradient(90deg, #3e8914, #8cc63f 60%, rgba(140,198,63,0))',
    },
    text: '#1f2937',
    activeText: '#1f2937',
    icon: 'text-[#3e8914]',
    rail: 'border-[#3e8914]/35',
    footer: 'border-black/10',
  },
  // citycalls.in footer/navbar colours: near-black #030a0c, green #6ebe26.
  black: {
    root: 'border-r-4 border-[#6ebe26] [&_[data-sidebar=sidebar]]:bg-[#030a0c] text-[#e6ede7]',
    header: 'border-b border-white/10 bg-gradient-to-r from-[#030a0c] to-[#6ebe26]/10',
    logo: '/logo.png',
    collapse: 'bg-[#6ebe26] hover:bg-[#82d23a] [&_svg]:!text-[#030a0c]',
    content: 'bg-[#030a0c] [&::-webkit-scrollbar-thumb]:bg-[#6ebe26]',
    scrollbar: '#6ebe26',
    group: 'border-[#6ebe26]/20',
    label: '!text-[#8fd14f] hover:!text-[#b6f07a]',
    menu: 'text-[#e6ede7] hover:bg-transparent hover:text-white',
    glass: {
      '--sg-fill': 'linear-gradient(180deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.04) 55%, rgba(110,190,38,0.10) 100%)',
      '--sg-light': 'rgba(255,255,255,0.22)',
      '--sg-line': 'rgba(255,255,255,0.18)',
      '--sg-shine': 'rgba(255,255,255,0.40)',
      '--sg-drop': 'rgba(0,0,0,0.45)',
      '--sg-sheen': 'rgba(255,255,255,0.18)',
      '--sg-active': 'linear-gradient(90deg, rgba(110,190,38,0.42) 0%, rgba(110,190,38,0.24) 60%, rgba(110,190,38,0.12) 100%)',
      '--sg-active-line': 'rgba(150,220,90,0.45)',
      '--sg-marker': '#6ebe26',
      '--sg-edge-a': 'rgba(150,220,90,0.28)',
      '--sg-edge-b': 'rgba(255,255,255,0.14)',
      '--sg-glow': 'rgba(110,190,38,0.30)',
      '--sg-rim': 'rgba(255,255,255,0.75)',
      '--sg-rim-dim': 'rgba(255,255,255,0.12)',
      '--sg-sheen-band': 'rgba(255,255,255,0.32)',
      '--sg-ripple': 'rgba(255,255,255,0.40)',
      '--sg-shine-a': '#b6f07a',
      '--sg-shine-mid': '#ffffff',
      '--sg-shine-b': '#6ebe26',
      '--sg-underline': 'linear-gradient(90deg, #6ebe26, #b6f07a 60%, rgba(182,240,122,0))',
    },
    text: '#e6ede7',
    activeText: '#ffffff',
    icon: 'text-[#6ebe26]',
    rail: 'border-[#6ebe26]/35',
    footer: 'border-white/10 bg-[#030a0c]',
  },
  beauty: {
    root: 'beauty-chrome border-r border-[#3a3020] [&_[data-sidebar=sidebar]]:bg-[#16120c] text-[#f3ead8]',
    header: 'border-b border-[#3a3020] bg-white',
    logo: '/logo.png',
    collapse: 'bg-[#d4a94a] hover:bg-[#e6b84f] [&_svg]:!text-[#17130d]',
    content: 'bg-white [&::-webkit-scrollbar-thumb]:bg-[#d4a94a]',
    scrollbar: '#d4a94a',
    group: 'border-black/15',
    label: '!text-[#f08a8a] hover:!text-[#ffb3b3]',
    menu: 'text-[#f3ead8] hover:bg-transparent hover:text-[#fff7e6]',
    glass: {
      '--sg-fill': 'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.04) 55%, rgba(212,169,74,0.12) 100%)',
      '--sg-light': 'rgba(255,235,190,0.22)',
      '--sg-line': 'rgba(255,230,180,0.20)',
      '--sg-shine': 'rgba(255,240,210,0.40)',
      '--sg-drop': 'rgba(0,0,0,0.45)',
      '--sg-sheen': 'rgba(255,240,210,0.20)',
      '--sg-active': 'linear-gradient(90deg, rgba(212,169,74,0.50) 0%, rgba(212,169,74,0.28) 60%, rgba(212,169,74,0.14) 100%)',
      '--sg-active-line': 'rgba(240,200,101,0.55)',
      '--sg-marker': '#e6b84f',
      '--sg-edge-a': 'rgba(255,214,140,0.30)',
      '--sg-edge-b': 'rgba(240,138,138,0.26)',
      '--sg-glow': 'rgba(212,169,74,0.30)',
      '--sg-rim': 'rgba(255,240,210,0.78)',
      '--sg-rim-dim': 'rgba(255,240,210,0.12)',
      '--sg-sheen-band': 'rgba(255,245,225,0.34)',
      '--sg-ripple': 'rgba(255,235,190,0.42)',
      '--sg-shine-a': '#f0c865',
      '--sg-shine-mid': '#fff7e6',
      '--sg-shine-b': '#ffb3b3',
      '--sg-underline': 'linear-gradient(90deg, #f08a8a, #e6b84f 60%, rgba(230,184,79,0))',
    },
    text: '#f3ead8',
    activeText: '#fff7e6',
    icon: 'text-[#d4a94a]',
    rail: 'border-[#d4a94a]/40',
    footer: 'border-[#3a3020]',
  },
};

const MENU_BUTTON = 'text-[12px] font-medium border border-transparent transition-colors';

export function AdminSidebar() {
  return (
    <Suspense>
      <AdminSidebarContent />
    </Suspense>
  );
}

function AdminSidebarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Full current URL (path + query) — items like "Beauty Services" and the
  // plain "Services" both point at /dashboard/catalog/services, differing
  // only by ?vertical=BEAUTY, and usePathname() alone drops the query
  // string, so both would otherwise show as active at once.
  const currentUrl = searchParams.toString() ? `${pathname}?${searchParams.toString()}` : pathname;
  const { theme } = useBeautyMode();
  const t = SIDEBAR_THEMES[theme];
  // Desktop collapse (icons only), toggled from the button next to the logo.
  const { state: sidebarState, toggleSidebar, setOpen: setSidebarOpen } = useSidebar();
  const collapsed = sidebarState === 'collapsed';
  const registrationCategoryItems = useRegistrationCategoryItems();
  const higlowCallCategoryItems = useHiGlowCallItems();
  const { data: unread } = useUnreadRegistrations();
  const { data: pendingEnquiries } = useEnquiryPendingCounts({ enabled: usePermission('leads', 'view') });
  // Menu Access (set by Super Admin per user): only the chosen menus show.
  // Super Admin and users without a saved list see everything.
  const { data: me } = useMe();
  const allowedMenus = me && me.role !== 'SUPER_ADMIN' && Array.isArray(me.menuAccess) ? menuAccessSet(me.menuAccess) : null;
  const groups = navItems
    .map((group) =>
      group.group === 'Service Call Section' ? { ...group, items: [...group.items, ...registrationCategoryItems] } : group
    )
    .map((group) =>
      group.group === 'HiGlow Call Section' ? { ...group, items: [...higlowCallCategoryItems, ...group.items] } : group
    )
    .map((group) =>
      group.group === 'Enquiry Section'
        ? { ...group, items: group.items.map((item) => ({ ...item, badge: pendingEnquiries?.[ENQUIRY_BADGE[item.title]] })) }
        : group
    )
    // Help Now Call Section: unread per service, and unread New calls on each "New Call" link.
    .map((group) =>
      group.group === 'Help Now Call Section'
        ? {
          ...group,
          items: group.items.map((item) => {
            const all = item.title === HELP_NOW_ALL_TITLE;
            const counts = unread?.helpNow;
            return {
              ...item,
              badge: all ? counts?.total : counts?.byService[item.title],
              children: item.children?.map((child) =>
                child.title === STAGE_TITLE.new ? { ...child, badge: all ? counts?.newTotal : counts?.newByService[item.title] } : child
              ),
            };
          }),
        }
        : group
    )
    // HiGlow Call Section: unread HiGlow calls, and unread New ones on "New Call".
    .map((group) =>
      group.group === 'HiGlow Call Section'
        ? {
          ...group,
          items: group.items.map((item) =>
            item.title === HIGLOW_ALL_TITLE
              ? {
                ...item,
                badge: unread?.higlow?.total,
                children: item.children?.map((child) => (child.title === STAGE_TITLE.new ? { ...child, badge: unread?.higlow?.newTotal } : child)),
              }
              : item
          ),
        }
        : group
    )
    .map((group) => ({
      ...group,
      items: group.items
        .map((item) =>
          item.childAccess && allowedMenus
            ? { ...item, children: item.children?.filter((child) => allowedMenus.has(childMenuKey(group.group, child))) }
            : item
        )
        // Dashboard and Notifications too: a menu list shows exactly the menus on it.
        .filter((item) =>
          !allowedMenus || (item.childAccess ? !!item.children?.length : allowedMenus.has(menuKey(group.group, item.title)))
        )
        // The role's permissions — which include what their ticked menus
        // bring — so a section never shows as an empty heading.
        .filter((item) => !me || itemPermitted(me.permissions, item)),
    }))
    .filter((group) => group.items.length > 0);

  // Manual open/close overrides from clicking a trigger — a submenu with no
  // override yet falls back to auto-opening when the current route is one
  // of its children (computed at render time, no effect needed).
  const [submenuOverrides, setSubmenuOverrides] = React.useState<Record<string, boolean>>({});
  const isSubmenuOpen = (item: NavItem) =>
    submenuOverrides[item.title] ?? !!item.children?.some((c) => currentUrl === c.url);
  // An inner dropdown (HiGlow → Home Page): opens by itself when its page is open.
  const sectionKey = (item: NavItem, section: string) => `${item.title}›${section}`;
  const isSectionOpen = (item: NavItem, section: string) =>
    submenuOverrides[sectionKey(item, section)] ?? !!item.children?.some((c) => c.section === section && currentUrl === c.url);

  // Liquid glass under the mouse (as in the Moksha Voyage admin), see useLiquidGlass.
  const navRef = React.useRef<HTMLDivElement>(null);
  const { glassRef, handlers: glassHandlers } = useLiquidGlass(navRef);
  // Snow, the New Year banner, rockets and sky shots (Admin Section → Settings → Sidebar Effects).
  const { data: sidebarEffects } = useSidebarEffects();
  const effects = sidebarEffects ?? ADMIN_EFFECTS_DEFAULTS;

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: 'Logout?',
      text: 'You will be logged out from the admin panel.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Logout',
      cancelButtonText: 'Cancel',
      background: '#1e2433',
      color: '#e2e8f0',
    });
    if (!result.isConfirmed) return;
    clearSession();
    window.location.assign('/login');
  };

  return (
    <Sidebar
      collapsible="icon"
      className={t.root}
    >
      <SidebarHeader
        className={`h-14 flex flex-row justify-between items-center px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 ${t.header}`}
      >
        <Link href="/dashboard" className="flex min-w-0 items-center pl-3.5 group-data-[collapsible=icon]:hidden" aria-label="CityCalls dashboard">
          {/* The brand wordmark (green "City" + "Calls"), same in every theme:
              logo.png has a white "Calls" for the dark sidebars,
              logo-dark.png is the same logo with "Calls" darkened for the white one. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={t.logo} alt="CityCalls" className="h-8 w-auto max-w-37.5 object-contain" />
        </Link>
        {/* Collapse / expand (desktop) — on mobile the navbar button opens the drawer */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-white shadow-sm transition-colors md:flex ${t.collapse}`}
        >
          <ChevronLeft className={`h-4 w-4 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </SidebarHeader>
      {/* "Happy New Year 2027" under the logo, in the New Year's days */}
      <div className="flex shrink-0 justify-center pt-1 pb-1.5 group-data-[collapsible=icon]:hidden empty:hidden">
        <NewYearBanner effects={effects} />
      </div>
      <SidebarContent
        ref={navRef}
        {...glassHandlers}
        className={`relative [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full ${t.content}`}
        style={{ scrollbarWidth: 'thin', scrollbarColor: `${t.scrollbar} transparent`, ...t.glass }}
      >
        {/* Snow falling behind the menu, and the New Year's fireworks */}
        <SidebarEffectsLayer scroller={navRef} effects={effects} light={theme !== 'black'} />
        {/* The frosted drop that flows to the item under the mouse, its shine sweeping across as it lands */}
        <div ref={glassRef} className="sidebar-liquid-glass" aria-hidden>
          <div className="glass-body">
            <span className="glass-sheen" />
          </div>
        </div>
        {groups.map((group) => {
          return (
          <Collapsible key={group.group} defaultOpen className="group/collapsible">
            <SidebarGroup className={`z-1 py-0 pb-1 mb-1 border-b group-data-[collapsible=icon]:py-1 ${t.group}`}>
              <CollapsibleTrigger
                nativeButton={false}
                render={
                  <SidebarGroupLabel
                    className={`h-6 w-full flex items-center justify-between cursor-pointer text-[9.5px] uppercase font-bold tracking-[0.035em] group-data-[collapsible=icon]:hidden ${t.label}`}
                  />
                }
              >
                {group.group}
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarGroupContent>
                  <SidebarMenu className="text-[12px] font-medium">
                    {group.items.map((item) =>
                      item.children ? (
                        <PermissionGate key={item.title} module={item.module} action={item.action} anyOf={item.anyOf} alwaysVisible={item.alwaysVisible}>
                          <Collapsible
                            open={isSubmenuOpen(item)}
                            onOpenChange={(open) => setSubmenuOverrides((prev) => ({ ...prev, [item.title]: open }))}
                          >
                            <SidebarMenuItem>
                              <CollapsibleTrigger
                                onClick={() => collapsed && setSidebarOpen(true)}
                                render={
                                  <SidebarMenuButton
                                    tooltip={item.label ?? item.title}
                                    data-glass
                                    className={`${MENU_BUTTON} ${t.menu}`}
                                    style={{ color: t.text }}
                                  />
                                }
                              >
                                <item.icon className={t.icon} />
                                <span className="nav-text min-w-0 truncate"><span className="nav-label">{item.label ?? item.title}</span></span>
                                <CountBadge count={item.badge} className="ml-auto" />
                                <ChevronDown className={`${item.badge ? 'ml-1' : 'ml-auto'} h-3.5 w-3.5 shrink-0 transition-transform ${isSubmenuOpen(item) ? 'rotate-180' : ''}`} />
                              </CollapsibleTrigger>
                            </SidebarMenuItem>
                            <CollapsibleContent>
                              {/* Left rail under the parent's icon marks how far the open submenu goes */}
                              <SidebarMenu
                                className={`my-1 ml-4 w-auto border-l pl-3 text-[12px] font-medium group-data-[collapsible=icon]:hidden ${t.rail}`}
                              >
                                {childSegments(item.children).map((segment) => {
                                  const renderChild = (child: NonNullable<NavItem['children']>[number]) => (
                                    <PermissionGate key={child.url} module={child.module} action={child.action} alwaysVisible={!child.module}>
                                    <SidebarMenuItem>
                                      <SidebarMenuButton
                                        render={<Link href={child.url} />}
                                        isActive={currentUrl === child.url}
                                        data-glass
                                        className={`${MENU_BUTTON} ${t.menu}`}
                                        style={{ color: currentUrl === child.url ? t.activeText : t.text }}
                                      >
                                        <span className="nav-text min-w-0 truncate"><span className="nav-label">{child.title}</span></span>
                                        <CountBadge count={child.badge} className="ml-auto" />
                                      </SidebarMenuButton>
                                    </SidebarMenuItem>
                                    </PermissionGate>
                                  );
                                  if (!segment.section) return segment.children.map(renderChild);
                                  const section = segment.section;
                                  const open = isSectionOpen(item, section);
                                  return (
                                    <Collapsible
                                      key={`section-${section}`}
                                      open={open}
                                      onOpenChange={(next) => setSubmenuOverrides((prev) => ({ ...prev, [sectionKey(item, section)]: next }))}
                                    >
                                      <SidebarMenuItem>
                                        <CollapsibleTrigger
                                          render={
                                            <SidebarMenuButton
                                              data-glass
                                              className={`${MENU_BUTTON} ${t.menu}`}
                                              style={{ color: t.text }}
                                            />
                                          }
                                        >
                                          <span className="nav-text min-w-0 truncate font-semibold"><span className="nav-label">{section}</span></span>
                                          <ChevronDown className={`ml-auto h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                                        </CollapsibleTrigger>
                                      </SidebarMenuItem>
                                      <CollapsibleContent>
                                        <SidebarMenu className={`my-0.5 ml-3 w-auto border-l pl-2.5 text-[12px] font-medium ${t.rail}`}>
                                          {segment.children.map(renderChild)}
                                        </SidebarMenu>
                                      </CollapsibleContent>
                                    </Collapsible>
                                  );
                                })}
                              </SidebarMenu>
                            </CollapsibleContent>
                          </Collapsible>
                        </PermissionGate>
                      ) : (
                        <PermissionGate key={item.title} module={item.module} action={item.action} anyOf={item.anyOf} alwaysVisible={item.alwaysVisible}>
                          <SidebarMenuItem>
                            <SidebarMenuButton
                              tooltip={item.label ?? item.title}
                              render={<Link href={item.url ?? '#'} />}
                              isActive={currentUrl === item.url}
                              data-glass
                              className={`${MENU_BUTTON} ${t.menu}`}
                              style={{ color: currentUrl === item.url ? t.activeText : t.text }}
                            >
                              <item.icon className={t.icon} />
                              <span className="nav-text min-w-0 truncate"><span className="nav-label">{item.label ?? item.title}</span></span>
                              <CountBadge count={item.badge} className="ml-auto" />
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        </PermissionGate>
                      )
                    )}
                  </SidebarMenu>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        )})}
      </SidebarContent>
      <SidebarFooter className={`p-2 border-t ${t.footer}`}>
        <button
          type="button"
          onClick={handleLogout}
          title="Logout"
          className="flex w-full items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-500 rounded-md hover:bg-red-600 transition-colors group-data-[collapsible=icon]:px-0"
        >
          <LogOut className="hidden h-4 w-4 group-data-[collapsible=icon]:block" />
          <span className="group-data-[collapsible=icon]:hidden">Logout</span>
        </button>
      </SidebarFooter>
    </Sidebar>
  );
}
