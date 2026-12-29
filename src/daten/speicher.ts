export type SpeicherStatus = 'dauerhaft' | 'nicht-zugesagt' | 'nicht-verfuegbar';

/** Bittet Chrome, die Daten nicht von selbst zu löschen. */
export async function speicherAnfragen(): Promise<SpeicherStatus> {
  // Ohne HTTPS fehlt diese Funktion, also auch beim Test im WLAN.
  if (!('storage' in navigator)) return 'nicht-verfuegbar';
  const zugesagt = (await navigator.storage.persisted()) || (await navigator.storage.persist());
  return zugesagt ? 'dauerhaft' : 'nicht-zugesagt';
}
