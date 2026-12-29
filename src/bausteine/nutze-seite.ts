import { useEffect, useState } from 'preact/hooks';

export const SEITEN = ['heute', 'training', 'fortschritt', 'einstellungen', 'hanteln', 'baender', 'backup'] as const;
export type Seite = (typeof SEITEN)[number];

function seiteAusAdresse(): Seite {
  const name = location.hash.replace(/^#\/?/, '');
  return SEITEN.find((seite) => seite === name) ?? 'heute';
}

/** Die Seite steht in der Adresse, damit die Zurück-Taste von Android funktioniert. */
export function useSeite(): Seite {
  const [seite, setSeite] = useState(seiteAusAdresse);
  useEffect(() => {
    const wechseln = () => {
      setSeite(seiteAusAdresse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', wechseln);
    return () => window.removeEventListener('hashchange', wechseln);
  }, []);
  return seite;
}
