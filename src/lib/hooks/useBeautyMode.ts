'use client';

import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';

// Admin theme, picked from the switch in the top bar:
//   white  — the original white sidebar
//   black  — sidebar in the citycalls.in dark theme (default)
//   beauty — Beauty & Salon mode, black & gold across the whole admin
export type AdminTheme = 'white' | 'black' | 'beauty';

const STORAGE_KEY = 'citycalls_admin_theme';
// Before the theme switch there was only an on/off Beauty Mode toggle.
const LEGACY_BEAUTY_KEY = 'citycalls_beauty_mode';
const DEFAULT_THEME: AdminTheme = 'black';

interface BeautyModeContextValue {
  theme: AdminTheme;
  setTheme: (theme: AdminTheme) => void;
  isBeautyMode: boolean;
}

export const BeautyModeContext = createContext<BeautyModeContextValue | null>(null);

function readTheme(): AdminTheme {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === 'white' || saved === 'black' || saved === 'beauty') return saved;
  return window.localStorage.getItem(LEGACY_BEAUTY_KEY) === 'true' ? 'beauty' : DEFAULT_THEME;
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the theme.
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function setTheme(theme: AdminTheme) {
  window.localStorage.setItem(STORAGE_KEY, theme);
  window.localStorage.removeItem(LEGACY_BEAUTY_KEY);
  listeners.forEach((listener) => listener());
}

// Persisted in localStorage (like the access token) so the choice survives a
// refresh. The server renders the default; the saved theme is applied right
// after hydration, so the first client render still matches the server HTML.
export function useBeautyModeState(): BeautyModeContextValue {
  const theme = useSyncExternalStore(subscribe, readTheme, () => DEFAULT_THEME);
  const isBeautyMode = theme === 'beauty';

  useEffect(() => {
    document.documentElement.classList.toggle('beauty', isBeautyMode);
  }, [isBeautyMode]);

  return { theme, setTheme, isBeautyMode };
}

export function useBeautyMode(): BeautyModeContextValue {
  const ctx = useContext(BeautyModeContext);
  if (!ctx) throw new Error('useBeautyMode must be used within a BeautyModeProvider');
  return ctx;
}
