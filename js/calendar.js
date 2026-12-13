// Month calendar (replaces calendar2.cgi): ?year=&month= (Julian by default; &style=gregorian for a
// civil month). Fast days are shaded, Sundays red, great feasts marked; each day links to the menologion.
import { compute, dataLang, load, today } from './day.js';
import { JDate } from './ponomar/index.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const gregorian = q.get('style') === 'gregorian' || q.get('style') === '1'; // old form: 1 = Gregorian
const now = today(), civilNow = now.toGregorian();
const year = +q.get('year') || (gregorian ? civilNow.year : now.year);
const month = Math.min(12, Math.max(1, +q.get('month') || (gregorian ? civilNow.month : now.month)));

// the days of the month, as Julian dates
const first = gregorian ? JDate.fromGregorian({ year, month, day: 1 }) : new JDate({ year, month, day: 1 });
const days = [];
for (let d = first; (gregorian ? d.toGregorian().month : d.month) === month; d = d.add(1)) days.push(d);

const link = (y, m) => `calendar.html?year=${y}&month=${m}` + (gregorian ? '&style=gregorian' : '');
$('prev').href = month === 1 ? link(year - 1, 12) : link(year, month - 1);
$('next').href = month === 12 ? link(year + 1, 1) : link(year, month + 1);
$('year').value = year;
$('month').value = month;
$('style').value = gregorian ? 'gregorian' : 'julian';

async function render() {
    const lang = dataLang(), ui = document.documentElement.lang || 'en';
    const months = new Intl.DateTimeFormat(ui, { month: 'long', timeZone: 'UTC' });
    const weekdays = new Intl.DateTimeFormat(ui, { weekday: 'short', timeZone: 'UTC' });
    for (const o of $('month').options) o.textContent = months.format(Date.UTC(2001, o.value - 1, 15));
    $('title').textContent = `${months.format(Date.UTC(2001, month - 1, 15))} ${year}`;
    // Sunday first, as on the old site (Jan 7, 2001 was a Sunday)
    $('head').innerHTML = [...Array(7)].map((_, i) => `<th scope="col">${weekdays.format(Date.UTC(2001, 0, 7 + i))}</th>`).join('');

    const ctx = await load(lang);
    const ps = await Promise.all(days.map(d => compute(ctx, d)));
    if (lang !== dataLang()) return; // switched meanwhile
    const cells = [...Array(days[0].dayOfWeek)].map(() => '<td></td>');
    days.forEach((d, i) => {
        const p = ps[i];
        const top = p.saints.reduce((a, s) => (Number(s.type) || 0) > (Number(a.type) || 0) ? s : a);
        const fast = p.fastingCode !== '1111111';
        const cls = [fast && 'fast', d.dayOfWeek === 0 && 'sun', p.dayRank >= 7 && 'feast'].filter(Boolean).join(' ');
        const other = gregorian ? `${d.day}` : `${d.toGregorian().day}`;
        const title = (top.name?.Nominative ?? '').replace(/<[^>]+>/g, '').replace(/"/g, '&quot;');
        cells.push(`<td class="${cls}"><a href="menologion.html?year=${d.year}&month=${d.month}&day=${d.day}" title="${title}">` +
            `${gregorian ? d.toGregorian().day : d.day}<small>${other}</small></a></td>`);
    });
    while (cells.length % 7) cells.push('<td></td>');
    $('days').innerHTML = cells.map((c, i) => (i % 7 ? '' : '<tr>') + c + (i % 7 === 6 ? '</tr>' : '')).join('');
}

document.addEventListener('ponomar:lang', () => render().catch(console.error));
render().catch(e => { $('title').textContent = '—'; console.error(e); });
