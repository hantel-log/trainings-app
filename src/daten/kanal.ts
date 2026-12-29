import { fensterLageSetzen } from './fenster.ts';

const EINGESPIELT = 'eingespielt';
const kanal = 'BroadcastChannel' in globalThis ? new BroadcastChannel('trainings-app-fenster') : undefined;

/** Die eigene Nachricht kommt hier nicht an, nur die anderer Fenster. */
export function aufAndereFensterHoeren(): void {
  kanal?.addEventListener('message', ({ data }) => {
    if (data === EINGESPIELT) fensterLageSetzen('eingespielt');
  });
}

export const einspielenMelden = (): void => kanal?.postMessage(EINGESPIELT);
