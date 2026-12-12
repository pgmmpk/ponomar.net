# ponomar.net

Static copy of www.ponomar.net, the starting point for moving the site to GitHub Pages
with every old URL kept working.

- Pages here were copied from the live site (their source is not in any public repo).
- `/english/` and `/maktabah/` are built from typiconman/english-md and slavonic/cu-md-sandbox.
- `/files/` and `/data/` (large PDFs) will be served from Cloudflare R2.
- `/cgi-bin/*.cgi` pages are to be rebuilt in the browser with ponomar.js.

## Building

    node scripts/build.mjs [path/to/ponomar.js]   # default ../ponomar.js (with its data submodule)

writes the site to `_site/`: these pages, ponomar.js for the browser (`js/ponomar/`) and one data
bundle per language (`db/*.json`). The homepage "Today" box (`js/today.js`) and `menologion.html`
(`js/menologion.js`) compute the calendar in the browser; `js/day.js` holds the shared logic.
Interface wording comes from `scripts/locales.json`, converted from perl-ponomar-api's `locales.yml`.
`.github/workflows/pages.yml` builds and deploys on every push (Pages source: GitHub Actions).
