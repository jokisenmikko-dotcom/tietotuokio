/**
 * Tietotuokio – tallennuskerros (v0.6.0)
 *
 * Arvot pysyvät entisissä localStorage-avaimissa (tietotuokio_*) entisessä
 * muodossa, joten vanhat versiot ja editori lukevat ne yhä. Lisäksi:
 *  - tietotuokio_laite     = tämän laitteen tunnus (deviceId)
 *  - tietotuokio_tallennus = hakemisto { _tt:1, schemaVersion, deviceId,
 *                            updatedAt, keys: { avain: { updatedAt, deviceId } } }
 * Vienti/tuonti käyttää samaa tietuemuotoa kuin tuleva kotiverkon synkka
 * (POST /v1/sync), ks. docs/SAVE_FORMAT.md.
 */
(function () {
  "use strict";
  var SCHEMA = 1;
  var FORMAT = "tietotuokio-save";
  var HAKEMISTO = "tietotuokio_tallennus";
  var LAITE = "tietotuokio_laite";
  var ENNATYKSET_MAX = 12;
  var RECENT_MAX = 60;
  // lyhyt nimi -> { avain, laji }
  var TIETUEET = {
    ennatykset: { avain: "tietotuokio_ennatykset", laji: "ennatykset" },
    nimet: { avain: "tietotuokio_nimet", laji: "nimet" },
    asetukset: { avain: "tietotuokio_asetukset", laji: "asetukset" },
    omat: { avain: "tietotuokio_omat", laji: "omat" },
    recent: { avain: "tietotuokio_recent", laji: "recent" }
  };
  var laiteId = null;
  var pysyvyys = { tila: "tuntematon", viesti: "" };

  function nyt() { return Date.now(); }
  function versio() { return typeof TIETOTUOKIO_VERSIO === "string" ? TIETOTUOKIO_VERSIO : ""; }
  function raakaHae(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function raakaAseta(k, v) { localStorage.setItem(k, v); }

  function laite() {
    if (laiteId) return laiteId;
    var id = raakaHae(LAITE);
    if (!id || id.length < 8 || id.length > 80) {
      try { id = (window.crypto && crypto.randomUUID && crypto.randomUUID()) || ""; } catch (e) { id = ""; }
      if (!id) id = "tt-" + nyt().toString(16) + "-" + Math.random().toString(16).slice(2, 10);
      try { raakaAseta(LAITE, id); } catch (e) { /* ignore */ }
    }
    laiteId = id;
    return id;
  }

  function lueHakemisto() {
    try {
      var h = JSON.parse(raakaHae(HAKEMISTO) || "null");
      if (h && h._tt === 1 && h.keys && typeof h.keys === "object") return h;
    } catch (e) { /* ignore */ }
    return { _tt: 1, schemaVersion: SCHEMA, deviceId: laite(), updatedAt: 0, keys: {} };
  }
  function kirjoitaHakemisto(h) {
    h._tt = 1;
    h.schemaVersion = SCHEMA;
    h.deviceId = laite();
    h.updatedAt = nyt();
    try { raakaAseta(HAKEMISTO, JSON.stringify(h)); } catch (e) { /* ignore */ }
  }
  function lyhyt(avain) {
    for (var n in TIETUEET) if (TIETUEET[n].avain === avain) return n;
    return null;
  }
  function merkitse(avain, aika) {
    var n = lyhyt(avain);
    if (!n) return;
    var h = lueHakemisto();
    h.keys[n] = { updatedAt: aika == null ? nyt() : aika, deviceId: laite() };
    kirjoitaHakemisto(h);
  }

  /** Lukee arvon merkkijonona (kuten localStorage.getItem). */
  function ttHae(avain) { return raakaHae(avain); }
  /** Kirjoittaa arvon ja päivittää muutosajan. Heittää virheen kuten setItem. */
  function ttAseta(avain, arvo) {
    raakaAseta(avain, arvo);
    merkitse(avain);
  }

  /** Vanhat avaimet hakemistoon: muutosaika 0 = "vanha, häviää uudemmalle". */
  function siirraVanhat() {
    var h = lueHakemisto();
    var muuttui = !raakaHae(HAKEMISTO);
    Object.keys(TIETUEET).forEach(function (n) {
      if (raakaHae(TIETUEET[n].avain) != null && !h.keys[n]) {
        h.keys[n] = { updatedAt: 0, deviceId: laite(), vanha: true };
        muuttui = true;
      }
    });
    if (muuttui) kirjoitaHakemisto(h);
  }

  function jasenna(s, oletus) {
    if (s == null) return oletus;
    try { return JSON.parse(s); } catch (e) { return oletus; }
  }

  // ---------- vienti ----------
  function vientiData() {
    var h = lueHakemisto();
    var records = {};
    Object.keys(TIETUEET).forEach(function (n) {
      var s = raakaHae(TIETUEET[n].avain);
      if (s == null) return;
      var d = jasenna(s, undefined);
      if (d === undefined) return;
      var m = h.keys[n] || {};
      records[n] = {
        key: n,
        kind: TIETUEET[n].laji,
        updatedAt: m.updatedAt || 0,
        deviceId: m.deviceId || laite(),
        schemaVersion: SCHEMA,
        data: d
      };
    });
    return {
      format: FORMAT,
      schemaVersion: SCHEMA,
      app: "Tietotuokio",
      appVersion: versio(),
      exportedAt: new Date().toISOString(),
      deviceId: laite(),
      records: records
    };
  }
  function suomiPaiva(d) {
    d = d || new Date();
    try {
      return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Helsinki", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    } catch (e) {
      var pp = function (x) { return (x < 10 ? "0" : "") + x; };
      return d.getFullYear() + "-" + pp(d.getMonth() + 1) + "-" + pp(d.getDate());
    }
  }
  function vientiNimi() { return "tietotuokio_tulokset_" + suomiPaiva() + ".json"; }
  function vientiJson() { return JSON.stringify(vientiData(), null, 2); }

  function lataaTiedosto(nimi, teksti) {
    try {
      var blob = new Blob([teksti], { type: "application/json;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nimi;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      return true;
    } catch (e) { return false; }
  }

  function kopioi(teksti) {
    function varalla() {
      try {
        var t = document.createElement("textarea");
        t.value = teksti;
        t.setAttribute("readonly", "");
        t.style.position = "fixed"; t.style.opacity = "0";
        document.body.appendChild(t);
        t.select();
        var ok = document.execCommand("copy");
        t.remove();
        return Promise.resolve(!!ok);
      } catch (e) { return Promise.resolve(false); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(teksti).then(function () { return true; }, varalla);
    }
    return varalla();
  }

  // ---------- yhdistäminen ----------
  function onEnnatys(e) { return e && typeof e === "object" && typeof e.pisteet === "number" && isFinite(e.pisteet); }
  function ennatysTunnus(e) { return [String(e.nimi || ""), e.aika || 0, e.pisteet, e.oikein || 0, e.max || 0].join("|"); }
  function jarjestaEnnatykset(l) {
    return l.sort(function (x, y) { return y.pisteet - x.pisteet || (y.oikein || 0) - (x.oikein || 0) || (x.aika || 0) - (y.aika || 0); });
  }
  function yhdistaLaji(laji, oma, tuotu, omaAika, tuotuAika) {
    var Nmax = typeof NIMET_MAX === "number" ? NIMET_MAX : 5;
    if (oma === undefined) {
      if (laji === "ennatykset") return jarjestaEnnatykset(tuotu.filter(onEnnatys)).slice(0, ENNATYKSET_MAX);
      return tuotu;
    }
    if (laji === "ennatykset") {
      var nahty = {}, kaikki = [];
      (Array.isArray(oma) ? oma : []).concat(tuotu).forEach(function (e) {
        if (!onEnnatys(e)) return;
        var t = ennatysTunnus(e);
        if (nahty[t]) return;
        nahty[t] = 1; kaikki.push(e);
      });
      return jarjestaEnnatykset(kaikki).slice(0, ENNATYKSET_MAX);
    }
    if (laji === "nimet") {
      var o = (Array.isArray(oma) ? oma : []).filter(function (x) { return typeof x === "string" && x; });
      tuotu.forEach(function (x) { if (typeof x === "string" && x && o.indexOf(x) === -1) o.push(x); });
      o = o.slice(0, Nmax);
      while (o.length < Nmax) o.push("");
      return o;
    }
    if (laji === "recent") {
      var r = (Array.isArray(oma) ? oma : []).slice();
      tuotu.forEach(function (id) { if (r.indexOf(id) === -1) r.push(id); });
      return r.slice(0, RECENT_MAX);
    }
    if (laji === "omat") {
      var omaL = Array.isArray(oma) ? oma : [];
      var tuotuVoittaa = (tuotuAika || 0) > (omaAika || 0);
      var map = {}, jarj = [];
      omaL.concat(tuotu).forEach(function (q) {
        if (!q || !q.id) return;
        var id = String(q.id);
        if (!Object.prototype.hasOwnProperty.call(map, id)) { jarj.push(id); map[id] = q; return; }
        if (tuotuVoittaa) map[id] = q;
      });
      return jarj.map(function (id) { return map[id]; });
    }
    if (laji === "asetukset") {
      return (tuotuAika || 0) > (omaAika || 0) ? tuotu : oma;
    }
    return oma;
  }

  function onKysymys(x) { return x && typeof x === "object" && typeof x.question === "string" && Array.isArray(x.options); }

  /** Tarkistaa tuotavan tiedoston. Palauttaa { ok, virhe, obj }. */
  function tarkista(obj) {
    if (Array.isArray(obj)) {
      // vanha "Vie omat (JSON)" -tiedosto
      if (obj.length && obj.every(onKysymys)) {
        return { ok: true, obj: { format: FORMAT, schemaVersion: SCHEMA, records: { omat: { key: "omat", kind: "omat", updatedAt: 0, data: obj } } }, vanhaOmat: true };
      }
      return { ok: false, virhe: "Tiedostossa ei ole Tietotuokion tuloksia." };
    }
    if (!obj || typeof obj !== "object") return { ok: false, virhe: "Tiedostossa ei ole Tietotuokion tuloksia." };
    if (obj.format === "hyytelosankarit-save") return { ok: false, virhe: "Tämä on Hyytelösankarien tulostiedosto. Tuo se Hyytelösankareihin." };
    if (obj.format !== FORMAT) return { ok: false, virhe: "Tiedostossa ei ole Tietotuokion tuloksia." };
    var sv = Number(obj.schemaVersion);
    if (!isFinite(sv) || sv < 1) return { ok: false, virhe: "Tiedoston versio on tuntematon." };
    if (sv > SCHEMA) return { ok: false, virhe: "Tiedosto on tehty uudemmalla Tietotuokiolla. Päivitä peli ensin." };
    if (!obj.records || typeof obj.records !== "object") return { ok: false, virhe: "Tiedostossa ei ole tuloksia." };
    return { ok: true, obj: siirraTuotu(obj) };
  }
  /** Tulevien skeemojen ketju (nyt vain v1). */
  function siirraTuotu(obj) { return obj; }

  function tyyppiOk(laji, d) {
    if (laji === "asetukset") return d && typeof d === "object" && !Array.isArray(d);
    if (laji === "omat") return Array.isArray(d) && d.every(function (q) { return onKysymys(q) && q.id; });
    if (laji === "recent") return Array.isArray(d) && d.every(function (x) { return typeof x === "string"; });
    if (laji === "nimet") return Array.isArray(d) && d.every(function (x) { return typeof x === "string"; });
    return Array.isArray(d);
  }

  /** Yhdistää tietueet. Ei koskaan poista mitään. Palauttaa yhteenvedon. */
  function tuoTietueet(obj) {
    var h = lueHakemisto();
    var yht = { ennatyksetUusia: 0, ennatykset: 0, nimetUusia: 0, omatUusia: 0, omat: 0, asetukset: "", ohitettu: [] };
    Object.keys(TIETUEET).forEach(function (n) {
      var rec = obj.records[n];
      if (!rec || rec.data === undefined) return;
      var laji = TIETUEET[n].laji;
      var d = rec.data;
      if (laji === "omat" && Array.isArray(d)) {
        d = d.filter(onKysymys).map(function (q) {
          if (!q.id && typeof omaUusiId === "function") q = Object.assign({}, q, { id: omaUusiId(), category: q.category || "Omat" });
          return q;
        });
      }
      if (!tyyppiOk(laji, d)) { yht.ohitettu.push(n); return; }
      var avain = TIETUEET[n].avain;
      var omaS = raakaHae(avain);
      var oma = omaS == null ? undefined : jasenna(omaS, undefined);
      var omaAika = (h.keys[n] && h.keys[n].updatedAt) || 0;
      var tuotuAika = Number(rec.updatedAt) || 0;
      var tulos = yhdistaLaji(laji, oma, d, omaAika, tuotuAika);
      var ennen = Array.isArray(oma) ? oma : [];
      if (laji === "ennatykset") {
        var vanhat = {};
        ennen.forEach(function (e) { if (onEnnatys(e)) vanhat[ennatysTunnus(e)] = 1; });
        yht.ennatyksetUusia = tulos.filter(function (e) { return !vanhat[ennatysTunnus(e)]; }).length;
        yht.ennatykset = tulos.length;
      } else if (laji === "nimet") {
        yht.nimetUusia = tulos.filter(function (x) { return x && ennen.indexOf(x) === -1; }).length;
      } else if (laji === "omat") {
        var ids = {};
        ennen.forEach(function (q) { if (q && q.id) ids[q.id] = 1; });
        yht.omatUusia = tulos.filter(function (q) { return !ids[q.id]; }).length;
        yht.omat = tulos.length;
      } else if (laji === "asetukset") {
        yht.asetukset = tulos === oma ? "pidettiin" : "tuotiin";
      }
      var uusiS = JSON.stringify(tulos);
      if (uusiS === omaS) return;
      try { raakaAseta(avain, uusiS); } catch (e) { yht.ohitettu.push(n); return; }
      h.keys[n] = { updatedAt: Math.max(omaAika, tuotuAika), deviceId: laite() };
    });
    kirjoitaHakemisto(h);
    return yht;
  }

  function yhteenveto(y) {
    var r = [];
    r.push("Tulokset yhdistettiin. Mitään ei poistettu.");
    r.push("Ennätyksiä uusia " + y.ennatyksetUusia + ", listalla nyt " + y.ennatykset + ".");
    if (y.nimetUusia) r.push("Nimimerkkejä uusia " + y.nimetUusia + ".");
    if (y.omat || y.omatUusia) r.push("Omia kysymyksiä uusia " + y.omatUusia + ", yhteensä " + y.omat + ".");
    if (y.asetukset === "tuotiin") r.push("Asetukset otettiin tiedostosta (ne olivat uudemmat).");
    else if (y.asetukset === "pidettiin") r.push("Tämän laitteen asetukset pidettiin.");
    if (y.ohitettu.length) r.push("Ohitettiin virheelliset osat: " + y.ohitettu.join(", ") + ".");
    return r.join(" ");
  }

  /** Tuo JSON-tekstistä. Palauttaa { ok, viesti, yhteenveto }. */
  function tuoTekstista(teksti) {
    var obj;
    try { obj = JSON.parse(String(teksti || "").trim()); }
    catch (e) { return { ok: false, viesti: "Tiedostoa tai tekstiä ei voitu lukea. Valitse Tietotuokiosta viety tulostiedosto." }; }
    var t = tarkista(obj);
    if (!t.ok) return { ok: false, viesti: t.virhe };
    var y = tuoTietueet(t.obj);
    return { ok: true, viesti: yhteenveto(y), yhteenveto: y };
  }

  // ---------- pysyvä tallennus ----------
  function pyydaPysyva() {
    var s = navigator.storage;
    if (!s || typeof s.persist !== "function") {
      pysyvyys = { tila: "ei-tuettu", viesti: "Tämä selain ei tue pysyvää tallennusta. Vie tulokset tiedostoksi varmuuden vuoksi." };
      paivitaTila();
      return Promise.resolve(pysyvyys);
    }
    return (s.persisted ? s.persisted() : Promise.resolve(false)).then(function (jo) {
      return jo ? true : s.persist();
    }).then(function (ok) {
      pysyvyys = ok
        ? { tila: "pysyva", viesti: "Tulokset säilyvät tällä laitteella, vaikka selain siivoaisi muistiaan." }
        : { tila: "valiaikainen", viesti: "Selain tallentaa tulokset tälle laitteelle, mutta voi joskus tyhjentää ne. Vie tulokset tiedostoksi varmuuden vuoksi." };
      paivitaTila();
      return pysyvyys;
    }, function () {
      pysyvyys = { tila: "valiaikainen", viesti: "Pysyvää tallennusta ei voitu varmistaa. Vie tulokset tiedostoksi varmuuden vuoksi." };
      paivitaTila();
      return pysyvyys;
    });
  }
  function tilaOtsikko() {
    if (pysyvyys.tila === "pysyva") return "✅ Pysyvä tallennus tällä laitteella";
    if (pysyvyys.tila === "ei-tuettu") return "ℹ️ Pysyvä tallennus ei ole tuettu tässä selaimessa";
    if (pysyvyys.tila === "valiaikainen") return "⚠️ Tallennus tällä laitteella (selain voi joskus tyhjentää)";
    return "Tallennus tällä laitteella";
  }
  function paivitaTila() {
    var el = document.getElementById("as-tulos-tila");
    if (!el) return;
    el.dataset.tila = pysyvyys.tila;
    el.textContent = "";
    var b = document.createElement("strong");
    b.textContent = tilaOtsikko();
    el.appendChild(b);
    if (pysyvyys.viesti) {
      el.appendChild(document.createElement("br"));
      el.appendChild(document.createTextNode(pysyvyys.viesti));
    }
  }

  // ---------- Asetusten painikkeet ----------
  function sidoAsetukset() {
    var vie = document.getElementById("as-tulos-vie");
    if (!vie || vie.dataset.sidottu) return;
    vie.dataset.sidottu = "1";
    var tuo = document.getElementById("as-tulos-tuo");
    var kopio = document.getElementById("as-tulos-kopioi");
    var liita = document.getElementById("as-tulos-liita");
    var alue = document.getElementById("as-tulos-teksti");
    var liitaOk = document.getElementById("as-tulos-liita-ok");
    var liitaRivi = document.getElementById("as-tulos-liita-rivi");
    var viesti = document.getElementById("as-tulos-viesti");
    function kerro(t) { if (viesti) viesti.textContent = t; }
    function valmis(r) {
      kerro(r.viesti);
      if (r.ok) {
        if (typeof window.ttTuloksetTuotu === "function") window.ttTuloksetTuotu();
        if (typeof window.ttOmatMuuttuivat === "function") window.ttOmatMuuttuivat();
      }
    }
    vie.addEventListener("click", function () {
      var nimi = vientiNimi();
      var ok = lataaTiedosto(nimi, vientiJson());
      kerro(ok ? "Tulokset tallennettiin tiedostoon " + nimi + " (yleensä Lataukset-kansio). Jos tiedostoa ei näy, paina Kopioi teksti."
               : "Lataus ei onnistunut. Paina Kopioi teksti ja liitä teksti toisella laitteella.");
    });
    kopio.addEventListener("click", function () {
      kopioi(vientiJson()).then(function (ok) {
        kerro(ok ? "Tulokset kopioitiin leikepöydälle. Liitä ne toisella laitteella kohtaan Liitä teksti."
                 : "Kopiointi ei onnistunut tässä selaimessa. Käytä Vie tulokset -nappia.");
      });
    });
    tuo.addEventListener("change", function () {
      var f = tuo.files && tuo.files[0];
      if (!f) return;
      var lukija = new FileReader();
      lukija.onload = function () { valmis(tuoTekstista(lukija.result)); tuo.value = ""; };
      lukija.onerror = function () { kerro("Tiedoston luku epäonnistui."); tuo.value = ""; };
      lukija.readAsText(f, "utf-8");
    });
    liita.addEventListener("click", function () {
      liitaRivi.classList.toggle("piilossa");
      if (!liitaRivi.classList.contains("piilossa")) alue.focus();
    });
    liitaOk.addEventListener("click", function () {
      if (!alue.value.trim()) { kerro("Liitä ensin kopioitu teksti kenttään."); return; }
      var r = tuoTekstista(alue.value);
      valmis(r);
      if (r.ok) { alue.value = ""; liitaRivi.classList.add("piilossa"); }
    });
    var pyyda = document.getElementById("as-tulos-pysyva");
    if (pyyda) pyyda.addEventListener("click", function () { pyydaPysyva(); });
    paivitaTila();
  }

  // ---------- käynnistys ----------
  laite();
  try { siirraVanhat(); } catch (e) { /* ignore */ }

  window.ttHae = ttHae;
  window.ttAseta = ttAseta;
  window.TT_TALLENNUS = {
    schemaVersion: SCHEMA,
    format: FORMAT,
    tietueet: TIETUEET,
    laite: laite,
    hakemisto: lueHakemisto,
    vientiData: vientiData,
    vientiJson: vientiJson,
    vientiNimi: vientiNimi,
    tuoTekstista: tuoTekstista,
    tarkista: tarkista,
    yhdistaLaji: yhdistaLaji,
    pyydaPysyva: pyydaPysyva,
    pysyvyys: function () { return Object.assign({}, pysyvyys); },
    sidoAsetukset: sidoAsetukset,
    paivitaTila: paivitaTila
  };

  function kaynnista() {
    var v = document.getElementById("as-versio");
    if (v && versio()) v.textContent = "Tietotuokio " + versio();
    pyydaPysyva();
    sidoAsetukset();
    document.addEventListener("click", function kerran() {
      document.removeEventListener("click", kerran, true);
      if (pysyvyys.tila !== "pysyva") pyydaPysyva();
    }, true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kaynnista);
  else kaynnista();
})();
