import { useEffect } from 'preact/hooks';
import { db } from '../daten/datenbank.ts';
import { useDaten } from './nutze-daten.ts';

const laden = async () => (await db.einstellungen.get('app'))?.design;

/** Schaltet die Farben um. Die Kopie im localStorage liest public/design.js beim nächsten Start. */
export function useDesign(): void {
  const design = useDaten(laden);
  useEffect(() => {
    if (!design) return undefined;
    document.documentElement.dataset.design = design;
    try {
      localStorage.setItem('design', design);
    } catch (fehler) {
      console.warn(fehler);
    }
    // Die Leiste ganz oben am Handy bekommt die Farbe der Seite.
    const obenFaerben = () =>
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor);
    obenFaerben();
    const handy = matchMedia('(prefers-color-scheme: dark)');
    handy.addEventListener('change', obenFaerben);
    return () => handy.removeEventListener('change', obenFaerben);
  }, [design]);
}
