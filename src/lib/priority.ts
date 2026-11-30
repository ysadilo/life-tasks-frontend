import type { Priority } from '../models/Priority';

export const PRIORITIES: Priority[] = ['high', 'medium', 'low'];

export const PRIORITY_RANK: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};
