// Scrive la paga in modo leggibile: "1.800 – 2.200 €" e, a parte, "al mese".

const SIMBOLI = { EUR: '€', USD: '$', GBP: '£' };
const OGNI = { ora: "l'ora", giorno: 'al giorno', settimana: 'a settimana', mese: 'al mese', anno: "l'anno" };

const numero = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2, useGrouping: 'always' });

export function cifra({ min, max, valuta }) {
  const importo = min === max ? numero.format(min) : `${numero.format(min)} – ${numero.format(max)}`;
  return `${importo}\u00a0${SIMBOLI[valuta] ?? valuta}`; // spazio che non va a capo
}

export function ogniQuanto(annuncio) {
  if (annuncio.paga.periodo) return OGNI[annuncio.paga.periodo];
  return annuncio.genere === 'commissione' ? 'per il lavoro' : '';
}

/** Per le paghe annuali: la stessa cifra divisa per dodici, o null. */
export function alMese({ min, max, valuta, periodo }) {
  if (periodo !== 'anno') return null;
  const mensile = (annuale) => Math.round(annuale / 120) * 10;
  return `circa ${cifra({ min: mensile(min), max: mensile(max), valuta })} al mese, di solito lordi`;
}
