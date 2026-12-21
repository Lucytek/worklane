// Le notifiche sulle offerte nuove: si scelgono i settori e il browser le riceve anche a sito chiuso.

import { ricorda, rileggi } from './memoria.js';
import { coloreSettore, crea } from './pagina.js';

const CHIAVE = 'worklane-avvisi';
const LAVORATORE = '/servizio.js';

const disponibili = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const scelti = () => rileggi(CHIAVE) ?? [];

function perchéNonSiPuo() {
  if (!isSecureContext) return "Gli avvisi funzionano solo dall'indirizzo pubblico del sito, quello che inizia con https.";
  if (disponibili()) return null;
  return /iPhone|iPad/.test(navigator.userAgent)
    ? 'Su iPhone e iPad: tocca Condividi, poi "Aggiungi alla schermata Home". Apri Worklane da lì e attiva gli avvisi.'
    : 'Questo browser non supporta le notifiche.';
}

async function scriviAlServer(metodo, dati) {
  const risposta = await fetch('/avvisi', {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dati),
  });
  if (!risposta.ok) throw new Error(`risposta ${risposta.status}`);
}

async function iscrizioneAttuale() {
  const lavoratore = await navigator.serviceWorker.getRegistration();
  return await lavoratore?.pushManager.getSubscription() ?? null;
}

async function attiva(categorie) {
  const permesso = await Notification.requestPermission();
  if (permesso !== 'granted') throw new DOMException('permesso negato', 'NotAllowedError');
  await navigator.serviceWorker.register(LAVORATORE);
  const lavoratore = await navigator.serviceWorker.ready;
  const { chiave } = await (await fetch('/avvisi/chiave')).json();
  const iscrizione = await lavoratore.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiave });
  await scriviAlServer('POST', { iscrizione, categorie });
  ricorda(CHIAVE, categorie);
}

async function disattiva() {
  const iscrizione = await iscrizioneAttuale();
  if (iscrizione) {
    await scriviAlServer('DELETE', { endpoint: iscrizione.endpoint });
    await iscrizione.unsubscribe();
  }
  ricorda(CHIAVE, []);
}

// Il browser ogni tanto cambia l'indirizzo a cui recapitare: a ogni visita si rimanda quello attuale.
async function rinnova() {
  if (!scelti().length || !disponibili()) return;
  try {
    const iscrizione = await iscrizioneAttuale();
    if (iscrizione) await scriviAlServer('POST', { iscrizione, categorie: scelti() });
    else ricorda(CHIAVE, []); // permesso tolto dalle impostazioni del browser
  } catch {
    // Server non raggiungibile: si riprova alla prossima visita.
  }
}

/** Collega il pulsante in alto al riquadro in cui si scelgono i settori. */
export function creaAvvisi(pulsante, riquadro, settori) {
  const stato = crea('p', { className: 'stato', role: 'status' });
  const scelte = crea('div', { className: 'voci', role: 'group', ariaLabel: 'Settori' });
  const salva = crea('button', { type: 'button', className: 'principale', textContent: 'Avvisami' });
  const spegni = crea('button', { type: 'button', className: 'secondario', textContent: 'Disattiva gli avvisi' });
  const chiudi = crea('button', { type: 'button', className: 'chiudi', textContent: 'Chiudi', onclick: () => riquadro.close() });

  function aggiorna() {
    const attivi = scelti().length > 0;
    pulsante.querySelector('span').textContent = attivi ? 'Avvisi attivi' : 'Avvisami';
    salva.textContent = attivi ? 'Salva le scelte' : 'Avvisami';
    spegni.hidden = !attivi;
  }

  async function esegui(azione, riuscita) {
    salva.disabled = spegni.disabled = true;
    stato.textContent = 'Un momento…';
    try {
      await azione();
      stato.textContent = riuscita;
    } catch (errore) {
      stato.textContent = errore.name === 'NotAllowedError'
        ? 'Il browser blocca le notifiche di questo sito: consentile dalle sue impostazioni e riprova.'
        : 'Non è andata a buon fine. Riprova tra poco.';
    }
    salva.disabled = spegni.disabled = false;
    aggiorna();
  }

  salva.addEventListener('click', () => {
    const categorie = [...scelte.querySelectorAll('input:checked')].map((voce) => voce.value);
    if (!categorie.length) stato.textContent = 'Scegli almeno un settore.';
    else esegui(() => attiva(categorie), 'Fatto: ti avviso quando esce qualcosa di nuovo in questi settori.');
  });
  spegni.addEventListener('click', () => esegui(async () => {
    await disattiva();
    for (const voce of scelte.querySelectorAll('input')) voce.checked = false;
  }, 'Avvisi disattivati.'));

  pulsante.addEventListener('click', () => {
    const problema = perchéNonSiPuo();
    scelte.replaceChildren(...settori().map((nome) => voceSettore(nome, scelti().includes(nome))));
    stato.textContent = problema ?? '';
    salva.disabled = Boolean(problema);
    riquadro.showModal();
  });
  // Un tocco fuori dal riquadro lo chiude.
  riquadro.addEventListener('click', ({ target }) => { if (target === riquadro) riquadro.close(); });

  riquadro.append(crea('div', { className: 'interno' },
    crea('h2', { id: 'titolo-avvisi', textContent: 'Che lavori ti interessano?' }),
    crea('p', { textContent: 'Scegli i settori: quando esce un’offerta nuova ricevi una notifica, anche con il sito chiuso. Senza account né email.' }),
    scelte, stato,
    crea('div', { className: 'azioni' }, salva, spegni, chiudi)));
  aggiorna();
  rinnova().then(aggiorna);
}

function voceSettore(nome, scelto) {
  return crea('label', { dati: { 'data-colore': coloreSettore(nome) } },
    crea('input', { type: 'checkbox', value: nome, checked: scelto }),
    crea('span', { textContent: nome }));
}
