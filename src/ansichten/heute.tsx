import { useHeute } from '../bausteine/nutze-heute.ts';
import { tagAusgeschrieben } from '../regeln/datum.ts';

export function Heute() {
  const heute = useHeute();
  return (
    <>
      <header class="kopf">
        <div>
          <h1>Heute</h1>
          <p class="leise">{tagAusgeschrieben(heute)}</p>
        </div>
        <a class="symbolknopf" href="#/einstellungen" aria-label="Einstellungen">
          <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2" />
            <circle cx="12" cy="12" r="6.5" />
          </svg>
        </a>
      </header>
      <section class="karte">
        <h2>Training</h2>
        <p>Hier startest du bald deine Einheit des Tages. Dein Plan ist noch nicht eingebaut.</p>
      </section>
    </>
  );
}
