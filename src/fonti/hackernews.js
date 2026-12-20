// "Who is hiring?": ogni mese chi assume scrive di persona, spesso lasciando la propria email.
// Si tengono solo gli annunci con un indirizzo email aziendale a cui scrivere.

import { pagaDalTesto } from '../regole/paga.js';
import { decodificaEntita, htmlInTesto, trovaEmail } from '../testo.js';

const ARCHIVIO = 'https://hn.algolia.com/api/v1';
const EMAIL_PRIVATA = /@(gmail|googlemail|icloud|outlook|hotmail|live|yahoo|proton|protonmail|gmx)\./i;
const CERCA_LAVORO = /seeking work|looking for work/i;
const RUOLO = /engineer|developer|designer|manager|scientist|analyst|architect|lead|head|founding|marketing|sales|support|writer|devops|full.?stack/i;
const NON_REMOTO = /hybrid|on-?site|in[- ]office|in[- ]person/i;

export const hackerNews = {
  chiave: 'hackernews',
  nome: 'Hacker News, Who is hiring',
  oreMinime: 1,
  async leggi(rete) {
    const discussioni = await rete.json(`${ARCHIVIO}/search_by_date?tags=story,author_whoishiring&hitsPerPage=6`);
    const ultima = discussioni.hits.find((d) => /who is hiring/i.test(d.title));
    if (!ultima) throw new Error('discussione mensile non trovata');
    const { hits } = await rete.json(`${ARCHIVIO}/search?tags=comment,story_${ultima.objectID}&hitsPerPage=1000`);
    return hits
      .filter((c) => String(c.parent_id) === ultima.objectID)
      .map(leggiCommento)
      .filter(Boolean);
  },
};

// La prima riga segue di solito la forma "Azienda | Ruolo | REMOTE (EU) | Full-time".
function leggiCommento(commento) {
  const intestazione = htmlInTesto(commento.comment_text.split('<p>')[0]).replace(/\n/g, ' ');
  const parti = intestazione.split('|').map((p) => p.trim());
  const email = trovaEmail(decodificaEntita(commento.comment_text).replace(/<[^>]+>/g, ' '));
  const titolo = parti.slice(1).find((p) => RUOLO.test(p) && p.length < 120);
  if (!titolo || !email || EMAIL_PRIVATA.test(email) || CERCA_LAVORO.test(intestazione)) return null;
  if (!/remote/i.test(intestazione) || NON_REMOTO.test(intestazione)) return null;

  const pagina = `https://news.ycombinator.com/item?id=${commento.objectID}`;
  return {
    titolo,
    azienda: parti[0].replace(/\s*\(?https?:\S+/g, ''),
    luoghi: parti.filter((p) => /remote/i.test(p)),
    tipo: intestazione,
    paga: pagaDalTesto(intestazione, { serveContesto: false }),
    html: commento.comment_text,
    pubblicato: commento.created_at,
    pagina,
    candidatura: pagina,
    email,
    contatto: 'email',
  };
}
