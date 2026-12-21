// Offerte salvate: restano solo nel browser di chi visita, nessun account.

import { ricorda, rileggi } from './memoria.js';

const CHIAVE = 'worklane-salvati';

export const salvati = new Set(rileggi(CHIAVE) ?? []);

export function alterna(id) {
  if (!salvati.delete(id)) salvati.add(id);
  ricorda(CHIAVE, [...salvati]);
}
