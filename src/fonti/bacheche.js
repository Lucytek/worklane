// Bacheche pubbliche dove le persone scrivono "mi serve qualcuno che faccia questo".
// Chi cerca e chi si offre scrivono nello stesso posto: li distingue src/regole/commissioni.js.

import { offreServizi } from '../regole/commissioni.js';
import { decodificaEntita, htmlInTesto, trovaEmail } from '../testo.js';
import { recente, unaAllaVolta } from './lettura.js';
import { campiXml, vociRss } from './xml.js';

// I forum chiedono di non leggere i feed RSS: si usano le pagine pubbliche in formato JSON.
async function discourse({ sito, sezione, risposteChiuse }, rete) {
  const { topic_list: elenco } = await rete.json(`https://${sito}/c/${sezione}.json?order=created`);
  const aperte = elenco.topics
    // In alcuni forum le risposte sono sempre chiuse e si contatta l'autore in privato.
    .filter((d) => !d.pinned && !d.archived && (risposteChiuse || !d.closed) && recente(d.created_at))
    .filter((d) => !offreServizi(d.title));
  return unaAllaVolta(aperte, async ({ id, slug, title }) => {
    const [messaggio] = (await rete.json(`https://${sito}/t/${id}.json`)).post_stream.posts;
    return {
      titolo: title,
      azienda: messaggio.name || messaggio.username,
      html: messaggio.cooked.replace(/<div class="meta">[\s\S]*?<\/div>/g, ''), // didascalie delle immagini
      pubblicato: messaggio.created_at,
      pagina: `https://${sito}/t/${slug}/${id}`,
    };
  });
}

async function nodebb({ sito, sezione }, rete) {
  const { topics } = await rete.json(`https://${sito}/api/category/${sezione}`);
  const aperte = topics
    .filter((d) => !d.pinned && !d.locked && recente(d.timestamp))
    .filter((d) => !offreServizi(decodificaEntita(d.title)));
  return unaAllaVolta(aperte, async ({ tid, slug, title, timestamp }) => {
    const [messaggio] = (await rete.json(`https://${sito}/api/topic/${tid}`)).posts;
    return {
      titolo: title,
      azienda: messaggio.user.username,
      html: messaggio.content,
      pubblicato: timestamp,
      pagina: `https://${sito}/topic/${slug}`,
    };
  });
}

async function wordpress({ sito, nome }, rete) {
  return vociRss(await rete.testo(`https://${sito}/feed/`))
    .map((voce) => ({
      titolo: campiXml(voce, 'title')[0],
      azienda: nome,
      html: campiXml(voce, 'content:encoded')[0],
      pubblicato: campiXml(voce, 'pubDate')[0],
      pagina: campiXml(voce, 'link')[0],
      contatto: 'pagina',
    }))
    .filter((a) => recente(a.pubblicato));
}

const LETTORI = { discourse, nodebb, wordpress };

export function fonteBacheca(bacheca) {
  return {
    chiave: `bacheca:${bacheca.sito}`,
    nome: bacheca.nome,
    commissioni: true,
    oreMinime: 1,
    async leggi(rete) {
      const richieste = await LETTORI[bacheca.sistema](bacheca, rete);
      return richieste.map((richiesta) => completa(richiesta, bacheca));
    },
  };
}

function completa(richiesta, bacheca) {
  const email = trovaEmail(htmlInTesto(richiesta.html));
  return {
    contatto: 'account',
    ...richiesta,
    ...(email && { email, contatto: 'email' }),
    luoghi: [bacheca.paese ?? 'Worldwide'],
    candidatura: richiesta.pagina,
  };
}
