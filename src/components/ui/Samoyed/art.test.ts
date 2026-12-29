import { expect, it } from 'vitest';
import { MASCOTS, type MomentId } from '../../../lib/samoyed';
import { loadArt } from './art';

// A Record, so a new moment fails to compile until it is listed (and so has a drawing).
const MOMENTS: Record<MomentId, true> = {
  allDone: true,
  triageCleared: true,
  streak: true,
  overdue: true,
  heavyDay: true,
  roughCheckin: true,
  emptyBacklog: true,
  lateNight: true,
  handed: true,
  welcomeBack: true,
  added3: true,
  added6: true,
  added10: true,
  done3: true,
  done6: true,
  done10: true,
};

it.each(MASCOTS)('%s has a drawing for every moment', async (mascot) => {
  for (const moment of Object.keys(MOMENTS) as MomentId[]) {
    expect(await loadArt(mascot, moment, 'x'), moment).toContain('<path');
  }
});
