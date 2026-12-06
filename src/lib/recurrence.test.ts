import { describe, expect, it } from 'vitest';
import {
  hasOccurrenceOn,
  nextWeekdayOnOrAfter,
  routineChoice,
  routineHint,
  routineHistory,
  routineRule,
  weeklyRecurrence,
} from './recurrence';
import type { Task } from '../models';

describe('hasOccurrenceOn', () => {
  it('drops a skipped day from the series', () => {
    const task = {
      recurrence: 'daily',
      dueDate: '2026-09-01T00:00:00.000Z',
      skippedDates: ['2026-09-03T00:00:00.000Z'],
    } as Task;
    expect(hasOccurrenceOn(task, new Date(2026, 8, 3))).toBe(false);
    expect(hasOccurrenceOn(task, new Date(2026, 8, 4))).toBe(true);
  });
});

describe('weeklyRecurrence', () => {
  it('maps picked weekdays onto the rules a series can store', () => {
    expect(weeklyRecurrence([4])).toBe('weekly');
    expect(weeklyRecurrence([1, 4])).toBe('weekly');
    expect(weeklyRecurrence([5, 1, 2, 3, 4])).toBe('weekdays');
    expect(weeklyRecurrence([0, 1, 2, 3, 4, 5, 6])).toBe('daily');
    expect(weeklyRecurrence([])).toBeNull();
  });
});

describe('nextWeekdayOnOrAfter', () => {
  it('keeps a day that already falls on the weekday, else moves forward', () => {
    // 2026-08-31 is a Monday.
    expect(nextWeekdayOnOrAfter('2026-08-31', 1)).toBe('2026-08-31');
    expect(nextWeekdayOnOrAfter('2026-08-31', 0)).toBe('2026-09-06');
    expect(nextWeekdayOnOrAfter('2026-08-31', 4)).toBe('2026-09-03');
  });
});

describe('routineHint', () => {
  it('spots a cadence in the name', () => {
    expect(routineHint('Call Mom every Sunday')).toEqual({ phrase: 'every Sunday', repeat: 'weekly', days: [0] });
    expect(routineHint('Water plants every day')?.repeat).toBe('daily');
    expect(routineHint('Stand-up every weekday')?.days).toEqual([1, 2, 3, 4, 5]);
    expect(routineHint('Pay rent every month')?.repeat).toBe('monthly');
    expect(routineHint('Everyday carry')).toBeNull();
    expect(routineHint('Buy milk')).toBeNull();
  });
});

describe('routineRule', () => {
  const base = { days: [], start: '2026-08-31', interval: 1, unit: 'week' as const };

  it('stores the picked weekdays and starts on the first of them', () => {
    expect(routineRule({ ...base, repeat: 'weekly', days: [0] })).toEqual({
      recurrence: 'weekly',
      recurrenceInterval: null,
      recurrenceUnit: null,
      recurrenceDays: [0],
      dueDate: '2026-09-06',
    });
    // Starting Monday 31 Aug with Thu + Tue picked: first is Tue 1 Sep.
    expect(routineRule({ ...base, repeat: 'weekly', days: [4, 2] })).toMatchObject({
      recurrenceDays: [2, 4],
      dueDate: '2026-09-01',
    });
    expect(routineRule({ ...base, repeat: 'weekly', days: [1, 2, 3, 4, 5] })?.recurrence).toBe('weekdays');
    expect(routineRule({ ...base, repeat: 'weekly', days: [] })).toBeNull();
  });

  it('round-trips through routineChoice', () => {
    for (const task of [
      { recurrence: 'daily' as const },
      { recurrence: 'weekdays' as const },
      { recurrence: 'monthly' as const },
      { recurrence: 'custom' as const, recurrenceInterval: 3, recurrenceUnit: 'month' as const },
    ]) {
      const rule = routineRule({ ...routineChoice(task, '2026-08-31'), start: '2026-08-31' });
      expect(rule?.recurrence).toBe(task.recurrence);
    }
    // Every 2 weeks is stored as custom from now on; same dates.
    expect(routineRule({ ...routineChoice({ recurrence: 'biweekly' }, '2026-08-31'), start: '2026-08-31' })).toEqual({
      recurrence: 'custom',
      recurrenceInterval: 2,
      recurrenceUnit: 'week',
      recurrenceDays: [1],
      dueDate: '2026-08-31',
    });
    expect(routineChoice({ recurrence: 'weekly', recurrenceDays: [1, 4] }, '2026-08-31').days).toEqual([1, 4]);
  });
});

describe('weekly series on several weekdays', () => {
  // 2026-12-07 is a Monday.
  const series = { recurrence: 'weekly', dueDate: '2026-12-07T00:00:00.000Z', recurrenceDays: [1, 4] } as Task;

  it('falls on each picked weekday from the start on', () => {
    expect(hasOccurrenceOn(series, new Date(2026, 11, 7))).toBe(true);
    expect(hasOccurrenceOn(series, new Date(2026, 11, 8))).toBe(false);
    expect(hasOccurrenceOn(series, new Date(2026, 11, 10))).toBe(true);
    expect(hasOccurrenceOn(series, new Date(2026, 11, 3))).toBe(false);
  });

  it('skips the weeks in between for every N weeks', () => {
    const every2 = { ...series, recurrence: 'custom', recurrenceInterval: 2, recurrenceUnit: 'week' } as Task;
    expect(hasOccurrenceOn(every2, new Date(2026, 11, 10))).toBe(true);
    expect(hasOccurrenceOn(every2, new Date(2026, 11, 14))).toBe(false);
    expect(hasOccurrenceOn(every2, new Date(2026, 11, 24))).toBe(true);
  });
});

describe('routineHistory', () => {
  // Daily from Mon 30 Nov; done every day but Wed 2 Dec. Now: Sun 6 Dec, not ticked yet.
  const task = {
    recurrence: 'daily',
    dueDate: '2026-11-30T00:00:00.000Z',
    completedDates: ['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-04', '2026-12-05'].map(
      (d) => `${d}T00:00:00.000Z`
    ),
  } as Task;
  const now = new Date(2026, 11, 6, 15);

  it('counts the run since the last miss, and leaves today open', () => {
    const history = routineHistory(task, now, { past: 3, next: 2 });
    expect(history.streak).toBe(3);
    expect(history.rate).toBe(83);
    expect(history.days.map((d) => `${d.day.getDate()} ${d.state}`)).toEqual([
      '3 done',
      '4 done',
      '5 done',
      '6 today',
      '7 next',
      '8 next',
    ]);
  });

  it('counts today once ticked', () => {
    const ticked = { ...task, completedDates: [...task.completedDates!, '2026-12-06T00:00:00.000Z'] };
    expect(routineHistory(ticked, now).streak).toBe(4);
    expect(routineHistory(ticked, now, { past: 0 }).days).toEqual([]);
  });
});
