// Offerte salvate: restano solo nel browser di chi visita, nessun account.

const CHIAVE = 'workline-salvati';

function carica() {
  try {
    return new Set(JSON.parse(localStorage.getItem(CHIAVE) ?? '[]'));
  } catch {
    return new Set();
  }
}

export const salvati = carica();

export function alterna(id) {
  if (!salvati.delete(id)) salvati.add(id);
  try {
    localStorage.setItem(CHIAVE, JSON.stringify([...salvati]));
  } catch {
    // Se il browser blocca la memoria locale, i salvati valgono fino alla chiusura della pagina.
  }
}
