# Workline

Posti di lavoro e commissioni ("mi serve qualcuno che faccia questo") **solo da remoto e solo con il compenso scritto**, per chi vive in Italia. Si apre il sito, si legge quanto pagano, cosa c'è da fare e come candidarsi. Nessuna registrazione, nessun pagamento.

Le offerte nuove vengono cercate ogni 30 minuti, e la pagina aperta le mostra da sola senza doverla ricaricare. Il progetto usa solo Node.js 20 o successivo, senza altre dipendenze.

## Provarlo

```
npm start
```

Il sito risponde su `http://localhost:3000`. Al primo avvio la raccolta degli annunci richiede qualche istante.

| Comando | Cosa fa |
| --- | --- |
| `npm start` | Avvia il sito e gli aggiornamenti automatici |
| `npm run aggiorna` | Aggiorna subito gli annunci |
| `npm test` | Controlla le regole di selezione |

## Installarlo su Linux come servizio

Copia la cartella in `/opt/workline`, poi:

```
sudo useradd --system --no-create-home workline
sudo mkdir -p /opt/workline/dati
sudo chown -R workline /opt/workline/dati
sudo cp /opt/workline/deploy/workline.service /etc/systemd/system/
sudo systemctl enable --now workline
```

`journalctl -u workline` mostra gli aggiornamenti e le fonti che non hanno risposto. Porta e minuti tra un aggiornamento e l'altro (`MINUTI_AGGIORNAMENTO`) si cambiano in `workline.service`. Se `which node` non risponde `/usr/bin/node`, va corretto anche il percorso; un Node installato nella cartella personale (per esempio con nvm) non è visibile al servizio.

### Aggiornarlo

Con una copia del repository nella cartella personale (`git clone https://github.com/Lucytek/workline.git`), questo comando scarica le novità, esegue le prove, copia i file in `/opt/workline` e riavvia il sito:

```sh
bash ~/workline/deploy/aggiorna-sito.sh
```

Se una prova fallisce si ferma senza toccare il sito. Gli annunci già raccolti restano; le fonti nuove compaiono al primo aggiornamento, entro 30 minuti. Le modifiche a `config` vanno fatte nel repository: quelle fatte a mano in `/opt/workline` verrebbero sovrascritte.

Per aprirlo a internet serve un dominio e un proxy con HTTPS (per esempio Caddy) davanti alla porta 3000.

## Da dove arrivano gli annunci

| Fonte | Candidatura |
| --- | --- |
| Siti ufficiali delle aziende in `config/aziende.json` | Modulo dell'azienda, senza account |
| Workable (annunci da remoto per l'Italia) | Modulo dell'azienda, senza account |
| Hacker News, "Who is hiring" | Email aziendale di chi assume |
| Forum e bacheche in `config/bacheche.json` (commissioni) | Email se l'autore l'ha scritta, altrimenti dalla pagina originale: sui forum può servire un account gratuito |
| PortaleLavoro.org, Crebs e Freelanceboard (italiani) | Modulo del sito su PortaleLavoro; account gratuito su Crebs e Freelanceboard |
| Real Work From Anywhere | Dalla pagina originale dell'annuncio |
| Remotive, Jobicy, 4dayweek.io e Himalayas | Può servire un account gratuito, il sito lo segnala |

LinkedIn e Indeed vietano la copia automatica degli annunci, quindi non sono tra le fonti. Remotive chiede di non essere letto più di 4 volte al giorno, e il programma lo rispetta da solo (`oreMinime`, presente in ogni fonte che non va letta a ogni aggiornamento). Remotive, Jobicy, 4dayweek.io e Himalayas chiedono di essere citati con un collegamento all'annuncio originale: non va tolto, e i loro annunci non vanno passati ad altri portali.

Tutte le fonti sono gratuite e si leggono senza chiavi né registrazioni. Per Himalayas, le ricerche che fanno emergere gli annunci in italiano sono in `src/fonti/raccolte.js` (`RICERCHE_ITALIANE`).

### Aggiungere un'azienda

Basta una riga in `config/aziende.json`. Il codice si legge nell'indirizzo della pagina "Lavora con noi":

| Indirizzo | `sistema` |
| --- | --- |
| `jobs.ashbyhq.com/CODICE` | `ashby` |
| `jobs.lever.co/CODICE` | `lever` |
| `jobs.eu.lever.co/CODICE` | `lever-eu` |
| `boards.greenhouse.io/CODICE` | `greenhouse` |
| `CODICE.teamtailor.com` | `teamtailor` |

Con `"soloItalia": true` si tengono solo gli annunci specifici per l'Italia: utile per chi ne pubblica centinaia per altri paesi.

Per non mostrare più un'azienda basta aggiungerne il nome in `config/escluse.json`.

### Aggiungere una bacheca di commissioni

Una riga in `config/bacheche.json`, con `sistema` uguale a `discourse`, `nodebb` o `wordpress`. Per Discourse `sezione` è la parte finale dell'indirizzo, per esempio `jobs/13` in `community.n8n.io/c/jobs/13`; per NodeBB è il numero della categoria. `"risposteChiuse": true` serve per i forum che chiudono sempre le risposte e fanno scrivere all'autore in privato.

Delle commissioni si mostrano l'inizio del testo, l'autore e il collegamento all'originale. Restano 60 giorni al massimo, e spariscono prima se la discussione viene chiusa. Prima di aggiungere un sito controlla che il suo `robots.txt` e le sue condizioni permettano la lettura automatica.

## Cosa viene scartato

- Nelle bacheche: chi offre i propri servizi, richieste non pagate o pagate solo in percentuale sui ricavi, richieste già concluse o limitate ad altri paesi. Se nel testo non c'è un paese, il sito lo dice.
- Annunci senza compenso. La paga deve essere scritta dalla fonte: il programma non fa stime, e ignora le cifre non credibili e i benefit.
- Posti ibridi, in sede o sul territorio, anche se la fonte li chiama "remoti".
- Lavori che richiedono trasferte, anche occasionali, o per cui bisogna trasferirsi all'estero. I ritrovi della squadra non escludono l'annuncio, ma il sito li segnala.
- Lavori non aperti all'Italia, o per cui non è chiaro.
- Richieste di denaro, sola provvigione, vendite a rete, portali a cui iscriversi, contenuti per adulti.
- Testi in lingue diverse da italiano e inglese.

Sono controlli automatici sul testo: riducono gli errori ma non garantiscono ogni singolo annuncio. Se una fonte non risponde, i suoi annunci restano al massimo 24 ore.

## File principali

| File | Ruolo |
| --- | --- |
| `src/server.js` | Serve il sito e pianifica gli aggiornamenti |
| `src/aggiorna.js` | Scarica gli annunci e li salva |
| `src/raccolta.js` | Unisce le fonti, applica le regole, toglie i doppioni |
| `src/archivio.js` | Legge e scrive la cartella `dati` |
| `src/testo.js` | Trasforma gli annunci in testo semplice |
| `src/fonti/` | Un lettore per ogni tipo di fonte |
| `src/regole/` | Luogo, qualità, commissioni, categorie e paga |
| `public/index.html`, `public/stile.css` | Pagina e aspetto del sito |
| `public/js/` | Elenco, dettaglio, menu dei filtri, offerte salvate e arrivo delle novità (`novita.js`) |
| `public/casa.svg` | Disegno in apertura |
| `test/` | Prove delle regole |
| `deploy/workline.service` | Servizio per Linux |
| `deploy/aggiorna-sito.sh` | Scarica le novità da GitHub e aggiorna il sito |

## Licenza

[MIT](LICENSE). Sviluppato da [Lucytek](https://github.com/Lucytek).
