import { useEffect, useState } from 'preact/hooks';
import { lokalerTag, type Tag } from '../regeln/datum.ts';

/** Der heutige Tag. Wird bei jedem Sichtbarwerden der App neu bestimmt. */
export function useHeute(): Tag {
  const [heute, setHeute] = useState(() => lokalerTag(new Date()));
  useEffect(() => {
    const pruefen = () => {
      if (document.visibilityState === 'visible') setHeute(lokalerTag(new Date()));
    };
    document.addEventListener('visibilitychange', pruefen);
    return () => document.removeEventListener('visibilitychange', pruefen);
  }, []);
  return heute;
}
