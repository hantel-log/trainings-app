/**
 * Was dieses Fenster über andere Fenster wissen muss.
 * blockiert: Ein anderes Fenster hält die alte Datenbank offen.
 * veraltet: Ein anderes Fenster hat die Datenbank erneuert oder gelöscht, hier geht nichts mehr.
 * eingespielt: Ein anderes Fenster hat ein Backup eingespielt.
 * aktualisiert: Ein anderes Fenster hat die neue App-Version geladen.
 */
export type FensterLage = 'normal' | 'blockiert' | 'veraltet' | 'eingespielt' | 'aktualisiert';

let lage: FensterLage = 'normal';
const zuhoerer = new Set<() => void>();

export const fensterLage = (): FensterLage => lage;

export function fensterLageSetzen(neu: FensterLage): void {
  // „veraltet“ endet nur durch Neuladen.
  if (lage === 'veraltet' || lage === neu) return;
  lage = neu;
  zuhoerer.forEach((melden) => melden());
}

export function fensterBeobachten(melden: () => void): () => void {
  zuhoerer.add(melden);
  return () => zuhoerer.delete(melden);
}
