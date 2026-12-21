// I menu dei filtri: un pulsante che mostra la scelta e, sotto, le voci tra cui scegliere.
// Le voci sono normali pulsanti radio del modulo, quindi funzionano anche da tastiera.

import { coloreSettore, crea } from './pagina.js';

const MENU = [
  { campo: 'categoria', nome: 'Settore', tutte: 'Tutti i settori' },
  { campo: 'tipo', nome: 'Contratto', tutte: 'Tutti i contratti' },
  { campo: 'periodo', nome: 'Pagamento', tutte: 'Tutti i pagamenti', voci: { ora: "All'ora", mese: 'Al mese', anno: "All'anno" } },
  { campo: 'area', nome: 'Aperto a', tutte: 'Tutte le zone', voci: { Italia: "Solo dall'Italia", Europa: "Dall'Europa", Mondo: 'Da tutto il mondo' } },
  { campo: 'lingua', nome: 'Lingua', tutte: 'Tutte le lingue', voci: { it: 'In italiano', en: 'In inglese' } },
  { campo: 'ordine', nome: 'Ordine', tutte: "Prima l'Italia", voci: { data: 'Prima i più recenti', vicino: 'Prima i più vicini' } },
];

const menuDi = (campo) => document.querySelector(`.menu[data-campo="${campo}"]`);

function voce(campo, valore, testo) {
  const dati = campo === 'categoria' && valore ? { 'data-colore': coloreSettore(valore) } : {};
  return crea('label', { dati },
    crea('input', { type: 'radio', name: campo, value: valore, defaultChecked: !valore }),
    crea('span', { textContent: testo }));
}

function menu({ campo, nome, tutte, voci = {} }) {
  return crea('details', { className: 'menu', name: 'menu', dati: { 'data-campo': campo } },
    crea('summary', {}, crea('span', { textContent: nome })),
    crea('div', { className: 'voci', role: 'radiogroup', ariaLabel: nome },
      voce(campo, '', tutte),
      ...Object.entries(voci).map(([valore, testo]) => voce(campo, valore, testo))));
}

/** Crea tutti i menu davanti agli altri filtri e li chiude quando si sceglie o si tocca altrove. */
export function creaMenu(contenitore) {
  contenitore.prepend(...MENU.map(menu));
  document.addEventListener('click', ({ target, detail }) => {
    const aperto = document.querySelector('.menu[open]');
    // Da tastiera (detail = 0) il menu resta aperto, per poter scorrere le voci con le frecce.
    const scelta = target.closest('.voci label') && detail > 0;
    if (aperto && (scelta || !aperto.contains(target))) aperto.open = false;
  });
  document.addEventListener('keydown', ({ key }) => {
    const aperto = key === 'Escape' && document.querySelector('.menu[open]');
    if (!aperto) return;
    aperto.open = false;
    aperto.querySelector('summary').focus();
  });
}

/** Aggiunge le voci che dipendono dagli annunci raccolti, se non ci sono già. */
export function aggiungiVoci(campo, valori) {
  const voci = menuDi(campo).querySelector('.voci');
  const presenti = new Set([...voci.querySelectorAll('input')].map((scelta) => scelta.value));
  voci.append(...valori.filter((valore) => !presenti.has(valore)).map((valore) => voce(campo, valore, valore)));
}

/** Scrive sui pulsanti la scelta fatta. */
export function aggiornaMenu(filtri) {
  for (const { campo, nome } of MENU) {
    const elemento = menuDi(campo);
    const scelta = filtri[campo] && elemento.querySelector('input:checked + span').textContent;
    const pulsante = elemento.querySelector('summary');
    pulsante.firstChild.textContent = scelta || nome;
    pulsante.ariaLabel = scelta ? `${nome}: ${scelta}` : nome;
    elemento.classList.toggle('scelto', Boolean(scelta));
  }
}
