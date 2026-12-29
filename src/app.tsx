import type { ComponentType } from 'preact';
import { Einstellungen } from './ansichten/einstellungen.tsx';
import { Fortschritt } from './ansichten/fortschritt.tsx';
import { Heute } from './ansichten/heute.tsx';
import { Training } from './ansichten/training.tsx';
import { Leiste } from './bausteine/leiste.tsx';
import { useSeite, type Seite } from './bausteine/nutze-seite.ts';
import { VersionsHinweis } from './bausteine/versions-hinweis.tsx';

const ANSICHTEN: Record<Seite, ComponentType> = {
  heute: Heute,
  training: Training,
  fortschritt: Fortschritt,
  einstellungen: Einstellungen,
};

export function App() {
  const seite = useSeite();
  const Ansicht = ANSICHTEN[seite];
  return (
    <>
      <main>
        <VersionsHinweis />
        <Ansicht />
      </main>
      <Leiste aktiv={seite} />
    </>
  );
}
