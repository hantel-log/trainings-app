import { tageZwischen, type Tag } from './datum.ts';
import { BACKUP_NACH_TAGEN, BACKUP_NACH_TRAININGS } from './konstanten.ts';
import type { Training } from './typen.ts';

/** `letztesBackup` und `beginn` sind Zeitpunkte, `backupTag` ist der lokale Tag des Backups. */
export function backupFaellig(
  trainings: Pick<Training, 'datum' | 'beginn' | 'status'>[],
  backup: { zeitpunkt: string; tag: Tag } | undefined,
  heute: Tag,
): boolean {
  const fertig = trainings.filter(({ status }) => status === 'fertig');
  if (fertig.length === 0) return false;
  const seitdem = backup ? fertig.filter(({ beginn }) => beginn > backup.zeitpunkt) : fertig;
  const ab = backup?.tag ?? fertig.map(({ datum }) => datum).sort()[0] ?? heute;
  return seitdem.length >= BACKUP_NACH_TRAININGS || tageZwischen(ab, heute) >= BACKUP_NACH_TAGEN;
}
