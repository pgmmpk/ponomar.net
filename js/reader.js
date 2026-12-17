/* The library's reading settings (chapter pages): text size, typeface, theme, page numbers.
   Saved with the language in localStorage "maktabah"; scripts/library-page.html applies them
   before the first paint, this keeps the settings box and the page in step. */
{
  const d = document.documentElement, box = document.getElementById('reader-settings'), SIZE = 22;
  const load = () => { try { return JSON.parse(localStorage.getItem('maktabah')) ?? {}; } catch { return {}; } };
  const first = name => box.querySelector(`input[name="${name}"]`).value;
  function apply(s) {
    d.style.setProperty('--text-size', (s.size ?? SIZE) + 'px');
    for (const l of ['cu', 'en']) if (s['face-' + l]) d.style.setProperty(`--${l}-face`, `"${s['face-' + l]}"`);
    if (s.theme && s.theme !== 'light') d.dataset.theme = s.theme; else delete d.dataset.theme;
    d.dataset.pages = s.pages ?? 'shown';
    box.querySelector('output').textContent = s.size ?? SIZE;
    for (const i of box.querySelectorAll('input')) i.checked = i.value === (s[i.name] ?? first(i.name));
  }
  function save(change) {
    const s = { ...load(), ...change };
    try { localStorage.setItem('maktabah', JSON.stringify(s)); } catch {}
    apply(s);
  }
  box.addEventListener('change', e => save({ [e.target.name]: e.target.value }));
  box.addEventListener('click', e => {
    const step = +e.target.closest('[data-size]')?.dataset.size;
    if (step) save({ size: Math.max(14, Math.min(44, (load().size ?? SIZE) + step)) });
  });
  apply(load());
}
