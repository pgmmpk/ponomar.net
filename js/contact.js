// Contact form (mailme.html): posts to the form's action and shows the result in place.
const $ = id => document.getElementById(id);
const form = $('contact'), errorBox = $('form-error'), sendBtn = $('f-send');
const endpoint = form.getAttribute('action');

function showError(code) {
    errorBox.textContent = window.ponomarT(`form-error-${code}`) || window.ponomarT('form-error-send');
    errorBox.dataset.code = code;
    errorBox.hidden = false;
    errorBox.scrollIntoView({ block: 'nearest' });
}

// re-show an error in the new language when the interface language changes
document.addEventListener('ponomar:lang', () => {
    if (!errorBox.hidden && errorBox.dataset.code) showError(errorBox.dataset.code);
});

// a signed timestamp from the server: robots that post without loading the page are turned away
async function getToken() {
    try {
        const d = await (await fetch(`${endpoint}?token=1`, { headers: { Accept: 'application/json' }, cache: 'no-store' })).json();
        if (d?.token) form.elements.token.value = d.token;
    } catch {}
}
getToken();

form.addEventListener('submit', async e => {
    e.preventDefault();
    errorBox.hidden = true;
    delete errorBox.dataset.code;
    form.elements.lang.value = window.ponomarLang();
    sendBtn.disabled = true;
    try {
        if (!form.elements.token.value) await getToken();
        const r = await fetch(endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) });
        const d = await r.json();
        if (d?.ok) {
            $('contact-panel').hidden = true;
            $('sent-panel').hidden = false;
            $('sent-panel').scrollIntoView({ block: 'nearest' });
            return;
        }
        const code = d?.error || 'send';
        showError(code);
        if (code === 'session') { form.elements.token.value = ''; getToken(); }
        form.elements[code]?.focus?.();
    } catch {
        showError('network');
    } finally {
        sendBtn.disabled = false;
    }
});
