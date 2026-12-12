// Builds the site into _site/: the repo's pages, ponomar.js for the browser, and one
// data split into small chunks per language (js/chunks.js).
// Usage: node scripts/build.mjs [path/to/ponomar.js] [path/to/ponomar-data]
//   ponomar.js (code) defaults to ../ponomar.js; the data (a typiconman/ponomar checkout)
//   defaults to ponomar.js's own data submodule.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { chunkOf } from '../js/chunks.js';

const root = new URL('..', import.meta.url).pathname;
const pjs = process.argv[2] ?? join(root, '../ponomar.js');
const data = join(process.argv[3] ?? join(pjs, 'ponomar'), 'Ponomar/languages');
const out = join(root, '_site');
const LANGS = ['en', 'fr', 'cu/ru', 'zh/Hans', 'zh/Hant', 'el'];

rmSync(out, { recursive: true, force: true });
for (const f of readdirSync(root)) {
    if (!['.git', '.github', '.gitignore', '_site', 'scripts', 'node_modules', 'ponomar.js', 'ponomar-data'].includes(f)) {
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

const walk = dir => existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]) : [];

// Everything Database reads (see ponomar.js src/Database.js), at every level of the language path,
// split into chunks (js/chunks.js). The core chunk also carries the language's wording ("#t"),
// the Bible short names ("#books") and the saints that have icons ("#icons").
const NEEDED = /^xml\/(\d\d\/\d\d|triodion\/\d+|pentecostarion\/\d+|lives\/\d+|Commands\/(Fasting|DivineLiturgy))\.xml$/;
const bible = readFileSync(join(data, 'xml/bible.xml'), 'utf8');
const locales = JSON.parse(readFileSync(join(root, 'scripts/locales.json'), 'utf8'));
// Saints that have icons, per icon language (the icons themselves stay on the old server for now)
const icons = {};
for (const l of ['cu', 'el']) icons[l] = readdirSync(join(data, l, 'icons')).filter(c => /^\d+$/.test(c));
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
    const where = {};
    for (const [c, chunk] of Object.entries(chunks)) {
        if (c === 'core') continue;
        const cids = Object.values(chunk).flatMap(t => [...t.matchAll(/CId="(\d+)"/g)].map(m => m[1]));
        for (const cid of cids) {
            where[cid] ??= c;
            for (const prefix of prefixes) {
                const path = join(prefix, 'xml/lives', cid.padStart(2, '0') + '.xml');
                if (files[path]) chunk[path] = files[path];
            }
        }
    }
    const version = bible.split('<BIBLE ').find(b => b.startsWith(`Id="${lang}/bible/`)) ?? '';
    chunks.core['#t'] = locales[lang];
    chunks.core['#icons'] = icons;
    chunks.core['#books'] = Object.fromEntries([...version.matchAll(/<BOOK Id="([^"]+)"[^>]*? Short="([^"]*)"/g)].map(m => [m[1], m[2]]));
    const dir = join(out, 'db', lang.replace('/', '-'));
    mkdirSync(dir, { recursive: true });
    for (const [c, chunk] of Object.entries(chunks)) writeFileSync(join(dir, c + '.json'), JSON.stringify(chunk));
    writeFileSync(join(dir, 'lives.json'), JSON.stringify(where));
    console.log(relative(out, dir), Object.keys(chunks).length, 'chunks');
}

