// La paga si mostra solo se è scritta dalla fonte: Workline non fa mai stime.
// Ogni paga diventa { min, max, valuta, periodo }, così il sito le mostra tutte allo stesso modo.

const PERIODI = [
  ['ora', /hour|\bhr\b|\bor(a|ari[ao])\b|\/\s?h\b/i],
  ['giorno', /\bday|daily|giorn/i],
  ['settimana', /week|settiman/i],
  ['mese', /month|\bmes[ei]\b|mensil/i],
  ['anno', /year|annual|annum|\bann[ou]\b|annu[ao]|\bral\b/i],
];
// Fuori da questi limiti la cifra è quasi certamente un errore di chi pubblica.
const LIMITI = { ora: [2, 1000], giorno: [15, 5000], settimana: [50, 20_000], mese: [100, 100_000], anno: [5000, 5_000_000] };
const SOGLIA_ANNUALE = 15_000; // nei posti di lavoro una cifra così alta è sempre annuale

const SIMBOLI = { '€': 'EUR', euro: 'EUR', '£': 'GBP', $: 'USD', 'ca$': 'CAD', 'a$': 'AUD' };
const VALUTA = '(?:€|£|(?:CA|A|US)?\\$|\\b(?:EUR|USD|GBP)\\b)';
const VALUTA_DOPO = '(?:€|EUR\\b|euro\\b|USD\\b|GBP\\b)';
const CIFRA = '\\d(?:[\\d.,]*\\d)?\\s?k?';
const INTERVALLO = new RegExp(
  `${VALUTA}\\s?${CIFRA}\\s?(?:-|–|—|to|a)\\s?${VALUTA}?\\s?${CIFRA}(?:\\s?${VALUTA_DOPO})?` +
  `|${CIFRA}\\s?€?\\s?(?:-|–|—)\\s?${CIFRA}\\s?${VALUTA_DOPO}`, 'gi');
const CIFRA_CON_VALUTA = new RegExp(
  `${VALUTA}\\s?${CIFRA}(?:\\s?(?:-|–|—|to)\\s?${VALUTA}?\\s?${CIFRA})?` +
  `|${CIFRA}(?:\\s?(?:-|–|—)\\s?${CIFRA})?\\s?${VALUTA_DOPO}`, 'gi');

const PARLA_DI_PAGA = /salary|compensation|\bpay\b|\brate\b|\bral\b|retribuzion|stipendi|compenso|\bote\b|base range/i;
const PARLA_DI_COMPENSO = /budget|\bpa(y|id|ying|yment)\b|\brates?\b|fixed|compens|offer|hour|\/\s?hr|\bpago\b|prezzo/i;
const PAGA_BASE = /salary|\bral\b|retribuzion|stipendio/i;
// "Budget di 2.000 € per la formazione" è un benefit, non la paga.
const ALTRO_DENARO = /budget|stipend\b|allowance|bonus|benefit|reward|valuation|funding|revenue|credit|buono|welfare/i;
// Una paga valida solo negli Stati Uniti trarrebbe in inganno chi vive in Italia.
const PAGA_USA = /\bU\.?S\.?A?\b(?!\s?\$)|United States/;
const GRANDI_SOMME = /^\s?(m|mln|bn|b|million|billion|milioni|miliardi)\b/i;
const PERIODO_SUBITO_DOPO = /^\s?(?:(?:gross|net|lord[io]|nett[io]|usd|eur|gbp)\s?)?(?:\/|per |an? |all'|al |l'|each )\s?(hour|hr|h|ora|day|giorno|week|settimana|month|mese|year|annum|anno)\b/i;

// "Monthly rate (2.000-3.000 $)": il periodo è scritto prima della cifra.
const PERIODO_POCO_PRIMA = /\b(hourly|daily|weekly|monthly|annual|yearly|mensile|annu[ao]|annuale|orari[ao])\b[^.\n\d]{0,25}$/i;

const trovaPeriodo = (testo) => PERIODI.find(([, forma]) => forma.test(testo ?? ''))?.[0] ?? null;

/** Crea la paga da cifre già separate. Restituisce null se mancano o non sono credibili. */
export function pagaDaCifre({ min, max, valuta, periodo }) {
  const cifre = [Number(min), Number(max)].filter((n) => n > 0).sort((a, b) => a - b);
  if (!cifre.length || !valuta) return null;
  const paga = { min: cifre[0], max: cifre.at(-1), valuta: valuta.toUpperCase(), periodo: trovaPeriodo(periodo) };
  const [minimo, massimo] = LIMITI[paga.periodo] ?? [1, Infinity];
  return paga.min >= minimo && paga.max <= massimo ? paga : null;
}

/** Legge una paga già scritta come testo: "€60K - €80K", "$50-85 /hour". */
export function pagaDaTesto(testo, periodo) {
  const numeri = [...testo.matchAll(/(\d(?:[\d.,]*\d)?)\s?(k\b|k(?=[€$£]))?/gi)].slice(0, 2);
  const simbolo = testo.match(/CA\$|A\$|€|£|\$|euro\b|\b[A-Z]{3}\b/i)?.[0];
  if (!numeri.length || !simbolo) return null;
  // In "$50-85k" le migliaia valgono per entrambe le cifre.
  const migliaia = numeri.at(-1)[2];
  const cifre = numeri.map(([, numero, k]) => inNumero(numero, k ?? (Number(numero) < 1000 ? migliaia : null)));
  return pagaDaCifre({
    min: cifre[0],
    max: cifre[1],
    valuta: SIMBOLI[simbolo.toLowerCase()] ?? simbolo,
    periodo: periodo ?? trovaPeriodo(testo) ?? '',
  });
}

function inNumero(testo, migliaia) {
  if (migliaia) return parseFloat(testo.replace(',', '.')) * 1000;
  // Un separatore seguito da tre cifre divide le migliaia: 35.000 oppure 35,000.
  return parseFloat(testo.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.'));
}

/** I posti di lavoro spesso scrivono "60.000 €" senza precisare che è la cifra annuale. */
export function completaPeriodo(paga) {
  if (!paga || paga.periodo || paga.min < SOGLIA_ANNUALE) return paga;
  return { ...paga, periodo: 'anno' };
}

/** Nelle commissioni la paga è spesso una cifra sola: "pay is 200€", "budget: $500". */
export function pagaDiCommissione(testo) {
  for (const { cifra, prima, dopo } of cifreNelTesto(testo, CIFRA_CON_VALUTA)) {
    if (!PARLA_DI_COMPENSO.test(prima.slice(-60) + cifra + dopo.slice(0, 25))) continue;
    const paga = pagaDaTesto(cifra, dopo.match(PERIODO_SUBITO_DOPO)?.[0]);
    if (paga) return paga;
  }
  return null;
}

/** Nei posti di lavoro cerca prima un intervallo, poi una cifra sola chiaramente legata alla paga. */
export function pagaDalTesto(testo, { serveContesto = true } = {}) {
  for (const { cifra, prima, dopo } of cifreNelTesto(testo, INTERVALLO)) {
    const contesto = prima + cifra + dopo;
    const periodo = dopo.match(PERIODO_SUBITO_DOPO)?.[0] ?? prima.match(PERIODO_POCO_PRIMA)?.[1];
    // Un intervallo "all'ora" è una paga anche se vicino non c'è scritto "salary".
    const eCompenso = !serveContesto || PARLA_DI_PAGA.test(contesto) || trovaPeriodo(periodo) === 'ora';
    if (!eCompenso || PAGA_USA.test(contesto)) continue;
    const paga = completaPeriodo(pagaDaTesto(cifra, periodo));
    if (paga?.periodo) return paga;
  }
  return cifraSola(testo);
}

function cifraSola(testo) {
  for (const { cifra, prima, dopo } of cifreNelTesto(testo, CIFRA_CON_VALUTA)) {
    const vicino = prima.slice(-50);
    if (!PARLA_DI_PAGA.test(vicino) || ALTRO_DENARO.test(vicino) || PAGA_USA.test(vicino)) continue;
    const periodo = dopo.match(PERIODO_SUBITO_DOPO)?.[0];
    if (!periodo && !PAGA_BASE.test(vicino)) continue;
    const paga = completaPeriodo(pagaDaTesto(cifra, periodo));
    if (paga?.periodo) return paga;
  }
  return null;
}

function* cifreNelTesto(testo, forma) {
  for (const trovato of testo.matchAll(forma)) {
    const fine = trovato.index + trovato[0].length;
    const dopo = testo.slice(fine, fine + 80);
    if (!GRANDI_SOMME.test(dopo)) {
      yield { cifra: trovato[0], prima: testo.slice(Math.max(0, trovato.index - 150), trovato.index), dopo };
    }
  }
}
