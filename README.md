# Tietotuokio

Rauhallinen suomenkielinen tietovisa koti-iltaan. Noin 4 700 kysymystä, 13 aihetta ja kuukausittain päivittyvät Ajankohtaista-kysymykset. Toimii tietokoneella, tabletilla ja puhelimella.

## ▶ Pelaa

**https://jokisenmikko-dotcom.github.io/tietotuokio/**

## Asennus puhelimeen ja tabletille

Pelin voi lisätä kotinäyttöön kuten sovelluksen. Ensimmäisen avauksen jälkeen se toimii myös ilman nettiä.

**Android (Chrome)**
1. Avaa yllä oleva osoite Chromessa.
2. Valitse valikko (⋮) → **Lisää aloitusnäyttöön** / **Asenna sovellus**.
3. Avaa peli kotinäytön kuvakkeesta.

**iPhone ja iPad (Safari)**
1. Avaa yllä oleva osoite Safarissa.
2. Napauta **Jaa** (neliö ja nuoli).
3. Valitse **Lisää Koti-valikkoon** ja anna nimeksi Tietotuokio.

**Tietokone:** avaa osoite selaimessa.

## Tulokset

Ennätykset, nimimerkit, asetukset ja omat kysymykset tallentuvat siihen laitteeseen ja selaimeen, jolla pelataan. Asetuksissa voi **viedä** ne tiedostoksi ja **tuoda** toiseen laitteeseen. Tuonti yhdistää: parhaat tulokset jäävät, mitään ei poisteta.

## Päivitykset

Uusi versio julkaistaan, kun tämän repon `main`-haaraan tuodaan uudet tiedostot. Asennettu peli päivittyy, kun se avataan nettiyhteyden kanssa.

Muutokset: [RELEASE_NOTES.md](RELEASE_NOTES.md)

> Tekninen huomio: peli on `main`-haarassa yhtenä pakettina `site.tar.gz.b64` (base64-koodattu tar.gz). Julkaisutyönkulku (`.github/workflows/pages.yml`) purkaa paketin `gh-pages`-haaraan, josta GitHub Pages näyttää sen.
