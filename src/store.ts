import { writable } from 'svelte/store';
import type { RecentBoard } from './types';

function safeLocalStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const stored = safeLocalStorage()?.getItem(key);
    if (stored === null || stored === undefined) return fallback;
    return JSON.parse(stored) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T): void {
  try {
    safeLocalStorage()?.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

// Theme
const storedTheme = loadFromStorage<'dark' | 'light'>('board-theme', 'dark');
export const theme = writable<'dark' | 'light'>(storedTheme);

// Apply theme on init
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('dark', storedTheme === 'dark');
}

theme.subscribe((t) => {
  saveToStorage('board-theme', t);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', t === 'dark');
  }
});

export function toggleTheme() {
  theme.update((t) => (t === 'dark' ? 'light' : 'dark'));
}

// Recently viewed boards
const storedRecent = loadFromStorage<RecentBoard[]>('board-recent', []);
export const recentBoards = writable<RecentBoard[]>(storedRecent);

recentBoards.subscribe((r) => {
  saveToStorage('board-recent', r);
});

export function addRecentBoard(id: string) {
  recentBoards.update((r) => {
    const filtered = r.filter((x) => x.id !== id);
    return [{ id, viewedAt: Date.now() }, ...filtered].slice(0, 5);
  });
}

export function removeRecentBoard(id: string) {
  recentBoards.update((r) => r.filter((x) => x.id !== id));
}

// Pending card to open after navigation
export const pendingCardId = writable<string | null>(null);

// Board colors palette
export const BOARD_COLORS = [
  '#0079BF',
  '#D29034',
  '#519839',
  '#B04632',
  '#89609E',
  '#CD5A91',
  '#00AECC',
  '#6B778C',
];

export function nextBoardColor(existingColors: string[]): string {
  const counts = BOARD_COLORS.map((c) => existingColors.filter((x) => x === c).length);
  const minCount = Math.min(...counts);
  const idx = counts.findIndex((c) => c === minCount);
  return BOARD_COLORS[idx];
}

// Label config
export const LABELS: { value: string; label: string; color: string; bg: string }[] = [
  { value: 'none', label: 'None', color: '#94a3b8', bg: 'transparent' },
  { value: 'red', label: 'Red', color: '#ffffff', bg: '#ef4444' },
  { value: 'orange', label: 'Orange', color: '#ffffff', bg: '#f97316' },
  { value: 'yellow', label: 'Yellow', color: '#1f2937', bg: '#eab308' },
  { value: 'green', label: 'Green', color: '#ffffff', bg: '#22c55e' },
  { value: 'blue', label: 'Blue', color: '#ffffff', bg: '#3b82f6' },
  { value: 'purple', label: 'Purple', color: '#ffffff', bg: '#a855f7' },
  { value: 'pink', label: 'Pink', color: '#ffffff', bg: '#ec4899' },
];

// Priority config
export const PRIORITIES: { value: string; label: string; color: string }[] = [
  { value: 'none', label: 'None', color: '#94a3b8' },
  { value: 'low', label: 'Low', color: '#22c55e' },
  { value: 'medium', label: 'Medium', color: '#f59e0b' },
  { value: 'high', label: 'High', color: '#ef4444' },
];
