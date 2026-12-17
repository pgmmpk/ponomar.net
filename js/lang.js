/* Ponomar: interface language (en, fr, ru, el, zh-Hans, zh-Hant). Elements with data-i18n="key"
   (data-i18n-placeholder: their placeholder) get their text from i18n/<lang>.json (English is in the
   HTML and in i18n/en.json, used when a key is missing). <html data-i18n-title="key"> sets the window
   title. The header's radios name="site-lang" switch language, name="site-theme" the theme. The
   choice is stored under the same localStorage key as the Library of Liturgical Texts ("maktabah").
   Each page picks the language in a tiny inline script in <head> (copy it from index.html) and hides
   text until it is translated. After each change the document gets a "ponomar:lang" event;
   window.ponomarLang() names the language and window.ponomarT(key) translates. A classic script, not a
   module: it must run before the page modules, which use ponomarT. */
{
  const LANGS = ["en", "fr", "ru", "el", "zh-Hans", "zh-Hant"];
  const html = document.documentElement;
  const base = document.currentScript.src.replace(/js\/lang\.js.*$/, "");
  const dicts = {};
  let current = {};

  const lang = () => LANGS.includes(html.dataset.ui) ? html.dataset.ui : "en";
  const dict = l => dicts[l] ??= fetch(`${base}i18n/${l}.json`).then(r => r.json());

  async function apply() {
    const l = lang();
    try {
      const [en, own] = await Promise.all([dict("en"), dict(l)]);
      if (l !== lang()) return; // changed meanwhile
      current = { ...en, ...own };
      for (const el of document.querySelectorAll("[data-i18n]")) {
        const t = current[el.dataset.i18n];
        if (t !== undefined) el.innerHTML = t;
      }
      for (const el of document.querySelectorAll("[data-i18n-placeholder]")) el.placeholder = current[el.dataset.i18nPlaceholder] ?? el.placeholder;
      const title = current[html.dataset.i18nTitle];
      if (title) document.title = title;
      for (const el of document.querySelectorAll("input[name=lang]")) el.value = l;
      for (const el of document.querySelectorAll("input[name=site-lang]")) el.checked = el.value === l;
      html.lang = l;
      delete html.dataset.i18nPending;
      document.dispatchEvent(new Event("ponomar:lang"));
    } catch {
      delete html.dataset.i18nPending;
    }
  }

  function setLang(l) {
    if (!LANGS.includes(l)) return;
    html.dataset.ui = l;
    let s = {};
    try { s = JSON.parse(localStorage.getItem("maktabah")) ?? {}; } catch {}
    s.lang = l;
    try { localStorage.setItem("maktabah", JSON.stringify(s)); } catch {}
    // a ?lang= in the address would win over the saved choice on reload: drop it
    const u = new URL(location.href);
    if (u.searchParams.has("lang")) { u.searchParams.delete("lang"); history.replaceState(history.state, "", u); }
    apply();
  }

  // the theme (header menu, radios name="site-theme"): "" follows the device (css/home.css), else light, sepia or dark
  function setTheme(t) {
    let s = {};
    try { s = JSON.parse(localStorage.getItem("maktabah")) ?? {}; } catch {}
    if (t) s.theme = html.dataset.theme = t; else { delete s.theme; delete html.dataset.theme; }
    try { localStorage.setItem("maktabah", JSON.stringify(s)); } catch {}
  }
  const showTheme = () => { for (const el of document.querySelectorAll("input[name=site-theme]")) el.checked = el.value === (html.dataset.theme ?? ""); };
  showTheme();

  document.addEventListener("change", e => {
    if (e.target.matches?.("input[name=site-lang]")) setLang(e.target.value);
    if (e.target.matches?.("input[name=site-theme]")) setTheme(e.target.value);
    e.target.closest(".header-menu")?.hidePopover();
  });

  window.ponomarLang = lang;
  window.ponomarT = key => current[key];
  apply();
}
