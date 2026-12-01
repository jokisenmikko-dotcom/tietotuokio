/**
 * Tietotuokio – pelin kulku
 */
(function () {
  "use strict";

  var asetukset = lataaAsetukset();
  var kaikkiKysymykset = [];
  var peli = null;
  var audioCtx = null;
  var ajastinKahva = null;
  var viimeTikkiSek = null;

  function $(id) { return document.getElementById(id); }

  function sekoita(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function nayta(id) {
    document.querySelectorAll(".nakyma").forEach(function (el) {
      el.classList.toggle("piilossa", el.id !== id);
    });
  }

  function aanetOk() { return !!(asetukset && asetukset.sound); }

  function haeCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function piip(freq, kesto, tyyppi, vol) {
    if (!aanetOk()) return;
    var ctx = haeCtx();
    if (!ctx) return;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = tyyppi || "sine";
    o.frequency.value = freq;
    g.gain.value = vol || 0.06;
    o.connect(g);
    g.connect(ctx.destination);
    var nyt = ctx.currentTime;
    o.start(nyt);
    g.gain.exponentialRampToValueAtTime(0.001, nyt + kesto);
    o.stop(nyt + kesto + 0.02);
  }

  function aaniOikein() { piip(523, 0.12); setTimeout(function () { piip(659, 0.16); }, 90); }
  function aaniVaarin() { piip(196, 0.18, "triangle", 0.05); setTimeout(function () { piip(147, 0.28, "triangle", 0.05); }, 120); }
  function aaniKlik() { piip(720, 0.05, "sine", 0.04); }
  function aaniTikki() { piip(880, 0.04, "square", 0.03); }
  function aaniJaa() { piip(392, 0.12); setTimeout(function () { piip(523, 0.2); }, 100); }

  function laskePisteet(jaljella, kokonais) {
    if (!kokonais || kokonais <= 0) return PISTE_ILMAN_AIKAA;
    var s = jaljella / kokonais;
    if (s < 0) s = 0;
    if (s > 1) s = 1;
    return Math.round(PISTE_MIN_AJALLA + (PISTE_MAX_AJALLA - PISTE_MIN_AJALLA) * s);
  }

  function tasoNimi(oikein, maxQ) {
    var osuus = oikein / Math.max(1, maxQ);
    if (oikein >= 15 || osuus >= 0.75) return "mestari";
    if (oikein >= 10 || osuus >= 0.5) return "taitava";
    if (oikein >= 5 || osuus >= 0.25) return "kehityskykyinen";
    return "aloittelija";
  }

  function tasoKuvaus(taso) {
    if (taso === "mestari") return "Mestari";
    if (taso === "taitava") return "Taitava";
    if (taso === "kehityskykyinen") return "Kehityskykyinen";
    return "Aloittelija";
  }

  function pysaytaAjastin() {
    if (ajastinKahva) {
      cancelAnimationFrame(ajastinKahva);
      ajastinKahva = null;
    }
  }

  function sekoitaKysymys(q) {
    var parit = q.options.map(function (teksti, i) {
      return { teksti: teksti, oikein: i === q.correctIndex };
    });
    parit = sekoita(parit);
    var oikea = 0;
    parit.forEach(function (p, i) { if (p.oikein) oikea = i; });
    return {
      id: q.id,
      category: q.category,
      question: q.question,
      options: parit.map(function (p) { return p.teksti; }),
      correctIndex: oikea,
      hint: q.hint,
      selitys: q.selitys || "",
      difficulty: q.difficulty
    };
  }

  function valitseJono() {
    var kat = kaytossaOlevatKategoriat(asetukset);
    var pool = kaikkiKysymykset.filter(function (q) {
      return kat.indexOf(q.category) !== -1;
    });
    if (!pool.length) pool = kaikkiKysymykset.slice();
    var recent = lueRecent();
    var tuoreet = pool.filter(function (q) { return recent.indexOf(q.id) === -1; });
    if (tuoreet.length >= 8) pool = tuoreet;
    pool = sekoita(pool);
    var maxQ = asetukset.maxQuestions || 20;
    var tarve = maxQ + 3;
    return pool.slice(0, Math.min(tarve, pool.length));
  }

  /** Lamput viiden ryhminä; yli 15 lamppua jaetaan kahteen tasaiseen riviin. */
  function piirraLamput() {
    var rivi = $("lamput");
    rivi.innerHTML = "";
    var n = peli.maxQ;
    var ryhmia = Math.ceil(n / 5);
    var rivilla = ryhmia <= 3 ? ryhmia : Math.ceil(ryhmia / 2);
    rivi.style.setProperty("--ryhmat", String(rivilla));
    rivi.setAttribute("data-lamppuja", String(n));
    var ryhma = null;
    for (var i = 0; i < n; i++) {
      if (i % 5 === 0) {
        ryhma = document.createElement("span");
        ryhma.className = "lamppu-ryhma";
        rivi.appendChild(ryhma);
      }
      var b = document.createElement("span");
      b.className = "lamppu";
      var t = peli.tulokset[i];
      if (t === "ok") b.classList.add("paalla");
      else if (t === "vaara") b.classList.add("vaara");
      else if (i === peli.tulokset.length && peli.vaihe === "kysymys") b.classList.add("nykyinen");
      b.setAttribute("aria-hidden", "true");
      ryhma.appendChild(b);
    }
  }

  function vastattu() { return peli.tulokset.length; }

  function paivitaOtsikko() {
    var nro = vastattu() + 1;
    if (nro > peli.maxQ) nro = peli.maxQ;
    var kat = peli.nykyinen ? peli.nykyinen.category.toUpperCase() : "";
    $("peli-otsikko").textContent = nro + ". KYSYMYS — " + kat;
    $("peli-pisteet").textContent = "PISTEET: " + peli.pisteet;
  }

  function naytaVihjeLaatikko(teksti) {
    var el = $("vihje-laatikko");
    el.textContent = teksti;
    el.classList.remove("piilossa");
  }

  function piilotaVihje() {
    $("vihje-laatikko").classList.add("piilossa");
    $("vihje-laatikko").textContent = "";
  }

  function asetaApuNapit() {
    $("apu-poista2").disabled = !asetukset.lifelines.fiftyFifty || peli.kaytetyt.fiftyFifty || peli.lukittu;
    $("apu-vihje").disabled = !asetukset.lifelines.hint || peli.kaytetyt.hint || peli.lukittu;
    $("apu-ohita").disabled = !asetukset.lifelines.skip || peli.kaytetyt.skip || peli.lukittu || peli.jono.length === 0;
    $("apu-poista2").classList.toggle("piilossa", !asetukset.lifelines.fiftyFifty);
    $("apu-vihje").classList.toggle("piilossa", !asetukset.lifelines.hint);
    $("apu-ohita").classList.toggle("piilossa", !asetukset.lifelines.skip);
    $("nappi-jaa").classList.toggle("piilossa", !asetukset.allowCashOut);
    $("nappi-jaa").disabled = peli.lukittu;
  }

  function kaynnistaAjastin() {
    pysaytaAjastin();
    viimeTikkiSek = null;
    var palkki = $("ajastin");
    if (!peli.aikaKaytossa) {
      palkki.classList.add("piilossa");
      return;
    }
    palkki.classList.remove("piilossa");
    peli.aikaAlku = performance.now();
    peli.aikaYhteensa = asetukset.timePerQuestionSec;
    function tick(nyt) {
      if (!peli || peli.lukittu || peli.vaihe !== "kysymys") return;
      var kulunut = (nyt - peli.aikaAlku) / 1000;
      var jaljella = peli.aikaYhteensa - kulunut;
      if (jaljella < 0) jaljella = 0;
      peli.aikaJaljella = jaljella;
      var osuus = jaljella / peli.aikaYhteensa;
      $("ajastin-taytto").style.width = (osuus * 100) + "%";
      var sek = Math.ceil(jaljella);
      $("ajastin-luku").textContent = String(sek);
      $("ajastin").classList.toggle("kriittinen", jaljella <= 3);
      if (jaljella > 0 && jaljella <= 3 && sek !== viimeTikkiSek) {
        viimeTikkiSek = sek;
        aaniTikki();
      }
      if (jaljella <= 0) {
        pysaytaAjastin();
        aikaLoppui();
        return;
      }
      ajastinKahva = requestAnimationFrame(tick);
    }
    $("ajastin-taytto").style.width = "100%";
    $("ajastin-luku").textContent = String(peli.aikaYhteensa);
    ajastinKahva = requestAnimationFrame(tick);
  }

  function naytaKysymys() {
    var q = peli.nykyinen;
    peli.lukittu = false;
    peli.vaihe = "kysymys";
    piilotaVihje();
    paivitaOtsikko();
    piirraLamput();
    $("kysymys-teksti").textContent = q.question;
    var w = $("vastaukset");
    w.innerHTML = "";
    q.options.forEach(function (teksti, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "vastaus";
      b.textContent = teksti;
      b.dataset.index = String(i);
      b.addEventListener("click", function () { vastaa(i); });
      w.appendChild(b);
    });
    asetaApuNapit();
    kaynnistaAjastin();
  }

  function seuraavaKysymys() {
    if (vastattu() >= peli.maxQ) {
      paataPeli("valmis");
      return;
    }
    if (!peli.jono.length) {
      paataPeli("valmis");
      return;
    }
    peli.nykyinen = sekoitaKysymys(peli.jono.shift());
    peli.nahty.push(peli.nykyinen.id);
    naytaKysymys();
  }

  function vastaa(i) {
    if (!peli || peli.lukittu || peli.vaihe !== "kysymys") return;
    peli.lukittu = true;
    pysaytaAjastin();
    var q = peli.nykyinen;
    var napit = document.querySelectorAll(".vastaus");
    napit.forEach(function (b) { b.disabled = true; });
    var oikein = i === q.correctIndex;
    napit[q.correctIndex].classList.add("oikea");
    if (!oikein) napit[i].classList.add("vaara");
    if (oikein) {
      var pts = laskePisteet(peli.aikaKaytossa ? peli.aikaJaljella : 0, peli.aikaKaytossa ? peli.aikaYhteensa : 0);
      peli.pisteet += pts;
      peli.oikein += 1;
      peli.tulokset.push("ok");
      peli.kategoria[q.category] = (peli.kategoria[q.category] || 0) + 1;
      aaniOikein();
      paivitaOtsikko();
      piirraLamput();
      var jatkuu = vastattu() < peli.maxQ && peli.jono.length > 0;
      naytaPalaute({
        otsikko: "Oikein!",
        lisä: q.selitys || "",
        nappi: jatkuu ? "Seuraava" : "Katso tulos",
        luokka: "ok",
        sitten: function () {
          if (jatkuu) seuraavaKysymys();
          else paataPeli("valmis");
        }
      });
    } else {
      aaniVaarin();
      peli.tulokset.push("vaara");
      piirraLamput();
      var viesti = "Voi ei! Väärä vastaus, peli päättyi.";
      var lisä = "Oikea vastaus: " + q.options[q.correctIndex] + (q.selitys ? " — " + q.selitys : "");
      if (asetukset.endOnMiss) {
        naytaPalaute({
          otsikko: viesti,
          lisä: lisä,
          nappi: "Katso tulos",
          luokka: "ei",
          sitten: function () { paataPeli("vaarin"); }
        });
      } else {
        naytaPalaute({
          otsikko: "Väärä vastaus",
          lisä: lisä,
          nappi: (peli.jono.length && vastattu() < peli.maxQ) ? "Seuraava" : "Katso tulos",
          luokka: "ei",
          sitten: function () {
            if (peli.jono.length && vastattu() < peli.maxQ) seuraavaKysymys();
            else paataPeli("valmis");
          }
        });
      }
    }
  }

  function aikaLoppui() {
    if (!peli || peli.vaihe !== "kysymys") return;
    peli.lukittu = true;
    var q = peli.nykyinen;
    var napit = document.querySelectorAll(".vastaus");
    napit.forEach(function (b) { b.disabled = true; });
    if (napit[q.correctIndex]) napit[q.correctIndex].classList.add("oikea");
    aaniVaarin();
    peli.tulokset.push("vaara");
    piirraLamput();
    if (!asetukset.endOnMiss) {
      var jatkuu = peli.jono.length > 0 && vastattu() < peli.maxQ;
      naytaPalaute({
        otsikko: "Aika loppui",
        lisä: "Oikea vastaus: " + q.options[q.correctIndex] + (q.selitys ? " — " + q.selitys : ""),
        nappi: jatkuu ? "Seuraava" : "Katso tulos",
        luokka: "ei",
        sitten: function () { if (jatkuu) seuraavaKysymys(); else paataPeli("valmis"); }
      });
      return;
    }
    naytaPalaute({
      otsikko: "Nukahdit ja peli loppui!",
      lisä: "Oikea vastaus: " + q.options[q.correctIndex] + (q.selitys ? " — " + q.selitys : ""),
      nappi: "Katso tulos",
      luokka: "ei",
      sitten: function () { paataPeli("aika"); }
    });
  }

  function kaytaPoista2() {
    if (!peli || peli.lukittu || peli.kaytetyt.fiftyFifty) return;
    peli.kaytetyt.fiftyFifty = true;
    aaniKlik();
    var q = peli.nykyinen;
    var vaarat = [];
    q.options.forEach(function (_, i) { if (i !== q.correctIndex) vaarat.push(i); });
    vaarat = sekoita(vaarat).slice(0, 2);
    document.querySelectorAll(".vastaus").forEach(function (b) {
      var i = parseInt(b.dataset.index, 10);
      if (vaarat.indexOf(i) !== -1) {
        b.classList.add("pois");
        b.disabled = true;
      }
    });
    asetaApuNapit();
  }

  function kaytaVihje() {
    if (!peli || peli.lukittu || peli.kaytetyt.hint) return;
    peli.kaytetyt.hint = true;
    aaniKlik();
    naytaVihjeLaatikko(peli.nykyinen.hint || "Ei vihjettä tälle kysymykselle.");
    asetaApuNapit();
  }

  function kaytaOhita() {
    if (!peli || peli.lukittu || peli.kaytetyt.skip) return;
    if (!peli.jono.length) return;
    peli.kaytetyt.skip = true;
    aaniKlik();
    pysaytaAjastin();
    seuraavaKysymys();
  }

  function jaaTahan() {
    if (!peli || peli.lukittu) return;
    peli.lukittu = true;
    pysaytaAjastin();
    aaniJaa();
    naytaPalaute({
      otsikko: "Päätit jäädä tähän.",
      lisä: peli.oikein ? ("Sait " + peli.oikein + " oikein ja " + peli.pisteet + " pistettä.") : "Peli jäi alkuun.",
      nappi: "Katso tulos",
      luokka: "jaa",
      sitten: function () { paataPeli("jaa"); }
    });
  }

  function naytaPalaute(opts) {
    peli.vaihe = "palaute";
    var peite = $("palaute");
    $("palaute-otsikko").textContent = opts.otsikko;
    $("palaute-otsikko").className = "palaute-otsikko " + (opts.luokka || "");
    $("palaute-lisat").textContent = opts.lisä || "";
    var n = $("palaute-nappi");
    n.textContent = opts.nappi;
    n.onclick = function () {
      peite.classList.add("piilossa");
      opts.sitten();
    };
    peite.classList.remove("piilossa");
    n.focus();
  }

  function paataPeli(syy) {
    pysaytaAjastin();
    peli.loppuSyy = syy;
    paivitaRecent(peli.nahty || []);
    var nimi = siistiNimi(asetukset.playerName || $("nimimerkki").value) || "Vieras";
    tallennaEnnatys({
      nimi: nimi,
      pisteet: peli.pisteet,
      oikein: peli.oikein,
      max: peli.maxQ,
      syy: syy,
      harjoitus: !!peli.harjoitus,
      aika: Date.now()
    });
    naytaTulos();
  }

  function mittariHtml(prosentti, luku, etiketti) {
    var p = Math.max(0, Math.min(100, prosentti));
    return '<div class="mittari">' +
      '<div class="mittari-rengas" style="--osuus:' + p + '">' +
      '<span class="mittari-luku">' + luku + "</span></div>" +
      '<p class="mittari-nimi">' + etiketti + "</p></div>";
  }

  function naytaTulos() {
    nayta("nakyma-loppu");
    var syy = peli.loppuSyy;
    var ots = "Peli päättyi";
    if (syy === "vaarin") ots = "Voi ei! Väärä vastaus, peli päättyi.";
    else if (syy === "aika") ots = "Nukahdit ja peli loppui!";
    else if (syy === "jaa") ots = "Päätit jäädä tähän.";
    else if (syy === "valmis") {
      if (peli.oikein >= peli.maxQ) ots = "Hienoa! Sait kaikki lamput palamaan.";
      else if (peli.harjoitus) ots = "Harjoitus valmis: " + peli.oikein + "/" + vastattu() + " oikein.";
      else ots = "Kysymykset loppuivat kesken.";
    }
    $("loppu-otsikko").textContent = ots;
    var taso = tasoNimi(peli.oikein, peli.maxQ);
    $("loppu-taso").textContent = tasoKuvaus(taso);
    $("loppu-taso").setAttribute("data-taso", taso);
    var pisteMax = peli.maxQ * PISTE_ILMAN_AIKAA;
    $("loppu-mittarit").innerHTML =
      mittariHtml(peli.pisteet / Math.max(1, pisteMax) * 100, String(peli.pisteet), "Pisteet") +
      mittariHtml(peli.oikein / peli.maxQ * 100, peli.oikein + "/" + peli.maxQ, "Kysymys");
    var palkit = $("loppu-palkit");
    palkit.innerHTML = "";
    var maxKat = 1;
    KATEGORIAT.forEach(function (k) {
      if ((peli.kategoria[k] || 0) > maxKat) maxKat = peli.kategoria[k];
    });
    KATEGORIAT.forEach(function (k) {
      var n = peli.kategoria[k] || 0;
      if (!asetukset.categories[k] && n === 0) return;
      var r = document.createElement("div");
      r.className = "palkki-rivi";
      r.innerHTML = '<span class="palkki-nimi">' + k + "</span>" +
        '<span class="palkki-tausta"><span class="palkki-taytto" style="width:' +
        (n / Math.max(maxKat, 1) * 100) + '%"></span></span>' +
        '<span class="palkki-luku">' + n + "</span>";
      palkit.appendChild(r);
    });
    var lista = $("ennatykset");
    lista.innerHTML = "";
    lueEnnatykset().forEach(function (e, i) {
      var li = document.createElement("li");
      var pvm = new Date(e.aika);
      var pvmTeksti = pvm.toLocaleString("fi-FI", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
      li.innerHTML = "<strong>" + (i + 1) + ". " + (e.nimi || "Vieras") + "</strong> — " +
        e.pisteet + " pistettä, " + e.oikein + "/" + (e.max || 20) + (e.harjoitus ? " (harjoitus)" : "") + " · " + pvmTeksti;
      lista.appendChild(li);
    });
    if (!lueEnnatykset().length) {
      lista.innerHTML = "<li>Ei vielä ennätyksiä.</li>";
    }
  }

  function aloitaPeli() {
    asetukset.playerName = siistiNimi($("nimimerkki").value);
    var sek = lueEtusivunAika();
    asetukset.timePerQuestionSec = sek;
    if (sek > 0) asetukset.lastTimedSeconds = sek;
    if ($("harjoittelu")) asetukset.endOnMiss = !$("harjoittelu").checked;
    tallennaAsetukset(asetukset);
    tyonNimiEteen(asetukset.playerName);
    piirraNimiSirut();
    kaytaFonttia(asetukset.fontScale);
    var jono = valitseJono();
    if (!jono.length) {
      window.alert("Ei kysymyksiä valituissa aiheissa. Avaa Asetukset ja valitse aiheita.");
      return;
    }
    peli = {
      jono: jono,
      nykyinen: null,
      oikein: 0,
      tulokset: [],
      harjoitus: !asetukset.endOnMiss,
      pisteet: 0,
      maxQ: Math.min(asetukset.maxQuestions || 20, 30),
      kaytetyt: { fiftyFifty: false, hint: false, skip: false },
      kategoria: {},
      nahty: [],
      lukittu: false,
      vaihe: "kysymys",
      aikaKaytossa: sek > 0,
      aikaYhteensa: sek,
      aikaJaljella: sek,
      loppuSyy: null
    };
    nayta("nakyma-peli");
    $("palaute").classList.add("piilossa");
    seuraavaKysymys();
  }

  function avaaAsetukset() {
    asetukset = lataaAsetukset();
    taytaAsetuksetLomake(asetukset);
    nayta("nakyma-asetukset");
  }

  function tallennaJaPalaa() {
    asetukset = keraaAsetuksetLomakkeesta();
    tallennaAsetukset(asetukset);
    kaytaFonttia(asetukset.fontScale);
    $("nimimerkki").value = asetukset.playerName || "";
    asetaEtusivunAika(asetukset);
    asetaEtusivunHarjoittelu(asetukset);
    piirraNimiSirut();
    nayta("nakyma-alku");
  }

  function etusivulle() {
    pysaytaAjastin();
    peli = null;
    asetukset = lataaAsetukset();
    $("nimimerkki").value = asetukset.playerName || "";
    asetaEtusivunAika(asetukset);
    asetaEtusivunHarjoittelu(asetukset);
    kaytaFonttia(asetukset.fontScale);
    piirraNimiSirut();
    nayta("nakyma-alku");
  }

  /** Lataa yhden JS-peilitiedoston <script>-tagina (file://-käyttö). */
  function lataaSkripti(src) {
    return new Promise(function (ok) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { ok(true); };
      s.onerror = function () { ok(false); };
      document.head.appendChild(s);
    });
  }

  /** JSON palvelimelta; jos ei onnistu (file://), JS-peili vasta tarvittaessa. */
  async function lataaLahde(json, js, muuttuja) {
    try {
      var r = await fetch(json, { cache: "no-cache" });
      if (r.ok) {
        var data = await r.json();
        if (Array.isArray(data)) return data;
      }
    } catch (e) { /* file:// */ }
    if (!Array.isArray(window[muuttuja])) await lataaSkripti(js);
    return Array.isArray(window[muuttuja]) ? window[muuttuja] : null;
  }

  async function lataaKysymykset() {
    var tulokset = await Promise.all([
      lataaLahde("data/kysymykset.json", "js/kysymykset-data.js", "KYSYMYKSET"),
      lataaLahde("data/ajankohtaista.json", "js/ajankohtaista-data.js", "AJANKOHTAISTA")
    ]);
    var data = (tulokset[0] || []).concat(tulokset[1] || []);
    if (!data.length) throw new Error("ei-kysymyksia");
    return data;
  }

  function laskeMaarat() {
    var m = {};
    kaikkiKysymykset.forEach(function (q) { m[q.category] = (m[q.category] || 0) + 1; });
    window.TT_MAARAT = m;
  }

  function sido() {
    $("nappi-pelaa").addEventListener("click", function () {
      aaniKlik();
      aloitaPeli();
    });
    $("nappi-asetukset").addEventListener("click", avaaAsetukset);
    $("as-tallenna").addEventListener("click", function () {
      tallennaJaPalaa();
    });
    $("as-peru").addEventListener("click", function () {
      $("nimimerkki").value = asetukset.playerName || "";
      asetaEtusivunAika(asetukset);
      asetaEtusivunHarjoittelu(asetukset);
      piirraNimiSirut();
      nayta("nakyma-alku");
    });
    $("apu-poista2").addEventListener("click", kaytaPoista2);
    $("apu-vihje").addEventListener("click", kaytaVihje);
    $("apu-ohita").addEventListener("click", kaytaOhita);
    $("nappi-jaa").addEventListener("click", jaaTahan);
    $("nappi-uudestaan").addEventListener("click", function () {
      aaniKlik();
      aloitaPeli();
    });
    $("nappi-kotiin").addEventListener("click", etusivulle);
    $("nimimerkki").addEventListener("input", function () {
      if ($("nimimerkki").value.length > nimiRaja()) {
        $("nimimerkki").value = siistiNimi($("nimimerkki").value);
      }
      piirraNimiSirut();
    });
    $("nimimerkki").addEventListener("change", function () {
      asetukset.playerName = siistiNimi($("nimimerkki").value);
      $("nimimerkki").value = asetukset.playerName;
      tallennaAsetukset(asetukset);
      piirraNimiSirut();
    });
    sidoEtusivunAika();
    sidoEtusivunHarjoittelu();
    sidoAsetuksetLomake();
    document.querySelectorAll(".aika-kortti").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        if (ev.target.tagName === "SELECT") return;
        var inp = el.querySelector('input[type="radio"]');
        if (inp) { inp.checked = true; paivitaAikaKortit(); }
      });
    });
  }

  function kaynnista() {
    asetukset = lataaAsetukset();
    kaytaFonttia(asetukset.fontScale);
    $("nimimerkki").value = asetukset.playerName || "";
    asetaEtusivunAika(asetukset);
    asetaEtusivunHarjoittelu(asetukset);
    piirraNimiSirut();
    sido();
    // Tuo tulokset (js/tallennus.js) muutti tallennettuja tietoja.
    window.ttTuloksetTuotu = function () {
      asetukset = lataaAsetukset();
      kaytaFonttia(asetukset.fontScale);
      $("nimimerkki").value = asetukset.playerName || "";
      asetaEtusivunAika(asetukset);
      asetaEtusivunHarjoittelu(asetukset);
      piirraNimiSirut();
      if (!$("nakyma-asetukset").classList.contains("piilossa")) taytaAsetuksetLomake(asetukset);
    };
    lataaKysymykset().then(function (data) {
      kaikkiKysymykset = yhdistaKysymykset(data);
      laskeMaarat();
      window.ttOmatMuuttuivat = function () {
        kaikkiKysymykset = yhdistaKysymykset(data);
        laskeMaarat();
      };
      $("nappi-pelaa").disabled = false;
    }).catch(function () {
      $("lataus-virhe").classList.remove("piilossa");
      $("nappi-pelaa").disabled = true;
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", kaynnista);
  } else {
    kaynnista();
  }
})();
