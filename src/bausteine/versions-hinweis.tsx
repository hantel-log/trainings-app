import { useEffect, useRef, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { fensterLageSetzen } from '../daten/fenster.ts';

const UPDATE_FRIST_MS = 4000;
type Stand = 'aktuell' | 'neu' | 'laedt' | 'haengt' | 'fehler';

/** Richtet den Offline-Betrieb ein und meldet neue Versionen. Lädt nur auf Wunsch neu. */
export function VersionsHinweis() {
  const [stand, setStand] = useState<Stand>('aktuell');
  const gewuenschtRef = useRef(false);
  const aktualisierenRef = useRef<() => Promise<void>>(undefined);

  useEffect(() => {
    aktualisierenRef.current = registerSW({
      onNeedRefresh: () => setStand('neu'),
      onRegisterError: () => setStand('fehler'),
      // Ohne diese Zeile lädt die Bibliothek jedes offene Fenster ungefragt neu.
      onNeedReload: () => undefined,
    });
    if (!('serviceWorker' in navigator)) return undefined;
    const vorherAktiv = navigator.serviceWorker.controller !== null;
    const gewechselt = () => {
      if (gewuenschtRef.current) location.reload();
      else if (vorherAktiv) {
        setStand('aktuell');
        fensterLageSetzen('aktualisiert');
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', gewechselt);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', gewechselt);
  }, []);

  const neuLaden = async () => {
    gewuenschtRef.current = true;
    setStand('laedt');
    await aktualisierenRef.current?.();
    // Kommt die neue Version nicht zum Zug, soll niemand ewig warten.
    setTimeout(() => {
      void navigator.serviceWorker.getRegistration().then((anmeldung) => {
        if (anmeldung?.waiting) setStand('haengt');
        else location.reload();
      });
    }, UPDATE_FRIST_MS);
  };

  switch (stand) {
    case 'aktuell':
      return null;
    case 'neu':
      return (
        <div class="hinweis" role="status">
          <span>Es gibt eine neue Version.</span>
          <button type="button" class="knopf" onClick={() => void neuLaden()}>
            Neu laden
          </button>
        </div>
      );
    case 'laedt':
      return <div class="hinweis" role="status">Neue Version wird geladen …</div>;
    case 'haengt':
      return (
        <div class="hinweis" role="alert">
          Die neue Version kann noch nicht starten. Schließe alle Fenster der App und öffne sie wieder.
        </div>
      );
    case 'fehler':
      return (
        <div class="hinweis" role="alert">
          Der Offline-Betrieb konnte nicht eingerichtet werden. Öffne die App noch einmal mit Internet.
        </div>
      );
  }
}
