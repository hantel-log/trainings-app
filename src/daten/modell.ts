import type { Tag } from '../regeln/datum.ts';
import type { Band, PlanTag, Training, Uebung } from '../regeln/typen.ts';

export interface Ergometer {
  id: string;
  datum: Tag;
  minuten: number;
  puls?: number;
}

export interface Gewicht {
  datum: Tag;
  kg: number;
}

/** „system“: wie am Handy eingestellt */
export type Design = 'system' | 'hell' | 'dunkel';

export interface Einstellungen {
  id: 'app';
  stangeKg?: number;
  /** Gesamtzahl der Scheiben, nicht pro Hantel */
  scheiben: { kg: number; anzahl: number }[];
  pauseSek: number;
  ton: boolean;
  vibration: boolean;
  design: Design;
  /** Zeitpunkt des letzten Backups, dessen Ankunft bestätigt wurde */
  letztesBackup?: string;
}

export interface Paket {
  id: 'paket';
  version: number;
  hinweise: Record<string, string[]>;
  bilder: Record<string, [Blob, Blob]>;
}

/** Alles, was ins Backup gehört. Das private Paket gehört nicht dazu. */
export interface Daten {
  uebungen: Uebung[];
  planTage: PlanTag[];
  trainings: Training[];
  ergometer: Ergometer[];
  gewichte: Gewicht[];
  baender: Band[];
  einstellungen: Einstellungen[];
}

export const STANDARD_SCHEIBEN_KG = [1.25, 2, 2.5, 5];

/** Der Bestand ist leer. Nur die üblichen Scheibengrößen stehen schon da. */
export function startEinstellungen(): Einstellungen {
  return {
    id: 'app',
    scheiben: STANDARD_SCHEIBEN_KG.map((kg) => ({ kg, anzahl: 0 })),
    pauseSek: 150,
    ton: true,
    vibration: true,
    design: 'hell',
  };
}

/** Bis Version 1 stand „system“ überall, ohne dass es jemand auswählen konnte. Seitdem ist Hell der Standard. */
export const designUebernehmen = (alt: Einstellungen): Einstellungen =>
  (alt.design === 'system' ? { ...alt, design: 'hell' } : alt);
