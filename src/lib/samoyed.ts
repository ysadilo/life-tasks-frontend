import { localISODate } from './dateUtils';

export type SamoyedMode = 'off' | 'bigWins' | 'chatty';

export const MASCOTS = ['samoyed', 'frenchie', 'cat', 'golden'] as const;
export type Mascot = (typeof MASCOTS)[number];

export type MomentId =
  | 'allDone'
  | 'triageCleared'
  | 'streak'
  | 'overdue'
  | 'heavyDay'
  | 'roughCheckin'
  | 'emptyBacklog'
  | 'lateNight'
  | 'handed'
  | 'welcomeBack'
  | 'added3'
  | 'added6'
  | 'added10'
  | 'done3'
  | 'done6'
  | 'done10';

export const SAMOYED_MODES: SamoyedMode[] = ['off', 'bigWins', 'chatty'];

const BIG_WINS: MomentId[] = ['allDone', 'triageCleared', 'streak'];
const MAX_PER_DAY = 10;
const MILESTONES = [3, 6, 10];
const AWAY_DAYS = 3;
const KEY = 'samoyed';
const LOAD_DAYS = 14;
const HEAVY_EXTRA_MINUTES = 60;
const MIN_LOAD_HISTORY = 2;

interface Stored {
  mode: SamoyedMode;
  mascot: Mascot;
  day: string;
  /** Moment ids; per-board ones are `${id}:${boardId}`. */
  shown: string[];
  added: number;
  lastVisit: string;
  /** Planned minutes on Today per day, last LOAD_DAYS days; the average of the earlier ones is the "usual". */
  loads: Record<string, number>;
}

const fresh = (stored?: Partial<Stored>): Stored => {
  const day = localISODate();
  const sameDay = stored?.day === day;
  return {
    mode: stored?.mode ?? 'chatty',
    mascot: MASCOTS.find((m) => m === stored?.mascot) ?? 'samoyed',
    day,
    shown: sameDay ? (stored?.shown ?? []) : [],
    added: sameDay ? (stored?.added ?? 0) : 0,
    lastVisit: stored?.lastVisit ?? day,
    loads: stored?.loads ?? {},
  };
};

function load(): Stored {
  try {
    return fresh(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return fresh();
  }
}

function save(state: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage blocked: the dog just forgets between loads.
  }
}

export const getSamoyedMode = () => load().mode;

export function setSamoyedMode(mode: SamoyedMode) {
  save({ ...load(), mode });
}

export const getMascot = () => load().mascot;

export function setMascot(mascot: Mascot) {
  save({ ...load(), mascot });
}

/** Whether the mode lets this moment through at all (ignores the daily limits). */
export const modeAllows = (mode: SamoyedMode, id: MomentId) =>
  mode === 'chatty' || (mode === 'bigWins' && BIG_WINS.includes(id));

// Moments already shown during this page load stay allowed, so remounts and StrictMode re-renders don't burn the day's quota.
const seen = new Set<string>();

/** Applies the rules (mode, once per moment per day, 3 a day) and records the appearance. */
export function tryAppear(id: MomentId, boardId?: string): boolean {
  const key = boardId ? `${id}:${boardId}` : id;
  if (seen.has(key)) return true;
  if (!claim(id, key)) return false;
  seen.add(key);
  return true;
}

/** The rules without the page-load allowance: true only the first time today. */
function claim(id: MomentId, key: string): boolean {
  const state = load();
  if (!modeAllows(state.mode, id) || state.shown.includes(key) || state.shown.length >= MAX_PER_DAY) return false;
  save({ ...state, shown: [...state.shown, key] });
  return true;
}

/** Counts a task added today; returns the milestone moment when this one is the 3rd, 6th or 10th. */
export function bumpAdded(allow: (id: MomentId) => boolean = () => true): MomentId | null {
  const state = load();
  const count = state.added + 1;
  save({ ...state, added: count });
  const id = `added${count}` as MomentId;
  return MILESTONES.includes(count) && allow(id) && tryAppear(id) ? id : null;
}

/**
 * `count` = tasks actually done today on `boardId` right after a completion; returns the milestone moment at 3, 6 or 10,
 * once per day (un-doing and re-doing the 3rd, or reflecting on it, doesn't bring the dog back).
 */
export function doneMilestone(boardId: string, count: number): MomentId | null {
  const id = `done${count}` as MomentId;
  return MILESTONES.includes(count) && claim(id, `${id}:${boardId}`) ? id : null;
}

let returned: boolean | undefined;

/** First open after a few days away? Decided once per page load, and stamps today as the latest visit. */
export function welcomeBack(): boolean {
  if (returned === undefined) {
    const state = load();
    const gap = (Date.parse(state.day) - Date.parse(state.lastVisit)) / 86_400_000;
    if (state.lastVisit !== state.day) save({ ...state, lastVisit: state.day });
    returned = gap >= AWAY_DAYS && tryAppear('welcomeBack');
  }
  return returned;
}

/** Records today's planned minutes; true when that is an hour or more over the usual (needs a few earlier days to compare). */
export function isHeavyDay(plannedMinutes: number): boolean {
  const state = load();
  const loads = { ...state.loads, [state.day]: plannedMinutes };
  const days = Object.keys(loads).sort().slice(-LOAD_DAYS);
  save({ ...state, loads: Object.fromEntries(days.map((d) => [d, loads[d]])) });
  const earlier = days.filter((d) => d !== state.day).map((d) => loads[d]);
  if (earlier.length < MIN_LOAD_HISTORY) return false;
  return plannedMinutes >= earlier.reduce((a, b) => a + b, 0) / earlier.length + HEAVY_EXTRA_MINUTES;
}
