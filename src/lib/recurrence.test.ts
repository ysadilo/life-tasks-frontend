import { describe, expect, it } from 'vitest';
import { hasOccurrenceOn } from './recurrence';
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
