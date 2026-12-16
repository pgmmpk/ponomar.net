// Lives of the saints: one saint, read in the browser with ponomar.js. Accepts the old
// lives.cgi parameter ?id=<CId>.
import { dataLang, iconOf, life, load, lowerFirst, today } from './day.js';

const $ = id => document.getElementById(id);
const cid = new URLSearchParams(location.search).get('id') ?? '';

const MISSPELT_BOOKS = { Sirachs: 'Sirach', Mat: 'Mt', Phil: 'Philip', Isiah: 'Isa' }; // in some lives' links
/** The old site's Bible links (href="bible=Lk#1:31-33,2:21") as lectionary links. */
const bibleLink = href => href.trim().replace(/^bible=([^#]+)#?(.*)$/, (_, book, reading) =>
    `lectionary.html?book=${MISSPELT_BOOKS[book] ?? book}` + (reading ? `&reading=${encodeURIComponent(reading)}` : ''));

/** The life text is HTML from the data repo: drop anything that could run code; Bible links to the lectionary. */
function clean(text) {
    if (!/<[a-z]/i.test(text)) return Object.assign(document.createElement('p'), { textContent: text }).outerHTML;
    const doc = new DOMParser().parseFromString(text, 'text/html');
    doc.querySelectorAll('script, style, iframe, object, embed, form, link, meta').forEach(e => e.remove());
    for (const e of doc.body.querySelectorAll('*')) {
        for (const a of [...e.attributes]) {
            if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name);
            else if (a.name === 'href' && /^\s*bible=/.test(a.value)) a.value = bibleLink(a.value);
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
