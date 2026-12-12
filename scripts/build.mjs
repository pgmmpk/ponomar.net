// Builds the site into _site/: the repo's pages, ponomar.js for the browser, and one
// data bundle per language for DatabaseHttp.
// Usage: node scripts/build.mjs [path/to/ponomar.js]   (default ../ponomar.js, with its data submodule)
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pjs = process.argv[2] ?? join(root, '../ponomar.js');
const data = join(pjs, 'ponomar/Ponomar/languages');
const out = join(root, '_site');
const LANGS = ['en', 'fr', 'cu/ru', 'zh/Hans', 'zh/Hant', 'el'];

rmSync(out, { recursive: true, force: true });
for (const f of readdirSync(root)) {
    if (!['.git', '.github', '.gitignore', '_site', 'scripts', 'node_modules', 'ponomar.js'].includes(f)) {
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
cpSync(join(root, 'scripts/locales.json'), join(out, 'db/locales.json'));

const walk = dir => existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]) : [];

// Everything Database reads (see ponomar.js src/Database.js), at every level of the language path
const NEEDED = /^xml\/(\d\d\/\d\d|triodion\/\d+|pentecostarion\/\d+|lives\/\d+|Commands\/(Fasting|DivineLiturgy))\.xml$/;
for (const lang of LANGS) {
    const parts = lang.split('/');
    const bundle = { 'xml/bible.xml': readFileSync(join(data, 'xml/bible.xml'), 'utf8') };
    for (let i = 0; i <= parts.length; i++) {
        const prefix = parts.slice(0, i).join('/');
        for (const file of walk(join(data, prefix, 'xml'))) {
            const rel = relative(join(data, prefix), file);
            if (NEEDED.test(rel)) bundle[relative(data, file)] = readFileSync(file, 'utf8');
        }
    }
    const name = join(out, 'db', lang.replace('/', '-') + '.json');
    writeFileSync(name, JSON.stringify(bundle));
    console.log(relative(out, name), Object.keys(bundle).length, 'files');
}

// Saints that have icons, per icon language (the icons themselves stay on the old server for now)
const icons = {};
for (const l of ['cu', 'el']) icons[l] = readdirSync(join(data, l, 'icons')).filter(c => /^\d+$/.test(c));
writeFileSync(join(out, 'db/icons.json'), JSON.stringify(icons));
