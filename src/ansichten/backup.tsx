import { useState } from 'preact/hooks';
import { melden, speichern } from '../bausteine/meldungen.tsx';
import { useDaten } from '../bausteine/nutze-daten.ts';
import { Unterseite } from '../bausteine/unterseite.tsx';
import {
  backupBestaetigen, backupEinspielen, backupErstellen, BackupFehler, backupPruefen, dateiName, datenLesen, type Backup,
} from '../daten/backup.ts';
import { db } from '../daten/datenbank.ts';
import { einspielenMelden } from '../daten/kanal.ts';
import type { Daten } from '../daten/modell.ts';

const jetzigeDaten = () => datenLesen(db);
const zeitText = (zeit: string) => new Date(zeit).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const alsDatei = (text: string, erstellt: string) => new File([text], dateiName(erstellt), { type: 'application/json' });

function herunterladen(datei: File): void {
  const adresse = URL.createObjectURL(datei);
  const link = document.createElement('a');
  link.href = adresse;
  link.download = datei.name;
  link.click();
  // Erst später freigeben, sonst bricht Chrome den Download ab.
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}

const kannTeilen = (): boolean =>
  typeof navigator.canShare === 'function' && navigator.canShare({ files: [alsDatei('{}', new Date(0).toISOString())] });

const fehlerText = (fehler: unknown): string =>
  fehler instanceof BackupFehler ? fehler.message : 'Das hat nicht geklappt.';

function Speichern({ letztes }: { letztes: string | undefined }) {
  const [offen, setOffen] = useState<{ erstellt: string; name: string; weg: 'laden' | 'teilen' }>();
  const [nichtDa, setNichtDa] = useState(false);

  const starten = async (weg: 'laden' | 'teilen') => {
    setNichtDa(false);
    try {
      const { text, erstellt, einspielbar } = await backupErstellen(db);
      const datei = alsDatei(text, erstellt);
      if (weg === 'laden') herunterladen(datei);
      else await navigator.share({ files: [datei], title: datei.name });
      if (einspielbar) setOffen({ erstellt, name: datei.name, weg });
      else melden('fehler', 'In deinen Daten steckt ein Fehler. Heb die Datei gut auf und melde das. Als Backup zählt sie nicht.');
    } catch (fehler) {
      // Teilen abgebrochen ist kein Fehler.
      if (fehler instanceof DOMException && fehler.name === 'AbortError') return;
      console.warn(fehler);
      melden('fehler', `${fehlerText(fehler)} Es gibt kein neues Backup.`);
    }
  };
  const angekommen = async (erstellt: string) => {
    if (await speichern(() => backupBestaetigen(db, erstellt))) {
      setOffen(undefined);
      melden('info', 'Backup erledigt.');
    }
  };

  return (
    <section class="karte">
      <h2>Backup speichern</h2>
      <p class="leise">{letztes ? `Letztes bestätigtes Backup: ${zeitText(letztes)}` : 'Noch kein bestätigtes Backup.'}</p>
      {offen ? (
        <div class="frage" role="group" aria-label="Ist die Datei angekommen?">
          <h3>Ist die Datei angekommen?</h3>
          <p class="leise">
            Schau {offen.weg === 'laden' ? 'in deinen Downloads' : 'dort, wohin du sie geschickt hast,'} nach „{offen.name}“.
          </p>
          <div class="knopfreihe">
            <button type="button" class="knopf" onClick={() => void angekommen(offen.erstellt)}>
              Ja
            </button>
            <button type="button" class="knopf zweit" onClick={() => { setOffen(undefined); setNichtDa(true); }}>
              Nein
            </button>
          </div>
        </div>
      ) : (
        <>
          {nichtDa && <p role="status">Dann zählt es nicht als Backup. Versuch es noch mal{kannTeilen() ? ' oder nimm „Teilen“' : ''}.</p>}
          <div class="knopfreihe">
            <button type="button" class="knopf" onClick={() => void starten('laden')}>
              Datei speichern
            </button>
            {kannTeilen() && (
              <button type="button" class="knopf zweit" onClick={() => void starten('teilen')}>
                Teilen
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

const ZEILEN: [name: string, zaehlen: (daten: Daten) => number | string][] = [
  ['Trainings', (d) => d.trainings.length],
  ['Körpergewicht', (d) => d.gewichte.length],
  ['Ergometer', (d) => d.ergometer.length],
  ['Übungen', (d) => d.uebungen.filter((u) => !u.archiviert).length],
  ['Bänder', (d) => d.baender.filter((b) => !b.archiviert).length],
  ['Hanteln', (d) => (d.einstellungen[0]?.stangeKg === undefined ? 'nein' : 'ja')],
];

function Einspielen({ jetzt }: { jetzt: Daten }) {
  const [backup, setBackup] = useState<Backup>();
  const [problem, setProblem] = useState<string>();
  const [laeuft, setLaeuft] = useState(false);

  const waehlen = async (feld: HTMLInputElement) => {
    const datei = feld.files?.[0];
    setProblem(undefined);
    setBackup(undefined);
    if (!datei) return;
    try {
      setBackup(backupPruefen(await datei.text()));
    } catch (fehler) {
      setProblem(`${fehlerText(fehler)} Deine Daten sind unverändert.`);
    } finally {
      // Dieselbe Datei soll sich noch einmal wählen lassen.
      feld.value = '';
    }
  };
  const ersetzen = async (gewaehlt: Backup) => {
    setLaeuft(true);
    try {
      await backupEinspielen(db, gewaehlt);
      einspielenMelden();
      setBackup(undefined);
      melden('info', 'Backup eingespielt.');
    } catch (fehler) {
      console.warn(fehler);
      setProblem(`${fehlerText(fehler)} Deine Daten sind unverändert.`);
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <section class="karte">
      <h2>Backup einspielen</h2>
      {problem && (
        <p class="fehlertext" role="alert">
          {problem}
        </p>
      )}
      {backup ? (
        <>
          <p>Backup vom {zeitText(backup.erstellt)}</p>
          <table>
            <thead>
              <tr>
                <td />
                <th scope="col">Backup</th>
                <th scope="col">Jetzt</th>
              </tr>
            </thead>
            <tbody>
              {ZEILEN.map(([name, zaehlen]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{zaehlen(backup.daten)}</td>
                  <td>{zaehlen(jetzt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p class="warnung">Alles, was jetzt in der App steht, wird ersetzt. Speichere vorher oben ein Backup, wenn du es noch brauchst.</p>
          <div class="knopfreihe">
            <button type="button" class="knopf" disabled={laeuft} onClick={() => void ersetzen(backup)}>
              {laeuft ? 'Läuft …' : 'Alles ersetzen'}
            </button>
            <button type="button" class="knopf zweit" disabled={laeuft} onClick={() => setBackup(undefined)}>
              Abbrechen
            </button>
          </div>
        </>
      ) : (
        <>
          <p class="leise">Du siehst erst, was drin ist. Ersetzt wird nur, wenn du zustimmst.</p>
          <label class="knopf zweit breit dateiwahl">
            Datei wählen
            <input type="file" onChange={(ereignis) => void waehlen(ereignis.currentTarget)} />
          </label>
        </>
      )}
    </section>
  );
}

export function BackupSeite() {
  const jetzt = useDaten(jetzigeDaten);
  return (
    <Unterseite titel="Backup">
      {jetzt && (
        <>
          <Speichern letztes={jetzt.einstellungen[0]?.letztesBackup} />
          <Einspielen jetzt={jetzt} />
        </>
      )}
    </Unterseite>
  );
}
