import { useRef, useState } from 'preact/hooks';
import { melden, speichern } from '../bausteine/meldungen.tsx';
import { Zahlenfeld } from '../bausteine/zahlenfeld.tsx';
import { db } from '../daten/datenbank.ts';
import type { Gewicht } from '../daten/modell.ts';
import { gewichtLoeschen, gewichtSpeichern } from '../daten/tagebuch.ts';
import { tagAusgeschrieben, tagKurz, wochentag, wochentagKurz, type Tag } from '../regeln/datum.ts';
import { KOERPERGEWICHT_MAX_KG, KOERPERGEWICHT_MIN_KG } from '../regeln/konstanten.ts';
import { gewichtSchnitt, gewichtWeichtAb } from '../regeln/tagebuch.ts';
import { zahl } from '../regeln/text.ts';
import { Tageswahl } from './tageswahl.tsx';

export function GewichtKarte({ werte, heute }: { werte: Gewicht[]; heute: Tag }) {
  const [gewaehlt, setGewaehlt] = useState<Tag>();
  const datum = gewaehlt ?? heute;
  const vorhanden = werte.find((wert) => wert.datum === datum);
  const [aendern, setAendern] = useState(false);
  const [entwurf, setEntwurf] = useState<{ kg: number | undefined }>();
  const [problem, setProblem] = useState<string>();
  const [nachfrage, setNachfrage] = useState<{ kg: number; anderer: Gewicht }>();
  const lesbarRef = useRef(true);
  const karteRef = useRef<HTMLElement>(null);
  const schnitt = gewichtSchnitt(werte, heute);

  const zuruecksetzen = () => {
    setAendern(false);
    setEntwurf(undefined);
    setProblem(undefined);
    setNachfrage(undefined);
    lesbarRef.current = true;
  };
  const waehlen = (neu: Tag) => {
    zuruecksetzen();
    setGewaehlt(neu === heute ? undefined : neu);
    setAendern(true);
    // Das Formular steht oben in der Karte, die Liste darunter.
    requestAnimationFrame(() => karteRef.current?.scrollIntoView({ block: 'start' }));
  };
  const rueckgaengig = (text: string, alt: Gewicht) =>
    melden('info', text, { name: 'Rückgängig', ausfuehren: () => void speichern(() => gewichtSpeichern(db, alt)) });

  const sichern = async (trotzAbweichung = false) => {
    const kg = entwurf ? entwurf.kg : vorhanden?.kg;
    if (!lesbarRef.current) return;
    if (kg === undefined || kg < KOERPERGEWICHT_MIN_KG) {
      setProblem('Bitte dein Gewicht in kg eintragen.');
      return;
    }
    const anderer = gewichtWeichtAb(werte, datum, kg);
    if (anderer && !trotzAbweichung && kg !== vorhanden?.kg) {
      setNachfrage({ kg, anderer });
      return;
    }
    if (!(await speichern(() => gewichtSpeichern(db, { datum, kg })))) return;
    zuruecksetzen();
    if (vorhanden && vorhanden.kg !== kg) rueckgaengig('Gewicht geändert.', vorhanden);
  };
  const loeschen = async () => {
    if (!vorhanden || !(await speichern(() => gewichtLoeschen(db, datum)))) return;
    zuruecksetzen();
    rueckgaengig('Gewicht gelöscht.', vorhanden);
  };

  const offen = aendern || !vorhanden;
  const tagName = datum === heute ? 'Heute' : tagAusgeschrieben(datum);
  return (
    <section class="karte tagebuch" aria-label="Gewicht" ref={karteRef}>
      <h2>Gewicht</h2>
      {offen ? (
        <>
          <Zahlenfeld
            key={datum} name={datum === heute ? 'Heute' : tagName} einheit="kg" max={KOERPERGEWICHT_MAX_KG} wert={entwurf ? entwurf.kg : vorhanden?.kg}
            problem={problem}
            onGueltig={(gueltig) => { lesbarRef.current = gueltig; }}
            onWert={(kg) => {
              setProblem(undefined);
              setNachfrage(undefined);
              setEntwurf({ kg });
            }}
          />
          {nachfrage ? (
            <div class="frage" role="alert">
              <p>
                Weicht stark von deinem Wert am {tagKurz(nachfrage.anderer.datum)} ab ({zahl(nachfrage.anderer.kg)} kg).
                {' '}Stimmt {zahl(nachfrage.kg)} kg?
              </p>
              <div class="knopfreihe">
                <button type="button" class="knopf" onClick={() => void sichern(true)}>Ja, speichern</button>
                <button type="button" class="knopf zweit" onClick={() => setNachfrage(undefined)}>Nein, ändern</button>
              </div>
            </div>
          ) : (
            <div class="knopfreihe">
              <button type="button" class="knopf" onClick={() => void sichern()}>Speichern</button>
              {vorhanden && <button type="button" class="knopf zweit" onClick={() => void loeschen()}>Löschen</button>}
              {(vorhanden || datum !== heute) && (
                <button
                  type="button" class="knopf zweit"
                  onClick={() => { zuruecksetzen(); setGewaehlt(undefined); }}
                >
                  Zurück
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <div class="eintrag">
          <p>{tagName}: <strong>{zahl(vorhanden.kg)} kg</strong></p>
          <button type="button" class="textknopf" onClick={() => { zuruecksetzen(); setAendern(true); }}>Ändern</button>
        </div>
      )}
      {!offen && datum !== heute && (
        <button type="button" class="knopf zweit breit" onClick={() => { zuruecksetzen(); setGewaehlt(undefined); }}>Zurück</button>
      )}
      <p class="leise schnitt">
        {schnitt
          ? `Schnitt der letzten 7 Tage: ${zahl(schnitt.kg)} kg, aus ${schnitt.anzahl === 1 ? '1 Wert' : `${schnitt.anzahl} Werten`}`
          : 'In den letzten 7 Tagen noch kein Wert.'}
      </p>
      <Tageswahl
        heute={heute} datum={datum} onWahl={waehlen}
        eintraege={[...werte].sort((a, b) => b.datum.localeCompare(a.datum)).map((wert) => ({
          schluessel: wert.datum, datum: wert.datum, text: `${wochentagKurz(wochentag(wert.datum))} ${tagKurz(wert.datum)} · ${zahl(wert.kg)} kg`,
        }))}
      />
    </section>
  );
}
