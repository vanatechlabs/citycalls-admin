'use client';

import { Suspense, useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useMe } from '@/lib/hooks/useAuth';
import type { MeResponse } from '@/lib/types/auth';
import { menuKey, navItems, useRegistrationCategoryItems, type NavItem } from './AdminSidebar';

const REDIRECT_DELAY_MS = 2500;
const DASHBOARD = '/dashboard';

interface MenuRoute {
  path: string;
  query: [string, string][];
  // Any of these keys opens the page; "<Section>::*" = any menu of the section.
  keys: string[];
  // Only this exact path (the Dashboard would otherwise own every page under /dashboard).
  exact?: boolean;
}

function toRoute(url: string, keys: string[], exact = false): MenuRoute {
  const [path, search = ''] = url.split('?');
  return { path, query: [...new URLSearchParams(search).entries()], keys, exact };
}

const underPath = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

function allows(allowed: Set<string>, keys: string[]) {
  return keys.some((key) => (key.endsWith('::*') ? [...allowed].some((a) => a.startsWith(key.slice(0, -1))) : allowed.has(key)));
}

type Permissions = MeResponse['permissions'] | undefined;
const can = (permissions: Permissions, module?: string, action = 'view') => !module || Boolean(permissions?.[module]?.[action]);
// Same check as the sidebar's PermissionGate around each item.
const itemPermitted = (permissions: Permissions, item: NavItem) =>
  item.alwaysVisible || (item.anyOf ? item.anyOf.some((c) => can(permissions, c.module, c.action)) : can(permissions, item.module, item.action));

// The first menu in sidebar order this user may open — where they land when
// the Dashboard isn't one of their menus.
function firstMenu(groups: { group: string; items: NavItem[] }[], allowed: Set<string>, permissions: Permissions) {
  for (const group of groups) {
    for (const item of group.items) {
      if (!itemPermitted(permissions, item)) continue;
      const children = (item.children ?? []).filter((child) => !child.module || can(permissions, child.module, child.action));
      if (item.childAccess) {
        const child = children.find((c) => allowed.has(menuKey(group.group, c.title)));
        if (child) return { title: child.title, url: child.url };
      } else if (allowed.has(menuKey(group.group, item.title))) {
        const url = item.url ?? children[0]?.url;
        if (url) return { title: item.title, url };
      }
    }
  }
  return null;
}

// Admin Section → Menu Access also covers typed-in URLs: a page that belongs
// to a menu the user wasn't given shows a "no access" message and sends them
// to their first menu. Pages that aren't under any menu stay reachable.
function Guard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: me } = useMe();
  const registrationItems = useRegistrationCategoryItems();

  const allowed = me && me.role !== 'SUPER_ADMIN' && Array.isArray(me.menuAccess) ? new Set(me.menuAccess) : null;
  const groups = navItems.map((group) =>
    group.group === 'Service Call Section' ? { ...group, items: [...group.items, ...registrationItems] } : group
  );

  let blocked = false;
  if (allowed) {
    const routes: MenuRoute[] = [];
    for (const group of groups) {
      for (const item of group.items) {
        const keys = [menuKey(group.group, item.title)];
        if (item.url) routes.push(toRoute(item.url, keys, item.url === DASHBOARD));
        item.children?.forEach((child) =>
          routes.push(toRoute(child.url, item.childAccess ? [menuKey(group.group, child.title)] : keys))
        );
      }
    }
    // Registration detail / edit pages belong to the whole section.
    routes.push(toRoute('/dashboard/registrations', ['Service Call Section::*']));
    // A customer's profile also opens from the top-bar search, so anyone
    // working calls or enquiries may see it (All Customers itself stays
    // with its own menu).
    if (pathname.startsWith('/dashboard/customer-profiles/')) {
      routes.push(toRoute(pathname, ['Customer Section::*', 'Service Call Section::*', 'Call Enquiry Section::*']));
    }

    // Most specific match: longest path, then the one matching more query params
    // (e.g. Beauty Services = /catalog/services?vertical=BEAUTY vs. Services).
    const owner = routes
      .filter((r) => (r.exact ? pathname === r.path : underPath(pathname, r.path)) && r.query.every(([k, v]) => searchParams.get(k) === v))
      .sort((a, b) => b.path.length - a.path.length || b.query.length - a.query.length)[0];
    blocked = !!owner && !allows(allowed, owner.keys);
  }

  const landing = blocked && allowed ? firstMenu(groups, allowed, me?.permissions) : null;
  // Without the Dashboard, /dashboard (after login, the logo…) just opens their first menu.
  const skipDashboard = blocked && pathname === DASHBOARD && !!landing;

  useEffect(() => {
    if (!blocked || !landing) return;
    const timer = setTimeout(() => router.replace(landing.url), skipDashboard ? 0 : REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [blocked, landing?.url, skipDashboard, router]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!blocked) return <>{children}</>;
  if (skipDashboard) return null;
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-md border-2 border-red-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
          <Lock className="h-7 w-7 text-red-600" />
        </div>
        {landing ? (
          <>
            <h2 className="text-lg font-bold text-gray-900">You don&apos;t have access to this page</h2>
            <p className="mt-2 text-sm text-gray-500">This menu isn&apos;t enabled for your account. Taking you to {landing.title}…</p>
            <Link href={landing.url} className="mt-5 inline-flex bg-[#3e8914] px-5 py-2 text-sm font-bold text-white hover:bg-[#347311]">
              Go to {landing.title}
            </Link>
          </>
        ) : (
          <>
            <h2 className="text-lg font-bold text-gray-900">No menus enabled</h2>
            <p className="mt-2 text-sm text-gray-500">Your account has no menus yet. Ask the Super Admin to give you access in Menu Access.</p>
          </>
        )}
      </div>
    </div>
  );
}

export function MenuAccessGuard({ children }: { children: ReactNode }) {
  return (
    // useSearchParams needs a Suspense boundary; show the page meanwhile so
    // statically rendered HTML isn't blank.
    <Suspense fallback={children}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}
