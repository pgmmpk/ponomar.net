// A Julian month of the church calendar as a table, beside the menologion's day: fast days shaded,
// Sundays red, great feasts marked, the day's chief saint as a tooltip, civil dates small, each day
// linking to the menologion.
import { compute, dataLang, load } from './day.js';
import { JDate } from './ponomar/index.js';

/** Month names of the interface language in a month <select> (options valued 1–12). */
export function nameMonths(select) {
    const months = new Intl.DateTimeFormat(document.documentElement.lang || 'en', { month: 'long', timeZone: 'UTC' });
    for (const o of select.options) o.textContent = months.format(Date.UTC(2001, o.value - 1, 15));
}

/** Renders the month into `table` (a <table>); `selected` (a JDate) is highlighted. */
export async function renderMonth(table, { year, month, selected = null }) {
    const ui = document.documentElement.lang || 'en';
    const lang = dataLang();
    const first = new JDate({ year, month, day: 1 });
    const days = [];
    for (let d = first; d.month === month; d = d.add(1)) days.push(d);

    const ctx = await load(lang);
    const ps = await Promise.all(days.map(d => compute(ctx, d)));
    if (lang !== dataLang()) return; // switched meanwhile

    // Sunday first, as on the old site (Jan 7, 2001 was a Sunday)
    const weekdays = new Intl.DateTimeFormat(ui, { weekday: 'short', timeZone: 'UTC' });
    const head = [...Array(7)].map((_, i) => `<th scope="col">${weekdays.format(Date.UTC(2001, 0, 7 + i))}</th>`).join('');
    const cells = [...Array(days[0].dayOfWeek)].map(() => '<td></td>');
    days.forEach((d, i) => {
        const p = ps[i];
        const top = p.saints.reduce((a, s) => (Number(s.type) || 0) > (Number(a.type) || 0) ? s : a);
        const cls = [p.fastingCode !== '1111111' && 'fast', d.dayOfWeek === 0 && 'sun', p.dayRank >= 7 && 'feast',
            selected?.jday === d.jday && 'selected'].filter(Boolean).join(' ');
        const title = (top.name?.Nominative ?? '').replace(/<[^>]+>/g, '').replace(/"/g, '&quot;');
        cells.push(`<td class="${cls}"><a href="menologion.html?year=${d.year}&month=${d.month}&day=${d.day}" title="${title}"` +
            (selected?.jday === d.jday ? ' aria-current="date"' : '') + `>${d.day}<small>${d.toGregorian().day}</small></a></td>`);
    });
    while (cells.length % 7) cells.push('<td></td>');
    table.innerHTML = `<thead><tr>${head}</tr></thead><tbody>` +
        cells.map((c, i) => (i % 7 ? '' : '<tr>') + c + (i % 7 === 6 ? '</tr>' : '')).join('') + '</tbody>';
}
