// Collega dati, filtri e pagina.

import { creaAvvisi } from './avvisi.js';
import { applica, ciSonoFiltri, leggiDaIndirizzo, leggiDalModulo, scriviNellIndirizzo, ultime } from './filtri.js';
import { aggiornaMenu, aggiungiVoci, creaMenu } from './menu.js';
import { leggiJson, leggiRaccolta, seguiNovita } from './novita.js';
import { contenutoDettaglio, crea, dataEOra, scheda } from './pagina.js';
import { alterna, salvati } from './salvati.js';
import { creaVicinanza, quantoDista } from './vicinanza.js';

const PER_VOLTA = 30;
const TITOLO = 'Worklane: il lavoro viene a casa tua';
const perId = (id) => document.getElementById(id);
const modulo = perId('filtri');
const dettaglio = perId('dettaglio');

let annunci = [];
let aggiornato = null;
let inAttesa = null; // raccolta arrivata mentre si stava leggendo
const nuove = new Set(); // offerte arrivate da quando la pagina è aperta
let visibili = PER_VOLTA;
let posizioneElenco = 0;

const idAperto = () => location.hash.slice(1);

// In ordine alfabetico, con "Altro" in fondo.
function valoriDi(campo) {
  return [...new Set(annunci.map((a) => a[campo]).filter(Boolean))].sort((a, b) => (a === 'Altro') - (b === 'Altro') || a.localeCompare(b, 'it'));
}

function mostraElenco() {
  const filtri = leggiDalModulo(modulo);
  const scelti = applica(annunci, filtri, salvati, quantoDista);
  const vicini = filtri.ordine === 'vicino';
  const trovati = filtri.ordine ? scelti : nuovePrima(scelti);
  aggiornaMenu(filtri);
  mostraUltime(filtri);
  perId('vicinanza').hidden = !vicini;
  perId('elenco').replaceChildren(...trovati.slice(0, visibili).map((annuncio) => (
    scheda(annuncio, { nuova: nuove.has(annuncio.id), km: vicini ? quantoDista(annuncio) : null }))));
  perId('conteggio').textContent = testoConteggio(trovati.length);
  perId('azzera').hidden = !ciSonoFiltri(filtri);
  perId('altri').hidden = trovati.length <= visibili;
}

// Chi sta già cercando qualcosa vede solo i risultati.
function mostraUltime(filtri) {
  const nascoste = !annunci.length || ciSonoFiltri(filtri) || Boolean(filtri.ordine);
  perId('recenti').hidden = nascoste;
  if (!nascoste) perId('ultime').replaceChildren(...ultime(annunci).map((a) => scheda(a, { nuova: nuove.has(a.id) })));
}

const nuovePrima = (elenco) => [...elenco.filter((a) => nuove.has(a.id)), ...elenco.filter((a) => !nuove.has(a.id))];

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
  perId('novita').addEventListener('click', mostraNovita);
  perId('tutte-recenti').addEventListener('click', () => {
    modulo.elements.ordine.value = 'data';
    alCambioFiltri();
    scrollTo(0, 0);
  });
  perId('apri-filtri').addEventListener('click', (evento) => {
    const aperte = perId('scelte').classList.toggle('aperte');
    evento.currentTarget.setAttribute('aria-expanded', String(aperte));
  });
}

function usaRaccolta(raccolta) {
  for (const annuncio of sconosciuti(raccolta)) nuove.add(annuncio.id);
  ({ annunci, aggiornato } = raccolta);
  inAttesa = null;
  perId('novita').hidden = true;
  perId('aggiornato').textContent = `Aggiornato il ${dataEOra(aggiornato)}`;
  aggiungiVoci('categoria', valoriDi('categoria'));
  aggiungiVoci('tipo', valoriDi('tipo'));
}

// Alla prima lettura non c'è niente con cui confrontare: nessuna offerta è "nuova".
function sconosciuti(raccolta) {
  const noti = new Set(annunci.map((a) => a.id));
  return noti.size ? raccolta.annunci.filter((a) => !noti.has(a.id)) : [];
}

// L'elenco non deve muoversi sotto gli occhi di chi legge: in quel caso compare un pulsante.
function alleNovita(raccolta) {
  if (!annunci.length) return mostraTutto(raccolta);
  const staLeggendo = idAperto() || scrollY > 200 || document.querySelector('.menu[open]');
  if (staLeggendo) return tieniInAttesa(raccolta);
  usaRaccolta(raccolta);
  mostraElenco();
}

function tieniInAttesa(raccolta) {
  const quante = sconosciuti(raccolta).length;
  inAttesa = raccolta;
  perId('novita').textContent = quante === 1 ? 'Mostra 1 offerta nuova' : `Mostra ${quante} offerte nuove`;
  perId('novita').hidden = quante === 0;
}

function mostraNovita() {
  usaRaccolta(inAttesa);
  visibili = PER_VOLTA;
  mostraElenco();
  perId('conteggio').scrollIntoView({ block: 'center' });
}

function mostraTutto(raccolta) {
  usaRaccolta(raccolta);
  leggiDaIndirizzo(modulo);
  mostraElenco();
  mostraDettaglio();
}

async function avvia() {
  creaMenu(perId('scelte'));
  creaVicinanza(perId('vicinanza'), mostraElenco);
  creaAvvisi(perId('avvisami'), perId('avvisi'), () => valoriDi('categoria'));
  collegaEventi();
  try {
    mostraTutto(await leggiRaccolta());
  } catch {
    perId('conteggio').textContent = 'Sto raccogliendo le offerte: compariranno qui da sole tra qualche minuto.';
  }
  seguiNovita(() => (inAttesa ? inAttesa.aggiornato : aggiornato), alleNovita);
}

avvia();
