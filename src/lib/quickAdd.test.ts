import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from './quickAdd';

describe('parseQuickAdd priority', () => {
  it.each([
    ['Call mum p1', 'high', 'Call mum'],
    ['Call mum P2', 'medium', 'Call mum'],
    ['Call mum p3', 'low', 'Call mum'],
    ['Call mum p4', null, 'Call mum p4'],
    ['constructor', null, 'constructor'],
  ])('%s', (input, priority, title) => {
    const draft = parseQuickAdd(input, []);
    expect(draft.priority).toBe(priority);
    expect(draft.title).toBe(title);
  });
});
