import type { PlanTag, Uebung, Ziel } from '../regeln/typen.ts';

const PAUSE_SEK = 150;

type Kurzform = Pick<Uebung, 'id' | 'name' | 'lasttyp' | 'muskelgruppe'> &
  Partial<Pick<Uebung, 'tipp' | 'einseitig' | 'bandRolle'>>;

const UEBUNGEN: Kurzform[] = [
  { id: 'incline', name: 'Schrägbankdrücken KH', lasttyp: '2KH', muskelgruppe: 'Brust', tipp: 'Bank 30°' },
  { id: 'pullA', name: 'Klimmzüge mit Band, Obergriff breit', lasttyp: 'BAND', bandRolle: 'hilfe', muskelgruppe: 'Rücken', tipp: 'Knie oder Fuß ins Band' },
  { id: 'row1', name: 'Einarmiges KH-Rudern', lasttyp: '1KH', einseitig: true, muskelgruppe: 'Rücken', tipp: 'Hand und Knie auf der Bank' },
  { id: 'lateral', name: 'Seitheben KH', lasttyp: '2KH', muskelgruppe: 'Schultern' },
  { id: 'pushup', name: 'Liegestütze mit Griffen', lasttyp: 'KG', muskelgruppe: 'Brust', tipp: 'Ellbogen bis 90°, Füße erhöht' },
  { id: 'goblet', name: 'Goblet Squat', lasttyp: '1KH', muskelgruppe: 'Beine vorn', tipp: '3 Sek. runter' },
  { id: 'rdl', name: 'Rumänisches Kreuzheben', lasttyp: '2KH', muskelgruppe: 'Beine hinten' },
  { id: 'bulg', name: 'Bulgarische Kniebeuge', lasttyp: '2KH', einseitig: true, muskelgruppe: 'Beine vorn', tipp: 'Zu instabil: Ausfallschritt am Platz' },
  { id: 'hip', name: 'Hip Thrust', lasttyp: '1KH', muskelgruppe: 'Gesäß', tipp: 'Schultern auf der Bank' },
  { id: 'calf', name: 'Wadenheben einbeinig', lasttyp: '1KH', einseitig: true, muskelgruppe: 'Waden', tipp: 'Auf einer Stufe' },
  { id: 'flat', name: 'Flachbankdrücken KH', lasttyp: '2KH', muskelgruppe: 'Brust' },
  { id: 'pullB', name: 'Klimmzüge mit Band, Untergriff', lasttyp: 'BAND', bandRolle: 'hilfe', muskelgruppe: 'Rücken', tipp: 'Schulterbreit' },
  { id: 'row2', name: 'Rudern vorgebeugt, 2 KH', lasttyp: '2KH', muskelgruppe: 'Rücken', tipp: 'Brust auf der Schrägbank, 45°' },
  { id: 'fly', name: 'KH-Fliegende', lasttyp: '2KH', muskelgruppe: 'Brust', tipp: 'Ellbogen leicht gebeugt' },
  { id: 'rev', name: 'Reverse Fly KH', lasttyp: '2KH', muskelgruppe: 'Schultern', tipp: 'Brust auf der Schrägbank' },
  { id: 'ohp', name: 'Schulterdrücken KH', lasttyp: '2KH', muskelgruppe: 'Schultern', tipp: 'Bank 60°, bis Ohrhöhe' },
  { id: 'curl', name: 'Incline Curls KH', lasttyp: '2KH', muskelgruppe: 'Bizeps', tipp: 'Bank 60°' },
  { id: 'closepress', name: 'Enges KH-Drücken, Hammergriff', lasttyp: '2KH', muskelgruppe: 'Trizeps', tipp: 'Ellbogen nur bis 90°' },
  { id: 'pushdown', name: 'Pushdown mit Band', lasttyp: 'BAND', bandRolle: 'widerstand', muskelgruppe: 'Trizeps', tipp: 'Ellbogen höchstens bis 90°' },
  { id: 'legraise', name: 'Beinheben hängend', lasttyp: 'KG', muskelgruppe: 'Bauch', tipp: 'Zu schwer: Knie anziehen' },
  { id: 'crunch', name: 'Crunch, Schrägbank', lasttyp: 'KG', muskelgruppe: 'Bauch', tipp: 'Füße im Halter' },
];

const ziel = (uebungId: string, lo?: number, hi?: number): { uebungId: string; ziel: Ziel } => ({
  uebungId,
  ziel: lo === undefined || hi === undefined
    ? { saetze: 1, pauseSek: PAUSE_SEK }
    : { saetze: 2, lo, hi, pauseSek: PAUSE_SEK },
});

/** Bei jedem Aufruf neue Objekte, damit niemand die Vorlage verändert. */
export function startUebungen(): Uebung[] {
  return UEBUNGEN.map((uebung) => ({ einseitig: false, archiviert: false, ...uebung }));
}

export function startPlan(): PlanTag[] {
  return [
    {
      id: 'upper-a', name: 'Upper A', art: 'kraft', wochentage: [1],
      uebungen: [ziel('incline', 6, 8), ziel('pullA', 4, 8), ziel('row1', 8, 10), ziel('lateral', 10, 12), ziel('pushup')],
    },
    {
      id: 'lower', name: 'Lower', art: 'kraft', wochentage: [2],
      uebungen: [ziel('goblet', 8, 10), ziel('rdl', 8, 10), ziel('bulg', 8, 10), ziel('hip', 10, 12), ziel('calf', 12, 15)],
    },
    {
      id: 'upper-b', name: 'Upper B', art: 'kraft', wochentage: [4],
      uebungen: [ziel('flat', 6, 8), ziel('pullB', 4, 8), ziel('row2', 8, 10), ziel('fly', 10, 12), ziel('rev', 10, 12)],
    },
    {
      id: 'schulter-arme-core', name: 'Schulter, Arme, Core', art: 'kraft', wochentage: [6],
      uebungen: [
        ziel('ohp', 6, 8), ziel('lateral', 10, 12), ziel('curl', 8, 10), ziel('closepress', 8, 10),
        ziel('pushdown', 10, 12), ziel('legraise', 8, 12), ziel('crunch', 12, 15),
      ],
    },
    { id: 'ergometer', name: 'Ergometer', art: 'ergometer', wochentage: [3, 5], uebungen: [] },
    { id: 'pause', name: 'Pause', art: 'pause', wochentage: [7], uebungen: [] },
  ];
}
