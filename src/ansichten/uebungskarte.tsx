import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { melden, speichern } from '../bausteine/meldungen.tsx';
import type { useEntwurf } from '../bausteine/nutze-entwurf.ts';
import { SatzEingabe } from '../bausteine/satz-eingabe.tsx';
import { signalVorbereiten } from '../bausteine/signal.ts';
import {
  notizSetzen, pausenlaengeSetzen, satzAendern, satzEinfuegen, satzLoeschen, satzSpeichern, satzZuruecknehmen, ueberspringen, uebungTauschen,
} from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import {
  darfSatzLoeschen, fehlendesFeld, istErledigt, lastText, nochWasOffen, rirText, saetzeText, startHinweis, uebungDanach, uhrText, vorgabe, wdhVorgabe, type Eingabe, type Feld,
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

/** Rückt die Eingabe ins Bild, auch über den Pausentimer. */
const insBild = (element: Element | null | undefined) => element?.scrollIntoView({ block: 'nearest' });

export interface KartenDaten {
  training: Training;
  uebungen: Uebung[];
  baender: Band[];
  bestand: Bestand;
  zielRir: readonly [number, number];
  onBeenden: () => void;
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

function NeuerSatz({ training, eintrag, uebung, baender, bestand, zielRir, entwurf, letztes, nr }: Props & { nr: number }) {
  const [fehlt, setFehlt] = useState<Feld>();
  const ungueltigRef = useRef(new Set<Feld>());
  const kennung = `neu-${uebung.id}-${nr}`;
  const eingabe = vorgabe(eintrag, nr, entwurf.entwurf(uebung.id));
  const feldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Auch nach einer Fehlermeldung, die hat den Inhalt verschoben.
    if (fehlt === undefined) insBild(feldRef.current);
  }, [fehlt]);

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
    // Auch nach dem letzten Satz bleibt die Übung offen, weiter geht es mit „Nächste Übung“.
    entwurf.oeffnen(uebung.id);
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

type SatzProps = Pick<Props, 'training' | 'uebung' | 'baender' | 'bestand' | 'zielRir'> & { satz: Satz };

/** Antippen zum Ändern. Im laufenden Training und später beim Korrigieren. */
export function GespeicherterSatz(props: SatzProps) {
  const { training, uebung, baender, bestand, zielRir, satz } = props;
  const [neu, setNeu] = useState<Eingabe & { rir?: Rir }>();
  const [fehlt, setFehlt] = useState<Feld>();
  const ungueltigRef = useRef(new Set<Feld>());
  const kennung = `alt-${uebung.id}-${satz.nr}`;

  if (!neu) {
    const last = lastText(satz, baender);
    return (
      <button
        type="button" class="satz-alt" aria-label={`Satz ${satz.nr} ändern: ${saetzeText([satz], baender)}`}
        onClick={() => {
          const { kg, wdh, bandId, rir } = satz;
          ungueltigRef.current.clear();
          setNeu({ wdh, ...(kg === undefined ? {} : { kg }), ...(bandId === undefined ? {} : { bandId }), ...(rir === undefined ? {} : { rir }) });
        }}
      >
        <svg class="symbol haken" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
        <span>
          <strong>{last ? `${last} × ` : ''}{satz.wdh}{last ? '' : ' Wdh'}</strong>
          <span class="leise">Satz {satz.nr}{satz.rir === undefined ? '' : ` · RIR ${rirText(satz.rir)}`}</span>
        </span>
        <svg class="symbol stift" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20ZM14 6.5 17.5 10" /></svg>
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
        <button type="button" class="knopf zweit" disabled={!darfSatzLoeschen(training)} onClick={() => void loeschen()}>Löschen</button>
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

function VorschlagText({ eintrag, uebung, letztes, baender, erste }: Props) {
  const { vorschlag, ziel } = eintrag;
  if (!letztes || !vorschlag) {
    return (
      <details class="vorschlag" aria-label="Erstes Mal">
        <summary>
          <strong>{startHinweis(uebung, ziel)}</strong>
          <span class="textknopf">Mehr</span>
        </summary>
        <p>Das ist dein erstes Mal. Trag ein, was du geschafft hast.</p>
        <p>Dann tippst du auf die Zahl, wie viele Wdh noch gegangen wären. Das heißt RIR und speichert den Satz.</p>
        {erste && <p>{AUFWAERMEN}</p>}
      </details>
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

const AUFWAERMEN = 'Vorher 1 bis 2 leichte Aufwärmsätze, die trägst du nicht ein.';

const zielText = ({ saetze, lo, hi }: TrainingsUebung['ziel']) =>
  lo === undefined || hi === undefined ? `${saetze} × offen` : `${saetze} × ${lo}–${hi}`;

/** Nach dem letzten geplanten Satz. Der Nutzer entscheidet, wann es weitergeht. */
function Abschluss({ training, uebung, entwurf, onBeenden, onZusatz }: Props & { onZusatz: (() => void) | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const danach = uebungDanach(training, uebung.id);
  useEffect(() => {
    if (onZusatz) insBild(ref.current);
  }, [onZusatz]);
  return (
    <div ref={ref} class="abschluss">
      {onZusatz && <button type="button" class="knopf zweit" onClick={onZusatz}>+ Satz</button>}
      <button type="button" class={`knopf ${onZusatz ? '' : 'zweit'}`} onClick={() => (danach === undefined ? onBeenden() : entwurf.oeffnen(danach))}>
        {danach === undefined ? 'Training beenden' : 'Nächste Übung'}
      </button>
    </div>
  );
}

function Inhalt(props: Props): ComponentChildren {
  const { training, eintrag, uebung, erste, letztes, zielRir } = props;
  const { saetze, ziel, uebersprungen } = eintrag;
  // Gilt nur, bis der zusätzliche Satz gespeichert ist.
  const [zusatzNr, setZusatzNr] = useState<number>();
  const nr = saetze.length + 1;
  const geschafft = !uebersprungen && saetze.length >= ziel.saetze;
  const eingeben = !uebersprungen && (!geschafft || zusatzNr === nr);
  const zusatz = useCallback(() => setZusatzNr(nr), [nr]);
  return (
    <>
      {uebung.tipp && <p class="leise">{uebung.tipp}</p>}
      {uebung.einseitig && <p class="leise">Ein Eintrag für beide Seiten, die schwächere zählt.</p>}
      {uebung.notiz && <p class="notiz">{uebung.notiz}</p>}
      <VorschlagText {...props} />
      {erste && letztes && saetze.length === 0 && <p class="leise">{AUFWAERMEN}</p>}
      {saetze.length > 0 && (
        <ul class="satzliste" aria-label="Gespeicherte Sätze">
          {saetze.map((satz) => <li key={satz.zeit}><GespeicherterSatz {...props} satz={satz} /></li>)}
        </ul>
      )}
      {eingeben && <NeuerSatz key={nr} {...props} nr={nr} />}
      {eingeben && <p class="leise ziel-rir">Ziel: RIR {zielRir[0]} bis {zielRir[1]}</p>}
      {uebersprungen && (
        <button type="button" class="knopf zweit breit" onClick={() => void speichern(() => ueberspringen(db, training.id, uebung.id, false))}>
          Doch machen
        </button>
      )}
      {geschafft && <Abschluss {...props} onZusatz={eingeben ? undefined : zusatz} />}
      <Mehr {...props} />
    </>
  );
}

export function Uebungskarte(props: Props) {
  const { eintrag, uebung, offen, entwurf } = props;
  const { saetze, ziel, uebersprungen } = eintrag;
  const karteRef = useRef<HTMLElement>(null);
  const warOffenRef = useRef(offen);

  useEffect(() => {
    // Klappt eine andere Übung auf, soll sie oben im Bild stehen.
    if (offen && !warOffenRef.current) {
      karteRef.current?.scrollIntoView({ block: 'start' });
      insBild(karteRef.current?.querySelector('.satz-neu, .abschluss'));
    }
    warOffenRef.current = offen;
  }, [offen]);

  const stand = uebersprungen && saetze.length === 0 ? 'übersprungen'
    : istErledigt(eintrag) ? `✓ ${saetze.length} ${saetze.length === 1 ? 'Satz' : 'Sätze'}`
    : saetze.length > 0 ? `${saetze.length} von ${ziel.saetze}` : zielText(ziel);
  return (
    <section ref={karteRef} class="karte uebung" aria-label={uebung.name}>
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
