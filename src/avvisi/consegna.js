// Consegna una notifica al servizio del browser di chi si è iscritto.

import { cifra, firma } from './cifratura.js';

const CONTATTO = 'https://github.com/Lucytek/worklane';
const ATTESA_MASSIMA = 15_000;
const SECONDI_DI_CONSERVAZIONE = 24 * 3600; // se il telefono è spento, la notifica lo aspetta per un giorno

/** Restituisce false se l'iscrizione non esiste più e va tolta. */
export async function consegna(iscrizione, messaggio, chiavi) {
  const risposta = await fetch(iscrizione.endpoint, {
    method: 'POST',
    headers: {
      Authorization: firma(iscrizione.endpoint, chiavi, CONTATTO),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(SECONDI_DI_CONSERVAZIONE),
    },
    body: cifra(JSON.stringify(messaggio), iscrizione.keys),
    redirect: 'manual',
    signal: AbortSignal.timeout(ATTESA_MASSIMA),
  });
  if ([404, 410].includes(risposta.status)) return false;
  if (!risposta.ok) throw new Error(`notifica rifiutata, risposta ${risposta.status}`);
  return true;
}
