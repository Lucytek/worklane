// Bacheche ufficiali delle aziende: ci si candida dal loro modulo, senza creare un account.
// Ogni lettore restituisce solo gli annunci che l'azienda dichiara interamente da remoto.

import { pagaDaCifre } from '../regole/paga.js';
import { campiXml, vociRss } from './xml.js';

async function ashby(azienda, rete) {
  const { jobs } = await rete.json(
    `https://api.ashbyhq.com/posting-api/job-board/${azienda.codice}?includeCompensation=true`);
  return jobs
    // "isRemote" è vero anche per i posti ibridi: fa fede solo workplaceType.
    .filter((a) => a.workplaceType === 'Remote' && a.isListed !== false)
    .map((a) => ({
      titolo: a.title,
      luoghi: [a.location, ...(a.secondaryLocations ?? []).map((l) => l.location)],
      tipo: a.employmentType,
      html: a.descriptionHtml,
      paga: a.compensation?.scrapeableCompensationSalarySummary ?? a.compensation?.compensationTierSummary,
      pubblicato: a.publishedAt,
      pagina: a.jobUrl,
      candidatura: a.applyUrl,
    }));
}

function lever(dominio) {
  return async (azienda, rete) => {
    const annunci = await rete.json(`https://${dominio}/v0/postings/${azienda.codice}?mode=json`);
    return annunci
      .filter((a) => a.workplaceType === 'remote')
      .map((a) => ({
        titolo: a.text,
        luoghi: a.country === 'IT' ? ['Italia'] : a.categories?.allLocations ?? [a.categories?.location],
        tipo: a.categories?.commitment,
        html: testoLever(a),
        paga: a.salaryRange && pagaDaCifre({ ...a.salaryRange, valuta: a.salaryRange.currency, periodo: a.salaryRange.interval }),
        pubblicato: a.createdAt,
        pagina: a.hostedUrl,
        candidatura: a.applyUrl,
      }));
  };
}

function testoLever(annuncio) {
  const sezioni = (annuncio.lists ?? []).map((s) => `<h3>${s.text}</h3><ul>${s.content}</ul>`);
  return [annuncio.description, ...sezioni, annuncio.additional].filter(Boolean).join('');
}

async function greenhouse(azienda, rete) {
  const { jobs } = await rete.json(
    `https://boards-api.greenhouse.io/v1/boards/${azienda.codice}/jobs?content=true`);
  return jobs
    .map((a) => ({ ...a, luoghiRemoti: luoghiRemoti(a.location?.name ?? '') }))
    .filter((a) => a.luoghiRemoti.length)
    .map((a) => ({
      titolo: a.title,
      luoghi: a.luoghiRemoti,
      html: a.content,
      pubblicato: a.first_published ?? a.updated_at,
      pagina: a.absolute_url,
      candidatura: a.absolute_url,
    }));
}

// Greenhouse non ha un campo "remoto": lo si legge nel luogo, sede per sede.
function luoghiRemoti(luogo) {
  return luogo.split(';').map((l) => l.trim())
    .filter((l) => /\bremote\b|home[- ]based/i.test(l) && !/hybrid|office/i.test(l));
}

async function teamtailor(azienda, rete) {
  const xml = await rete.testo(`https://${azienda.codice}.teamtailor.com/jobs.rss`);
  return vociRss(xml)
    .filter((voce) => campiXml(voce, 'remoteStatus')[0] === 'fully')
    .map((voce) => ({
      titolo: campiXml(voce, 'title')[0],
      luoghi: campiXml(voce, 'tt:country'),
      html: campiXml(voce, 'description')[0],
      pubblicato: campiXml(voce, 'pubDate')[0],
      pagina: campiXml(voce, 'link')[0],
      candidatura: campiXml(voce, 'link')[0],
    }));
}

const LETTORI = {
  ashby,
  greenhouse,
  teamtailor,
  lever: lever('api.lever.co'),
  'lever-eu': lever('api.eu.lever.co'),
};

export function fonteAzienda(azienda) {
  return {
    chiave: `${azienda.sistema}:${azienda.codice}`,
    nome: `Sito ufficiale ${azienda.nome}`,
    soloItalia: azienda.soloItalia,
    leggi: async (rete) => {
      const annunci = await LETTORI[azienda.sistema](azienda, rete);
      return annunci.map((a) => ({ ...a, azienda: azienda.nome, contatto: 'modulo' }));
    },
  };
}
