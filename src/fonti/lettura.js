// Piccoli aiuti comuni ai lettori delle fonti.

const GIORNI_DI_VALIDITA = 60; // un annuncio più vecchio di solito è già stato assegnato
const GIORNO = 86_400_000;

export const recente = (data) => Date.now() - new Date(data).getTime() < GIORNI_DI_VALIDITA * GIORNO;

// Una lettura per volta, per non pesare sui siti. Una pagina appena cancellata non ferma le altre.
export async function unaAllaVolta(elementi, leggi) {
  const letti = [];
  let ultimoErrore;
  for (const elemento of elementi) {
    try {
      letti.push(await leggi(elemento));
    } catch (errore) {
      ultimoErrore = errore;
    }
  }
  if (ultimoErrore && !letti.length) throw ultimoErrore;
  return letti;
}

/** Legge i dati "JobPosting" che molti siti mettono nella pagina per i motori di ricerca. */
export function datiAnnuncio(html) {
  for (const [, testo] of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const trovato = [JSON.parse(testo)].flat().find((voce) => voce['@type'] === 'JobPosting');
      if (trovato) return trovato;
    } catch {
      // Un blocco scritto male non impedisce di leggere gli altri.
    }
  }
  throw new Error('dati dell\'annuncio non trovati');
}
