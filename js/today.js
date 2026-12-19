// Fills the homepage "Today in the Church" box; its second button turns the card to tomorrow and back.
// Re-renders when the interface language changes.
import { dataLang, describe, load, today } from './day.js';

const html = document.documentElement;
const $ = id => document.getElementById(id);
let shift = 0; // days from today

const label = (el, key) => { el.dataset.i18n = key; el.textContent = window.ponomarT?.(key) ?? el.textContent; };

async function render() {
    const lang = dataLang();
    const shown = shift;
    const d = await describe(await load(lang), today(shown));
    if (lang !== dataLang() || shown !== shift) return; // switched meanwhile
    $('today-full').href = shown ? 'menologion.html?tmshft=24' : 'menologion.html';
    $('today-other').href = shown ? 'menologion.html' : 'menologion.html?tmshft=24';
    label($('today-full').firstElementChild, shown ? 'full-services-for-tomorrow' : 'full-services-for-today');
    label($('today-other').firstElementChild, shown ? 'today' : 'tomorrow');
    $('today-date').innerHTML = d.date;
    $('today-civil').innerHTML = d.civil;
    $('today-cycle').innerHTML = d.cycle;
    $('today-saints').innerHTML = d.saints.join('; ');
    $('today-fasting').innerHTML = d.fasting;
    $('today-readings').innerHTML = d.readings.find(g => g.type === 'liturgy')?.items.map(i => i.html).join('; ') ?? '';
    const icon = $('today-icon');
    icon.hidden = !d.icon;
    if (d.icon) icon.src = d.icon;
}

$('today-other').addEventListener('click', e => {
    e.preventDefault();
    shift = 1 - shift;
    render();
});
new MutationObserver(render).observe(html, { attributeFilter: ['data-ui'] });
render().catch(e => { $('today-date').textContent = '—'; console.error(e); });
