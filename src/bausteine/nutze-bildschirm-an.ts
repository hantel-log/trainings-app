import { useEffect, useState } from 'preact/hooks';

/** Nach so langer Zeit ohne Berührung darf der Bildschirm ausgehen, sonst leert ein vergessenes Training den Akku. */
const RUHE_MS = 30 * 60_000;

/**
 * Hält den Bildschirm an, solange die Ansicht offen ist.
 * Android nimmt die Sperre bei jedem App-Wechsel weg, deshalb wird sie beim Zurückkommen neu angefordert.
 * Gibt `false` zurück, wenn das Handy ablehnt, zum Beispiel im Energiesparmodus.
 */
export function useBildschirmAn(): boolean {
  const [klappt, setKlappt] = useState(true);
  useEffect(() => {
    let sperre: WakeLockSentinel | undefined;
    let laeuft = false;
    let beendet = false;
    let uhr: ReturnType<typeof setTimeout> | undefined;

    const freigeben = () => {
      const alte = sperre;
      sperre = undefined;
      void alte?.release().catch(() => undefined);
    };
    const anfordern = async () => {
      clearTimeout(uhr);
      uhr = setTimeout(freigeben, RUHE_MS);
      if (laeuft || (sperre && !sperre.released) || document.visibilityState !== 'visible') return;
      if (!('wakeLock' in navigator)) {
        setKlappt(false);
        return;
      }
      laeuft = true;
      try {
        sperre = await navigator.wakeLock.request('screen');
        if (beendet) freigeben();
        else setKlappt(true);
      } catch {
        // Beim schnellen Wegwechseln ist das normal, dann klappt es beim Zurückkommen.
        if (!beendet && document.visibilityState === 'visible') setKlappt(false);
      } finally {
        laeuft = false;
      }
    };
    const versuchen = () => void anfordern();

    versuchen();
    document.addEventListener('visibilitychange', versuchen);
    window.addEventListener('focus', versuchen);
    // Fehlt die Sperre doch einmal, holt sie der nächste Tipp zurück.
    document.addEventListener('pointerdown', versuchen);
    return () => {
      beendet = true;
      clearTimeout(uhr);
      document.removeEventListener('visibilitychange', versuchen);
      window.removeEventListener('focus', versuchen);
      document.removeEventListener('pointerdown', versuchen);
      freigeben();
    };
  }, []);
  return klappt;
}
