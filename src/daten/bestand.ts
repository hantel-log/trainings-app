import type { Band } from '../regeln/typen.ts';
import type { Datenbank } from './datenbank.ts';
import { neueId } from './id.ts';
import type { Design, Einstellungen } from './modell.ts';

export const HOECHSTE_ANZAHL = 99;

/** Liest und schreibt in einem Zug, damit zwei Fenster sich nichts überschreiben. */
export async function einstellungenAendern(
  db: Datenbank,
  aendern: (bisher: Einstellungen) => Einstellungen,
): Promise<void> {
  await db.transaction('rw', db.einstellungen, async () => {
    const bisher = await db.einstellungen.get('app');
    if (!bisher) throw new Error('Einstellungen fehlen');
    await db.einstellungen.put(aendern(bisher));
  });
}

export const signalSetzen = (db: Datenbank, neu: Partial<Pick<Einstellungen, 'ton' | 'vibration'>>): Promise<void> =>
  einstellungenAendern(db, (bisher) => ({ ...bisher, ...neu }));

export const designSetzen = (db: Datenbank, design: Design): Promise<void> =>
  einstellungenAendern(db, (bisher) => ({ ...bisher, design }));

export const stangeSetzen = (db: Datenbank, kg: number | undefined): Promise<void> =>
  einstellungenAendern(db, (bisher) => {
    const neu = { ...bisher, stangeKg: kg };
    if (kg === undefined) delete neu.stangeKg;
    return neu;
  });

/** Legt die Größe an, falls es sie noch nicht gibt. */
export const scheibenSetzen = (db: Datenbank, kg: number, anzahl: number): Promise<void> =>
  scheibenAendern(db, kg, () => anzahl);

/** Zählt vom gespeicherten Wert aus. So geht auch bei schnellem Tippen nichts verloren. */
export const scheibenZaehlen = (db: Datenbank, kg: number, schritt: -1 | 1): Promise<void> =>
  scheibenAendern(db, kg, (bisher) => Math.min(HOECHSTE_ANZAHL, Math.max(0, bisher + schritt)));

const scheibenAendern = (db: Datenbank, kg: number, neu: (bisher: number) => number): Promise<void> =>
  einstellungenAendern(db, (bisher) => ({
    ...bisher,
    scheiben: [
      ...bisher.scheiben.filter((s) => s.kg !== kg),
      { kg, anzahl: neu(bisher.scheiben.find((s) => s.kg === kg)?.anzahl ?? 0) },
    ].sort((a, b) => a.kg - b.kg),
  }));

export const scheibenEntfernen = (db: Datenbank, kg: number): Promise<void> =>
  einstellungenAendern(db, (bisher) => ({ ...bisher, scheiben: bisher.scheiben.filter((s) => s.kg !== kg) }));

export async function bandAnlegen(db: Datenbank, name: string): Promise<void> {
  await db.transaction('rw', db.baender, async () => {
    const staerke = Math.max(0, ...(await db.baender.toArray()).map((band) => band.staerke)) + 1;
    await db.baender.add({ id: neueId(), name, staerke, archiviert: false });
  });
}

export async function bandAendern(db: Datenbank, id: string, neu: Partial<Pick<Band, 'name' | 'archiviert'>>): Promise<void> {
  if ((await db.baender.update(id, neu)) === 0 && !(await db.baender.get(id))) throw new Error('Band fehlt');
}

/** Tauscht mit dem nächsten nicht archivierten Band. -1 = dünner, 1 = stärker. */
export async function bandVerschieben(db: Datenbank, id: string, richtung: -1 | 1): Promise<void> {
  await db.transaction('rw', db.baender, async () => {
    const aktive = (await db.baender.toArray()).filter((b) => !b.archiviert).sort((a, b) => a.staerke - b.staerke);
    const platz = aktive.findIndex((b) => b.id === id);
    const [band, nachbar] = [aktive[platz], aktive[platz + richtung]];
    if (!band || !nachbar) return;
    await db.baender.bulkPut([{ ...band, staerke: nachbar.staerke }, { ...nachbar, staerke: band.staerke }]);
  });
}
