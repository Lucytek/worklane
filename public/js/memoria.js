// Ricorda le scelte nel browser di chi visita. Se è bloccata, valgono fino alla chiusura della pagina.

export function ricorda(chiave, valore) {
  try {
    localStorage.setItem(chiave, JSON.stringify(valore));
  } catch {
    // Memoria del browser piena o bloccata: si va avanti senza.
  }
}

export function rileggi(chiave) {
  try {
    return JSON.parse(localStorage.getItem(chiave));
  } catch {
    return null;
  }
}

// Il sito si chiamava Workline: chi lo usava già ritrova le sue scelte sotto il nome nuovo.
function recuperaNomeVecchio() {
  try {
    for (const cosa of ['salvati', 'citta', 'avvisi']) {
      const vecchio = localStorage.getItem(`workline-${cosa}`);
      if (vecchio === null) continue;
      if (localStorage.getItem(`worklane-${cosa}`) === null) localStorage.setItem(`worklane-${cosa}`, vecchio);
      localStorage.removeItem(`workline-${cosa}`);
    }
  } catch {
    // Memoria del browser bloccata: non c'è niente da recuperare.
  }
}

recuperaNomeVecchio();
