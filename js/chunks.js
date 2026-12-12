// The data is split into small chunks: one per menaion day ("12-06"), per Triodion and
// Pentecostarion day ("t-05", "p-12"), plus "core" (the rule files). A chunk holds its files at
// every level of the language path, and the lives of every saint those files list.
// Used by the build (scripts/build.mjs) and by the browser (js/day.js).
// The build checks this against the full data (scripts/check-chunks.mjs): if ponomar.js or the
// data change shape, the build fails instead of the site going silently wrong.

/** The chunk holding `path` (e.g. "cu/ru/xml/12/06.xml"), or null for lives files. */
export function chunkOf(path) {
    if (/xml\/lives\/[^/]+\.xml$/.test(path)) return null;
    const m = path.match(/xml\/(?:(\d\d)\/(\d\d)|(triodion|pentecostarion)\/(\d+)|Commands\/[^/]+)\.xml$/);
    if (!m) throw new Error(`chunkOf: unknown data file ${path}`);
    if (m[1]) return `${m[1]}-${m[2]}`;
    if (m[3]) return `${m[3][0]}-${m[4]}`;
    return 'core';
}
