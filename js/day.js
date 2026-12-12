// One day of the church calendar, computed in the browser with ponomar.js.
import { DatabaseHttp, JDate, Ponomar } from './ponomar/index.js';

const base = new URL('../', import.meta.url);
// Pages not ported yet still live on the old server.
export const OLD = 'https://www.ponomar.net/cgi-bin/';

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

const cache = {};
/** Loads everything needed to describe days in `lang` (en, fr, cu/ru, zh/Hans, zh/Hant, el). */
export function load(lang) {
    return cache[lang] ??= (async () => {
        const [db, locales, icons] = await Promise.all([
            DatabaseHttp.load(new URL(`db/${lang.replace('/', '-')}.json`, base)),
            json('db/locales.json'), json('db/icons.json')]);
        const books = {};
        const bible = new DOMParser().parseFromString(db.engine.get('xml/bible.xml').replace(/^﻿/, ''), 'text/xml');
        const version = [...bible.getElementsByTagName('BIBLE')].find(b => b.getAttribute('Id').startsWith(lang + '/bible/'));
        for (const b of version ? [...version.getElementsByTagName('BOOK')] : []) books[b.getAttribute('Id')] = b.getAttribute('Short');
        return { lang, db: db.lang(lang), t: locales[lang], books, icons };
    })();
}

const format = (fmt, t, { year, month, day }, weekday) => fmt.replace(/%(.)/g, (_, c) => ({
    Y: year, m: String(month).padStart(2, '0'), d: String(day).padStart(2, '0'),
    A: t[WEEKDAYS[weekday]], B: t[MONTHS[month - 1]],
})[c] ?? '');

/** Everything shown for one Julian date, as HTML-ready strings. */
export function describe({ lang, db, t, books, icons }, date) {
    const p = new Ponomar(db, date);
    const julian = { year: date.year, month: date.month, day: date.day };
    const civil = date.toGregorian();
    const am = date.year + (date.month >= 9 ? 5509 : 5508);
    const cycle = p.saints.find(s => s.src !== 'menaion');
    const saints = p.saints.filter(s => s.src === 'menaion');

    const saintHtml = s => {
        const rank = Number(s.type) || 0;
        const sign = SIGNS[Math.min(rank, 8)];
        const name = `<a href="${OLD}lives.cgi?id=${s.cid}">${s.name?.Nominative ?? s.cid}</a>`;
        return (sign ? `<span class="typikon${rank >= 3 ? ' red' : ''}">${sign}</span> ` : '') +
            (rank >= 4 ? `<b>${name}</b>` : rank >= 2 ? `<i>${name}</i>` : name);
    };
    const readingHtml = r => {
        const [, book, verses] = r.reading.match(/^(.*)_(.*)$/) ?? [, r.reading, ''];
        const url = `${OLD}bible.cgi?mode=specify&lang=${lang}&book=${encodeURIComponent(book)}&reading=${encodeURIComponent(verses)}`;
        return `<a href="${url}">${esc(books[book] ?? book)} ${esc(verses)}</a>` + (r.pericope ? ` (§ ${esc(r.pericope)})` : '');
    };
    const readings = SERVICES.map(type => ({
        type, label: t[type] ?? type,
        items: p.saints.flatMap(s => (s.services ?? []).filter(v => v.type === type)
            .flatMap(v => (v.readings ?? []).map(r => ({ html: readingHtml(r), source: s.name?.Short ?? '' })))),
    })).filter(g => g.items.length);

    const iconLang = lang === 'cu/ru' ? ['cu', 'el'] : ['el', 'cu'];
    let icon = null;
    for (const s of p.saints) {
        const l = iconLang.find(l => icons[l].includes(s.cid));
        if (l) { icon = `${OLD}fetch.cgi?lang=${l}&saint=${s.cid}&icon=thumb`; break; }
    }

    return {
        date: `${t[WEEKDAYS[date.dayOfWeek]]}, ${format(t.date_format_short, t, julian)} ${date.year} (${am})`,
        civil: format(t.date_format_full, t, civil, date.dayOfWeek),
        cycle: cycle ? `<b>${cycle.name?.Nominative ?? ''}</b>` + (p.tone ? `; ${t['tone' + p.tone]}` : '') : '',
        saints: saints.map(saintHtml),
        fasting: t['fast_' + p.fastingCode] ?? '',
        readings, icon,
    };
}

/** Julian date of the visitor's today, shifted by `days`. */
export function today(days = 0) {
    const d = new Date();
    return JDate.fromGregorian({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }).add(days);
}
