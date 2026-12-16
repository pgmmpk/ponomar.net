// Lives of the saints: one saint, read in the browser with ponomar.js. Accepts the old
// lives.cgi parameter ?id=<CId>.
import { dataLang, iconOf, life, load, lowerFirst, today } from './day.js';

const $ = id => document.getElementById(id);
const cid = new URLSearchParams(location.search).get('id') ?? '';

/** The life text is HTML from the data repo: drop anything that could run code. */
function clean(text) {
    if (!/<[a-z]/i.test(text)) return Object.assign(document.createElement('p'), { textContent: text }).outerHTML;
    const doc = new DOMParser().parseFromString(text, 'text/html');
    doc.querySelectorAll('script, style, iframe, object, embed, form, link, meta').forEach(e => e.remove());
    for (const e of doc.body.querySelectorAll('*')) {
        for (const a of [...e.attributes]) {
            if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name);
        }
    }
    return doc.body.innerHTML;
}

async function render() {
    const lang = dataLang();
    const ctx = await load(lang);
    const s = /^\d+$/.test(cid) ? await life(ctx, cid, today()) : null;
    if (lang !== dataLang()) return; // switched meanwhile
    const t = k => window.ponomarT?.(k);
    const name = s?.name?.Nominative ?? t('saint-not-found') ?? 'Saint not found';
    $('name').textContent = name;
    document.title = `${name} — ${t('ponomar') ?? 'Ponomar'}`;
    $('source').hidden = !s?.life?.Copyright;
    $('copyright').textContent = s?.life?.Copyright ?? '';
    $('text').innerHTML = s?.life?.Text ? clean(s.life.Text) : '';
    const hymnLang = lang === 'cu/ru' ? 'cu' : lang.replace('/', '-'); // Russian has no hymns of its own: Church Slavonic's
    const title = h => h.Header ? `<h2 lang="${hymnLang}">${clean(h.Header).replace(/^<p>|<\/p>$/g, '')}</h2>`
        : `<h2>${t(h.kind) ?? h.kind}${ctx.t['tone' + h.Tone] ? ', ' + lowerFirst(ctx.t['tone' + h.Tone]) : ''}</h2>`;
    $('hymns').innerHTML = (s?.hymns ?? []).map(h => title(h) + `<div lang="${hymnLang}">${clean(h.Text)}</div>`).join('');
    $('missing').hidden = !s || !!s.life?.Text;
    const icon = s && iconOf(ctx, cid);
    $('icon').hidden = !icon;
    if (icon) {
        $('icon').querySelector('img').src = icon;
        $('more-icons').href = `icons.html?id=${cid}`;
    }
}

// "ponomar:lang" comes after each language change, once the wording (and window title) is in
document.addEventListener('ponomar:lang', () => render().catch(console.error));
render().catch(e => { $('name').textContent = '—'; console.error(e); });
