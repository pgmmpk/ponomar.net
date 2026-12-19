// The libraries (/maktabah/, /english/) as static pages in the site's own layout, from the data
// that scripts/library-data.py makes: <data>/catalog.json and <data>/<book>/<chapter>.json.
// The paths are the old builder's, so old links keep working: <lib>/index.html (the shelf),
// <lib>/<book>/index.html, <lib>/<book>/<chapter>.html, <lib>/scan.html?b=&v=&p=|i= (forwards
// to the scan) and <lib>/<latin><year>/… (forwards to the book).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const t = (key, en) => `<span data-i18n="${key}">${en}</span>`;
// catalog values are {en, ru}: both go in, CSS shows the one for the interface language
const both = o => o.ru && o.en && o.ru !== o.en
    ? `<span data-l10n="en">${esc(o.en)}</span><span data-l10n="ru" lang="ru">${esc(o.ru)}</span>` : esc(o.en ?? o.ru);
const plain = o => o.en ?? o.ru;

// A scan page: a PDF opens at #page=, an archive.org item at /page/n (both count from the scan's own first page).
const scanUrl = (vol, page) => vol.archive ? `${vol.url}/page/n${Math.max(0, page + vol.offset - 1)}` : `${vol.url}#page=${page + vol.offset}`;
const scanLink = (vol, label, cls = 'btn btn-ghost') =>
    `<a class="${cls}" href="${esc(vol.url)}" target="_blank" rel="noopener">${label}${vol.archive ? '<span class="ext"> · archive.org</span>' : ''}</a>`;

// Each shelf's motto and tagline, as on the libraries' own sites (Psalm 140:2, sung at Vespers)
const INTRO = {
    maktabah: { lang: 'cu', verse: '<span class="bukvitsa">Д</span>а и҆спра́витсѧ мл҃тва моѧ̀, ꙗ҆́кѡ кади́ло пред̾ тобо́ю, воздѣѧ́нїе рꙋкꙋ̀ моє́ю, же́ртва вече́рнѧѧ.',
        other: ['english', t('books-in-english', 'Service books in English')],
        tagline: t('library-tagline-cu', 'Church Slavonic service books in Unicode. Read them on any screen, copy the text into your own documents, print it, or check it against the printed page.') },
    english: { lang: 'en', verse: '<span class="bukvitsa">L</span>et my prayer be set forth as incense before Thee, the lifting up of my hands as an evening sacrifice.',
        other: ['maktabah', t('books-in-church-slavonic', 'Service books in Church Slavonic')],
        tagline: t('library-tagline-en', 'Orthodox service books in English. Read them on any screen, copy the text into your own documents, or print it.') },
};

export function buildLibrary(data, out, page) {
    const lib = basename(data), dst = join(out, lib);
    const { site, categories, books } = JSON.parse(readFileSync(join(data, 'catalog.json'), 'utf8'));
    const write = (path, html) => { mkdirSync(join(dst, path, '..'), { recursive: true }); writeFileSync(join(dst, path), html); };
    let head = '';
    if (existsSync(join(data, 'fonts'))) { // the library's own typefaces: Name-Bold.woff2 → font-family Name, bold
        cpSync(join(data, 'fonts'), join(dst, 'fonts'), { recursive: true });
        writeFileSync(join(dst, 'fonts/fonts.css'), readdirSync(join(data, 'fonts')).filter(f => f.endsWith('.woff2')).map(f => {
            const [, family, style = ''] = f.match(/^(.+?)(?:-(\w+))?\.woff2$/);
            return `@font-face{font-family:'${family}';src:url('${f}') format('woff2');font-weight:${style.includes('Bold') ? 700 : 400};font-style:${style.includes('Italic') ? 'italic' : 'normal'};font-display:swap}`;
        }).join('\n') + '\n');
        head = `<link rel="stylesheet" href="ROOT${lib}/fonts/fonts.css">`;
    }
    const render = (path, title, body) => {
        const root = '../'.repeat(path.split('/').length);
        write(path, page({ root, current: 'maktabah/index.html', title: esc(title), head: head.replace('ROOT', root), body }));
    };
    const cover = (b, root, size) => b.cover
        ? `<img class="cover-img" src="${root}${b.id}/${size}" alt="" loading="lazy" decoding="async">`
        : `<span class="cover-blank" aria-hidden="true"><span class="cu">${esc(plain(b.title))}</span><span class="cover-year">${esc(b.year)}</span></span>`;
    const volLabel = (b, v, i) => b.volumes.length > 1 ? `: ${both(v.label.en || v.label.ru ? v.label : { en: `Volume ${i + 1}`, ru: `Том ${i + 1}` })}` : '';
    let nChapters = 0;
    const radios = (name, options) => options.map(([v, label, style = '']) =>
        `<label><input type="radio" name="${name}" value="${v}"><span${style}>${label}</span></label>`).join('');
    const FACES = { cu: ['Triodion', 'Ponomar', 'Pochaevsk', 'Monomakh'], en: ['EBGaramond', 'Georgia'] };
    const settings = script => `<div id="reader-settings" class="reader-settings" popover>
    <p><span data-i18n="text-size">Text size</span> <button type="button" data-size="-2">A−</button> <output></output> <button type="button" data-size="2">A+</button></p>
    <fieldset><legend data-i18n="typeface">Typeface</legend>${radios('face-' + script, FACES[script].map(f => [f, script === 'cu' ? 'Бг҃ъ' : 'Blessed', ` style="font-family:'${f}'" title="${f}"`]))}</fieldset>
    <fieldset><legend data-i18n="page-numbers">Page numbers</legend>${radios('pages', [['shown', t('pages-shown', 'Shown')], ['hidden', t('pages-hidden', 'Hidden')]])}</fieldset>
  </div>`;

    for (const b of books) {
        cpSync(join(data, b.id), join(dst, b.id), { recursive: true, filter: f => !f.endsWith('.json') });
        const chapters = b.chapters.map(c => ({ ...c, ...JSON.parse(readFileSync(join(data, b.id, c.file + '.json'), 'utf8')) }));
        for (const c of chapters) { // page markers link to the scan; the first and last label go in the contents
            const vol = b.volumes[c.volume];
            c.labels = [...c.html.matchAll(/data-l="([^"]*)"/g)].map(m => m[1]);
            c.html = c.html.replace(/<span class="pg"([^>]*?) data-p="(\d+)"([^>]*)><\/span>/g, (m, a, p, z) =>
                vol ? `<a class="pg"${a} data-p="${p}"${z} href="${esc(scanUrl(vol, +p))}" target="_blank" rel="noopener"></a>` : m);
        }
        const title = plain(b.title), textClass = l => l === 'cu' ? 'cu body' : 'body';
        chapters.forEach((c, i) => {
            const [prev, next] = [chapters[i - 1], chapters[i + 1]];
            render(`${b.id}/${c.file}.html`, `${c.name} — ${title}`, `
<main id="main" class="chapter">
  <div class="crumbs"><a href="index.html#contents">← ${both(b.title)}</a>
    <button type="button" class="aa" popovertarget="reader-settings"><span aria-hidden="true">Aa</span><span class="visually-hidden" data-i18n="reading-settings">Reading settings</span></button></div>
  ${settings(c.lang === 'cu' ? 'cu' : 'en')}
  <article class="text" lang="${c.lang}">
    <h1 class="chapter-title">${esc(c.name)}</h1>
    <div class="${textClass(c.lang)}">
${c.html}
    </div>
  </article>
  <nav class="pager">
    ${prev ? `<a class="pager-prev" href="${prev.file}.html" rel="prev"><span class="pager-dir">← ${t('previous', 'Previous')}</span><span class="pager-name">${esc(prev.name)}</span></a>` : '<span></span>'}
    <a class="pager-next" href="${next ? next.file + '.html" rel="next' : 'index.html#contents'}"><span class="pager-dir">${next ? t('next', 'Next') + ' →' : t('contents', 'Contents')}</span><span class="pager-name">${esc(next ? next.name : title)}</span></a>
  </nav>
</main>
<script src="../../js/reader.js"></script>`);
        });
        const range = c => c.labels.length ? `<span class="toc-pages" lang="${b.lang}">${esc(c.labels[0])}${c.labels.at(-1) !== c.labels[0] ? '–' + esc(c.labels.at(-1)) : ''}</span>` : '';
        render(`${b.id}/index.html`, title, `
<main id="main" class="book-page">
  <div class="book-head">
    <div class="book-cover">${cover(b, '../', 'cover.jpg')}</div>
    <div class="book-meta">
      <h1>${both(b.title)}</h1>
      <dl>
        <dt>${t('edition', 'Edition')}</dt><dd>${both(b.edition)}</dd>
        ${b.note ? `<dt>${t('source-note', 'Source')}</dt><dd class="note-text">${esc(b.note)}</dd>` : ''}
        ${b.ocr && chapters.length ? `<dt>${t('text', 'Text')}</dt><dd>${t('text-ocr', 'Recognized by OCR and not yet proofread. Please report errors.')}</dd>` : ''}
      </dl>
      <p class="book-actions">
        ${chapters.length ? `<a class="btn btn-primary" href="${chapters[0].file}.html">${t('start-reading', 'Start reading')}</a>` : ''}
        ${b.volumes.map((v, i) => scanLink(v, t('page-scans', 'Page scans') + volLabel(b, v, i))).join('\n        ')}
      </p>
      ${b.links.length ? `<ul class="book-links">${b.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('')}</ul>` : ''}
      ${chapters.length ? '' : `<p class="text-pending">${b.volumes.length ? t('text-pending', 'The text of this book is not in the library yet, only the page scans.') : t('text-pending-plain', 'The text of this book is not in the library yet.')}</p>`}
    </div>
  </div>
  ${chapters.length ? `<section class="toc" id="contents">
    <h2>${t('contents', 'Contents')}</h2>
    <ol class="toc-list${chapters.length > 12 ? ' toc-cols' : ''}">
${chapters.map(c => `      <li><a href="${c.file}.html"><span class="toc-name">${esc(c.name)}</span>${range(c)}</a></li>`).join('\n')}
    </ol>
  </section>` : ''}
</main>`);
        if (b.legacy) { // the old site's address of the book: <latin><year>/
            const go = (path, to) => write(`${b.legacy}/${path}`, `<!DOCTYPE html><meta charset="utf-8"><link rel="canonical" href="${to}"><meta http-equiv="refresh" content="0; url=${to}"><script>location.replace("${to}" + location.hash)</script><a href="${to}">${esc(title)}</a>\n`);
            go('index.html', `../${b.id}/index.html`);
            for (const c of chapters) go(`${c.file}.html`, `../${b.id}/${c.file}.html`);
        }
        nChapters += chapters.length;
    }

    const shelf = b => `
      <li class="book" data-search="${esc([plain(b.title), b.title.ru, b.id, plain(b.edition), b.year, ...b.volumes.map(v => plain(v.label))].filter(Boolean).join(' ').toLowerCase())}">
        <a class="cover" href="${b.id}/index.html" tabindex="-1" aria-hidden="true">${cover(b, '', 'cover-sm.jpg')}</a>
        <h3 class="book-title"><a href="${b.id}/index.html">${both(b.title)}</a></h3>
        <p class="book-edition">${both(b.edition)}</p>
        <p class="book-actions">
          ${b.chapters.length ? `<a class="btn btn-primary" href="${b.id}/${b.chapters[0].file}.html">${t('read', 'Read')}</a>` : ''}
          ${b.volumes.length > 1 ? `<a class="btn btn-ghost" href="${b.id}/index.html">${t('scans', 'Scans')}</a>` : b.volumes.length ? scanLink(b.volumes[0], t('scan', 'Scan')) : ''}
        </p>
      </li>`;
    const shelves = categories.map(c => ({ ...c, books: books.filter(b => b.category === c.id) })).filter(c => c.books.length);
    render('index.html', plain({ en: site.title_en, ru: site.title_ru }), `
<main id="main" class="library">
  <section class="intro"><h1>${both({ en: site.title_en, ru: site.title_ru })}</h1>${INTRO[lib] ? `
    <p class="tagline">${INTRO[lib].tagline}</p>
    <p class="other-library"><a href="../${INTRO[lib].other[0]}/index.html">${INTRO[lib].other[1]} →</a></p>
    <figure class="verse" lang="${INTRO[lib].lang}">
      <blockquote${INTRO[lib].lang === 'cu' ? ' class="cu"' : ''}>${INTRO[lib].verse}</blockquote>
      <figcaption>${t('psalm-140-2-sung-at', 'Psalm 140:2 (LXX), sung at Vespers')}</figcaption>
    </figure>` : ''}</section>
  <div class="finder" role="search">
    <label><span class="visually-hidden" data-i18n="find-a-book">Find a book</span>
      <input type="search" id="book-filter" autocomplete="off" spellcheck="false" data-i18n-placeholder="find-a-book" placeholder="Find a book"></label>
    <nav class="shelf-index">${shelves.map(c => `<a href="#cat-${c.id}">${both(c)}</a>`).join('')}</nav>
  </div>
  <p class="no-match" hidden>${t('no-book-matches', 'No book matches. Try a shorter word.')}</p>
  <div class="shelves">${shelves.map(c => `
    <section style="--n:${c.books.length}" class="shelf${c.compact ? ' shelf-compact' : ''}" id="cat-${c.id}">
      <h2>${both(c)}</h2>
      <ul class="books">${c.books.map(shelf).join('')}
      </ul>
    </section>`).join('')}
  </div>
  <p class="about-links"><a href="${esc(site.repository)}" target="_blank" rel="noopener">${t('texts-on-github', 'Texts on GitHub')}</a> <a href="${esc(site.report_issue)}" target="_blank" rel="noopener">${t('report-an-error', 'Report an error')}</a></p>
</main>
<script>
  const input = document.getElementById('book-filter');
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    for (const b of document.querySelectorAll('.book')) b.hidden = !b.dataset.search.includes(q);
    for (const s of document.querySelectorAll('.shelf')) s.hidden = !s.querySelector('.book:not([hidden])');
    document.querySelector('.no-match').hidden = !!document.querySelector('.book:not([hidden])');
  });
</script>`);

    // the old scan viewer's links: scan.html?b=<book>&v=<volume>&p=<printed page>|i=<page of the scan>
    const vols = Object.fromEntries(books.filter(b => b.volumes.length).map(b => [b.id, b.volumes.map(v => [v.url, v.offset, v.archive])]));
    render('scan.html', 'Scan', `
<main id="main"><p><a href="index.html">${t('library', 'Library')}</a></p></main>
<script>
  const q = new URLSearchParams(location.search), vols = ${JSON.stringify(vols)}[q.get('b')];
  const [url, offset, archive] = vols?.[Math.min(+q.get('v') || 0, vols.length - 1)] ?? [];
  const i = Math.max(1, q.has('i') ? +q.get('i') : (+q.get('p') || 1) + offset);
  if (url) location.replace(archive ? url + '/page/n' + (i - 1) : url + '#page=' + i);
</script>`);
    console.log(lib, books.length, 'books', nChapters, 'chapters');
}

export const libraries = data => existsSync(data) ? readdirSync(data).map(d => join(data, d)).filter(d => existsSync(join(d, 'catalog.json'))) : [];
