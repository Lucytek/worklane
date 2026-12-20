// Filtri e ordinamento. Le scelte stanno nell'indirizzo, così una ricerca si può condividere.

const CAMPI = ['testo', 'genere', 'categoria', 'tipo', 'periodo', 'area', 'lingua', 'ordine'];
const SPUNTE = ['diretto', 'salvati'];
const BLOCCO_PER_AZIENDA = 3;
const POSTI_PER_COMMISSIONE = 3;
const ORDINE_AREE = ['Italia', 'Europa', 'Mondo'];

export function leggiDaIndirizzo(modulo) {
  const parametri = new URLSearchParams(location.search);
  for (const campo of CAMPI) modulo.elements[campo].value = parametri.get(campo) ?? '';
  for (const spunta of SPUNTE) modulo.elements[spunta].checked = parametri.has(spunta);
}

export function leggiDalModulo(modulo) {
  const filtri = {};
  for (const campo of CAMPI) filtri[campo] = modulo.elements[campo].value.trim();
  for (const spunta of SPUNTE) filtri[spunta] = modulo.elements[spunta].checked;
  return filtri;
}

export function scriviNellIndirizzo(filtri) {
  const parametri = new URLSearchParams();
  for (const campo of CAMPI) if (filtri[campo]) parametri.set(campo, filtri[campo]);
  for (const spunta of SPUNTE) if (filtri[spunta]) parametri.set(spunta, '1');
  const ricerca = parametri.size ? `?${parametri}` : '';
  history.replaceState(null, '', location.pathname + ricerca + location.hash);
}

export function ciSonoFiltri({ ordine, ...filtri }) {
  return Object.values(filtri).some(Boolean);
}

function semplifica(testo) {
  return testo.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

export function applica(annunci, filtri, salvati) {
  const parole = semplifica(filtri.testo).split(/\s+/).filter(Boolean);
  const scelti = annunci.filter((a) => {
    const testo = semplifica(`${a.titolo} ${a.azienda} ${a.categoria} ${a.tipo ?? ''} ${a.estratto}`);
    return parole.every((parola) => testo.includes(parola))
      && (!filtri.genere || a.genere === filtri.genere)
      && (!filtri.categoria || a.categoria === filtri.categoria)
      && (!filtri.tipo || a.tipo === filtri.tipo)
      && (!filtri.area || a.area === filtri.area)
      && (!filtri.lingua || a.lingua === filtri.lingua)
      && (!filtri.periodo || a.paga.periodo === filtri.periodo)
      && (!filtri.diretto || a.contatto !== 'account')
      && (!filtri.salvati || salvati.has(a.id));
  });
  const piuRecente = (a, b) => b.pubblicato.localeCompare(a.pubblicato);
  scelti.sort(piuRecente);
  if (filtri.ordine === 'data') return scelti;
  const turno = turni(scelti);
  scelti.sort((a, b) => precedenza(a) - precedenza(b) || turno.get(a) - turno.get(b) || piuRecente(a, b));
  return mescola(scelti);
}

// Le commissioni sono poche: una ogni tre posti, altrimenti finirebbero in fondo all'elenco.
function mescola(annunci) {
  const commissioni = annunci.filter((a) => a.genere === 'commissione');
  const posti = annunci.filter((a) => a.genere !== 'commissione');
  const insieme = [];
  while (posti.length || commissioni.length) {
    insieme.push(...posti.splice(0, POSTI_PER_COMMISSIONE), ...commissioni.splice(0, 1));
  }
  return insieme;
}

// Chi pubblica centinaia di annunci non deve coprire gli altri: le aziende si alternano a blocchi.
function turni(annunci) {
  const visti = new Map();
  return new Map(annunci.map((annuncio) => {
    const chiave = `${annuncio.azienda}|${precedenza(annuncio)}`;
    const numero = visti.get(chiave) ?? 0;
    visti.set(chiave, numero + 1);
    return [annuncio, Math.floor(numero / BLOCCO_PER_AZIENDA)];
  }));
}

// Prima gli annunci per l'Italia, poi chi si può contattare senza account.
function precedenza(annuncio) {
  return ORDINE_AREE.indexOf(annuncio.area) * 2 + (annuncio.contatto === 'account' ? 1 : 0);
}
