// Paschalion (replaces paschalion.cgi): ?start=&stop=&mode=calc|typicon|compare, at most 100 years;
// the comparison shows one calendar at a time, chosen in a dropdown (civil by default) and remembered.
import * as P from './ponomar/index.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const thisYear = new Date().getFullYear();
const mode = ['calc', 'typicon', 'compare'].includes(q.get('mode')) ? q.get('mode') : 'calc';
let julian = localStorage.getItem('ponomar-paschalion-cal') === 'julian';
const MIN = mode === 'compare' ? 1583 : 313, MAX = mode === 'compare' ? 3000 : 9999;
const clamp = y => Math.min(MAX, Math.max(MIN, y));
const start = clamp(+q.get('start') || thisYear), stop = clamp(Math.min(start + 100, +q.get('stop') || start + 9));

$('start').value = start;
$('stop').value = stop;
document.querySelector(`input[name=mode][value=${mode}]`).checked = true;
$('cal').value = julian ? 'julian' : 'civil';
$('cal').addEventListener('change', e => {
    julian = e.target.value === 'julian';
    localStorage.setItem('ponomar-paschalion-cal', e.target.value);
    render();
});

function render() {
    const ui = document.documentElement.lang || 'en';
    const t = k => window.ponomarT?.(k) ?? k; // English until the dictionary is in (it re-renders then)
    const md = new Intl.DateTimeFormat(ui, { month: 'long', day: 'numeric', timeZone: 'UTC' });
    const fmt = ({ year, month, day }) => md.format(Date.UTC(2001, month - 1, day)); // month and day names only
    const both = d => `${fmt(d)} <small>(${fmt(d.toGregorian())})</small>`;            // Julian (Gregorian)
    const one = d => fmt(julian ? d : d.toGregorian());                                  // the chosen calendar
    const time = jd => { const m = Math.floor(P.moment.hours(jd) * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

    const cols = {
        calc: ['year', 'anno-mundi', 'publican-and-pharisee', 'forgiveness-sunday', 'palm-sunday', 'pascha', 'ascension', 'pentecost', 'apostles-fast'],
        typicon: ['year', 'anno-mundi', 'indiction', 'solar-cycle', 'concurrent', 'lunar-cycle', 'foundation', 'epact', 'key-of-boundaries'],
        compare: ['year', 'vernal-equinox', 'full-moon', 'astronomical-easter', 'gregorian-easter', 'orthodox-easter', 'passover'],
    }[mode];
    const rows = [];
    for (let y = start; y <= stop; y++) {
        const pascha = P.getPascha(y);
        if (mode === 'calc') {
            const fast = new P.JDate({ year: y, month: 6, day: 29 }).daysSince(pascha.add(56));
            rows.push([y, y + 5508, ...[-70, -49, -7, 0, 39, 49].map(n => both(pascha.add(n))), fast > 0 ? `${fast}` : '—']);
        } else if (mode === 'typicon') {
            const p = P.paschalion(y);
            rows.push([y, y + 5508, p.indiction, p.solarCycle, p.concurrent, p.lunarCycle, p.foundation,
                `${p.epacta} <small>[<span lang="cop">${P.getCopticMonth(p.epacta)}</span>] (${fmt(P.getJulianEpacta(y))})</small>`,
                `<span class="cu">${p.keyOfBoundaries}</span> <small>(${fmt(pascha)})</small>`]);
        } else {
            const a = P.getAstronomicalEaster(y);
            const moment = jd => `${one(P.moment.day(jd))}, ${time(jd)}`;
            rows.push([y, moment(a.equinox), moment(a.fullMoon), ...[a.easter, P.getGregorianEaster(y), pascha, P.getPassover(y)].map(one)]);
        }
    }
    $('result-title').textContent = `${t('paschalion')} ${start}–${stop}`;
    $('note').innerHTML = t(`note-${mode}`);
    $('calswitch').hidden = mode !== 'compare';
    $('result').innerHTML = `<thead><tr>${cols.map(c => `<th scope="col">${t(c)}</th>`).join('')}</tr></thead><tbody>` +
        rows.map(r => `<tr>${r.map((v, i) => i ? `<td>${v}</td>` : `<th scope="row">${v}</th>`).join('')}</tr>`).join('') + '</tbody>';
}

document.addEventListener('ponomar:lang', render);
render();
