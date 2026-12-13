/* Ponomar: interface language (en, fr, ru, el, zh-Hans, zh-Hant).
   Elements with data-i18n="key" get their text from i18n/<lang>.json (English is in the HTML and
   in i18n/en.json, used when a key is missing). <html data-i18n-title="key"> sets the window title.
   A <select data-lang-select> switches language. The choice is stored under the same localStorage
   key as the Library of Liturgical Texts ("maktabah"). Each page picks the language in a tiny
   inline script in <head> (copy it from index.html) and hides text until it is translated.
   After each change the document gets a "ponomar:lang" event; window.ponomarLang() names the
   language and window.ponomarT(key) translates. */
(function () {
  var LANGS = ["en", "fr", "ru", "el", "zh-Hans", "zh-Hant"];
  var html = document.documentElement;
  var base = document.currentScript.src.replace(/js\/lang\.js.*$/, "");
  var dicts = {}, current = {};

  function lang() { var l = html.getAttribute("data-ui"); return LANGS.indexOf(l) >= 0 ? l : "en"; }

  function dict(l) {
    return dicts[l] = dicts[l] || fetch(base + "i18n/" + l + ".json").then(function (r) { return r.json(); });
  }

  function apply() {
    var l = lang();
    return Promise.all([dict("en"), dict(l)]).then(function (d) {
      if (l !== lang()) return; // changed meanwhile
      current = Object.assign({}, d[0], d[1]);
      var els = document.querySelectorAll("[data-i18n]"), i;
      for (i = 0; i < els.length; i++) {
        var t = current[els[i].getAttribute("data-i18n")];
        if (t !== undefined) els[i].innerHTML = t;
      }
      var title = current[html.getAttribute("data-i18n-title")];
      if (title) document.title = title;
      var sel = document.querySelectorAll("[data-lang-select]");
      for (i = 0; i < sel.length; i++) sel[i].value = l;
      var f = document.querySelectorAll("input[name=lang]");
      for (i = 0; i < f.length; i++) f[i].value = l;
      html.lang = l;
      html.removeAttribute("data-i18n-pending");
      document.dispatchEvent(new Event("ponomar:lang"));
    }).catch(function () { html.removeAttribute("data-i18n-pending"); });
  }

  function setLang(l) {
    if (LANGS.indexOf(l) < 0) return;
    html.setAttribute("data-ui", l);
    var s = {};
    try { s = JSON.parse(localStorage.getItem("maktabah")) || {}; } catch (e) {}
    s.lang = l;
    try { localStorage.setItem("maktabah", JSON.stringify(s)); } catch (e) {}
    // a ?lang= in the address would win over the saved choice on reload: drop it
    try {
      var u = new URL(location.href);
      if (u.searchParams.has("lang")) { u.searchParams.delete("lang"); history.replaceState(history.state, "", u); }
    } catch (e) {}
    apply();
  }

  document.addEventListener("change", function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute("data-lang-select")) setLang(e.target.value);
  });

  window.ponomarLang = lang;
  window.ponomarT = function (key) { return current[key]; };
  apply();
})();
