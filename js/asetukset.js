/**
 * Asetusten lataus, tallennus ja lomake.
 */
// Varalla, jos js/tallennus.js puuttuu: suora localStorage.
if (typeof window.ttHae !== "function") {
  window.ttHae = function (k) { return localStorage.getItem(k); };
  window.ttAseta = function (k, v) { localStorage.setItem(k, v); };
}
function syvalihio(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function nimiRaja() {
  return typeof NIMI_MAX === "number" ? NIMI_MAX : 12;
}

function nimetRaja() {
  return typeof NIMET_MAX === "number" ? NIMET_MAX : 5;
}

function siistiNimi(s) {
  return String(s || "").trim().slice(0, nimiRaja());
}

function yhdistaAsetukset(tallennetut) {
  const a = syvalihio(TIETOTUOKIO_OLETUKSET);
  if (!tallennetut || typeof tallennetut !== "object") return a;
  if (typeof tallennetut.endOnMiss === "boolean") a.endOnMiss = tallennetut.endOnMiss;
  if (typeof tallennetut.maxQuestions === "number") {
    a.maxQuestions = Math.max(5, Math.min(30, Math.round(tallennetut.maxQuestions)));
  }
  if (typeof tallennetut.timePerQuestionSec === "number") {
    a.timePerQuestionSec = Math.max(0, Math.min(90, Math.round(tallennetut.timePerQuestionSec)));
  }
  if (typeof tallennetut.lastTimedSeconds === "number") {
    a.lastTimedSeconds = Math.max(5, Math.min(90, Math.round(tallennetut.lastTimedSeconds)));
  }
  if (tallennetut.fontScale === "normaali" || tallennetut.fontScale === "suuri" || tallennetut.fontScale === "valtava") {
    a.fontScale = tallennetut.fontScale;
  }
  if (tallennetut.categories && typeof tallennetut.categories === "object") {
    KATEGORIAT.forEach(function (k) {
      if (typeof tallennetut.categories[k] === "boolean") a.categories[k] = tallennetut.categories[k];
    });
  }
  if (tallennetut.lifelines && typeof tallennetut.lifelines === "object") {
    ["fiftyFifty", "hint", "skip"].forEach(function (k) {
      if (typeof tallennetut.lifelines[k] === "boolean") a.lifelines[k] = tallennetut.lifelines[k];
    });
  }
  if (typeof tallennetut.sound === "boolean") a.sound = tallennetut.sound;
  if (typeof tallennetut.allowCashOut === "boolean") a.allowCashOut = tallennetut.allowCashOut;
  if (typeof tallennetut.playerName === "string") a.playerName = siistiNimi(tallennetut.playerName);
  return a;
}

function lataaAsetukset() {
  try {
    const raaka = ttHae(VARASTO.asetukset);
    return yhdistaAsetukset(raaka ? JSON.parse(raaka) : null);
  } catch (e) {
    return syvalihio(TIETOTUOKIO_OLETUKSET);
  }
}

function tallennaAsetukset(a) {
  try {
    ttAseta(VARASTO.asetukset, JSON.stringify(a));
  } catch (e) { /* yksityinen tila tms. */ }
}

function kaytaFonttia(asteikko) {
  document.documentElement.setAttribute("data-fontti", asteikko || "suuri");
}

function kaytossaOlevatKategoriat(a) {
  return KATEGORIAT.filter(function (k) { return a.categories[k]; });
}

function lueEnnatykset() {
  try {
    const t = JSON.parse(ttHae(VARASTO.ennatykset) || "[]");
    return Array.isArray(t) ? t : [];
  } catch (e) {
    return [];
  }
}

function tallennaEnnatys(rivi) {
  const lista = lueEnnatykset();
  lista.push(rivi);
  lista.sort(function (x, y) { return y.pisteet - x.pisteet || y.oikein - x.oikein; });
  try {
    ttAseta(VARASTO.ennatykset, JSON.stringify(lista.slice(0, 12)));
  } catch (e) { /* ignore */ }
}

function lueRecent() {
  try {
    const t = JSON.parse(ttHae(VARASTO.recent) || "[]");
    return Array.isArray(t) ? t : [];
  } catch (e) {
    return [];
  }
}

function paivitaRecent(idt) {
  const vanhat = lueRecent();
  const yhd = idt.concat(vanhat.filter(function (id) { return idt.indexOf(id) === -1; }));
  try {
    ttAseta(VARASTO.recent, JSON.stringify(yhd.slice(0, 60)));
  } catch (e) { /* ignore */ }
}

function lueNimet() {
  const n = nimetRaja();
  try {
    const t = JSON.parse(ttHae(VARASTO.nimet) || "[]");
    if (!Array.isArray(t)) return tyhjatNimet();
    const a = t.map(siistiNimi);
    while (a.length < n) a.push("");
    return a.slice(0, n);
  } catch (e) {
    return tyhjatNimet();
  }
}

function tyhjatNimet() {
  const a = [];
  const n = nimetRaja();
  for (var i = 0; i < n; i++) a.push("");
  return a;
}

function tallennaNimet(lista) {
  const n = nimetRaja();
  const a = (lista || []).map(siistiNimi);
  while (a.length < n) a.push("");
  try {
    ttAseta(VARASTO.nimet, JSON.stringify(a.slice(0, n)));
  } catch (e) { /* ignore */ }
}

function tyonNimiEteen(nimi) {
  const n = siistiNimi(nimi);
  if (!n) return;
  const vanhat = lueNimet();
  const taydet = vanhat.filter(function (x) { return x && x !== n; });
  const uusi = [n].concat(taydet);
  while (uusi.length < nimetRaja()) uusi.push("");
  tallennaNimet(uusi.slice(0, nimetRaja()));
}

function lueOmatKysymykset() {
  try {
    const t = JSON.parse(ttHae(VARASTO.omat) || "[]");
    return Array.isArray(t) ? t : [];
  } catch (e) {
    return [];
  }
}

function tallennaOmatKysymykset(lista) {
  try {
    ttAseta(VARASTO.omat, JSON.stringify(Array.isArray(lista) ? lista : []));
    return true;
  } catch (e) {
    return false;
  }
}

function omatTiedostonimi() {
  const d = new Date();
  const pp = function (n) { return (n < 10 ? "0" : "") + n; };
  return "tietotuokio-omat-" + d.getFullYear() + "-" + pp(d.getMonth() + 1) + "-" + pp(d.getDate()) + ".json";
}

/** Lataa omat kysymykset JSON-tiedostona. Palauttaa vietyjen määrän. */
function vieOmatKysymykset() {
  const lista = lueOmatKysymykset();
  const blob = new Blob([JSON.stringify(lista, null, 2)], { type: "application/json;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = omatTiedostonimi();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  return lista.length;
}

function omaUusiId() {
  return "oma-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

/**
 * Tuo omat kysymykset JSON-tekstistä ja yhdistää ne selaimeen (sama id korvaa).
 * Palauttaa { tuotu, yhteensa }. Heittää virheen, jos tekstissä ei ole kysymyksiä.
 */
function tuoOmatTekstista(teksti) {
  let data = JSON.parse(String(teksti || "[]"));
  const onKys = function (x) { return x && typeof x === "object" && typeof x.question === "string" && Array.isArray(x.options); };
  if (!Array.isArray(data)) {
    if (onKys(data)) data = [data];
    else throw new Error("ei-taulukko");
  }
  const tuotavat = data.filter(onKys).map(function (q) {
    const opts = (q.options || []).slice(0, 4).map(function (o) { return String(o || "").trim(); });
    while (opts.length < 4) opts.push("");
    const kat = q.category && KATEGORIAT.indexOf(q.category) !== -1 ? q.category : "Omat";
    let ci = parseInt(q.correctIndex, 10);
    if (isNaN(ci) || ci < 0 || ci > 3) ci = 0;
    return {
      id: (q.id && String(q.id).trim()) || omaUusiId(),
      category: kat,
      question: String(q.question || "").trim(),
      options: opts,
      correctIndex: ci,
      hint: String(q.hint || "").trim(),
      selitys: String(q.selitys || "").trim(),
      difficulty: Math.max(1, Math.min(3, parseInt(q.difficulty, 10) || 2))
    };
  });
  if (!tuotavat.length) throw new Error("ei-kysymyksia");
  const lista = lueOmatKysymykset();
  const map = {};
  lista.forEach(function (q) { map[q.id] = q; });
  tuotavat.forEach(function (q) { map[q.id] = q; });
  const yhd = [];
  const nahty = {};
  lista.concat(tuotavat).forEach(function (q) {
    if (!nahty[q.id]) { yhd.push(map[q.id]); nahty[q.id] = true; }
  });
  if (!tallennaOmatKysymykset(yhd)) throw new Error("tallennus");
  return { tuotu: tuotavat.length, yhteensa: yhd.length };
}

function yhdistaKysymykset(laivatut) {
  const omat = lueOmatKysymykset();
  const map = {};
  const jarj = [];
  (laivatut || []).forEach(function (q) {
    if (!q || !q.id) return;
    map[q.id] = q;
    jarj.push(q.id);
  });
  omat.forEach(function (q) {
    if (!q || !q.id) return;
    if (!Object.prototype.hasOwnProperty.call(map, q.id)) jarj.push(q.id);
    map[q.id] = q;
  });
  return jarj.map(function (id) { return map[id]; }).filter(Boolean);
}

function taytaAikaValinnat(selectEl, valittu) {
  selectEl.innerHTML = "";
  const lista = typeof AIKA_VAIHTOEHDOT !== "undefined" ? AIKA_VAIHTOEHDOT : [10, 15, 20, 30, 45];
  lista.forEach(function (s) {
    const o = document.createElement("option");
    o.value = String(s);
    o.textContent = s + " sekuntia";
    if (s === valittu) o.selected = true;
    selectEl.appendChild(o);
  });
  if (!lista.some(function (s) { return s === valittu; }) && valittu > 0) {
    const o = document.createElement("option");
    o.value = String(valittu);
    o.textContent = valittu + " sekuntia";
    o.selected = true;
    selectEl.appendChild(o);
  }
}

function asetaEtusivunAika(asetukset) {
  const ilman = document.querySelector('input[name="aika-tila"][value="ilman"]');
  const kanssa = document.querySelector('input[name="aika-tila"][value="aikaraja"]');
  const sek = document.getElementById("aika-sekunnit");
  if (!ilman || !kanssa || !sek) return;
  const timedSec = asetukset.lastTimedSeconds || 15;
  taytaAikaValinnat(sek, timedSec);
  const kaytossa = asetukset.timePerQuestionSec > 0;
  ilman.checked = !kaytossa;
  kanssa.checked = kaytossa;
  sek.disabled = !kaytossa;
  paivitaAikaKortit();
}

function lueEtusivunAika() {
  const kanssa = document.querySelector('input[name="aika-tila"][value="aikaraja"]');
  const sek = document.getElementById("aika-sekunnit");
  if (kanssa && kanssa.checked) {
    return parseInt(sek.value, 10) || 15;
  }
  return 0;
}

function paivitaAikaKortit() {
  document.querySelectorAll(".aika-kortti").forEach(function (el) {
    const inp = el.querySelector('input[type="radio"]');
    el.classList.toggle("valittu", !!(inp && inp.checked));
  });
  const sek = document.getElementById("aika-sekunnit");
  const kanssa = document.querySelector('input[name="aika-tila"][value="aikaraja"]');
  if (sek) sek.disabled = !(kanssa && kanssa.checked);
}

function asetaEtusivunHarjoittelu(asetukset) {
  const el = document.getElementById("harjoittelu");
  if (!el) return;
  el.checked = !asetukset.endOnMiss;
  paivitaHarjoitteluKortti();
}

function paivitaHarjoitteluKortti() {
  const el = document.getElementById("harjoittelu");
  const kortti = document.getElementById("harjoittelu-kortti");
  if (el && kortti) kortti.classList.toggle("valittu", el.checked);
}

function sidoEtusivunHarjoittelu() {
  const el = document.getElementById("harjoittelu");
  if (!el) return;
  el.addEventListener("change", function () {
    const a = lataaAsetukset();
    a.endOnMiss = !el.checked;
    tallennaAsetukset(a);
    paivitaHarjoitteluKortti();
  });
}

function tallennaEtusivunAikaValinta() {
  const a = lataaAsetukset();
  const sek = lueEtusivunAika();
  a.timePerQuestionSec = sek;
  if (sek > 0) a.lastTimedSeconds = sek;
  tallennaAsetukset(a);
}

function sidoEtusivunAika() {
  document.querySelectorAll('input[name="aika-tila"]').forEach(function (inp) {
    inp.addEventListener("change", function () {
      paivitaAikaKortit();
      tallennaEtusivunAikaValinta();
    });
  });
  const sek = document.getElementById("aika-sekunnit");
  if (sek) sek.addEventListener("change", tallennaEtusivunAikaValinta);
}

function lueNimetLomakkeesta() {
  const juuri = document.getElementById("as-nimet");
  if (!juuri) return lueNimet();
  const kentat = juuri.querySelectorAll(".as-nimi-slot");
  const a = [];
  kentat.forEach(function (el) {
    a.push(siistiNimi(el.value));
  });
  while (a.length < nimetRaja()) a.push("");
  return a.slice(0, nimetRaja());
}

function keraaAsetuksetLomakkeesta() {
  const a = lataaAsetukset();
  a.endOnMiss = document.getElementById("as-endOnMiss").checked;
  a.maxQuestions = parseInt(document.getElementById("as-maxQuestions").value, 10) || 20;
  a.maxQuestions = Math.max(5, Math.min(30, a.maxQuestions));
  const aikaTila = document.querySelector('#nakyma-asetukset input[name="as-aika-tila"]:checked');
  if (aikaTila && aikaTila.value === "aikaraja") {
    a.timePerQuestionSec = parseInt(document.getElementById("as-aika-sekunnit").value, 10) || 15;
    a.lastTimedSeconds = a.timePerQuestionSec;
  } else {
    a.timePerQuestionSec = 0;
    const s = parseInt(document.getElementById("as-aika-sekunnit").value, 10);
    if (s > 0) a.lastTimedSeconds = s;
  }
  const fontti = document.querySelector('#nakyma-asetukset input[name="as-fontti"]:checked');
  a.fontScale = fontti ? fontti.value : "suuri";
  KATEGORIAT.forEach(function (k, i) {
    const el = document.getElementById("as-kat-" + i);
    if (el) a.categories[k] = el.checked;
  });
  a.lifelines.fiftyFifty = document.getElementById("as-poista2").checked;
  a.lifelines.hint = document.getElementById("as-vihje").checked;
  a.lifelines.skip = document.getElementById("as-ohita").checked;
  a.sound = document.getElementById("as-aanet").checked;
  a.allowCashOut = document.getElementById("as-jaa").checked;
  a.playerName = siistiNimi(document.getElementById("as-nimi").value);
  if (!kaytossaOlevatKategoriat(a).length) {
    a.categories[KATEGORIAT[0]] = true;
  }
  tallennaNimet(lueNimetLomakkeesta());
  return a;
}

function taytaNimimerkitLomake(lista) {
  const juuri = document.getElementById("as-nimet");
  if (!juuri) return;
  juuri.innerHTML = "";
  const nimet = (lista && lista.length) ? lista.slice() : lueNimet();
  while (nimet.length < nimetRaja()) nimet.push("");
  nimet.slice(0, nimetRaja()).forEach(function (nimi, i) {
    const rivi = document.createElement("div");
    rivi.className = "nimi-rivi";
    rivi.dataset.index = String(i);

    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "as-nimi-slot";
    inp.maxLength = nimiRaja();
    inp.value = nimi || "";
    inp.setAttribute("aria-label", "Nimimerkki " + (i + 1));
    inp.placeholder = "Paikka " + (i + 1);

    const ylos = document.createElement("button");
    ylos.type = "button";
    ylos.className = "nappi-pieni";
    ylos.textContent = "Ylös";
    ylos.dataset.act = "ylos";

    const alas = document.createElement("button");
    alas.type = "button";
    alas.className = "nappi-pieni";
    alas.textContent = "Alas";
    alas.dataset.act = "alas";

    const poista = document.createElement("button");
    poista.type = "button";
    poista.className = "nappi-pieni";
    poista.textContent = "Poista";
    poista.dataset.act = "poista";

    rivi.appendChild(inp);
    rivi.appendChild(ylos);
    rivi.appendChild(alas);
    rivi.appendChild(poista);
    juuri.appendChild(rivi);
  });
}

function piirraNimiSirut() {
  const juuri = document.getElementById("nimi-sirut");
  if (!juuri) return;
  juuri.innerHTML = "";
  const nyky = siistiNimi((document.getElementById("nimimerkki") || {}).value);
  const namet = lueNimet().filter(function (x) { return x; });
  if (!namet.length) {
    juuri.classList.add("piilossa");
    return;
  }
  juuri.classList.remove("piilossa");
  namet.forEach(function (nimi) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "nimi-siru" + (nimi === nyky ? " valittu" : "");
    b.textContent = nimi;
    b.addEventListener("click", function () {
      const kentta = document.getElementById("nimimerkki");
      if (kentta) kentta.value = nimi;
      const as = lataaAsetukset();
      as.playerName = nimi;
      tallennaAsetukset(as);
      piirraNimiSirut();
    });
    juuri.appendChild(b);
  });
}

function taytaAsetuksetLomake(a) {
  document.getElementById("as-endOnMiss").checked = a.endOnMiss;
  document.getElementById("as-maxQuestions").value = String(a.maxQuestions);
  taytaAikaValinnat(document.getElementById("as-aika-sekunnit"), a.lastTimedSeconds || 15);
  const ilman = document.querySelector('#nakyma-asetukset input[name="as-aika-tila"][value="ilman"]');
  const kanssa = document.querySelector('#nakyma-asetukset input[name="as-aika-tila"][value="aikaraja"]');
  if (a.timePerQuestionSec > 0) {
    kanssa.checked = true;
    document.getElementById("as-aika-sekunnit").value = String(a.timePerQuestionSec);
  } else {
    ilman.checked = true;
  }
  document.getElementById("as-aika-sekunnit").disabled = a.timePerQuestionSec <= 0;
  document.querySelectorAll('#nakyma-asetukset input[name="as-fontti"]').forEach(function (r) {
    r.checked = r.value === a.fontScale;
  });
  const kat = document.getElementById("as-kategoriat");
  kat.innerHTML = "";
  KATEGORIAT.forEach(function (k, i) {
    const id = "as-kat-" + i;
    const lab = document.createElement("label");
    lab.className = "rivi-valinta";
    const maara = (typeof window !== "undefined" && window.TT_MAARAT && window.TT_MAARAT[k] != null)
      ? ' <small class="kat-maara">' + window.TT_MAARAT[k] + "</small>" : "";
    lab.innerHTML = '<input type="checkbox" id="' + id + '"' + (a.categories[k] ? " checked" : "") + "> <span>" + k + maara + "</span>";
    kat.appendChild(lab);
  });
  document.getElementById("as-poista2").checked = a.lifelines.fiftyFifty;
  document.getElementById("as-vihje").checked = a.lifelines.hint;
  document.getElementById("as-ohita").checked = a.lifelines.skip;
  document.getElementById("as-aanet").checked = a.sound;
  document.getElementById("as-jaa").checked = a.allowCashOut;
  document.getElementById("as-nimi").value = a.playerName || "";
  taytaNimimerkitLomake(lueNimet());
  paivitaOmatMaara();
}

function paivitaOmatMaara() {
  const el = document.getElementById("as-omat-maara");
  if (el) el.textContent = "Omia kysymyksiä tässä selaimessa: " + lueOmatKysymykset().length;
}

function sidoOmatVientiTuonti() {
  const vie = document.getElementById("as-omat-vie");
  const tuo = document.getElementById("as-omat-tuo");
  const viesti = document.getElementById("as-omat-viesti");
  const kerro = function (t) { if (viesti) viesti.textContent = t; };
  if (vie && !vie.dataset.sidottu) {
    vie.dataset.sidottu = "1";
    vie.addEventListener("click", function () {
      const n = lueOmatKysymykset().length;
      if (!n) { kerro("Omia kysymyksiä ei vielä ole. Lisää niitä editorissa."); return; }
      vieOmatKysymykset();
      kerro("Ladattiin " + n + " omaa kysymystä tiedostoon " + omatTiedostonimi() + ".");
    });
  }
  if (tuo && !tuo.dataset.sidottu) {
    tuo.dataset.sidottu = "1";
    tuo.addEventListener("change", function () {
      const f = tuo.files && tuo.files[0];
      if (!f) return;
      const lukija = new FileReader();
      lukija.onload = function () {
        try {
          const r = tuoOmatTekstista(lukija.result);
          kerro("Tuotiin " + r.tuotu + " kysymystä. Omia nyt yhteensä " + r.yhteensa + ". Sama id korvaa vanhan.");
          paivitaOmatMaara();
          if (typeof window.ttOmatMuuttuivat === "function") window.ttOmatMuuttuivat();
        } catch (e) {
          kerro("Tiedoston luku epäonnistui. Valitse Tietotuokiosta viety JSON-tiedosto.");
        }
        tuo.value = "";
      };
      lukija.readAsText(f, "utf-8");
    });
  }
}

function sidoAsetuksetLomake() {
  sidoOmatVientiTuonti();
  document.querySelectorAll('#nakyma-asetukset input[name="as-aika-tila"]').forEach(function (inp) {
    inp.addEventListener("change", function () {
      document.getElementById("as-aika-sekunnit").disabled = inp.value !== "aikaraja" &&
        !document.querySelector('#nakyma-asetukset input[name="as-aika-tila"][value="aikaraja"]').checked;
      const kanssa = document.querySelector('#nakyma-asetukset input[name="as-aika-tila"][value="aikaraja"]');
      document.getElementById("as-aika-sekunnit").disabled = !(kanssa && kanssa.checked);
    });
  });
  const nimetJuuri = document.getElementById("as-nimet");
  if (nimetJuuri && !nimetJuuri.dataset.sidottu) {
    nimetJuuri.dataset.sidottu = "1";
    nimetJuuri.addEventListener("click", function (ev) {
      const nappi = ev.target.closest("button[data-act]");
      if (!nappi) return;
      const rivi = nappi.closest(".nimi-rivi");
      if (!rivi) return;
      const lista = lueNimetLomakkeesta();
      const i = parseInt(rivi.dataset.index, 10);
      const act = nappi.dataset.act;
      if (act === "poista") {
        lista[i] = "";
      } else if (act === "ylos" && i > 0) {
        const t = lista[i - 1];
        lista[i - 1] = lista[i];
        lista[i] = t;
      } else if (act === "alas" && i < lista.length - 1) {
        const t = lista[i + 1];
        lista[i + 1] = lista[i];
        lista[i] = t;
      }
      taytaNimimerkitLomake(lista);
    });
  }
  const lisaa = document.getElementById("as-nimi-lisaa");
  if (lisaa && !lisaa.dataset.sidottu) {
    lisaa.dataset.sidottu = "1";
    lisaa.addEventListener("click", function () {
      const lista = lueNimetLomakkeesta();
      const tyhja = lista.findIndex(function (x) { return !x; });
      if (tyhja === -1) {
        window.alert("Kaikki viisi paikkaa ovat täynnä. Poista jokin nimimerkki ensin.");
        return;
      }
      const uusi = window.prompt("Uusi nimimerkki (enintään " + nimiRaja() + " merkkiä):", "");
      if (uusi == null) return;
      const n = siistiNimi(uusi);
      if (!n) return;
      lista[tyhja] = n;
      taytaNimimerkitLomake(lista);
    });
  }
}
