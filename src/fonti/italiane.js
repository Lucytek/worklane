// Siti italiani. Pubblicano per chi vive in Italia: di ognuno si tengono solo gli annunci segnati "da remoto".

import { pagaDaCifre } from '../regole/paga.js';
import { decodificaEntita, htmlInTesto } from '../testo.js';
import { datiAnnuncio, recente, unaAllaVolta } from './lettura.js';
import { campiXml, vociRss } from './xml.js';

const CREBS = 'https://crebs.it';
const PORTALE = 'https://www.portalelavoro.org';
const FREELANCEBOARD = 'https://www.freelanceboard.it';
const PAGINE_FREELANCEBOARD = 6;

export const crebs = {
  chiave: 'crebs',
  nome: 'Crebs',
  oreMinime: 3, // apre una pagina per ogni annuncio
  async leggi(rete) {
    const progetti = vociCrebs(await rete.testo(`${CREBS}/progetti-freelance/`)).map((v) => ({ ...v, commissione: true }));
    const posti = vociCrebs(await rete.testo(`${CREBS}/lavoro/`));
    const unici = new Map([...posti, ...progetti].map((voce) => [voce.pagina, voce]));
    const annunci = await unaAllaVolta([...unici.values()], async ({ pagina, budget, commissione }) => {
      const dati = datiAnnuncio(await rete.testo(pagina));
      return {
        titolo: dati.title,
        azienda: dati.hiringOrganization.name,
        luoghi: ['Italia'],
        tipo: dati.employmentType,
        html: dati.description.replace(/\r\n\r\n/g, '<br><br>'),
        paga: budget,
        pubblicato: dati.datePosted,
        scadenza: dati.validThrough,
        pagina,
        candidatura: pagina,
        contatto: 'account',
        commissione,
      };
    });
    return annunci.filter((a) => recente(a.pubblicato) && !(new Date(a.scadenza) < new Date()));
  },
};

function vociCrebs(html) {
  return [...html.matchAll(/<a href="(https:\/\/crebs\.it\/lavori\/[^"]+)">([\s\S]*?)<\/a>/g)]
    .map(([, pagina, contenuto]) => ({ pagina, testo: htmlInTesto(contenuto) }))
    .filter(({ testo }) => /da remoto/i.test(testo))
    .map(({ pagina, testo }) => ({ pagina, budget: testo.match(/\d+K?€ ?- ?\d+K?€/i)?.[0] }));
}

export const portaleLavoro = {
  chiave: 'portalelavoro',
  nome: 'PortaleLavoro.org',
  oreMinime: 3, // apre una pagina per ogni annuncio
  async leggi(rete) {
    const feed = [await rete.testo(`${PORTALE}/feed/`), await rete.testo(`${PORTALE}/tipo-lavoro/freelance/feed/`)];
    const pagine = feed.flatMap(vociRss)
      .filter((voce) => recente(campiXml(voce, 'pubDate')[0]))
      .filter((voce) => /remot|da casa|smart|online|telefonic/i.test(campiXml(voce, 'title')[0] + campiXml(voce, 'description')[0]))
      .map((voce) => campiXml(voce, 'link')[0]);
    const annunci = await unaAllaVolta([...new Set(pagine)], async (pagina) => ({
      pagina,
      dati: datiAnnuncio(await rete.testo(pagina)),
    }));
    return annunci.filter(({ dati }) => dati.jobLocationType === 'TELECOMMUTE').map(annuncioPortale);
  },
};

function annuncioPortale({ pagina, dati }) {
  // Si usa solo la cifra esatta. Le fasce del sito ("meno di 20.000 €") sono troppo vaghe:
  // le sceglie da un menu anche chi paga soltanto a provvigione.
  const { currency: valuta, value: importo } = dati.baseSalary ?? {};
  return {
    titolo: dati.title,
    azienda: dati.hiringOrganization?.name ?? 'Azienda non indicata',
    luoghi: ['Italia'],
    tipo: [dati.employmentType].flat().join(' '),
    html: dati.description,
    paga: importo && pagaDaCifre({ min: importo.value, valuta, periodo: importo.unitText }),
    pubblicato: dati.datePosted,
    pagina,
    candidatura: pagina,
    contatto: 'pagina',
  };
}

export const freelanceboard = {
  chiave: 'freelanceboard',
  nome: 'Freelanceboard',
  oreMinime: 1,
  async leggi(rete) {
    const progetti = [];
    for (let pagina = 1; pagina <= PAGINE_FREELANCEBOARD; pagina++) {
      const html = await rete.testo(`${FREELANCEBOARD}/ajax-pagination/getresult.php?page=${pagina}`);
      const voci = html.split('<div class="job-listing">').slice(1);
      if (!voci.length) break;
      progetti.push(...voci.map(leggiProgetto));
    }
    return progetti.filter((p) => /remot|smart/i.test(p.modalita) && recente(p.pubblicato));
  },
};

// L'elenco contiene già il testo: non serve aprire una pagina per ogni progetto.
function leggiProgetto(voce) {
  const campo = (nome) => htmlInTesto(voce.match(new RegExp(`title="${nome}"[^>]*>([\\s\\S]*?)</li>`))?.[1]);
  const [giorno, mese, anno] = campo('Data e ora di creazione').split('-');
  const pagina = decodificaEntita(voce.match(/href="([^"]+project_detail[^"]+)"/)?.[1] ?? '');
  return {
    titolo: htmlInTesto(voce.match(/job-listing-title">([\s\S]*?)<\/h3>/)?.[1]),
    azienda: 'Azienda visibile su Freelanceboard',
    luoghi: ['Italia'],
    html: voce.match(/job-listing-text">([\s\S]*?)<\/p>/)?.[1],
    modalita: campo('Remoto o Locale'),
    pubblicato: `${anno}-${mese}-${giorno}`,
    pagina,
    candidatura: pagina,
    contatto: 'account',
    commissione: true,
  };
}
