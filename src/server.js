// Serve il sito e aggiorna gli annunci a intervalli regolari.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as attesa } from 'node:timers/promises';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { aggiorna } from './aggiorna.js';
import { CARTELLA_DATI, leggiPrecedente } from './archivio.js';

const PORTA = Number(process.env.PORT ?? 3000);
const INTERVALLO = Number(process.env.MINUTI_AGGIORNAMENTO ?? 30) * 60_000;
const CARTELLA_SITO = fileURLToPath(new URL('../public', import.meta.url));
const comprimi = promisify(gzip);

const TIPI = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const SICUREZZA = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

/** Traduce l'indirizzo richiesto in un file, o null se esce dalle cartelle pubbliche. */
function trovaFile(indirizzo) {
  const percorso = decodeURIComponent(new URL(indirizzo, 'http://sito').pathname);
  const neiDati = percorso.startsWith('/dati/');
  const cartella = neiDati ? CARTELLA_DATI : CARTELLA_SITO;
  const richiesto = neiDati ? percorso.slice('/dati'.length) : percorso;
  const file = path.join(cartella, richiesto === '/' ? 'index.html' : richiesto);
  return file.startsWith(cartella + path.sep) && TIPI[path.extname(file)] ? file : null;
}

async function rispondi(richiesta, risposta) {
  if (!['GET', 'HEAD'].includes(richiesta.method)) return risposta.writeHead(405).end();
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

async function aggiornaSenzaFermarsi() {
  try {
    await aggiorna();
  } catch (errore) {
    console.error('Aggiornamento non riuscito:', errore);
  }
}

async function tieniAggiornato() {
  const precedente = await leggiPrecedente();
  const eta = precedente ? Date.now() - new Date(precedente.aggiornato).getTime() : Infinity;
  // Dopo un riavvio non si rilegge tutto se i dati sono ancora freschi.
  if (eta < INTERVALLO) await attesa(INTERVALLO - eta);
  for (;;) {
    await aggiornaSenzaFermarsi();
    await attesa(INTERVALLO);
  }
}

createServer(rispondi).listen(PORTA, () => {
  console.log(`Workline attivo sulla porta ${PORTA}`);
  tieniAggiornato();
});
