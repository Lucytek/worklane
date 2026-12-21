// Legge tutte le fonti, applica le regole e produce l'elenco finale.
// Non tocca disco né rete direttamente: la rete arriva da fuori, così si può provare ovunque.

import { fonteAzienda } from './fonti/aziende.js';
import { daOvunque, himalayas, himalayasRecenti, jobicy, remotive } from './fonti/raccolte.js';
import { quattroGiorni } from './fonti/quattrogiorni.js';
import { workable } from './fonti/workable.js';
import { crebs, freelanceboard, portaleLavoro } from './fonti/italiane.js';
import { hackerNews } from './fonti/hackernews.js';
import { fonteBacheca } from './fonti/bacheche.js';
import { areaDiLavoro, escludeItalia } from './regole/luogo.js';
import { cittaCitata } from './regole/citta.js';
import { motivoEsclusione, prevedeIncontri } from './regole/qualita.js';
import { categoria, lingua, tipoDiRapporto } from './regole/classifica.js';
import { eTempoPieno, motivoNonCommissione, tipoDiCommissione } from './regole/commissioni.js';
import { completaPeriodo, pagaDalTesto, pagaDaTesto, pagaDiCommissione } from './regole/paga.js';
import { accorcia, decodificaEntita, estratto, htmlInTesto, impronta } from './testo.js';

const FONTI_INSIEME = 3;
const ORE_DI_TOLLERANZA = 24;
// Dei messaggi dei forum si mostra solo la prima parte: il resto si legge nella pagina dell'autore.
const LUNGHEZZA_COMMISSIONE = 2000;

export async function raccogli({ aziende, bacheche = [], escluse = [], rete, precedente, adesso = new Date() }) {
  const nomiEsclusi = new Set(escluse.map((nome) => nome.toLowerCase()));
  const ammesso = (annuncio) => !nomiEsclusi.has(annuncio.azienda.toLowerCase());
  // Le aziende vengono prima: a parità di annuncio vince il contatto diretto.
  const fonti = [
    ...aziende.map(fonteAzienda), workable, hackerNews, portaleLavoro, crebs, freelanceboard,
    ...bacheche.map(fonteBacheca), remotive, jobicy, daOvunque, quattroGiorni, himalayas, himalayasRecenti,
  ];
  const esiti = await aGruppi(fonti, FONTI_INSIEME, (fonte) => leggiFonte(fonte, rete, precedente ?? { annunci: [], fonti: [] }, adesso));
  return {
    aggiornato: adesso.toISOString(),
    annunci: senzaDoppioni(esiti.flatMap((e) => e.annunci).filter(ammesso)),
    fonti: esiti.map(({ annunci, ...resoconto }) => ({ ...resoconto, pubblicati: annunci.length })),
  };
}

async function leggiFonte(fonte, rete, precedente, adesso) {
  const base = { chiave: fonte.chiave, nome: fonte.nome };
  const giaLetti = precedente.annunci.filter((a) => a.origine === fonte.chiave);
  const ultima = precedente.fonti.find((f) => f.chiave === fonte.chiave);
  // Ogni fonte dice ogni quanto si può leggere: prima di allora si tengono gli annunci che ci sono già.
  if (ultima?.letta && oreTra(ultima.letta, adesso) < (fonte.oreMinime ?? 0)) return { ...ultima, annunci: giaLetti };
  try {
    const grezzi = await fonte.leggi(rete);
    const esiti = grezzi.map((grezzo) => valuta(grezzo, fonte, adesso));
    return {
      ...base,
      letta: adesso.toISOString(),
      annunci: esiti.filter((e) => e.annuncio).map((e) => e.annuncio),
      scartati: conta(esiti.filter((e) => e.scarto).map((e) => e.scarto)),
    };
  } catch (errore) {
    return { ...base, errore: errore.message, annunci: ancoraRecenti(giaLetti, adesso), scartati: {} };
  }
}

// Se una fonte non risponde si tengono i suoi annunci per un giorno, poi spariscono.
function ancoraRecenti(annunci, adesso) {
  return annunci.filter((a) => oreTra(a.verificato, adesso) < ORE_DI_TOLLERANZA);
}

const oreTra = (data, adesso) => (adesso - new Date(data)) / 3_600_000;

function valuta(grezzo, fonte, adesso) {
  const titolo = decodificaEntita(grezzo.titolo ?? '').trim();
  const descrizione = htmlInTesto(grezzo.html);
  const luoghi = grezzo.luoghi.filter(Boolean).map((luogo) => luogo.trim());
  const area = areaDiLavoro(luoghi, titolo);
  const codiceLingua = lingua(descrizione);

  if (!titolo || !descrizione || !/^https:\/\//.test(grezzo.candidatura ?? '')) return { scarto: 'dati incompleti' };
  if (!area || escludeItalia(descrizione)) return { scarto: "non aperto all'Italia" };
  if (fonte.soloItalia && area !== 'Italia') return { scarto: "non specifico per l'Italia" };
  if (!['it', 'en'].includes(codiceLingua)) return { scarto: 'altra lingua' };
  const motivo = motivoEsclusione(titolo, descrizione)
    ?? (fonte.commissioni ? motivoNonCommissione(titolo, descrizione) : null);
  if (motivo) return { scarto: motivo };

  const richiesta = Boolean(fonte.commissioni || grezzo.commissione);
  const commissione = richiesta && !eTempoPieno(titolo, descrizione);
  const pagaDichiarata = leggiPagaDichiarata(grezzo.paga, commissione);
  const paga = pagaDichiarata ?? (richiesta ? pagaDiCommissione(`${titolo}\n${descrizione}`) : pagaDalTesto(descrizione));
  if (!paga) return { scarto: 'paga non indicata' };
  return {
    annuncio: {
      id: impronta(`${fonte.famiglia ?? fonte.chiave}|${grezzo.pagina}`),
      origine: fonte.chiave,
      genere: commissione ? 'commissione' : 'posto',
      titolo,
      azienda: decodificaEntita(grezzo.azienda).trim(),
      area,
      luoghi: luoghiLeggibili(luoghi),
      citta: cittaCitata(titolo, luoghi.join(', '), descrizione),
      tipo: commissione ? tipoDiCommissione(titolo, descrizione) : tipoDiRapporto(grezzo.tipo, titolo),
      categoria: categoria(titolo),
      lingua: codiceLingua,
      paga,
      pagaDalTesto: !pagaDichiarata,
      incontri: prevedeIncontri(descrizione),
      contatto: grezzo.contatto,
      email: grezzo.email,
      candidatura: grezzo.candidatura,
      fonte: { nome: fonte.nome, pagina: grezzo.pagina },
      pubblicato: new Date(grezzo.pubblicato ?? adesso).toISOString(),
      verificato: adesso.toISOString(),
      estratto: estratto(descrizione),
      descrizione: richiesta ? accorcia(descrizione, LUNGHEZZA_COMMISSIONE) : descrizione,
    },
  };
}

// Alcune fonti danno la paga già divisa in cifre, altre come testo.
function leggiPagaDichiarata(paga, commissione) {
  const letta = typeof paga === 'string' ? pagaDaTesto(paga) : paga ?? null;
  return commissione ? letta : completaPeriodo(letta);
}

function luoghiLeggibili(luoghi) {
  const unici = [...new Set(luoghi)];
  return unici.length <= 4 ? unici.join(', ') : `${unici.slice(0, 3).join(', ')} e altri ${unici.length - 3}`;
}

function senzaDoppioni(annunci) {
  const visti = new Map();
  for (const annuncio of annunci) {
    const chiave = `${annuncio.azienda}|${annuncio.titolo}`.toLowerCase().replace(/\s+/g, ' ');
    if (!visti.has(chiave)) visti.set(chiave, annuncio);
  }
  return [...visti.values()];
}

function conta(valori) {
  const totali = {};
  for (const valore of valori) totali[valore] = (totali[valore] ?? 0) + 1;
  return totali;
}

async function aGruppi(elementi, quanti, azione) {
  const risultati = new Array(elementi.length);
  let prossimo = 0;
  const lavoratore = async () => {
    while (prossimo < elementi.length) {
      const indice = prossimo++;
      risultati[indice] = await azione(elementi[indice]);
    }
  };
  await Promise.all(Array.from({ length: quanti }, lavoratore));
  return risultati;
}

/** Divide il risultato nei file letti dal sito: un elenco leggero e un file per ogni descrizione. */
export function preparaFile({ aggiornato, annunci, fonti }) {
  const elenco = annunci.map(({ descrizione, ...resto }) => resto);
  const file = { 'annunci.json': { aggiornato, annunci: elenco }, 'fonti.json': { aggiornato, fonti } };
  for (const { id, descrizione } of annunci) file[`testi/${id}.json`] = { descrizione };
  return file;
}
