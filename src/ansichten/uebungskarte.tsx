import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { melden, speichern } from '../bausteine/meldungen.tsx';
import type { useEntwurf } from '../bausteine/nutze-entwurf.ts';
import { SatzEingabe } from '../bausteine/satz-eingabe.tsx';
import { signalVorbereiten } from '../bausteine/signal.ts';
import {
  notizSetzen, pausenlaengeSetzen, satzAendern, satzEinfuegen, satzLoeschen, satzSpeichern, satzZuruecknehmen, ueberspringen, uebungTauschen,
} from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import {
  fehlendesFeld, istErledigt, lastText, nochWasOffen, rirText, saetzeText, startHinweis, uhrText, vorgabe, wdhVorgabe, type Eingabe, type Feld,
} from '../regeln/ablauf.ts';
import { tagKurz } from '../regeln/datum.ts';
import { HOECHSTE_PAUSE_SEK, PAUSEN_SCHRITT_SEK } from '../regeln/konstanten.ts';
import type { Band, Bestand, Rir, Satz, Training, TrainingsUebung, Uebung, VerlaufEintrag } from '../regeln/typen.ts';

/** So lange nach einem gespeicherten Satz tut ein weiterer Tipp auf RIR nichts. */
const DOPPELTIPP_MS = 700;
let gesperrtBis = 0;

/**
 * Nach dem Speichern rutscht der Inhalt weiter. Ein zweiter schneller Tipp träfe dann etwas anderes,
 * darum schluckt die ganze Ansicht ihn.
 */
export function doppeltippSchlucken(ereignis: Event): void {
  if (Date.now() >= gesperrtBis) return;
  ereignis.preventDefault();
  ereignis.stopPropagation();
}

/** Rückt die RIR-Knöpfe ins Bild, auch über den Pausentimer. Beim ersten Mal soll man zuerst die Anleitung lesen. */
const insBild = (element: Element | null | undefined) => element?.scrollIntoView({ block: 'nearest' });

export interface KartenDaten {
  training: Training;
  uebungen: Uebung[];
  baender: Band[];
  bestand: Bestand;
  zielRir: readonly [number, number];
  /** Noch nie ein Satz gespeichert: Dann wird RIR ausführlich erklärt. */
  neuling: boolean;
  entwurf: ReturnType<typeof useEntwurf>;
}

interface Props extends KartenDaten {
  eintrag: TrainingsUebung;
  uebung: Uebung;
  letztes: VerlaufEintrag | undefined;
  offen: boolean;
  erste: boolean;
}

const felderZeigen = (kennung: string, feld: Feld) => {
  const ziel = document.getElementById(`${kennung}-${feld}`);
  ziel?.focus();
  ziel?.scrollIntoView({ block: 'center' });
};

function NeuerSatz({ training, eintrag, uebung, baender, bestand, zielRir, entwurf, letztes, neuling, nr }: Props & { nr: number }) {
  const [fehlt, setFehlt] = useState<Feld>();
  const ungueltigRef = useRef(new Set<Feld>());
  const kennung = `neu-${uebung.id}-${nr}`;
  const eingabe = vorgabe(eintrag, nr, entwurf.entwurf(uebung.id));
  const feldRef = useRef<HTMLDivElement>(null);

  const fehltetRef = useRef(false);

  useEffect(() => {
    // Auch nach einer Fehlermeldung, die hat den Inhalt verschoben.
    if (fehlt === undefined && (!neuling || fehltetRef.current)) insBild(feldRef.current);
    fehltetRef.current = fehlt !== undefined;
  }, [neuling, fehlt]);

  const sichern = async (rir: Rir) => {
    const jetzt = Date.now();
    if (jetzt < gesperrtBis) return;
    const [ungueltig] = ungueltigRef.current;
    const feld = ungueltig ?? fehlendesFeld(uebung, eingabe, baender.filter(({ archiviert }) => !archiviert).length);
    if (feld !== undefined || eingabe.wdh === undefined) {
      setFehlt(ungueltig ? undefined : feld);
      felderZeigen(kennung, feld ?? 'wdh');
      return;
    }
    gesperrtBis = jetzt + DOPPELTIPP_MS;
    signalVorbereiten();
    const zeit = new Date(jetzt).toISOString();
    const pauseEnde = new Date(jetzt + eintrag.ziel.pauseSek * 1000).toISOString();
    let ergebnis: Awaited<ReturnType<typeof satzSpeichern>>;
    const geklappt = await speichern(async () => {
      ergebnis = await satzSpeichern(db, training.id, uebung.id, {
        ...eingabe, wdh: eingabe.wdh ?? 0, nr, rir, zeit, ...(nochWasOffen(training, uebung.id) ? { pauseEnde } : {}),
      });
    });
    if (!geklappt) {
      gesperrtBis = 0;
      return;
    }
    if (!ergebnis) return;
    const { pauseDavor } = ergebnis;
    entwurf.verwerfen(uebung.id);
    // Fertig mit der Übung: Die nächste offene klappt von selbst auf.
    entwurf.oeffnen(nr < eintrag.ziel.saetze ? uebung.id : undefined);
    melden('info', `Satz ${nr} gespeichert.`, {
      name: 'Rückgängig',
      ausfuehren: () => {
        void speichern(async () => {
          await satzZuruecknehmen(db, training.id, uebung.id, zeit, pauseDavor);
          entwurf.einstellen(uebung.id, nr, {
            kg: eingabe.kg ?? null, wdh: eingabe.wdh ?? null, ...(eingabe.bandId === undefined ? {} : { bandId: eingabe.bandId }),
          });
          entwurf.oeffnen(uebung.id);
        });
      },
    });
  };

  return (
    <div ref={feldRef} class="satz-neu" role="group" aria-label={`Satz ${nr}`}>
      <h3>Satz {nr}</h3>
      <SatzEingabe
        kennung={kennung} uebung={uebung} eingabe={eingabe} bestand={bestand} baender={baender} fehlt={fehlt} zielRir={zielRir}
        basisKg={letztes?.saetze[0]?.kg} frage="Wie viele wären noch gegangen?"
        rirName={(rir) => `Satz ${nr} speichern mit RIR ${rir}`}
        onAendern={(werte) => {
          setFehlt(undefined);
          entwurf.einstellen(uebung.id, nr, werte);
        }}
        onGueltig={(feld, gueltig) => {
          if (gueltig) ungueltigRef.current.delete(feld);
          else ungueltigRef.current.add(feld);
        }}
        onRir={(rir) => void sichern(rir)}
      />
    </div>
  );
}

function GespeicherterSatz(props: Props & { satz: Satz }) {
  const { training, uebung, baender, bestand, zielRir, satz } = props;
  const [neu, setNeu] = useState<Eingabe & { rir?: Rir }>();
  const [fehlt, setFehlt] = useState<Feld>();
  const ungueltigRef = useRef(new Set<Feld>());
  const kennung = `alt-${uebung.id}-${satz.nr}`;

  if (!neu) {
    const last = lastText(satz, baender);
    return (
      <button
        type="button" class="satz-alt" aria-label={`Satz ${satz.nr} ändern`}
        onClick={() => {
          const { kg, wdh, bandId, rir } = satz;
          ungueltigRef.current.clear();
          setNeu({ wdh, ...(kg === undefined ? {} : { kg }), ...(bandId === undefined ? {} : { bandId }), ...(rir === undefined ? {} : { rir }) });
        }}
      >
        <span class="leise">Satz {satz.nr}</span>
        <strong>{last ? `${last} × ` : ''}{satz.wdh}{last ? '' : ' Wdh'}</strong>
        <span class="leise">{satz.rir === undefined ? '' : `RIR ${rirText(satz.rir)}`}</span>
      </button>
    );
  }
  const sichern = async () => {
    const [ungueltig] = ungueltigRef.current;
    const feld = ungueltig ?? fehlendesFeld(uebung, neu, baender.filter(({ archiviert }) => !archiviert).length);
    if (feld !== undefined || neu.wdh === undefined) {
      setFehlt(ungueltig ? undefined : feld);
      felderZeigen(kennung, feld ?? 'wdh');
      return;
    }
    const wdh = neu.wdh;
    if (await speichern(() => satzAendern(db, training.id, uebung.id, { ...neu, wdh, nr: satz.nr, zeit: satz.zeit }))) setNeu(undefined);
  };
  const loeschen = async () => {
    if (!(await speichern(() => satzLoeschen(db, training.id, uebung.id, satz.nr)))) return;
    setNeu(undefined);
    melden('info', `Satz ${satz.nr} gelöscht.`, {
      name: 'Rückgängig', ausfuehren: () => void speichern(() => satzEinfuegen(db, training.id, uebung.id, satz)),
    });
  };
  return (
    <div class="satz-neu" role="group" aria-label={`Satz ${satz.nr} ändern`}>
      <h3>Satz {satz.nr} ändern</h3>
      <SatzEingabe
        kennung={kennung} uebung={uebung} eingabe={neu} bestand={bestand} baender={baender} fehlt={fehlt} zielRir={zielRir}
        basisKg={satz.kg} gewaehlt={neu.rir} frage="Wie viele wären noch gegangen?" rirName={(rir) => `RIR ${rir}`}
        onAendern={({ kg, wdh, bandId }) => {
          setFehlt(undefined);
          setNeu((bisher) => {
            const naechste = { ...bisher };
            if (kg === null) delete naechste.kg;
            else if (kg !== undefined) naechste.kg = kg;
            if (wdh === null) delete naechste.wdh;
            else if (wdh !== undefined) naechste.wdh = wdh;
            if (bandId !== undefined) naechste.bandId = bandId;
            return naechste;
          });
        }}
        onGueltig={(feld, gueltig) => {
          if (gueltig) ungueltigRef.current.delete(feld);
          else ungueltigRef.current.add(feld);
        }}
        onRir={(rir) => setNeu({ ...neu, rir })}
      />
      <div class="knopfreihe">
        <button type="button" class="knopf" onClick={() => void sichern()}>Speichern</button>
        <button type="button" class="knopf zweit" onClick={() => void loeschen()}>Löschen</button>
        <button type="button" class="knopf zweit" onClick={() => setNeu(undefined)}>Zurück</button>
      </div>
    </div>
  );
}

function Mehr({ training, eintrag, uebung, uebungen, entwurf }: Props) {
  const [tauschen, setTauschen] = useState(false);
  const [notiz, setNotiz] = useState(uebung.notiz ?? '');
  const { pauseSek } = eintrag.ziel;
  const pause = (neu: number) => void speichern(() => pausenlaengeSetzen(db, training.id, uebung.id, neu));
  const moeglich = uebungen
    .filter(({ id, archiviert }) => !archiviert && !training.uebungen.some((u) => u.uebungId === id))
    .sort((a, b) => Number(b.muskelgruppe === uebung.muskelgruppe) - Number(a.muskelgruppe === uebung.muskelgruppe) || a.name.localeCompare(b.name, 'de'));

  return (
    <details class="mehr">
      <summary>Notiz, Pause, tauschen</summary>
      <label class="notizfeld">
        Notiz, erscheint jedes Mal
        <textarea
          rows={2} value={notiz}
          onInput={(ereignis) => {
            const text = ereignis.currentTarget.value;
            setNotiz(text);
            void speichern(() => notizSetzen(db, uebung.id, text));
          }}
        />
      </label>
      <div class="scheibe">
        <span>Pause {uhrText(pauseSek)}</span>
        <button type="button" class="rund" aria-label="Pause kürzer" disabled={pauseSek <= PAUSEN_SCHRITT_SEK} onClick={() => pause(pauseSek - PAUSEN_SCHRITT_SEK)}>−</button>
        <button type="button" class="rund" aria-label="Pause länger" disabled={pauseSek >= HOECHSTE_PAUSE_SEK} onClick={() => pause(pauseSek + PAUSEN_SCHRITT_SEK)}>+</button>
      </div>
      <div class="knopfreihe">
        <button type="button" class="knopf zweit" aria-expanded={tauschen} onClick={() => setTauschen(!tauschen)}>Heute tauschen</button>
        {!istErledigt(eintrag) && (
          <button
            type="button" class="knopf zweit"
            onClick={() => void speichern(() => ueberspringen(db, training.id, uebung.id, true)).then((ok) => {
              if (!ok) return;
              entwurf.oeffnen(undefined);
              melden('info', `${uebung.name} übersprungen.`, {
                name: 'Rückgängig', ausfuehren: () => void speichern(() => ueberspringen(db, training.id, uebung.id, false)),
              });
            })}
          >
            Überspringen
          </button>
        )}
      </div>
      {tauschen && (
        <ul class="zeilen" aria-label="Tauschen gegen">
          {moeglich.map(({ id, name, muskelgruppe }) => (
            <li key={id}>
              <button
                type="button" class="tauschziel"
                onClick={() => void speichern(() => uebungTauschen(db, training.id, uebung.id, id)).then((ok) => ok && entwurf.oeffnen(id))}
              >
                {name} <span class="leise">{muskelgruppe}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function VorschlagText({ eintrag, uebung, letztes, baender, neuling }: Props) {
  const { vorschlag, ziel } = eintrag;
  if (!letztes || !vorschlag) {
    return (
      <div class="vorschlag" role="note" aria-label="Erstes Mal">
        <strong>Zum ersten Mal</strong>
        <p>{startHinweis(uebung, ziel)}</p>
        {neuling && (
          <p class="leise">
            Trag ein, was du geschafft hast. Dann tippst du auf die Zahl, wie viele Wdh noch gegangen wären. Das heißt RIR und speichert den Satz.
          </p>
        )}
      </div>
    );
  }
  const wdh = wdhVorgabe(vorschlag.wdh);
  return (
    <div class="vorschlag">
      <p class="leise">Letztes Mal ({tagKurz(letztes.datum)}): {saetzeText(letztes.saetze, baender)}</p>
      <details>
        <summary>
          <strong>Heute: {vorschlag.anweisung}{wdh && `, ${wdh}`}</strong>
          <span class="textknopf">Warum?</span>
        </summary>
        <p>{vorschlag.begruendung}</p>
        {vorschlag.hinweis && <p>{vorschlag.hinweis}</p>}
      </details>
    </div>
  );
}

const zielText = ({ saetze, lo, hi }: TrainingsUebung['ziel']) =>
  lo === undefined || hi === undefined ? `${saetze} × offen` : `${saetze} × ${lo}–${hi}`;

function Inhalt(props: Props): ComponentChildren {
  const { training, eintrag, uebung, erste, zielRir } = props;
  const { saetze, ziel, uebersprungen } = eintrag;
  // Gilt nur, bis der zusätzliche Satz gespeichert ist.
  const [zusatzNr, setZusatzNr] = useState<number>();
  const nr = saetze.length + 1;
  const eingeben = !uebersprungen && (saetze.length < ziel.saetze || zusatzNr === nr);
  return (
    <>
      {uebung.tipp && <p class="leise">{uebung.tipp}</p>}
      {uebung.einseitig && <p class="leise">Ein Eintrag für beide Seiten, die schwächere zählt.</p>}
      {uebung.notiz && <p class="notiz">{uebung.notiz}</p>}
      <VorschlagText {...props} />
      {erste && saetze.length === 0 && <p class="leise">Vorher 1 bis 2 leichte Aufwärmsätze, die trägst du nicht ein.</p>}
      {saetze.map((satz) => <GespeicherterSatz key={satz.zeit} {...props} satz={satz} />)}
      {eingeben && <NeuerSatz key={nr} {...props} nr={nr} />}
      {eingeben && <p class="leise ziel-rir">Ziel: RIR {zielRir[0]} bis {zielRir[1]}</p>}
      {uebersprungen && (
        <button type="button" class="knopf zweit breit" onClick={() => void speichern(() => ueberspringen(db, training.id, uebung.id, false))}>
          Doch machen
        </button>
      )}
      {!uebersprungen && !eingeben && (
        <button type="button" class="knopf zweit breit" onClick={() => setZusatzNr(nr)}>+ Satz</button>
      )}
      <Mehr {...props} />
    </>
  );
}

export function Uebungskarte(props: Props) {
  const { eintrag, uebung, offen, entwurf, neuling } = props;
  const { saetze, ziel, uebersprungen } = eintrag;
  const karteRef = useRef<HTMLElement>(null);
  const warOffenRef = useRef(offen);

  useEffect(() => {
    // Klappt eine andere Übung auf, soll sie oben im Bild stehen.
    if (offen && !warOffenRef.current) {
      karteRef.current?.scrollIntoView({ block: 'start' });
      if (!neuling) insBild(karteRef.current?.querySelector('.satz-neu'));
    }
    warOffenRef.current = offen;
  }, [offen, neuling]);

  const stand = uebersprungen && saetze.length === 0 ? 'übersprungen'
    : istErledigt(eintrag) ? `✓ ${saetze.length} ${saetze.length === 1 ? 'Satz' : 'Sätze'}`
    : saetze.length > 0 ? `${saetze.length} von ${ziel.saetze}` : zielText(ziel);
  return (
    <section ref={karteRef} class={`karte uebung ${offen ? 'heute' : ''}`} aria-label={uebung.name}>
      <h2>
        <button type="button" class="uebungskopf" aria-expanded={offen} onClick={() => entwurf.oeffnen(uebung.id)}>
          <span>{uebung.name}</span>
          <span class="stand">{offen && !istErledigt(eintrag) ? zielText(ziel) : stand}</span>
        </button>
      </h2>
      {offen && <Inhalt {...props} />}
    </section>
  );
}
