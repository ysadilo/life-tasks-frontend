import { beforeEach, expect, it, vi } from 'vitest';
import { getMascot, getSamoyedMode, setMascot, setSamoyedMode } from './samoyed';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
});
beforeEach(() => store.clear());

it('keeps the chosen mascot when other state is saved', () => {
  setMascot('cat');
  setSamoyedMode('bigWins');
  expect(getMascot()).toBe('cat');
  expect(getSamoyedMode()).toBe('bigWins');
});

it('falls back to the samoyed for older or unknown stored values', () => {
  expect(getMascot()).toBe('samoyed');
  store.set('samoyed', '{"mascot":"dragon"}');
  expect(getMascot()).toBe('samoyed');
});
