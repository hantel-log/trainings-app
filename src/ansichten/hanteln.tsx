import { useState } from 'preact/hooks';
import { melden, speichern } from '../bausteine/meldungen.tsx';
import { useDaten } from '../bausteine/nutze-daten.ts';
import { Unterseite } from '../bausteine/unterseite.tsx';
import { Zahlenfeld } from '../bausteine/zahlenfeld.tsx';
import { HOECHSTE_ANZAHL, scheibenEntfernen, scheibenSetzen, scheibenZaehlen, stangeSetzen } from '../daten/bestand.ts';
import { db } from '../daten/datenbank.ts';
import { STANDARD_SCHEIBEN_KG } from '../daten/modell.ts';
import { zahlLesen } from '../regeln/eingabe.ts';
import { einstellbareGewichte } from '../regeln/gewichte.ts';
import { HOECHSTGEWICHT_KG } from '../regeln/konstanten.ts';
import { kilo, zahl } from '../regeln/text.ts';
import type { Bestand } from '../regeln/typen.ts';

const einstellungen = () => db.einstellungen.get('app');

function Gewichte({ titel, einheit, bestand, lasttyp }: { titel: string; einheit: string; bestand: Bestand; lasttyp: '2KH' | '1KH' }) {
  const gewichte = einstellbareGewichte(bestand, lasttyp);
  return (
    <section class="karte" aria-label={titel}>
      <h2>{titel}</h2>
      {gewichte.length === 0 ? (
        <p class="leise">Trag die Stange und {lasttyp === '2KH' ? 'mindestens 4' : 'mindestens 2'} gleiche Scheiben ein.</p>
      ) : (
        <>
          <p class="leise">
            {gewichte.length} Gewichte bis {kilo(gewichte.at(-1) ?? 0)}, {einheit}
          </p>
          <ul class="gewichte">
            {gewichte.map((kg) => (
              <li key={kg}>{zahl(kg)}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function NeueGroesse({ vorhanden }: { vorhanden: number[] }) {
  const [text, setText] = useState('');
  const hinzufuegen = async (ereignis: Event) => {
    ereignis.preventDefault();
    const kg = zahlLesen(text);
    if (kg === undefined || kg <= 0 || kg > HOECHSTGEWICHT_KG / 2) {
      melden('fehler', `Bitte ein Gewicht bis ${HOECHSTGEWICHT_KG / 2} kg eingeben, z. B. 0,5.`);
    } else if (vorhanden.includes(kg)) {
      melden('fehler', `Scheiben mit ${kilo(kg)} gibt es schon.`);
    } else if (await speichern(() => scheibenSetzen(db, kg, 0))) {
      setText('');
    }
  };
  return (
    <form class="neu" onSubmit={(ereignis) => void hinzufuegen(ereignis)}>
      <label for="neue-groesse">Andere Größe in kg</label>
      <div class="eingabe">
        <input id="neue-groesse" type="text" inputMode="decimal" autocomplete="off" value={text} onInput={(e) => setText(e.currentTarget.value)} />
        <button type="submit" class="knopf zweit">
          Hinzufügen
        </button>
      </div>
    </form>
  );
}

export function Hanteln() {
  const stand = useDaten(einstellungen);
  return (
    <Unterseite titel="Hanteln">
      {stand && (
        <>
          <section class="karte">
            <Zahlenfeld
              name="Leere Stange mit Verschlüssen"
              einheit="kg"
              wert={stand.stangeKg}
              max={HOECHSTGEWICHT_KG}
              leerErlaubt
              onWert={(kg) => void speichern(() => stangeSetzen(db, kg))}
            />
          </section>
          <section class="karte">
            <h2>Scheiben</h2>
            <p class="leise">Zähl alle Scheiben zusammen, von beiden Hanteln.</p>
            <ul class="zeilen">
              {stand.scheiben.map(({ kg, anzahl }) => (
                <li key={kg} class="scheibe">
                  <span class="scheiben-kg">{kilo(kg)}</span>
                  {!STANDARD_SCHEIBEN_KG.includes(kg) && anzahl === 0 && (
                    <button type="button" class="textknopf" aria-label={`Größe ${kilo(kg)} entfernen`} onClick={() => void speichern(() => scheibenEntfernen(db, kg))}>
                      Entfernen
                    </button>
                  )}
                  <div class="stepper">
                    <button type="button" class="rund" aria-label={`Eine ${kilo(kg)} Scheibe weniger`} disabled={anzahl === 0} onClick={() => void speichern(() => scheibenZaehlen(db, kg, -1))}>
                      −
                    </button>
                    <Zahlenfeld
                      name={`Anzahl Scheiben mit ${kilo(kg)}`}
                      nameVerstecken
                      ganz
                      wert={anzahl}
                      max={HOECHSTE_ANZAHL}
                      onWert={(neu) => void speichern(() => scheibenSetzen(db, kg, neu ?? 0))}
                    />
                    <button type="button" class="rund" aria-label={`Eine ${kilo(kg)} Scheibe mehr`} disabled={anzahl >= HOECHSTE_ANZAHL} onClick={() => void speichern(() => scheibenZaehlen(db, kg, 1))}>
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <NeueGroesse vorhanden={stand.scheiben.map(({ kg }) => kg)} />
          </section>
          <Gewichte titel="Mit zwei Hanteln" einheit="je Hand" bestand={stand} lasttyp="2KH" />
          <Gewichte titel="Mit einer Hantel" einheit="alle Scheiben auf einer Stange" bestand={stand} lasttyp="1KH" />
        </>
      )}
    </Unterseite>
  );
}
