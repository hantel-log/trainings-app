import { useDaten } from '../bausteine/nutze-daten.ts';
import { useHeute } from '../bausteine/nutze-heute.ts';
import { db } from '../daten/datenbank.ts';
import { backupFaellig } from '../regeln/backup-erinnerung.ts';
import { lokalerTag, tagAusgeschrieben, wochentag } from '../regeln/datum.ts';
import { einstellbareGewichte } from '../regeln/gewichte.ts';

const laden = async () => ({
  einstellungen: await db.einstellungen.get('app'),
  trainings: await db.trainings.toArray(),
  tage: await db.planTage.toArray(),
});

export function Heute() {
  const heute = useHeute();
  const daten = useDaten(laden);
  const letztes = daten?.einstellungen?.letztesBackup;
  const backup = letztes ? { zeitpunkt: letztes, tag: lokalerTag(new Date(letztes)) } : undefined;
  const einheit = daten?.tage.find(({ wochentage }) => wochentage.includes(wochentag(heute)));
  const ohneHanteln = daten?.einstellungen && einstellbareGewichte(daten.einstellungen, '2KH').length === 0;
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
      {daten && backupFaellig(daten.trainings, backup, heute) && (
        <a class="hinweis" href="#/backup">
          <span>Zeit für ein Backup.</span>
          <span class="textknopf">Öffnen</span>
        </a>
      )}
      {daten && (
        <section class="karte">
          <h2>{einheit?.name ?? 'Kein Training geplant'}</h2>
          <p class="leise">Starten kannst du hier bald. Den ganzen Plan siehst du unter „Training“.</p>
        </section>
      )}
      {ohneHanteln && (
        <a class="hinweis ruhig" href="#/hanteln">
          <span>Trag deine Hanteln ein, dann passen die Gewichte.</span>
          <span class="textknopf">Öffnen</span>
        </a>
      )}
    </>
  );
}
