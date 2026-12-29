import { useState } from 'preact/hooks';
import { gewichtSchritt, rirText, type Eingabe, type Entwurf, type Feld } from '../regeln/ablauf.ts';
import { OHNE_BAND } from '../regeln/baender.ts';
import { HOECHSTE_EINGABE_WDH, HOECHSTES_HANDGEWICHT_KG } from '../regeln/konstanten.ts';
import type { Band, Bestand, Rir, Uebung } from '../regeln/typen.ts';
import { Zahlenfeld } from './zahlenfeld.tsx';

const RIRS: Rir[] = [0, 1, 2, 3, 4];

interface StepperProps {
  id: string;
  name: string;
  wert: number | undefined;
  max: number;
  ganz?: boolean;
  weniger: number | undefined;
  mehr: number | undefined;
  problem: string | undefined;
  onWert: (wert: number | undefined) => void;
  onGueltig: (gueltig: boolean) => void;
}

function Stepper({ id, name, wert, max, ganz = false, weniger, mehr, problem, onWert, onGueltig }: StepperProps) {
  // Nach −/+ soll nichts halb Getipptes stehen bleiben, darum beginnt das Feld neu.
  const [schritte, setSchritte] = useState(0);
  const springen = (neu: number | undefined) => {
    if (neu === undefined) return;
    setSchritte(schritte + 1);
    onGueltig(true);
    onWert(neu);
  };
  return (
    <div class="stepper breit">
      <button type="button" class="rund" aria-label={`${name} weniger`} disabled={weniger === undefined} onClick={() => springen(weniger)}>
        −
      </button>
      <Zahlenfeld key={schritte} id={id} name={name} wert={wert} max={max} ganz={ganz} leerErlaubt problem={problem} onWert={onWert} onGueltig={onGueltig} />
      <button type="button" class="rund" aria-label={`${name} mehr`} disabled={mehr === undefined} onClick={() => springen(mehr)}>
        +
      </button>
    </div>
  );
}

const PROBLEME: Record<Feld, string> = {
  kg: 'Trag zuerst dein Gewicht ein.',
  band: 'Wähl zuerst dein Band.',
  wdh: 'Trag zuerst deine Wdh ein.',
};

interface Props {
  /** Eindeutig auf der Seite, für die Beschriftung der Felder */
  kennung: string;
  uebung: Uebung;
  eingabe: Eingabe;
  /** Von hier aus springt −/+, solange das Gewicht leer ist */
  basisKg: number | undefined;
  bestand: Bestand;
  baender: Band[];
  fehlt: Feld | undefined;
  zielRir: readonly [number, number];
  gewaehlt?: Rir | undefined;
  frage: string;
  rirName: (rir: string) => string;
  onAendern: (werte: Omit<Entwurf, 'nr'>) => void;
  onGueltig: (feld: Feld, gueltig: boolean) => void;
  onRir: (rir: Rir) => void;
}

/** Gewicht oder Band, Wdh und die RIR-Knöpfe. Für neue Sätze und zum Korrigieren. */
export function SatzEingabe(props: Props) {
  const { kennung, uebung, eingabe, basisKg, bestand, baender, fehlt, zielRir, gewaehlt, frage, rirName } = props;
  const { lasttyp } = uebung;
  const { kg, wdh, bandId } = eingabe;
  const start = kg ?? (lasttyp === 'KG' ? 0 : basisKg);
  const schritt = (richtung: -1 | 1) => (start === undefined ? undefined : gewichtSchritt(bestand, lasttyp, start, richtung));
  const gewichtName = lasttyp === '2KH' ? 'kg je Hand' : lasttyp === 'KG' ? 'kg Zusatz (leer = ohne)' : 'kg';
  const auswahl = [
    ...baender
      .filter(({ id, archiviert }) => !archiviert || id === bandId)
      .sort((a, b) => a.staerke - b.staerke)
      .map(({ id, name }) => ({ id, name })),
    ...(uebung.bandRolle === 'widerstand' ? [] : [{ id: OHNE_BAND, name: 'ohne Band' }]),
  ];

  return (
    <>
      {lasttyp === 'BAND' ? (
        <div class="baenderwahl" role="group" aria-label="Band" id={`${kennung}-band`} tabIndex={-1}>
          {auswahl.map(({ id, name }) => (
            <button key={id} type="button" class="wahl" aria-pressed={id === bandId} onClick={() => props.onAendern({ bandId: id })}>
              {name}
            </button>
          ))}
          {baender.length === 0 && <a class="textknopf" href="#/baender">Bänder anlegen</a>}
          {fehlt === 'band' && <p class="fehlertext" role="alert">{PROBLEME.band}</p>}
        </div>
      ) : (
        <Stepper
          id={`${kennung}-kg`} name={gewichtName} wert={kg} max={HOECHSTES_HANDGEWICHT_KG}
          weniger={schritt(-1)} mehr={schritt(1)} problem={fehlt === 'kg' ? PROBLEME.kg : undefined}
          onWert={(neu) => props.onAendern({ kg: neu === undefined || neu === 0 ? null : neu })}
          onGueltig={(gueltig) => props.onGueltig('kg', gueltig)}
        />
      )}
      <Stepper
        id={`${kennung}-wdh`} name="Wdh" ganz wert={wdh} max={HOECHSTE_EINGABE_WDH}
        weniger={wdh !== undefined && wdh > 1 ? wdh - 1 : undefined}
        mehr={(wdh ?? 0) < HOECHSTE_EINGABE_WDH ? (wdh ?? 0) + 1 : undefined}
        problem={fehlt === 'wdh' ? PROBLEME.wdh : undefined}
        onWert={(neu) => props.onAendern({ wdh: neu ?? null })}
        onGueltig={(gueltig) => props.onGueltig('wdh', gueltig)}
      />
      <div class="rir" role="group" aria-label="RIR">
        <p id={`${kennung}-rir`}>{frage}</p>
        <div class="rir-knoepfe">
          {RIRS.map((rir) => (
            <button
              key={rir} type="button" class={`rir-knopf ${rir >= zielRir[0] && rir <= zielRir[1] ? 'ziel' : ''}`}
              aria-label={rirName(rirText(rir))} aria-pressed={gewaehlt === undefined ? undefined : gewaehlt === rir}
              onClick={() => props.onRir(rir)}
            >
              {rirText(rir)}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
