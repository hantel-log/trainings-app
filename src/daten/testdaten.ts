// Nur für Tests. Alle Werte sind erfunden.
import { plusTage } from '../regeln/datum.ts';
import { vorschlag } from '../regeln/progression.ts';
import type { Band, Bestand, Rir, Satz, Training, Uebung, Vorschlag, Ziel } from '../regeln/typen.ts';
import { verlaufFuer } from '../regeln/verlauf.ts';
import { startPlan, startUebungen } from '../startdaten/startplan.ts';
import { startEinstellungen, type Daten } from './modell.ts';

export const BAENDER: Band[] = [
  { id: 'b-1', name: 'Rot', staerke: 1, archiviert: false },
  { id: 'b-2', name: 'Blau', staerke: 2, archiviert: false },
  { id: 'b-3', name: 'Grün', staerke: 3, archiviert: false },
];
export const BESTAND: Bestand = { stangeKg: 3, scheiben: [{ kg: 0.75, anzahl: 4 }, { kg: 1.5, anzahl: 8 }, { kg: 3, anzahl: 12 }] };

interface Fall {
  name: string;
  uebungId: string;
  /** Tage Abstand zum vorigen Training und Sätze. Last: kg oder Bandname, ohne Angabe wird der Vorschlag befolgt. */
  schritte: [abstand: number, saetze: string, last?: number | string][];
  /** Tage bis „heute“ */
  heute: number;
  regel: Vorschlag['regel'];
}

/** Je ein Verlauf für alles, was sich die Regeln merken müssen. */
export const FAELLE: Fall[] = [
  { name: 'Rückweg nach langer Pause, Zwischenstufe', uebungId: 'incline', schritte: [[0, '8@1 8@1', 21], [30, '10@1 10@1']], heute: 4, regel: 'R2' },
  { name: 'Rückweg nach kurzer Pause, noch nicht genug', uebungId: 'flat', schritte: [[0, '8@1 8@1', 21], [15, '8@1 8@1']], heute: 4, regel: 'R7' },
  { name: 'zweite Pause auf dem Rückweg', uebungId: 'ohp', schritte: [[0, '8@1 8@1', 21], [15, '8@1 7@1']], heute: 16, regel: 'R1' },
  { name: 'Rückkehr nach Entlastung', uebungId: 'rdl', schritte: [[0, '9@1 9@1', 21], [3, '9@1 9@1'], [3, '9@1 9@1', 21], [3, '9@1 9@1', 21], [3, '8@3 8@3']], heute: 3, regel: 'R2' },
  { name: 'von ohne Band zurück', uebungId: 'pullA', schritte: [[0, '2@0 2@0', 'ohne'], [3, '2@0 2@0', 'ohne']], heute: 3, regel: 'B5' },
  { name: 'ohne Band geschafft', uebungId: 'pullB', schritte: [[0, '8@1 8@1', 'b-1'], [3, '8@1 8@1']], heute: 3, regel: 'B6' },
  { name: 'zweites Band leichter', uebungId: 'pushdown', schritte: [[0, '12@1 12@1', 'b-2/b-1']], heute: 3, regel: 'B3' },
  { name: 'Körpergewicht nach Pause', uebungId: 'legraise', schritte: [[0, '12@1 10@1', 0], [15, '10@1 8@1', 0]], heute: 15, regel: 'K1' },
  { name: 'fehlendes RIR', uebungId: 'curl', schritte: [[0, '9 8', 12]], heute: 3, regel: 'R7' },
];

const START = '2027-01-01';
const zielVon = (uebungId: string): Ziel =>
  startPlan().flatMap((tag) => tag.uebungen).find((u) => u.uebungId === uebungId)!.ziel;
const uebungVon = (daten: Daten, id: string): Uebung => daten.uebungen.find((u) => u.id === id)!;

function vorschlagAm(daten: Daten, uebungId: string, heute: string): Vorschlag {
  const { stangeKg, scheiben } = daten.einstellungen[0]!;
  return vorschlag({
    uebung: uebungVon(daten, uebungId), ziel: zielVon(uebungId), verlauf: verlaufFuer(daten.trainings, uebungId),
    bestand: { scheiben, ...(stangeKg === undefined ? {} : { stangeKg }) }, baender: daten.baender, heute,
  });
}

function saetzeBauen(text: string, last: number | string | undefined, v: Vorschlag, zeit: string): Satz[] {
  return text.split(' ').map((teil, i) => {
    const [wdh, rir] = teil.split('@');
    const bandId = typeof last === 'string' ? (last.split('/')[i] ?? last) : last === undefined ? v.bandId : undefined;
    const kg = typeof last === 'number' ? last || undefined : last === undefined ? v.kg : undefined;
    return {
      nr: i + 1, wdh: Number(wdh), zeit,
      ...(rir === undefined ? {} : { rir: Number(rir) as Rir }),
      ...(kg === undefined ? {} : { kg }), ...(bandId === undefined ? {} : { bandId }),
    };
  });
}

/** Ein voller Datenbestand mit allen Tabellen. Jeder Vorschlag wird gespeichert wie im Training. */
export function volleDaten(): Daten {
  const daten: Daten = {
    uebungen: startUebungen().map((u) => (u.id === 'crunch' ? { ...u, archiviert: true, notiz: 'Zeile 1\nÄ „ß“ <b>' } : u)),
    planTage: startPlan().map((t) => ({ ...t, uebungen: t.uebungen.filter((u) => u.uebungId !== 'crunch') })),
    trainings: [],
    ergometer: [{ id: 'e-1', datum: '2027-01-06', minuten: 31, puls: 99 }, { id: 'e-2', datum: '2027-01-08', minuten: 32 }],
    gewichte: [{ datum: '2027-01-01', kg: 55.5 }, { datum: '2027-01-02', kg: 55.25 }],
    baender: [...BAENDER, { id: 'b-4', name: 'Alt', staerke: 4, archiviert: true }],
    einstellungen: [{ ...startEinstellungen(), ...BESTAND, design: 'dunkel', letztesBackup: '2027-01-02T10:00:00.000Z' }],
  };
  for (const { uebungId, schritte } of FAELLE) {
    let datum = START;
    for (const [abstand, text, last] of schritte) {
      datum = plusTage(datum, abstand);
      const v = vorschlagAm(daten, uebungId, datum);
      const beginn = `${datum}T17:00:00.000Z`;
      daten.trainings.push({
        id: `t-${uebungId}-${datum}`, datum, planTagId: 'upper-a', status: 'fertig', beginn, ende: `${datum}T18:00:00.000Z`,
        uebungen: [{ uebungId, ziel: zielVon(uebungId), vorschlag: v, saetze: saetzeBauen(text, last, v, beginn) }],
      } satisfies Training);
    }
  }
  // Ein laufendes Training zählt nicht zum Verlauf, muss aber genauso gesichert werden.
  daten.trainings.push({
    id: 't-laufend', datum: '2027-03-20', planTagId: 'upper-a', status: 'laufend',
    beginn: '2027-03-20T17:00:00.000Z', pauseEnde: '2027-03-20T17:12:30.000Z',
    uebungen: [
      { uebungId: 'incline', ziel: zielVon('incline'), saetze: [{ nr: 1, kg: 21, wdh: 7, rir: 4, zeit: '2027-03-20T17:10:00.000Z' }] },
      { uebungId: 'lateral', ziel: zielVon('lateral'), saetze: [], uebersprungen: true },
    ],
  });
  return daten;
}

/** Die Vorschläge aller Fälle für ihr jeweiliges „heute“. */
export function alleVorschlaege(daten: Daten): Record<string, Vorschlag> {
  return Object.fromEntries(FAELLE.map(({ name, uebungId, schritte, heute }) => {
    const letztes = schritte.reduce((tag, [abstand]) => plusTage(tag, abstand), START);
    return [name, vorschlagAm(daten, uebungId, plusTage(letztes, heute))];
  }));
}
