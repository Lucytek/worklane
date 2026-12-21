// La città da cui misurare la vicinanza. Resta nel browser: al server non arriva mai.

import { CITTA, chilometri, cittaPiuVicina } from './citta.js';
import { ricorda, rileggi } from './memoria.js';
import { crea } from './pagina.js';

const CHIAVE = 'worklane-citta';

let mia = rileggi(CHIAVE);
if (!CITTA[mia]) mia = null;

/** Chilometri tra la città scelta e quella citata nell'annuncio, o null se una delle due manca. */
export function quantoDista(annuncio) {
  return mia && CITTA[annuncio.citta] ? chilometri(mia, annuncio.citta) : null;
}

/** Riempie il riquadro in cui si sceglie la città e chiama alCambio a ogni scelta. */
export function creaVicinanza(contenitore, alCambio) {
  const stato = crea('p', { role: 'status', textContent: spiegazione() });
  const nomi = Object.keys(CITTA).sort((a, b) => a.localeCompare(b, 'it'));
  const elenco = crea('select', {},
    crea('option', { value: '', textContent: 'Scegli la città' }),
    ...nomi.map((nome) => crea('option', { value: nome, textContent: nome })));
  elenco.value = mia ?? '';

  function scegli(nome) {
    mia = nome || null;
    elenco.value = nome;
    stato.textContent = spiegazione();
    ricorda(CHIAVE, mia);
    alCambio();
  }

  elenco.addEventListener('change', () => scegli(elenco.value));
  contenitore.append(
    crea('label', {}, 'Vicino a ', elenco),
    pulsantePosizione(scegli, (testo) => { stato.textContent = testo; }),
    stato);
}

function spiegazione() {
  return mia
    ? "Si lavora sempre da casa. Prima le offerte che citano una città vicina, poi quelle per tutta l'Italia."
    : 'Scegli la tua città per vedere prima le offerte più vicine.';
}

// Il browser concede la posizione solo alle pagine in HTTPS.
function pulsantePosizione(scegli, avverti) {
  return crea('button', {
    type: 'button',
    textContent: 'Usa la mia posizione',
    hidden: !isSecureContext || !navigator.geolocation,
    onclick() {
      avverti('Cerco la tua posizione…');
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => scegli(cittaPiuVicina(coords.latitude, coords.longitude)),
        () => avverti('Posizione non disponibile: scegli la città dal menu.'),
        { timeout: 10_000, maximumAge: 3_600_000 });
    },
  });
}
