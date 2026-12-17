// Lives of the saints: one saint, read in the browser with ponomar.js. Accepts the old
// lives.cgi parameter ?id=<CId>.
import { dataLang, iconOf, life, load, lowerFirst, today } from './day.js';

const $ = id => document.getElementById(id);
const cid = new URLSearchParams(location.search).get('id') ?? '';

const MISSPELT_BOOKS = { Sirachs: 'Sirach', Mat: 'Mt', Phil: 'Philip', Isiah: 'Isa', Isaiah: 'Isa' }; // in some lives' links
const TAGS = new Set(['P', 'BR', 'I', 'B', 'SUP', 'A', 'UL', 'OL', 'LI', 'H3']); // all the lives use

/** The old site's links: Bible (bible=Lk#1:31-33, also bibe= or bare Lk#2:25) to the lectionary,
 *  another saint (com=, comm=, commemoration=<CId>) to his life; null for anything else. */
function link(href) {
    const h = href.replace(/^\W+|\W+$/g, ''); // stray quotes and marks: »bible=…", ; bible=…
    const bible = h.match(/^(?:bibl?e=)?(\w+)(?:#(.*))?$/);
    if (bible && (h.includes('=') || h.includes('#'))) {
        const [, book, reading] = bible;
        return `lectionary.html?book=${MISSPELT_BOOKS[book] ?? book}` + (reading ? `&reading=${encodeURIComponent(reading)}` : '');
    }
    const saint = h.match(/^comm?(?:emoration)?=(\d+)$/);
    return saint ? `lives.html?id=${saint[1]}` : null;
}

/** The life text is HTML from the data repo: only the tags above, no attributes but our links. */
function clean(text) {
    if (!/<[a-z]/i.test(text)) return Object.assign(document.createElement('p'), { textContent: text }).outerHTML;
    const doc = new DOMParser().parseFromString(text, 'text/html');
    for (const e of doc.body.querySelectorAll('*')) {
        const href = e.tagName === 'A' && link(e.getAttribute('href') ?? '');
        if (!TAGS.has(e.tagName) || (e.tagName === 'A' && !href)) { e.replaceWith(...e.childNodes); continue; }
        for (const a of [...e.attributes]) e.removeAttribute(a.name);
        if (href) e.setAttribute('href', href);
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
