// Search indexes, after build.mjs: saints (names, lives, hymns) in _site/search/saints/, the Bibles in
// _site/search/bible/, the libraries' chapters (from _data/, see library-data.py) in _site/search/library/.
// All languages in one index each, as hayfind groups.
// Usage: node scripts/search.mjs [path/to/ponomar.js] [path/to/ponomar-data] [path/to/hayfind]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = new URL('..', import.meta.url).pathname, out = join(root, '_site');
const pjs = resolve(process.argv[2] ?? join(root, '../ponomar.js'));
const data = resolve(process.argv[3] ?? join(pjs, 'ponomar'), 'Ponomar/languages');
const hayfind = resolve(process.argv[4] ?? join(root, '../hayfind'));

globalThis.DOMParser = (await import(join(pjs, 'node_modules/@xmldom/xmldom/lib/index.js'))).DOMParser;
const { readSaint, JDate } = await import(join(pjs, 'src/index.js'));
const { DatabaseFs } = await import(join(pjs, 'src/DatabaseFs.js'));
const { build, parseFields, mixed } = await import(join(hayfind, 'src/index.js'));


const GROUPS = { ru: 'cu/ru', en: 'en', fr: 'fr', el: 'el', 'zh-Hans': 'zh/Hans', 'zh-Hant': 'zh/Hant' };
const now = new Date(), today = JDate.fromGregorian({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
const plain = html => html.replace(/<\/?(sup|sub|i|b|em|strong|span|a|small)\b[^>]*>/gi, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const onSite = lang => Object.keys(JSON.parse(readFileSync(join(out, 'db', lang.replace('/', '-'), 'lives.json'), 'utf8')));
const saintsOf = (lang, cids = onSite(lang)) => {
    const db = new DatabaseFs(data).lang(lang);
    return cids.map(cid => ({ cid, saint: readSaint(db, today, cid) })).filter(({ saint }) => saint?.name?.Nominative);
};

const records = [], names = new Map(); // cid → its names in every language, so any of them finds the saint
const nameOf = (cid, name) => names.set(cid, [...(names.get(cid) ?? []), plain(name)]);
for (const [group, lang] of Object.entries(GROUPS)) {
    for (const { cid, saint } of saintsOf(lang)) {
        nameOf(cid, saint.name.Nominative);
        const hymns = lang === 'cu/ru' ? [] : (saint.hymns ?? []).map(h => plain(h.Text)); // Russian's are Church Slavonic: group cu below
        records.push({ cid, group, title: plain(saint.name.Nominative), text: [plain(saint.life?.Text ?? ''), ...hymns].filter(Boolean).join(' ¶ ') });
    }
}
const cuLives = readdirSync(join(data, 'cu/xml/lives')).map(f => f.replace('.xml', '').replace(/^0(?=\d$)/, ''));
for (const { cid, saint } of saintsOf('cu', cuLives)) {
    nameOf(cid, saint.name.Nominative);
    const hymns = (saint.hymns ?? []).map(h => plain(h.Text));
    if (hymns.length) records.push({ cid, group: 'cu', title: plain(saint.name.Nominative), text: hymns.join(' ¶ ') });
}
for (const r of records) r.names = [...new Set(names.get(r.cid))].join(' · ');

function write(name, records, options) {
    const t = performance.now(), files = build(records, { lang: mixed, ...options });
    for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(out, 'search', name, path)), { recursive: true });
        writeFileSync(join(out, 'search', name, path), content);
    }
    const mb = Object.values(files).reduce((a, c) => a + Buffer.byteLength(c), 0) / 1e6;
    const counts = Object.entries(Object.groupBy(records, options.group)).map(([g, rs]) => `${g} ${rs.length}`).join(', ');
    console.log(`search/${name}: ${records.length} records (${counts}), ${Object.keys(files).length} files, ${mb.toFixed(1)} MB, ${((performance.now() - t) / 1000).toFixed(1)} s`);
}

write('saints', records, { fields: parseFields('title:3,text,names:2'), group: r => r.group, store: ['cid', 'title', 'text'] });

const SKIPPED_BIBLES = /^(la|ar)\//;
const chapters = JSON.parse(readFileSync(join(out, 'bible/index.json'), 'utf8')).filter(v => !SKIPPED_BIBLES.test(v.id))
    .flatMap(({ id, books }) => books.flatMap(([book, name, , numbers]) => numbers.map(chapter => ({
        version: id, book, chapter, title: `${name} ${chapter}`,
        text: JSON.parse(readFileSync(join(out, 'bible', id, book, `${chapter}.json`), 'utf8')).map(([n, html]) => `[${n}] ${plain(html)}`).join(' '),
    }))));
write('bible', chapters, { fields: parseFields('title:2,text'), group: r => r.version });

const libs = join(root, '_data');
const books = (existsSync(libs) ? readdirSync(libs) : []).flatMap(lib =>
    JSON.parse(readFileSync(join(libs, lib, 'catalog.json'), 'utf8')).books.map(b => ({ lib, ...b })));
const sections = books.flatMap(b => b.chapters.map(c => ({
    url: `${b.lib}/${b.id}/${c.file}.html`, lang: c.lang, title: c.name, book: b.title.en ?? b.title.ru,
    text: plain(JSON.parse(readFileSync(join(libs, b.lib, b.id, c.file + '.json'), 'utf8')).html.replace(/<div class="footnote">[\s\S]*$/, '')),
})));
write('library', sections, { fields: parseFields('title:3,book,text'), group: r => r.lang, store: ['url', 'title', 'book', 'text'] });
