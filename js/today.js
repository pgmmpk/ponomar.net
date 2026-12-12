// Fills the homepage "Today in the Church" box; re-renders when the interface language changes.
import { describe, load, today } from './day.js';

const html = document.documentElement;
const $ = id => document.getElementById(id);

async function render() {
    const lang = html.getAttribute('data-ui') === 'ru' ? 'cu/ru' : 'en';
    const d = await describe(await load(lang), today());
    if (lang !== (html.getAttribute('data-ui') === 'ru' ? 'cu/ru' : 'en')) return; // switched meanwhile
    $('today-date').innerHTML = d.date;
    $('today-cycle').innerHTML = d.cycle;
    $('today-saints').innerHTML = d.saints.join('; ');
    $('today-fasting').innerHTML = d.fasting;
    $('today-readings').innerHTML = d.readings.find(g => g.type === 'liturgy')?.items.map(i => i.html).join('; ') ?? '';
    const icon = $('today-icon');
    icon.hidden = !d.icon;
    if (d.icon) icon.src = d.icon;
}

new MutationObserver(render).observe(html, { attributeFilter: ['data-ui'] });
render().catch(e => { $('today-date').textContent = '—'; console.error(e); });
