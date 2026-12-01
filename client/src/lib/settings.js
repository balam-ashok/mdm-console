import { useSyncExternalStore } from 'react';

// Small persisted settings store (UI preferences only — never session or data).
const KEY = 'datainfa.settings';
const DEFAULTS = {
  defaultDomain: 'c360.organization',
  pollInterval: 20,
  excludeUsers: '',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  hiddenModules: [],
  pageSize: 50,
};

let state = (() => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
})();
const subs = new Set();

export function setSettings(patch) {
  state = { ...state, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  subs.forEach((f) => f());
}
export const resetSettings = () => setSettings({ ...DEFAULTS });
export const getSettings = () => state;

export function useSettings() {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => state);
}
