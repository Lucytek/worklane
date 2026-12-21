// I capoluoghi di provincia con le coordinate: servono a ordinare le offerte per vicinanza.
// Lo usa anche la raccolta, per riconoscere le città citate negli annunci.

export const CITTA = {
  Agrigento: [37.31, 13.58], Alessandria: [44.91, 8.61], Ancona: [43.62, 13.52], Andria: [41.23, 16.3],
  Aosta: [45.74, 7.32], Arezzo: [43.46, 11.88], 'Ascoli Piceno': [42.85, 13.58], Asti: [44.9, 8.21],
  Avellino: [40.91, 14.79], Bari: [41.12, 16.87], Barletta: [41.32, 16.28], Belluno: [46.14, 12.22],
  Benevento: [41.13, 14.78], Bergamo: [45.7, 9.67], Biella: [45.57, 8.05], Bologna: [44.49, 11.34],
  Bolzano: [46.5, 11.35], Brescia: [45.54, 10.22], Brindisi: [40.63, 17.94], Cagliari: [39.22, 9.12],
  Caltanissetta: [37.49, 14.06], Campobasso: [41.56, 14.66], Carbonia: [39.17, 8.52], Caserta: [41.07, 14.33],
  Catania: [37.5, 15.09], Catanzaro: [38.91, 16.59], Chieti: [42.35, 14.17], Como: [45.81, 9.08],
  Cosenza: [39.3, 16.25], Cremona: [45.13, 10.02], Crotone: [39.08, 17.13], Cuneo: [44.38, 7.54],
  Enna: [37.57, 14.28], Fermo: [43.16, 13.72], Ferrara: [44.84, 11.62], Firenze: [43.77, 11.26],
  Foggia: [41.46, 15.54], Forlì: [44.22, 12.04], Frosinone: [41.64, 13.34], Genova: [44.41, 8.93],
  Gorizia: [45.94, 13.62], Grosseto: [42.76, 11.11], Imperia: [43.89, 8.03], Isernia: [41.59, 14.23],
  "L'Aquila": [42.35, 13.4], 'La Spezia': [44.1, 9.82], Latina: [41.47, 12.9], Lecce: [40.35, 18.17],
  Lecco: [45.86, 9.4], Livorno: [43.55, 10.31], Lodi: [45.31, 9.5], Lucca: [43.84, 10.5],
  Macerata: [43.3, 13.45], Mantova: [45.16, 10.79], Massa: [44.04, 10.14], Matera: [40.67, 16.6],
  Messina: [38.19, 15.55], Milano: [45.46, 9.19], Modena: [44.65, 10.93], Monza: [45.58, 9.27],
  Napoli: [40.85, 14.27], Novara: [45.45, 8.62], Nuoro: [40.32, 9.33], Oristano: [39.9, 8.59],
  Padova: [45.41, 11.88], Palermo: [38.12, 13.36], Parma: [44.8, 10.33], Pavia: [45.19, 9.16],
  Perugia: [43.11, 12.39], Pesaro: [43.91, 12.91], Pescara: [42.46, 14.21], Piacenza: [45.05, 9.7],
  Pisa: [43.72, 10.4], Pistoia: [43.93, 10.92], Pordenone: [45.96, 12.66], Potenza: [40.64, 15.81],
  Prato: [43.88, 11.1], Ragusa: [36.93, 14.73], Ravenna: [44.42, 12.2], 'Reggio Calabria': [38.11, 15.65],
  'Reggio Emilia': [44.7, 10.63], Rieti: [42.4, 12.86], Rimini: [44.06, 12.57], Roma: [41.9, 12.5],
  Rovigo: [45.07, 11.79], Salerno: [40.68, 14.77], Sassari: [40.73, 8.56], Savona: [44.31, 8.48],
  Siena: [43.32, 11.33], Siracusa: [37.08, 15.29], Sondrio: [46.17, 9.87], Taranto: [40.46, 17.25],
  Teramo: [42.66, 13.7], Terni: [42.56, 12.65], Torino: [45.07, 7.69], Trani: [41.28, 16.42],
  Trapani: [38.02, 12.51], Trento: [46.07, 11.12], Treviso: [45.67, 12.24], Trieste: [45.65, 13.78],
  Udine: [46.06, 13.24], Urbino: [43.73, 12.64], Varese: [45.82, 8.83], Venezia: [45.44, 12.32],
  Verbania: [45.92, 8.55], Vercelli: [45.32, 8.42], Verona: [45.44, 10.99], 'Vibo Valentia': [38.68, 16.1],
  Vicenza: [45.55, 11.55], Viterbo: [42.42, 12.11],
};

const RAGGIO_TERRA = 6371;
const radianti = (gradi) => (gradi * Math.PI) / 180;

function distanza([lat1, lon1], [lat2, lon2]) {
  const a = Math.sin(radianti(lat2 - lat1) / 2) ** 2
    + Math.cos(radianti(lat1)) * Math.cos(radianti(lat2)) * Math.sin(radianti(lon2 - lon1) / 2) ** 2;
  return 2 * RAGGIO_TERRA * Math.asin(Math.sqrt(a));
}

/** Chilometri in linea d'aria tra due città dell'elenco. */
export const chilometri = (una, altra) => Math.round(distanza(CITTA[una], CITTA[altra]));

export function cittaPiuVicina(lat, lon) {
  const lontananza = (nome) => distanza(CITTA[nome], [lat, lon]);
  return Object.keys(CITTA).reduce((scelta, nome) => (lontananza(nome) < lontananza(scelta) ? nome : scelta));
}
