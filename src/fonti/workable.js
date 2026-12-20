// Workable: gli annunci di migliaia di aziende, raccolti in un solo elenco pubblico.
// Ci si candida dal modulo dell'azienda, senza creare un account.

import { recente } from './lettura.js';

const ELENCO = 'https://jobs.workable.com/api/v1/jobs';
const PAGINE_MASSIME = 40; // limite di sicurezza: di solito ne bastano una ventina

async function tuttiGliAnnunci(rete) {
  const annunci = [];
  let segnalibro = '';
  for (let pagina = 1; pagina <= PAGINE_MASSIME; pagina++) {
    const parametri = new URLSearchParams({ location: 'Italy', workplace: 'remote' });
    if (segnalibro) parametri.set('pageToken', segnalibro);
    const { jobs, nextPageToken } = await rete.json(`${ELENCO}?${parametri}`);
    annunci.push(...jobs);
    if (!nextPageToken || !jobs.length) break;
    segnalibro = nextPageToken;
  }
  return annunci;
}

export const workable = {
  chiave: 'workable',
  nome: 'Workable',
  oreMinime: 5, // sono una ventina di pagine: si leggono un aggiornamento sì e uno no
  async leggi(rete) {
    const annunci = await tuttiGliAnnunci(rete);
    return annunci
      .filter((a) => a.workplace === 'remote' && recente(a.updated))
      .map((a) => ({
        titolo: a.title,
        azienda: a.company.title,
        // "TELECOMMUTE" non è un luogo: dice solo che il lavoro è da remoto.
        luoghi: a.locations.filter((luogo) => luogo !== 'TELECOMMUTE'),
        tipo: a.employmentType,
        html: [a.description, a.requirementsSection, a.benefitsSection].filter(Boolean).join(''),
        pubblicato: a.updated,
        pagina: a.url,
        candidatura: a.url,
        contatto: 'modulo',
      }));
  },
};
