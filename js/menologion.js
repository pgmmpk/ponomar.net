// Menologion page: one day, computed in the browser. Accepts the old menologion.cgi parameters:
// ?year=&month=&day= (Julian calendar) or ?tmshft=<hours from now>; no parameters = today.
// Moving to another day (links on the page, the month calendar, the date picker) happens in place:
// the address changes (history), the page is not reloaded.
import { dataLang, describe, load, today } from './day.js';
import { JDate } from './ponomar/index.js';
import { monthTitle, renderMonth } from './month.js';

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const link = d => `menologion.html?year=${d.year}&month=${d.month}&day=${d.day}`;

/** The date a menologion address asks for. */
function dateOf(search) {
    const q = new URLSearchParams(search);
    return q.has('year') && q.has('month') && q.has('day')
        ? new JDate({ year: +q.get('year'), month: +q.get('month'), day: +q.get('day') })
        : today(Math.floor((+q.get('tmshft') || 0) / 24));
}

let date = dateOf(location.search);
let cal = { year: date.year, month: date.month }; // the month shown beside the day

/** Same date in another year (Julian Feb 29 → Feb 28). */
const sameDate = (d, years) => new JDate({ year: d.year + years, month: d.month, day: d.month === 2 && d.day === 29 ? 28 : d.day });

function sun() {
    let loc = null;
    try { loc = JSON.parse(localStorage.getItem('ponomar-location')); } catch {}
    if (!loc) return;
    const civil = date.toGregorian();
    const tzoffset = -new Date(civil.year, civil.month - 1, civil.day, 12).getTimezoneOffset() / 60;
    $('sun').textContent = date.getSunriseSunset(loc.lon, loc.lat, { tzoffset }).join(' / ');
}

async function render() {
    const [lang, shown] = [dataLang(), date];
    const d = await describe(await load(lang), shown);
    if (lang !== dataLang() || shown !== date) return; // switched meanwhile
    $('date').innerHTML = d.date;
    $('civil').innerHTML = d.civil;
    $('cycle').innerHTML = d.cycle;
    $('fasting').innerHTML = d.fasting;
    $('saints').innerHTML = d.saints.map(s => `<li>${s}</li>`).join('');
    $('readings').innerHTML = d.readings.map(g => `<dt>${g.label}</dt><dd>` +
        g.items.map(i => `${i.html} <span class="source">(${i.source})</span>`).join('; ') + '</dd>').join('');
}

async function renderCal() {
    $('cal-title').textContent = monthTitle(cal.year, cal.month);
    $('cal-link').href = `calendar.html?year=${cal.year}&month=${cal.month}`;
    await renderMonth($('cal'), { ...cal, selected: date });
}

/** Shows `d`: links, date picker, sunrise, the day, the calendar on its month. */
function show(d) {
    date = d;
    $('prev').href = link(d.add(-1));
    $('next').href = link(d.add(1));
    $('prev-year').href = link(sameDate(d, -1));
    $('next-year').href = link(sameDate(d, 1));
    const civil = d.toGregorian();
    $('pick').value = `${civil.year}-${pad(civil.month)}-${pad(civil.day)}`;
    sun();
    render().catch(e => { $('date').textContent = '—'; console.error(e); });
    cal = { year: d.year, month: d.month };
    renderCal().catch(console.error);
}

/** Goes to `d` in place, as a new history entry. */
function go(d) {
    if (d.jday === date.jday) return;
    history.pushState(null, '', link(d));
    show(d);
    window.scrollTo({ top: 0 });
}

// links to a day of the menologion (day navigation, calendar): in place
document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="menologion.html"]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab etc.: as usual
    e.preventDefault();
    go(dateOf(new URL(a.href).search));
});
window.addEventListener('popstate', () => show(dateOf(location.search)));
$('pick').addEventListener('change', e => {
    const [year, month, day] = e.target.value.split('-').map(Number);
    if (year) go(JDate.fromGregorian({ year, month, day }));
});
$('locate').addEventListener('click', () => navigator.geolocation?.getCurrentPosition(p => {
    localStorage.setItem('ponomar-location', JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude }));
    sun();
}, () => { $('sun').textContent = window.ponomarT?.('location-unavailable') ?? 'Location unavailable'; }));

// the calendar's arrows change its month, not the day
const step = n => {
    const m = cal.year * 12 + cal.month - 1 + n;
    cal = { year: Math.floor(m / 12), month: m % 12 + 1 };
    renderCal().catch(console.error);
};
$('cal-prev').addEventListener('click', () => step(-1));
$('cal-next').addEventListener('click', () => step(1));

// a language change re-renders (the day on data-ui, the calendar once the wording is in)
new MutationObserver(() => render().catch(console.error)).observe(document.documentElement, { attributeFilter: ['data-ui'] });
document.addEventListener('ponomar:lang', () => renderCal().catch(console.error));

show(date);
