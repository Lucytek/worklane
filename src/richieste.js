// Risponde ai browser: i file del sito, le offerte e le iscrizioni agli avvisi.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { CARTELLA_DATI } from './archivio.js';
import { IscrizioneNonValida } from './avvisi/avvisi.js';

const CARTELLA_SITO = fileURLToPath(new URL('../public', import.meta.url));
// Della cartella "dati" escono solo questi file: tutto il resto, come le iscrizioni agli avvisi, è privato.
const DATI_PUBBLICI = /^\/dati\/((annunci|fonti)\.json|testi\/[\w-]+\.json)$/;
const MASSIMO_RICHIESTA = 4096;
const comprimi = promisify(gzip);

const TIPI = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const SICUREZZA = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

/** Traduce l'indirizzo richiesto in un file, o null se non è pubblico. */
export function trovaFile(indirizzo) {
  const percorso = decodeURIComponent(new URL(indirizzo, 'http://sito').pathname);
  if (percorso.startsWith('/dati/')) {
    return DATI_PUBBLICI.test(percorso) ? path.join(CARTELLA_DATI, percorso.slice('/dati'.length)) : null;
  }
  const file = path.join(CARTELLA_SITO, percorso === '/' ? 'index.html' : percorso);
  return file.startsWith(CARTELLA_SITO + path.sep) && TIPI[path.extname(file)] ? file : null;
}

export function creaRisposte(avvisi) {
  return async (richiesta, risposta) => {
    if (richiesta.url === '/avvisi/chiave') return rispondiJson(risposta, { chiave: avvisi.chiavePubblica });
    if (richiesta.url === '/avvisi') return gestisciIscrizione(richiesta, risposta, avvisi);
    if (!['GET', 'HEAD'].includes(richiesta.method)) return risposta.writeHead(405, SICUREZZA).end();
    return inviaFile(richiesta, risposta);
  };
}

async function inviaFile(richiesta, risposta) {
  try {
    const file = trovaFile(richiesta.url);
    if (!file) return risposta.writeHead(404, SICUREZZA).end('Pagina non trovata');
    const compresso = /\bgzip\b/.test(richiesta.headers['accept-encoding'] ?? '');
    const contenuto = await readFile(file);
    risposta.writeHead(200, {
      ...SICUREZZA,
      'Content-Type': TIPI[path.extname(file)],
      'Cache-Control': 'no-cache',
      Vary: 'Accept-Encoding',
      ...(compresso && { 'Content-Encoding': 'gzip' }),
    });
    risposta.end(compresso ? await comprimi(contenuto) : contenuto);
  } catch {
    if (!risposta.headersSent) risposta.writeHead(404, SICUREZZA);
    risposta.end('Pagina non trovata');
  }
}

function rispondiJson(risposta, dati) {
  risposta.writeHead(200, { ...SICUREZZA, 'Content-Type': TIPI['.json'], 'Cache-Control': 'no-cache' });
  risposta.end(JSON.stringify(dati));
}

async function gestisciIscrizione(richiesta, risposta, avvisi) {
  const fine = (codice) => risposta.writeHead(codice, SICUREZZA).end();
  if (!['POST', 'DELETE'].includes(richiesta.method)) return fine(405);
  // Con questo tipo di contenuto il browser non lascia scrivere qui le pagine di altri siti.
  if (!richiesta.headers['content-type']?.startsWith('application/json')) return fine(415);
  try {
    const dati = JSON.parse(await leggiCorpo(richiesta));
    if (richiesta.method === 'POST') await avvisi.iscrivi(dati);
    else await avvisi.disiscrivi(dati.endpoint);
    return fine(204);
  } catch (errore) {
    if (errore instanceof SyntaxError || errore instanceof TypeError || errore instanceof IscrizioneNonValida) return fine(400);
    console.error('Iscrizione agli avvisi non riuscita:', errore);
    return fine(500);
  }
}

async function leggiCorpo(richiesta) {
  const pezzi = [];
  let lunghezza = 0;
  for await (const pezzo of richiesta) {
    lunghezza += pezzo.length;
    if (lunghezza > MASSIMO_RICHIESTA) throw new IscrizioneNonValida('richiesta troppo lunga');
    pezzi.push(pezzo);
  }
  return Buffer.concat(pezzi).toString('utf8');
}
