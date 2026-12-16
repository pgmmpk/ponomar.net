// One day of the church calendar, computed in the browser with ponomar.js.
import { Database, JDate, Ponomar, readSaint } from './ponomar/index.js';
import { chunkOf } from './chunks.js';

const base = new URL('../', import.meta.url);

const json = async path => {
    const r = await fetch(new URL(path, base));
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
};
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
    'september', 'october', 'november', 'december'];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// Typikon signs by rank, as in the data's LanguagePacks.xml (ranks 0 and 1 have none)
const SIGNS = ['', '', '🕃', '🕃', '🕂', '🕁', '🕀', '🕀', '🕀'];
const SERVICES = ['vespers', 'matins', 'prime', 'terce', 'sexte', 'none', 'liturgy'];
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
        const { '#t': t, '#books': books, '#icons': icons } = await engine.load('core');
        return { lang, engine, db: new Database(engine).lang(lang), t, books, icons };
    })();
}

/** Runs ponomar.js for `date`, fetching the chunks it asks for until it has them all. */
export async function compute(ctx, date) {
    const pad = n => String(n).padStart(2, '0');
    await ctx.engine.load(`${pad(date.month)}-${pad(date.day)}`); // the chunk every date needs
    for (;;) {
        try {
            return new Ponomar(ctx.db, date);
        } catch (e) {
            if (!(e instanceof Missing)) throw e;
            await ctx.engine.load(e.chunk);
        }
    }
}

const format = (fmt, t, { year, month, day }, weekday) => fmt.replace(/%(.)/g, (_, c) => ({
    Y: year, m: String(month).padStart(2, '0'), d: String(day).padStart(2, '0'), e: day,
    A: t[WEEKDAYS[weekday]], B: t[MONTHS[month - 1]],
})[c] ?? '');

/** Everything shown for one Julian date, as HTML-ready strings. */
export async function describe(ctx, date) {
    const { lang, t, books, icons } = ctx;
    const p = await compute(ctx, date);
    const julian = { year: date.year, month: date.month, day: date.day };
    const civil = date.toGregorian();
    const am = date.year + (date.month >= 9 ? 5509 : 5508);
    const cycle = p.saints.find(s => s.src !== 'menaion');
    const saints = p.saints.filter(s => s.src === 'menaion');

    const saintHtml = s => {
        const rank = Number(s.type) || 0;
        const sign = SIGNS[Math.min(rank, 8)];
        const name = `<a href="${new URL('lives.html?id=' + s.cid, base)}">${s.name?.Nominative ?? s.cid}</a>`;
        return (sign ? `<span class="typikon${rank >= 3 ? ' red' : ''}">${sign}</span> ` : '') +
            (rank >= 4 ? `<b>${name}</b>` : rank >= 2 ? `<i>${name}</i>` : name);
    };
    const readingHtml = r => {
        const [, book, verses] = r.reading.match(/^(.*)_(.*)$/) ?? [, r.reading, ''];
        const url = new URL(`lectionary.html?lang=${encodeURIComponent(lang)}&book=${encodeURIComponent(book)}&reading=${encodeURIComponent(verses)}`, base);
        return `<a href="${url}">${esc(books[book] ?? book)} ${esc(verses)}</a>` + (r.pericope ? ` (§ ${esc(r.pericope)})` : '');
    };
    const readings = SERVICES.map(type => ({
        type, label: t[type] ?? type,
        items: p.saints.flatMap(s => (s.services ?? []).filter(v => v.type === type)
            .flatMap(v => (v.readings ?? []).map(r => ({ html: readingHtml(r), source: s.name?.Short ?? '' })))),
    })).filter(g => g.items.length);

    const icon = p.saints.map(s => iconOf(ctx, s.cid)).find(Boolean) ?? null;

    return {
        // the short format has the year in some languages (fr: %d/%m/%Y), not in others (en: %d %B)
        date: `${t[WEEKDAYS[date.dayOfWeek]]}, ${format(t.date_format_short, t, julian)}` +
            (t.date_format_short.includes('%Y') ? '' : ` ${date.year}`) + ` (${am})`,
        civil: format(t.date_format_full.replace(/^%A,?\s*/, ''), t, civil), // the weekday is already in `date`
        cycle: cycle ? `<b>${cycle.name?.Nominative ?? ''}</b>` + (p.tone ? `; ${t['tone' + p.tone]}` : '') : '',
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
