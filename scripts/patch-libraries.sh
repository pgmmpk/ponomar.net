#!/bin/sh
# Patches the built libraries (_site/maktabah, _site/english) for this site.
# ponytail: each of these belongs in the builder (slavonic/cu-md-sandbox, typiconman/english-md);
# drop a line here once the builder does it.
#   $1 = site folder (_site), $2 = files origin (https://files.example.org, no trailing slash)
set -eu
SITE=$1 FILES=$2

# 1. The site's language setting can be fr, el or zh; the library shows only en and ru.
grep -rl 's.lang||"en"' "$SITE/maktabah" --include=*.html | xargs -r sed -i 's/(s.lang||"en")/(s.lang==="ru"?"ru":"en")/'

# 2. English scans are listed as /data/x.pdf (same server); they are in the files bucket.
grep -rl '"url":"/data/' "$SITE/english" | xargs -r sed -i "s#\"url\":\"/data/#\"url\":\"$FILES/data/#g"

# 3. Scans on another origin: keep full addresses (the scripts reduce them to a path) ...
for js in "$SITE"/maktabah/assets/maktabah.js "$SITE"/english/assets/maktabah.js; do
  sed -i -e 's/, location.href).pathname;/, location.href).href;/' \
         -e 's/ROOT + vol.url/(\/^[a-z]+:\/.test(vol.url) ? "" : ROOT) + vol.url/' \
         -e 's/ROOT + t.vol.url/(\/^[a-z]+:\/.test(t.vol.url) ? "" : ROOT) + t.vol.url/' "$js"
done
# ... and let pdf.js open files from FILES, besides its own origin
for v in "$SITE"/maktabah/pdfjs/web/viewer.mjs "$SITE"/english/pdfjs/web/viewer.mjs; do
  sed -i "s#if (fileOrigin === viewerOrigin) {#if (fileOrigin === viewerOrigin || fileOrigin === \"$FILES\") {#" "$v"
  grep -q "fileOrigin === \"$FILES\"" "$v" || { echo "pdf.js patch failed: $v" >&2; exit 1; }
done
