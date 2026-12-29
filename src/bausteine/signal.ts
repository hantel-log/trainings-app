let klang: AudioContext | undefined;

/** Muss aus einem Tipp heraus laufen, sonst erlaubt Chrome später keinen Ton. */
export function signalVorbereiten(): void {
  try {
    klang ??= new AudioContext();
    if (klang.state === 'suspended') void klang.resume().catch(() => undefined);
  } catch (fehler) {
    console.warn(fehler);
  }
}

/** Drei kurze Töne und drei Vibrationen. Zu sehen ist das Pausenende immer, auch wenn hier etwas nicht geht. */
export function signalGeben({ ton, vibration }: { ton: boolean; vibration: boolean }): void {
  if (vibration && 'vibrate' in navigator) navigator.vibrate([300, 150, 300, 150, 500]);
  if (!ton || klang?.state !== 'running') return;
  for (const [i, hoehe] of [660, 660, 880].entries()) {
    const start = klang.currentTime + i * 0.3;
    const quelle = klang.createOscillator();
    const laut = klang.createGain();
    quelle.frequency.value = hoehe;
    laut.gain.setValueAtTime(0.0001, start);
    laut.gain.exponentialRampToValueAtTime(0.5, start + 0.02);
    laut.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
    quelle.connect(laut).connect(klang.destination);
    quelle.start(start);
    quelle.stop(start + 0.26);
  }
}
