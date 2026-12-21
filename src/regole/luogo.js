// Decide se chi vive in Italia può fare il lavoro. Nel dubbio la risposta è no.

import { inFrasi } from '../testo.js';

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

// Frasi del testo che chiudono la porta all'Italia, anche quando la fonte indica "Europa" o "Mondo".
const PAESE_NOSTRO = '\\b(?:italy|italia|europe|europa|european union|unione europea|eu|eea)\\b';
const CANDIDATI = '\\b(?:candidat|applica|people|person|resident|employee|contractor|anyone)\\w*';
const NEGAZIONE = "(?:\\bunable to|\\bnot|\\bcannot|n['’]t|\\bnon)(?:\\s\\w+){0,3}?\\s";
const NON_ACCETTA = new RegExp(`${NEGAZIONE}(?:consider|accept|review|process|accett|valut).*${CANDIDATI}.*${PAESE_NOSTRO}`, 'i');
const NON_ASSUME = new RegExp(`${NEGAZIONE}(?:hir|employ|assum).*${PAESE_NOSTRO}`, 'i');
const NON_AMMESSI = new RegExp(`${CANDIDATI}.*${PAESE_NOSTRO}.*(?:not (?:be )?(?:eligible|considered|accepted)|ineligible|cannot apply|excluded|non (?:sono ammess|possono candidarsi))`, 'i');
// Dopo "tranne" deve esserci un elenco di paesi: "excluding bonuses, our team in Europe" non conta.
const TRANNE = /\b([Ee]xcept( for)?|[Ee]xcluding|[Ww]ith the exception of|[Tt]ranne|[Ee]ccetto|[Ee]sclus[aoie])([ ,]+(the|in|and|or|e|la|[A-Z][\w.]+))*[ ,]+(l['’])?(Italy|Italia|Europe|Europa|EU|EEA)(?=\s*([,.;:)]|(and|or|e|o)\b|$))/;
// "Non accettiamo candidati fuori dall'Europa" dice il contrario: l'Italia va bene.
const FUORI_DA = /\b(outside|other than|unless|without|non-(eu|eea|european)|fuori|senza|not (based|located|resid\w+|authori[sz]ed))\b/i;
// "17 $ l'ora nell'UE, tranne in Italia" riguarda il compenso, non chi può candidarsi.
const PARLA_DI_PAGA = /[$€£]|\b(rates?|salary|compensation|paga|compenso|stipendio)\b/i;

/** Dice se il testo dell'annuncio rifiuta chi vive in Italia. */
export function escludeItalia(descrizione) {
  return inFrasi(descrizione).some((frase) => {
    if (FUORI_DA.test(frase)) return false;
    if ([NON_ACCETTA, NON_ASSUME, NON_AMMESSI].some((forma) => forma.test(frase))) return true;
    return TRANNE.test(frase) && !PARLA_DI_PAGA.test(frase);
  });
}
