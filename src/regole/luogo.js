// Decide se chi vive in Italia può fare il lavoro. Nel dubbio la risposta è no.

const ITALIA = /\b(ital(y|ia|ian)|milano?|rom[ae]|torino|turin|bologna|napoli|naples|firenze|florence|verona|padova|padua|genova|genoa|bari|palermo|catania)\b/i;
const EUROPA = /\b(europe|europa|european union|eu|eea|emea|cet|cest)\b/i;
const MONDO = /\b(worldwide|global|globally|anywhere(?! in (?!the world)))\b/i;
// Maiuscole obbligatorie per "US": altrimenti corrisponderebbe alla parola inglese "us".
const ALTRA_REGIONE = /\b(Americas|LATAM|Latam|APAC|ASEAN|North America|USA?|Canada|India|Japan)\b/;
const SOLO_REMOTO = /^\W*(fully |100% )?(remote|remoto|da remoto)\W*$/i;

const MASSIMO_PAESI_VICINI = 3;
const MASSIMO_PAESI_EUROPA = 60;

/** Restituisce "Italia", "Europa", "Mondo" oppure null se l'Italia non è ammessa. */
export function areaDiLavoro(luoghi, titolo = '') {
  const titoloPerNoi = [ITALIA, EUROPA, MONDO].some((forma) => forma.test(titolo));
  if (ALTRA_REGIONE.test(titolo) && !titoloPerNoi) return null;

  const indicati = luoghi.filter(Boolean);
  if (indicati.some((luogo) => ITALIA.test(luogo))) return areaConItalia(indicati);
  if (indicati.some((luogo) => EUROPA.test(luogo))) return 'Europa';
  if (indicati.some((luogo) => MONDO.test(luogo))) return 'Mondo';

  // Il titolo conta solo se il luogo dice soltanto "Remote".
  const senzaPaese = indicati.every((luogo) => SOLO_REMOTO.test(luogo));
  if (!senzaPaese) return null;
  if (ITALIA.test(titolo)) return 'Italia';
  return MONDO.test(titolo) ? 'Mondo' : null;
}

function areaConItalia(luoghi) {
  if (luoghi.length <= MASSIMO_PAESI_VICINI || luoghi.every((l) => ITALIA.test(l))) return 'Italia';
  return luoghi.length <= MASSIMO_PAESI_EUROPA ? 'Europa' : 'Mondo';
}
