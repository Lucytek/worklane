// Riconosce le richieste pagate ("mi serve qualcuno che...") tra i messaggi dei forum.

const INIZIO = 500; // caratteri in cui di solito si capisce chi scrive e cosa vuole

// Chi si offre invece di cercare.
const TITOLO_OFFERTA = /\bfor hire\b|\bavailab(le|ility)\b|disponibile|\bvend(o|esi)\b|\boffr(o|esi)\b|\bopen to\b|\blfw\b|taking on|portfolio|need professional help|\b(years|yrs) (of )?exp|(looking|searching) for (an? |my |new |small |first |remote |freelance |[\w./-]+ ){0,4}(clients?|work|jobs?|opportunit\w+|projects?|agency)\b|job opportunity|\bi (build|finish|make|create)\b|\bi'll\b/i;
const TESTO_OFFERTA = /\bi(?:'|’| a)m (?!looking|seeking|searching|hiring|in need|currently|developing|building|working|making)(?:\w+[, ]+){0,3}an? (?:[\w./-]+ ){0,5}(?:developer|engineer|artist|designer|freelancer|specialist|expert)\b|\bi (?:offer|specialize|help (?:founders|businesses|companies|clients|agencies))|hire me|my (?:portfolio|services|rates?)\b|mi offro|offro i miei servizi/i;
// Con un titolo così chiaro non serve interpretare il testo.
const TITOLO_RICHIESTA = /\bhiring\b|\[(paid|contract)|\bneeded\b|\bwanted\b|\bcerc(o|asi|hiamo)\b/i;
const STIPENDIO_ANNUO = /employment type:\s*full[- ]time|\d{2},\d{3} (per|a) year/i;
const TEMPO_PIENO = /full[- ]time/i;
const A_PROGETTO = /part[- ]time|freelanc|contract(or)?\b|per project|project-based/i;

const CERCA = /\bhir(e|ing)\b|looking (for|to)|\bneed(s|ed)?\b|\bwanted\b|\bseeking\b|search(ing)? for|\[(paid|contract)|\bcerc(o|asi|hiamo)\b|\bserve\b|required/i;
const PARLA_DI_COMPENSO = /\bpa(y|id|yd|yment|ying)\b|budget|\brates?\b|\bquotes?\b|compens|hourly|fixed[- ]price|\bhir(e|ing)\b|freelanc|[€$£]\s?\d|\d\s?[€$£]|pagament|prezz|retribu|preventiv/i;
const TITOLO_SENZA_COMPENSO = /volunteer|volontari|royalt|\bhobby\b|equity|\bsocio\b|associ[ée]|co-?founder|founding|paid if funded|partnership|\[free/i;
const SENZA_COMPENSO = /(?<!\b(no|not|never) )unpaid|rev(enue)?[- ]?shar(e|ing)|no upfront pay/i;
const CONCLUSA = /\[(closed|filled|solved|found)\]|found someone|no longer (looking|accepting|available)|(position|role|job) (is|has been) (now )?(filled|closed)|received a lot of applications|case has been resolved/i;

const PAESI = '(u\\.?s\\.?a?\\.?|united states|uk|india|canada|australia|latam|latin america|poland|philippines|pakistan|brazil|jaipur|dubai|uae|north america|la)';
const ALTRO_PAESE = new RegExp(
  `\\b${PAESI}[- ]?(only\\b|based (only|wordpress|developer|candidate|freelancer))|must be (based |located )?(in )?${PAESI}( based)?\\b`
  + `|(professionals|candidates|developers|applicants|people|residents) (based |located |living )?(in|of) (the )?${PAESI}\\b`, 'i');
const SUL_POSTO = /\bon-?site\b|in[- ]person|\bhybrid\b|relocat/i;
const NON_SUL_POSTO = /\b(no|not|never|without)\b[^.\n]{0,25}(on-?site|in[- ]person|hybrid|relocat)/i;
const LINGUE = '(portuguese|spanish|german|french|polish|dutch|arabic|chinese|japanese)';
const ALTRA_LINGUA = new RegExp(
  `\\b${LINGUE}\\b[^.\\n]{0,25}(required|native|fluent|translator)|(fluent|native)( in)? ${LINGUE}\\b`, 'i');

const CONTINUATIVA = /ongoing|long[- ]term|monthly|per month|\/month|month-to-month|per week|\/week|part[- ]time|mensil|al mese|continuativ|lungo termine/i;
const SINGOLA = /one[- ](time|off)|single (project|job|piece)|fixed[- ]price|flat[- ]rate|short[- ]term|small (job|project|task)|una tantum|lavoro singolo|(this|my) project/i;

/** Vero se dal titolo si capisce che chi scrive propone se stesso. */
export const offreServizi = (titolo) => TITOLO_OFFERTA.test(titolo);

/** Restituisce il motivo dell'esclusione, oppure null se è una vera richiesta pagata e aperta all'Italia. */
export function motivoNonCommissione(titolo, descrizione) {
  const inizio = `${titolo}\n${descrizione.slice(0, INIZIO)}`;
  const tutto = `${titolo}\n${descrizione}`;
  if (offreServizi(titolo)) return 'offre servizi';
  if (!TITOLO_RICHIESTA.test(titolo) && TESTO_OFFERTA.test(inizio)) return 'offre servizi';
  if (!CERCA.test(inizio)) return 'non è una richiesta';
  if (CONCLUSA.test(inizio)) return 'già conclusa';
  if (TITOLO_SENZA_COMPENSO.test(titolo) || SENZA_COMPENSO.test(tutto)) return 'senza compenso certo';
  if (!PARLA_DI_COMPENSO.test(tutto)) return 'non parla di compenso';
  if (ALTRO_PAESE.test(tutto)) return "non aperto all'Italia";
  if (SUL_POSTO.test(tutto) && !NON_SUL_POSTO.test(tutto)) return 'ibrido o in sede';
  if (ALTRA_LINGUA.test(tutto)) return "chiede un'altra lingua";
  return null;
}

/** Sulle stesse bacheche c'è anche chi assume a tempo pieno: quello è un posto, non una commissione. */
export function eTempoPieno(titolo, descrizione) {
  const tutto = `${titolo}\n${descrizione}`;
  return STIPENDIO_ANNUO.test(tutto) || (TEMPO_PIENO.test(tutto) && !A_PROGETTO.test(tutto));
}

/** "Singola" o "continuativa" solo se è scritto, altrimenti resta generica. */
export function tipoDiCommissione(titolo, descrizione) {
  const tutto = `${titolo}\n${descrizione}`;
  if (CONTINUATIVA.test(tutto)) return 'Commissione continuativa';
  return SINGOLA.test(tutto) ? 'Commissione singola' : 'Commissione';
}
