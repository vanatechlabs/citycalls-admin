'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { LogOut, UserCircle, Sparkles, ChevronDown, HelpCircle, BellRing, Bell, CheckCheck, Sunrise, Sun, Moon } from 'lucide-react';
import { clearSession, useMe } from '@/lib/hooks/useAuth';
import { useBeautyMode, type AdminTheme } from '@/lib/hooks/useBeautyMode';
import { useNotifications, useUnreadCount, useMarkNotificationRead } from '@/lib/hooks/useNotifications';
import { ServerExpiryChip } from '@/components/server-assets/ServerExpiryChip';
import { CustomerSearch } from '@/components/customer-profiles/CustomerSearch';
import SidebarSnow from '@/components/layout/SidebarSnow';
import { ADMIN_EFFECTS_DEFAULTS, useSidebarEffects } from '@/lib/hooks/useSidebarEffects';

const THEME_OPTIONS: { value: AdminTheme; label: string; icon: typeof Sun; activeClass: string }[] = [
  { value: 'white', label: 'White', icon: Sun, activeClass: 'bg-white text-slate-800 shadow-sm ring-1 ring-slate-200' },
  { value: 'black', label: 'Black', icon: Moon, activeClass: 'bg-[#030a0c] text-[#8fd14f] shadow-sm' },
  {
    value: 'beauty',
    label: 'Beauty',
    icon: Sparkles,
    activeClass: 'bg-linear-to-r from-[#e6b84f] to-[#c9973a] text-[#17130d]! shadow-[0_6px_18px_-8px_rgba(212,169,74,0.9)]',
  },
];

function timeAgo(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

// Where a click on a bell item goes: the job it is about, else the page
// that lists that kind of item (older alerts saved no job id).
function notificationTarget(n: { triggerKey: string; serviceRequestId?: string }): string | null {
  if (n.serviceRequestId) return `/dashboard/service-requests/${n.serviceRequestId}`;
  if (n.triggerKey.startsWith('JOB_') || n.triggerKey.startsWith('SERVICE_REQUEST_')) return '/dashboard/service-requests';
  return null;
}

export function AdminNavbar() {
  const { data: me } = useMe();
  const { theme, setTheme, isBeautyMode } = useBeautyMode();
  // White and Black themes: a white liquid-glass top bar (Beauty keeps its dark gold).
  const glass = !isBeautyMode;
  // The glass's light follows the mouse: CSS variables set directly, no re-render per move.
  const barRef = useRef<HTMLElement>(null);
  const moveLight = (e: React.PointerEvent) => {
    const bar = barRef.current;
    if (!bar || e.pointerType === 'touch') return;
    const box = bar.getBoundingClientRect();
    bar.style.setProperty('--mx', `${e.clientX - box.left}px`);
    bar.style.setProperty('--my', `${e.clientY - box.top}px`);
    bar.style.setProperty('--lo', '1');
  };
  const hideLight = () => barRef.current?.style.setProperty('--lo', '0');
  // The sidebar's snow falls here too (Settings → Sidebar Effects → Snow); no snowballs or fireworks.
  const { data: sidebarEffects } = useSidebarEffects();
  const barEffects = { ...(sidebarEffects ?? ADMIN_EFFECTS_DEFAULTS), snowballs: false, rockets: false, skyshots: false };
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [activeTitle, setActiveTitle] = useState<string | null>(null);

  const { data: unreadCount } = useUnreadCount();
  const { data: notifications } = useNotifications();
  const markRead = useMarkNotificationRead();
  const router = useRouter();

  // Ticks off the wall clock (an external system), not derived from
  // props/state — a genuine effect+timer subscription, refreshed every
  // minute so the greeting flips over live without a page reload.
  const [greeting, setGreeting] = useState<{ text: string; icon: React.ReactNode }>({ text: '', icon: null });
  useEffect(() => {
    const updateGreeting = () => {
      const hour = new Date().getHours();
      if (hour >= 5 && hour < 12) {
        setGreeting({ text: 'Good Morning', icon: <Sunrise size={16} className="text-amber-500" /> });
      } else if (hour >= 12 && hour < 17) {
        setGreeting({ text: 'Good Afternoon', icon: <Sun size={16} className="text-orange-500" /> });
      } else {
        setGreeting({ text: 'Good Evening', icon: <Moon size={16} className="text-indigo-400" /> });
      }
    };
    updateGreeting();
    const interval = setInterval(updateGreeting, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    clearSession();
    window.location.assign('/login');
  };

  const displayName = me?.name || me?.email?.split('@')[0] || 'Admin';
  const displayRole = me?.role
    ? me.role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Admin';

  const iconBtnClass = isBeautyMode
    ? 'p-2 rounded-lg hover:bg-[#d4a94a]/10 transition-all duration-200 hover:scale-105'
    : 'tb-icon p-2 rounded-xl';
  const iconColorClass = isBeautyMode ? 'text-[#d4a94a]' : 'text-slate-600';
  const bellBadgeCount = unreadCount ?? 0;

  return (
    <header
      ref={barRef}
      onPointerMove={glass ? moveLight : undefined}
      onPointerLeave={glass ? hideLight : undefined}
      className={`relative z-30 flex h-15.5 shrink-0 items-center gap-4 px-4 sm:px-6 border-b transition-colors ${
        isBeautyMode ? 'beauty-chrome bg-[#16120c]! border-[#3a3020] text-[#f3ead8]' : 'topbar-glass text-slate-800'
      }`}
    >
      {/* Behind everything in the bar: the glass (tints drifting under a white frost, a sweeping
          shine, the light under the mouse) and the snow — a soft blue-grey on white */}
      <div aria-hidden className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${glass ? 'topbar-liquid' : ''}`}>
        {glass && (
          <>
            <span className="tb-blob tb-blob-a" />
            <span className="tb-blob tb-blob-b" />
            <span className="tb-blob tb-blob-c" />
            <span className="tb-frost" />
          </>
        )}
        <SidebarSnow bar light={glass} count={70} effects={barEffects} />
        {glass && (
          <>
            <span className="tb-light" />
            <span className="tb-sheen" />
          </>
        )}
      </div>

      {/* Mobile only — on desktop the sidebar has its own collapse button by the logo */}
      <SidebarTrigger className={`md:hidden ${isBeautyMode ? 'text-[#f3ead8] hover:bg-[#d4a94a]/10' : 'text-slate-700 hover:bg-white/70'}`} />

      {/* Greeting card — time-of-day + the logged-in user's real name/role from useMe() */}
      <div
        className={`hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl border transition-colors ${
          isBeautyMode ? 'bg-[#d4a94a]/[0.07] border-[#3a3020]' : 'tb-pane'
        }`}
      >
        <div className={`flex h-7 w-7 items-center justify-center rounded-full border shadow-xs ${isBeautyMode ? 'bg-white border-[#3a3020]' : 'bg-white border-slate-100'}`}>
          {greeting.icon}
        </div>
        <div className="flex flex-col leading-tight">
          <div className="flex items-center gap-1">
            <span className="text-[11px] font-medium text-slate-500">{greeting.text},</span>
            <span className={`text-[11px] font-bold ${isBeautyMode ? 'text-[#f3ead8]' : 'text-slate-800'}`}>{displayName}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
            </span>
            <span className={`text-[9px] font-bold uppercase tracking-widest ${isBeautyMode ? 'text-[#d4a94a]' : 'text-[#3e8914]'}`}>
              {displayRole}
            </span>
          </div>
        </div>
      </div>

      {/* Theme: White / Black sidebar, or Beauty Mode across the whole admin */}
      <div
        role="group"
        aria-label="Admin theme"
        className={`flex shrink-0 items-center gap-0.5 rounded-full p-0.5 ${isBeautyMode ? 'bg-[#d4a94a]/[0.07] ring-1 ring-[#3a3020]' : 'tb-pane'}`}
      >
        {THEME_OPTIONS.map(({ value, label, icon: Icon, activeClass }) => (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-pressed={theme === value}
            title={`${label} theme`}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
              theme === value
                ? activeClass
                : isBeautyMode ? 'text-[#f3ead8]/70! hover:text-[#f3ead8]! hover:bg-[#d4a94a]/10' : 'text-slate-600 hover:bg-white/90 hover:text-slate-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* Customer search — mobile, name, email, CityCalls ID, Reg No */}
      <div className="flex min-w-0 flex-1 justify-end md:justify-center">
        <CustomerSearch />
      </div>

      <div className="flex items-center gap-0.5 sm:gap-3 relative">
        {/* Help & Support */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActiveTitle(activeTitle === 'help' ? null : 'help')}
            className={iconBtnClass}
            title="Help & Support"
          >
            <HelpCircle size={18} className={iconColorClass} />
          </button>
          {activeTitle === 'help' && (
            <div className="whitespace-nowrap absolute top-12 right-0 bg-slate-900 text-white text-xs px-3 py-1.5 rounded-lg shadow-lg z-50">
              Help &amp; Support
              <div className="absolute -top-1 right-2 w-2 h-2 bg-slate-900 rotate-45" />
            </div>
          )}
        </div>

        {/* Domain / hosting renewals — server icon with a count badge */}
        <ServerExpiryChip buttonClass={iconBtnClass} iconClass={iconColorClass} />

        {/* Reminder List */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActiveTitle(activeTitle === 'reminder' ? null : 'reminder')}
            className={iconBtnClass}
            title="Reminder List"
          >
            <BellRing size={18} className={iconColorClass} />
          </button>
          {activeTitle === 'reminder' && (
            <div className="whitespace-nowrap absolute top-12 right-0 bg-slate-900 text-white text-xs px-3 py-1.5 rounded-lg shadow-lg z-50">
              Reminder List
              <div className="absolute -top-1 right-2 w-2 h-2 bg-slate-900 rotate-45" />
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setActiveTitle(null);
              setNotifOpen((v) => !v);
            }}
            className={`relative ${iconBtnClass}`}
            title="Notifications"
          >
            <Bell size={18} className={iconColorClass} />
            {bellBadgeCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-linear-to-r from-red-500 to-rose-600 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-semibold shadow-lg">
                {bellBadgeCount > 9 ? '9+' : bellBadgeCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <button
                type="button"
                aria-label="Close notifications"
                className="fixed inset-0 z-10 cursor-default"
                onClick={() => setNotifOpen(false)}
              />
              <div className="absolute right-0 top-full z-20 mt-2 w-80 overflow-hidden rounded-[12px] border border-slate-200 bg-white shadow-2xl">
                <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-900">Notifications</p>
                  {!!unreadCount && (
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-[#3e8914]">
                      <CheckCheck className="h-3 w-3" />
                      {unreadCount} unread
                    </span>
                  )}
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {!notifications || notifications.length === 0 ? (
                    <p className="px-3 py-4 text-xs font-medium text-slate-500">Nothing new right now.</p>
                  ) : (
                    notifications.slice(0, 20).map((n) => (
                      <button
                        type="button"
                        key={n._id}
                        onClick={() => {
                          if (!n.readAt) markRead.mutate(n._id);
                          const target = notificationTarget(n);
                          if (target) {
                            setNotifOpen(false);
                            router.push(target);
                          }
                        }}
                        className={`flex w-full items-start gap-2 px-3 py-2.5 text-left text-xs transition-colors hover:bg-slate-900/5 ${!n.readAt ? 'bg-[#3e8914]/5' : ''}`}
                      >
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3e8914]/10 text-[#3e8914]">
                          <Bell className="h-3 w-3" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-slate-900 truncate">{n.subject || n.triggerKey.replace(/_/g, ' ')}</span>
                          <span className="block truncate text-[11px] font-medium text-slate-500">{n.body}</span>
                          <span className="mt-0.5 block text-[10px] text-slate-400">{timeAgo(n.createdAt)}</span>
                        </span>
                        {!n.readAt && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3e8914]" />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* PROFILE */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className={`relative flex items-center gap-2 p-1 sm:pr-3 rounded-full transition-all duration-200 ${
              isBeautyMode
                ? 'bg-white border-2 border-[#3a3020] hover:bg-[#d4a94a]/10'
                : 'tb-pane hover:bg-white'
            }`}
          >
            {/* Avatar */}
            <div className="relative shrink-0">
              <div
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden border-2 shrink-0 flex items-center justify-center shadow-xs bg-white ${
                  isBeautyMode ? 'border-[#3a3020]' : 'border-slate-200'
                }`}
              >
                {isBeautyMode ? (
                  <UserCircle className="w-6 h-6 text-[#d4a94a]" />
                ) : (
                  <DotLottieReact
                    src="https://lottie.host/b43fbb7e-5f4c-420a-b516-1e9cd26810ec/gf22SDhjCv.lottie"
                    loop
                    autoplay
                    style={{ width: '100%', height: '100%', transform: 'scale(1.3)' }}
                  />
                )}
              </div>
              {/* Online status dot */}
              <div className="absolute bottom-0 right-0 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-green-500 border-2 border-white rounded-full z-10 flex items-center justify-center">
                <div className="absolute inset-0 w-full h-full bg-green-500 rounded-full animate-ping opacity-75" />
              </div>
            </div>

            {/* Name / role */}
            <div className="hidden sm:flex flex-col text-left leading-none ml-1">
              <span className={`text-[12px] font-bold ${isBeautyMode ? 'text-[#f3ead8]' : 'text-slate-800'}`}>{displayName}</span>
              <span className={`text-[10px] font-bold uppercase tracking-wide mt-0.5 ${isBeautyMode ? 'text-[#d4a94a]' : 'text-[#4B1426]'}`}>
                {displayRole}
              </span>
            </div>

            <ChevronDown size={14} className={`text-slate-500 transition-transform duration-200 ${menuOpen ? 'rotate-180' : ''}`} />
          </button>

          {menuOpen && (
            <>
              <button
                type="button"
                aria-label="Close profile menu"
                className="fixed inset-0 z-10 cursor-default"
                onClick={() => setMenuOpen(false)}
              />
              <div className="whitespace-nowrap absolute right-0 top-full mt-2 w-52 bg-white border border-slate-200 shadow-2xl rounded-xl overflow-hidden z-50">
                <div className="px-4 py-3 bg-linear-to-r from-slate-50 to-white border-b border-slate-200">
                  <p className="text-[10px] text-slate-500 font-medium">Admin Panel</p>
                  <p className="text-[12px] font-bold text-slate-800 truncate">{displayName}</p>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">{me?.email || me?.mobile}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-3 w-full px-4 py-2.5 text-xs text-red-600 hover:bg-red-50 transition-colors duration-150"
                >
                  <LogOut size={14} />
                  <span className="font-semibold">Logout</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
