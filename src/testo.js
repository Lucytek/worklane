// Trasforma l'HTML degli annunci in testo semplice: il sito non inserisce mai HTML altrui nella pagina.
// Convenzioni del risultato: "# " apre un titolo, "• " una voce di elenco.

const ENTITA = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bull: '•', euro: '€', pound: '£',
  agrave: 'à', egrave: 'è', eacute: 'é', igrave: 'ì', ograve: 'ò', ugrave: 'ù', Egrave: 'È',
};

function carattere(codice) {
  return codice > 0 && codice <= 0x10ffff ? String.fromCodePoint(codice) : '';
}

export function decodificaEntita(testo) {
  return testo
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => carattere(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => carattere(Number(n)))
    .replace(/&(\w+);/g, (intero, nome) => ENTITA[nome] ?? intero);
}

export function htmlInTesto(html = '') {
  // Greenhouse manda l'HTML già codificato (&lt;p&gt;): va decodificato prima di togliere i tag.
  const sorgente = /<\w/.test(html) ? html : decodificaEntita(html);
  const senzaTag = sorgente
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/\r?\n/g, ' ')
    .replace(/<h[1-6][^>]*>/gi, '\n\n# ')
    .replace(/<p[^>]*>\s*<(strong|b)>([^<]{3,80})<\/\1>\s*<\/p>/gi, '\n\n# $2\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|ul|ol|h[1-6]|section|table|tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return pulisciRighe(decodificaEntita(senzaTag));
}

function pulisciRighe(testo) {
  return testo
    .replace(/[\u00a0\u200b\t ]+/g, ' ')
    .split('\n').map((riga) => riga.trim()).join('\n')
    .replace(/^(•|#)\s*\n+/gm, '$1 ')
    .replace(/^(•|#) ?$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function estratto(testo, lunghezza = 180) {
  const unica = testo.replace(/^(#|•) /gm, '').replace(/\s+/g, ' ');
  return unica.length <= lunghezza ? unica : unica.slice(0, unica.lastIndexOf(' ', lunghezza)) + '…';
}

/** Accorcia a fine paragrafo o a fine frase. */
export function accorcia(testo, lunghezza) {
  if (testo.length <= lunghezza) return testo;
  const taglio = Math.max(testo.lastIndexOf('\n', lunghezza), testo.lastIndexOf('. ', lunghezza) + 1);
  return `${testo.slice(0, taglio > 0 ? taglio : lunghezza).trim()}\n\n[Il testo continua nell'annuncio originale]`;
}

export function trovaEmail(testo) {
  return testo.match(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/i)?.[0] ?? null;
}

// Identificativo stabile: lo stesso annuncio mantiene lo stesso indirizzo a ogni aggiornamento.
export function impronta(testo) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of testo) {
    const codice = c.codePointAt(0);
    a = Math.imul(a ^ codice, 2654435761);
    b = Math.imul(b ^ codice, 1597334677);
  }
  const parte = (n) => (n >>> 0).toString(16).padStart(8, '0');
  return parte(a ^ (a >>> 16)) + parte(b ^ (b >>> 13));
}

/** Divide un testo in frasi: molte regole valgono solo dentro la stessa frase. */
export const inFrasi = (testo) => testo.split(/(?<=[.!?])\s|\n/);
