import type { Seite } from './nutze-seite.ts';

const REITER: { seite: Seite; name: string; pfad: string }[] = [
  { seite: 'heute', name: 'Heute', pfad: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4' },
  { seite: 'training', name: 'Training', pfad: 'M9 12h6M7 7v10M17 7v10M4 9.5v5M20 9.5v5' },
  { seite: 'fortschritt', name: 'Fortschritt', pfad: 'M4 19h16M5 15l4-5 4 3 6-8' },
];

export function Leiste({ aktiv }: { aktiv: Seite }) {
  return (
    <nav class="leiste" aria-label="Hauptbereiche">
      {REITER.map(({ seite, name, pfad }) => (
        <a key={seite} href={`#/${seite}`} aria-current={seite === aktiv ? 'page' : undefined}>
          <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true">
            <path d={pfad} />
          </svg>
          {name}
        </a>
      ))}
    </nav>
  );
}
