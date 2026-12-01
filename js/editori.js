/**
 * Tietotuokio - editori
 * Omat kysymykset localStorage-avaimessa VARASTO.omat.
 */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }

  function uusiId() {
    return "oma-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function lueOikea() {
    var valittu = document.querySelector('input[name="ed-oikea"]:checked');
    var i = valittu ? parseInt(valittu.value, 10) : 0;
    if (i < 0 || i > 3) i = 0;
    return i;
  }

  function lueLomake() {
    return {
      id: ($("ed-id").value || "").trim() || uusiId(),
      category: $("ed-category").value || "Omat",
      question: ($("ed-question").value || "").trim(),
      options: [
        ($("ed-opt0").value || "").trim(),
        ($("ed-opt1").value || "").trim(),
        ($("ed-opt2").value || "").trim(),
        ($("ed-opt3").value || "").trim()
      ],
      correctIndex: lueOikea(),
      hint: ($("ed-hint").value || "").trim(),
      selitys: ($("ed-selitys").value || "").trim(),
      difficulty: Math.max(1, Math.min(3, parseInt($("ed-difficulty").value, 10) || 2))
    };
  }

  function tarkista(q) {
    if (!q.question) return "Kirjoita kysymys.";
    if (q.options.some(function (o) { return !o; })) return "Täytä kaikki neljä vaihtoehtoa.";
    if (q.correctIndex < 0 || q.correctIndex > 3) return "Valitse oikea vaihtoehto.";
    if (KATEGORIAT.indexOf(q.category) === -1) return "Valitse aihe listasta tai Omat.";
    return "";
  }

  function tyhjenna() {
    $("ed-id").value = "";
    $("lomake-otsikko").textContent = "Uusi kysymys";
    $("ed-question").value = "";
    $("ed-opt0").value = "";
    $("ed-opt1").value = "";
    $("ed-opt2").value = "";
    $("ed-opt3").value = "";
    $("ed-o0").checked = true;
    $("ed-hint").value = "";
    $("ed-selitys").value = "";
    $("ed-difficulty").value = "2";
    if (KATEGORIAT.indexOf("Omat") !== -1) $("ed-category").value = "Omat";
    $("ed-preview").classList.add("piilossa");
  }

  function taytaLomake(q) {
    $("ed-id").value = q.id || "";
    $("lomake-otsikko").textContent = "Muokkaa kysymystä";
    $("ed-category").value = KATEGORIAT.indexOf(q.category) !== -1 ? q.category : "Omat";
    $("ed-question").value = q.question || "";
    (q.options || []).forEach(function (o, i) {
      var el = $("ed-opt" + i);
      if (el) el.value = o;
    });
    var oi = typeof q.correctIndex === "number" ? q.correctIndex : 0;
    var radio = $("ed-o" + oi);
    if (radio) radio.checked = true;
    $("ed-hint").value = q.hint || "";
    $("ed-selitys").value = q.selitys || "";
    $("ed-difficulty").value = String(q.difficulty || 2);
    window.scrollTo({ top: $("lomake-otsikko").offsetTop - 12, behavior: "smooth" });
  }

  function naytaEsikatselu() {
    var q = lueLomake();
    var virhe = tarkista(q);
    var box = $("ed-preview");
    box.classList.remove("piilossa");
    $("ed-preview-kat").textContent = q.category || "Omat";
    $("ed-preview-q").textContent = q.question || "(ei kysymystä)";
    var w = $("ed-preview-opts");
    w.innerHTML = "";
    q.options.forEach(function (teksti, i) {
      var b = document.createElement("div");
      b.className = "vastaus" + (i === q.correctIndex ? " oikea" : "");
      b.textContent = (teksti || "(tyhjä)") + (i === q.correctIndex ? "  ✓" : "");
      w.appendChild(b);
    });
    $("ed-preview-hint").textContent = q.hint ? ("Vihje: " + q.hint) : "Ei vihjettä.";
    $("ed-preview-sel").textContent = q.selitys || "";
    if (virhe) {
      $("ed-preview-sel").textContent = virhe + (q.selitys ? " — " + q.selitys : "");
    }
  }

  function piirraLista() {
    var lista = lueOmatKysymykset();
    var juuri = $("editori-lista");
    juuri.innerHTML = "";
    $("lista-tyhja").classList.toggle("piilossa", lista.length > 0);
    lista.forEach(function (q) {
      var r = document.createElement("div");
      r.className = "editori-rivi";
      var teksti = document.createElement("div");
      teksti.innerHTML = "<strong></strong><span class=\"meta\"></span>";
      teksti.querySelector("strong").textContent = q.question || "(ei kysymystä)";
      teksti.querySelector(".meta").textContent = (q.category || "Omat") + " · " + (q.id || "");
      var muokkaa = document.createElement("button");
      muokkaa.type = "button";
      muokkaa.className = "nappi-pieni";
      muokkaa.textContent = "Muokkaa";
      muokkaa.addEventListener("click", function () { taytaLomake(q); });
      var poista = document.createElement("button");
      poista.type = "button";
      poista.className = "nappi-pieni";
      poista.textContent = "Poista";
      poista.addEventListener("click", function () {
        if (!window.confirm("Poistetaanko tämä kysymys pysyvästi tästä selaimesta?")) return;
        var jaljelle = lueOmatKysymykset().filter(function (x) { return x.id !== q.id; });
        tallennaOmatKysymykset(jaljelle);
        if ($("ed-id").value === q.id) tyhjenna();
        piirraLista();
      });
      r.appendChild(teksti);
      r.appendChild(muokkaa);
      r.appendChild(poista);
      juuri.appendChild(r);
    });
  }

  function tallennaNykyinen() {
    var q = lueLomake();
    var virhe = tarkista(q);
    if (virhe) {
      window.alert(virhe);
      return;
    }
    var lista = lueOmatKysymykset();
    var i = lista.findIndex(function (x) { return x.id === q.id; });
    if (i >= 0) lista[i] = q;
    else lista.push(q);
    if (!tallennaOmatKysymykset(lista)) {
      window.alert("Tallennus epäonnistui. Selaimen muisti voi olla täynnä.");
      return;
    }
    piirraLista();
    window.alert("Kysymys tallennettiin. Se tulee peliin, kun avaat etusivun uudestaan.");
  }

  function vieJson() {
    vieOmatKysymykset();
  }

  function tuoTiedosto(tiedosto) {
    var lukija = new FileReader();
    lukija.onload = function () {
      try {
        var r = tuoOmatTekstista(lukija.result);
        piirraLista();
        window.alert("Tuotiin " + r.tuotu + " kysymystä. Sama id korvaa vanhan.");
      } catch (e) {
        window.alert(e && e.message === "ei-kysymyksia" ? "Tiedostosta ei löytynyt kysymyksiä." : "JSON:n luku epäonnistui. Tarkista tiedosto.");
      }
    };
    lukija.readAsText(tiedosto, "utf-8");
  }

  function kaynnista() {
    kaytaFonttia((lataaAsetukset() || {}).fontScale || "suuri");
    var sel = $("ed-category");
    sel.innerHTML = "";
    KATEGORIAT.forEach(function (k) {
      var o = document.createElement("option");
      o.value = k;
      o.textContent = k;
      sel.appendChild(o);
    });
    sel.value = "Omat";
    $("ed-tallenna").addEventListener("click", tallennaNykyinen);
    $("ed-tyhjenna").addEventListener("click", tyhjenna);
    $("ed-esikatselu").addEventListener("click", naytaEsikatselu);
    $("ed-vie").addEventListener("click", vieJson);
    $("ed-tuo").addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (f) tuoTiedosto(f);
      ev.target.value = "";
    });
    piirraLista();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", kaynnista);
  } else {
    kaynnista();
  }
})();
