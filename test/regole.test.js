import test from 'node:test';
import assert from 'node:assert/strict';
import { areaDiLavoro, escludeItalia } from '../src/regole/luogo.js';
import { motivoEsclusione, prevedeIncontri } from '../src/regole/qualita.js';
import { categoria, lingua, tipoDiRapporto } from '../src/regole/classifica.js';
import { eTempoPieno, motivoNonCommissione, tipoDiCommissione } from '../src/regole/commissioni.js';
import { pagaDaCifre, pagaDalTesto, pagaDaTesto, pagaDiCommissione } from '../src/regole/paga.js';
import { htmlInTesto } from '../src/testo.js';
import { datiAnnuncio } from '../src/fonti/lettura.js';
import { raccogli } from '../src/raccolta.js';

const inBreve = (paga) => paga && [paga.min, paga.max, paga.valuta, paga.periodo].join(' ').trim();

test("area: riconosce dove è ammessa l'Italia", () => {
  assert.equal(areaDiLavoro(['Milan, Italy', 'Lisbon, Portugal']), 'Italia');
  assert.equal(areaDiLavoro(['Germany', 'France', 'Italy', 'Spain']), 'Europa');
  assert.equal(areaDiLavoro(['Home based - EMEA']), 'Europa');
  assert.equal(areaDiLavoro(['Worldwide']), 'Mondo');
  assert.equal(areaDiLavoro(['Remote'], 'Engineer - Milan, Italy'), 'Italia');
});

test('area: nel dubbio esclude', () => {
  assert.equal(areaDiLavoro(['Remote']), null);
  assert.equal(areaDiLavoro(['Remote USA']), null);
  assert.equal(areaDiLavoro(['Romania']), null);
  assert.equal(areaDiLavoro(['Anywhere in France']), null);
  assert.equal(areaDiLavoro(['Dublin'], 'Account Executive Italy'), null);
});

test("area: scarta chi nel testo rifiuta l'Italia", () => {
  const rifiuti = [
    'Please note that we are unable to consider applications from candidates based in France, Italy, or Germany for this role.',
    'We do not currently hire in Italy or Spain.',
    "We can't accept applicants from the EU.",
    'Candidates based in Italy are not eligible.',
    'Work from anywhere in Europe, except Spain and Italy.',
    "Aperto a tutta l'Europa, tranne l'Italia e la Francia.",
    'Al momento non possiamo accettare candidati residenti in Italia.',
  ];
  for (const frase of rifiuti) assert.equal(escludeItalia(`Bel lavoro.\n${frase}`), true, frase);
});

test("area: non scambia altre frasi per un rifiuto dell'Italia", () => {
  const accettate = [
    "Note, we won't review job applications from outside Europe.",
    'Be based in Europe (excluding the UK).',
    'US$17.50 per hour of recorded audio in Canada and the EU, except Spain, Italy and Poland',
    'We cannot consider applicants without the right to work in the EU.',
    'Fluent German speakers based outside of Germany, in France or Italy, may be considered.',
    'Remote, US and EMEA preferred but not required.',
    'Excluding bonuses, our team in Europe grew a lot.',
    'Non è richiesta esperienza. Cerchiamo persone in tutta Italia.',
    'We are unable to consider applications from candidates based in France.',
  ];
  for (const frase of accettate) assert.equal(escludeItalia(frase), false, frase);
});

test('qualità: esclude ibridi, richieste di denaro e contenuti per adulti', () => {
  assert.equal(motivoEsclusione('Dev', 'You will spend 2 days per week in the office.'), 'ibrido o in sede');
  assert.equal(motivoEsclusione('Dev', 'Serve una quota di iscrizione di 50 euro.'), 'chiede denaro');
  assert.equal(motivoEsclusione('Chat agent (18+)', 'Testo'), 'contenuti per adulti');
  assert.equal(motivoEsclusione('Area Sales Manager', 'Testo'), 'lavoro sul territorio');
  assert.equal(motivoEsclusione('Dev', 'Willingness to travel up to 50% of the time.'), 'richiede trasferte');
  assert.equal(motivoEsclusione('Insegnante', 'Registrati gratuitamente sul portale.'), 'portale a cui iscriversi');
});

test('qualità e area: casi trovati negli annunci veri', () => {
  assert.equal(motivoEsclusione('Evaluator', 'You must be 18+ years old.'), null);
  assert.equal(motivoEsclusione('Dev', 'Travel up to 20% for events.'), 'richiede trasferte');
  assert.equal(motivoEsclusione('Dev', 'Occasional travel to client meetings.'), 'richiede trasferte');
  assert.equal(motivoEsclusione('Dev', 'Our customers are in the travel industry.'), null);
  assert.equal(motivoEsclusione('Dev', 'We are a hybrid company.'), 'ibrido o in sede');
  assert.equal(motivoEsclusione('Dev', 'Experience with hybrid cloud environments.'), null);
  assert.equal(prevedeIncontri('We meet in person twice a year.'), true);
  assert.equal(motivoEsclusione('Conducente professionale con partita iva', 'Testo'), 'lavoro sul territorio');
  assert.equal(motivoEsclusione('Agenti di vendita fotovoltaico', 'Testo'), 'lavoro sul territorio');
  assert.equal(motivoEsclusione('Join our Talent Community', 'Testo'), 'nessun posto aperto');
  assert.equal(areaDiLavoro(['Remote'], 'Engineer (Remote/Anywhere)'), 'Mondo');
  assert.equal(motivoEsclusione('Moderatore', 'Offriamo vitto e alloggio a Malta.'), "trasferimento all'estero");
  assert.equal(motivoEsclusione('Moderator - Remote in Greece', 'Testo'), "trasferimento all'estero");
  assert.equal(motivoEsclusione('Remote Support & Sales Representative', 'Testo'), null);
  assert.equal(motivoEsclusione('Specialist', 'Some of these scams request job application fees.'), null);
  assert.equal(motivoEsclusione('Assistenza clienti email partita iva', 'Testo'), null);
  assert.equal(areaDiLavoro(['Home based - Worldwide'], 'Field Manager (Americas)'), null);
  assert.equal(pagaDalTesto('US pay range $185,000—$261,000 USD'), null);
});

test('qualità: non punisce avvisi antitruffa e incontri occasionali', () => {
  assert.equal(motivoEsclusione('Dev', 'We will never ask you for an application fee.'), null);
  assert.equal(motivoEsclusione('Dev', 'We meet for 3 days a year in our office.'), null);
});

test('qualità: esclude il trading per principianti e chi ispeziona sul posto', () => {
  assert.equal(motivoEsclusione('Junior Crypto Trader (Remote)', 'Testo'), 'possibile truffa');
  assert.equal(motivoEsclusione('Senior Inspector Triveneto', 'Testo'), 'lavoro sul territorio');
});

test('qualità: esclude chi paga solo a provvigione e le vendite a rete', () => {
  assert.equal(motivoEsclusione('Collaboratore commerciale a provvigione', 'Testo'), 'solo provvigione');
  assert.equal(motivoEsclusione('Gestione clienti', 'Per sviluppare una propria rete commerciale.'), 'vendita a rete');
  assert.equal(motivoEsclusione('Venditore', 'Fisso mensile più provvigioni.'), null);
});

test("fonti: legge i dati dell'annuncio anche se un altro blocco è scritto male", () => {
  const blocco = (testo) => `<script type="application/ld+json">${testo}</script>`;
  const pagina = blocco('{rotto') + blocco('[{"@type":"JobPosting","title":"Grafico"}]');
  assert.equal(datiAnnuncio(pagina).title, 'Grafico');
});

test('fonti: Remotive non viene riletta prima di 6 ore, anche se non aveva annunci', async () => {
  const letture = async (oreFa) => {
    const adesso = new Date();
    const fonti = [{ chiave: 'remotive', letta: new Date(adesso - oreFa * 3_600_000).toISOString() }];
    const indirizzi = [];
    const leggi = async (indirizzo) => { indirizzi.push(indirizzo); throw new Error('rete finta'); };
    await raccogli({ aziende: [], rete: { json: leggi, testo: leggi }, precedente: { annunci: [], fonti }, adesso });
    return indirizzi.filter((indirizzo) => indirizzo.includes('remotive')).length;
  };
  assert.equal(await letture(5), 0);
  assert.equal(await letture(6), 1);
});

test('fonti: se una non risponde, i suoi annunci restano per un giorno', async () => {
  const restano = async (oreFa) => {
    const adesso = new Date();
    const annuncio = { origine: 'remotive', azienda: 'A', titolo: 'T', verificato: new Date(adesso - oreFa * 3_600_000).toISOString() };
    const spenta = async () => { throw new Error('rete finta'); };
    const { annunci } = await raccogli({ aziende: [], rete: { json: spenta, testo: spenta }, precedente: { annunci: [annuncio], fonti: [] }, adesso });
    return annunci.length;
  };
  assert.equal(await restano(23), 1);
  assert.equal(await restano(25), 0);
});

test('classificazione', () => {
  assert.equal(categoria('Psicologo/Psicoterapeuta'), 'Salute e psicologia');
  assert.equal(categoria('Biology Expert - AI Trainer (Italy)'), 'Addestrare l’AI');
  assert.equal(categoria('Customer Support Specialist'), 'Assistenza clienti');
  assert.equal(categoria('Back End Engineer'), 'Sviluppo e IT');
  assert.equal(tipoDiRapporto('FullTime', 'Dev'), 'Dipendente');
  assert.equal(tipoDiRapporto('Contractor', 'Dev'), 'Freelance o a contratto');
  assert.equal(tipoDiRapporto(undefined, 'Dev'), null);
  assert.equal(lingua('Cerchiamo una persona che lavori con il team per lo sviluppo della app'), 'it');
  assert.equal(lingua('We are looking for you to work with our team'), 'en');
});

test('paga: solo cifre scritte dalla fonte', () => {
  assert.equal(inBreve(pagaDaCifre({ min: 40000, max: 50000, valuta: 'EUR', periodo: 'per-year-salary' })), '40000 50000 EUR anno');
  assert.equal(pagaDaCifre({ min: null, max: null, valuta: 'USD' }), null);
  assert.equal(inBreve(pagaDalTesto('The salary range is €60,000 - €80,000 per year')), '60000 80000 EUR anno');
  assert.equal(inBreve(pagaDalTesto('RAL 30.000 - 35.000 €')), '30000 35000 EUR anno');
  assert.equal(pagaDalTesto('We manage $10 - $20 million in assets and pay well'), null);
});

test('paga: legge i modi in cui la scrivono le fonti', () => {
  assert.equal(inBreve(pagaDaTesto('€89.7K - €152.3K')), '89700 152300 EUR');
  assert.equal(inBreve(pagaDaTesto('$35,3k- $52k')), '35300 52000 USD');
  assert.equal(inBreve(pagaDaTesto('$50-85 /hour')), '50 85 USD ora');
  assert.equal(inBreve(pagaDaTesto('1K€ - 10K€')), '1000 10000 EUR');
  assert.equal(inBreve(pagaDaTesto('PLN 128K - PLN 160K')), '128000 160000 PLN');
  assert.equal(inBreve(pagaDalTesto('Rate: 11 USD per hour')), '11 11 USD ora');
  assert.equal(inBreve(pagaDalTesto('Italy | $11-$14 USD Per Hour')), '11 14 USD ora');
  assert.equal(inBreve(pagaDalTesto('Competitive monthly rate ($2,000–$3,000 USD) based on experience')), '2000 3000 USD mese');
  assert.equal(inBreve(pagaDalTesto('Pay: Starting at 10 EUR/hour.')), '10 10 EUR ora');
  assert.equal(inBreve(pagaDalTesto('Fixed salary: €1,800 net per month')), '1800 1800 EUR mese');
  assert.equal(inBreve(pagaDalTesto('RAL a partire da 25000 €, secondo esperienza')), '25000 25000 EUR anno');
});

test('paga: non confonde i benefit e gli errori con lo stipendio', () => {
  assert.equal(pagaDalTesto('Learning and development budget of USD 2,000 per year, annual compensation review'), null);
  assert.equal(pagaDalTesto('A weekly lunch stipend of $75 per week'), null);
  assert.equal(pagaDaCifre({ min: 45, valuta: 'USD', periodo: 'annual' }), null);
});

test('commissioni: tiene chi cerca, scarta chi si offre o non paga', () => {
  assert.equal(motivoNonCommissione('[CERCO] Articolisti/Copywriters', 'Cerco articolisti. Inviare info e prezzi.'), null);
  assert.equal(motivoNonCommissione('Texture painter wanted', 'We are looking for a texture painter. Pay is 200€.'), null);
  assert.equal(motivoNonCommissione('Simple helmet', "I'm looking for a Rhino designer, paid work."), null);
  assert.equal(motivoNonCommissione('Bubble apps', 'Hi, I’m Adam, a freelance developer. Looking for paid work.'), 'offre servizi');
  assert.equal(eTempoPieno('Developer', 'We are hiring, full-time.'), true);
  assert.equal(eTempoPieno('Developer', 'Freelance, could become full-time.'), false);
  assert.equal(motivoNonCommissione('[For Hire] Game Developer', 'Testo'), 'offre servizi');
  assert.equal(motivoNonCommissione('Junior developer looking for a first client', 'Testo'), 'offre servizi');
  assert.equal(motivoNonCommissione('[ROYALTY] Looking for a 3D Artist', 'Testo'), 'senza compenso certo');
  assert.equal(motivoNonCommissione('Looking for a tutor', 'On-site tutor, paid.'), 'ibrido o in sede');
  assert.equal(motivoNonCommissione('Hiring n8n developer', 'Location: Remote – India Only'), "non aperto all'Italia");
});

test('commissioni: durata e paga solo se scritte', () => {
  assert.equal(tipoDiCommissione('Setup', 'One-time, flat-rate setup'), 'Commissione singola');
  assert.equal(tipoDiCommissione('Web developer', 'Paid contract with ongoing monthly work'), 'Commissione continuativa');
  assert.equal(tipoDiCommissione('Logo', 'Mi serve un logo'), 'Commissione');
  assert.equal(inBreve(pagaDiCommissione('Pay is 200€, if you are interested')), '200 200 EUR');
  assert.equal(inBreve(pagaDiCommissione('Fixed Price ($200–$300) + Paid Phases')), '200 300 USD');
  assert.equal(inBreve(pagaDiCommissione('We pay $25/hour')), '25 25 USD ora');
  assert.equal(pagaDiCommissione('We raised $20 million'), null);
});

test('testo: toglie i tag e conserva la struttura', () => {
  assert.equal(htmlInTesto('&lt;p&gt;Ciao &amp;amp; benvenuto&lt;/p&gt;'), 'Ciao & benvenuto');
  assert.equal(htmlInTesto('<h2>Cosa farai</h2><ul><li><p>Uno</p></li><li>Due</li></ul>'), '# Cosa farai\n\n• Uno\n\n• Due');
  assert.equal(htmlInTesto('<script>alert(1)</script>Testo'), 'Testo');
});
