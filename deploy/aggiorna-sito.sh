#!/usr/bin/env bash
# Scarica le novità da GitHub, le prova e le mette sul sito.
# Si lancia con il proprio utente, non con sudo: la password serve solo per copiare i file e riavviare.

set -euo pipefail

SITO=/opt/worklane
SERVIZIO=worklane
CARTELLE=(config deploy public src)
FILE=(LICENSE README.md package.json)

scarica_novita() {
  echo "Scarico le novità da GitHub..."
  git pull --ff-only
}

# Se una prova fallisce lo script si ferma qui, e il sito resta com'era.
prova() {
  echo "Controllo che funzioni tutto..."
  npm test
}

# La cartella "dati" del sito non viene mai toccata.
copia_sul_sito() {
  echo "Copio i file in $SITO..."
  for cartella in "${CARTELLE[@]}"; do
    # Si sostituisce la cartella intera, così spariscono anche i file tolti dal progetto.
    sudo rm -rf "${SITO:?}/$cartella"
    sudo cp -r "$cartella" "$SITO/$cartella"
  done
  sudo cp "${FILE[@]}" "$SITO/"
}

riavvia() {
  echo "Riavvio il sito..."
  sudo systemctl restart "$SERVIZIO"
  sleep 3 # il tempo di accorgersi di un errore all'avvio
  if ! systemctl is-active --quiet "$SERVIZIO"; then
    echo "Il sito non è partito. Il motivo si legge con: journalctl -u $SERVIZIO -n 30" >&2
    exit 1
  fi
}

principale() {
  cd "$(dirname "${BASH_SOURCE[0]}")/.."
  scarica_novita
  prova
  [ -d "$SITO" ] || { echo "Manca $SITO: segui prima l'installazione nel README." >&2; exit 1; }
  copia_sul_sito
  riavvia
  echo "Fatto: il sito è aggiornato."
}

# Tutto sta in funzioni: così lo script funziona anche se "git pull" cambia questo stesso file.
principale
exit
