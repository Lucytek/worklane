// Lettura e scrittura dei dati su disco, nella cartella "dati".

import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preparaFile } from './raccolta.js';

const RADICE = fileURLToPath(new URL('..', import.meta.url));
export const CARTELLA_DATI = path.join(RADICE, 'dati');

/** Legge un file della cartella "config": "aziende" oppure "escluse". */
export async function leggiConfig(nome) {
  return JSON.parse(await readFile(path.join(RADICE, 'config', `${nome}.json`), 'utf8'));
}

/** Restituisce l'ultima raccolta completa di descrizioni, o null se non esiste ancora. */
export async function leggiPrecedente() {
  let elenco;
  try {
    elenco = JSON.parse(await readFile(path.join(CARTELLA_DATI, 'annunci.json'), 'utf8'));
  } catch {
    return null;
  }
  // Dati di una versione precedente, senza la paga divisa in cifre: si riparte da una raccolta nuova.
  if (!elenco.annunci.every((annuncio) => annuncio.paga?.min)) return null;
  const annunci = await Promise.all(elenco.annunci.map(aggiungiDescrizione));
  return { annunci: annunci.filter(Boolean), aggiornato: elenco.aggiornato, fonti: await leggiFonti() };
}

// Serve a sapere quando è stata letta ogni fonte.
async function leggiFonti() {
  try {
    return JSON.parse(await readFile(path.join(CARTELLA_DATI, 'fonti.json'), 'utf8')).fonti;
  } catch {
    return [];
  }
}

async function aggiungiDescrizione(annuncio) {
  try {
    const testo = await readFile(path.join(CARTELLA_DATI, 'testi', `${annuncio.id}.json`), 'utf8');
    return { ...annuncio, ...JSON.parse(testo) };
  } catch {
    return null;
  }
}

export async function salva(risultato) {
  await mkdir(path.join(CARTELLA_DATI, 'testi'), { recursive: true });
  const { 'annunci.json': elenco, ...altri } = preparaFile(risultato);
  for (const [nome, contenuto] of Object.entries(altri)) await scrivi(nome, contenuto);
  // L'elenco va scritto per ultimo: quando compare, tutte le descrizioni esistono già.
  await scrivi('annunci.json', elenco);
  await togliVecchi(new Set(risultato.annunci.map((a) => `${a.id}.json`)));
}

// Si scrive a parte e poi si rinomina, così chi visita il sito non legge mai un file a metà.
async function scrivi(nome, contenuto) {
  const destinazione = path.join(CARTELLA_DATI, nome);
  await writeFile(`${destinazione}.nuovo`, JSON.stringify(contenuto));
  await rename(`${destinazione}.nuovo`, destinazione);
}

async function togliVecchi(attuali) {
  const cartella = path.join(CARTELLA_DATI, 'testi');
  for (const nome of await readdir(cartella)) {
    if (!attuali.has(nome)) await rm(path.join(cartella, nome));
  }
}
