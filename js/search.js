import { open } from './hayfind/search.js';

const $ = id => document.getElementById(id);
const t = (key, fallback) => window.ponomarT?.(key) ?? fallback;
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const ui = () => document.documentElement.dataset.ui ?? 'en';
const zh = () => ui() === 'zh-Hant' ? 'zh-Hant' : 'zh-Hans'; // one Chinese script at a time: they hold the same texts

const LANGUAGES = [['all'], ['ru', 'Русский'], ['cu', 'Церковнославянский'], ['en', 'English'], ['fr', 'Français'], ['el', 'Ελληνικά'], ['zh', '中文']];
const pageLang = language => language === 'cu' ? 'ru' : language;
const plain = h => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/^\s*…|…\s*$/g, ''); // only the snippet's cut marks: "forth…:" stays
const words = h => plain(h).split(/\s+/).filter(Boolean);
/** url#:~:text=prefix-,found,-suffix: "found" runs from the snippet's first marked word to its last, if close. */
export function fragment(url, snippet) {
    const first = snippet.indexOf('<mark>'), last = snippet.lastIndexOf('</mark>');
    if (first < 0) return url;
    const enc = s => encodeURIComponent(s).replace(/-/g, '%2D').replace(/,/g, '%2C');
    let found = words(snippet.slice(first, last));
    if (found.length > 8) found = words(snippet.slice(first, snippet.indexOf('</mark>')));
    const prefix = words(snippet.slice(0, first)).slice(-4), suffix = words(snippet.slice(found.length > 1 ? last : snippet.indexOf('</mark>'))).slice(0, 4);
    // the bare words as a fallback, should the context not match the page
    return url + '#:~:text=' + (prefix.length ? enc(prefix.join(' ')) + '-,' : '') + enc(found.join(' ')) + (suffix.length ? ',-' + enc(suffix.join(' ')) : '') + '&text=' + enc(found.join(' '));
}

const KINDS = {
    saints: {
        languageOf: group => group,
        link: (doc, language) => `lives.html?id=${doc.cid}&lang=${pageLang(language)}`,
    },
    bible: {
        languageOf: version => ({ 'cu/ru': 'ru', 'zh/Hans': 'zh-Hans', 'zh/Hant': 'zh-Hant' })[version.split('/bible/')[0]] ?? version.split('/')[0],
        link: (doc, language, marked) => `lectionary.html?version=${encodeURIComponent(doc.version)}&book=${doc.book}&chapter=${doc.chapter}` +
            (marked.includes('<mark>') ? `#v${doc.chapter}-${[...marked.split('<mark>')[0].matchAll(/\[(\d+)/g)].at(-1)?.[1] ?? 1}` : ''), // [n] starts verse n
    },
    library: { // the found word: the browser scrolls to it (a text fragment)
        languageOf: group => group,
        // a text fragment for the found words ("Let my prayer", a quoted phrase) with the words around them,
        // so the page scrolls to this occurrence, not to the first "Let" in the chapter
        link: (doc, language, snippet) => fragment(doc.url, snippet),
    },
};

const params = new URLSearchParams(location.search);
const remembered = (key, valid, fallback) => [params.get(key), localStorage.getItem(`ponomar-search-${key}`)].find(v => valid(v)) ?? fallback;
let kind = remembered('kind', v => v in KINDS, 'saints');
let language = remembered('in', v => LANGUAGES.some(([l]) => l === v), 'all');
$('q').value = params.get('q') ?? '';

const indexes = {};
const indexOf = k => indexes[k] ??= open(new URL(`search/${k}/`, location.href));
const matchesLanguage = (l, wanted) => wanted === 'all' ? l !== (zh() === 'zh-Hans' ? 'zh-Hant' : 'zh-Hans') : l === (wanted === 'zh' ? zh() : wanted);
const groupsFor = (ix, wanted) => ix.meta.groups.map(g => g.name).filter(g => matchesLanguage(KINDS[kind].languageOf(g), wanted));
const preferred = ix => groupsFor(ix, ui().startsWith('zh') ? 'zh' : ui()).concat(ui() === 'ru' ? groupsFor(ix, 'cu') : []);

function selectors(ix, counts = {}) {
    $('kind').innerHTML = Object.keys(KINDS).map(k => `<option value="${k}">${esc(t(k, k))}</option>`).join('');
    $('kind').value = kind;
    $('in').innerHTML = LANGUAGES.map(([l, label]) => {
        const n = ix ? groupsFor(ix, l).reduce((a, g) => a + (counts[g] ?? 0), 0) : 0;
        return `<option value="${l}">${esc(label ?? t('all-languages', 'All languages'))}${$('q').value.trim() ? ` (${n})` : ''}</option>`;
    }).join('');
    $('in').value = language;
    $('q').placeholder = t('search', 'Search') + '…';
}

let latest = 0;
async function run() {
    const query = $('q').value, ticket = ++latest;
    history.replaceState(null, '', '?' + new URLSearchParams({ ...(query && { q: query }), kind, ...(language !== 'all' && { in: language }) }));
    const ix = await indexOf(kind);
    const { total, hits, clauses, counts } = query.trim()
        ? await ix.search(query, { prefixLast: true, snippetFields: ['text'], groups: groupsFor(ix, language), prefer: preferred(ix) })
        : { total: 0, hits: [], counts: {} };
    if (ticket !== latest) return;
    selectors(ix, counts);
    $('status').textContent = !query.trim() ? '' : total ? `${t('found', 'Found')}: ${total}` : t('nothing-found', 'Nothing found.');
    $('hits').innerHTML = hits.map(({ doc, snippet, group }) => {
        const l = KINDS[kind].languageOf(group);
        const marked = kind === 'bible' ? ix.highlight(doc.text, clauses) : kind === 'library' ? snippet : '';
        return `<li lang="${l}"><a href="${KINDS[kind].link(doc, l, marked)}">${ix.highlight(doc.title, clauses)}</a>${doc.book ? ` <span class="book">${esc(doc.book)}</span>` : ''}
          ${snippet.includes('<mark>') ? `<p>${snippet}</p>` : ''}</li>`;
    }).join('');
}

const rerun = () => run().catch(console.error);
const remember = (key, value) => { localStorage.setItem(`ponomar-search-${key}`, value); rerun(); };
$('q').addEventListener('input', rerun);
$('kind').addEventListener('change', () => remember('kind', kind = $('kind').value));
$('in').addEventListener('change', () => remember('in', language = $('in').value));
document.addEventListener('ponomar:lang', rerun);
selectors();
rerun();
