import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseDuration } from './taskMeta';
import { dueDayLabel, localISODate, relativeDayLabel, weekendDay } from './dateUtils';

describe('parseDuration', () => {
  it.each([
    ['75', 75],
    ['75m', 75],
    ['1h 15m', 75],
    ['1.5h', 90],
    ['1,5 h', 90],
    ['2 год', 120],
    ['20 хв', 20],
    ['', null],
    ['soon', null],
    ['0', null],
  ])('%s → %s', (text, minutes) => expect(parseDuration(text)).toBe(minutes));
});

describe('weekendDay', () => {
  it('is the coming Saturday on a weekday, today on the weekend', () => {
    expect(weekendDay(new Date(2026, 10, 25)).getDate()).toBe(28); // Wed → Sat
    expect(weekendDay(new Date(2026, 10, 28)).getDate()).toBe(28); // Sat
    expect(weekendDay(new Date(2026, 10, 29)).getDate()).toBe(29); // Sun
  });
});

describe('relativeDayLabel', () => {
  const now = new Date(2026, 10, 25, 15);
  it.each([
    [new Date(2026, 10, 25, 9), 'today'],
    [new Date(2026, 10, 24, 23), 'yesterday'],
    [new Date(2026, 10, 23, 8), 'Monday'],
    [new Date(2026, 9, 12, 8), '12 Oct'],
  ])('%s → %s', (date, label) => expect(relativeDayLabel(date.toISOString(), 'en', now)).toBe(label));
});

describe('dueDayLabel', () => {
  const now = new Date(2026, 7, 26, 15); // Wed 26 Aug 2026
  it.each([
    ['2026-08-26', 'Today, Wed 26 Aug'],
    ['2026-08-27', 'Tomorrow, Thu 27 Aug'],
    ['2026-08-25', 'Yesterday, Tue 25 Aug'],
    ['2026-08-31', 'Mon 31 Aug'],
    ['2027-01-04', 'Mon, 4 Jan 2027'],
    ['2026-08-26T00:00:00.000Z', 'Today, Wed 26 Aug'],
  ])('%s → %s', (iso, label) => expect(dueDayLabel(iso, 'en', now)).toBe(label));
});

describe('localISODate', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('names the local calendar day east of UTC, where local midnight is the previous UTC day', () => {
    vi.stubEnv('TZ', 'Europe/Kyiv');
    // The calendar asks the API for its range by these days: Sun 6 Dec must stay 6 Dec.
    expect(localISODate(new Date(2026, 11, 6))).toBe('2026-12-06');
  });
});
