import { describe, expect, it } from 'vitest';
import { searchTasks, splitMatch, toSearchScope } from './taskSearch';
import type { Task } from '../models';

const task = (id: string, title: string, extra: Partial<Task> = {}) => ({ id, title, ...extra }) as Task;

describe('searchTasks', () => {
  const lists = {
    today: [task('a', 'Call dentist'), task('b', 'Groceries')],
    backlog: [task('c', 'Book Dentist check-up'), task('d', 'Dentist check-up', { recurrence: 'monthly' })],
    routines: [task('d', 'Dentist check-up', { recurrence: 'monthly' })],
    done: undefined,
  };
  const ids = (query: string) =>
    searchTasks(lists, query).map((s) => `${s.scope}:${s.tasks.map((t) => t.id).join('')}`);

  it('matches titles case-insensitively, per scope, routines only once', () => {
    expect(ids(' DENT ')).toEqual(['today:a', 'backlog:c', 'routines:d', 'done:']);
  });

  it('returns nothing for a blank query', () => {
    expect(searchTasks(lists, '  ')).toEqual([]);
  });
});

describe('splitMatch', () => {
  it('splits around the first match', () => {
    expect(splitMatch('Call Dentist', 'dent')).toEqual(['Call ', 'Dent', 'ist']);
    expect(splitMatch('Call', 'x')).toBeNull();
    expect(splitMatch('Call', '')).toBeNull();
  });
});

describe('toSearchScope', () => {
  it('falls back to all', () => {
    expect(toSearchScope('done')).toBe('done');
    expect(toSearchScope('nope')).toBe('all');
    expect(toSearchScope(null)).toBe('all');
  });
});
