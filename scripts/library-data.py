#!/usr/bin/env python3
"""A library of cu-md books (slavonic/cu-md-sandbox, typiconman/english-md) as data for build.mjs.

    python scripts/library-data.py REPO OUT FILES

REPO: the library checkout (book folders, scripts/library.toml). OUT: e.g. _data/maktabah.
FILES: where the scans are (https://files.kroutikov.net): a PDF named in library.toml is at
FILES/<OUT's name>/pdf/<file>, one starting with / at FILES/<file>.

OUT/catalog.json: the site, categories and books (titles, editions, scan volumes, chapters).
OUT/<book>/<chapter>.json: {html, headings: [[id, text]], volume}: the text as cumd's HTML,
page markers as <span class="pg" data-p data-l> (build.mjs links them to the scans).
OUT/<book>/cover*.jpg and media/: the cover and the text's images; OUT/fonts: the library's typefaces.
"""
import json
import re
import shutil
import sys
import tomllib
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import unquote

import markdown
from cumd.cumd import RedBukvaExtension
from markdown.extensions.footnotes import FootnoteExtension
from markdown.inlinepatterns import InlineProcessor
from markdown.preprocessors import Preprocessor
from markdown.treeprocessors import Treeprocessor
from PIL import Image

HEADINGS = ('h1', 'h2', 'h3', 'h4', 'h5', 'h6')


def page_anchor(inner):
    """'25' → (25, '25'); 'а҃ ѡ҆б.: 2' → (2, 'а҃ ѡ҆б.'); the older '2: л. 1' → (2, 'л. 1'); no number → (None, inner)."""
    num = lambda s: s.isascii() and s.isdigit()
    if ':' in inner:
        left, right = (s.strip() for s in inner.rsplit(':', 1))
        if num(right): return int(right), left or right
        left, right = (s.strip() for s in inner.split(':', 1))
        if num(left): return int(left), right or left
    return (int(inner), inner) if num(inner) else (None, inner)


class Notes(Preprocessor):
    """[[note]] → a Markdown footnote; cuxml's [!image](…) → ![](…)."""
    def run(self, lines):
        notes = []
        def note(m):
            notes.append(' '.join(m[1].split()))
            return f'[^cu{len(notes)}]'
        text = re.sub(r'\[\[(.+?)\]\]', note, re.sub(r'(?<!!)\[!image\]\(', '![](', '\n'.join(lines)), flags=re.S)
        return (text + ''.join(f'\n\n[^cu{i}]: {n}' for i, n in enumerate(notes, 1))).split('\n')


class PageAnchor(InlineProcessor):
    def handleMatch(self, m, data):
        page, label = page_anchor(m[1])
        el = ET.Element('span', {'class': 'pg', 'data-l': label})
        if page is not None: el.set('data-p', str(page))
        return el, m.start(0), m.end(0)


class Attributes(Treeprocessor):
    """{{text_align=center}} → style (survives pasting into Word); other keys → data-*; a bare value → data-liturgical."""
    def run(self, root):
        for el in root.iter():
            if el.text and '{{' in el.text:
                el.text = re.sub(r'\n?{{(.*?)}}\n?', lambda m: self.apply(el, m[1]), el.text)

    def apply(self, el, expr):
        for e in re.split(r'[,\s]+', expr.strip()):
            key, _, value = e.partition('=') if '=' in e else ('liturgical', '', e)
            key = re.sub(r'[^a-z0-9]+', '-', key.lower()).strip('-')
            if key == 'text-align':
                if value in ('center', 'right', 'left', 'justify'): el.set('style', f'text-align:{value}')
            elif key and value:
                el.set('data-' + key, value)
        return ''


class Finish(Treeprocessor):
    """Verse labels, page markers alone in a paragraph, ids for headings and pages, images."""
    def __init__(self, md, chapter):
        super().__init__(md)
        self.chapter = chapter

    def run(self, root):
        for v in root.iter('verse'):
            v.tag, v.text = 'span', v.attrib.pop('label', '')
            v.set('class', 'verse')
        blocks = list(root)
        for b, nxt in zip(blocks, blocks[1:]):  # a lone marker goes to the start of the next block
            if (b.tag == 'p' and not (b.text or '').strip() and len(b) == 1 and b[0].get('class') == 'pg'
                    and not (b[0].tail or '').strip() and nxt.tag in ('p', *HEADINGS)):
                pg = b[0]
                pg.tail, nxt.text = nxt.text, None
                nxt.insert(0, pg)
                root.remove(b)
        seen = set()
        for el in root.iter():
            if el.get('class') == 'pg' and el.get('data-p') and el.get('data-p') not in seen:
                seen.add(el.get('data-p'))
                el.set('id', 'p' + el.get('data-p'))
            elif el.tag in HEADINGS:
                el.set('id', f's{len(self.chapter["headings"]) + 1}')
                self.chapter['headings'].append([el.get('id'), ' '.join(''.join(el.itertext()).split())])
        for parent in list(root.iter()):
            for img in parent.findall('img'):
                src = self.chapter['image'](img.get('src', ''))
                if src:
                    img.set('src', src)
                    img.set('loading', 'lazy')
                    img.set('alt', img.get('alt', ''))
                else:
                    tail = img.tail or ''
                    i = list(parent).index(img)
                    if i: parent[i - 1].tail = (parent[i - 1].tail or '') + tail
                    else: parent.text = (parent.text or '') + tail
                    parent.remove(img)


class Web(markdown.Extension):
    def __init__(self, chapter):
        super().__init__()
        self.chapter = chapter

    def extendMarkdown(self, md):
        md.preprocessors.register(Notes(md), 'cu_notes', 27)
        md.inlinePatterns.register(PageAnchor(r'<<\s*([^<>]+?)\s*>>'), 'pageBreak', 106)  # cumd's names: these replace its own
        md.treeprocessors.register(Attributes(md), 'blockAttr', 100)
        md.treeprocessors.register(Finish(md, self.chapter), 'cu_finish', 4)


def warn(*a):
    print('warning:', *a, file=sys.stderr)


def main(repo, out, files):
    repo, out = Path(repo), Path(out)
    config = tomllib.loads((repo / 'scripts/library.toml').read_text(encoding='utf-8'))
    shutil.rmtree(out, ignore_errors=True)
    if (repo / 'scripts/fonts').exists():  # the library's own typefaces, with their licenses
        shutil.copytree(repo / 'scripts/fonts', out / 'fonts', ignore=shutil.ignore_patterns('*.css'))
    clean = lambda s: ' '.join((s or '').split())
    both = lambda en, ru: {k: v for k, v in (('en', en), ('ru', ru)) if v}
    chapter = {}
    md = markdown.Markdown(output_format='html5', extensions=[
        RedBukvaExtension(simplified=True),
        FootnoteExtension(SEPARATOR='-', BACKLINK_TEXT='↩', BACKLINK_TITLE='↩ {}', USE_DEFINITION_ORDER=False),
        Web(chapter)])
    books = []
    for bid, cfg in config.get('books', {}).items():  # only the books listed in library.toml
        folder = repo / bid
        meta, chapters = {}, []
        if (folder / 'manifest.xml').exists():
            root = ET.parse(folder / 'manifest.xml').getroot()
            meta = {m.get('name'): clean(m.get('content')) for m in root.iter('meta')}
            chapters = [{'file': re.sub(r'\.(xml|md)$', '', c.get('file').strip()), 'name': clean(c.get('name')),
                         'lang': c.get('lang') or meta.get('lang') or 'cu'} for c in root.iter('chapter')]
        publisher = '' if meta.get('publisher', '').lower() == 'unknown' else meta.get('publisher', '')
        year = str(cfg.get('year', '')) or meta.get('year', '')
        edition = ', '.join(x for x in (publisher, year) if x)
        title = meta.get('title', bid)
        volumes = []
        for v in cfg.get('pdf', []):
            f, archive = v.get('file', ''), v.get('archive', '')
            url = (f'https://archive.org/details/{archive}' if archive else
                   files + f if f.startswith('/') else f'{files}/{out.name}/pdf/{f}')
            volumes.append({'url': url, 'archive': bool(archive), 'offset': int(v.get('offset', 0)),
                            'from': v.get('from_chapter'), 'label': both(v.get('label_en'), v.get('label_ru'))})
        book = {'id': bid, 'category': cfg.get('category', 'other'), 'year': year, 'lang': meta.get('lang', 'cu'),
                'title': both(cfg.get('title_en') or cfg.get('title') or title, cfg.get('title_ru') or (title if meta.get('lang') == 'cu' else '')),
                'edition': both(cfg.get('edition_en') or cfg.get('edition') or cfg.get('edition_ru') or edition, cfg.get('edition_ru') or (edition if meta.get('lang') == 'cu' else '')),
                'note': cfg.get('note') or meta.get('note', ''), 'ocr': cfg.get('text') == 'ocr', 'links': cfg.get('links', []),
                # the old site's address, …/maktabah/<latin><year>/ (only the Church Slavonic books had one)
                'legacy': f"{meta['latin']}{year}" if meta.get('latin') and meta.get('lang') == 'cu' and f"{meta['latin']}{year}" != bid else None,
                'volumes': volumes, 'chapters': []}
        dst = out / bid
        dst.mkdir(parents=True)
        if (folder / 'cover.png').exists():
            with Image.open(folder / 'cover.png') as im:
                im = im.convert('RGB')
                for name, width in (('cover.jpg', 640), ('cover-sm.jpg', 300)):
                    small = im if im.width <= width else im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
                    small.save(dst / name, 'JPEG', quality=82, optimize=True, progressive=True)
            book['cover'] = True
        start = {c['file']: i for i, c in enumerate(chapters)}
        for i, ch in enumerate(chapters):
            src = folder / 'chapters' / (ch['file'] + '.md')
            if not src.exists():
                warn(f'{bid}: {src.name} is in manifest.xml but missing')
                continue

            def image(s, src=src):
                if re.match(r'^[a-z]+:', s): return s
                path = src.parent / unquote(s)
                if not path.is_file():
                    warn(f'{bid}/{src.name}: missing image {s}')
                    return None
                (dst / 'media').mkdir(exist_ok=True)
                shutil.copy2(path, dst / 'media' / path.name)
                return 'media/' + path.name

            chapter.clear()
            chapter.update(headings=[], image=image)
            md.reset()
            html = md.convert(src.read_text(encoding='utf-8'))
            vol = max((n for n, v in enumerate(volumes) if start.get(v['from'], 0) <= i), default=None)
            (dst / (ch['file'] + '.json')).write_text(json.dumps(
                {'html': html, 'headings': chapter['headings'], 'volume': vol}, ensure_ascii=False), encoding='utf-8')
            book['chapters'].append(ch)
        books.append(book)
    categories = [dict(c, **both(c.get('en'), c.get('ru'))) for c in config.get('categories', [])]
    for b in books:
        if b['category'] not in [c['id'] for c in categories]:
            categories.append({'id': b['category'], 'en': b['category']})
    (out / 'catalog.json').write_text(json.dumps(
        {'site': config.get('site', {}), 'categories': categories, 'books': books}, ensure_ascii=False, indent=1), encoding='utf-8')
    print(out.name, len(books), 'books', sum(len(b['chapters']) for b in books), 'chapters')


if __name__ == '__main__':
    main(*sys.argv[1:])
