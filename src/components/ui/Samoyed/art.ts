import type { Mascot, MomentId } from '../../../lib/samoyed';

// Each drawing is ~25 KB gzipped, so it is its own chunk, fetched the first time that pose shows.
const files = import.meta.glob<string>('../../../assets/mascots/*/*.svg', { query: '?raw', import: 'default' });
const loaded = new Map<string, Promise<string>>();

// ponytail: milestones borrow another scenario's art; give them their own if the design adds it.
const MILESTONE_ART: Partial<Record<MomentId, MomentId>> = {
  added3: 'handed',
  added6: 'triageCleared',
  added10: 'heavyDay',
  done3: 'handed',
  done6: 'streak',
  done10: 'allDone',
};

/** The inside of the drawing's `<svg>`, with ids made unique by `uid`. */
export async function loadArt(mascot: Mascot, moment: MomentId, uid: string): Promise<string> {
  const key = `../../../assets/mascots/${mascot}/${MILESTONE_ART[moment] ?? moment}.svg`;
  const svg = loaded.get(key) ?? files[key]();
  loaded.set(key, svg);
  try {
    return (await svg).replace(/^<svg[^>]*>|<\/svg>\s*$/g, '').replace(/BLUR/g, uid);
  } catch (error) {
    loaded.delete(key); // offline: try again next time
    throw error;
  }
}
