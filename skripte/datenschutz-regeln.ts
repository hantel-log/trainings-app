/** Einzige Bilder, die ins Repo und in die fertige App dürfen. */
export const ERLAUBTE_BILDER = [
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

const BILD_ENDUNG = /\.(jpe?g|png|webp|avif|gif|bmp|svg|heic|tiff?)$/i;
const BILD_IM_TEXT = /data:image\/(jpe?g|png|webp|avif|gif|bmp|heic)/i;

export function istPrivat(pfad: string): boolean {
  return /(^|\/)private\//i.test(pfad) || /(^|\/)(paket\.json|sperrliste\.txt)$/i.test(pfad);
}

/** `pfad` ist relativ zu `public/` oder `dist/`, sonst relativ zum Projekt. */
export function istFremdesBild(pfad: string): boolean {
  return BILD_ENDUNG.test(pfad) && !ERLAUBTE_BILDER.includes(pfad);
}

export function enthaeltEingebettetesBild(text: string): boolean {
  return BILD_IM_TEXT.test(text);
}

export function sperrlisteLesen(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((zeile) => zeile.trim())
    .filter((zeile) => zeile !== '' && !zeile.startsWith('#'));
}

/** Ohne Groß- und Kleinschreibung. Es zählen ganze Wörter, mit Sternen (`*Begriff*`) auch Wortteile. */
export function gefundeneBegriffe(text: string, begriffe: string[]): string[] {
  return begriffe.filter((begriff) => {
    const kern = begriff.normalize('NFC').replace(/^\*|\*$/g, '');
    const muster = kern.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
    const davor = begriff.startsWith('*') ? '' : '(?<![\\p{L}\\p{N}])';
    const danach = begriff.endsWith('*') ? '' : '(?![\\p{L}\\p{N}])';
    return kern !== '' && new RegExp(`${davor}${muster}${danach}`, 'iu').test(text.normalize('NFC'));
  });
}
