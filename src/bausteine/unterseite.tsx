import type { ComponentChildren } from 'preact';

export function Unterseite({ titel, zurueck = 'einstellungen', children }: { titel: string; zurueck?: string; children: ComponentChildren }) {
  return (
    <>
      <header class="kopf">
        <h1>{titel}</h1>
        <a class="textknopf" href={`#/${zurueck}`}>
          Zurück
        </a>
      </header>
      {children}
    </>
  );
}
