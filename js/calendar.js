// Month calendar (replaces calendar2.cgi): ?year=&month= (Julian by default; &style=gregorian for a
// civil month). Fast days are shaded, Sundays red, great feasts marked; each day links to the menologion.
import { today } from './day.js';
import { monthTitle, renderMonth } from './month.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const gregorian = q.get('style') === 'gregorian' || q.get('style') === '1'; // old form: 1 = Gregorian
const now = today(), civilNow = now.toGregorian();
const year = +q.get('year') || (gregorian ? civilNow.year : now.year);
const month = Math.min(12, Math.max(1, +q.get('month') || (gregorian ? civilNow.month : now.month)));

const link = (y, m) => `calendar.html?year=${y}&month=${m}` + (gregorian ? '&style=gregorian' : '');
$('prev').href = month === 1 ? link(year - 1, 12) : link(year, month - 1);
$('next').href = month === 12 ? link(year + 1, 1) : link(year, month + 1);
$('year').value = year;
$('month').value = month;
$('style').value = gregorian ? 'gregorian' : 'julian';

async function render() {
    const months = new Intl.DateTimeFormat(document.documentElement.lang || 'en', { month: 'long', timeZone: 'UTC' });
    for (const o of $('month').options) o.textContent = months.format(Date.UTC(2001, o.value - 1, 15));
    $('title').textContent = monthTitle(year, month);
    await renderMonth($('days'), { year, month, gregorian, selected: now });
}

document.addEventListener('ponomar:lang', () => render().catch(console.error));
render().catch(e => { $('title').textContent = '—'; console.error(e); });
