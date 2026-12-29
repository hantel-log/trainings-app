import { useEffect, useState } from 'preact/hooks';
import { useDaten } from '../bausteine/nutze-daten.ts';
import { db } from '../daten/datenbank.ts';
import { speicherAnfragen, type SpeicherStatus } from '../daten/speicher.ts';
import { lokalerTag, tagKurz } from '../regeln/datum.ts';
import { einstellbareGewichte } from '../regeln/gewichte.ts';

const laden = async () => ({
  app: await db.einstellungen.get('app'),
  baender: (await db.baender.toArray()).filter(({ archiviert }) => !archiviert).length,
});

const SPEICHER_TEXT: Record<SpeicherStatus, string> = {
  dauerhaft: 'Dauerhaft zugesagt',
  'nicht-zugesagt': 'Nicht zugesagt. Nach der Installation klappt es meist.',
  'nicht-verfuegbar': 'Geht nur in der Version aus dem Internet',
};

export function Einstellungen() {
  const [speicher, setSpeicher] = useState('Wird geprüft …');
  const [offline, setOffline] = useState(
    'serviceWorker' in navigator ? 'Wird vorbereitet …' : 'Geht nur in der Version aus dem Internet',
  );

  const stand = useDaten(laden);
  const gewichte = stand?.app ? einstellbareGewichte(stand.app, '2KH').length : 0;

  useEffect(() => {
    let aktiv = true;
    speicherAnfragen().then(
      (status) => aktiv && setSpeicher(SPEICHER_TEXT[status]),
      () => aktiv && setSpeicher('Konnte nicht geprüft werden'),
    );
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.ready.then(() => aktiv && setOffline('Bereit'));
    }
    return () => {
      aktiv = false;
    };
  }, []);

  return (
    <>
      <header class="kopf">
        <h1>Einstellungen</h1>
        <a class="textknopf" href="#/heute">
          Zurück
        </a>
      </header>
      <nav class="karte menue" aria-label="Einstellungen">
        <a href="#/hanteln">
          Hanteln <span class="leise">{gewichte > 0 ? `${gewichte} Gewichte` : 'Noch leer'}</span>
        </a>
        <a href="#/baender">
          Bänder <span class="leise">{stand && stand.baender > 0 ? stand.baender : 'Noch leer'}</span>
        </a>
        <a href="#/backup">
          Backup <span class="leise">{stand?.app?.letztesBackup ? tagKurz(lokalerTag(new Date(stand.app.letztesBackup))) : 'Noch keins'}</span>
        </a>
      </nav>
      <section class="karte">
        <dl class="werte">
          <dt>Offline-Betrieb</dt>
          <dd>{offline}</dd>
          <dt>Speicher</dt>
          <dd>{speicher}</dd>
          <dt>Version</dt>
          <dd>{__APP_VERSION__}</dd>
        </dl>
      </section>
    </>
  );
}
