// Lectionary (replaces bible.cgi): the Bibles of the data repo, a chapter or a reading at a time.
// Parameters as in the old bible.cgi: version=<en/bible/kjv...> or lang=<en, cu/ru, ...>; book=<Jn>;
// chapter=<n> or reading=<1:1-17, 2:11-3:2, 5:1-4, 9-12a, ...>. The menologion links here.
import { dataLang } from './day.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const base = new URL('../bible/', import.meta.url);
const json = async path => { const r = await fetch(new URL(path, base)); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };

/** "2:11-3:2, 5-7a" → [[2, 11, 3, 2], [3, 5, 3, 7]] (chapter, verse from; chapter, verse to). Half verses count whole. */
export function parseReading(text) {
    const ranges = [];
    let ch = null;
    const point = (s, chapterOnly) => {
        const [a, b] = s.split(':');
        if (b !== undefined) { ch = parseInt(a); return [ch, parseInt(b)]; }
        return chapterOnly ? [parseInt(a), null] : [ch, parseInt(a)];
    };
    const chapterOnly = !text.includes(':');
    for (const part of text.split(/\s*,\s*/).filter(Boolean)) {
        const [from, to = from] = part.split('-');
        const [c1, v1] = point(from.trim(), chapterOnly);
        const [c2, v2] = point(to.trim(), chapterOnly);
        ranges.push([c1, v1 ?? 0, c2, v2 ?? Infinity]);
    }
    return ranges.filter(r => r.every(n => !Number.isNaN(n)));
}

const index = await json('index.json');
const versionFor = lang => index.find(v => v.id.startsWith(lang + '/bible/'));
const wanted = index.find(v => v.id === q.get('version')) ?? versionFor(q.get('lang') ?? dataLang()) ?? index[0];
// a version without the book asked for: another one that has it, in the same language family if possible
const has = v => !q.get('book') || v.books.some(b => b[0] === q.get('book'));
const sameLang = v => v.id.split('/')[0] === wanted.id.split('/')[0]; // Russian (cu/ru) falls back to Church Slavonic (cu)
const version = has(wanted) ? wanted : index.find(v => has(v) && sameLang(v)) ?? index.find(has) ?? wanted;
const book = version.books.find(b => b[0] === q.get('book')) ?? version.books[0];
const [bookId, bookName, , chapters] = book;
const reading = book && q.get('reading') ? parseReading(q.get('reading')) : [];
const chapter = chapters.includes(+q.get('chapter')) ? +q.get('chapter') : reading[0]?.[0] ?? chapters[0];

const url = (v, b, c) => `lectionary.html?version=${encodeURIComponent(v)}&book=${encodeURIComponent(b)}&chapter=${c}`;
$('version').innerHTML = index.map(v => `<option value="${v.id}">${v.name}</option>`).join('');
$('version').value = version.id;
// the address names the version (not lang=, which the language switch removes), so a reload keeps it
if (!q.has('version') || q.has('lang')) {
    const u = new URL(location.href);
    u.searchParams.delete('lang');
    u.searchParams.set('version', version.id);
    history.replaceState(null, '', u);
}
// a composite reading ("Composite 3") is titled by its first passage, as the menologion names it
const composite = bookId === 'Composite' && (await json('composite.json'))[reading.length ? q.get('reading') : chapter];
const t = (key, fallback) => window.ponomarT?.(key) ?? fallback;
const nameOf = id => version.books.find(b => b[0] === id)?.[1] ?? id;
function labels() {
    $('book').innerHTML = version.books.map(([id, name]) =>
        `<option value="${id}">${id === 'Composite' ? t('composite-readings', name) : name}</option>`).join('');
    $('book').value = bookId;
    $('title').textContent = composite ? `${nameOf(composite[0])} ${composite[1]} ${t('and-others', 'etc.')}`
        : `${bookName} ${reading.length ? q.get('reading') : chapter}`;
}
labels();
document.addEventListener('ponomar:lang', labels);
$('chapter').innerHTML = chapters.map(c => `<option>${c}</option>`).join('');
$('chapter').value = chapter;
$('version').addEventListener('change', e => {
    const v = index.find(v => v.id === e.target.value);
    // same place in the other version if it has the book; there the reading too
    const keep = v.books.some(b => b[0] === bookId);
    location.href = keep && q.get('reading') ? `lectionary.html?version=${encodeURIComponent(v.id)}&book=${bookId}&reading=${encodeURIComponent(q.get('reading'))}`
        : keep ? url(v.id, bookId, chapter) : url(v.id, v.books[0][0], v.books[0][3][0]);
});
$('book').addEventListener('change', e => location.href = url(version.id, e.target.value, version.books.find(b => b[0] === e.target.value)[3][0]));
$('chapter').addEventListener('change', e => location.href = url(version.id, bookId, e.target.value));

const text = $('text');
text.dir = version.rtl ? 'rtl' : 'ltr';
text.lang = version.id.split('/bible/')[0].replace('cu/ru', 'ru').replace('/', '-');
if (version.id.startsWith('cu/bible/')) text.classList.add('cu');

// a composite reading's verses are numbered 1, 2, … and each begins with its source, "[Prov 10:7]":
// the source is a line above its verse, the occasion (the first verse's rubric) a line above all
const verseRow = (c, [label, html]) => {
    const [, rubric = '', source] = bookId === 'Composite' && html.match(/^(<span class="rubric">.*?<\/span>)?\s*\[([^\]]+)\]\s*/) || [];
    if (source !== undefined) html = html.replace(/^(<span class="rubric">.*?<\/span>)?\s*\[[^\]]+\]\s*/, '');
    if (source === undefined) return `<p><sup id="v${c}-${parseInt(label)}">${label}</sup> ${html}</p>`;
    return (rubric && `<p>${rubric}</p>`) + `<p class="source-line" id="v${c}-${parseInt(label)}">${source}</p><p>${html}</p>`;
};
if (reading.length) {
    const inRange = (c, v) => reading.some(([c1, v1, c2, v2]) => (c > c1 || c === c1 && v >= v1) && (c < c2 || c === c2 && v <= v2));
    const need = chapters.filter(c => reading.some(([c1, , c2]) => c >= c1 && c <= c2));
    const parts = await Promise.all(need.map(c => json(`${version.id}/${bookId}/${c}.json`)));
    text.innerHTML = need.map((c, i) => {
        const verses = parts[i].filter(([label]) => inRange(c, parseInt(label)));
        return verses.length ? (need.length > 1 ? `<h2 class="chapter-head">${c}</h2>` : '') + verses.map(v => verseRow(c, v)).join('') : '';
    }).join('') || `<p>${q.get('reading')}?</p>`;
    $('whole').hidden = false;
    $('whole').href = url(version.id, bookId, chapter);
} else {
    text.innerHTML = (await json(`${version.id}/${bookId}/${chapter}.json`)).map(v => verseRow(chapter, v)).join('');
    const i = chapters.indexOf(chapter);
    if (i > 0) { $('prev').hidden = false; $('prev').href = url(version.id, bookId, chapters[i - 1]); }
    if (i < chapters.length - 1) { $('next').hidden = false; $('next').href = url(version.id, bookId, chapters[i + 1]); }
}
// #v<chapter>-<verse> (from search): the verses arrive after the browser's own jump and :target
const found = document.getElementById(location.hash.slice(1));
(found?.matches('p') ? found.nextElementSibling : found?.parentElement)?.classList.add('found');
found?.scrollIntoView({ block: 'center' });
