// Collega dati, filtri e pagina.

import { applica, ciSonoFiltri, leggiDaIndirizzo, leggiDalModulo, scriviNellIndirizzo } from './filtri.js';
import { aggiornaMenu, aggiungiVoci, creaMenu } from './menu.js';
import { contenutoDettaglio, crea, dataEOra, scheda } from './pagina.js';
import { alterna, salvati } from './salvati.js';

const PER_VOLTA = 30;
const TITOLO = 'Workline: il lavoro viene a casa tua';
const perId = (id) => document.getElementById(id);
const modulo = perId('filtri');
const dettaglio = perId('dettaglio');

let annunci = [];
let visibili = PER_VOLTA;
let posizioneElenco = 0;

const idAperto = () => location.hash.slice(1);

async function leggiJson(indirizzo) {
  const risposta = await fetch(indirizzo);
  if (!risposta.ok) throw new Error(`risposta ${risposta.status}`);
  return risposta.json();
}

// In ordine alfabetico, con "Altro" in fondo.
function riempiMenu(campo) {
  const valori = [...new Set(annunci.map((a) => a[campo]).filter(Boolean))].sort((a, b) => (a === 'Altro') - (b === 'Altro') || a.localeCompare(b, 'it'));
  aggiungiVoci(campo, valori);
}

function mostraElenco() {
  const filtri = leggiDalModulo(modulo);
  const trovati = applica(annunci, filtri, salvati);
  aggiornaMenu(filtri);
  perId('elenco').replaceChildren(...trovati.slice(0, visibili).map(scheda));
  perId('conteggio').textContent = testoConteggio(trovati.length);
  perId('azzera').hidden = !ciSonoFiltri(filtri);
  perId('altri').hidden = trovati.length <= visibili;
}

function testoConteggio(numero) {
  if (numero === 0) return 'Nessuna offerta con questi filtri';
  return numero === 1 ? '1 offerta' : `${numero.toLocaleString('it-IT', { useGrouping: 'always' })} offerte`;
}

async function mostraDettaglio() {
  const id = idAperto();
  const annuncio = annunci.find((a) => a.id === id);
  const eraAperto = document.body.classList.contains('con-dettaglio');
  if (id && !eraAperto) posizioneElenco = scrollY;
  document.body.classList.toggle('con-dettaglio', Boolean(id));
  document.title = annuncio ? `${annuncio.titolo}, ${annuncio.azienda}` : TITOLO;
  if (!id) {
    if (eraAperto) scrollTo(0, posizioneElenco);
    return;
  }
  scrollTo(0, 0);
  if (!annuncio) return messaggio('Questa offerta non è più disponibile.');

  let descrizione;
  try {
    ({ descrizione } = await leggiJson(`/dati/testi/${id}.json`));
  } catch {
    descrizione = "Testo non disponibile in questo momento: aprilo dal collegamento all'annuncio.";
  }
  // Nel frattempo si può aver aperto un'altra offerta.
  if (idAperto() !== id) return;
  disegnaDettaglio(annuncio, descrizione);
  dettaglio.querySelector('h1').focus({ preventScroll: true });
}

function disegnaDettaglio(annuncio, descrizione) {
  dettaglio.replaceChildren(...contenutoDettaglio(annuncio, descrizione, {
    salvato: salvati.has(annuncio.id),
    alRitorno: tornaAllElenco,
    alSalvataggio() {
      alterna(annuncio.id);
      disegnaDettaglio(annuncio, descrizione);
      mostraElenco();
    },
  }));
}

function messaggio(testo) {
  const ritorno = crea('button', { type: 'button', className: 'indietro', textContent: '← Tutte le offerte', onclick: tornaAllElenco });
  dettaglio.replaceChildren(ritorno, crea('p', { textContent: testo }));
}

function tornaAllElenco() {
  const ultimo = idAperto();
  history.pushState(null, '', location.pathname + location.search);
  mostraDettaglio();
  document.querySelector(`.scheda[href="#${CSS.escape(ultimo)}"]`)?.focus({ preventScroll: true });
}

function alCambioFiltri() {
  visibili = PER_VOLTA;
  scriviNellIndirizzo(leggiDalModulo(modulo));
  mostraElenco();
}

function collegaEventi() {
  modulo.addEventListener('input', alCambioFiltri);
  modulo.addEventListener('submit', (evento) => evento.preventDefault());
  addEventListener('hashchange', mostraDettaglio);
  addEventListener('popstate', mostraDettaglio);
  perId('azzera').addEventListener('click', () => { modulo.reset(); alCambioFiltri(); });
  perId('altri').addEventListener('click', () => { visibili += PER_VOLTA; mostraElenco(); });
  perId('apri-filtri').addEventListener('click', (evento) => {
    const aperte = perId('scelte').classList.toggle('aperte');
    evento.currentTarget.setAttribute('aria-expanded', String(aperte));
  });
}

async function avvia() {
  creaMenu(perId('scelte'));
  collegaEventi();
  try {
    const dati = await leggiJson('/dati/annunci.json');
    // Gli annunci di una versione precedente, senza paga, restano fuori finché non arriva la nuova raccolta.
    annunci = dati.annunci.filter((annuncio) => annuncio.paga?.min);
    if (!annunci.length) throw new Error('raccolta non pronta');
    perId('aggiornato').textContent = `Aggiornato il ${dataEOra(dati.aggiornato)}`;
  } catch {
    perId('conteggio').textContent = 'Sto raccogliendo le offerte. Riprova tra qualche minuto.';
    return;
  }
  riempiMenu('categoria');
  riempiMenu('tipo');
  leggiDaIndirizzo(modulo);
  mostraElenco();
  mostraDettaglio();
}

avvia();
