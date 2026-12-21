<p align="center">
  <img src="public/immagini/logo.svg" alt="Logo di Worklane" width="128">
</p>

<h1 align="center">Worklane</h1>

<p align="center">Il lavoro viene a casa tua: posti e commissioni solo da remoto, con il compenso scritto, per chi vive in Italia</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Lucytek/worklane?style=flat-square" alt="Licenza MIT"></a>
  <img src="https://img.shields.io/badge/Node.js-20+-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 20 o successivo">
  <img src="https://img.shields.io/badge/dipendenze-0-2f4bff?style=flat-square" alt="Nessuna dipendenza">
  <img src="https://img.shields.io/badge/self--hosted-Linux-FCC624?style=flat-square&logo=linux&logoColor=black" alt="Self-hosted su Linux">
</p>

<p align="center">
  <a href="#vetrina">Vetrina</a> ·
  <a href="#cosa-fa">Cosa fa</a> ·
  <a href="#provarlo">Provarlo</a> ·
  <a href="#installazione">Installazione</a> ·
  <a href="#struttura">Struttura</a> ·
  <a href="#licenza">Licenza</a>
</p>

Cercare lavoro da casa vuol dire spesso aprire dieci siti, registrarsi a metà di questi e scoprire alla fine che la paga non c'è scritta. Worklane raccoglie le offerte in una pagina sola e tiene soltanto quelle che dicono cosa c'è da fare, quanto pagano e come candidarsi. Per consultarlo non serve un account e non si paga nulla.

## Vetrina

<p align="center">
  <img src="docs/images/home.png" alt="Pagina iniziale con ricerca, filtri e prime offerte" width="98%">
</p>
<p align="center">
  <img src="docs/images/filtri.png" alt="Menu dei settori, ognuno con il suo colore" width="49%">
  <img src="docs/images/commissioni.png" alt="Elenco delle commissioni con il compenso" width="49%">
</p>
<p align="center">
  <img src="docs/images/offerta.png" alt="Offerta aperta: paga, descrizione e pulsante per candidarsi" width="49%">
  <img src="docs/images/telefono.png" alt="Il sito sul telefono: elenco, filtri e offerta" width="49%">
</p>

<p align="center"><sub>Offerte vere del 20 dicembre 2026. I nomi di chi ha pubblicato le commissioni sono inventati.</sub></p>

## Cosa fa

- **Solo con la paga scritta.** Se la fonte non dice quanto paga, l'offerta non entra. Le cifre annuali vengono riportate anche al mese.
- **Solo da casa.** Niente ibrido, niente trasferte, e solo lavori aperti a chi vive in Italia.
- **Posti e commissioni.** Oltre agli annunci delle aziende ci sono le richieste di privati, tipo "mi serve qualcuno che faccia questo".
- **Filtri** per settore, contratto, pagamento, paese e lingua. La ricerca resta nell'indirizzo, quindi si può condividere.
- **Senza account.** Un'etichetta indica le offerte a cui ci si candida senza registrarsi da nessuna parte.
- **Appena pubblicate.** Le ultime offerte uscite sono in una fila in cima alla pagina, e ogni scheda dice da quanti giorni è online.
- **Ordine per vicinanza.** Il lavoro resta da casa, ma si possono vedere prima le offerte che citano una città vicina. La posizione non lascia il browser.
- **Avvisi.** Scegli i settori e ricevi una notifica quando esce un'offerta nuova, anche a sito chiuso.
- **Offerte salvate** nel browser, senza passare dal server.
- **Si aggiorna da solo.** Cerca offerte nuove ogni 30 minuti e le mostra anche a pagina già aperta.

Le fonti sono siti di aziende, portali e forum che si leggono gratis e senza chiavi. L'elenco, i criteri di selezione e come aggiungerne altre sono in [docs/fonti.md](docs/fonti.md).

## Provarlo

Serve solo Node.js 20 o successivo.

```sh
git clone https://github.com/Lucytek/worklane.git && cd worklane
npm start
```

Il sito risponde su `http://localhost:3000`. Al primo avvio la raccolta delle offerte richiede qualche minuto.

| Comando | Cosa fa |
|---|---|
| `npm start` | Avvia il sito e gli aggiornamenti automatici |
| `npm run aggiorna` | Aggiorna subito le offerte |
| `npm test` | Controlla le regole di selezione |

## Installazione

Su Linux con systemd, come servizio che parte da solo:

```sh
git clone https://github.com/Lucytek/worklane.git ~/worklane
sudo cp -r ~/worklane /opt/worklane
sudo useradd --system --no-create-home worklane
sudo mkdir -p /opt/worklane/dati
sudo chown -R worklane /opt/worklane/dati
sudo cp /opt/worklane/deploy/worklane.service /etc/systemd/system/
sudo systemctl enable --now worklane
```

- Porta e minuti tra un aggiornamento e l'altro si cambiano in `worklane.service`.
- Se `which node` non risponde `/usr/bin/node`, va corretto anche il percorso. Un Node installato nella cartella personale, per esempio con nvm, non è visibile al servizio.
- `journalctl -u worklane` mostra gli aggiornamenti e le fonti che non hanno risposto.
- Per aprirlo a internet serve un dominio e un proxy con HTTPS, per esempio Caddy, davanti alla porta 3000.
- Le notifiche e "Usa la mia posizione" funzionano solo in HTTPS: è una regola dei browser. Su iPhone il sito va prima aggiunto alla schermata Home.
- `dati/avvisi.json` contiene le iscrizioni agli avvisi e la chiave che firma le notifiche. Il server non lo pubblica; se si cancella, chi era iscritto deve riattivare gli avvisi.

### Aggiornamento

```sh
bash ~/worklane/deploy/aggiorna-sito.sh
```

Scarica le novità, esegue le prove, copia i file in `/opt/worklane` e riavvia il sito. Se una prova fallisce si ferma senza toccare il sito. Le offerte già raccolte restano; le modifiche a `config` vanno fatte nel repository, perché quelle fatte a mano in `/opt/worklane` verrebbero sovrascritte.

## Struttura

```
config/    aziende e bacheche da leggere, aziende da escludere
deploy/    servizio per Linux e script di aggiornamento
docs/      guida alle fonti e immagini del README
public/    il sito: pagina, stile, script e immagini
src/       raccolta delle offerte e server
test/      prove delle regole di selezione
```

| File | Ruolo |
|---|---|
| `src/server.js` | Avvia il sito e fa partire gli aggiornamenti |
| `src/richieste.js` | Risponde ai browser: file, offerte, iscrizioni agli avvisi |
| `src/avvisi/` | Iscrizioni, cifratura e consegna delle notifiche |
| `src/aggiorna.js` | Scarica le offerte e le salva |
| `src/raccolta.js` | Unisce le fonti, applica le regole, toglie i doppioni |
| `src/archivio.js` | Legge e scrive la cartella `dati` |
| `src/testo.js` | Trasforma gli annunci in testo semplice |
| `src/fonti/` | Un lettore per ogni tipo di fonte |
| `src/regole/` | Luogo, città, qualità, commissioni, categorie e paga |
| `public/informazioni.html` | Chi gestisce il sito, rimozioni e privacy |
| `public/js/app.js` | Collega dati, filtri e pagina |
| `public/js/filtri.js`, `menu.js` | Ricerca, ordinamento e menu dei filtri |
| `public/js/pagina.js`, `paga.js` | Schede, offerta aperta e cifre |
| `public/js/novita.js`, `salvati.js` | Arrivo di offerte nuove e offerte salvate |
| `public/js/vicinanza.js`, `citta.js` | Città scelta, coordinate e distanze |
| `public/js/avvisi.js`, `public/servizio.js` | Scelta dei settori e notifiche del browser |

## Licenza

[MIT](LICENSE). Sviluppato da [Lucytek](https://github.com/Lucytek).
