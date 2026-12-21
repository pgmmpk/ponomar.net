// Checks that the chunked data in _site/db describes every day exactly like the full data.
// Usage: node scripts/check-chunks.mjs [path/to/ponomar.js] [path/to/ponomar-data] [fromYear] [toYear]
// Needs ponomar.js's dependencies installed (npm ci in that folder) for its XML parser.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pjs = resolve(process.argv[2] ?? join(root, '../ponomar.js'));
const data = resolve(process.argv[3] ?? join(pjs, 'ponomar'), 'Ponomar/languages');
const [from, to] = [+(process.argv[4] ?? 2025), +(process.argv[5] ?? 2027)];

globalThis.DOMParser = (await import(join(pjs, 'node_modules/@xmldom/xmldom/lib/index.js'))).DOMParser;
let requests = 0;
globalThis.fetch = async url => { requests++; return { ok: true, json: async () => JSON.parse(readFileSync(new URL(url))) }; };
const { load, describe } = await import(join(root, '_site/js/day.js'));
const { JDate } = await import(join(root, '_site/js/ponomar/index.js'));
const { DatabaseFs } = await import(join(pjs, 'src/DatabaseFs.js'));

let days = 0, diffs = 0;
for (const lang of ['en', 'fr', 'cu/ru', 'zh/Hans', 'zh/Hant', 'el']) {
    const lazy = await load(lang);
    const full = { ...lazy, engine: { dir: lazy.engine.dir, load: async () => {} }, db: new DatabaseFs(data).lang(lang) };
    const end = new JDate({ year: to + 1, month: 1, day: 1 });
    const before = requests;
    for (let d = new JDate({ year: from, month: 1, day: 1 }); d.jday < end.jday; d = d.add(1)) {
        days++;
        const a = JSON.stringify(await describe(lazy, d)), b = JSON.stringify(await describe(full, d));
        if (a !== b && diffs++ < 5) console.log('DIFF', lang, `${d.year}-${d.month}-${d.day}`, '\n  chunks:', a.slice(0, 300), '\n  full:  ', b.slice(0, 300));
    }
    console.log(lang, 'chunks fetched:', requests - before);
}
console.log(`${from}–${to}: ${days} day/language pairs, ${diffs} differences`);
process.exit(diffs ? 1 : 0);
