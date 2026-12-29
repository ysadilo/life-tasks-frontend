import { useEffect, useId, useState } from 'react';
import { getMascot, type Mascot, type MomentId } from '../../../lib/samoyed';
import { loadArt } from './art';

interface SamoyedAvatarProps {
  moment: MomentId;
  /** Diameter in px. */
  size?: number;
  /** Defaults to the one chosen in Settings. */
  mascot?: Mascot;
}

/** The mascot as a round badge whose pose, face and props follow the moment. Decorative. */
export function SamoyedAvatar({ moment, size = 128, mascot = getMascot() }: SamoyedAvatarProps) {
  const uid = useId();
  const [art, setArt] = useState('');

  useEffect(() => {
    let current = true;
    loadArt(mascot, moment, uid).then(
      (svg) => current && setArt(svg),
      () => current && setArt('')
    );
    return () => {
      current = false;
    };
  }, [mascot, moment, uid]);

  // Our own build-time files, never user input, so setting the markup is safe.
  return (
    <svg
      viewBox="110 120 2340 2340"
      width={size}
      height={size}
      fillRule="evenodd"
      aria-hidden="true"
      style={{ display: 'block', flex: 'none', borderRadius: '50%' }}
      dangerouslySetInnerHTML={{ __html: art }}
    />
  );
}
