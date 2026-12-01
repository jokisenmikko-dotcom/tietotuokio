/**
 * Tietotuokio – tiedostotason oletukset
 *
 * Voit muuttaa näitä arvoja. Pelin Asetukset-näkymä ja etusivun
 * aikavalinta tallentuvat selaimeen (localStorage) ja yliajavat nämä.
 *
 * timePerQuestionSec: 0 = ei aikarajaa (suositus, etusivun oletus).
 * lastTimedSeconds: muistissa, jos pelaaja valitsee "Aikaraja".
 * maxQuestions: lamppujen määrä, oletus 20, enintään 30.
 * endOnMiss: true = peli päättyy ensimmäiseen väärään. false = Harjoittelu:
 *   väärä ei lopeta, peli kestää maxQuestions kysymystä (etusivun valinta).
 *
 * Ajankohtaista: Kotimaa / Ulkomaat tulevat tiedostosta data/ajankohtaista.json,
 * joka päivitetään kuukausittain (viimeisen ~30 päivän uutiset).
 *
 * ATK on oletuksena pois, jotta vanhempien peliin ei sekoitu nörttikysymyksiä.
 * Jos vanhassa localStoragessa ei ole ATK-avainta, se jää epätodeksi.
 * Maanviljelys, Karjankasvatus ja Omat ovat oletuksena päällä.
 */
const TIETOTUOKIO_VERSIO = "0.6.0";

const TIETOTUOKIO_OLETUKSET = {
  endOnMiss: true,
  maxQuestions: 20,
  timePerQuestionSec: 0,
  lastTimedSeconds: 15,
  fontScale: "suuri", // normaali | suuri | valtava
  categories: {
    "TV ja elokuva": true,
    "Musiikki": true,
    "Yleistieto": true,
    "Sanat": true,
    "Luonto ja eläimet": true,
    "Historia": true,
    "Maantieto": true,
    "Urheilu": true,
    "Ruoka": true,
    "Suomi": true,
    "ATK": false,
    "Maanviljelys": true,
    "Karjankasvatus": true,
    "Ajankohtaista: Kotimaa": true,
    "Ajankohtaista: Ulkomaat": true,
    "Omat": true
  },
  lifelines: {
    fiftyFifty: true, // Poista 2
    hint: true,       // Vihje
    skip: true        // Ohita
  },
  sound: true,
  allowCashOut: true, // Jää tähän
  playerName: ""
};

const KATEGORIAT = [
  "TV ja elokuva",
  "Musiikki",
  "Yleistieto",
  "Sanat",
  "Luonto ja eläimet",
  "Historia",
  "Maantieto",
  "Urheilu",
  "Ruoka",
  "Suomi",
  "ATK",
  "Maanviljelys",
  "Karjankasvatus",
  "Ajankohtaista: Kotimaa",
  "Ajankohtaista: Ulkomaat",
  "Omat"
];

const VARASTO = {
  asetukset: "tietotuokio_asetukset",
  ennatykset: "tietotuokio_ennatykset",
  recent: "tietotuokio_recent",
  nimet: "tietotuokio_nimet",
  omat: "tietotuokio_omat"
};

const PISTE_ILMAN_AIKAA = 800;
const PISTE_MIN_AJALLA = 700;
const PISTE_MAX_AJALLA = 800;

const AIKA_VAIHTOEHDOT = [10, 15, 20, 30, 45];

const NIMI_MAX = 12;
const NIMET_MAX = 5;
