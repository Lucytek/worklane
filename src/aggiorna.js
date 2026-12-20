// Aggiorna gli annunci. Si usa dal server oppure a mano con "npm run aggiorna".

import { pathToFileURL } from 'node:url';
import { leggiConfig, leggiPrecedente, salva } from './archivio.js';
import { raccogli } from './raccolta.js';

const ATTESA_MASSIMA = 60_000;

async function scarica(indirizzo) {
  const risposta = await fetch(indirizzo, {
    headers: { 'User-Agent': 'Workline/0.1' },
    signal: AbortSignal.timeout(ATTESA_MASSIMA),
  });
  if (!risposta.ok) throw new Error(`risposta ${risposta.status}`);
  return risposta;
}

const rete = {
  json: async (indirizzo) => (await scarica(indirizzo)).json(),
  testo: async (indirizzo) => (await scarica(indirizzo)).text(),
};

export async function aggiorna() {
  const precedente = await leggiPrecedente();
  const risultato = await raccogli({
    aziende: await leggiConfig('aziende'),
    bacheche: await leggiConfig('bacheche'),
    escluse: await leggiConfig('escluse'),
    precedenti: precedente?.annunci,
    rete,
  });
  await salva(risultato);
  for (const fonte of risultato.fonti.filter((f) => f.errore)) {
    console.error(`${fonte.nome}: ${fonte.errore}`);
  }
  console.log(`${risultato.aggiornato}: ${risultato.annunci.length} annunci pubblicati`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await aggiorna();
