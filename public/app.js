// QR Art Studio: editor logic. Language and theme come from vs-kit.js (html[data-lang], "vs:lang" event).
const lang = () => (document.documentElement.dataset.lang === 'it' ? 'it' : 'en');
const MSG = {
    en: {
        reset: 'Editor reset.', noContent: 'Enter some content first.', exportFail: 'Export failed.',
        downloaded: (f, s) => `${f} file at ${s} px downloaded.`, nothingToCopy: 'There is no content to copy yet.',
        copied: 'Content copied to the clipboard.', noCopy: 'The browser does not allow automatic copying.',
        noSave: 'Create a QR code to save first.', saved: 'QR code saved in the local history.',
        loaded: (t) => `${t} QR code loaded from the history.`, cleared: 'Local history cleared.',
        empty: 'No saved QR codes.', load: 'Load QR code', remove: 'Remove',
        vqrNoContent: 'Enter the content to protect first.', vqrShort: 'The password needs at least 10 characters.',
        vqrMismatch: 'The two passwords are different.', vqrTooLong: 'Too much content for a protected QR code: up to 500 bytes.',
        vqrWorking: 'Encrypting on this device…', vqrReady: 'Protected QR code ready. Try it: scan it with your phone and enter the password.',
        vqrChanged: 'Content or password changed: create the protected QR code again.', vqrFail: 'Encryption failed. Reload the page and try again.',
        vqrFileSaved: '.vaultqr file downloaded. It opens in the Vault Semplice apps and on the "Open a Vault QR" page.',
    },
    it: {
        reset: 'Editor ripristinato.', noContent: 'Inserisci prima un contenuto.', exportFail: 'Esportazione non riuscita.',
        downloaded: (f, s) => `File ${f} da ${s} px scaricato.`, nothingToCopy: 'Non c’è ancora un contenuto da copiare.',
        copied: 'Contenuto copiato negli appunti.', noCopy: 'Il browser non consente la copia automatica.',
        noSave: 'Crea prima un QR da salvare.', saved: 'QR salvato nella cronologia locale.',
        loaded: (t) => `QR ${t} caricato dalla cronologia.`, cleared: 'Cronologia locale svuotata.',
        empty: 'Nessun QR salvato.', load: 'Carica QR', remove: 'Rimuovi',
        vqrNoContent: 'Inserisci prima il contenuto da proteggere.', vqrShort: 'La password deve avere almeno 10 caratteri.',
        vqrMismatch: 'Le due password sono diverse.', vqrTooLong: 'Contenuto troppo lungo per un QR protetto: massimo 500 byte.',
        vqrWorking: 'Cifratura in corso su questo dispositivo…', vqrReady: 'QR protetto pronto. Provalo: inquadralo col telefono e inserisci la password.',
        vqrChanged: 'Contenuto o password cambiati: crea di nuovo il QR protetto.', vqrFail: 'Cifratura non riuscita. Ricarica la pagina e riprova.',
        vqrFileSaved: 'File .vaultqr scaricato. Si apre nelle app Vault Semplice e dalla pagina "Apri un Vault QR".',
    },
};
const m = (k, ...a) => { const v = MSG[lang()][k]; return typeof v === 'function' ? v(...a) : v; };

const prefixes = [
    { code: '+39', label: 'IT +39' }, { code: '+1', label: 'US +1' }, { code: '+44', label: 'UK +44' },
    { code: '+33', label: 'FR +33' }, { code: '+49', label: 'DE +49' }, { code: '+34', label: 'ES +34' },
    { code: '+41', label: 'CH +41' }, { code: '+86', label: 'CN +86' }, { code: '+81', label: 'JP +81' }
];

const tabs = [
    { id: 'url', icon: 'fa-solid fa-link', en: 'Link', it: 'Link' },
    { id: 'wifi', icon: 'fa-solid fa-wifi', en: 'Wi-Fi', it: 'Wi-Fi' },
    { id: 'social', icon: 'fa-solid fa-share-nodes', en: 'Social', it: 'Social' },
    { id: 'whatsapp', icon: 'fa-brands fa-whatsapp', en: 'Chat', it: 'Chat' },
    { id: 'vcard', icon: 'fa-solid fa-address-card', en: 'Contact', it: 'Contatto' },
    { id: 'file', icon: 'fa-solid fa-file-pdf', en: 'File', it: 'File' },
    { id: 'media', icon: 'fa-solid fa-images', en: 'Media', it: 'Media' },
    { id: 'event', icon: 'fa-solid fa-calendar-day', en: 'Event', it: 'Evento' },
    { id: 'text', icon: 'fa-solid fa-align-left', en: 'Text', it: 'Testo' },
    { id: 'email', icon: 'fa-solid fa-envelope', en: 'Email', it: 'Email' }
];

const state = {
    type: 'url',
    data: '',
    plain: '',
    design: {
        moduleStyle: 'rounded', eyeStyle: 'rounded', colorMode: 'gradient-linear',
        color1: '#2563eb', color2: '#a855f7', eyeColor: null, bg: '#ffffff',
        bgImage: null, logo: 'none', frame: 'none', frameText: 'SCAN ME', frameColor: '#000000'
    }
};

document.addEventListener('DOMContentLoaded', () => {
    renderTabs();
    populatePrefixes();
    switchTab('url');
    renderHistory();
    drawHero();
    const params = new URLSearchParams(location.search);
    if (params.has('studio')) document.getElementById('studio').scrollIntoView();
    if (params.has('demo')) { state.data = 'https://qr-art-studio.vaultsemplice.com/'; renderCanvas(); }
    // #text=... (from the Vault Semplice Chrome extension): the text stays in the browser, never sent to the server
    const fromHash = new URLSearchParams(location.hash.slice(1)).get('text');
    if (fromHash) {
        const text = fromHash.slice(0, 2000);
        const isUrl = /^https?:\/\/\S+$/i.test(text.trim());
        switchTab(isUrl ? 'url' : 'text');
        document.getElementById(isUrl ? 'url-input' : 'text-input').value = isUrl ? text.trim() : text;
        updateQRData();
        history.replaceState(null, '', location.pathname + location.search);
        document.getElementById('studio').scrollIntoView();
    }
    document.addEventListener('vs:lang', () => { renderTabs(); renderHistory(); });
    // the canvas draws with Font Awesome glyphs: redraw once the font is ready
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { renderCanvas(); drawHero(); });
});

function setActionStatus(message, isError = false) {
    const target = document.getElementById('action-status');
    if (!target) return;
    target.textContent = message;
    target.classList.toggle('err', isError);
    target.classList.toggle('ok', !isError && Boolean(message));
}

function resetEditor() {
    document.querySelectorAll('#studio input:not([type="color"]):not([type="checkbox"]), #studio textarea').forEach((field) => {
        if (field.type !== 'file') field.value = '';
    });
    document.getElementById('frame-text').value = 'SCAN ME';
    document.getElementById('vqr-on').checked = false;
    toggleVaultQR();
    state.data = '';
    switchTab('url');
    applyPreset('classic');
    setActionStatus(m('reset'));
}

function renderTabs() {
    const container = document.getElementById('tabs-container');
    container.innerHTML = tabs.map(t => `
        <button type="button" onclick="switchTab('${t.id}')" class="tab-btn${t.id === state.type ? ' active' : ''}">
            <i class="${t.icon}" aria-hidden="true"></i><span>${t[lang()]}</span>
        </button>`).join('');
}

function populatePrefixes() {
    const opts = prefixes.map(p => `<option value="${p.code}">${p.label}</option>`).join('');
    const el = document.getElementById('wa-prefix');
    if (el) el.innerHTML = opts;
}

function switchTab(type) {
    state.type = type;
    document.querySelectorAll('.tab-btn').forEach((b, i) => b.classList.toggle('active', tabs[i].id === type));
    document.querySelectorAll('.form-section').forEach(f => f.classList.add('hidden'));
    const form = document.getElementById(`form-${type}`);
    if (form) form.classList.remove('hidden');
    updateQRData();
}

function val(id) { const el = document.getElementById(id); return el ? el.value : ''; }

function updateQRData() {
    let text = '';
    const esc = (s) => s ? s.replace(/([\\;,:"])/g, '\\$1') : '';
    switch (state.type) {
        case 'url': text = val('url-input'); break;
        case 'wifi': if (val('wifi-ssid')) text = `WIFI:S:${esc(val('wifi-ssid'))};T:${val('wifi-type')};P:${esc(val('wifi-pass'))};;`; break;
        case 'whatsapp': if (val('wa-phone')) text = `https://wa.me/${val('wa-prefix').replace('+', '')}${val('wa-phone')}?text=${encodeURIComponent(val('wa-msg'))}`; break;
        case 'text': text = val('text-input'); break;
        case 'social': {
            const u = val('social-input');
            const s = val('social-select');
            if (u) {
                const maps = { instagram: 'instagram.com/', facebook: 'facebook.com/', twitter: 'x.com/', tiktok: 'tiktok.com/@', youtube: 'youtube.com/@' };
                text = `https://${maps[s]}${u}`;
            }
            break;
        }
        case 'file': text = val('file-input'); break;
        case 'media': text = val('media-input'); break;
        case 'email': if (val('email-addr')) text = `mailto:${val('email-addr')}?subject=${encodeURIComponent(val('email-subj'))}&body=${encodeURIComponent(val('email-body'))}`; break;
        case 'vcard': if (val('vcard-name')) text = `BEGIN:VCARD\nVERSION:3.0\nFN:${val('vcard-name')} ${val('vcard-surname')}\nTEL:${val('vcard-phone')}\nEND:VCARD`; break;
        case 'event': if (val('event-title')) text = `BEGIN:VEVENT\nSUMMARY:${val('event-title')}\nDTSTART:${val('event-start')}\nDTEND:${val('event-end')}\nEND:VEVENT`; break;
    }
    state.plain = text;
    if (vqr.on) {
        // the QR shows the encrypted link only while it matches the current content
        if (vqr.code && vqr.plain !== text) { vqr.code = ''; setVaultQRStatus(m('vqrChanged'), true); }
        state.data = vqr.code ? VaultQR.link(vqr.code) : '';
        document.getElementById('vqr-file').classList.toggle('hidden', !vqr.code);
    } else {
        state.data = text;
    }
    renderCanvas();
}

// ---- Vault QR (vault-qr.js) ----
const vqr = { on: false, plain: '', code: '' };

function setVaultQRStatus(message, isError = false) {
    const el = document.getElementById('vqr-status');
    el.textContent = message;
    el.classList.toggle('err', isError);
    el.classList.toggle('ok', !isError && Boolean(message));
}

function toggleVaultQR() {
    vqr.on = document.getElementById('vqr-on').checked;
    document.getElementById('vqr-fields').classList.toggle('hidden', !vqr.on);
    document.getElementById('vault-qr').classList.toggle('vqr--on', vqr.on);
    if (!vqr.on) { vqr.code = ''; setVaultQRStatus(''); }
    updateQRData();
}

function vaultQRPasswordChanged() {
    if (vqr.code) { vqr.code = ''; setVaultQRStatus(m('vqrChanged'), true); updateQRData(); }
}

async function makeVaultQR() {
    const pass = val('vqr-pass');
    if (!state.plain) return setVaultQRStatus(m('vqrNoContent'), true);
    if (pass.length < VaultQR.MIN_PASSWORD) return setVaultQRStatus(m('vqrShort'), true);
    if (pass !== val('vqr-pass2')) return setVaultQRStatus(m('vqrMismatch'), true);
    if (new TextEncoder().encode(state.plain).length > VaultQR.MAX_BYTES) return setVaultQRStatus(m('vqrTooLong'), true);
    const btn = document.getElementById('vqr-make');
    btn.disabled = true;
    setVaultQRStatus(m('vqrWorking'));
    const plain = state.plain;
    try {
        const code = await VaultQR.seal(plain, pass);
        vqr.plain = plain; vqr.code = code;
        updateQRData();
        setVaultQRStatus(m('vqrReady'));
    } catch (e) {
        setVaultQRStatus(e && e.code === 'too_long' ? m('vqrTooLong') : m('vqrFail'), true);
    } finally {
        btn.disabled = false;
    }
}

function downloadVaultQRFile() {
    if (!vqr.code) return;
    const blob = new Blob([vqr.code + '\n'], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `vault-qr-${new Date().toISOString().slice(0, 10)}.vaultqr`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    setVaultQRStatus(m('vqrFileSaved'));
}

// ---- design controls ----
function markActive(group, value) {
    document.querySelectorAll(`[data-group="${group}"] [data-v]`).forEach(b => b.classList.toggle('active', b.dataset.v === value));
}
function toggleDesignTab(tab) {
    document.querySelectorAll('.design-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById(`design-${tab}`).classList.remove('hidden');
    document.querySelectorAll('.design-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
}
function setModuleStyle(s) { state.design.moduleStyle = s; markActive('module', s); renderCanvas(); }
function setEyeStyle(s) { state.design.eyeStyle = s; markActive('eye', s); renderCanvas(); }
function setFrame(f) {
    state.design.frame = f;
    markActive('frame', f);
    document.getElementById('frame-text-group').classList.toggle('hidden', f === 'none');
    renderCanvas();
}
function setLogo(l) { state.design.logo = l; customLogoImg = null; renderCanvas(); }

function handleCustomLogo(i) {
    if (i.files[0]) {
        const r = new FileReader();
        r.onload = e => { const img = new Image(); img.onload = () => { customLogoImg = img; state.design.logo = 'custom'; renderCanvas(); }; img.src = e.target.result; };
        r.readAsDataURL(i.files[0]);
    }
}
function handleBgImage(i) {
    if (i.files[0]) {
        const r = new FileReader();
        r.onload = e => {
            const img = new Image();
            img.onload = () => { bgImgObj = img; state.design.bgImage = true; document.getElementById('clear-bg-btn').classList.remove('hidden'); renderCanvas(); };
            img.src = e.target.result;
        };
        r.readAsDataURL(i.files[0]);
    }
}
function clearBgImage() { bgImgObj = null; state.design.bgImage = false; document.getElementById('bg-img-input').value = ''; document.getElementById('clear-bg-btn').classList.add('hidden'); renderCanvas(); }

function updateDesign() {
    const d = state.design;
    d.colorMode = val('color-mode');
    d.color1 = val('col-1');
    d.color2 = val('col-2');
    d.bg = val('col-bg');
    d.frameText = val('frame-text');
    d.frameColor = val('frame-color');
    const customEye = document.getElementById('eye-color-custom').checked;
    document.getElementById('eye-color').disabled = !customEye;
    d.eyeColor = customEye ? val('eye-color') : null;
    document.getElementById('col-2-container').classList.toggle('hidden', !d.colorMode.includes('gradient'));
    renderCanvas();
}

function applyPreset(p) {
    const d = state.design;
    if (p === 'classic') Object.assign(d, { moduleStyle: 'square', eyeStyle: 'square', colorMode: 'solid', color1: '#000000', bg: '#ffffff', logo: 'none', frame: 'none' });
    if (p === 'insta') Object.assign(d, { moduleStyle: 'rounded', eyeStyle: 'rounded', colorMode: 'gradient-linear', color1: '#fbbf24', color2: '#db2777', bg: '#ffffff', logo: 'instagram', frame: 'none' });
    if (p === 'whatsapp') Object.assign(d, { moduleStyle: 'dots', eyeStyle: 'circle', colorMode: 'solid', color1: '#16a34a', bg: '#f0fdf4', logo: 'whatsapp', frame: 'bubble', frameText: 'CHAT', frameColor: '#16a34a' });
    if (p === 'dark') Object.assign(d, { moduleStyle: 'square', eyeStyle: 'square', colorMode: 'solid', color1: '#facc15', bg: '#0f172a', logo: 'none', frame: 'none' });
    if (p === 'love') Object.assign(d, { moduleStyle: 'dots', eyeStyle: 'leaf', colorMode: 'gradient-radial', color1: '#e11d48', color2: '#fda4af', bg: '#fff1f2', logo: 'heart', frame: 'bottom', frameText: 'LOVE', frameColor: '#e11d48' });
    document.getElementById('col-1').value = d.color1;
    document.getElementById('col-2').value = d.color2;
    document.getElementById('col-bg').value = d.bg;
    document.getElementById('color-mode').value = d.colorMode;
    document.getElementById('frame-text').value = d.frameText;
    document.getElementById('frame-color').value = d.frameColor;
    const eyeCustom = p === 'dark';
    document.getElementById('eye-color-custom').checked = eyeCustom;
    if (eyeCustom) document.getElementById('eye-color').value = '#ffffff';
    markActive('module', d.moduleStyle); markActive('eye', d.eyeStyle); markActive('frame', d.frame);
    document.getElementById('frame-text-group').classList.toggle('hidden', d.frame === 'none');
    updateDesign();
}

// ---- rendering ----
const canvas = document.getElementById('qr-canvas');
const ctx = canvas.getContext('2d');
let customLogoImg = null;
let bgImgObj = null;

const logoMap = {
    instagram: { icon: '', color: '#E1306C' },
    whatsapp: { icon: '', color: '#25D366' },
    facebook: { icon: '', color: '#1877F2' },
    heart: { icon: '', color: '#ef4444' }
};

// Draws a QR code for `data` with design `D` on a 1000x1000 context. Returns false if the data does not fit.
function drawQR(c, data, D, images = {}) {
    let qr;
    try { qr = qrcode(0, 'H'); qr.addData(data); qr.make(); } catch (e) { try { qr = qrcode(0, 'M'); qr.addData(data); qr.make(); } catch (e2) { return false; } }
    const count = qr.getModuleCount();
    const size = 1000;
    let pad = 80;
    if (D.frame === 'bottom') pad = 130;
    if (D.frame === 'bubble') pad = 150;
    const cellSize = (size - pad * 2) / count;
    c.clearRect(0, 0, size, size);

    if (D.bgImage && images.bg) {
        const r = Math.max(size / images.bg.width, size / images.bg.height);
        c.drawImage(images.bg, (size - images.bg.width * r) / 2, (size - images.bg.height * r) / 2, images.bg.width * r, images.bg.height * r);
        c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(0, 0, size, size);
    } else { c.fillStyle = D.bg; c.fillRect(0, 0, size, size); }

    let fill;
    if (D.colorMode === 'solid') fill = D.color1;
    else if (D.colorMode === 'gradient-linear') { const g = c.createLinearGradient(pad, pad, size - pad, size - pad); g.addColorStop(0, D.color1); g.addColorStop(1, D.color2); fill = g; }
    else { const g = c.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2); g.addColorStop(0, D.color1); g.addColorStop(1, D.color2); fill = g; }

    const isEye = (r, cc) => (r < 7 && cc < 7) || (r < 7 && cc >= count - 7) || (r >= count - 7 && cc < 7);
    for (let r = 0; r < count; r++) {
        for (let cc = 0; cc < count; cc++) {
            if (!qr.isDark(r, cc) || isEye(r, cc)) continue;
            const cx = Math.floor(count / 2);
            if (D.logo !== 'none' && r >= cx - 4 && r <= cx + 4 && cc >= cx - 4 && cc <= cx + 4) continue;
            const x = pad + cc * cellSize; const y = pad + r * cellSize;
            c.fillStyle = fill; c.beginPath();
            const ms = D.moduleStyle;
            if (ms === 'square') c.rect(x, y, cellSize + 0.5, cellSize + 0.5);
            else if (ms === 'rounded') c.roundRect(x, y, cellSize, cellSize, cellSize * 0.3);
            else if (ms === 'dots') c.arc(x + cellSize / 2, y + cellSize / 2, cellSize / 2.2, 0, Math.PI * 2);
            else if (ms === 'diamond') { c.moveTo(x + cellSize / 2, y); c.lineTo(x + cellSize, y + cellSize / 2); c.lineTo(x + cellSize / 2, y + cellSize); c.lineTo(x, y + cellSize / 2); }
            else if (ms === 'star') { c.roundRect(x + cellSize * 0.2, y, cellSize * 0.6, cellSize, 2); c.roundRect(x, y + cellSize * 0.2, cellSize, cellSize * 0.6, 2); }
            c.fill();
        }
    }

    const eyeColor = D.eyeColor || fill;
    const drawEye = (r, cc) => {
        const x = pad + cc * cellSize; const y = pad + r * cellSize;
        const s = cellSize * 7; const es = D.eyeStyle; const gap = cellSize; const cen = cellSize * 2;
        c.fillStyle = eyeColor; c.beginPath();
        if (es === 'square') c.rect(x, y, s, s);
        else if (es === 'circle') c.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
        else if (es === 'rounded') c.roundRect(x, y, s, s, cellSize * 2);
        else if (es === 'leaf') c.roundRect(x, y, s, s, [0, s / 2, 0, s / 2]);
        c.fill();
        c.fillStyle = D.bgImage ? '#ffffff' : D.bg; c.beginPath();
        if (es === 'square') c.rect(x + gap, y + gap, s - 2 * gap, s - 2 * gap);
        else if (es === 'circle') c.arc(x + s / 2, y + s / 2, s / 2 - gap, 0, Math.PI * 2);
        else if (es === 'rounded') c.roundRect(x + gap, y + gap, s - 2 * gap, s - 2 * gap, cellSize * 1.5);
        else if (es === 'leaf') c.roundRect(x + gap, y + gap, s - 2 * gap, s - 2 * gap, [0, (s - 2 * gap) / 2, 0, (s - 2 * gap) / 2]);
        c.fill();
        c.fillStyle = eyeColor; c.beginPath();
        if (es === 'square') c.rect(x + cen, y + cen, s - 4 * gap, s - 4 * gap);
        else if (es === 'circle') c.arc(x + s / 2, y + s / 2, s / 2 - 2 * gap, 0, Math.PI * 2);
        else if (es === 'rounded') c.roundRect(x + cen, y + cen, s - 4 * gap, s - 4 * gap, cellSize);
        else if (es === 'leaf') c.roundRect(x + cen, y + cen, s - 4 * gap, s - 4 * gap, [0, (s - 4 * gap) / 2, 0, (s - 4 * gap) / 2]);
        c.fill();
    };
    drawEye(0, 0); drawEye(0, count - 7); drawEye(count - 7, 0);

    const fc = D.frameColor; const ft = (D.frameText || '').toUpperCase();
    const font = 'Inter, "Segoe UI", system-ui, sans-serif';
    if (D.frame === 'simple') { c.strokeStyle = fc; c.lineWidth = 20; c.strokeRect(40, 40, size - 80, size - 80); }
    else if (D.frame === 'bottom') {
        c.fillStyle = fc; c.fillRect(0, size - 120, size, 120);
        c.fillStyle = '#ffffff'; c.font = `bold 60px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ft, size / 2, size - 60);
    } else if (D.frame === 'bubble') {
        c.fillStyle = fc; c.beginPath(); c.roundRect(100, 20, size - 200, 100, 50);
        c.moveTo(size / 2 - 20, 120); c.lineTo(size / 2, 140); c.lineTo(size / 2 + 20, 120); c.fill();
        c.fillStyle = '#ffffff'; c.font = `bold 50px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ft, size / 2, 70);
    }

    if (D.logo !== 'none') {
        const ls = cellSize * 9; const lx = (size - ls) / 2; const ly = (size - ls) / 2;
        c.fillStyle = D.bgImage ? '#ffffff' : D.bg;
        c.beginPath(); c.roundRect(lx, ly, ls, ls, 25); c.fill();
        if (D.logo === 'custom' && images.logo) c.drawImage(images.logo, lx + 10, ly + 10, ls - 20, ls - 20);
        else {
            const d = logoMap[D.logo];
            if (d) {
                c.fillStyle = d.color;
                c.font = D.logo === 'heart' ? `900 ${ls * 0.6}px "Font Awesome 6 Free"` : `400 ${ls * 0.6}px "Font Awesome 6 Brands"`;
                c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.icon, size / 2, size / 2);
            }
        }
    }
    return true;
}

function renderCanvas() {
    const ph = document.getElementById('placeholder');
    const dl = document.getElementById('download-btn');
    const waitingForPassword = vqr.on && Boolean(state.plain) && !state.data;
    document.getElementById('placeholder-plain').classList.toggle('hidden', waitingForPassword);
    document.getElementById('placeholder-vqr').classList.toggle('hidden', !waitingForPassword);
    if (!state.data) { canvas.classList.add('hidden'); ph.classList.remove('hidden'); dl.disabled = true; return; }
    canvas.classList.remove('hidden'); ph.classList.add('hidden'); dl.disabled = false;
    drawQR(ctx, state.data, state.design, { bg: bgImgObj, logo: customLogoImg });
}

function drawHero() {
    const hero = document.getElementById('hero-canvas');
    if (!hero) return;
    drawQR(hero.getContext('2d'), 'https://qr-art-studio.vaultsemplice.com/', {
        moduleStyle: 'rounded', eyeStyle: 'rounded', colorMode: 'gradient-linear', color1: '#1f5eff', color2: '#7c3aed',
        eyeColor: '#0b1220', bg: '#ffffff', bgImage: false, logo: 'none', frame: 'bottom', frameText: 'SCAN ME', frameColor: '#0b1220'
    });
}

function downloadCanvas() {
    if (!state.data) return setActionStatus(m('noContent'), true);
    const size = Number(document.getElementById('export-size').value || 1024);
    const format = document.getElementById('export-format').value || 'png';
    const output = document.createElement('canvas');
    output.width = size; output.height = size;
    // draw at full resolution instead of scaling the 1000 px preview
    const o = output.getContext('2d'); o.scale(size / 1000, size / 1000);
    drawQR(o, state.data, state.design, { bg: bgImgObj, logo: customLogoImg });
    output.toBlob(blob => {
        if (!blob) return setActionStatus(m('exportFail'), true);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.download = `qr-art-studio-${size}px-${Date.now()}.${format}`; a.href = url;
        document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
        saveCurrentToHistory(false);
        setActionStatus(m('downloaded', format.toUpperCase(), size));
    }, `image/${format}`, 0.92);
}

async function copyQRContent() {
    if (!state.data) return setActionStatus(m('nothingToCopy'), true);
    try { await navigator.clipboard.writeText(state.data); setActionStatus(m('copied')); }
    catch { setActionStatus(m('noCopy'), true); }
}

function getHistory() {
    try { return JSON.parse(localStorage.getItem('qr-art-history') || '[]'); } catch { return []; }
}
function putHistory(h) { try { localStorage.setItem('qr-art-history', JSON.stringify(h)); } catch { /* storage blocked */ } }

function saveCurrentToHistory(showStatus = true) {
    if (!state.data) return showStatus && setActionStatus(m('noSave'), true);
    const history = getHistory().filter((item) => item.data !== state.data);
    history.unshift({ type: state.type, data: state.data, savedAt: Date.now() });
    putHistory(history.slice(0, 8));
    renderHistory();
    if (showStatus) setActionStatus(m('saved'));
}

function loadHistoryItem(index) {
    const item = getHistory()[index];
    if (!item) return;
    state.type = item.type; state.data = item.data;
    renderTabs(); renderCanvas();
    setActionStatus(m('loaded', item.type.toUpperCase()));
}

function removeHistoryItem(index) {
    const history = getHistory(); history.splice(index, 1); putHistory(history); renderHistory();
}

function clearHistory() {
    try { localStorage.removeItem('qr-art-history'); } catch { /* storage blocked */ }
    renderHistory();
    setActionStatus(m('cleared'));
}

function renderHistory() {
    const target = document.getElementById('history-list');
    if (!target) return;
    const history = getHistory();
    target.replaceChildren();
    if (!history.length) {
        const empty = document.createElement('p'); empty.className = 'history-empty'; empty.textContent = m('empty'); target.appendChild(empty); return;
    }
    history.forEach((item, index) => {
        const row = document.createElement('div'); row.className = 'history-item';
        const open = document.createElement('button'); open.type = 'button'; open.title = m('load'); open.setAttribute('aria-label', m('load'));
        open.innerHTML = '<i class="fa-solid fa-arrow-up-right-from-square"></i>'; open.addEventListener('click', () => loadHistoryItem(index));
        const text = document.createElement('div');
        const type = document.createElement('strong'); type.textContent = item.type;
        const data = document.createElement('span'); data.textContent = item.data;
        text.append(type, data);
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'history-remove'; remove.title = m('remove'); remove.setAttribute('aria-label', m('remove'));
        remove.innerHTML = '<i class="fa-solid fa-xmark"></i>'; remove.addEventListener('click', () => removeHistoryItem(index));
        row.append(open, text, remove);
        target.appendChild(row);
    });
}
