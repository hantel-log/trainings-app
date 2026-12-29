/** Liest eine Zahl mit Komma oder Punkt. Alles andere ergibt `undefined`. */
export function zahlLesen(text: string): number | undefined {
  const sauber = text.trim();
  return /^\d+([.,]\d*)?$/.test(sauber) ? Number(sauber.replace(',', '.')) : undefined;
}
