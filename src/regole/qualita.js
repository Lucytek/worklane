// Motivi per cui un annuncio non entra in Worklane, anche se la fonte lo dichiara da remoto.

// Worklane tiene solo lavori che si fanno restando a casa: basta una trasferta richiesta per uscire.
const TRASFERTE_RICHIESTE = /(frequent|regular|significant|periodic|extensive|occasional|some|international|overnight|business|required)\w*\s(\w+\s)?travel(?!\s(opportunit|industry|agenc|product|market|compan|brand))|(willing\w*|ability|able|need|expect\w*|open|ready)\s(and (able|ability) )?to\s(occasionally\s)?travel|travel(l?ing)?\s(is\s)?(required|regularly|frequently|occasionally|requirement|as (needed|required))|travel up to|undertake travel|like occasional travel|(disponibilità|disposto|disposta) (a|alle) (trasfert|viaggi|spostament)/i;
const LAVORO_FUORI_CASA = /motor vehicle record|driver'?s licen[cs]e (is )?required|patente (b|di guida)|automunit|auto propria|(visit\w*|on-?site (visits?|with)) (clients|customers|client sites)|on-?site visits?\b|client sites\b/i;
const MODALITA_IBRIDA = /hybrid (compan|work|team|schedule|capacity|office|position|near|remote)|(based|role is|full-time) in-office|in-office (in|days)\b|work\w* (in )?hybrid|modalità ibrida|(location|workplace|sede)[^.\n]{0,40}\b(hybrid|ibrid[oa])\b|expectation[^.\n]{0,30} in office/i;
// Ritrovi della squadra: non escludono l'annuncio, ma il sito li segnala.
const INCONTRI = /(team|company|quarterly|annual|yearly|global|in-person)[ -](gathering|retreat|offsite|meetup|sprint|meeting)|off-?sites?\b|meet (up )?in[- ]person|in-person (onboarding|meeting|event)|workation/i;

// Frasi che parlano di denaro senza chiederlo a chi si candida: divieti, avvisi antitruffa, agenzie.
const NON_CHIEDE_DENARO = /\b(no|non|mai|nessun\w*|senza|not|never|without|don't|won't|scams?|fraud\w*|truff\w+|agency|agencies)\b/i;
const RICHIESTA_DENARO = /quota (di iscrizione|d'ingresso|associativa)|(versamento|deposito|investimento) iniziale|kit (iniziale )?a pagamento|(registration|application|onboarding|enrol+ment) fee|upfront (fee|payment)|pay (a|the) (fee|deposit)/i;
const SOLO_PROVVIGIONE = /commission[- ]only|(solo|esclusivamente) (a )?provvigion/i;
const TITOLO_A_PROVVIGIONE = /\ba provvigion[ei]\b/i;
// Sistemi in cui si guadagna soprattutto portando altre persone.
const VENDITA_A_RETE = /network marketing|multi-?level marketing|\b(propria|tua) rete (commerciale|di vendita)/i;
const ISCRIZIONE_A_PORTALE = /registrati (gratuitamente|gratis)/i;

// "18+" conta solo nel titolo: nel testo spesso indica soltanto l'età minima.
const TITOLO_ADULTI = /\b18\+|\badult\b/i;
const CONTENUTI_ADULTI = /onlyfans|fan chat|creator subscription|adult (entertainment|industry)|contenuti per adulti/i;

// Stipendi alti a chi inizia a fare trading: è il copione tipico delle truffe.
const TRADING_PER_PRINCIPIANTI = /\b(junior|trainee|beginner|entry[- ]level)\b.*\btrader\b/i;

const TITOLO_SENZA_POSTO = /talent (community|pool|network)|general application|candidatura spontanea/i;
const TITOLO_IN_SEDE = /\b(hybrid|ibrid[oa]|on-?site)\b/i;
const TITOLO_SUL_TERRITORIO = /\b(nord[ -]?(est|ovest)|north-?(east|west)|area (sales )?manager|regional sales|field (sales|account)|territory (manager|sales)|(?<!development |inside |inbound |outbound |& )sales representative)\b/i;
// Mestieri che non si possono fare da casa, qualunque cosa dichiari la fonte.
const TITOLO_FUORI_CASA = /\b(conducent[ei]|autist[ai]|driver(?! support)|corrier[ei]|magazzinier[ei]|medical science liaison|clinical research associate|cra( ii?)?|outage|inspector|ispettore|expediter)\b/i;
const AGENTE_DI_COMMERCIO = /\bagent[ei] (di (vendita|commercio)|commercial[ei])\b/i;
// "Da remoto", ma vivendo in un altro paese.
const TRASFERIMENTO_ALL_ESTERO = /(home|remote|remotely|remoto) (in|from|dalla|in) (greece|portugal|grecia|portogallo|malta|cyprus|cipro|bulgaria)|ready to relocate|trasferi(mento|rsi) all'estero|vitto e alloggio/i;
const GIORNI ='\\b(?:\\d|one|two|three|four|un|uno|due|tre|quattro)\\s*(?:-\\s*\\d\\s*)?(?:days?|giorn[io])\\b';
const UFFICIO = '\\b(?:office|on-?site|ufficio|in sede)\\b';
const GIORNI_IN_UFFICIO = new RegExp(`${GIORNI}[^.\\n]{0,40}${UFFICIO}|${UFFICIO}[^.\\n]{0,40}${GIORNI}`, 'i');
const OGNI_SETTIMANA = /week|settiman/i;
const PARLA_DI_VIAGGI = /travel|trasfert/i;

const inFrasi = (testo) => testo.split(/(?<=[.!?])\s|\n/);

/** Dice se l'annuncio parla di ritrovi dal vivo con la squadra. */
export const prevedeIncontri = (descrizione) => INCONTRI.test(descrizione);

function richiedeTrasferte(frasi) {
  return frasi.some((f) => TRASFERTE_RICHIESTE.test(f) || (PARLA_DI_VIAGGI.test(f) && /[1-9]\d?\s?%/.test(f)));
}

/** Restituisce il motivo dell'esclusione, oppure null se l'annuncio va bene. */
export function motivoEsclusione(titolo, descrizione) {
  const tutto = `${titolo}\n${descrizione}`;
  const frasi = inFrasi(tutto);
  if (TITOLO_ADULTI.test(titolo) || CONTENUTI_ADULTI.test(tutto)) return 'contenuti per adulti';
  if (TRADING_PER_PRINCIPIANTI.test(titolo)) return 'possibile truffa';
  if (TITOLO_SENZA_POSTO.test(titolo)) return 'nessun posto aperto';
  if (TITOLO_IN_SEDE.test(titolo)) return 'ibrido o in sede';
  if (frasi.some((f) => GIORNI_IN_UFFICIO.test(f) && OGNI_SETTIMANA.test(f))) return 'ibrido o in sede';
  if (TITOLO_SUL_TERRITORIO.test(titolo) || TITOLO_FUORI_CASA.test(titolo)) return 'lavoro sul territorio';
  if (AGENTE_DI_COMMERCIO.test(tutto)) return 'lavoro sul territorio';
  if (TRASFERIMENTO_ALL_ESTERO.test(tutto)) return "trasferimento all'estero";
  if (MODALITA_IBRIDA.test(tutto)) return 'ibrido o in sede';
  if (LAVORO_FUORI_CASA.test(tutto)) return 'lavoro sul territorio';
  if (richiedeTrasferte(frasi)) return 'richiede trasferte';
  if (SOLO_PROVVIGIONE.test(tutto) || TITOLO_A_PROVVIGIONE.test(titolo)) return 'solo provvigione';
  if (VENDITA_A_RETE.test(tutto)) return 'vendita a rete';
  if (ISCRIZIONE_A_PORTALE.test(tutto)) return 'portale a cui iscriversi';
  // "Non chiediamo mai una registration fee" è un avviso contro le truffe, non una richiesta.
  if (frasi.some((f) => RICHIESTA_DENARO.test(f) && !NON_CHIEDE_DENARO.test(f))) return 'chiede denaro';
  return null;
}
