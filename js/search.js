import { open } from './hayfind/search.js';

const $ = id => document.getElementById(id);
const t = (key, fallback) => window.ponomarT?.(key) ?? fallback;
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const ui = () => document.documentElement.dataset.ui ?? 'en';
const zh = () => ui() === 'zh-Hant' ? 'zh-Hant' : 'zh-Hans'; // one Chinese script at a time: they hold the same saints

const CHOICES = [['all'], ['ru', 'Русский'], ['cu', 'Церковнославянский'], ['en', 'English'], ['fr', 'Français'], ['el', 'Ελληνικά'], ['zh', '中文']];
const groupsOf = choice => choice === 'all' ? ['ru', 'cu', 'en', 'fr', 'el', zh()] : [choice === 'zh' ? zh() : choice];
const preferred = () => ui().startsWith('zh') ? [zh()] : ui() === 'ru' ? ['ru', 'cu'] : [ui()];
const pageLang = group => group === 'cu' ? 'ru' : group;

const params = new URLSearchParams(location.search);
$('q').value = params.get('q') ?? '';
let choice = params.get('in') ?? localStorage.getItem('ponomar-search-in') ?? 'all';
if (!CHOICES.some(([c]) => c === choice)) choice = 'all';

const options = (counts = {}) => {
    $('in').innerHTML = CHOICES.map(([c, label]) => {
        const n = groupsOf(c).reduce((a, g) => a + (counts[g] ?? 0), 0);
        return `<option value="${c}">${esc(label ?? t('all-languages', 'All languages'))}${$('q').value.trim() ? ` (${n})` : ''}</option>`;
    }).join('');
    $('in').value = choice;
};

const index = open(new URL('search/', location.href));
let latest = 0;
async function run() {
    const query = $('q').value, ticket = ++latest;
    history.replaceState(null, '', '?' + new URLSearchParams({ ...(query && { q: query }), ...(choice !== 'all' && { in: choice }) }));
    const ix = await index;
    const { total, hits, clauses, counts } = query.trim()
        ? await ix.search(query, { prefixLast: true, snippetFields: ['text'], groups: groupsOf(choice), prefer: preferred() })
        : { total: 0, hits: [], counts: {} };
    if (ticket !== latest) return;
    options(counts);
    $('status').textContent = !query.trim() ? '' : total ? `${t('found', 'Found')}: ${total}` : t('nothing-found', 'Nothing found.');
    $('hits').innerHTML = hits.map(({ doc, snippet, group }) => `<li lang="${group === 'cu' ? 'cu' : pageLang(group)}">
      <a href="lives.html?id=${doc.cid}&lang=${pageLang(group)}">${ix.highlight(doc.title, clauses)}</a>
      ${snippet.includes('<mark>') ? `<p>${snippet}</p>` : ''}</li>`).join('');
}

const rerun = () => run().catch(console.error);
$('q').addEventListener('input', rerun);
$('in').addEventListener('change', () => { choice = $('in').value; localStorage.setItem('ponomar-search-in', choice); rerun(); });
document.addEventListener('ponomar:lang', () => { $('q').placeholder = t('search-saints', 'Saints and their lives…'); rerun(); });
$('q').placeholder = t('search-saints', 'Saints and their lives…');
options();
if ($('q').value) rerun();
