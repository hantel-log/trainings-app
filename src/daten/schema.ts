import { z } from 'zod';
import { plusTage } from '../regeln/datum.ts';
import type { Daten } from './modell.ts';

// Ohne Codeerzeugung zur Laufzeit, die verbietet unsere Content-Security-Policy.
z.config({ jitless: true });

const id = z.string().min(1);
const nichtNegativ = z.number().nonnegative();
const ganz = z.number().int().nonnegative();
const zeitpunkt = z.string().refine((text) => !Number.isNaN(Date.parse(text)));
/** Echter Kalendertag, der 30. Februar fällt durch. */
const tag = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((text) => plusTage(text, 0) === text);

const ziel = z.strictObject({
  saetze: ganz, lo: ganz.optional(), hi: ganz.optional(), pauseSek: nichtNegativ,
});

const uebung = z.strictObject({
  id, name: z.string(), lasttyp: z.enum(['2KH', '1KH', 'BAND', 'KG']), einseitig: z.boolean(),
  bandRolle: z.enum(['hilfe', 'widerstand']).optional(),
  muskelgruppe: z.string(), tipp: z.string().optional(), notiz: z.string().optional(), archiviert: z.boolean(),
});

const planTag = z.strictObject({
  id, name: z.string(), art: z.enum(['kraft', 'ergometer', 'pause']),
  wochentage: z.array(z.number().int().min(1).max(7)),
  uebungen: z.array(z.strictObject({ uebungId: id, ziel })),
});

const satz = z.strictObject({
  nr: ganz, kg: nichtNegativ.optional(), bandId: id.optional(), wdh: ganz,
  rir: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  zeit: zeitpunkt,
});

const vorschlag = z.strictObject({
  regel: z.enum([
    'R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7',
    'B0', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6',
    'K0', 'K1', 'K2', 'K3', 'K4', 'K5',
  ]),
  kg: nichtNegativ.optional(), bandId: id.optional(), wdh: z.array(ganz),
  anweisung: z.string(), begruendung: z.string(), hinweis: z.string().optional(),
});

const training = z.strictObject({
  id, datum: tag, planTagId: id, status: z.enum(['laufend', 'fertig']), beginn: zeitpunkt, ende: zeitpunkt.optional(),
  pauseEnde: zeitpunkt.optional(),
  uebungen: z.array(z.strictObject({
    uebungId: id, ziel, vorschlag: vorschlag.optional(), saetze: z.array(satz), uebersprungen: z.boolean().optional(),
  })),
});

const einstellungen = z.strictObject({
  id: z.literal('app'), stangeKg: nichtNegativ.optional(),
  scheiben: z.array(z.strictObject({ kg: nichtNegativ, anzahl: ganz })),
  pauseSek: nichtNegativ, ton: z.boolean(), vibration: z.boolean(),
  design: z.enum(['system', 'hell', 'dunkel']), letztesBackup: zeitpunkt.optional(),
});

function eindeutig<T>(schluessel: (eintrag: T) => string) {
  return (liste: T[]) => new Set(liste.map(schluessel)).size === liste.length;
}
const nachId = eindeutig<{ id: string }>((eintrag) => eintrag.id);

export const datenSchema: z.ZodType<Daten> = z
  .strictObject({
    uebungen: z.array(uebung).refine(nachId),
    planTage: z.array(planTag).refine(nachId),
    trainings: z.array(training).refine(nachId),
    ergometer: z.array(z.strictObject({ id, datum: tag, minuten: nichtNegativ, puls: nichtNegativ.optional() })).refine(nachId),
    gewichte: z.array(z.strictObject({ datum: tag, kg: nichtNegativ })).refine(eindeutig<{ datum: string }>((gewicht) => gewicht.datum)),
    baender: z.array(z.strictObject({ id, name: z.string(), staerke: z.number(), archiviert: z.boolean() })).refine(nachId),
    einstellungen: z.array(einstellungen).length(1),
  })
  .refine(({ uebungen, planTage, trainings }) => {
    const bekannt = new Set(uebungen.map((u) => u.id));
    return [...planTage, ...trainings].every((eintrag) => eintrag.uebungen.every((u) => bekannt.has(u.uebungId)));
  }, 'Eine Übung fehlt');

export const kopfSchema = z.object({
  format: z.string(), formatVersion: z.number().int().positive(), appVersion: z.string(), erstellt: zeitpunkt, daten: z.unknown(),
});

