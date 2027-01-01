import type { ComponentType } from 'preact';
import { BackupSeite } from './ansichten/backup.tsx';
import { Baender } from './ansichten/baender.tsx';
import { Einstellungen } from './ansichten/einstellungen.tsx';
import { Fortschritt } from './ansichten/fortschritt.tsx';
import { Hanteln } from './ansichten/hanteln.tsx';
import { Heute } from './ansichten/heute.tsx';
import { Training } from './ansichten/training.tsx';
import { FensterHinweis } from './bausteine/fenster-hinweis.tsx';
import { Leiste } from './bausteine/leiste.tsx';
import { Meldungen } from './bausteine/meldungen.tsx';
import { useAufraeumen } from './bausteine/nutze-aufraeumen.ts';
import { useDesign } from './bausteine/nutze-design.ts';
import { useSeite, type Seite } from './bausteine/nutze-seite.ts';
import { Pausentimer } from './bausteine/pausentimer.tsx';
import { VersionsHinweis } from './bausteine/versions-hinweis.tsx';

const ANSICHTEN: Record<Seite, ComponentType> = {
  heute: Heute,
  training: Training,
  fortschritt: Fortschritt,
  einstellungen: Einstellungen,
  hanteln: Hanteln,
  baender: Baender,
  backup: BackupSeite,
};

export function App() {
  const seite = useSeite();
  const Ansicht = ANSICHTEN[seite];
  useAufraeumen();
  useDesign();
  return (
    <>
      <main>
        <VersionsHinweis />
        <FensterHinweis>
          <Ansicht key={seite} />
        </FensterHinweis>
      </main>
      <Meldungen />
      <Pausentimer />
      <Leiste aktiv={seite} />
    </>
  );
}
