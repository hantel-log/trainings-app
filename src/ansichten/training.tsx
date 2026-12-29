import { useDaten } from '../bausteine/nutze-daten.ts';
import { useHeute } from '../bausteine/nutze-heute.ts';
import { db } from '../daten/datenbank.ts';
import { wochentag, wochentagKurz } from '../regeln/datum.ts';
import type { Ziel } from '../regeln/typen.ts';

const planLaden = async () => ({ tage: await db.planTage.toArray(), uebungen: await db.uebungen.toArray() });

const zielText = ({ saetze, lo, hi }: Ziel) => `${saetze} × ${lo === undefined || hi === undefined ? 'offen' : `${lo}–${hi}`}`;

export function Training() {
  const plan = useDaten(planLaden);
  const heute = wochentag(useHeute());
  const namen = new Map(plan?.uebungen.map((uebung) => [uebung.id, uebung]));
  const tage = [...(plan?.tage ?? [])].sort((a, b) => Math.min(...a.wochentage) - Math.min(...b.wochentage));
  return (
    <>
      <header class="kopf">
        <h1>Training</h1>
      </header>
      <p class="leise vorspann">Das ist dein Plan. Eintragen kannst du hier bald auch.</p>
      {tage.map(({ id, name, wochentage, uebungen }) => (
        <section key={id} class={`karte ${wochentage.includes(heute) ? 'heute' : ''}`}>
          <div class="plankopf">
            <h2>{name}</h2>
            <span class="leise">{wochentage.map(wochentagKurz).join(', ')}{wochentage.includes(heute) && ' · heute'}</span>
          </div>
          {uebungen.length > 0 && (
            <ul class="zeilen">
              {uebungen.map(({ uebungId, ziel }) => (
                <li key={uebungId} class="planzeile">
                  <span>{namen.get(uebungId)?.name ?? uebungId}</span>
                  <span class="ziel">{zielText(ziel)}</span>
                  {namen.get(uebungId)?.tipp && <span class="leise tipp">{namen.get(uebungId)?.tipp}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
