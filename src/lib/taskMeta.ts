import type { Energy, Priority } from '../models';

export const ENERGIES: Energy[] = ['light', 'moderate', 'heavy'];

/** Duration presets offered in the task form, in minutes; anything else is a custom duration. */
export const DURATION_PRESETS = [15, 30, 60, 120];

/** The custom-duration stepper's step, in minutes. */
export const DURATION_STEP = 15;

/** Reads a typed duration — `75`, `75m`, `1h 15m`, `1.5h`, `2 год`, `20 хв` — as minutes; null if unreadable or zero. */
export function parseDuration(text: string): number | null {
  const s = text.trim().toLowerCase().replace(',', '.');
  if (/^\d+$/.test(s)) return Number(s) || null;
  const hours = /(\d+(?:\.\d+)?)\s*(?:h|год)/.exec(s);
  const minutes = /(\d+)\s*(?:m|хв)/.exec(s);
  if (!hours && !minutes) return null;
  const total = Math.round((hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0));
  return total > 0 ? total : null;
}

/** CSS-module class keys in `chipRamp.module.css` for each meta value. */
export type ChipRampKey =
  | 'priorityHigh'
  | 'priorityMedium'
  | 'priorityLow'
  | 'energyLow'
  | 'energyMed'
  | 'energyHigh'
  | 'effortXs'
  | 'effortSm'
  | 'effortMd';

export function priorityRampKey(priority: Priority): ChipRampKey {
  return `priority${priority[0].toUpperCase()}${priority.slice(1)}` as ChipRampKey;
}

export function energyRampKey(energy: Energy): ChipRampKey {
  return energy === 'light' ? 'energyLow' : energy === 'moderate' ? 'energyMed' : 'energyHigh';
}

export function effortRampKey(minutes: number): ChipRampKey {
  return minutes <= 15 ? 'effortXs' : minutes <= 60 ? 'effortSm' : 'effortMd';
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours}h` : `${Math.floor(hours)}h ${minutes % 60}m`;
}
