// Costruisce le parti visibili della pagina. I testi degli annunci entrano solo come testo, mai come HTML.

import { alMese, cifra, ogniQuanto } from './paga.js';

const APERTO_A = { Italia: 'Italia', Europa: 'Europa, Italia inclusa', Mondo: 'Tutto il mondo' };
const LINGUE = { it: 'Italiano', en: 'Inglese' };
// Ogni settore ha il suo colore: vedi [data-colore] in stile.css.
const COLORI = {
  'Sviluppo e IT': 'azzurro', 'Dati e AI': 'azzurro',
  'Design e contenuti': 'rosa', Marketing: 'rosa',
  'Assistenza clienti': 'menta', 'Salute e psicologia': 'menta',
  Vendite: 'arancio', 'Prodotto e progetti': 'arancio',
  'Addestrare l’AI': 'giallo', 'Lingue e traduzioni': 'giallo', Insegnamento: 'giallo',
};
const giorno = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const giornoEOra = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const eCommissione = (annuncio) => annuncio.genere === 'commissione';
export const coloreSettore = (settore) => COLORI[settore] ?? 'lilla';
const colore = (annuncio) => ({ 'data-colore': coloreSettore(annuncio.categoria) });

// Sui forum raramente si scrive un paese: si può dire solo che nel testo non ci sono limiti.
function apertoA(annuncio) {
  if (eCommissione(annuncio) && annuncio.area === 'Mondo') return 'Nessun limite di paese indicato';
  return annuncio.area === 'Europa' ? `${APERTO_A.Europa} (${annuncio.luoghi})` : APERTO_A[annuncio.area];
}

export const dataEOra = (iso) => giornoEOra.format(new Date(iso));

// Si contano i giorni e non le ore, perché molte fonti danno solo la data.
function quando(iso) {
  const giorni = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  if (giorni <= 0) return 'Oggi';
  if (giorni === 1) return 'Ieri';
  return giorni <= 30 ? `${giorni} giorni fa` : giorno.format(new Date(iso));
}

export function crea(tag, proprieta = {}, ...figli) {
  const { dati = {}, ...altre } = proprieta;
  const elemento = Object.assign(document.createElement(tag), altre);
  for (const [nome, valore] of Object.entries(dati)) elemento.setAttribute(nome, valore);
  elemento.append(...figli.filter((f) => f !== null && f !== undefined));
  return elemento;
}

function riquadroPaga(annuncio) {
  return crea('p', { className: 'paga' },
    crea('strong', { textContent: cifra(annuncio.paga) }),
    crea('span', { textContent: ` ${ogniQuanto(annuncio)}` }));
}

/** "km" è la distanza dalla città scelta: si passa solo quando l'elenco è in ordine di vicinanza. */
export function scheda(annuncio, { nuova = false, km = null } = {}) {
  const etichette = [
    annuncio.categoria,
    annuncio.tipo,
    annuncio.lingua === 'it' && 'In italiano',
    annuncio.contatto !== 'account' && 'Senza account',
  ].filter(Boolean);
  return crea('li', {},
    crea('a', { className: 'scheda', href: `#${annuncio.id}`, dati: colore(annuncio) },
      riquadroPaga(annuncio),
      crea('h2', { textContent: annuncio.titolo }),
      crea('p', { className: 'azienda' }, annuncio.azienda,
        crea('span', { className: 'quando', textContent: quando(annuncio.pubblicato) })),
      crea('p', { className: 'etichette' },
        nuova ? crea('span', { className: 'nuova', textContent: 'Nuova' }) : null,
        km === null ? null : crea('span', { className: 'vicina', textContent: km ? `${annuncio.citta}, ${km} km` : annuncio.citta }),
        ...etichette.map((testo) => crea('span', { textContent: testo })))));
}

export function contenutoDettaglio(annuncio, descrizione, { salvato, alSalvataggio, alRitorno }) {
  return [
    crea('button', { type: 'button', className: 'indietro', textContent: '← Tutte le offerte', onclick: alRitorno }),
    crea('header', { className: 'copertina', dati: colore(annuncio) },
      crea('h1', { textContent: annuncio.titolo, tabIndex: -1 }),
      crea('p', { className: 'azienda', textContent: annuncio.azienda }),
      riquadroPaga(annuncio),
      crea('p', { className: 'precisazione', textContent: precisazionePaga(annuncio) }),
      crea('div', { className: 'azioni' }, ...azioni(annuncio), pulsanteSalva(salvato, alSalvataggio))),
    crea('div', { className: 'corpo' },
      crea('div', { className: 'descrizione' }, crea('h2', { textContent: "Cosa c'è da fare" }), ...paragrafi(descrizione)),
      crea('aside', { className: 'lato' }, fatti(annuncio), crea('p', { className: 'nota', textContent: nota(annuncio) }))),
  ];
}

function precisazionePaga(annuncio) {
  const origine = annuncio.pagaDalTesto
    ? "Cifra letta nel testo dell'annuncio: prima di accettare, controlla a cosa si riferisce."
    : 'Cifra dichiarata da chi pubblica.';
  const mensile = alMese(annuncio.paga);
  return mensile ? `Sono ${mensile}. ${origine}` : origine;
}

function fatti(annuncio) {
  const voci = [
    ['Dove', annuncio.incontri ? 'Da casa. Il testo parla di incontri dal vivo con la squadra: controlla se sono obbligatori.' : 'Da casa'],
    ['Aperto a', apertoA(annuncio)],
    ...(annuncio.citta ? [["Città citata nell'annuncio", annuncio.citta]] : []),
    ['Contratto', annuncio.tipo ?? 'Non indicato'],
    ['Settore', annuncio.categoria],
    ['Lingua', LINGUE[annuncio.lingua]],
    ['Pubblicato', giorno.format(new Date(annuncio.pubblicato))],
    ['Controllato', dataEOra(annuncio.verificato)],
  ];
  return crea('dl', { className: 'fatti' }, ...voci.flatMap(([nome, valore]) => [
    crea('dt', { textContent: nome }), crea('dd', { textContent: valore })]));
}

function collegamento(testo, href, className) {
  const esterno = href.startsWith('https:') ? { target: '_blank', rel: 'noopener' } : {};
  return crea('a', { textContent: testo, href, className, ...esterno });
}

function azioni(annuncio) {
  if (annuncio.contatto === 'email') {
    const oggetto = encodeURIComponent(annuncio.titolo);
    return [
      collegamento(`Scrivi a ${annuncio.email}`, `mailto:${annuncio.email}?subject=${oggetto}`, 'principale'),
      collegamento('Vedi l’annuncio originale', annuncio.fonte.pagina, 'secondario'),
    ];
  }
  const testo = annuncio.contatto === 'modulo' ? `Candidati da ${annuncio.azienda}` : `Apri l’annuncio su ${annuncio.fonte.nome}`;
  return [collegamento(testo, annuncio.candidatura, 'principale')];
}

function nota(annuncio) {
  const accordo = eCommissione(annuncio) ? ' Prima di iniziare mettete per iscritto lavoro, compenso e tempi.' : '';
  const come = {
    email: 'Scrivi direttamente a chi ha pubblicato l’annuncio.',
    pagina: 'Le istruzioni per rispondere sono nell’annuncio originale.',
    modulo: "Ti candidi dal modulo ufficiale dell'azienda, senza creare un account.",
    account: `Annuncio raccolto da ${annuncio.fonte.nome}: per candidarti può servire un account gratuito.`,
  }[annuncio.contatto];
  return `${come}${accordo} Se qualcuno ti chiede soldi per lavorare, non pagare.`;
}

function pulsanteSalva(salvato, alSalvataggio) {
  return crea('button', {
    type: 'button',
    className: 'secondario',
    textContent: salvato ? 'Togli dai salvati' : 'Salva',
    onclick: alSalvataggio,
  });
}

// "# " è un titolo, "• " una voce di elenco: vedi src/testo.js.
function paragrafi(descrizione) {
  const elementi = [];
  for (const riga of descrizione.split('\n').filter(Boolean)) {
    if (riga.startsWith('# ')) {
      elementi.push(crea('h3', { textContent: riga.slice(2) }));
    } else if (riga.startsWith('• ')) {
      if (elementi.at(-1)?.tagName !== 'UL') elementi.push(crea('ul'));
      elementi.at(-1).append(crea('li', { textContent: riga.slice(2) }));
    } else {
      elementi.push(crea('p', { textContent: riga }));
    }
  }
  return elementi;
}
