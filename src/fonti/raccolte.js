// Siti che raccolgono annunci da remoto e permettono di mostrarli citando la fonte.
// Per candidarsi può servire un account gratuito: il sito lo segnala accanto all'annuncio.

import { pagaDaCifre } from '../regole/paga.js';
import { campiXml, vociRss } from './xml.js';

const PAGINE_HIMALAYAS = 110; // limite di sicurezza: di solito gli annunci con la paga finiscono prima
const PAGINE_RECENTI = 4; // coprono circa un giorno di nuovi annunci
const ERRORI_TOLLERATI = 4;
// Ricerche mirate per far emergere gli annunci in italiano, con quante pagine leggere per ognuna.
const RICERCHE_ITALIANE = {
  italian: 4, italy: 4, 'partita iva': 2, 'full remote': 2, 'assistenza clienti': 1, 'smart working': 1, 'da remoto': 1,
  interprete: 1, italiano: 1, consulente: 1, sviluppatore: 1, psicologo: 1, 'call center': 1, commerciale: 1,
};
const GIORNI_MASSIMI = 60;

function ancoraValido(pubblicato, scadenza) {
  const adesso = Date.now();
  const recente = adesso - new Date(pubblicato).getTime() < GIORNI_MASSIMI * 86_400_000;
  return recente && (!scadenza || new Date(scadenza).getTime() > adesso);
}

export const jobicy = {
  chiave: 'jobicy',
  nome: 'Jobicy',
  oreMinime: 1,
  async leggi(rete) {
    const { jobs } = await rete.json('https://jobicy.com/api/v2/remote-jobs?count=100&geo=italy');
    return jobs.filter((a) => ancoraValido(a.pubDate, a.expiryDate)).map((a) => ({
      titolo: a.jobTitle,
      azienda: a.companyName,
      luoghi: a.jobGeo.split(',').map((l) => l.trim()),
      tipo: [a.jobType].flat().join(' '),
      html: a.jobDescription,
      paga: pagaDaCifre({ min: a.salaryMin, max: a.salaryMax, valuta: a.salaryCurrency, periodo: a.salaryPeriod }),
      pubblicato: a.pubDate,
      pagina: a.url,
      candidatura: a.url,
      contatto: 'account',
    }));
  },
};

export const remotive = {
  chiave: 'remotive',
  nome: 'Remotive',
  oreMinime: 6, // Remotive chiede di non leggere più di 4 volte al giorno
  async leggi(rete) {
    const { jobs } = await rete.json('https://remotive.com/api/remote-jobs');
    return jobs.filter((a) => ancoraValido(a.publication_date)).map((a) => ({
      titolo: a.title,
      azienda: a.company_name,
      luoghi: a.candidate_required_location.split(',').map((l) => l.trim()),
      tipo: a.job_type,
      html: a.description,
      paga: a.salary,
      pubblicato: a.publication_date,
      pagina: a.url,
      candidatura: a.url,
      contatto: 'account',
    }));
  },
};

// Solo lavori che si possono fare da qualsiasi paese.
export const daOvunque = {
  chiave: 'daovunque',
  nome: 'Real Work From Anywhere',
  oreMinime: 1,
  async leggi(rete) {
    const voci = vociRss(await rete.testo('https://www.realworkfromanywhere.com/rss.xml'));
    return voci.map(annuncioDaOvunque).filter((a) => ancoraValido(a.pubblicato));
  },
};

function annuncioDaOvunque(voce) {
  const campo = (nome) => campiXml(voce, nome)[0] ?? '';
  const azienda = campo('author');
  return {
    titolo: campo('title').replace(` at ${azienda}`, ''),
    azienda,
    luoghi: ['Worldwide'],
    html: campo('description'),
    pubblicato: campo('pubDate'),
    pagina: campo('link'),
    candidatura: campo('link'),
    contatto: 'pagina',
  };
}

async function cercaHimalayas(rete, filtri, pagine) {
  const annunci = [];
  for (let pagina = 1; pagina <= pagine; pagina++) {
    const parametri = new URLSearchParams({ country: 'IT', ...filtri, page: pagina });
    const { jobs, totalCount } = await rete.json(`https://himalayas.app/jobs/api/search?${parametri}`);
    annunci.push(...jobs);
    if (!jobs.length || annunci.length >= totalCount) break;
  }
  return annunci;
}

// In quest'ordine gli annunci con la paga vengono prima: si legge finché ce ne sono.
async function annunciConPaga(rete) {
  const annunci = [];
  let errori = 0;
  for (let pagina = 1; pagina <= PAGINE_HIMALAYAS; pagina++) {
    let jobs;
    try {
      ({ jobs } = await rete.json(`https://himalayas.app/jobs/api/search?country=IT&sort=salaryDesc&page=${pagina}`));
    } catch (errore) {
      // Una pagina che non risponde si salta; se sono troppe, si tiene quello che c'è già.
      errori += 1;
      if (errori < ERRORI_TOLLERATI) continue;
      if (!annunci.length) throw errore;
      break;
    }
    const conPaga = jobs.filter((a) => a.minSalary || a.maxSalary);
    if (!conPaga.length) break;
    annunci.push(...conPaga);
  }
  return annunci;
}

export const himalayas = {
  chiave: 'himalayas',
  nome: 'Himalayas',
  oreMinime: 6, // sono più di cento pagine: nel frattempo ci pensa himalayasRecenti
  async leggi(rete) {
    const annunci = await annunciConPaga(rete);
    for (const [parole, pagine] of Object.entries(RICERCHE_ITALIANE)) {
      annunci.push(...await cercaHimalayas(rete, { q: parole, exclude_worldwide: true }, pagine));
    }
    return annunciHimalayas(annunci);
  },
};

/** Solo le ultime offerte, lette a ogni aggiornamento: così le novità compaiono presto. */
export const himalayasRecenti = {
  chiave: 'himalayas-recenti',
  famiglia: 'himalayas', // stesso codice per lo stesso annuncio, così i salvati restano validi
  nome: 'Himalayas',
  leggi: async (rete) => annunciHimalayas(await cercaHimalayas(rete, { sort: 'recent' }, PAGINE_RECENTI)),
};

function annunciHimalayas(annunci) {
  const unici = new Map(annunci.map((a) => [a.applicationLink, a]));
  return [...unici.values()]
    // Le date di Himalayas sono in secondi.
    .filter((a) => ancoraValido(a.pubDate * 1000, a.expiryDate && a.expiryDate * 1000))
    .map((a) => ({
      titolo: a.title,
      azienda: a.companyName,
      // Nessuna restrizione significa aperto a tutto il mondo.
      luoghi: a.locationRestrictions?.length ? a.locationRestrictions : ['Worldwide'],
      tipo: a.employmentType,
      html: a.description,
      paga: pagaDaCifre({ min: a.minSalary, max: a.maxSalary, valuta: a.currency, periodo: a.salaryPeriod }),
      pubblicato: a.pubDate * 1000,
      pagina: a.applicationLink,
      candidatura: a.applicationLink,
      contatto: 'account',
    }));
}
