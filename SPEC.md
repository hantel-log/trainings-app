# SPEC: Trainings-App

Stand: 28.12.2026 · Status: geplant, noch nicht gebaut

Eine Web-App (PWA) für genau einen Nutzer auf einem Android-Handy. Training zuhause, offline nutzbar, keine laufenden Kosten, Daten nur auf dem Handy.

**Leitsatz:** Schnelles Eintragen geht vor vielen Funktionen.

> Diese Datei liegt in einem öffentlichen Repo. Hier stehen deshalb keine Gesundheitsangaben, Körperdaten oder persönlichen Zielwerte. Die gehören nach `private/` (Abschnitt 8) oder werden in der App eingetragen.

## 1. Entscheidungen

| Thema | Entscheidung |
|---|---|
| Gerät | Android, Chrome, als App auf dem Home-Bildschirm installiert |
| Trainingsort | Nur zuhause: verstellbare Bank, 2 Scheibenhanteln bis 40 kg, Klimmzugstange, Bänder |
| Speicherung | Nur auf dem Handy, Backup als Datei. Keine Cloud, kein Login |
| Altdaten | Kein Import, frischer Start |
| RIR | Pro Satz antippen: 0, 1, 2, 3, 4+ |
| Steigerung | Erst mehr Wiederholungen, dann Gewicht |
| Im Training | Pausentimer und Notiz pro Übung |
| Plan ändern | Übungen tauschen, hinzufügen, entfernen, sortieren, Sätze und Wdh-Bereich ändern |
| Übungsbilder | Start- und Endbild, kommen über das private Paket |
| Ernährung | Eigene Vorlagen und Barcode-Scan |
| Kalorienziel | App schlägt vor, Nutzer bestätigt |
| Mobility | Vorhandener Plan 1:1 |
| Startseite | Heute-Seite |
| Video | Offen, Entscheidung nach Phase 3 |
| Hosting | Öffentliches GitHub-Repo mit GitHub Pages |

**Bewusst nicht enthalten:** Cloud-Abgleich, Anzeige der Scheibenbelegung, Schmerz-Markierung, mehrere Trainingspläne, Social-Funktionen, KI-Dienste mit Kosten.

## 2. Bauphasen

Jede Phase ist für sich fertig und benutzbar. Die nächste beginnt erst, wenn der Nutzer die vorige auf dem Handy abgenommen hat. Reiter späterer Phasen sind bis dahin unsichtbar.

### Phase 1: Trainingslog
Enthält: Grundgerüst, Installation, Heute-Seite, Training, Fortschritt, Plan, Körpergewicht, Ergometer, Vorschläge, Einstellungen, Backup, Import des privaten Pakets (Bilder, Übungshinweise).

Fertig, wenn:
- [ ] Ein ganzes Training im Flugmodus eingetragen werden kann, auch nach Neustart des Handys.
- [ ] Ein Satz wie vorgeschlagen mit **einem Tipp** gespeichert ist (RIR-Knopf), mit geändertem Gewicht und Wdh in höchstens vier.
- [ ] Nach Schließen der App mitten im Training kein gespeicherter Satz fehlt.
- [ ] Jeder Vorschlag eine Begründung mit den echten Zahlen zeigt.
- [ ] Ein Backup nach dem Löschen aller Daten alles wiederherstellt.
- [ ] Die App ohne privates Paket voll funktioniert (Platzhalter statt Bild).

### Phase 2: Ernährung
Enthält: Tagesprotokoll, Lebensmittel, Vorlagen, Barcode, Ziele, Kalorienvorschlag.

Fertig, wenn:
- [ ] Eine Vorlage in höchstens drei Tipps ab der Heute-Seite eingetragen ist.
- [ ] Ein einmal gescanntes Produkt später offline nutzbar ist.
- [ ] Ohne Internet alles außer dem Scan neuer Produkte geht.
- [ ] Ein Kalorienvorschlag nie ohne Bestätigung übernommen wird.

### Phase 3: Mobility
Enthält: Plan aus dem privaten Paket, geführter Ablauf mit Timer, Lauf-Warm-up und Cool-down, Wochen-Check, Verlauf.

Fertig, wenn:
- [ ] Inhalte und Zeiten Wort für Wort dem Quellplan entsprechen (automatischer Vergleich).
- [ ] Der Timer nach Bildschirmwechsel die richtige Restzeit zeigt.
- [ ] Nach Mitternacht ohne Neustart der neue Tag gilt.

### Phase 4: Video (optional, offen)
Kein Bau ohne neue Entscheidung. Möglich sind: grobe Wdh-Zählung und Tempo auf dem Handy, Export von Einzelbildern für einen KI-Chat oder reiner Videovergleich. Eine verlässliche Beurteilung der Technik oder des Verletzungsrisikos ist aus einer Kameraansicht nicht möglich und wird nicht versprochen.

## 3. Bildschirme

Leiste unten: **Heute · Training · Fortschritt**, ab Phase 2 **Essen**, ab Phase 3 **Mobility**. Einstellungen über das Zahnrad auf Heute.

### 3.1 Heute
- Karte „Training": Einheit laut Wochentag, Knopf „Starten" oder „Fortsetzen". Darunter offene Einheiten dieser Woche.
- Ergometer-Tag: Minuten und Puls eintragen, „Erledigt".
- Karte „Gewicht": heutiger Wert, 7-Tage-Schnitt.
- Ab Phase 2: Kalorien und Protein, gegessen und übrig. Ab Phase 3: Mobility-Einheit.
- Backup-Hinweis, wenn fällig (Abschnitt 7).

### 3.2 Training
- Oben: Einheit wählen, Datum, Fortschritt (z. B. „3 von 9 Sätzen").
- Pro Übung eine Karte: Bild (klein, Tipp vergrößert und wechselt Start/Ende), Name, Ziel, Tipp, Notiz, „Letztes Mal", Vorschlag mit „Warum?".
- Pro Satz eine Zeile: Gewicht −/+, Wdh −/+, dann RIR-Knöpfe. **Der RIR-Knopf speichert den Satz und startet den Pausentimer.**
- Gewicht und Wdh sind mit dem Vorschlag vorausgefüllt. −/+ beim Gewicht springt nur auf einstellbare Gewichte. Tipp auf die Zahl öffnet die Zifferntastatur.
- Gespeicherte Sätze lassen sich antippen, ändern und löschen (mit „Rückgängig").
- „+ Satz", „Übung heute tauschen", „Überspringen".
- Einseitige Übungen: ein Eintrag für beide Seiten, es zählt die schwächere.
- „1 bis 2 leichte Aufwärmsätze" als Hinweis nur bei der ersten Übung. Aufwärmsätze werden nicht gespeichert.
- „Fertig": Zusammenfassung mit Vergleich zum letzten Mal.

**Pausentimer:** Leiste unten, Standard 2:30, pro Übung änderbar, ±15 s, abbrechbar. Am Ende Ton und Vibration. Der Bildschirm bleibt im Training an (Screen Wake Lock). Bei gesperrtem Bildschirm oder anderer App ist das Signal nicht garantiert. Das steht so in den Einstellungen.

### 3.3 Fortschritt
- Übung wählen: Diagramm, schwerster Satz, bestes geschätztes Maximum (Epley), Liste der letzten 20 Trainings.
- Band- und Körpergewichtsübungen: beste Wdh, bei Bändern mit Bandname.
- Körpergewicht: Einzelwerte dünn, 7-Tage-Schnitt dick.
- Woche: erledigte Einheiten und Sätze pro Muskelgruppe.

### 3.4 Plan
- Pro Einheit: sortieren, hinzufügen, dauerhaft tauschen, entfernen. Sätze, Wdh-Bereich, Pause.
- Eigene Übung anlegen: Name, Lasttyp, einseitig ja/nein, Muskelgruppe, Wdh-Bereich, Tipp.
- Entfernte Übungen behalten ihren Verlauf (archivieren, nie löschen).

### 3.5 Essen (Phase 2)
- Tagesansicht: Balken für Kalorien und drei Makros, Einträge, Vortag kopieren.
- „+": zuletzt benutzt, Vorlagen, Lebensmittel, Barcode, Schnelleintrag (nur kcal, Makros optional).
- Menge in Gramm oder Portion.
- Trend: Kalorien im 7-Tage-Schnitt neben dem Gewichtstrend.

### 3.6 Mobility (Phase 3)
- Heute: Einheit laut Wochentag, Start, „Nur Anker", „Abhaken", anderes Thema wählen.
- Geführter Ablauf: Übung, Dosis, Ring-Timer, Anleitung, Stopp-Hinweis, „Seite wechseln" zur Halbzeit, Zurück/Pause/Weiter.
- Lauf-Warm-up und Cool-down, Wochen-Check mit Verlauf, Seite „Wichtig".
- Zähler: Tage in Folge, Einheiten diese Woche, insgesamt.

### 3.7 Einstellungen
Hantelbestand, Bänder, Pausenzeit, Hell/Dunkel, Ton/Vibration, Backup speichern und einspielen, CSV-Export, privates Paket einspielen, Speicherstatus, Version.

## 4. Startplan

Lasttyp: `2KH` = kg je Hand, `1KH` = eine Hantel, `BAND`, `KG` = Körpergewicht mit optionalem Zusatzgewicht.

| ID | Übung | Lasttyp | Sätze × Wdh | Tipp |
|---|---|---|---|---|
| **Upper A (Mo)** | | | | |
| incline | Schrägbankdrücken KH | 2KH | 2 × 6–8 | Bank 30° |
| pullA | Klimmzüge mit Band, Obergriff breit | BAND (Hilfe) | 2 × 4–8 | Knie oder Fuß ins Band |
| row1 | Einarmiges KH-Rudern | 1KH, einseitig | 2 × 8–10 | Hand und Knie auf der Bank |
| lateral | Seitheben KH | 2KH | 2 × 10–12 | |
| pushup | Liegestütze mit Griffen | KG | 1 × offen | Ellbogen bis 90°, Füße erhöht |
| **Lower (Di)** | | | | |
| goblet | Goblet Squat | 1KH | 2 × 8–10 | 3 Sek. runter |
| rdl | Rumänisches Kreuzheben | 2KH | 2 × 8–10 | |
| bulg | Bulgarische Kniebeuge | 2KH, einseitig | 2 × 8–10 | Zu instabil: Ausfallschritt am Platz |
| hip | Hip Thrust | 1KH | 2 × 10–12 | Schultern auf der Bank |
| calf | Wadenheben einbeinig | 1KH, einseitig | 2 × 12–15 | Auf einer Stufe |
| **Upper B (Do)** | | | | |
| flat | Flachbankdrücken KH | 2KH | 2 × 6–8 | |
| pullB | Klimmzüge mit Band, Untergriff | BAND (Hilfe) | 2 × 4–8 | Schulterbreit |
| row2 | Rudern vorgebeugt, 2 KH | 2KH | 2 × 8–10 | Brust auf der Schrägbank, 45° |
| fly | KH-Fliegende | 2KH | 2 × 10–12 | Ellbogen leicht gebeugt |
| rev | Reverse Fly KH | 2KH | 2 × 10–12 | Brust auf der Schrägbank |
| **Schulter, Arme, Core (Sa)** | | | | |
| ohp | Schulterdrücken KH | 2KH | 2 × 6–8 | Bank 60°, bis Ohrhöhe |
| lateral | Seitheben KH | 2KH | 2 × 10–12 | |
| curl | Incline Curls KH | 2KH | 2 × 8–10 | Bank 60° |
| closepress | Enges KH-Drücken, Hammergriff | 2KH | 2 × 8–10 | Ellbogen nur bis 90° |
| pushdown | Pushdown mit Band | BAND (Widerstand) | 2 × 10–12 | Ellbogen höchstens bis 90° |
| legraise | Beinheben hängend | KG | 2 × 8–12 | Zu schwer: Knie anziehen |
| crunch | Crunch, Schrägbank | KG | 2 × 12–15 | Füße im Halter |

Mi und Fr: Ergometer, Startwert 35 Min, nach 4 Wochen Vorschlag 45 Min. So: Pause.

`lateral` kommt zweimal pro Woche vor und hat **einen** gemeinsamen Verlauf.

## 5. Progressionsregeln

Reine Funktion ohne Datenbank- oder UI-Zugriff:
`vorschlag(verlauf, ziel, bestand, heute) → { gewicht | band, wdhProSatz, regel, begruendung }`

Die Zahlen sind nachvollziehbare Faustregeln, keine Messwerte. Der Nutzer kann jeden Vorschlag ignorieren. Es zählt immer, was tatsächlich eingetragen wurde.

### 5.1 Begriffe
- **Verlauf:** alle Trainings der Übung mit mindestens einem Satz, ohne das laufende.
- **lo, hi:** Wdh-Bereich. Ziel-RIR ist 1 bis 2.
- **Gewertete Sätze:** die ersten n Sätze, n = Satzzahl laut Ziel.
- **w:** Gewicht des ersten gewerteten Satzes.
- **eff:** auf RIR 1 umgerechnete Wdh: `eff = wdh + min(RIR, 3) − 1`. Fehlt RIR, gilt `eff = wdh`.
- **w⁺ / w⁻:** nächstes einstellbares Gewicht über / unter w.

### 5.2 Einstellbare Gewichte
Eingabe: Stangengewicht und Anzahl je Scheibengröße (1,25 / 2 / 2,5 / 5 kg, erweiterbar).
- Beide Seiten einer Hantel sind gleich beladen. Gewichte gelten **inklusive Stange**.
- `2KH`: pro Größe höchstens `⌊Anzahl / 4⌋` Scheiben je Seite.
- `1KH`: pro Größe höchstens `⌊Anzahl / 2⌋` Scheiben je Seite.
- Alle Kombinationen bilden, bei 40 kg abschneiden, sortieren.

Testfall: Stange 2 kg, je 4 Scheiben, `2KH` → 2; 4,5; 6; 7; 8,5; 9,5; 11; 12; 13,5; 14,5; 16; 17; 18,5; 19,5; 21; 23,5.

**Bestand noch nicht eingetragen:** −/+ in 0,5-kg-Schritten. Statt R4 zeigt die App „nächste Stufe" ohne Kilozahl, sobald alle Sätze `eff ≥ hi + 2` haben. Heute erinnert daran, den Bestand einzutragen.

### 5.3 Ziel-Wdh vor dem Steigern
Je größer der Sprung, desto mehr Wdh vorher (Epley-Schätzung):

```
nötig    = 30 · ( (w⁺/w) · (1 + (lo+1)/30) − 1 ) − 1
zielWdh  = clamp( round(nötig), hi, hi+3 )
erwartet = 30 · ( (w/w⁺) · (1 + (zielWdh+1)/30) − 1 ) − 1
```

| Bereich | w → w⁺ | Sprung | zielWdh | danach erwartet |
|---|---|---|---|---|
| 6–8 | 30 → 31 | 3,3 % | 8 | 6,7 |
| 6–8 | 22,5 → 25 | 11,1 % | 10 | 5,9 |
| 8–10 | 10 → 11,5 | 15,0 % | 13 | 7,3 |
| 10–12 | 8 → 9 | 12,5 % | 15 | 9,9 |
| 10–12 | 8 → 10,5 | 31,3 % | 15 | 4,0 → Sprung zu groß |

**Sprung zu groß**, wenn `erwartet < lo − 1` (sonst würde R5 gleich wieder zurückstufen): Dann nicht steigern. Vorschlag: gleiches Gewicht, 3 Sekunden ablassen und 1 Sekunde Pause unten. Hinweis auf kleinere Scheiben. Erst bei `eff ≥ round(nötig)` in allen Sätzen steigern.

### 5.4 Regeln für Hanteln
Von oben nach unten, die erste passende gilt.

| Regel | Bedingung | Vorschlag |
|---|---|---|
| **R0 Start** | Kein Verlauf | Kein Gewicht. „Nimm ein Gewicht, mit dem du den Bereich mit RIR 2 bis 3 schaffst." |
| **R1 Pause** | Letztes Mal ≥ 14 Tage her (≥ 28 Tage) | Größtes einstellbares Gewicht ≤ 90 % (80 %) von w |
| **R2 Nach Entlastung** | Letztes Mal galt R6 und wurde befolgt | Gewicht von vor der Entlastung |
| **R3 Unvollständig** | Weniger als n Sätze oder ein gewerteter Satz leichter als w | w, erst alle Sätze damit schaffen |
| **R4 Steigern** | Alle gewerteten Sätze `wdh ≥ hi` und `eff ≥ zielWdh`, Sprung nicht zu groß | w⁺, ab `lo` Wdh, mit Angabe „erwartet etwa …" |
| **R5 Zu schwer** | In zwei Trainings hintereinander mit w hat kein Satz `eff ≥ lo − 1` | w⁻ |
| **R6 Entlasten** | 4 Trainings hintereinander mit w, Summe `eff` in den letzten 3 nie über dem ersten | Einmal größtes Gewicht ≤ 90 % von w |
| **R7 Halten** | Sonst | w, pro Satz 1 Wdh mehr, höchstens zielWdh. War RIR 0: gleiche Wdh |

- **Höchstgewicht 40 kg erreicht:** statt R4 „einarmig, einbeinig oder langsamer ablassen".
- **Einstiegsphase:** In den ersten 14 Tagen ab dem ersten Training zeigt die App Ziel-RIR 2 bis 3. Die Regeln bleiben gleich.
- **Im Cut** ergänzt R6: „Kraft halten ist im Defizit schon ein gutes Ergebnis."

### 5.5 Bänder und Körpergewicht
Bänder werden in den Einstellungen mit Namen und Stärke-Reihenfolge angelegt.

| Typ | Bedingung | Vorschlag |
|---|---|---|
| Band als **Hilfe** (Klimmzüge) | Alle Sätze `eff ≥ hi` | Nächst **dünneres** Band |
| Band als **Hilfe** | Dickstes Band, bester Satz unter lo | 3 bis 5 Negative, 4 bis 5 Sekunden ablassen |
| Band als **Widerstand** (Pushdown) | Alle Sätze `eff ≥ hi` | Nächst **stärkeres** Band |
| Körpergewicht mit Bereich | Alle Sätze `eff ≥ hi` | Kleinstes Zusatzgewicht oder schwerere Variante |
| Körpergewicht ohne Bereich | Immer | 1 Wdh mehr als letztes Mal |

Achtung: Das alte Trainingslog schlug auch beim Pushdown ein dünneres Band vor. Das war falsch herum und darf nicht übernommen werden.

### 5.6 Begründungen
Immer mit echten Zahlen, höchstens zwei Sätze. Beispiele:
- R4: „Am 04.01. hast du 10 und 10 Wdh mit 22,5 kg geschafft, Ziel war 10. Mit 25 kg erwarte ich etwa 6."
- R7: „Letztes Mal 8 und 7 mit 22,5 kg. Der nächste Sprung ist 11 %, darum steigern wir erst bei 10 Wdh in beiden Sätzen."

### 5.7 Pflicht-Testfälle

| Bereich, w → w⁺ | Letzte Sätze (Wdh@RIR) | Ergebnis |
|---|---|---|
| 6–8, 30 → 31 | 8@1, 8@1 | R4, 31 kg |
| 6–8, 30 → 31 | 8@1, 8@0 | R7, 30 kg (eff 7 im zweiten Satz) |
| 6–8, 22,5 → 25 | 8@1, 8@1 | R7, 22,5 kg, Ziel 9 und 9 |
| 6–8, 22,5 → 25 | 10@1, 10@1 | R4, 25 kg |
| 6–8, 22,5 → 25 | 8@3, 8@3 | R4, 25 kg (eff 10) |
| 10–12, 8 → 9 | 12@2, 12@2 | R7, 8 kg, Ziel 13 und 13 |
| 10–12, 8 → 10,5 | 15@1, 15@1 | R7 mit „Sprung zu groß", 8 kg |
| 6–8, 30 → 31 | 8@1 (nur ein Satz) | R3, 30 kg |
| beliebig | letztes Training vor 15 Tagen | R1 |

Dazu: Grenzwerte genau bei 14 und 28 Tagen, 40 kg, leerer Bestand, fehlendes RIR.

## 6. Ernährungsregeln (Phase 2)

### 6.1 Startziele
Beim ersten Öffnen fragt die App Kalorienziel, Zieltempo (kg pro Woche) und Makros ab. Vorschlag, frei änderbar:
- Protein: 2,0 g pro kg Körpergewicht. Studien nennen für Sportler im Defizit grob 1,8 bis 2,7 g/kg.
- Fett: 0,8 g pro kg (Faustregel).
- Kohlenhydrate: restliche Kalorien ÷ 4.
- Auf 5 g runden.

### 6.2 Kalorienvorschlag
Prüfung alle 14 Tage, frühestens nach 21 Tagen.
- **Trend:** Steigung einer Ausgleichsgeraden über die Gewichte der letzten 21 Tage, in kg pro Woche.
- **Voraussetzungen:** mindestens 8 Wiegungen über mindestens 14 Tage und mindestens 10 der letzten 14 Tage mit vollständigem Essensprotokoll. Sonst zeigt die App, was fehlt.
- **Ziel eingehalten?** Liegt der Schnitt der gegessenen Kalorien mehr als 100 kcal neben dem Ziel, wird das Ziel nicht geändert. Die App zeigt die Abweichung.
- **Trend im Zielbereich:** nichts ändern.
- **Sonst:** `Δ = (Zielmitte − Trend) · 7700 / 7`, auf 50 kcal gerundet, höchstens ±150 kcal pro Prüfung.
- **Grenze:** nie mehr als 300 kcal unter das Startziel. Danach rät die App zu einer Diätpause statt zu weniger Essen.
- **Zu schnell:** Verlust über 0,8 % des Körpergewichts pro Woche führt immer zu einem Vorschlag nach oben.
- Zieltypen: Abnehmen, Halten, Aufbauen.

Beispiel: Ziel −0,3 bis −0,5, Trend −0,1 → rechnerisch −330, begrenzt auf −150 kcal.

### 6.3 Barcode
- `BarcodeDetector` (Chrome auf Android, benötigt Google-Play-Dienste). Rückfall: Nummer eintippen. Formate: EAN-13, EAN-8, UPC-A.
- Abfrage bei Open Food Facts, API v3 (v2 gilt als veraltet). Limit laut Doku: 15 Produktabfragen pro Minute. Genaue Adresse, Felder und Kennung der App beim Bau in der aktuellen Doku prüfen. Ein eigener User-Agent lässt sich im Browser nicht verlässlich setzen.
- Ergebnis immer zeigen und bestätigen lassen, Werte änderbar. Fehlende Werte markieren, nie als 0 speichern.
- Prüfung: Weichen die kcal mehr als 20 % von `4·P + 4·K + 9·F` ab, Hinweis „Bitte mit dem Etikett vergleichen".
- Bestätigte Produkte lokal speichern. Quellenangabe „Open Food Facts, ODbL" in der App.

## 7. Datenmodell

IndexedDB über Dexie, Datenbankname `trainings-app`. Datum als lokaler Tag `YYYY-MM-DD`, Zeitpunkte als ISO-String. IDs als UUID über eine eigene Hilfsfunktion mit `crypto.getRandomValues()` (`randomUUID()` fehlt ohne HTTPS, also beim Test im WLAN), Startübungen mit fester ID aus Abschnitt 4. Zahlen als `number`, Komma nur in der Anzeige.

```ts
// Phase 1
type Lasttyp = '2KH' | '1KH' | 'BAND' | 'KG';

interface Uebung {
  id: string; name: string; lasttyp: Lasttyp; einseitig: boolean;
  bandRolle?: 'hilfe' | 'widerstand';
  muskelgruppe: string; tipp?: string; notiz?: string;   // notiz erscheint jedes Mal
  archiviert: boolean;
}
interface Ziel { saetze: number; lo?: number; hi?: number; pauseSek: number }
interface PlanTag {
  id: string; name: string; art: 'kraft' | 'ergometer' | 'pause';
  wochentage: number[];                                  // 1 = Mo … 7 = So
  uebungen: { uebungId: string; ziel: Ziel }[];
}
interface Satz {
  nr: number; kg?: number; bandId?: string; wdh: number;
  rir?: 0 | 1 | 2 | 3 | 4;                               // 4 = „4+"
  zeit: string;
}
interface Training {
  id: string; datum: string; planTagId: string; status: 'laufend' | 'fertig';
  beginn: string; ende?: string;
  uebungen: {
    uebungId: string; ziel: Ziel;                        // Kopie vom Trainingstag
    vorschlag?: { kg?: number; bandId?: string; wdh: number[]; regel: string; begruendung: string };
    saetze: Satz[]; uebersprungen?: boolean;
  }[];
}
interface Ergometer { id: string; datum: string; minuten: number; puls?: number }
interface Gewicht { datum: string; kg: number }          // Schlüssel: datum
interface Band { id: string; name: string; staerke: number }   // 1 = dünnstes
interface Einstellungen {
  id: 'app'; stangeKg?: number; scheiben: { kg: number; anzahl: number }[];
  pauseSek: number; ton: boolean; vibration: boolean;
  design: 'system' | 'hell' | 'dunkel'; letztesBackup?: string;
}
interface Paket {                                        // siehe Abschnitt 8
  id: 'paket'; version: number;
  hinweise: Record<string, string[]>; bilder: Record<string, [Blob, Blob]>;
  mobility?: MobilityPlan;
}

// Phase 2
interface Naehrwerte { kcal: number; protein?: number; kh?: number; fett?: number }
interface Lebensmittel {
  id: string; name: string; marke?: string; barcode?: string;
  pro100: Naehrwerte; portionG?: number; quelle: 'eigen' | 'off'; archiviert: boolean;
}
interface Vorlage { id: string; name: string; teile: { lebensmittelId: string; gramm: number }[] }
interface EssenEintrag {
  id: string; datum: string; zeit: string; name: string;
  lebensmittelId?: string; vorlageId?: string; gramm?: number;
  werte: Naehrwerte;                                     // Kopie, bleibt bei späteren Änderungen gleich
}
interface EssenTag { datum: string; vollstaendig: boolean }
interface ErnaehrungsZiel {
  id: string; abDatum: string; typ: 'abnehmen' | 'halten' | 'aufbauen';
  kcal: number; protein: number; kh: number; fett: number;
  tempoVon: number; tempoBis: number; grund?: string;    // neue Zeile pro Änderung
}

// Phase 3
interface MobilitySchritt {
  id: string; titel: string; sek: number; dosis: string; anleitung: string[];
  stopp: string; variante?: string; seitenwechsel?: boolean;
}
interface MobilityEinheit { id: string; name: string; kurz: string; text: string; quellenlage?: string; schritte: MobilitySchritt[] }
interface MobilityPlan {
  anker: MobilitySchritt[]; einheiten: MobilityEinheit[];
  warmup: MobilitySchritt[]; cooldown: MobilitySchritt[];
  wochentage: Record<number, string | null>;
  messfelder: { id: string; name: string; min: number; max: number; schritt: number }[];
  infos: { titel: string; punkte: string[]; warnung?: boolean }[];
  quellen: { titel: string; url: string }[];
}
interface MobilityLog { id: string; datum: string; einheitId: string; art: 'komplett' | 'anker' | 'abgehakt' }
interface Messung { datum: string; werte: Record<string, number> }
```

**Grundsätze**
- Jeder Satz wird sofort gespeichert, nicht erst am Ende.
- Ziele und Nährwerte werden in den Eintrag kopiert. Planänderungen verändern nie den Verlauf.
- Ein laufendes Training vom Vortag schließt die App beim nächsten Öffnen und behält alle Sätze.
- Jede Phase bringt eine neue Dexie-Version mit Migration. Felder werden ergänzt, nicht umgedeutet.

**Backup**
- Eine JSON-Datei `trainings-app-backup-JJJJ-MM-TT.json` mit `format`, `formatVersion`, `appVersion`, `erstellt` und allen Tabellen. Bilder fehlen darin, sie stecken im Paket.
- Speichern als Download, zusätzlich über Teilen, wenn das Handy es für die Datei erlaubt.
- Einspielen: prüfen, Zusammenfassung zeigen („48 Trainings, 60 Gewichte"), bestätigen, dann in einer Transaktion ersetzen. Vorher bietet die App ein Backup des aktuellen Stands an. Bei Fehlern bleibt alles, wie es war.
- Erinnerung nach 7 Tagen oder 4 Trainings ohne Backup.
- CSV-Export (Semikolon, Dezimalkomma, UTF-8 mit BOM): Sätze, Gewicht, ab Phase 2 Ernährung, ab Phase 3 Mobility.

## 8. Privates Paket

Grund: Das Repo ist öffentlich. Der Mobility-Plan ist privat, und die Rechte an den Übungsbildern sind ungeklärt.

- Ordner `private/`, **vor dem ersten Commit** in `.gitignore`.
- `private/quellen/`: Wochenplan, altes Trainingslog, Mobility-Plan (HTML und PDF). Bei Abweichungen gilt die HTML-Datei.
- `npm run paket` erzeugt `private/paket.json` mit Mobility-Plan, persönlichen Übungshinweisen und Bildern (als Data-URL).
- Der Nutzer überträgt die Datei aufs Handy und spielt sie einmal ein. Ein neues Paket ersetzt nur Paketinhalte, nie Einträge.

**Bilder:** aus `github.com/yuhonas/free-exercise-db`, Ordner `exercises/<Name>/0.jpg` und `1.jpg`. Die Daten dort sind gemeinfrei, bei den Bildern warnt das Projekt aber ausdrücklich: Herkunft unklar, nicht als gemeinfrei behandeln. Deshalb nie ins Repo und nie auf die Webseite. Eigene Fotos können sie jederzeit ersetzen (`private/bilder/<uebungId>-0.jpg`, `-1.jpg`, haben Vorrang).

| ID | Bildordner | Passt? |
|---|---|---|
| incline | Incline_Dumbbell_Press | ja |
| pullA | Band_Assisted_Pull-Up | ja |
| row1 | One-Arm_Dumbbell_Row | ja |
| lateral | Side_Lateral_Raise | ja |
| pushup | Push-Ups_With_Feet_Elevated | ohne Griffe |
| goblet | Goblet_Squat | mit Kettlebell |
| rdl | Stiff-Legged_Dumbbell_Deadlift | ähnlich, Beine gestreckter |
| bulg | Split_Squat_with_Dumbbells | ja |
| hip | Barbell_Hip_Thrust | mit Langhantel |
| calf | Standing_Dumbbell_Calf_Raise | beidbeinig |
| flat | Dumbbell_Bench_Press | ja |
| pullB | Chin-Up | ohne Band |
| row2 | Dumbbell_Incline_Row | ja |
| fly | Dumbbell_Flyes | ja |
| rev | Reverse_Flyes | ja |
| ohp | Dumbbell_Shoulder_Press | ja |
| curl | Incline_Dumbbell_Curl | Arme abwechselnd |
| closepress | Dumbbell_Bench_Press_with_Neutral_Grip | ja |
| pushdown | Triceps_Pushdown | am Kabelzug |
| legraise | Hanging_Leg_Raise | mit gebeugten Knien |
| crunch | Decline_Crunch | ja |

Bei Abweichungen zeigt die App unter dem Bild einen kurzen Hinweis, z. B. „Bild zeigt Langhantel".

## 9. Technik

| Bereich | Wahl |
|---|---|
| Sprache | TypeScript, `strict` |
| Oberfläche | Preact mit Vite, eigenes CSS mit Variablen |
| Daten | Dexie (IndexedDB) |
| Offline | `vite-plugin-pwa`, alle App-Dateien vorab gespeichert |
| Prüfung von Importen | Zod |
| Tests | Vitest, Playwright |
| Diagramme | Eigenes SVG, keine Bibliothek |
| Hosting | GitHub Pages über GitHub Actions |

**Zusätzliche Pakete** (nur zum Entwickeln und Testen, landen nicht in der App):

| Paket | Wofür |
|---|---|
| `@preact/preset-vite` | Verbindet Preact mit Vite |
| `eslint`, `@eslint/js`, `typescript-eslint` | Code-Prüfung in `npm run check` |
| `eslint-plugin-react-hooks` | Findet typische Fehler in den Ansichten |
| `fake-indexeddb` | Test-Datenbank für Unit-Tests, z. B. Backup |
| `@types/node` | Typen für die Skripte |

- **TypeScript bleibt bei 6.0.x:** `typescript-eslint` 8.79 unterstützt nur Versionen unter 6.1. Erst anheben, wenn es neuere unterstützt.
- **Playwright** nutzt nur Chromium, weil die App nur in Chrome auf Android läuft.
- Die genauen Versionen stehen in `package-lock.json`. Installiert wird auf GitHub mit `npm ci`.

Weitere Abhängigkeiten nur nach Rückfrage.

**Adresse**
- Eigene GitHub-Organisation `hantel-log`, Repo `trainings-app`. Adresse: `https://hantel-log.github.io/trainings-app/`
- Grund: Chrome trennt gespeicherte Daten nach der Hauptadresse, nicht nach dem Unterordner. Alle Seiten unter derselben `….github.io`-Adresse teilen sich den Speicher. Sie könnten die Trainingsdaten lesen, und wer die Daten einer Seite löscht, löscht alle.
- Deshalb kommt in dieser Organisation keine andere Webseite dazu.
- Die Adresse nicht mehr ändern, sobald echte Daten eingetragen sind. Unter einer neuen Adresse startet die App leer, dann hilft nur ein Backup.

**Offline und Speicher**
- Keine Dateien von fremden Servern, auch keine Google Fonts. Schriften liegen im Projekt.
- Einzige erlaubte Verbindung nach außen: Open Food Facts ab Phase 2. Per Content-Security-Policy abgesichert.
- `navigator.storage.persist()` anfragen und das Ergebnis in den Einstellungen zeigen.
- Grenze: Löscht der Nutzer in Chrome die Website-Daten oder geht das Handy verloren, hilft nur das Backup.
- Neue Version: Hinweis „Neu laden", nie automatisch während eines Trainings.

**Zeit**
- Timer rechnen mit gespeicherter Endzeit, nicht mit heruntergezählten Sekunden.
- „Heute" wird bei jedem Sichtbarwerden der App neu bestimmt.

**Gestaltung**
- Für 360 bis 430 px Breite, einhändig. Tippflächen mindestens 48 px, RIR-Knöpfe eher 56 px.
- Hell und dunkel, Kontrast mindestens WCAG AA, Zahlen mit fester Breite.
- Optik am alten Trainingslog orientiert: ruhig, eine Spalte, eine Akzentfarbe.
- Sprache Deutsch, „du", kurze Sätze.

**Ordner**
```
src/regeln/      reine Rechenlogik: Vorschläge, Gewichte, Kalorien
src/daten/       Dexie, Migrationen, Backup, Paket
src/ansichten/   Bildschirme
src/bausteine/   wiederverwendbare Teile
src/startdaten/  Startplan aus Abschnitt 4
skripte/         Paket bauen, Datenschutz-Prüfung
tests/           Playwright, Test-Backups je Formatversion
private/         nicht im Repo
```

## 10. Noch offen

1. Anzahl der Scheiben je Größe und Gewicht der leeren Stange (in der App eintragen).
2. Namen und Reihenfolge der Bänder (in der App eintragen).
3. Kalorien- und Makroziele (erster Start von Phase 2).
4. Video: Entscheidung nach Phase 3.
