// Builds the site into _site/: the repo's pages, ponomar.js for the browser, and one
// data split into small chunks per language (js/chunks.js).
// Usage: node scripts/build.mjs [path/to/ponomar.js] [path/to/ponomar-data] [path/to/hayfind]
//   ponomar.js (code) defaults to ../ponomar.js; the data (a typiconman/ponomar checkout)
//   defaults to ponomar.js's own data submodule. The libraries are built from _data/<lib>/, made by
//   scripts/library-data.py, when it is there.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { chunkOf } from '../js/chunks.js';
import { buildLibrary, libraries } from './library.mjs';

const root = new URL('..', import.meta.url).pathname;
const pjs = process.argv[2] ?? join(root, '../ponomar.js');
const data = join(process.argv[3] ?? join(pjs, 'ponomar'), 'Ponomar/languages');
const hayfind = process.argv[4] ?? join(root, '../hayfind');
const out = join(root, '_site');
const LANGS = ['en', 'fr', 'cu/ru', 'zh/Hans', 'zh/Hant', 'el'];

rmSync(out, { recursive: true, force: true });
for (const f of readdirSync(root)) {
    if (!['.git', '.github', '.gitignore', '_site', '_data', 'scripts', 'node_modules', 'ponomar.js', 'ponomar-data',
        'cu-md-sandbox', 'english-md', 'hayfind', 'README.md'].includes(f)) {
        cpSync(join(root, f), join(out, f), { recursive: true });
    }
}

// ponomar.js sources, minus tests and the node-only DatabaseFs
mkdirSync(join(out, 'js/ponomar'), { recursive: true });
for (const f of readdirSync(join(pjs, 'src'))) {
    if (f.endsWith('.js') && !f.endsWith('.test.js') && f !== 'DatabaseFs.js') {
        cpSync(join(pjs, 'src', f), join(out, 'js/ponomar', f));
    }
}

// The masthead is in scripts/masthead.html; a page has <!-- masthead [its own link] -->.
// Installing the site as an app (manifest.webmanifest): added after each page's favicon link.
const install = html => html.replace(/(<link rel="icon" href="((?:\.\.\/)*|\{root\})images\/favicon\.svg"[^>]*>)/, (m, link, up) => `${link}
<link rel="manifest" href="${up}manifest.webmanifest">
<link rel="apple-touch-icon" href="${up}images/apple-touch-icon.png">
<meta name="theme-color" content="#1f3a32" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#10201b" media="(prefers-color-scheme: dark)">`);
const masthead = (up, current) => readFileSync(join(root, 'scripts/masthead.html'), 'utf8')
    .replace(/href="(?!https?:)/g, `href="${up}`).replace(`href="${up}${current}"`, '$& aria-current="page"');
for (const f of readdirSync(out).filter(f => f.endsWith('.html'))) {
    const p = join(out, f);
    writeFileSync(p, install(readFileSync(p, 'utf8').replace(/<!-- masthead ?(\S*) -->/, (_, current) => masthead('', current))));
}
const page = readFileSync(join(root, 'scripts/library-page.html'), 'utf8');
for (const lib of libraries(join(root, '_data'))) {
    buildLibrary(lib, out, o => install(page).replace(/\{(\w+)\}/g, (_, k) => k === 'masthead' ? masthead(o.root, o.current) : o[k]));
}

cpSync(join(hayfind, 'src'), join(out, 'js/hayfind'), { recursive: true }); // search (scripts/search.mjs builds its index)

const walk = dir => existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]) : [];

// Everything Database reads (see ponomar.js src/Database.js), at every level of the language path,
// split into chunks (js/chunks.js). The core chunk also carries the language's wording ("#t"),
// the Bible short names ("#books"), the saints that have icons ("#icons") and those with a life ("#lives"): only saints with either get a link.
const NEEDED = /^xml\/(\d\d\/\d\d|triodion\/\d+|pentecostarion\/\d+|lives\/\d+|Commands\/(Fasting|DivineLiturgy))\.xml$/;
const bible = readFileSync(join(data, 'xml/bible.xml'), 'utf8');
// A composite reading ("Composite_3", stitched from many verses) is named by its first passage, "Prov 10:7 etc."
const composite = Object.fromEntries([...readFileSync(join(data, 'en/bible/kjv/Composite.text'), 'utf8')
    .matchAll(/\*\* Composite (\d+):[^[]*\[([^\]]+?) (\d+:\d+)\]/g)].map(m => [m[1], [m[2].replace(/ /g, '_'), m[3]]]));
const locales = JSON.parse(readFileSync(join(root, 'scripts/locales.json'), 'utf8'));
// Icons: copied to icons/<cu|el>/<CId>/<n>.jpg; the core chunk says how many each saint has ("#icons")
const icons = {};
for (const l of ['cu', 'el']) {
    icons[l] = {};
    for (const cid of readdirSync(join(data, l, 'icons')).filter(c => /^\d+$/.test(c))) {
        const n = readdirSync(join(data, l, 'icons', cid)).filter(f => /^\d+\.jpg$/.test(f)).length;
        if (!n) continue;
        icons[l][cid] = n;
        cpSync(join(data, l, 'icons', cid), join(out, 'icons', l, cid), { recursive: true, filter: f => !/\.(?!jpg$)[^/]*$/.test(f) });
    }
}
for (const lang of LANGS) {
    const parts = lang.split('/');
    const prefixes = parts.map((_, i) => parts.slice(0, i).join('/')).concat(lang);
    const files = {};
    for (const prefix of prefixes) {
        for (const file of walk(join(data, prefix, 'xml'))) {
            if (NEEDED.test(relative(join(data, prefix), file))) files[relative(data, file)] = readFileSync(file, 'utf8');
        }
    }
    const chunks = {};
    for (const [path, text] of Object.entries(files)) {
        const c = chunkOf(path);
        if (c) (chunks[c] ??= {})[path] = text;
    }
    // Lives go into the chunks of the days that name them; lives.json says where each saint is
    // (the first such chunk), for the lives of saints page.
    const where = {}, lives = new Set();
    for (const [c, chunk] of Object.entries(chunks)) {
        if (c === 'core') continue;
        const cids = Object.values(chunk).flatMap(t => [...t.matchAll(/CId="(\d+)"/g)].map(m => m[1]));
        for (const cid of cids) {
            where[cid] ??= c;
            for (const prefix of prefixes) {
                const path = join(prefix, 'xml/lives', cid.padStart(2, '0') + '.xml');
                if (files[path]) chunk[path] = files[path];
                if (files[path]?.includes('<LIFE')) lives.add(cid);
            }
        }
    }
    chunks.core['#composite'] = composite;
    const version = bible.split('<BIBLE ').find(b => b.startsWith(`Id="${lang}/bible/`)) ?? '';
    chunks.core['#t'] = locales[lang];
    chunks.core['#icons'] = icons;
    chunks.core['#lives'] = [...lives];
    chunks.core['#books'] = Object.fromEntries([...version.matchAll(/<BOOK Id="([^"]+)"[^>]*? Short="([^"]*)"/g)].map(m => [m[1], m[2]]));
    const dir = join(out, 'db', lang.replace('/', '-'));
    mkdirSync(dir, { recursive: true });
    for (const [c, chunk] of Object.entries(chunks)) writeFileSync(join(dir, c + '.json'), JSON.stringify(chunk));
    writeFileSync(join(dir, 'lives.json'), JSON.stringify(where));
    console.log(relative(out, dir), Object.keys(chunks).length, 'chunks');
}


// The Bibles of the lectionary (lectionary.html): bible/index.json lists the versions and their books
// (from xml/bible.xml, only books that have a text), and bible/<version>/<book>/<chapter>.json holds
// one chapter as [[verse label, HTML], ...]. The text files are line-per-verse ("12| text", chapters
// "#12"); lines without a verse number continue the previous verse. Only <i> is kept as HTML;
// rubrics (**...** and *...*) become <span class="rubric">.
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const verseHtml = s => esc(s.trim())
    .replace(/&lt;(\/?)i&gt;/g, '<$1i>')
    .replace(/\*\*([^*]+)\*\*|\*([^*]+)\*/g, (_, a, b) => `<span class="rubric">${(a ?? b).trim()}</span>`);
// a composite reading's heading starts "Composite 3: …" (Composé 3 :, 合成的經文 3:, مركب ٣:): the page titles it
const untitled = s => s.replace(/^(\s*\*\*)[^*:：]*?[\d٠-٩]+\s*[:：]\s*/, '$1');
const versions = [];
for (const block of bible.split('<BIBLE ').slice(1)) {
    const id = block.match(/^Id="([^"]+)"/)[1];
    const name = block.match(/^Id="[^"]+" Name="([^"]+)"/)?.[1] ?? id;
    const rtl = /Orient="rtl"/.test(block);
    const books = [];
    for (const [, book, bookName, short] of block.matchAll(/<BOOK Id="([^"]+)" Name="([^"]*)"[^>]*? Short="([^"]*)"/g)) {
        const file = join(data, id, book + '.text');
        if (!existsSync(file)) continue;
        const chapters = {};
        let ch = null, verses = null;
        for (const line of readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/)) {
            const head = line.match(/^﻿?#\s*(\d+)/);
            const verse = line.match(/^([^|]*)\|(.*)$/);
            if (head) { ch = head[1]; verses = chapters[ch] = []; }
            else if (verse && verses) verses.push([verse[1].trim(), verseHtml(book === 'Composite' ? untitled(verse[2]) : verse[2])]);
            else if (line.trim() && verses?.length) verses.at(-1)[1] += ' ' + verseHtml(line);
        }
        const dir = join(out, 'bible', id, book);
        mkdirSync(dir, { recursive: true });
        for (const [c, v] of Object.entries(chapters)) writeFileSync(join(dir, c + '.json'), JSON.stringify(v));
        books.push([book, bookName, short, Object.keys(chapters).map(Number).sort((a, b) => a - b)]);
    }
    versions.push({ id, name, rtl, books });
}
writeFileSync(join(out, 'bible/index.json'), JSON.stringify(versions));
writeFileSync(join(out, 'bible/composite.json'), JSON.stringify(composite));
console.log('bible', versions.length, 'versions', versions.reduce((n, v) => n + v.books.length, 0), 'books');

// Cache busting: browsers may keep files for 10 minutes (GitHub Pages), and a new page with old
// scripts breaks. Every reference to our js/ and css/ files, in the pages and in the scripts'
// imports, and the translations, get ?v=<build>, so each deploy is a fresh set of URLs.
const v = (process.env.GITHUB_SHA ?? Date.now().toString(36)).slice(0, 10);
for (const p of walk(out).filter(f => f.endsWith('.html'))) {
    writeFileSync(p, readFileSync(p, 'utf8').replace(/((?:src|href)="(?:\.\/|(?:\.\.\/)+)?(?:js|css)\/[^"?#]+\.(?:js|css))"/g, `$1?v=${v}"`));
}
for (const p of walk(join(out, 'js')).filter(f => f.endsWith('.js'))) {
    writeFileSync(p, readFileSync(p, 'utf8').replace(/((?:from|import)\s*\(?\s*'\.{1,2}\/[^'?]+\.js)'/g, `$1?v=${v}'`));
}
const langJs = join(out, 'js/lang.js'); // and the translations it fetches
writeFileSync(langJs, readFileSync(langJs, 'utf8').replace('i18n/${l}.json`', `i18n/\${l}.json?v=${v}\``));
console.log('version', v);
