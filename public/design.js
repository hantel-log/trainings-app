/* global document, localStorage */
// Läuft vor dem ersten Bild, damit es beim Start nicht in der falschen Farbe aufblitzt.
// Die Wahl steht in der Datenbank, hier liegt nur eine Kopie (siehe src/bausteine/nutze-design.ts).
try {
  document.documentElement.dataset.design = localStorage.getItem('design') ?? 'hell';
} catch {
  // Ohne Kopie startet die App hell.
}
