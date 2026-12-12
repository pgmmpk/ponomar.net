/* Ponomar: English / Russian interface switch.
   Pages carry both languages (.l10n[lang=en] / .l10n[lang=ru]); CSS shows the one named in
   <html data-ui>. The choice is stored under the same localStorage key as the Library of
   Liturgical Texts ("maktabah"), so it follows the reader between the two.
   Each page also sets data-ui in a tiny inline script in <head> to avoid a flash on load.
   Optional: <html data-title-en="…" data-title-ru="…"> sets the window title per language. */
(function () {
  var html = document.documentElement;

  function lang() { return html.getAttribute("data-ui") === "ru" ? "ru" : "en"; }

  function apply() {
    var l = lang(), btns = document.querySelectorAll("[data-set-lang]"), i;
    for (i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", String(btns[i].getAttribute("data-set-lang") === l));
    }
    var t = html.getAttribute("data-title-" + l);
    if (t) document.title = t;
    var f = document.querySelectorAll("input[name=lang]");
    for (i = 0; i < f.length; i++) f[i].value = l;
  }

  function setLang(l) {
    html.setAttribute("data-ui", l);
    html.lang = l;
    var s = {};
    try { s = JSON.parse(localStorage.getItem("maktabah")) || {}; } catch (e) {}
    s.lang = l;
    try { localStorage.setItem("maktabah", JSON.stringify(s)); } catch (e) {}
    apply();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-set-lang]");
    if (b) setLang(b.getAttribute("data-set-lang"));
  });

  window.ponomarLang = lang;
  apply();
})();
