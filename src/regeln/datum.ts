/** Lokaler Tag als YYYY-MM-DD. */
export type Tag = string;

const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MONATE = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

export function lokalerTag(zeitpunkt: Date): Tag {
  const jahr = String(zeitpunkt.getFullYear()).padStart(4, '0');
  const monat = String(zeitpunkt.getMonth() + 1).padStart(2, '0');
  const tag = String(zeitpunkt.getDate()).padStart(2, '0');
  return `${jahr}-${monat}-${tag}`;
}

function zerlegen(tag: Tag): { jahr: number; monat: number; tagImMonat: number } {
  const treffer = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tag);
  if (!treffer) throw new Error(`Kein gültiger Tag: ${tag}`);
  return { jahr: Number(treffer[1]), monat: Number(treffer[2]), tagImMonat: Number(treffer[3]) };
}

/** 1 = Montag … 7 = Sonntag */
export function wochentag(tag: Tag): number {
  const { jahr, monat, tagImMonat } = zerlegen(tag);
  // UTC, damit die Zeitumstellung keine Rolle spielt.
  return new Date(Date.UTC(jahr, monat - 1, tagImMonat)).getUTCDay() || 7;
}

/** Zum Beispiel „Montag, 4. Januar“. */
export function tagAusgeschrieben(tag: Tag): string {
  const { monat, tagImMonat } = zerlegen(tag);
  return `${WOCHENTAGE[wochentag(tag) - 1]}, ${tagImMonat}. ${MONATE[monat - 1]}`;
}
