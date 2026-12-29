import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';

/** Richtet den Offline-Betrieb ein und meldet neue Versionen. Lädt nie von selbst neu. */
export function VersionsHinweis() {
  const [neuLaden, setNeuLaden] = useState<(() => void) | null>(null);
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    const aktualisieren = registerSW({
      onNeedRefresh: () => setNeuLaden(() => () => void aktualisieren(true)),
      onRegisterError: () => setFehler(true),
    });
  }, []);

  if (neuLaden) {
    return (
      <div class="hinweis" role="status">
        <span>Es gibt eine neue Version.</span>
        <button type="button" class="knopf" onClick={neuLaden}>
          Neu laden
        </button>
      </div>
    );
  }
  if (fehler) {
    return (
      <div class="hinweis" role="alert">
        Der Offline-Betrieb konnte nicht eingerichtet werden. Öffne die App noch einmal mit Internet.
      </div>
    );
  }
  return null;
}
