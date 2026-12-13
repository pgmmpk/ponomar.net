// Icons of a saint (replaces iconviewer.cgi): icons.html?id=<CId>.
import { dataLang, iconsOf, life, load, today } from './day.js';

const $ = id => document.getElementById(id);
const cid = new URLSearchParams(location.search).get('id') ?? '';
$('life').href = `lives.html?id=${encodeURIComponent(cid)}`;

async function render() {
    const lang = dataLang();
    const ctx = await load(lang);
    const s = /^\d+$/.test(cid) ? await life(ctx, cid, today()) : null;
    if (lang !== dataLang()) return; // switched meanwhile
    const name = s?.name?.Nominative ?? cid;
    $('name').textContent = name;
    document.title = `${name} — ${window.ponomarT?.('icons') ?? 'Icons'}`;
    const urls = /^\d+$/.test(cid) ? iconsOf(ctx, cid) : [];
    $('gallery').innerHTML = urls.map(u => `<a href="${u}"><img src="${u}" alt="" loading="lazy"></a>`).join('');
    $('none').hidden = urls.length > 0;
}

document.addEventListener('ponomar:lang', () => render().catch(console.error));
render().catch(e => { $('name').textContent = '—'; console.error(e); });
