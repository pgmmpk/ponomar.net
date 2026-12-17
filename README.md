# ponomar.net

Static copy of www.ponomar.net, the starting point for moving the site to GitHub Pages
with every old URL kept working.

- Pages here were copied from the live site (their source is not in any public repo).
- `/english/` and `/maktabah/` are built from typiconman/english-md and slavonic/cu-md-sandbox:
  `scripts/library-data.py` turns a library into data (`_data/<lib>/`), `build.mjs` renders it
  (`scripts/library.mjs`) in the site's layout.
- `/files/` and `/data/` (large PDFs) will be served from Cloudflare R2.
- `/cgi-bin/*.cgi` pages are to be rebuilt in the browser with ponomar.js.

## Building

    pip install 'cumd>=1.5' 'markdown>=3.8' pillow
    python scripts/library-data.py path/to/cu-md-sandbox _data/maktabah https://files.kroutikov.net
    python scripts/library-data.py path/to/english-md _data/english https://files.kroutikov.net
    node scripts/build.mjs [path/to/ponomar.js] [path/to/ponomar-data] [path/to/hayfind]
    node scripts/check-chunks.mjs [path/to/ponomar.js] [path/to/ponomar-data] [fromYear] [toYear]

The build writes the site to `_site/`: these pages, ponomar.js for the browser (`js/ponomar/`) and
the calendar data split into small chunks per language (`db/<lang>/`, see `js/chunks.js`), so a page
downloads only the days it shows. The check compares every day computed from the chunks with the
full data and fails on any difference. The homepage "Today" box (`js/today.js`) and
`menologion.html` (`js/menologion.js`) compute the calendar in the browser; `js/day.js` holds the
shared logic. The masthead of every page is `scripts/masthead.html`. Interface wording comes from `scripts/locales.json` (from perl-ponomar-api's `locales.yml`).

### Updating the calendar data

The data comes straight from [typiconman/ponomar](https://github.com/typiconman/ponomar):
`.github/workflows/pages.yml` builds from its `master` on every push here and every Monday. To
deploy other data, run the workflow by hand ("Run workflow") with a branch, tag or commit.
Nothing else needs changing: the chunks are regenerated, and the check stops the deploy if the
new data does not split cleanly. Pages source must be set to "GitHub Actions".
