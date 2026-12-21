// One day of the church calendar, computed in the browser with ponomar.js.
import { Database, JDate, Ponomar, readSaint } from './ponomar/index.js';
import { chunkOf } from './chunks.js';

const base = new URL('../', import.meta.url);

const json = async path => {
    const r = await fetch(new URL(path, base));
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
};
// Typikon signs by rank, as in the data's LanguagePacks.xml (ranks 0 and 1 have none)
const SIGNS = ['', '', '🕃', '🕃', '🕂', '🕁', '🕀', '🕀', '🕀'];
const SERVICES = ['vespers', 'matins', 'prime', 'terce', 'sexte', 'none', 'liturgy'];
const MATINS_GOSPELS = ['Mt_28:16-20', 'Mk_16:1-8', 'Mk_16:9-20', 'Lk_24:1-12', 'Lk_24:12-35', 'Lk_24:36-53',
    'Jn_20:1-10', 'Jn_20:11-18', 'Jn_20:19-31', 'Jn_21:1-14', 'Jn_21:15-25'];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Thrown by the engine when ponomar.js needs a chunk that is not loaded yet. */
class Missing extends Error {
    constructor(chunk) { super(`chunk ${chunk} not loaded`); this.chunk = chunk; }
}

/** Serves files from the chunks loaded so far (see js/chunks.js). */
class ChunkEngine {
    constructor(lang) { this.dir = `db/${lang.replace('/', '-')}/`; this.files = {}; this.loading = {}; this.loaded = new Set(); }
    load(chunk) {
        return this.loading[chunk] ??= json(this.dir + chunk + '.json').then(f => {
            Object.assign(this.files, f);
            this.loaded.add(chunk);
            return this.files;
        });
    }
    has(name) {
        // a chunk counts once its files are in: other computations may be fetching it right now
        const chunk = chunkOf(name);
        if (chunk && !this.loaded.has(chunk)) throw new Missing(chunk);
        return Object.hasOwn(this.files, name);
    }
    get(name) { return this.has(name) ? this.files[name] : undefined; }
}

const cache = {};
/** Loads what is needed to describe days in `lang` (en, fr, cu/ru, zh/Hans, zh/Hant, el). */
export function load(lang) {
    return cache[lang] ??= (async () => {
        const engine = new ChunkEngine(lang);
        const { '#t': t, '#books': books, '#composite': composite, '#icons': icons, '#lives': lives } = await engine.load('core');
        return { lang, engine, db: new Database(engine).lang(lang), t, books, composite, icons, lives: new Set(lives) };
    })();
}

/** Runs ponomar.js for `date`, fetching the chunks it asks for until it has them all. */
export async function compute(ctx, date) {
    const pad = n => String(n).padStart(2, '0');
    await ctx.engine.load(`${pad(date.month)}-${pad(date.day)}`); // the chunk every date needs
    for (;;) {
        try {
            const p = new Ponomar(ctx.db, date);
            p.execCommand(Math.max(...p.saints.map(s => Number(s.type) || 0))); // feasts suppress or move the weekday readings, as AA's menologion.cgi
            return p;
        } catch (e) {
            if (!(e instanceof Missing)) throw e;
            await ctx.engine.load(e.chunk);
        }
    }
}

/** A long date in the interface language, the same style for both calendars: the order of the parts
    (and the weekday, if asked) from `civil`, the same day; day, month and year from `date`, Julian or
    civil. The month name comes from a leap year, so that a Julian Feb 29 formats too. */
export const lowerFirst = s => s[0].toLocaleLowerCase() + s.slice(1);

function longDate(date, civil) {
    const ui = globalThis.document?.documentElement.lang || 'en'; // no document in the build's chunk check
    const opts = { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' };
    const month = new Intl.DateTimeFormat(ui, opts).formatToParts(Date.UTC(2000, date.month - 1, date.day))
        .find(p => p.type === 'month').value;
    const own = { day: String(date.day), month, year: String(date.year) };
    const s = new Intl.DateTimeFormat(ui, opts)
        .formatToParts(Date.UTC(civil.year, civil.month - 1, civil.day)).map(p => own[p.type] ?? p.value).join('');
    return s[0].toLocaleUpperCase(ui) + s.slice(1);
}

/** Everything shown for one Julian date, as HTML-ready strings. */
export async function describe(ctx, date) {
    const { lang, t, books, composite, icons, lives } = ctx;
    const p = await compute(ctx, date);
    const civil = date.toGregorian();
    const am = date.year + (date.month >= 9 ? 5509 : 5508);
    const cycle = p.saints.find(s => s.src !== 'menaion');
    const saints = p.saints.filter(s => s.src === 'menaion');

    const saintHtml = s => {
        const rank = Number(s.type) || 0;
        const sign = SIGNS[Math.min(rank, 8)];
        const text = s.name?.Nominative ?? s.cid;
        const name = lives.has(s.cid) || iconOf(ctx, s.cid) ? `<a href="${new URL('lives.html?id=' + s.cid, base)}">${text}</a>` : text;
        return (sign ? `<span class="typikon${rank >= 3 ? ' red' : ''}">${sign}</span> ` : '') +
            (rank >= 4 ? `<b>${name}</b>` : rank >= 2 ? `<i>${name}</i>` : name);
    };
    const readingHtml = r => {
        const [, book, verses] = r.reading.match(/^(.*)_(.*)$/) ?? [, r.reading, ''];
        const url = new URL(`lectionary.html?lang=${encodeURIComponent(lang)}&book=${encodeURIComponent(book)}&reading=${encodeURIComponent(verses)}`, base);
        const first = book === 'Composite' && composite?.[verses];
        const label = first ? `${books[first[0]] ?? first[0]} ${first[1]} ${t.and_others ?? 'etc.'}` : `${books[book] ?? book} ${verses}`;
        return `<a href="${url}">${esc(label)}</a>` + (r.pericope ? ` (§ ${esc(r.pericope.replace('mid.', t.pericope_mid ?? 'mid.'))})` : '');
    };
    // Each reading is named by the day it belongs to, as AA's menologion.cgi: a reading of another week
    // (EffWeek, e.g. the Lukan jump) by that week's day, one moved from a neighbour day by that day,
    // a Sunday Matins Gospel by its number among the eleven. On Saturdays the Menaion comes first.
    const nameOf = async (s, v, r, type) => {
        const n = MATINS_GOSPELS.indexOf(r.reading) + 1;
        if (type === 'matins' && n && t['MG' + n]) return t['MG' + n].replace(/^[\[(（]|[\])）]$/g, '');
        let cid = +(r.cid ?? s.cid);
        const week = Math.ceil((cid - 9050) / 7); // 9050 + 7n: the nth Sunday after Pentecost
        const eff = /^\d+$/.test(r.effWeek ?? '') && +r.effWeek; // SBN, SAE...: not a week
        if (eff && cid > 9050 && cid <= 9315 && eff !== week) cid += 7 * (eff - week);
        const day = cid === +s.cid ? s : await life(ctx, String(cid), date);
        const full = eff || v.readings.some(x => x.cid); // with readings moved from another day, every day is named in full
        return (full && day?.name?.Nominative || day?.name?.Genetive || day?.name?.Short) ?? s.name?.Short ?? ''; // the full name where a week is meant
    };
    const ordered = date.dayOfWeek === 6 ? [...saints, ...p.saints.filter(s => s.src !== 'menaion')] : p.saints;
    const readings = (await Promise.all(SERVICES.map(async type => ({
        type, label: t[type] ?? type,
        items: await Promise.all(ordered.flatMap(s => (s.services ?? []).filter(v => v.type === type)
            .flatMap(v => (v.readings ?? []).map(async r => ({ html: readingHtml(r), source: await nameOf(s, v, r, type) }))))),
    })))).filter(g => g.items.length);

    const icon = p.saints.map(s => iconOf(ctx, s.cid)).find(Boolean) ?? null;

    return {
        date: `${longDate(date, civil)} (${am})`,
        civil: longDate(civil, civil),
        cycle: cycle ? `<b>${((cycle.name?.Nominative ?? '') + (p.tone > 0 ? (lang.startsWith('zh') ? '，' : ', ') + lowerFirst(t['tone' + p.tone]) : ''))
            .replace(/[^\s<>]*\d-[^\s<>]+/g, w => `<span class="nowrap">${w}</span>`)}</b>` : '', // "3-й" never splits at the hyphen
        saints: saints.map(saintHtml),
        fasting: t['fast_' + p.fastingCode] ?? '',
        readings, icon,
    };
}

/** All icons of a saint, as URLs (Slavonic ones first for Russian). */
export function iconsOf({ lang, icons }, cid) {
    return (lang === 'cu/ru' ? ['cu', 'el'] : ['el', 'cu'])
        .flatMap(l => [...Array(icons[l][cid] ?? 0)].map((_, n) => new URL(`icons/${l}/${cid}/${n}.jpg`, base).href));
}

/** The saint's first icon, or null. */
export const iconOf = (ctx, cid) => iconsOf(ctx, cid)[0] ?? null;

/** One saint (name, life, ...) as of `date`, or null if the data does not have it. */
export async function life(ctx, cid, date) {
    const where = await (ctx.where ??= json(ctx.engine.dir + 'lives.json'));
    if (!where[cid]) return null;
    await ctx.engine.load(where[cid]);
    return readSaint(ctx.db, date, cid);
}

/** The data language for the interface language on <html data-ui> (en, fr, ru, el, zh-Hans, zh-Hant). */
export function dataLang() {
    const ui = document.documentElement.getAttribute('data-ui') ?? 'en';
    return { ru: 'cu/ru', 'zh-Hans': 'zh/Hans', 'zh-Hant': 'zh/Hant' }[ui] ?? ui;
}

/** Julian date of the visitor's today, shifted by `days`. */
export function today(days = 0) {
    const d = new Date();
    return JDate.fromGregorian({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }).add(days);
}
