// Paschalion (replaces paschalion.cgi): ?start=&stop=&mode=calc|typicon|compare[&cal=civil|julian], at most 100 years.
// The table follows the form as it changes, and the address follows the table (shareable);
// the comparison shows one calendar at a time, civil by default, remembered.
import { MODES, range, paschalion } from './paschalion-data.js';

const $ = id => document.getElementById(id);
const form = document.querySelector('.pform');
const q = new URLSearchParams(location.search);
// the years fitted to the mode's range and to at most 100 years; the year typed last (stop if byStop) stays
const fit = (start, stop, mode, byStop) => {
    const [lo, hi] = range(mode), clamp = y => Math.min(hi, Math.max(lo, y)), year = new Date().getFullYear();
    if (byStop) {
        stop = clamp(stop || year);
        return [clamp(start > 0 && start <= stop ? Math.max(stop - 100, start) : stop - 9), stop];
    }
    start = clamp(start || year);
    return [start, clamp(stop >= start ? Math.min(start + 100, stop) : start + 9)];
};
const animate = f => document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? document.startViewTransition(f) : f();

let mode = MODES.includes(q.get('mode')) ? q.get('mode') : 'calc';
let [start, stop] = fit(+q.get('start'), +q.get('stop'), mode);
let julian = (q.get('cal') ?? localStorage.getItem('ponomar-paschalion-cal')) === 'julian';

function render() {
    const ui = document.documentElement.lang || 'en';
    const t = k => window.ponomarT?.(k) ?? k; // English until the dictionary is in (it re-renders then)
    const md = new Intl.DateTimeFormat(ui, { month: 'long', day: 'numeric', timeZone: 'UTC' });
    const fmt = s => { const [, m, d] = s.slice(0, 10).split('-'); return md.format(Date.UTC(2001, m - 1, d)); }; // month and day only
    const day = v => mode === 'compare'
        ? (s => s.length > 10 ? `${fmt(s)}, ${s.slice(11)}` : fmt(s))(julian ? v.j : v.g)  // the chosen calendar
        : `${fmt(v.j)} <small>(${fmt(v.g)})</small>`;                                     // Julian (Gregorian)
    const cell = v => v === null ? '—' : typeof v !== 'object' ? v
        : v.j ? day(v)
        : v.coptic ? `${v.n} <small>[<span lang="cop">${v.coptic}</span>] (${fmt(v.date.j)})</small>`
        : `<span class="cu">${v.letter}</span> <small>(${fmt(v.pascha.j)})</small>`;
    const rows = paschalion(start, stop, mode), cols = Object.keys(rows[0]);
    $('result-title').textContent = `${t('paschalion')} ${start}–${stop}`;
    $('note').innerHTML = t(`note-${mode}`);
    $('calswitch').hidden = mode !== 'compare';
    $('result').innerHTML = `<thead><tr>${cols.map(c => `<th scope="col">${t(c)}</th>`).join('')}</tr></thead><tbody>` +
        rows.map(r => `<tr style="view-transition-name: y${r.year}"><th scope="row">${r.year}</th>${cols.slice(1).map(c => `<td>${cell(r[c])}</td>`).join('')}</tr>`).join('') +
        '</tbody>';
}

let shown;
function show(anim) {
    if (shown === (shown = [start, stop, mode, julian].join())) return;
    const [lo, hi] = range(mode);
    for (const el of [$('start'), $('stop')]) Object.assign(el, { min: lo, max: hi });
    const url = new URLSearchParams(location.search);
    Object.entries({ start, stop, mode }).forEach(([k, v]) => url.set(k, v));
    mode === 'compare' ? url.set('cal', julian ? 'julian' : 'civil') : url.delete('cal');
    history.replaceState(null, '', `?${url}`);
    anim ? animate(render) : render();
}

// while typing, a whole year in range shows at once (the other year follows); on change, any value is fitted
function update(field, typing, anim) {
    const m = form.mode.value, byStop = field === $('stop'), s = +$('start').value, e = +$('stop').value, [lo, hi] = range(m);
    if (typing && !((byStop ? e : s) >= lo && (byStop ? e : s) <= hi)) return;
    mode = m;
    [start, stop] = fit(s, e, mode, byStop);
    if (s !== start) $('start').value = start; // rewriting what is typed would move the caret
    if (e !== stop) $('stop').value = stop;
    show(anim);
}

let timer;
form.addEventListener('input', e => { clearTimeout(timer); timer = setTimeout(() => update(e.target, e.target.type !== 'radio', true), 200); });
// a year committed on blur shows at once: an animation starting then would swallow the click that blurred it
form.addEventListener('change', e => { clearTimeout(timer); update(e.target, false, e.target.type === 'radio'); });
form.addEventListener('submit', e => { e.preventDefault(); update(null, false); });
$('cal').addEventListener('change', e => {
    julian = e.target.value === 'julian';
    localStorage.setItem('ponomar-paschalion-cal', e.target.value);
    show(true);
});

$('start').value = start;
$('stop').value = stop;
form.querySelector(`input[name=mode][value=${mode}]`).checked = true;
$('cal').value = julian ? 'julian' : 'civil';
document.addEventListener('ponomar:lang', render);
show(false);
