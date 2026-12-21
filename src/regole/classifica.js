// Categoria, tipo di rapporto e lingua di un annuncio.

// L'ordine conta: vince la prima categoria che corrisponde al titolo.
const CATEGORIE = [
  // Lavori a ore in cui si controllano o si scrivono risposte per insegnare a un'intelligenza artificiale.
  ['Addestrare l’AI', /\bai\b.*\b(train(er|ing)|tutor|evaluat\w+|annotat\w+)|\b(evaluator|rater|annotator|data contributor|benchmark expert)\b|\bexpert\b.*\b(remote|contract|phd)\b|\bphd\b/i],
  ['Insegnamento', /insegnant|teacher|tutor\b|lezioni|ripetizioni|docente/i],
  ['Salute e psicologia', /clinical|medical|psic(olog|oterap|hiatr)|psychiatr|psycholog|therapist|medic[oa]?\b|nurse|adhd/i],
  ['Lingue e traduzioni', /translat|tradutt|linguist|locali[sz]ation|interpret|transcri|search engine evaluator|native .*speaker/i],
  ['Assistenza clienti', /customer (support|service|care|success|experience)|support (engineer|specialist|agent|representative)|technical support|assistenza|centralin|call center|supporto clienti|telefonic[oi]|concierge|help ?desk|energy specialist/i],
  ['Vendite', /\bsales\b|account (executive|manager|director)|business development|\b[sb]dr\b|vendit|commercial[ei]|teleselling|telemarketing|outbound|partner (manager|sales)|partnerships?/i],
  ['Amministrazione e HR', /data entry|inserimento dati|contabil|impiegat/i],
  ['Dati e AI', /\bdata\b|machine learning|\bml\b|\bai\b|analytics|analyst|scientist|research/i],
  ['Design e contenuti', /design|\bux\b|\bui\b|creative|copywriter|content|video|writer|editor|redattor|grafic|artist|technical author|storytelling|articolist|\b3d\b|blender|rhino|grasshopper|\bcad\b|modell?er\b|animator/i],
  ['Sviluppo e IT', /engineer|developer|sviluppat|programmat|devops|\bsre\b|software|architect|security|\bqa\b|frontend|backend|full.?stack|tech lead|administrator|technical staff|technology officer|infrastructure|\bit\b|automation|\bn8n\b|wordpress|integration|arduino|unreal/i],
  ['Marketing', /marketing|\bseo\b|growth|social media|community|brand|communications|campaign|events?\b|public relations|paid search|performance marketer|\bads\b/i],
  ['Amministrazione e HR', /accountant|accounting|finance|financial|payroll|legal|counsel|recruit|talent|people|\bhr\b|tax|clerk|assistant|segretari|amministra|compliance|treasury|controller|buyer|procurement|auditor/i],
  ['Prodotto e progetti', /product|project|program|scrum|operations|consultant|manager/i],
];

const TIPI = [
  ['Stage', /\bintern(ship)?\b|\bstage\b|tirocini/i],
  ['Freelance o a contratto', /contract|freelanc|collaborazione|partita iva|temporary|\btemp\b/i],
  ['Part-time', /part[-_ ]?time/i],
  ['Dipendente', /full[-_ ]?time|permanent|employee|tempo (pieno|determinato|indeterminato)/i],
];

const PAROLE_COMUNI = {
  it: /\b(il|lo|gli|che|di|per|con|una|sono|della|nel|alla|più|lavoro)\b/gi,
  en: /\b(the|and|of|to|with|you|our|we|for|are|your|will)\b/gi,
  de: /\b(der|die|und|das|mit|für|wir|ist|dich|eine|du|zu)\b/gi,
  fr: /\b(le|les|des|et|vous|nous|pour|une|dans|est|avec|du)\b/gi,
  es: /\b(el|los|las|y|para|con|una|del|que|en|tu|por)\b/gi,
};

export const NOMI_CATEGORIE = [...new Set(CATEGORIE.map(([nome]) => nome)), 'Altro'];

function prima(elenco, testo) {
  return elenco.find(([, forma]) => forma.test(testo))?.[0] ?? null;
}

export function categoria(titolo) {
  return prima(CATEGORIE, titolo) ?? 'Altro';
}

export function tipoDiRapporto(dichiarato, titolo) {
  return prima(TIPI, dichiarato ?? '') ?? prima(TIPI.slice(0, 3), titolo);
}

export function lingua(testo) {
  const campione = testo.slice(0, 4000);
  const punti = Object.entries(PAROLE_COMUNI)
    .map(([codice, forma]) => [codice, campione.match(forma)?.length ?? 0]);
  return punti.sort((a, b) => b[1] - a[1])[0][0];
}
