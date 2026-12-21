// Tiene le iscrizioni agli avvisi e, dopo ogni raccolta, avvisa chi segue i settori con offerte nuove.

import { cifra as cifraPaga, ogniQuanto } from '../../public/js/paga.js';
import { NOMI_CATEGORIE } from '../regole/classifica.js';
import { cifra, creaChiavi } from './cifratura.js';

const MASSIMO_ISCRITTI = 2000;
const INVII_INSIEME = 10;
const GIORNO = 24 * 3_600_000;
// Un annuncio vecchio trovato solo adesso non è una novità da notificare.
const GIORNI_DI_NOVITA = 3;
// Se un annuncio sparisce e poi torna, entro questi giorni non viene notificato di nuovo.
const GIORNI_DI_MEMORIA = 7;

// Il server scrive solo ai servizi di notifica dei browser, mai a indirizzi scelti da chi si iscrive.
const SERVIZI = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)+notify\.windows\.com)$/;

export class IscrizioneNonValida extends Error {}

/** "archivio" legge e scrive lo stato, "consegna" spedisce: arrivano da fuori per poter fare le prove. */
export async function creaAvvisi({ archivio, consegna }) {
  const stato = await archivio.leggi() ?? { chiavi: creaChiavi(), iscritti: [], visti: null };
  // Una scrittura alla volta: due insieme lascerebbero il file a metà.
  let scrittura = Promise.resolve();
  const salva = () => {
    scrittura = scrittura.catch(() => {}).then(() => archivio.scrivi(stato));
    return scrittura;
  };
  const togli = (endpoint) => { stato.iscritti = stato.iscritti.filter((i) => i.endpoint !== endpoint); };
  await salva();

  async function avvisa(iscritto, nuove) {
    const scelte = nuove.filter((annuncio) => iscritto.categorie.includes(annuncio.categoria));
    if (!scelte.length) return;
    try {
      if (!await consegna(iscritto, componi(scelte), stato.chiavi)) togli(iscritto.endpoint);
    } catch (errore) {
      console.error('Avviso non consegnato:', errore.message);
    }
  }

  return {
    chiavePubblica: stato.chiavi.pubblica,

    async iscrivi(richiesta) {
      const iscritto = controlla(richiesta);
      togli(iscritto.endpoint);
      if (stato.iscritti.length >= MASSIMO_ISCRITTI) throw new IscrizioneNonValida('troppe iscrizioni');
      stato.iscritti.push(iscritto);
      await salva();
    },

    async disiscrivi(endpoint) {
      togli(endpoint);
      await salva();
    },

    async annuncia(annunci, adesso = Date.now()) {
      const nuove = trovaNuove(annunci, stato.visti, adesso);
      stato.visti = ricorda(annunci, stato.visti ?? {}, adesso);
      // Si salva prima di spedire: dopo un'interruzione meglio un avviso perso che uno doppio.
      await salva();
      if (!nuove.length) return;
      const iscritti = [...stato.iscritti];
      while (iscritti.length) await Promise.all(iscritti.splice(0, INVII_INSIEME).map((i) => avvisa(i, nuove)));
      await salva();
    },
  };
}

function controlla({ iscrizione, categorie } = {}) {
  const { endpoint, keys } = iscrizione ?? {};
  const scelte = NOMI_CATEGORIE.filter((nome) => Array.isArray(categorie) && categorie.includes(nome));
  if (!scelte.length) throw new IscrizioneNonValida('nessun settore');
  try {
    const { protocol, hostname, port } = new URL(endpoint);
    if (protocol !== 'https:' || port || !SERVIZI.test(hostname)) throw new Error('servizio sconosciuto');
    cifra('prova', keys); // chiavi sbagliate si scoprono subito, non al primo avviso
  } catch {
    throw new IscrizioneNonValida('iscrizione non valida');
  }
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, categorie: scelte };
}

// Alla prima raccolta non c'è niente con cui confrontare: nessuna offerta è nuova.
function trovaNuove(annunci, visti, adesso) {
  if (!visti) return [];
  return annunci.filter((a) => !visti[a.id] && adesso - new Date(a.pubblicato) < GIORNI_DI_NOVITA * GIORNO);
}

function ricorda(annunci, visti, adesso) {
  const recenti = Object.entries(visti).filter(([, quando]) => adesso - quando < GIORNI_DI_MEMORIA * GIORNO);
  return { ...Object.fromEntries(recenti), ...Object.fromEntries(annunci.map((a) => [a.id, adesso])) };
}

/** Un'offerta sola si apre direttamente, più offerte aprono l'elenco dei più recenti. */
export function componi(offerte) {
  if (offerte.length === 1) {
    const [offerta] = offerte;
    const paga = `${cifraPaga(offerta.paga)} ${ogniQuanto(offerta)}`.trim();
    return { titolo: offerta.titolo.slice(0, 150), testo: `${paga}, ${offerta.azienda}`.slice(0, 200), indirizzo: `/#${offerta.id}` };
  }
  const quante = {};
  for (const { categoria } of offerte) quante[categoria] = (quante[categoria] ?? 0) + 1;
  const settori = Object.entries(quante).sort((a, b) => b[1] - a[1]);
  const ricerca = new URLSearchParams({ ...(settori.length === 1 && { categoria: settori[0][0] }), ordine: 'data' });
  return {
    titolo: `${offerte.length} nuove offerte`,
    testo: settori.map(([nome, numero]) => `${nome}: ${numero}`).join(', '),
    indirizzo: `/?${ricerca}`,
  };
}
