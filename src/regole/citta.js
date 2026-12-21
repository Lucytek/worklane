// Trova la città italiana citata in un annuncio: di solito è quella dell'ufficio o della sede.

import { CITTA } from '../../public/js/citta.js';

const IN_INGLESE = {
  Milan: 'Milano', Rome: 'Roma', Turin: 'Torino', Naples: 'Napoli', Florence: 'Firenze',
  Venice: 'Venezia', Genoa: 'Genova', Padua: 'Padova', Mantua: 'Mantova',
};
// Nomi che sono anche parole comuni, come "Fermo restando" o "America Latina": meglio non indovinare.
const AMBIGUE = new Set(['Como', 'Enna', 'Fermo', 'Latina', 'Lodi', 'Massa', 'Potenza', 'Prato']);

const nomi = [...Object.keys(CITTA).filter((nome) => !AMBIGUE.has(nome)), ...Object.keys(IN_INGLESE)];
const FORMA = new RegExp(`(?<!\\p{L})(${nomi.join('|')})(?!\\p{L})`, 'u');

/** Guarda i testi nell'ordine dato e restituisce la prima città, o null. */
export function cittaCitata(...testi) {
  // Senza un riferimento all'Italia "Naples" o "Florence" possono essere negli Stati Uniti.
  if (!/ital/i.test(testi.join(' '))) return null;
  for (const testo of testi) {
    const nome = testo.match(FORMA)?.[1];
    if (nome) return IN_INGLESE[nome] ?? nome;
  }
  return null;
}
