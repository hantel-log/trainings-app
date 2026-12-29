import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { fensterBeobachten, fensterLage } from '../daten/fenster.ts';

const neuLaden = () => location.reload();

/** Zeigt, wenn ein anderes Fenster der App etwas verändert hat. Lädt nie von selbst neu. */
export function FensterHinweis({ children }: { children: ComponentChildren }) {
  const [lage, setLage] = useState(fensterLage);
  useEffect(() => {
    const lesen = () => setLage(fensterLage());
    lesen();
    return fensterBeobachten(lesen);
  }, []);

  if (lage === 'blockiert') {
    return (
      <section class="karte" role="alert">
        <h2>Die App ist noch woanders offen</h2>
        <p>Ein anderes Fenster hält deine Daten fest. Schließe alle anderen Fenster der App, dann geht es hier von selbst weiter.</p>
      </section>
    );
  }
  if (lage === 'veraltet') {
    return (
      <section class="karte" role="alert">
        <h2>Bitte neu laden</h2>
        <p>Die App wurde in einem anderen Fenster erneuert. Hier kannst du erst nach dem Neuladen weitermachen. Gespeicherte Daten sind sicher.</p>
        <button type="button" class="knopf breit" onClick={neuLaden}>
          Neu laden
        </button>
      </section>
    );
  }
  const text =
    lage === 'eingespielt' ? 'In einem anderen Fenster wurde ein Backup eingespielt.'
    : lage === 'aktualisiert' ? 'In einem anderen Fenster wurde die neue Version geladen.'
    : undefined;
  return (
    <>
      {text && (
        <div class="hinweis" role="status">
          <span>{text}</span>
          <button type="button" class="knopf" onClick={neuLaden}>
            Neu laden
          </button>
        </div>
      )}
      {children}
    </>
  );
}
