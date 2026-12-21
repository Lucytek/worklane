// Cifra e firma le notifiche come chiedono i browser (Web Push: RFC 8291 e RFC 8292).
// Chi le consegna (Google, Mozilla, Apple, Microsoft) non può leggerne il contenuto.

import {
  createCipheriv, createECDH, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign,
} from 'node:crypto';

const CURVA = 'prime256v1';
const GRANDEZZA_BLOCCO = 4096;
const ORE_DI_VALIDITA = 12;

const daBase64 = (testo) => Buffer.from(testo, 'base64url');
const inBase64 = (dati) => Buffer.from(dati).toString('base64url');
const deriva = (segreto, sale, uso, lunghezza) => Buffer.from(hkdfSync('sha256', segreto, sale, uso, lunghezza));

/** Crea le chiavi con cui il sito firma le notifiche. Vanno create una volta sola e conservate. */
export function creaChiavi() {
  const privata = generateKeyPairSync('ec', { namedCurve: CURVA }).privateKey.export({ format: 'jwk' });
  const pubblica = inBase64(Buffer.concat([Buffer.from([4]), daBase64(privata.x), daBase64(privata.y)]));
  return { pubblica, privata };
}

/** Cifra il testo per un solo browser. "sale" e "mittente" si passano solo nelle prove. */
export function cifra(testo, { p256dh, auth }, sale = randomBytes(16), mittente = nuovoMittente()) {
  const destinatario = daBase64(p256dh);
  const mia = mittente.getPublicKey();
  const uso = Buffer.concat([Buffer.from('WebPush: info\0'), destinatario, mia]);
  const segreto = deriva(mittente.computeSecret(destinatario), daBase64(auth), uso, 32);
  const chiave = deriva(segreto, sale, 'Content-Encoding: aes128gcm\0', 16);
  const nonce = deriva(segreto, sale, 'Content-Encoding: nonce\0', 12);

  const cifrario = createCipheriv('aes-128-gcm', chiave, nonce);
  // Il byte 2 segna la fine dell'ultimo blocco.
  const contenuto = Buffer.concat([cifrario.update(testo), cifrario.update(Buffer.from([2])), cifrario.final()]);
  const grandezza = Buffer.alloc(4);
  grandezza.writeUInt32BE(GRANDEZZA_BLOCCO);
  return Buffer.concat([sale, grandezza, Buffer.from([mia.length]), mia, contenuto, cifrario.getAuthTag()]);
}

function nuovoMittente() {
  const mittente = createECDH(CURVA);
  mittente.generateKeys();
  return mittente;
}

/** L'intestazione che dimostra a chi consegna che la notifica arriva da questo sito. */
export function firma(indirizzo, { pubblica, privata }, contatto, adesso = Date.now()) {
  const parte = (dati) => inBase64(JSON.stringify(dati));
  const scadenza = Math.floor(adesso / 1000) + ORE_DI_VALIDITA * 3600;
  const testo = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: new URL(indirizzo).origin, exp: scadenza, sub: contatto })}`;
  const chiave = createPrivateKey({ key: privata, format: 'jwk' });
  const sigillo = sign('sha256', Buffer.from(testo), { key: chiave, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${testo}.${inBase64(sigillo)}, k=${pubblica}`;
}
