# Fonti e regole

Da dove arrivano le offerte, come aggiungerne altre e cosa viene scartato.

## Da dove arrivano

| Fonte | Come ci si candida |
|---|---|
| Siti ufficiali delle aziende in `config/aziende.json` | Modulo dell'azienda, senza account |
| Workable (annunci da remoto per l'Italia) | Modulo dell'azienda, senza account |
| Hacker News, "Who is hiring" | Email aziendale di chi assume |
| Forum e bacheche in `config/bacheche.json` (commissioni) | Email se l'autore l'ha scritta, altrimenti dalla pagina originale: sui forum può servire un account gratuito |
| PortaleLavoro.org, Crebs e Freelanceboard (italiani) | Modulo del sito su PortaleLavoro; account gratuito su Crebs e Freelanceboard |
| Real Work From Anywhere | Dalla pagina originale dell'annuncio |
| Remotive, Jobicy, 4dayweek.io e Himalayas | Può servire un account gratuito, il sito lo segnala |

Tutte le fonti sono gratuite e si leggono senza chiavi né registrazioni. LinkedIn e Indeed vietano la copia automatica degli annunci, quindi non ci sono.

Remotive, Jobicy, 4dayweek.io e Himalayas chiedono di essere citati con un collegamento all'annuncio originale: non va tolto, e i loro annunci non vanno passati ad altri portali.

### Ogni quanto vengono lette

Il giro parte ogni 30 minuti, ma non tutte le fonti vengono rilette ogni volta: `oreMinime`, nel file di ogni fonte, dice quante ore devono passare. Remotive, per esempio, chiede di non essere letto più di 4 volte al giorno.

Himalayas ha più di cento pagine: l'elenco completo si legge ogni 6 ore, le ultime offerte a ogni giro. Le ricerche che fanno emergere gli annunci in italiano sono in `src/fonti/raccolte.js` (`RICERCHE_ITALIANE`).

Se una fonte non risponde, i suoi annunci restano al massimo 24 ore.

## Aggiungere un'azienda

Basta una riga in `config/aziende.json`. Il codice si legge nell'indirizzo della pagina "Lavora con noi":

| Indirizzo | `sistema` |
|---|---|
| `jobs.ashbyhq.com/CODICE` | `ashby` |
| `jobs.lever.co/CODICE` | `lever` |
| `jobs.eu.lever.co/CODICE` | `lever-eu` |
| `boards.greenhouse.io/CODICE` | `greenhouse` |
| `CODICE.teamtailor.com` | `teamtailor` |

Con `"soloItalia": true` si tengono solo gli annunci specifici per l'Italia: utile per chi ne pubblica centinaia per altri paesi.

Per non mostrare più un'azienda basta aggiungerne il nome in `config/escluse.json`.

## Aggiungere una bacheca di commissioni

Una riga in `config/bacheche.json`, con `sistema` uguale a `discourse`, `nodebb` o `wordpress`:

- per Discourse, `sezione` è la parte finale dell'indirizzo: `jobs/13` in `community.n8n.io/c/jobs/13`;
- per NodeBB è il numero della categoria;
- `"risposteChiuse": true` serve per i forum che chiudono sempre le risposte e fanno scrivere all'autore in privato.

Prima di aggiungere un sito controlla che il suo `robots.txt` e le sue condizioni permettano la lettura automatica.

Delle commissioni si mostrano l'inizio del testo, l'autore e il collegamento all'originale. Restano 60 giorni al massimo, e spariscono prima se la discussione viene chiusa.

## Cosa viene scartato

- **Annunci senza compenso.** La paga deve essere scritta dalla fonte: il programma non fa stime, e ignora le cifre non credibili e i benefit.
- **Posti ibridi, in sede o sul territorio**, anche se la fonte li chiama "remoti".
- **Trasferte**, anche occasionali, e lavori per cui bisogna trasferirsi all'estero. I ritrovi della squadra non escludono l'annuncio, ma il sito li segnala.
- **Lavori non aperti all'Italia**, o per cui non è chiaro. Vale anche se la fonte dice "Europa" o "Mondo" ma il testo rifiuta chi vive in Italia.
- **Richieste di denaro**, sola provvigione, vendite a rete, portali a cui iscriversi, contenuti per adulti.
- **Testi in altre lingue** oltre a italiano e inglese.
- **Nelle bacheche**: chi offre i propri servizi, richieste non pagate o pagate solo in percentuale sui ricavi, richieste già concluse o limitate ad altri paesi. Se nel testo non c'è un paese, il sito lo dice.

Sono controlli automatici sul testo: riducono gli errori ma non garantiscono ogni singolo annuncio.
