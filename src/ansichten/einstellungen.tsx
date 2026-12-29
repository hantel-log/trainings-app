import { useEffect, useState } from 'preact/hooks';
import { speicherAnfragen, type SpeicherStatus } from '../daten/speicher.ts';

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
