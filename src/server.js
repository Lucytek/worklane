// Avvia il sito, aggiorna gli annunci a intervalli regolari e avvisa chi si è iscritto.

import { createServer } from 'node:http';
import { setTimeout as attesa } from 'node:timers/promises';
import { aggiorna } from './aggiorna.js';
import { archivioAvvisi, leggiPrecedente } from './archivio.js';
import { creaAvvisi } from './avvisi/avvisi.js';
import { consegna } from './avvisi/consegna.js';
import { creaRisposte } from './richieste.js';

const PORTA = Number(process.env.PORT ?? 3000);
const INTERVALLO = Number(process.env.MINUTI_AGGIORNAMENTO ?? 30) * 60_000;

async function aggiornaSenzaFermarsi(avvisi) {
  try {
    await avvisi.annuncia(await aggiorna());
  } catch (errore) {
    console.error('Aggiornamento non riuscito:', errore);
  }
}

async function tieniAggiornato(avvisi) {
  const precedente = await leggiPrecedente();
  const eta = precedente ? Date.now() - new Date(precedente.aggiornato).getTime() : Infinity;
  // Dopo un riavvio non si rilegge tutto se i dati sono ancora freschi.
  if (eta < INTERVALLO) await attesa(INTERVALLO - eta);
  for (;;) {
    await aggiornaSenzaFermarsi(avvisi);
    await attesa(INTERVALLO);
  }
}

const avvisi = await creaAvvisi({ archivio: archivioAvvisi, consegna });
createServer(creaRisposte(avvisi)).listen(PORTA, () => {
  console.log(`Worklane attivo sulla porta ${PORTA}`);
  tieniAggiornato(avvisi);
});
