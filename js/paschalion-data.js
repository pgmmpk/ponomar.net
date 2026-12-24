// Paschalion data as plain JSON: paschalion(start, stop, mode) gives one row per year, keyed by column
// (the keys are also the column titles' i18n keys). Dates are {j, g}: Julian and Gregorian, ISO;
// the astronomical moments have a time of day (local mean time at Jerusalem).
import * as P from './ponomar/index.js';

export const MODES = ['calc', 'typicon', 'compare'];
export const range = mode => mode === 'compare' ? [1583, 3000] : [313, 9999];

const pad = n => String(n).padStart(2, '0');
const iso = ({ year, month, day }) => `${year}-${pad(month)}-${pad(day)}`;
const date = d => ({ j: iso(d), g: iso(d.toGregorian()) });
const moment = jd => {
    const m = Math.floor(P.moment.hours(jd) * 60), t = `T${pad(Math.floor(m / 60))}:${pad(m % 60)}`, d = date(P.moment.day(jd));
    return { j: d.j + t, g: d.g + t };
};

const columns = {
    calc: y => {
        const p = P.getPascha(y), fast = new P.JDate({ year: y, month: 6, day: 29 }).daysSince(p.add(56));
        return {
            'publican-and-pharisee': date(p.add(-70)), 'forgiveness-sunday': date(p.add(-49)), 'palm-sunday': date(p.add(-7)),
            pascha: date(p), ascension: date(p.add(39)), pentecost: date(p.add(49)), 'apostles-fast': fast > 0 ? fast : null,
        };
    },
    typicon: y => {
        const p = P.paschalion(y);
        return {
            indiction: p.indiction, 'solar-cycle': p.solarCycle, concurrent: p.concurrent, 'lunar-cycle': p.lunarCycle, foundation: p.foundation,
            epact: { n: p.epacta, coptic: P.getCopticMonth(p.epacta), date: date(P.getJulianEpacta(y)) },
            'key-of-boundaries': { letter: p.keyOfBoundaries, pascha: date(P.getPascha(y)) },
        };
    },
    compare: y => {
        const a = P.getAstronomicalEaster(y);
        return {
            'vernal-equinox': moment(a.equinox), 'full-moon': moment(a.fullMoon), 'astronomical-easter': date(a.easter),
            'gregorian-easter': date(P.getGregorianEaster(y)), 'orthodox-easter': date(P.getPascha(y)), passover: date(P.getPassover(y)),
        };
    },
};

export const paschalion = (start, stop, mode) => Array.from({ length: stop - start + 1 }, (_, i) => {
    const year = start + i;
    return { year, ...(mode !== 'compare' && { 'anno-mundi': year + 5508 }), ...columns[mode](year) };
});
