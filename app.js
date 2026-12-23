/* Tronzard's List
   Words live in words-a1.js and words-a2.js (one per line).
   Word fields: t type, a article, w word, p plural, e English, s synonyms, o opposites,
   x example, y example in English; verbs: c present tense (ich du er wir ihr sie),
   h hat/ist, q Partizip II, i irregular, n note; adjectives: k [Komparativ, Superlativ]. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function letterOf(s) {
    var c = s.charAt(0).toUpperCase();
    return { Ä: "A", Ö: "O", Ü: "U" }[c] || c;
  }
  var sortKey = function (w) { return w.w.replace(/^sich\s+/, ""); }; // "sich freuen" files under F
  var label = function (w) { return (w.a ? w.a + " " : "") + w.w; };
  var german = function (w) {
    return (w.a ? '<span class="art-' + w.a + '">' + w.a + "</span> " : "") + esc(w.w);
  };

  // ---------- words ----------
  var ALL = [], find = {};
  ["a1", "a2"].forEach(function (lv) {
    WORDS[lv].forEach(function (w) {
      w.level = lv;
      w.key = w.t + ":" + label(w);
      w.i_ = ALL.push(w) - 1;
      w.hay = [label(w), w.p, w.e, w.q].join(" ").toLowerCase();
      find[label(w)] = find[label(w)] || w;
    });
  });
  var coll = new Intl.Collator("de");
  var OTHER = function (w) { return !/^(noun|verb|adjective)$/.test(w.t); };
  var PAGES = {
    all: { unit: "words", title: "words", test: function () { return true; }, lead: "Click any word to open its card with the translation, an example sentence, synonyms and opposites." },
    nouns: { unit: "nouns", title: "nouns", test: function (w) { return w.t === "noun"; }, lead: "Blue is der, red is die, green is das. Click a noun for its plural, an example sentence, synonyms and opposites." },
    verbs: { unit: "verbs", title: "verbs", test: function (w) { return w.t === "verb"; }, lead: "Click a verb for its present tense, its Perfekt form, an example sentence, synonyms and opposites." },
    adjectives: { unit: "adjectives", title: "adjectives", test: function (w) { return w.t === "adjective"; }, lead: "Click an adjective for its comparison forms, an example sentence, synonyms and opposites." },
    other: { unit: "words", title: "small words and phrases", test: OTHER, lead: "Adverbs, prepositions, connectors, pronouns, question words and everyday phrases." },
    mine: { unit: "words", title: "words I know", mine: true, test: function (w) { return !!known[w.key]; }, lead: "The words you ticked. The German is hidden here: say the word, then click to check it." },
  };
  var level, page, known = store.get("wk-known", {}), hideKnown = false, hideDe = false;

  function sub(w) {
    if (w.t === "noun") return w.p ? "Plural: " + esc(w.p) : "No plural";
    if (w.t === "verb") return esc(w.h + " " + w.q);
    if (w.t === "adjective") return w.k ? esc(w.k.join(", ")) : "";
    return w.t.charAt(0).toUpperCase() + w.t.slice(1);
  }
  function entry(w) {
    var on = !!known[w.key];
    return '<div class="w" data-i="' + w.i_ + '"><div><button class="open" type="button" lang="de" aria-haspopup="dialog">' + german(w) +
      '</button><span class="sub">' + sub(w) + '</span></div><span class="en">' + esc(w.e) + '</span><span class="kind">' + esc(w.t) +
      '</span><button class="know" type="button" aria-pressed="' + on + '" aria-label="I know ' + esc(label(w)) + '" title="I know this word">✓</button>' +
      '<p class="ex" lang="de">' + esc(w.x) + "</p></div>";
  }
  function renderWords(list) {
    var groups = {}, html = "", nav = "";
    list.forEach(function (w) { var L = letterOf(sortKey(w)); (groups[L] = groups[L] || []).push(w); });
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(function (L) {
      if (!groups[L]) { nav += '<span class="letter">' + L + "</span>"; return; }
      nav += '<a class="letter" href="#letter-' + L.toLowerCase() + '">' + L + "</a>";
      html += '<section class="group" id="letter-' + L.toLowerCase() + '"><h2 class="letter-head">' + L +
        '</h2><div class="items">' + groups[L].map(entry).join("") + "</div></section>";
    });
    return { html: html, nav: nav };
  }

  // ---------- level and tab ----------
  function show(lv, pg) {
    if (pg !== page) showMine = false;
    level = lv; page = pg;
    var P = PAGES[pg], L = lv.toUpperCase();
    store.set("wk-level", lv);
    document.body.classList.toggle("page-mine", !!P.mine);
    paintDe();
    $("level-tag").textContent = L;
    $("title").textContent = "German " + L + " " + P.title;
    $("lead").textContent = P.lead;
    $("q").value = "";
    $("q").placeholder = "Search " + L + " " + P.unit;
    draw();
    document.querySelectorAll(".levels a").forEach(function (a) { mark(a, a.dataset.level === lv, "true", a.dataset.level + "-" + pg); });
    document.querySelectorAll(".nav-links a").forEach(function (a) { mark(a, a.dataset.page === pg, "page", lv + "-" + a.dataset.page); });
    $("brand").href = "#" + lv + "-all";
    window.scrollTo(0, 0);
    filter();
  }
  function draw() {
    var P = PAGES[page], list = WORDS[level].filter(P.test).sort(function (a, b) { return coll.compare(sortKey(a), sortKey(b)); });
    var out = renderWords(list);
    $("count").textContent = list.length;
    $("unit").textContent = list.length === 1 ? P.unit.replace(/s$/, "") : P.unit;
    $("jump").innerHTML = out.nav;
    $("words").innerHTML = out.html;
  }
  // after ticking or unticking: My words is drawn again, other tabs only refilter
  function refresh() {
    if (PAGES[page].mine) draw();
    filter();
  }
  // German is always hidden in My words until switched off there; other tabs remember their own switch
  var showMine = false;
  function paintDe() {
    var on = PAGES[page].mine ? !showMine : hideDe;
    document.body.classList.toggle("hide-de", on);
    $("hide-de").setAttribute("aria-pressed", on);
  }
  function mark(a, on, cur, href) {
    a.href = "#" + href;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", cur); else a.removeAttribute("aria-current");
  }
  function route() {
    var m = location.hash.match(/^#(a1|a2)(?:-([a-z]+))?$/);
    if (m && (!m[2] || PAGES[m[2]])) show(m[1], m[2] || "all");
    else if (!page) show(store.get("wk-level", "a1") === "a2" ? "a2" : "a1", "all");
  }
  window.addEventListener("hashchange", function () { if (pop.open) pop.close(); route(); });

  // ---------- search and "words I know" ----------
  function filter() {
    var mine = PAGES[page].mine, q = $("q").value.trim().toLowerCase(), any = false, all = 0, got = 0;
    document.querySelectorAll("#words .group").forEach(function (g) {
      var has = false;
      g.querySelectorAll(".w").forEach(function (el) {
        var w = ALL[el.dataset.i], k = !!known[w.key];
        all++; if (k) got++;
        var on = (!q || w.hay.indexOf(q) >= 0) && !(hideKnown && k && !mine);
        el.classList.toggle("hidden", !on);
        has = has || on;
      });
      g.classList.toggle("hidden", !has);
      any = any || has;
    });
    $("empty").classList.toggle("hidden", any);
    $("empty").textContent = mine && !all ? "No " + level.toUpperCase() + " words here yet. Tick the circle next to a word in another tab and it appears here."
      : mine ? "No words match. Try another search." : "No words match. Try another search, or show the words you know again.";
    $("progress").textContent = got + " of " + all + " known";
  }
  $("q").addEventListener("input", filter);
  $("hide-de").addEventListener("click", function () {
    if (PAGES[page].mine) showMine = !showMine; else hideDe = !hideDe;
    paintDe();
  });
  $("hide-en").addEventListener("click", function () {
    this.setAttribute("aria-pressed", document.body.classList.toggle("hide-en"));
  });
  $("hide-known").addEventListener("click", function () {
    hideKnown = !hideKnown; this.setAttribute("aria-pressed", hideKnown); filter();
  });
  function setKnown(w, on) {
    if (on) known[w.key] = 1; else delete known[w.key];
    store.set("wk-known", known);
    var b = document.querySelector('.w[data-i="' + w.i_ + '"] .know');
    if (b) b.setAttribute("aria-pressed", on);
  }

  // ---------- popup ----------
  var pop = $("pop"), cur = null, order = [];
  var PERSONS = ["ich", "du", "er/sie/es", "wir", "ihr", "sie/Sie"];
  var canSay = "speechSynthesis" in window;
  var SPEAKER = document.querySelector(".say").innerHTML;

  function chips(title, cls, arr) {
    if (!arr || !arr.length) return "";
    return "<div><h3>" + title + '</h3><div class="chips ' + cls + '" lang="de">' + arr.map(function (s) {
      var t = find[s];
      return t && t !== cur ? '<button type="button" data-go="' + t.i_ + '">' + esc(s) + "</button>" : "<span>" + esc(s) + "</span>";
    }).join("") + "</div></div>";
  }
  function fact(name, v) { return "<div><span>" + name + "</span>" + v + "</div>"; }
  function openWord(w) {
    cur = w;
    $("pop-tags").innerHTML = "<span>" + w.level.toUpperCase() + "</span><span>" + esc(w.t) + "</span>" +
      (w.i ? "<span>irregular</span>" : "") + (w.m ? "<span>modal</span>" : "");
    $("pop-word").innerHTML = german(w);
    $("pop-en").textContent = w.e;
    var h = '<div><h3>Example</h3><div class="said"><div><p lang="de">' + esc(w.x) + "</p><p>" + esc(w.y) + "</p></div>" +
      (canSay ? '<button class="round" type="button" data-say="example" aria-label="Listen to the example">' + SPEAKER + "</button>" : "") + "</div></div>";
    var c = chips("Synonyms", "syn", w.s) + chips("Opposites", "ant", w.o);
    if (c) h += '<div class="pair">' + c + "</div>";
    if (w.t === "noun") h += '<div class="facts" lang="de">' + fact("Singular", german(w)) + fact("Plural", w.p ? esc(w.p) : "–") + "</div>";
    if (w.c) {
      var forms = w.c.map(function (f, i) { return f ? "<div><span>" + PERSONS[i] + "</span> " + esc(f) + "</div>" : ""; }).join("");
      h += '<div><h3>Present tense</h3><div class="conj' + (w.c.every(Boolean) ? "" : " one") + '" lang="de">' + forms + "</div></div>" +
        "<div><h3>Perfekt</h3><div class=\"facts\" lang=\"de\"><div>" + esc(w.h + " " + w.q) + (w.n ? '<span lang="en">' + esc(w.n) + "</span>" : "") + "</div></div></div>";
    }
    if (w.k) h += '<div class="facts" lang="de">' + fact("Komparativ", esc(w.k[0])) + fact("Superlativ", esc(w.k[1])) + "</div>";
    $("pop-body").innerHTML = h;
    $("pop-body").scrollTop = 0;
    paintLearn();
    var at = order.indexOf(w.i_);
    $("prev").disabled = $("next").disabled = at < 0 || order.length < 2;
    if (!pop.open) { document.querySelector(".say").hidden = !canSay; pop.showModal(); $("pop-word").focus(); }
  }
  function paintLearn() {
    var on = !!known[cur.key];
    $("learn").setAttribute("aria-pressed", on);
    $("learn").textContent = on ? "✓ You know this word" : "I know this word";
  }
  function step(d) {
    var at = order.indexOf(cur.i_);
    if (at >= 0 && order.length > 1) openWord(ALL[order[(at + d + order.length) % order.length]]);
  }
  function say(text) {
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "de-DE"; u.rate = 0.9;
    var v = speechSynthesis.getVoices().filter(function (x) { return /^de/i.test(x.lang); })[0];
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  $("words").addEventListener("click", function (e) {
    var row = e.target.closest(".w");
    if (!row) return;
    var w = ALL[row.dataset.i];
    if (e.target.closest(".know")) {
      setKnown(w, !known[w.key]);
      refresh();
      return;
    }
    order = [].map.call(document.querySelectorAll("#words .group:not(.hidden) .w:not(.hidden)"), function (x) { return +x.dataset.i; });
    openWord(w);
  });
  pop.addEventListener("click", function (e) {
    if (e.target === pop) return pop.close(); // the backdrop
    var go = e.target.closest("[data-go]"), s = e.target.closest("[data-say]");
    if (go) { openWord(ALL[go.dataset.go]); $("pop-word").focus(); }
    if (s) say(s.dataset.say === "word" ? label(cur) : cur.x);
  });
  pop.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  });
  pop.addEventListener("close", function () {
    if (canSay) speechSynthesis.cancel();
    refresh();
    var b = document.querySelector('.w[data-i="' + cur.i_ + '"]:not(.hidden) .open');
    if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: "nearest" }); }
  });
  $("pop-close").addEventListener("click", function () { pop.close(); });
  $("prev").addEventListener("click", function () { step(-1); });
  $("next").addEventListener("click", function () { step(1); });
  $("learn").addEventListener("click", function () { setKnown(cur, !known[cur.key]); paintLearn(); });

  // ---------- list / cards ----------
  function setView(v) {
    document.body.classList.toggle("view-list", v !== "cards");
    document.body.classList.toggle("view-cards", v === "cards");
    document.querySelectorAll(".views button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.view === v); });
    store.set("wk-view", v);
  }
  document.querySelectorAll(".views button").forEach(function (b) {
    b.addEventListener("click", function () { setView(b.dataset.view); });
  });
  setView(store.get("wk-view", "list") === "cards" ? "cards" : "list");

  // ---------- jump links (offset for the sticky bar) ----------
  $("jump").addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (!a) return;
    e.preventDefault();
    var t = $(a.getAttribute("href").slice(1));
    if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - $("bar").offsetHeight - 8 });
  });

  // ---------- colour theme ----------
  var tBtn = $("theme-btn"), tMenu = $("theme-menu"), tItems = [].slice.call(tMenu.querySelectorAll("button"));
  function applyTheme(t) {
    root.setAttribute("data-palette", t);
    tItems.forEach(function (b) { b.setAttribute("aria-checked", b.dataset.palette === t); });
  }
  function auto() {
    if (store.get("wk-theme", null)) return;
    var t = root.getAttribute("data-theme");
    applyTheme(t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "sky");
  }
  function openMenu(on) {
    tMenu.hidden = !on;
    tBtn.setAttribute("aria-expanded", on);
    if (on) (tMenu.querySelector('[aria-checked="true"]') || tItems[0]).focus();
  }
  applyTheme(root.getAttribute("data-palette") || "sky");
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", auto);
  new MutationObserver(auto).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  tBtn.addEventListener("click", function () { openMenu(tMenu.hidden); });
  tMenu.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    applyTheme(b.dataset.palette);
    store.set("wk-theme", b.dataset.palette);
    openMenu(false);
    tBtn.focus();
  });
  tMenu.addEventListener("keydown", function (e) {
    var i = tItems.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      tItems[(i + (e.key === "ArrowDown" ? 1 : -1) + tItems.length) % tItems.length].focus();
    } else if (e.key === "Tab") openMenu(false);
    else if (e.key === "Escape") { openMenu(false); tBtn.focus(); }
  });
  document.addEventListener("click", function (e) {
    if (!tMenu.hidden && !e.target.closest(".theme")) openMenu(false);
  });

  route();
})();
