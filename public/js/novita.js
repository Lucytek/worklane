// Controlla da sola se sono arrivate offerte nuove, senza ricaricare la pagina.

const MINUTI_TRA_CONTROLLI = 5;

export async function leggiJson(indirizzo) {
  const risposta = await fetch(indirizzo);
  if (!risposta.ok) throw new Error(`risposta ${risposta.status}`);
  return risposta.json();
}

export async function leggiRaccolta() {
  const { aggiornato, annunci } = await leggiJson('/dati/annunci.json');
  // Gli annunci di una versione precedente, senza paga, restano fuori finché non arriva la nuova raccolta.
  const validi = annunci.filter((annuncio) => annuncio.paga?.min);
  if (!validi.length) throw new Error('raccolta non pronta');
  return { aggiornato, annunci: validi };
}

/** Chiama alArrivo(raccolta) ogni volta che il server ne pubblica una diversa da quella mostrata. */
export function seguiNovita(dataMostrata, alArrivo) {
  async function controlla() {
    if (document.hidden) return;
    try {
      // "fonti.json" è piccolo: l'elenco completo si scarica solo se la data è cambiata.
      const { aggiornato } = await leggiJson('/dati/fonti.json');
      if (aggiornato === dataMostrata()) return;
      const raccolta = await leggiRaccolta();
      if (raccolta.aggiornato !== dataMostrata()) alArrivo(raccolta);
    } catch {
      // Server spento o raccolta in corso: si riprova al prossimo giro.
    }
  }
  setInterval(controlla, MINUTI_TRA_CONTROLLI * 60_000);
  // Chi torna sulla scheda del browser trova subito l'elenco aggiornato.
  document.addEventListener('visibilitychange', controlla);
}
