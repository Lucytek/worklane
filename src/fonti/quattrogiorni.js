// 4dayweek.io: nonostante il nome, raccoglie anche posti con orario normale.
// L'API è gratuita e senza chiave; chiede solo di citare il sito.

import { pagaDaCifre } from '../regole/paga.js';
import { recente } from './lettura.js';

const API = 'https://4dayweek.io/api/v2/jobs';
const PAGINE_PER_ZONA = 15;

async function annunciConPaga(rete, zona) {
  const annunci = [];
  for (let pagina = 1; pagina <= PAGINE_PER_ZONA; pagina++) {
    const parametri = new URLSearchParams({ country: zona, work_arrangement: 'remote', salary_min: 1, limit: 100, page: pagina });
    const { data, has_more: altre } = await rete.json(`${API}?${parametri}`);
    annunci.push(...data);
    if (!altre) break;
  }
  return annunci;
}

// I testi sono in Markdown: basta riconoscere titoli, elenchi e a capo.
function inHtml(markdown) {
  return markdown
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/\*\*|__/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .split('\n')
    .map(rigaInHtml)
    .join('');
}

function rigaInHtml(riga) {
  const titolo = riga.match(/^\s*#+\s+(.+)$/);
  if (titolo) return `<h3>${titolo[1]}</h3>`;
  const voce = riga.match(/^\s*[-*]\s+(.+)$/);
  return voce ? `<li>${voce[1]}</li>` : `<p>${riga}</p>`;
}

export const quattroGiorni = {
  chiave: '4dayweek',
  nome: '4dayweek.io',
  oreMinime: 3, // il sito cambia poche volte al giorno
  async leggi(rete) {
    const annunci = [...await annunciConPaga(rete, 'Italy'), ...await annunciConPaga(rete, 'Europe')];
    const unici = new Map(annunci.map((a) => [a.id, a]));
    return [...unici.values()].filter((a) => recente(a.posted_at)).map((a) => ({
      titolo: a.title,
      azienda: a.company?.name ?? 'Azienda non indicata',
      // Se manca il paese, l'annuncio vale per tutto il continente.
      luoghi: a.locations.filter((l) => l.work_arrangement === 'remote').map((l) => l.country || l.continent),
      tipo: a.contract_type ?? a.schedule_type,
      html: inHtml(a.description),
      // Le cifre sono in centesimi.
      paga: pagaDaCifre({ min: a.salary_min / 100, max: a.salary_max / 100, valuta: a.salary_currency, periodo: a.salary_period }),
      pubblicato: a.posted_at,
      pagina: a.url,
      candidatura: a.url,
      contatto: 'account',
    }));
  },
};
