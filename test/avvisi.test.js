import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createPublicKey, verify } from 'node:crypto';
import { componi, creaAvvisi } from '../src/avvisi/avvisi.js';
import { cifra, creaChiavi, firma } from '../src/avvisi/cifratura.js';
import { cittaCitata } from '../src/regole/citta.js';
import { trovaFile } from '../src/richieste.js';
import { chilometri, cittaPiuVicina } from '../public/js/citta.js';

const ADESSO = Date.parse('2026-12-21T12:00:00Z');
const CHIAVI_BROWSER = {
  p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
};
const iscrizione = (nome) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${nome}`, keys: CHIAVI_BROWSER });
const offerta = (id, categoria, pubblicato = ADESSO) => ({
  id, categoria, titolo: `Lavoro ${id}`, azienda: 'Prova', genere: 'posto',
  paga: { min: 1500, max: 1500, valuta: 'EUR', periodo: 'mese' }, pubblicato: new Date(pubblicato).toISOString(),
});

async function avvisiDiProva(esito = () => true) {
  const spediti = [];
  const archivio = { stato: null, leggi: async () => null, scrivi: async (stato) => { archivio.stato = structuredClone(stato); } };
  const consegna = async (iscritto, messaggio) => { spediti.push([iscritto.endpoint.split('/').at(-1), messaggio]); return esito(iscritto); };
  return { avvisi: await creaAvvisi({ archivio, consegna }), archivio, spediti };
}

test("avvisi: la cifratura dà il risultato dell'esempio ufficiale (RFC 8291)", () => {
  const mittente = createECDH('prime256v1');
  mittente.setPrivateKey(Buffer.from('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', 'base64url'));
  const risultato = cifra('When I grow up, I want to be a watermelon', CHIAVI_BROWSER, Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url'), mittente);
  assert.equal(risultato.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('avvisi: la firma è valida e vale solo per chi consegna', () => {
  const chiavi = creaChiavi();
  const intestazione = firma('https://fcm.googleapis.com/fcm/send/x', chiavi, 'https://esempio.it', ADESSO);
  const [testa, corpo, sigillo] = intestazione.match(/t=([^,]+)/)[1].split('.');
  const { d, ...pubblica } = chiavi.privata;
  const chiave = { key: createPublicKey({ key: pubblica, format: 'jwk' }), dsaEncoding: 'ieee-p1363' };
  assert.ok(verify('sha256', Buffer.from(`${testa}.${corpo}`), chiave, Buffer.from(sigillo, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(corpo, 'base64url')).aud, 'https://fcm.googleapis.com');
});

test('avvisi: arrivano solo per i settori scelti, solo per offerte nuove e una volta sola', async () => {
  const { avvisi, spediti } = await avvisiDiProva();
  await avvisi.iscrivi({ iscrizione: iscrizione('anna'), categorie: ['Marketing'] });
  await avvisi.annuncia([offerta('a', 'Marketing')], ADESSO);
  assert.equal(spediti.length, 0, 'la prima raccolta non è una novità');

  const vecchia = offerta('d', 'Marketing', ADESSO - 10 * 86_400_000);
  const raccolta = [offerta('a', 'Marketing'), offerta('b', 'Marketing'), offerta('c', 'Vendite'), vecchia];
  await avvisi.annuncia(raccolta, ADESSO);
  assert.deepEqual(spediti.map(([chi, m]) => [chi, m.indirizzo]), [['anna', '/#b']]);

  await avvisi.annuncia([], ADESSO + 3_600_000);
  await avvisi.annuncia(raccolta, ADESSO + 7_200_000);
  assert.equal(spediti.length, 1, 'un annuncio che sparisce e torna non si ripete');
});

test('avvisi: cambiare settori sostituisce la scelta, chi non esiste più viene tolto', async () => {
  const { avvisi, archivio, spediti } = await avvisiDiProva(() => false);
  await avvisi.iscrivi({ iscrizione: iscrizione('anna'), categorie: ['Marketing'] });
  await avvisi.iscrivi({ iscrizione: iscrizione('anna'), categorie: ['Vendite', 'Inventata'] });
  assert.deepEqual(archivio.stato.iscritti.map((i) => i.categorie), [['Vendite']]);
  await avvisi.annuncia([], ADESSO);
  await avvisi.annuncia([offerta('a', 'Vendite')], ADESSO);
  assert.equal(spediti.length, 1);
  assert.equal(archivio.stato.iscritti.length, 0);
});

test('avvisi: rifiuta indirizzi che non sono servizi di notifica', async () => {
  const { avvisi } = await avvisiDiProva();
  const prova = (endpoint, keys = CHIAVI_BROWSER) => avvisi.iscrivi({ iscrizione: { endpoint, keys }, categorie: ['Vendite'] });
  await assert.rejects(prova('https://192.168.0.1/x'));
  await assert.rejects(prova('http://fcm.googleapis.com/x'));
  await assert.rejects(prova('https://fcm.googleapis.com.esempio.it/x'));
  await assert.rejects(prova('https://fcm.googleapis.com/x', { p256dh: 'AA', auth: 'AA' }));
  await assert.rejects(avvisi.iscrivi({ iscrizione: iscrizione('x'), categorie: [] }));
  await prova('https://web.push.apple.com/x');
  await prova('https://updates.push.services.mozilla.com/wpush/v2/x');
  await prova('https://wns2-par02p.notify.windows.com/w/?token=x');
});

test('avvisi: più offerte diventano una notifica sola', () => {
  const insieme = componi([offerta('a', 'Vendite'), offerta('b', 'Vendite'), offerta('c', 'Marketing')]);
  assert.equal(insieme.titolo, '3 nuove offerte');
  assert.equal(insieme.testo, 'Vendite: 2, Marketing: 1');
  assert.equal(insieme.indirizzo, '/?ordine=data');
  assert.equal(componi([offerta('a', 'Vendite'), offerta('b', 'Vendite')]).indirizzo, '/?categoria=Vendite&ordine=data');
});

test('server: iscrizioni e chiavi private non si possono scaricare', () => {
  assert.ok(trovaFile('/dati/annunci.json'));
  assert.ok(trovaFile('/dati/testi/abc123.json'));
  const tentativi = [
    '/dati/avvisi.json', '/dati/avvisi.json.nuovo', '/dati//avvisi.json', '/dati/testi/..%2favvisi.json',
    '/..%2fdati%2favvisi.json', '/js/..%2f..%2fdati/avvisi.json', '/%2e%2e%2fdati%2favvisi.json',
  ];
  for (const indirizzo of tentativi) assert.equal(trovaFile(indirizzo), null, indirizzo);
});

test('vicinanza: riconosce la città citata e misura le distanze', () => {
  assert.equal(cittaCitata('Voice Engineer - Milan', 'Italy', 'Rome office'), 'Milano');
  assert.equal(cittaCitata('Dev', 'Italia', 'con sede a Forlì.'), 'Forlì');
  assert.equal(cittaCitata('Dev', 'United States', 'Based in Naples, Florida'), null);
  assert.equal(cittaCitata('Dev', 'Italia', "aperto all'America Latina, fermo restando"), null);
  assert.equal(cittaCitata('Dev', 'Italia', 'Romania e Baricentro'), null);
  assert.ok(Math.abs(chilometri('Milano', 'Roma') - 477) < 10);
  assert.equal(cittaPiuVicina(45.5, 9.1), 'Milano');
});
