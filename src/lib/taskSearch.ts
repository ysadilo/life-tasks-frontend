import type { Task } from '../models';

/** Where search looks, in the order results are listed (v7 "Search"). */
export const SEARCH_SCOPES = ['today', 'backlog', 'routines', 'done'] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

export interface SearchSection {
  scope: SearchScope;
  tasks: Task[];
}

export function toSearchScope(value: string | null): SearchScope | 'all' {
  return SEARCH_SCOPES.find((scope) => scope === value) ?? 'all';
}

/** Tasks whose title contains `query` (case-insensitive), per scope. A repeating series is a routine, never a backlog task. */
export function searchTasks(lists: Record<SearchScope, Task[] | undefined>, query: string): SearchSection[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return SEARCH_SCOPES.map((scope) => ({
    scope,
    tasks: (lists[scope] ?? []).filter(
      (task) => task.title.toLowerCase().includes(q) && (scope !== 'backlog' || !task.recurrence)
    ),
  }));
}

/** Splits `text` around the first case-insensitive match of `query`, for highlighting; null when it doesn't match. */
export function splitMatch(text: string, query: string): [string, string, string] | null {
  const q = query.trim().toLowerCase();
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (at < 0) return null;
  return [text.slice(0, at), text.slice(at, at + q.length), text.slice(at + q.length)];
}

const RECENT_KEY = 'life-tasks-recent-searches';
const RECENT_MAX = 5;

export function readRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function writeRecentSearches(list: string[]): string[] {
  localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  return list;
}

/** Moves `query` to the top of the recent searches. */
export function addRecentSearch(query: string): string[] {
  const q = query.trim();
  const rest = readRecentSearches().filter((item) => item.toLowerCase() !== q.toLowerCase());
  return writeRecentSearches([q, ...rest].slice(0, RECENT_MAX));
}

export function removeRecentSearch(query: string): string[] {
  return writeRecentSearches(readRecentSearches().filter((item) => item !== query));
}

export function clearRecentSearches(): string[] {
  return writeRecentSearches([]);
}
