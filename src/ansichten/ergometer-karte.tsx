import { useRef, useState } from 'preact/hooks';
import { melden, speichern } from '../bausteine/meldungen.tsx';
import { Zahlenfeld } from '../bausteine/zahlenfeld.tsx';
import { db } from '../daten/datenbank.ts';
import { neueId } from '../daten/id.ts';
import type { Ergometer } from '../daten/modell.ts';
import { ergometerLoeschen, ergometerSpeichern } from '../daten/tagebuch.ts';
import { tagAusgeschrieben, tagKurz, wochentag, wochentagKurz, type Tag } from '../regeln/datum.ts';
import { ERGOMETER_MAX_MIN, PULS_MAX, PULS_MIN } from '../regeln/konstanten.ts';
import { ergometerVorschlag } from '../regeln/tagebuch.ts';
import { Tageswahl } from './tageswahl.tsx';

interface Formular {
  id: string;
  minuten: number | undefined;
  puls: number | undefined;
}

const text = ({ minuten, puls }: Ergometer) => `${minuten} Min${puls === undefined ? '' : ` · Puls ${puls}`}`;

export function ErgometerKarte({ eintraege, heute }: { eintraege: Ergometer[]; heute: Tag }) {
  const [gewaehlt, setGewaehlt] = useState<Tag>();
  const datum = gewaehlt ?? heute;
  const amTag = eintraege.filter((eintrag) => eintrag.datum === datum);
  const vorschlag = ergometerVorschlag(eintraege, heute);
  // Eine Kennung je neuem Formular: Ein Doppeltipp ergibt nur einen Eintrag.
  const [neueKennung, setNeueKennung] = useState(neueId);
  const [entwurf, setEntwurf] = useState<Formular>();
  const [runde, setRunde] = useState(0);
  const [problem, setProblem] = useState<{ minuten?: string; puls?: string }>({});
  const lesbarRef = useRef({ minuten: true, puls: true });
  const karteRef = useRef<HTMLElement>(null);
  // Gerade gespeichert, aber noch nicht aus der Datenbank zurück: Bis dahin kein zweites „Erledigt“.
  const [wartetAuf, setWartetAuf] = useState<string>();
  const wartet = wartetAuf !== undefined && !eintraege.some((eintrag) => eintrag.id === wartetAuf);

  const leer: Formular = { id: neueKennung, minuten: vorschlag.minuten, puls: undefined };
  const formular = entwurf ?? (amTag.length === 0 ? leer : undefined);
  const bisher = formular && eintraege.find(({ id }) => id === formular.id);

  const zuruecksetzen = () => {
    setEntwurf(undefined);
    setProblem({});
    setRunde((nr) => nr + 1);
    lesbarRef.current = { minuten: true, puls: true };
  };
  const bearbeiten = (eintrag: Ergometer) => {
    zuruecksetzen();
    setEntwurf({ id: eintrag.id, minuten: eintrag.minuten, puls: eintrag.puls });
  };
  const waehlen = (neu: Tag, id?: string) => {
    zuruecksetzen();
    setGewaehlt(neu === heute ? undefined : neu);
    const eintrag = eintraege.find((e) => (id === undefined ? e.datum === neu : e.id === id));
    if (eintrag) setEntwurf({ id: eintrag.id, minuten: eintrag.minuten, puls: eintrag.puls });
    // Das Formular steht oben in der Karte, die Liste darunter.
    requestAnimationFrame(() => karteRef.current?.scrollIntoView({ block: 'start' }));
  };

  const sichern = async () => {
    if (!formular || !lesbarRef.current.minuten || !lesbarRef.current.puls) return;
    const { id, minuten, puls } = formular;
    const fehlt = {
      ...(minuten === undefined || minuten < 1 ? { minuten: 'Bitte die Minuten eintragen.' } : {}),
      ...(puls !== undefined && puls < PULS_MIN ? { puls: `Bitte ${PULS_MIN} bis ${PULS_MAX} oder leer lassen.` } : {}),
    };
    setProblem(fehlt);
    if (minuten === undefined || Object.keys(fehlt).length > 0) return;
    const neu: Ergometer = { id, datum, minuten, ...(puls === undefined ? {} : { puls }) };
    if (!(await speichern(() => ergometerSpeichern(db, neu)))) return;
    if (!bisher) setWartetAuf(id);
    zuruecksetzen();
    setNeueKennung(neueId());
    if (bisher) {
      melden('info', 'Ergometer geändert.', { name: 'Rückgängig', ausfuehren: () => void speichern(() => ergometerSpeichern(db, bisher)) });
    }
  };
  const loeschen = async () => {
    if (!bisher || !(await speichern(() => ergometerLoeschen(db, bisher.id)))) return;
    setWartetAuf(undefined);
    zuruecksetzen();
    setNeueKennung(neueId());
    melden('info', 'Ergometer gelöscht.', { name: 'Rückgängig', ausfuehren: () => void speichern(() => ergometerSpeichern(db, bisher)) });
  };

  const andererTag = datum !== heute;
  return (
    <section class="karte tagebuch" aria-label="Ergometer" ref={karteRef}>
      <h2>Ergometer</h2>
      {andererTag && <p class="leise">{tagAusgeschrieben(datum)}</p>}
      {formular ? (
        <>
          <div class="paar" key={`${formular.id}-${datum}-${runde}`}>
            <Zahlenfeld
              name="Minuten" ganz max={ERGOMETER_MAX_MIN} wert={formular.minuten} problem={problem.minuten}
              onGueltig={(gueltig) => { lesbarRef.current.minuten = gueltig; }}
              onWert={(minuten) => {
                setProblem({});
                setEntwurf({ ...formular, minuten });
              }}
            />
            <Zahlenfeld
              name="Puls (freiwillig)" ganz leerErlaubt max={PULS_MAX} wert={formular.puls} problem={problem.puls}
              onGueltig={(gueltig) => { lesbarRef.current.puls = gueltig; }}
              onWert={(puls) => {
                setProblem({});
                setEntwurf({ ...formular, puls });
              }}
            />
          </div>
          {!bisher && !andererTag && vorschlag.erhoehenAuf !== undefined && formular.minuten !== vorschlag.erhoehenAuf && (
            <div class="eintrag">
              <p class="leise">Du kannst auf {vorschlag.erhoehenAuf} Minuten erhöhen.</p>
              <button
                type="button" class="textknopf"
                onClick={() => {
                  // Die Felder entstehen neu, also gilt auch ein vorher geleertes wieder als lesbar.
                  lesbarRef.current = { minuten: true, puls: true };
                  setProblem({});
                  setRunde((nr) => nr + 1);
                  setEntwurf({ ...formular, minuten: vorschlag.erhoehenAuf });
                }}
              >
                {vorschlag.erhoehenAuf} nehmen
              </button>
            </div>
          )}
          <div class="knopfreihe">
            <button type="button" class="knopf" disabled={wartet} onClick={() => void sichern()}>{bisher ? 'Speichern' : 'Erledigt'}</button>
            {bisher && <button type="button" class="knopf zweit" onClick={() => void loeschen()}>Löschen</button>}
            {(bisher || andererTag) && (
              <button type="button" class="knopf zweit" onClick={() => { zuruecksetzen(); setGewaehlt(undefined); }}>Zurück</button>
            )}
          </div>
        </>
      ) : (
        <>
          {amTag.map((eintrag) => (
            <div class="eintrag" key={eintrag.id}>
              <p>Erledigt: <strong>{text(eintrag)}</strong></p>
              <button type="button" class="textknopf" onClick={() => bearbeiten(eintrag)}>Ändern</button>
            </div>
          ))}
          {andererTag && (
            <button type="button" class="knopf zweit breit" onClick={() => { zuruecksetzen(); setGewaehlt(undefined); }}>Zurück</button>
          )}
        </>
      )}
      <Tageswahl
        heute={heute} datum={datum} onWahl={waehlen}
        eintraege={[...eintraege].sort((a, b) => b.datum.localeCompare(a.datum)).map((eintrag) => ({
          schluessel: eintrag.id, datum: eintrag.datum,
          text: `${wochentagKurz(wochentag(eintrag.datum))} ${tagKurz(eintrag.datum)} · ${text(eintrag)}`,
        }))}
      />
    </section>
  );
}
