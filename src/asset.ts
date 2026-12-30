/** Kennung dieser Fassung, setzt build.mjs ein. Dateien mit Kennung darf der Browser behalten, eine neue Fassung hat neue Adressen. */
declare const VERSION: string;
export const asset = (name: string) => new URL(`${name}?v=${typeof VERSION === 'string' ? VERSION : ''}`, import.meta.url);
