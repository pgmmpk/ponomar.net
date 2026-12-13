// Menologion page: one day, computed in the browser. Accepts the old menologion.cgi parameters:
// ?year=&month=&day= (Julian calendar) or ?tmshft=<hours from now>; no parameters = today.
import { dataLang, describe, load, today } from './day.js';
import { JDate } from './ponomar/index.js';
import { monthTitle, renderMonth } from './month.js';

const html = document.documentElement;
const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);

const date = q.has('year') && q.has('month') && q.has('day')
    ? new JDate({ year: +q.get('year'), month: +q.get('month'), day: +q.get('day') })
    : today(Math.floor((+q.get('tmshft') || 0) / 24));

const link = d => `menologion.html?year=${d.year}&month=${d.month}&day=${d.day}`;
$('prev').href = link(date.add(-1));
$('next').href = link(date.add(1));
if (date.month === 2 && date.day === 29) { // no Feb 29 in the neighbouring years: go to Feb 28
    $('prev-year').href = link(new JDate({ year: date.year - 1, month: 2, day: 28 }));
    $('next-year').href = link(new JDate({ year: date.year + 1, month: 2, day: 28 }));
} else {
    $('prev-year').href = link(new JDate({ year: date.year - 1, month: date.month, day: date.day }));
    $('next-year').href = link(new JDate({ year: date.year + 1, month: date.month, day: date.day }));
}

const civil = date.toGregorian();
const pad = n => String(n).padStart(2, '0');
$('pick').value = `${civil.year}-${pad(civil.month)}-${pad(civil.day)}`;
$('pick').addEventListener('change', e => {
    const [year, month, day] = e.target.value.split('-').map(Number);
    if (year) location.href = link(JDate.fromGregorian({ year, month, day }));
});

function sun() {
    let loc = null;
    try { loc = JSON.parse(localStorage.getItem('ponomar-location')); } catch {}
    if (!loc) return;
    const tzoffset = -new Date(civil.year, civil.month - 1, civil.day, 12).getTimezoneOffset() / 60;
    $('sun').textContent = date.getSunriseSunset(loc.lon, loc.lat, { tzoffset }).join(' / ');
}
$('locate').addEventListener('click', () => navigator.geolocation?.getCurrentPosition(p => {
    localStorage.setItem('ponomar-location', JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude }));
    sun();
}));
sun();

async function render() {
    const lang = dataLang();
    const d = await describe(await load(lang), date);
    if (lang !== dataLang()) return; // switched meanwhile
    $('date').innerHTML = d.date;
    $('civil').innerHTML = d.civil;
    $('cycle').innerHTML = d.cycle;
    $('fasting').innerHTML = d.fasting;
    $('saints').innerHTML = d.saints.map(s => `<li>${s}</li>`).join('');
    $('readings').innerHTML = d.readings.map(g => `<dt>${g.label}</dt><dd>` +
        g.items.map(i => `${i.html} <span class="source">(${i.source})</span>`).join('; ') + '</dd>').join('');
}

// the month of this date beside it (Julian); its arrows change the month in place
let cal = { year: date.year, month: date.month };
async function renderCal() {
    $('cal-title').textContent = monthTitle(cal.year, cal.month);
    $('cal-link').href = `calendar.html?year=${cal.year}&month=${cal.month}`;
    await renderMonth($('cal'), { ...cal, selected: date });
}
const step = n => {
    const m = cal.year * 12 + cal.month - 1 + n;
    cal = { year: Math.floor(m / 12), month: m % 12 + 1 };
    renderCal().catch(console.error);
};
$('cal-prev').addEventListener('click', () => step(-1));
$('cal-next').addEventListener('click', () => step(1));
document.addEventListener('ponomar:lang', () => renderCal().catch(console.error));
renderCal().catch(console.error);

new MutationObserver(render).observe(html, { attributeFilter: ['data-ui'] });
render().catch(e => { $('date').textContent = '—'; console.error(e); });
