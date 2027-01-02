// QR Art Studio: the editor (/create/). Drawing is in qr-engine.js, contents in qr-content.js, files in qr-export.js.
(() => {
  'use strict';
  const { TYPES, PREFIXES, ERRORS } = QRContent, { loadPicture, fromData } = QRExport;
  const DEMO = 'https://qr-art-studio.vaultsemplice.com/';
  const $ = (id) => document.getElementById(id);
  const lang = () => (document.documentElement.dataset.lang === 'it' ? 'it' : 'en');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const B = (en, it) => `<span class="en">${esc(en)}</span><span class="it">${esc(it)}</span>`;
  const L = (p) => B(p.en, p.it);
  const A = (attr, en, it) => `${attr}="${esc(lang() === 'it' ? it : en)}" data-en-${attr}="${esc(en)}" data-it-${attr}="${esc(it)}"`;
  const ic = (n, c) => QRIcons.svg(n, c);
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  };

  // ---- state ----
  const S = { type: 'url', values: {}, design: QRArt.normalize(QRTemplates.design(QRTemplates.list[1], lang())), images: { logo: null, bg: null }, vault: '', raw: '' };
  S.design.frameText = lang() === 'it' ? 'INQUADRAMI' : 'SCAN ME';
  let panel = 'content', scene = null, current = '', lastCheck = null;
  const batch = { mode: 'list', list: '', pattern: '', from: 1, to: 10, name: true, out: 'png', cols: 3, busy: false };
  const values = () => (S.values[S.type] = S.values[S.type] || {});
  // Password form: only in memory, never in the undo steps, in the draft or in a project.
  const lock = { p: '', p2: '', level: 'standard', show: false, busy: false, code: '', made: '' };
  let fromBoard = null; // the board item being edited

  const content = () => (S.vault ? { data: VaultQR.link(S.vault) } : plain());
  function plain() {
    if (S.raw) return { data: S.raw };
    const v = Object.assign({}, values()), T = TYPES.find((t) => t.id === S.type);
    T.fields.forEach((f) => { if (v[f.id] == null) v[f.id] = f.kind === 'select' ? f.opts[0][0] : f.kind === 'prefix' ? '+39' : ''; });
    return QRContent.build(S.type, v);
  }
  const designFor = (c) => (c.ec && S.design.ec === 'auto' ? Object.assign({}, S.design, { ec: c.ec }) : S.design);

  // ---- undo ----
  const past = [], future = []; let commitTimer = 0;
  const snap = () => ({ json: JSON.stringify({ type: S.type, values: S.values, design: S.design, vault: S.vault, raw: S.raw }), logo: S.images.logo, bg: S.images.bg });
  const same = (a, b) => a && b && a.json === b.json && a.logo === b.logo && a.bg === b.bg;
  function commit() {
    clearTimeout(commitTimer);
    const s = snap(); if (same(s, past[past.length - 1])) return;
    past.push(s); if (past.length > 80) past.shift(); future.length = 0; undoButtons();
    const d = JSON.parse(s.json); delete d.values.wifi; // no Wi-Fi passwords in the draft
    if (/^WIFI:/i.test(d.raw)) d.raw = '';
    if (d.vault) d.values = {}; // nor the readable content of a protected code
    try { sessionStorage.setItem('qr-art-draft', JSON.stringify(d)); } catch { /* storage blocked */ }
  }
  const later = () => { clearTimeout(commitTimer); commitTimer = setTimeout(commit, 450); };
  function restore(s) { const o = JSON.parse(s.json); Object.assign(S, o); S.design = QRArt.normalize(o.design); S.images = { logo: s.logo, bg: s.bg }; render(); renderPanel(); undoButtons(); }
  function undo() { commit(); if (past.length < 2) return; future.push(past.pop()); restore(past[past.length - 1]); }
  function redo() { if (!future.length) return; const s = future.pop(); past.push(s); restore(s); }
  function undoButtons() { $('undo').disabled = past.length < 2; $('redo').disabled = !future.length; }

  // ---- messages ----
  let toastTimer = 0;
  function toast(en, it, bad) {
    const t = $('toast'); t.innerHTML = ic(bad ? 'triangle-exclamation' : 'circle-check') + '<span>' + B(en, it) + '</span>';
    t.className = 'toast is-on' + (bad ? ' bad' : ''); clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast'; }, 4200);
  }

  // ---- preview ----
  let frameReq = 0, checkTimer = 0, checkSeq = 0;
  function render() { cancelAnimationFrame(frameReq); frameReq = requestAnimationFrame(paintNow); }
  function paintNow() {
    const c = content(), demo = !c.data;
    current = c.data || '';
    const s = QRArt.build(c.data || DEMO, designFor(c), S.images), msg = $('form-error');
    if (msg) { msg.innerHTML = c.error ? ic('triangle-exclamation') + L(ERRORS[c.error]) : ''; msg.hidden = !c.error; }
    fields(c);
    scene = s.ok && !demo ? s : null;
    const stage = $('stage'), cv = $('qr');
    stage.classList.toggle('is-demo', demo);
    $('too-long').hidden = s.ok; cv.hidden = !s.ok;
    document.querySelectorAll('[data-needs]').forEach((b) => { b.disabled = !scene; });
    if (s.ok) {
      const box = $('canvas-box').getBoundingClientRect(), k = Math.max(0.05, Math.min(box.width / s.w, box.height / s.h, 0.62)), dpr = Math.min(3, window.devicePixelRatio || 1);
      const w = s.w * k, h = s.h * k; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); QRArt.draw(s, x, w * dpr / s.w);
    }
    $('facts').innerHTML = scene ? B(`${s.modules} × ${s.modules} modules · correction ${s.level}`, `${s.modules} × ${s.modules} moduli · correzione ${s.level}`) : '';
    clearTimeout(checkTimer); lastCheck = null;
    if ($('format').value === 'poster') sizes(); // the number of sheets follows the shape of the frame
    if (!scene) { checkSeq++; showCheck(null); return; }
    showCheck('wait'); checkTimer = setTimeout(runCheck, 320);
  }

  // Room left in the code, smallest sensible print, and which field is too long
  function fields(c) {
    $('panel-body').querySelectorAll('[data-max]').forEach((el) => {
      const n = el.value.length, max = Number(el.dataset.max), out = el.closest('.f').querySelector('.cnt'), over = n > max; if (over || c.field === el.dataset.f) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
      if (out) { out.hidden = n < max * 0.7; out.classList.toggle('over', over); out.textContent = `${n} / ${max}`; }
    });
    const el = $('cap'); if (!el) return;
    const ask = panel === 'password' && !S.vault, data = ask ? plain().data : current, n = QRContent.bytes(data); el.hidden = !n; if (!n) return;
    const ec = c.ec || S.design.ec, max = ask ? VaultQR.MAX_BYTES : QRContent.CAPACITY[ec] || QRContent.CAPACITY.L, full = n / max, cm = scene ? Math.ceil(scene.w / scene.unit * 0.5) / 10 : 0;
    el.className = 'cap' + (full > 1 ? ' cap--over' : n > VaultQR.EASY_BYTES ? ' cap--big' : '');
    el.innerHTML = `<div><b>${B('Space used', 'Spazio usato')}</b><span>${B(`${n} of ${max} bytes`, `${n} byte su ${max}`)}</span></div><i><u style="width:${Math.min(100, Math.max(1, full * 100))}%"></u></i>
      <p>${full > 1 ? B(`Remove about ${n - max} characters.`, `Togli circa ${n - max} caratteri.`) : ask ? (n > VaultQR.EASY_BYTES ? B('It fits, but the code will be dense: print it large.', 'Ci sta, ma il codice sarà fitto: stampalo grande.') : B('Encryption adds about 80 characters to the code.', 'La cifratura aggiunge circa 80 caratteri al codice.')) : scene ? B(`Print it at least ${cm} cm wide.${n > VaultQR.EASY_BYTES ? ' It is a dense code: shorter content reads better.' : ''}`, `Stampalo largo almeno ${String(cm).replace('.', ',')} cm.${n > VaultQR.EASY_BYTES ? ' È un codice fitto: un contenuto più corto si legge meglio.' : ''}`) : ''}</p>`;
  }

  // ---- readability ----
  const CHECKS = { sharp: ['Close up', 'Da vicino'], small: ['Small or far away', 'Piccolo o lontano'], blur: ['Out of focus', 'Sfocato'], tilt: ['Tilted', 'Inclinato'], dim: ['Poor light', 'Poca luce'] };
  const grade = (score) => (score === 5 ? 'top' : score === 4 ? 'good' : score >= 2 ? 'weak' : 'bad');
  async function runCheck() {
    const id = ++checkSeq, s = scene, d = current; if (!s) return;
    try { const r = await QRCheck.run(s, d); if (id !== checkSeq || s !== scene) return; lastCheck = r; showCheck(r); } catch { if (id === checkSeq) showCheck(null); }
  }
  function showCheck(r) {
    const el = $('check'), gr = $('grade'); if (r !== 'wait') { gr.innerHTML = ''; gr.className = 'grade'; } if (!r) { el.className = 'check'; el.innerHTML = `<p class="check__idle">${ic('circle-info')}${B('Write some content: the code is then read back to check that it works.', 'Scrivi un contenuto: poi il codice viene riletto per controllare che funzioni.')}</p>`; return; }
    if (r === 'wait') { el.classList.add('is-wait'); return; }
    const g = grade(r.score), D = S.design;
    const T = { top: ['Reads very well', 'Si legge benissimo'], good: ['Reads well', 'Si legge bene'], weak: ['Hard to read', 'Si legge a fatica'], bad: ['Phones may not read it', 'I telefoni potrebbero non leggerlo'] }[g];
    gr.className = 'grade grade--' + g; gr.innerHTML = ic(r.score >= 4 ? 'circle-check' : 'triangle-exclamation') + '<span>' + B(...T) + '</span>';
    const light = QRArt.lum(D.c1) > QRArt.lum(D.bg) && D.bgMode !== 'none';
    el.className = 'check check--' + g;
    el.innerHTML = `<div class="check__head">${ic(g === 'top' || g === 'good' ? 'circle-check' : 'triangle-exclamation')}<b>${B(...T)}</b><span>${r.score}/5</span>${g === 'top' ? '' : `<button type="button" class="btn btn--sm" data-act="fix">${ic('wand-magic-sparkles')}${B('Improve', 'Migliora')}</button>`}</div>
      <ul class="check__list">${r.names.map((n, i) => `<li class="${r.passed[i] ? 'y' : 'n'}">${ic(r.passed[i] ? 'check' : 'xmark')}${B(...CHECKS[n])}</li>`).join('')}</ul>
      ${light ? `<p class="check__note">${B('Light code on a dark background: a few old readers cannot read it.', 'Codice chiaro su sfondo scuro: qualche vecchio lettore non lo legge.')}</p>` : ''}`;
  }
  function towards(hex, bg, min) {
    const dark = QRArt.lum(bg) > 0.18, v = [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16)); let out = hex;
    for (let i = 0; i < 20 && QRArt.contrast(out, bg) < min; i++) { v.forEach((x, j) => { v[j] = dark ? x * 0.86 : x + (255 - x) * 0.16; }); out = '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''); }
    return out;
  }
  async function improve() {
    const s0 = lastCheck ? lastCheck.score : 0, D = Object.assign({}, S.design), c = content(); if (!c.data) return;
    const steps = [
      () => { ['c1', 'c2', 'c3'].forEach((k) => { D[k] = towards(D[k], D.bg, 5); }); ['eyeC', 'ballC'].forEach((k) => { if (D[k]) D[k] = towards(D[k], D.bg, 5); }); },
      () => { if (D.bgMode === 'image') D.veil = Math.max(D.veil, 85); if (D.bgMode === 'photo') D.dot = Math.max(D.dot, 65); D.margin = Math.max(D.margin, 4); D.size = 100; },
      () => { D.logoSize = Math.min(D.logoSize, 20); if (D.ec === 'L') D.ec = 'auto'; },
      () => { if (['star', 'sparkle', 'heart', 'plus', 'bubbles', 'mosaic', 'small', 'diamond'].includes(D.mod)) D.mod = 'rounded'; },
      () => { if (['star', 'grid', 'diamond', 'bars'].includes(D.ball)) D.ball = 'rounded'; if (['dots', 'gaps'].includes(D.eye)) D.eye = 'rounded'; },
      () => { if (D.bgMode === 'photo') D.dot = 85; if (D.logo !== 'none') D.logoSize = 15; if (D.bgMode === 'none') D.bgMode = 'solid'; },
      () => { if (!/^(square|rounded|fluid)$/.test(D.mod)) D.mod = 'rounded'; D.eye = D.ball = 'rounded'; if (D.logo !== 'none') D.logoSize = 12; D.ec = 'M'; }, // fewer, larger dots: what dense protected codes need
      () => { D.shape = 'square'; if (D.frame === 'ring') D.frame = 'bottom'; },
    ];
    let best = { score: s0, d: null };
    for (const st of steps) {
      const before = JSON.stringify(D); st(); if (JSON.stringify(D) === before) continue;
      const s = QRArt.build(c.data, c.ec && D.ec === 'auto' ? Object.assign({}, D, { ec: c.ec }) : D, S.images); if (!s.ok) continue;
      const r = await QRCheck.run(s, c.data); if (r.score > best.score) best = { score: r.score, d: Object.assign({}, D) }; if (r.score === 5) break;
    }
    if (!best.d) return toast('This is already the best for this content: shorter content helps more.', 'Per questo contenuto è già il massimo: aiuta di più accorciarlo.', true);
    S.design = QRArt.normalize(best.d); render(); renderPanel(); commit();
    toast(`Design adjusted: now ${best.score} out of 5. Undo brings it back.`, `Grafica ritoccata: ora ${best.score} su 5. Con Annulla torni indietro.`);
  }

  // ---- building blocks of the panels ----
  const sec = (en, it, body, hint) => `<section class="grp"><h3>${B(en, it)}</h3>${hint ? `<p class="hint">${B(...hint)}</p>` : ''}${body}</section>`;
  const seg = (key, opts, val = S.design[key]) => `<div class="segs" role="group">${opts.map(([v, en, it]) => `<button type="button" data-set="${key}:${v}" aria-pressed="${val === v}">${B(en, it)}</button>`).join('')}</div>`;
  const tiles = (key, kind, list) => `<div class="tiles">${list.map(([v, en, it]) => `<button type="button" data-set="${key}:${v}" aria-pressed="${S.design[key] === v}" ${A('title', en, it)} ${A('aria-label', en, it)}>${QRArt.sample(kind, v)}</button>`).join('')}</div>`;
  const slider = (key, en, it, unit = '%') => { const [a, b] = QRArt.RANGE[key]; return `<label class="slide"><span>${B(en, it)}<output>${S.design[key]}${unit}</output></span><input type="range" min="${a}" max="${b}" value="${S.design[key]}" data-num="${key}" data-unit="${unit}"></label>`; };
  const color = (key, en, it) => `<div class="color"><span>${B(en, it)}</span><input type="color" value="${S.design[key]}" data-color="${key}" ${A('aria-label', en, it)}><input type="text" class="field hex" value="${S.design[key]}" maxlength="7" spellcheck="false" data-hex="${key}" ${A('aria-label', en + ' (hex)', it + ' (hex)')}></div>`;
  const maybeColor = (key, en, it) => (S.design[key] ? color(key, en, it) + `<button type="button" class="linkish" data-act="auto-${key}">${B('Same as the code', 'Come il codice')}</button>` : `<button type="button" class="addc" data-act="own-${key}">${ic('plus')}${B(en, it)}</button>`);

  const MODS = [['square', 'Squares', 'Quadrati'], ['rounded', 'Rounded', 'Arrotondati'], ['dots', 'Dots', 'Punti'], ['fluid', 'Fluid', 'Fluidi'], ['barsv', 'Vertical bars', 'Barre verticali'], ['barsh', 'Horizontal bars', 'Barre orizzontali'], ['classy', 'Elegant', 'Eleganti'], ['leaf', 'Leaves', 'Foglie'], ['diamond', 'Diamonds', 'Rombi'],
    ['hexagon', 'Hexagons', 'Esagoni'], ['star', 'Stars', 'Stelle'], ['sparkle', 'Sparkles', 'Scintille'], ['heart', 'Hearts', 'Cuori'], ['flower', 'Flowers', 'Fiori'], ['plus', 'Crosses', 'Croci'], ['bubbles', 'Bubbles', 'Bolle'], ['mosaic', 'Mosaic', 'Mosaico'], ['small', 'Pixels', 'Pixel']];
  const EYES = [['square', 'Square', 'Quadrato'], ['soft', 'Soft', 'Morbido'], ['rounded', 'Rounded', 'Arrotondato'], ['circle', 'Circle', 'Cerchio'], ['drop', 'Drop', 'Goccia'], ['petal', 'Petal', 'Petalo'], ['leaf', 'Leaf', 'Foglia'], ['octagon', 'Octagon', 'Ottagono'], ['dots', 'Dotted', 'A puntini'], ['gaps', 'Open corners', 'Angoli aperti']];
  const BALLS = [['square', 'Square', 'Quadrato'], ['rounded', 'Rounded', 'Arrotondato'], ['circle', 'Circle', 'Cerchio'], ['drop', 'Drop', 'Goccia'], ['leaf', 'Leaf', 'Foglia'], ['octagon', 'Octagon', 'Ottagono'], ['diamond', 'Diamond', 'Rombo'], ['star', 'Star', 'Stella'], ['heart', 'Heart', 'Cuore'], ['flower', 'Flower', 'Fiore'], ['grid', 'Dots', 'Puntini'], ['bars', 'Bars', 'Barre']];
  const FRAMES = [['none', 'None', 'Nessuna'], ['line', 'Border', 'Bordo'], ['bottom', 'Label below', 'Scritta sotto'], ['top', 'Label above', 'Scritta sopra'], ['pill', 'Button', 'Pulsante'], ['bubble', 'Speech bubble', 'Fumetto'], ['corners', 'Viewfinder', 'Mirino'], ['polaroid', 'Photo', 'Fotografia'], ['phone', 'Phone', 'Telefono'], ['ticket', 'Ticket', 'Biglietto'], ['ring', 'Round badge', 'Bollino']];
  const FONTS = [['sans', 'Clean', 'Pulito'], ['round', 'Round', 'Tondo'], ['serif', 'Classic', 'Classico'], ['mono', 'Typewriter', 'Macchina'], ['hand', 'Handwritten', 'A mano'], ['impact', 'Poster', 'Manifesto']];
  const LOGOS = 'instagram whatsapp facebook tiktok youtube x-twitter linkedin telegram spotify github discord pinterest threads twitch google paypal apple android wifi link heart star phone envelope location-dot calendar-day house cart-shopping utensils mug-hot music camera briefcase gift user paw car bicycle plane book leaf bolt dumbbell scissors stethoscope graduation-cap cake-candles ticket globe lock euro-sign'.split(' ');

  const thumb = (design) => { const s = QRArt.build(DEMO, design); return s.ok ? QRArt.toSVG(s) : ''; };

  function field(f, v) {
    const id = 'f-' + f.id, val = v[f.id], at = `id="${id}" data-f="${f.id}" data-max="${QRContent.limit(S.type, f.id)}" autocomplete="off"${f.ph ? ' ' + A('placeholder', f.ph.en, f.ph.it) : ''}`;
    if (f.kind === 'check') return `<label class="tick"><input type="checkbox" id="${id}" data-f="${f.id}" ${val ? 'checked' : ''}>${L(f.label)}</label>`;
    let box;
    if (f.kind === 'area') box = `<textarea class="field" rows="${f.rows || 3}" ${at}>${esc(val)}</textarea>`;
    else if (f.kind === 'select') box = `<select class="field" ${at}>${f.opts.map(([k, n]) => `<option value="${k}" ${k === (val || f.opts[0][0]) ? 'selected' : ''} data-en-text="${esc(n.en)}" data-it-text="${esc(n.it)}">${esc(n[lang()])}</option>`).join('')}</select>`;
    else if (f.kind === 'prefix') box = `<select class="field" ${at}>${PREFIXES.map(([c, n]) => `<option value="${c}" ${c === (val || '+39') ? 'selected' : ''}>${c} ${esc(n)}</option>`).join('')}</select>`;
    else if (f.kind === 'secret') box = `<span class="secret"><input class="field" type="password" ${at} value="${esc(val)}"><button type="button" data-act="eye" ${A('aria-label', 'Show or hide', 'Mostra o nascondi')}>${ic('eye')}</button></span>`;
    else box = `<input class="field" type="${{ datetime: 'datetime-local', tel: 'tel', email: 'email', number: 'text' }[f.kind] || 'text'}" ${f.kind === 'url' ? 'inputmode="url"' : f.kind === 'number' ? 'inputmode="decimal"' : ''} ${at} value="${esc(val)}">`;
    return `<div class="f f--${f.w || 'full'}"><label for="${id}">${L(f.label)}</label>${box}${/check|select|prefix|datetime/.test(f.kind) ? '' : '<small class="cnt" hidden></small>'}${f.hint ? `<small>${L(f.hint)}</small>` : ''}</div>`;
  }

  function sealed() {
    const lv = { 3: ['Standard level', 'Livello standard'], 6: ['High level', 'Livello alto'], 10: ['Maximum level', 'Livello massimo'] }[VaultQR.parse(S.vault).passes];
    return `<div class="locked locked--ok">${ic('lock')}<h3>${B('Protected with a password', 'Protetto con password')}</h3><p>${B(...lv)}. ${B('Now style it and download it as usual: the look does not change the content.', 'Ora dagli lo stile e scaricalo come sempre: la grafica non cambia il contenuto.')}</p>
      ${lock.made ? `<div class="made"><span>${B('Write it down now: it will not be shown again.', 'Scrivila subito: non verrà più mostrata.')}</span><code>${esc(lock.made)}</code><span class="inline"><button type="button" class="btn btn--sm" data-act="lock-copy">${ic('copy')}${B('Copy', 'Copia')}</button><button type="button" class="btn btn--sm" data-act="lock-hide">${ic('eye-slash')}${B('Done, hide it', 'Fatto, nascondila')}</button></span></div>` : ''}
      <div class="inline"><a class="btn" href="/open/#${S.vault}" target="_blank" rel="noopener">${ic('unlock')}${B('Try to open it', 'Prova ad aprirlo')}</a><button type="button" class="btn" data-act="lock-file">${ic('download')}${B('File .vaultqr', 'File .vaultqr')}</button></div>
      <button type="button" class="linkish" data-act="lock-off">${ic('pen')}${B('Change content or password', 'Cambia contenuto o password')}</button></div><div id="cap" class="cap" hidden></div>`;
  }
  function meter() {
    const el = $('l-meter'); if (!el) return; const l = VaultQR.strength(lock.p); el.dataset.level = l;
    $('l-text').innerHTML = lock.p.length > VaultQR.MAX_PASSWORD ? B(`At most ${VaultQR.MAX_PASSWORD} characters: this has ${lock.p.length}.`, `Al massimo ${VaultQR.MAX_PASSWORD} caratteri: questa ne ha ${lock.p.length}.`) : [B(`From ${VaultQR.MIN_PASSWORD} to ${VaultQR.MAX_PASSWORD} characters. A phrase of four or more words works well.`, `Da ${VaultQR.MIN_PASSWORD} a ${VaultQR.MAX_PASSWORD} caratteri. Va bene una frase di quattro o più parole.`), B('Too weak: easy to guess.', 'Troppo debole: facile da indovinare.'), B('Just enough: make it longer if the content matters.', 'Appena sufficiente: allungala se il contenuto è importante.'), B('Good.', 'Buona.'), B('Strong.', 'Forte.')][l];
  }
  function lockSay(en, it) { const m = $('l-msg'); if (m) { m.hidden = !en; m.innerHTML = en ? ic('triangle-exclamation') + B(en, it) : ''; } }
  async function lockGo() {
    const c = plain(), p = lock.p; if (!c.data || lock.busy) return;
    if (p.length < VaultQR.MIN_PASSWORD) return lockSay(`The password needs at least ${VaultQR.MIN_PASSWORD} characters.`, `La password deve avere almeno ${VaultQR.MIN_PASSWORD} caratteri.`);
    if (p.length > VaultQR.MAX_PASSWORD) return lockSay(`The password can have at most ${VaultQR.MAX_PASSWORD} characters.`, `La password può avere al massimo ${VaultQR.MAX_PASSWORD} caratteri.`);
    if (VaultQR.strength(p) < 2) return lockSay('This password is too easy to guess: choose another one.', 'Questa password è troppo facile da indovinare: scegline un’altra.');
    if (p !== lock.p2) return lockSay('The two passwords are different.', 'Le due password sono diverse.');
    commit(); lock.busy = true; renderPanel();
    try {
      const code = await VaultQR.sealAway(c.data, p, lock.level);
      if (S.vault || plain().data !== c.data) throw new Error('changed');
      lock.made = lock.auto === p ? p : ''; lock.code = code; lock.p = lock.p2 = lock.auto = ''; lock.show = false; lock.busy = false; S.vault = code;
      if (/^(SCAN ME|INQUADRAMI)$/.test(S.design.frameText)) S.design = QRArt.normalize(Object.assign({}, S.design, { frameText: lang() === 'it' ? 'PROTETTO' : 'PROTECTED' }));
      render(); renderPanel('password'); commit(); toast('Encrypted and checked: it opens with your password.', 'Cifrato e controllato: si apre con la tua password.');
    } catch (e) {
      lock.busy = false; renderPanel();
      if (e.message === 'changed') lockSay('You changed the content meanwhile: encrypt it again.', 'Nel frattempo hai cambiato il contenuto: cifralo di nuovo.');
      else lockSay('Encryption failed. Close some other tabs, reload the page and try again.', 'Cifratura non riuscita. Chiudi qualche altra scheda, ricarica la pagina e riprova.');
    }
  }

  const PANELS = {
    content() {
      if (S.vault && S.vault === lock.code) return sealed();
      if (S.vault || S.raw) return `<div class="locked">${ic(S.vault ? 'lock' : 'clock-rotate-left')}<h3>${S.vault ? B('Protected with a password', 'Protetto con password') : B('Saved content', 'Contenuto salvato')}</h3>
        <p>${S.vault ? B('This is a Vault QR: the content is already encrypted and is not shown here. Style it as you like, then download it.', 'Questo è un Vault QR: il contenuto è già cifrato e qui non si vede. Dagli lo stile che vuoi e scaricalo.') : `<code>${esc(S.raw.slice(0, 200))}</code>`}</p>
        <button type="button" class="btn" data-act="unlock">${ic('plus')}${B('Start a new code', 'Inizia un codice nuovo')}</button></div><div id="cap" class="cap" hidden></div>`;
      const T = TYPES.find((t) => t.id === S.type), v = values(), sel = Object.assign({}, v); T.fields.forEach((f) => { if (f.kind === 'select' && !sel[f.id]) sel[f.id] = f.opts[0][0]; });
      const shown = T.fields.filter((f) => !f.when || f.when(sel)), main = shown.filter((f) => !f.group), more = shown.filter((f) => f.group);
      return `<div class="types">${TYPES.map((t) => `<button type="button" data-type="${t.id}" aria-pressed="${t.id === S.type}">${ic(t.icon)}<span>${L(t.name)}</span></button>`).join('')}</div>
        <div class="form">${main.map((f) => field(f, v)).join('')}
        ${more.length ? `<details ${more.some((f) => v[f.id]) ? 'open' : ''}><summary>${L(T.group)}</summary><div class="form">${more.map((f) => field(f, v)).join('')}</div></details>` : ''}
        <p id="form-error" class="err" role="status" hidden></p>${T.note ? `<p class="hint">${L(T.note)}</p>` : ''}</div>
        <div id="cap" class="cap" hidden></div>
        <button type="button" class="go-protect" data-act="to-password">${ic('lock')}<span><b>${B('Only for some people?', 'Solo per alcune persone?')}</b>${B('Lock this content with a password', 'Chiudi questo contenuto con una password')}</span>${ic('arrow-right')}</button>`;
    },
    password() {
      if (S.vault) return S.vault === lock.code ? sealed() : PANELS.content();
      const c = plain(), n = QRContent.bytes(c.data), ok = n > 0 && n <= VaultQR.MAX_BYTES, d = lock.busy ? 'disabled' : '';
      const pass = (id, k, en, it) => `<div class="f"><label for="${id}">${B(en, it)}</label><span class="secret"><input class="field" id="${id}" type="${lock.show ? 'text' : 'password'}" data-lock="${k}" value="${esc(lock[k])}" autocomplete="new-password" spellcheck="false" ${d}><button type="button" data-act="lock-eye" ${A('aria-label', 'Show or hide', 'Mostra o nascondi')}>${ic('eye')}</button></span></div>`;
      return `<p class="hint">${B('The content is encrypted here, on your device. The code can be scanned by anyone, but it opens only with the password. Your design stays the same.', 'Il contenuto viene cifrato qui, sul tuo dispositivo. Chiunque può inquadrare il codice, ma si apre solo con la password. La tua grafica resta uguale.')}</p>
        ${ok ? '' : `<button type="button" class="go-protect" data-act="to-content">${ic(n ? 'triangle-exclamation' : 'pen')}<span><b>${n ? B('The content is too long', 'Il contenuto è troppo lungo') : B('Write the content first', 'Scrivi prima il contenuto')}</b>${n ? B(`With a password it can be at most ${VaultQR.MAX_BYTES} bytes.`, `Con la password può arrivare a ${VaultQR.MAX_BYTES} byte.`) : c.error ? L(ERRORS[c.error]) : B('A link, a text, a Wi-Fi network or anything else.', 'Un link, un testo, una rete Wi-Fi o qualsiasi altra cosa.')}</span>${ic('arrow-right')}</button>`}
        <div class="grp">${pass('l-p', 'p', 'Password', 'Password')}<div class="meter" id="l-meter"><i></i><i></i><i></i><i></i></div><p class="hint" id="l-text"></p>${pass('l-p2', 'p2', 'Repeat the password', 'Ripeti la password')}
        <button type="button" class="linkish" data-act="lock-gen" ${d}>${ic('wand-magic-sparkles')}${B('Create a strong password', 'Crea una password forte')}</button></div>
        ${sec('Security level', 'Livello di sicurezza', `<div class="segs segs--col">${[['standard', 'Standard', 'Standard', 'Opens in about a second', 'Si apre in circa un secondo'], ['high', 'High', 'Alta', 'Twice the work for whoever tries to guess', 'Il doppio del lavoro per chi prova a indovinare'], ['max', 'Maximum', 'Massima', 'Over three times: a few seconds on older phones', 'Più del triplo: qualche secondo sui telefoni vecchi']].map(([v, en, it, a, b]) => `<button type="button" data-level="${v}" aria-pressed="${lock.level === v}" ${d}>${ic('shield-halved')}<span>${B(en, it)}<small>${B(a, b)}</small></span></button>`).join('')}</div>`, ['A long password matters more than the level.', 'Una password lunga conta più del livello.'])}
        <div id="cap" class="cap" hidden></div>
        <button type="button" class="btn btn--primary wide" data-act="lock-go" ${ok && !lock.busy ? '' : 'disabled'}>${ic('lock')}${lock.busy ? B('Encrypting…', 'Cifratura in corso…') : B('Encrypt this code', 'Cifra questo codice')}</button>
        <p id="l-msg" class="err" role="status" hidden></p>
        <p class="hint">${B('Nobody can recover a lost password, not even us.', 'Nessuno può recuperare una password persa, nemmeno noi.')}</p>`;
    },
    templates() {
      const mine = store.get('qr-art-styles', []);
      return `<p class="hint">${B('Choose a starting point: your content stays the same and every detail can still be changed.', 'Scegli un punto di partenza: il contenuto resta quello e ogni dettaglio si può ancora cambiare.')}</p>
        <div class="thumbs">${QRTemplates.list.map((t) => `<button type="button" data-tpl="${t.id}">${thumb(QRTemplates.design(t, lang()))}<span>${L(t.name)}</span></button>`).join('')}</div>
        ${sec('My styles', 'I miei stili', `${mine.length ? `<div class="thumbs">${mine.map((m, i) => `<div class="mine"><button type="button" data-mine="${i}">${thumb(m.design)}<span>${esc(m.name)}</span></button><button type="button" class="x" data-unmine="${i}" ${A('aria-label', 'Delete style', 'Elimina stile')}>${ic('xmark')}</button></div>`).join('')}</div>` : ''}
        <div class="inline"><input class="field" id="style-name" maxlength="30" ${A('placeholder', 'Name of the style', 'Nome dello stile')} ${A('aria-label', 'Name of the style', 'Nome dello stile')}><button type="button" class="btn" data-act="save-style">${ic('floppy-disk')}${B('Save', 'Salva')}</button></div>`, ['Save the current look to use it again. Uploaded pictures are not included.', 'Salva la grafica attuale per riusarla. Le immagini caricate non sono comprese.'])}`;
    },
    shapes() {
      return sec('Dots', 'Puntini', tiles('mod', 'mod', MODS) + (['fluid', 'classy', 'small'].includes(S.design.mod) ? '' : slider('size', 'Dot size', 'Grandezza dei puntini')))
        + sec('Corners', 'Angoli', tiles('eye', 'eye', EYES)) + sec('Centre of the corners', 'Centro degli angoli', tiles('ball', 'ball', BALLS))
        + sec('Outline', 'Sagoma', seg('shape', [['square', 'Square', 'Quadrata'], ['circle', 'Round', 'Rotonda']]), ['Round adds decorative dots around the code: they carry no data.', 'Rotonda aggiunge puntini decorativi attorno al codice: non contengono dati.'])
        + sec('Space', 'Spazio', slider('margin', 'Margin around the code', 'Margine attorno al codice', '') + slider('round', 'Rounded card corners', 'Angoli del riquadro arrotondati', ''))
        + sec('Error correction', 'Correzione degli errori', seg('ec', [['auto', 'Automatic', 'Automatica'], ['L', 'L 7%', 'L 7%'], ['M', 'M 15%', 'M 15%'], ['Q', 'Q 25%', 'Q 25%'], ['H', 'H 30%', 'H 30%']]), ['How much of the code can be dirty or covered. Higher means more dots.', 'Quanta parte del codice può essere sporca o coperta. Più è alta, più puntini servono.']);
    },
    colors() {
      const D = S.design, two = D.mode !== 'solid';
      return sec('Ready palettes', 'Abbinamenti pronti', `<div class="pals">${QRTemplates.PALETTES.map((p, i) => `<button type="button" data-pal="${i}" style="background:${p[2]}" aria-label="${B('Palette', 'Abbinamento').replace(/<[^>]+>/g, ' ')} ${i + 1}"><i style="background:${p[0]}"></i><i style="background:${p[1]}"></i></button>`).join('')}</div>`)
        + sec('Colour of the code', 'Colore del codice', seg('mode', [['solid', 'Single', 'Unico'], ['linear', 'Gradient', 'Sfumato'], ['radial', 'From centre', 'Dal centro'], ['multi', 'Mixed', 'Misto']])
          + color('c1', two ? 'Colour 1' : 'Colour', two ? 'Colore 1' : 'Colore') + (two ? color('c2', 'Colour 2', 'Colore 2') : '') + (D.mode === 'multi' ? color('c3', 'Colour 3', 'Colore 3') : '') + (D.mode === 'linear' ? slider('angle', 'Direction', 'Direzione', '°') : ''))
        + sec('Corners in another colour', 'Angoli di un altro colore', maybeColor('eyeC', 'Outer part', 'Parte esterna') + maybeColor('ballC', 'Centre', 'Centro'));
    },
    background() {
      const D = S.design, pic = D.bgMode === 'image' || D.bgMode === 'photo';
      return sec('Type of background', 'Tipo di sfondo', `<div class="segs segs--col">${[['solid', 'square', 'Colour', 'Colore', '', ''], ['gradient', 'circle-half-stroke', 'Gradient', 'Sfumatura', '', ''], ['none', 'ban', 'Transparent', 'Trasparente', 'to place it on your own graphics', 'per metterlo sulla tua grafica'], ['image', 'image', 'Picture behind', 'Immagine dietro', 'faded, under a normal code', 'velata, sotto un codice normale'], ['photo', 'wand-magic-sparkles', 'Picture inside the code', 'Immagine dentro il codice', 'the picture stays visible between the dots', 'l’immagine resta visibile fra i puntini']]
        .map(([v, i, en, it, a, b]) => `<button type="button" data-set="bgMode:${v}" aria-pressed="${D.bgMode === v}">${ic(i)}<span>${B(en, it)}${a ? `<small>${B(a, b)}</small>` : ''}</span></button>`).join('')}</div>`)
        + (pic ? sec('Picture', 'Immagine', `<label class="drop">${S.images.bg ? `<img src="${S.images.bg.src}" alt="">` : ic('image')}<span>${S.images.bg ? B('Change picture', 'Cambia immagine') : B('Choose a picture', 'Scegli un’immagine')}</span><input type="file" accept="image/*" data-file="bg"></label>${D.bgMode === 'image' ? slider('veil', 'Veil over the picture', 'Velo sopra l’immagine') : slider('dot', 'Dot size', 'Grandezza dei puntini')}`, D.bgMode === 'photo' ? ['Smaller dots show more of the picture, larger ones read better. Clear, bright pictures work best.', 'Puntini piccoli mostrano di più l’immagine, grandi si leggono meglio. Vanno bene le immagini nitide e luminose.'] : null) : '')
        + (D.bgMode === 'none' ? '' : sec('Colours', 'Colori', color('bg', D.bgMode === 'image' ? 'Colour of the veil' : 'Background', D.bgMode === 'image' ? 'Colore del velo' : 'Sfondo') + (D.bgMode === 'gradient' ? color('bg2', 'Second colour', 'Secondo colore') + slider('bgAngle', 'Direction', 'Direzione', '°') : '')));
    },
    logo() {
      const D = S.design;
      return `<div class="segs segs--3"><button type="button" data-set="logo:none" aria-pressed="${D.logo === 'none'}">${ic('ban')}${B('No logo', 'Nessun logo')}</button><label class="fakebtn" ${D.logo === 'image' ? 'data-on' : ''}>${ic('image')}${B('Your logo', 'Il tuo logo')}<input type="file" accept="image/*" data-file="logo"></label><button type="button" data-set="logo:text" aria-pressed="${D.logo === 'text'}">${ic('font')}${B('Initials or emoji', 'Iniziali o emoji')}</button></div>`
        + (D.logo === 'text' ? `<div class="f"><label for="logo-text">${B('Up to 4 characters', 'Fino a 4 caratteri')}</label><input class="field" id="logo-text" data-text="logoText" value="${esc(D.logoText)}" maxlength="12"></div>` : '')
        + (D.logo === 'none' ? '' : sec('Look of the logo', 'Aspetto del logo', slider('logoSize', 'Size', 'Grandezza') + seg('logoPlate', [['square', 'Square base', 'Base quadrata'], ['circle', 'Round base', 'Base rotonda'], ['none', 'No base', 'Senza base']])
          + (D.logo === 'image' ? '' : (D.logoC ? color('logoC', 'Colour', 'Colore') + `<button type="button" class="linkish" data-act="auto-logoC">${B('Original colour', 'Colore originale')}</button>` : `<button type="button" class="addc" data-act="own-logoC">${ic('plus')}${B('Change its colour', 'Cambia il suo colore')}</button>`))))
        + sec('Icons', 'Icone', `<div class="icons">${LOGOS.map((n) => `<button type="button" data-set="logo:icon:${n}" aria-pressed="${D.logo === 'icon:' + n}" title="${n}" aria-label="${n}">${ic(n)}</button>`).join('')}</div>`);
    },
    frame() {
      const D = S.design, base = QRArt.normalize({ c1: '#0b1220', frameC: '#1f5eff', frameText: 'QR', mod: 'square' });
      return `<div class="thumbs thumbs--frames">${FRAMES.map(([v, en, it]) => `<button type="button" data-set="frame:${v}" aria-pressed="${D.frame === v}">${thumb(Object.assign({}, base, { frame: v, frameText: v === 'line' || v === 'none' ? '' : 'SCAN ME' }))}<span>${B(en, it)}</span></button>`).join('')}</div>`
        + (D.frame === 'none' ? '' : sec('Text and colour', 'Testo e colore', (D.frame === 'line' ? '' : `<div class="f"><label for="frame-text">${B('Text', 'Testo')}</label><input class="field" id="frame-text" data-text="frameText" maxlength="40" value="${esc(D.frameText)}"></div>
          <div class="segs segs--fonts">${FONTS.map(([v, en, it]) => `<button type="button" data-set="font:${v}" aria-pressed="${D.font === v}" style="font-family:${esc(QRArt.FONTS[v])}">${B(en, it)}</button>`).join('')}</div>`) + color('frameC', 'Colour of the frame', 'Colore della cornice')));
    },
    batch() {
      const n = batchItems().length;
      return `<p class="hint">${B('Many codes at once, all with the current look: tables, shelves, rooms, name badges.', 'Tanti codici in una volta, tutti con la grafica attuale: tavoli, scaffali, stanze, cartellini.')}</p>
        <div class="segs">${[['list', 'From a list', 'Da un elenco'], ['numbers', 'Numbered', 'Numerati']].map(([v, en, it]) => `<button type="button" data-batch="mode:${v}" aria-pressed="${batch.mode === v}">${B(en, it)}</button>`).join('')}</div>
        ${batch.mode === 'list' ? `<div class="f"><label for="b-list">${B('One per line: name; content', 'Uno per riga: nome; contenuto')}</label><textarea class="field mono" rows="8" id="b-list" data-b="list" spellcheck="false" ${A('placeholder', 'Room 1; https://www.example.com/1\nRoom 2; https://www.example.com/2', 'Sala 1; https://www.esempio.com/1\nSala 2; https://www.esempio.com/2')}>${esc(batch.list)}</textarea></div><label class="linkish">${ic('file-arrow-up')}${B('Open a CSV or text file', 'Apri un file CSV o di testo')}<input type="file" accept=".csv,.txt,text/*" data-file="csv"></label>`
          : `<div class="f"><label for="b-pat">${B('Content, with {n} in place of the number', 'Contenuto, con {n} al posto del numero')}</label><input class="field" id="b-pat" data-b="pattern" value="${esc(batch.pattern)}" ${A('placeholder', 'https://www.example.com/table/{n}', 'https://www.esempio.com/tavolo/{n}')}></div><div class="form"><div class="f f--half"><label for="b-from">${B('From', 'Da')}</label><input class="field" type="number" min="0" id="b-from" data-b="from" value="${batch.from}"></div><div class="f f--half"><label for="b-to">${B('To', 'A')}</label><input class="field" type="number" min="0" id="b-to" data-b="to" value="${batch.to}"></div></div>`}
        <label class="tick"><input type="checkbox" data-b="name" ${batch.name ? 'checked' : ''}>${B('Write the name or number in the frame', 'Scrivi il nome o il numero nella cornice')}</label>
        ${sec('Files', 'File', `<div class="segs segs--col">${[['png', 'ZIP with PNG pictures', 'ZIP con immagini PNG'], ['svg', 'ZIP with SVG files', 'ZIP con file SVG'], ['pdf', 'A4 sheets to print (PDF)', 'Fogli A4 da stampare (PDF)']].map(([v, en, it]) => `<button type="button" data-batch="out:${v}" aria-pressed="${batch.out === v}"><span>${B(en, it)}</span></button>`).join('')}</div>
        ${batch.out === 'pdf' ? `<div class="segs">${[2, 3, 4, 5].map((c) => `<button type="button" data-batch="cols:${c}" aria-pressed="${batch.cols === c}">${B(c + ' per row', c + ' per riga')}</button>`).join('')}</div>` : ''}`)}
        <button type="button" class="btn btn--primary btn--lg wide" id="b-go" data-act="batch" ${n && !batch.busy ? '' : 'disabled'}>${ic('download')}<span id="b-label">${batchLabel(n)}</span></button><p id="b-msg" class="hint" role="status"></p>`;
    },
    saved() {
      const h = history();
      return `<p class="hint">${B('The codes you download or save are listed here, only in this browser. If the computer is shared, clear the list.', 'I codici che scarichi o salvi compaiono qui, solo in questo browser. Se il computer è condiviso, svuota l’elenco.')}</p>
        ${h.length ? `<div class="hist">${h.map((x, i) => { const t = TYPES.find((y) => y.id === x.type); return `<div><button type="button" class="hist__open" data-hist="${i}">${thumb(x.design || {})}<span><b>${x.vault ? 'Vault QR' : t ? L(t.name) : B('Code', 'Codice')}</b><small>${esc(x.vault ? '' : String(x.data || '').slice(0, 90))}</small><small>${new Date(x.savedAt || 0).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB')}</small></span></button><button type="button" class="x" data-unhist="${i}" ${A('aria-label', 'Remove', 'Rimuovi')}>${ic('xmark')}</button></div>`; }).join('')}</div>
        <button type="button" class="linkish bad" data-act="clear-hist">${ic('trash')}${B('Clear the list', 'Svuota l’elenco')}</button>` : `<div class="none">${ic('clock-rotate-left')}<p>${B('Nothing saved yet.', 'Ancora niente di salvato.')}</p></div>`}
        ${sec('Project file', 'File di progetto', `<div class="inline"><button type="button" class="btn" data-act="export">${ic('floppy-disk')}${B('Save project', 'Salva progetto')}</button><label class="btn">${ic('folder-open')}${B('Open project', 'Apri progetto')}<input type="file" accept=".qrart,application/json" data-file="project"></label></div>`, ['Content, design and pictures in one .qrart file, to continue later or on another computer. The file is not encrypted.', 'Contenuto, grafica e immagini in un file .qrart, per continuare più tardi o su un altro computer. Il file non è cifrato.'])}`;
    },
  };
  const RAIL = [['content', 'qrcode', 'Content', 'Contenuto'], ['password', 'lock', 'Password', 'Password'], ['templates', 'swatchbook', 'Templates', 'Modelli'], ['shapes', 'shapes', 'Shapes', 'Forme'], ['colors', 'palette', 'Colours', 'Colori'], ['background', 'image', 'Background', 'Sfondo'], ['logo', 'star', 'Logo', 'Logo'], ['frame', 'crop-simple', 'Frame', 'Cornice'], ['batch', 'layer-group', 'Series', 'Serie'], ['saved', 'clock-rotate-left', 'Saved', 'Salvati']];

  function renderPanel(name) {
    const same = !name || name === panel; if (name) panel = name;
    const el = $('panel-body'), act = document.activeElement, keep = act && el.contains(act) ? ['data-set', 'data-batch', 'data-type', 'data-f'].map((a) => act.getAttribute(a) && `[${a}="${act.getAttribute(a)}"]`).find(Boolean) : null, top = $('panel').scrollTop;
    const r = RAIL.find((x) => x[0] === panel);
    $('panel-title').innerHTML = B(r[2], r[3]); el.innerHTML = PANELS[panel](); el.dataset.panel = panel;
    document.querySelectorAll('#rail button').forEach((b) => { if (b.dataset.panel === panel) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    $('panel').scrollTop = same ? top : 0;
    if (keep) { const k = el.querySelector(keep); if (k) k.focus({ preventScroll: true }); }
    if (panel === 'content' || panel === 'password') { render(); meter(); }
  }

  function setDesign(patch, rerender = true) { // a click is one undo step, typing and sliders are grouped
    if (rerender) commit();
    S.design = QRArt.normalize(Object.assign({}, S.design, patch)); render();
    if (rerender) { renderPanel(); commit(); } else later();
  }

  function useTemplate(t) { // a text written by the person stays
    const mine = S.design.frameText; S.design = QRArt.normalize(Object.assign({ frameText: mine }, QRTemplates.design(t, lang()), QRTemplates.own(mine) ? { frameText: mine } : {}));
  }

  // ---- history and projects ----
  function history() { const h = store.get('qr-art-history', []); return Array.isArray(h) ? h.filter((x) => x && typeof x === 'object' && x.data) : []; }
  function remember(tell) {
    if (!scene) return;
    const d = Object.assign({}, S.design); if (d.logo === 'image') d.logo = 'none'; if (d.bgMode === 'photo' || d.bgMode === 'image') d.bgMode = 'solid';
    const item = { v: 3, type: S.type, values: S.vault || S.raw ? null : values(), vault: S.vault || undefined, data: current, design: d, savedAt: Date.now() };
    const done = store.set('qr-art-history', [item].concat(history().filter((x) => x.data !== current)).slice(0, 24));
    if (tell) toast(...(done ? ['Saved in this browser.', 'Salvato in questo browser.'] : ['The browser does not allow saving.', 'Il browser non consente di salvare.', true]));
    if (panel === 'saved') renderPanel();
  }
  function put(o) { // a content from the history, a project or a draft
    S.vault = ''; S.raw = ''; const known = TYPES.some((t) => t.id === o.type);
    if (o.vault) { try { VaultQR.parse(o.vault); S.vault = String(o.vault).slice(String(o.vault).indexOf('VQR1.')); } catch { /* not valid */ } }
    else if (known && o.values && typeof o.values === 'object') { S.type = o.type; const v = {}; TYPES.find((t) => t.id === o.type).fields.forEach((f) => { const x = o.values[f.id]; if (typeof x === 'string' || typeof x === 'boolean') v[f.id] = x; }); S.values[o.type] = v; }
    else if (typeof o.data === 'string') S.raw = o.data;
    if (o.design) S.design = QRArt.normalize(o.design);
  }
  async function openProject(file) {
    try {
      const o = JSON.parse(await file.text()); if (!o || o.app !== 'qr-art-studio') throw new Error('file');
      const [logo, bg] = await Promise.all([fromData(o.logo, 600), fromData(o.bg, 1400, true)]);
      S.images = { logo, bg }; put(o); renderPanel('content'); commit(); toast('Project opened.', 'Progetto aperto.');
    } catch { toast('This is not a QR Art Studio project.', 'Questo non è un progetto di QR Art Studio.', true); }
  }
  function exportProject() {
    const o = { app: 'qr-art-studio', v: 3, type: S.type, values: S.vault || S.raw ? null : values(), vault: S.vault || undefined, data: S.raw || undefined, design: S.design, logo: S.design.logo === 'image' && S.images.logo ? S.images.logo.src : null, bg: S.images.bg && /image|photo/.test(S.design.bgMode) ? S.images.bg.src : null };
    QRExport.save(new Blob([JSON.stringify(o)], { type: 'application/json' }), 'qr-art-studio.qrart');
  }

  // ---- downloads ----
  const stampName = () => `qr-${S.vault ? 'vault' : S.raw ? 'code' : S.type}-${new Date().toISOString().slice(0, 10)}`;
  function sizes() {
    const f = $('format').value, s = $('size'), old = s.value;
    s.innerHTML = f === 'pdf' ? [3, 5, 8, 10, 15, 20, 30, 50, 70, 100, 200].map((c) => `<option value="${c}" ${c === 10 ? 'selected' : ''}>${c} cm</option>`).join('') : f === 'poster' ? [40, 60, 80, 100, 150, 200].map((c) => { const h = (scene || { w: 1, h: 1 }), t = QRPdf.tiles(c * 10, c * 10 * h.h / h.w); return `<option value="${c}">${c} cm · ${t.n} ${lang() === 'it' ? 'fogli' : 'sheets'}</option>`; }).join('') : f === 'svg' ? `<option value="0">${lang() === 'it' ? 'Qualsiasi' : 'Any size'}</option>` : [512, 1024, 2048, 4096, 8192, 16384].filter((p) => f !== 'webp' || p <= 8192).map((p) => `<option value="${p}" ${p === 1024 ? 'selected' : ''}>${p} px${p >= 4096 ? ` (${p / 1024}K)` : ''}</option>`).join('');
    s.disabled = f === 'svg'; if ([...s.options].some((o) => o.value === old)) s.value = old;
  }
  let saving = false;
  async function download() {
    if (!scene || saving) return;
    const f = $('format').value, n = Number($('size').value), s = scene;
    if (lastCheck && lastCheck.score < 2 && !confirm(lang() === 'it' ? 'Il controllo non riesce quasi mai a leggere questo codice. Scaricarlo lo stesso?' : 'The check can hardly ever read this code. Download it anyway?')) return;
    saving = true; if (n >= 8192) { toast('Creating a very large picture: it can take a few seconds.', 'Sto creando un’immagine molto grande: può volerci qualche secondo.'); await new Promise((r) => setTimeout(r, 60)); }
    try {
      QRExport.save(f === 'pdf' ? await QRPdf.one(s, n) : f === 'poster' ? await QRPdf.poster(s, n) : await QRExport.image(s, f, n), `${stampName()}.${f === 'poster' ? 'poster.pdf' : f}`);
      remember(false); toast(...(f === 'poster' ? ['Poster downloaded: print the sheets at 100%, cut along the marks and join them.', 'Poster scaricato: stampa i fogli al 100%, taglia lungo i segni e uniscili.'] : [`${f.toUpperCase()} file downloaded.`, `File ${f.toUpperCase()} scaricato.`]));
    } catch { toast('This device cannot create such a large picture. Choose PNG or a smaller size, or SVG and PDF, which stay sharp at any size.', 'Questo dispositivo non riesce a creare un’immagine così grande. Scegli PNG o una misura più piccola, oppure SVG e PDF, nitidi a ogni grandezza.', true); } finally { saving = false; }
  }
  async function copyImage() {
    if (!scene) return;
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': QRExport.image(scene, 'png', 1024) })]); toast('Picture copied: paste it where you need it.', 'Immagine copiata: incollala dove ti serve.'); }
    catch { toast('The browser does not allow copying pictures.', 'Il browser non consente di copiare immagini.', true); }
  }
  async function share() {
    if (!scene) return;
    try { await navigator.share({ files: [new File([await QRExport.image(scene, 'png', 1024)], stampName() + '.png', { type: 'image/png' })] }); } catch (e) { if (e.name !== 'AbortError') toast('Sharing did not work.', 'Condivisione non riuscita.', true); }
  }

  // ---- the board: this code goes there, or comes back changed ----
  function boardLink(x) {
    fromBoard = x; try { if (x) sessionStorage.setItem('qr-art-edit', JSON.stringify(x)); else sessionStorage.removeItem('qr-art-edit'); } catch { /* storage blocked */ }
    $('to-board').classList.toggle('btn--primary', !!x); $('to-board').innerHTML = ic(x ? 'check' : 'diagram-project') + '<span>' + (x ? B('Update the board', 'Aggiorna la tavola') : B('To the board', 'Sulla tavola')) + '</span>';
  }
  async function toBoard() {
    if (!scene) return; const D = S.design;
    try {
      await QRStore.send('add', { data: current, type: S.type, values: S.vault || S.raw ? null : values(), design: D, logo: D.logo === 'image' && S.images.logo ? S.images.logo.src : null, bg: /image|photo/.test(D.bgMode) && S.images.bg ? S.images.bg.src : null, edit: fromBoard });
      boardLink(null); location.href = '/board/?add=1';
    } catch { toast('The browser does not allow saving, so the board cannot be used here.', 'Il browser non consente di salvare, quindi qui la tavola non si può usare.', true); }
  }

  // ---- series ----
  const MAX = 300;
  const asContent = QRContent.asContent;
  function batchItems() {
    if (batch.mode === 'numbers') {
      const a = Math.trunc(Number(batch.from)), b = Math.trunc(Number(batch.to)); if (!batch.pattern.includes('{n}') || !isFinite(a) || !isFinite(b) || a < 0 || b < a) return [];
      return Array.from({ length: Math.min(b - a + 1, MAX + 1) }, (_, i) => ({ name: String(a + i), data: asContent(batch.pattern.trim().replaceAll('{n}', String(a + i))) }));
    }
    return QRContent.lines(batch.list, MAX + 1).map((x, i) => ({ name: x.name || String(i + 1), data: x.data }));
  }
  const batchLabel = (n) => (n > MAX ? B(`At most ${MAX} at a time`, `Al massimo ${MAX} per volta`) : n === 0 ? B('Create the codes', 'Crea i codici') : n === 1 ? B('Create 1 code', 'Crea 1 codice') : B(`Create ${n} codes`, `Crea ${n} codici`));
  function batchButton() { const n = batchItems().length, b = $('b-go'); if (b) { b.disabled = !n || n > MAX || batch.busy; $('b-label').innerHTML = batchLabel(n); } }
  async function runBatch() {
    const items = batchItems(); if (!items.length || items.length > MAX || batch.busy) return;
    batch.busy = true; batchButton();
    const say = (h) => { const m = $('b-msg'); if (m) m.innerHTML = h; };
    const tick = async (i) => { say(B(`${i} of ${items.length}`, `${i} di ${items.length}`)); await new Promise((r) => setTimeout(r)); };
    const D = Object.assign({}, S.design), numbered = batch.mode === 'numbers', images = S.images, bad = [], good = [], used = new Set();
    if (batch.name && D.frame === 'none') D.frame = 'pill';
    try {
      items.forEach((x) => {
        const text = !batch.name || D.frame === 'line' ? D.frameText : numbered && S.design.frame !== 'none' && D.frameText.trim() ? (D.frameText.includes('{n}') ? D.frameText.replaceAll('{n}', x.name) : `${D.frameText} ${x.name}`) : x.name;
        const s = QRArt.build(x.data, Object.assign({}, D, { frameText: text }), images); if (s.ok) good.push([x, s]); else bad.push(x.name);
      });
      if (!good.length) throw new Error('empty');
      if (batch.out === 'pdf') QRExport.save(await QRPdf.sheet(good.map((g) => g[1]), batch.cols, tick), 'qr-series.pdf');
      else {
        const files = [];
        for (const [x, s] of good) {
          const base = x.name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+|[. ]+$/g, '').slice(0, 60) || 'qr'; let n = base, k = 2; while (used.has(n.toLowerCase())) n = `${base}-${k++}`; used.add(n.toLowerCase());
          files.push({ name: `${n}.${batch.out}`, data: new Uint8Array(await (await QRExport.image(s, batch.out, 1024)).arrayBuffer()) }); await tick(files.length);
        }
        QRExport.save(QRExport.zip(files), 'qr-series.zip');
      }
      say(bad.length ? B(`${good.length} created. Too long, left out: ${bad.join(', ')}`, `${good.length} creati. Troppo lunghi, esclusi: ${bad.join(', ')}`) : B(`${good.length} codes created. Try one with your phone before printing them all.`, `${good.length} codici creati. Provane uno col telefono prima di stamparli tutti.`));
    } catch { say(B('It did not work: check the list.', 'Non ha funzionato: controlla l’elenco.')); }
    batch.busy = false; batchButton();
  }

  // ---- random design ----
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function surprise() {
    const p = pick(QRTemplates.PALETTES), safe = MODS.map((m) => m[0]).filter((m) => m !== 'small'), fr = pick(['none', 'none', 'none', 'line', 'bottom', 'pill', 'corners', 'bubble', 'ticket', 'phone', 'polaroid']);
    setDesign({ mod: pick(safe), size: 100, eye: pick(EYES)[0], ball: pick(BALLS)[0], shape: Math.random() < 0.25 ? 'circle' : 'square', mode: pick(['solid', 'solid', 'linear', 'radial']), c1: p[0], c2: p[1], c3: p[0], angle: pick([0, 45, 90, 135]), eyeC: Math.random() < 0.4 ? p[1] : null, ballC: Math.random() < 0.3 ? p[0] : null,
      bg: p[2], bgMode: S.images.bg && S.design.bgMode === 'photo' ? 'photo' : 'solid', frame: fr, frameC: p[QRArt.contrast(p[0], p[2]) > 4 ? 0 : 1], font: pick(FONTS)[0] });
  }

  // ---- events ----
  $('rail').innerHTML = RAIL.map(([id, i, en, it]) => `<button type="button" data-panel="${id}">${ic(i)}<span>${B(en, it)}</span></button>`).join('');
  $('rail').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; renderPanel(b.dataset.panel); b.scrollIntoView({ block: 'nearest', inline: 'center' }); });

  const ACT = {
    fix: improve, batch: runBatch, export: exportProject,
    'to-password'() { renderPanel('password'); $('l-p') && $('l-p').focus({ preventScroll: true }); }, 'to-content'() { renderPanel('content'); },
    unlock() { S.vault = ''; S.raw = ''; renderPanel(); commit(); },
    'lock-go': lockGo, 'lock-eye'() { lock.show = !lock.show; renderPanel(); }, 'lock-hide'() { lock.made = ''; renderPanel(); },
    'lock-gen'() { lock.auto = lock.p = lock.p2 = VaultQR.generate(); lock.show = true; renderPanel(); },
    async 'lock-copy'() { try { await navigator.clipboard.writeText(lock.made); toast('Password copied.', 'Password copiata.'); } catch { toast('Select it and copy it by hand.', 'Selezionala e copiala a mano.', true); } },
    'lock-off'() { S.vault = ''; lock.made = ''; renderPanel('content'); commit(); toast('The code has no password now: encrypt it again when you have finished.', 'Ora il codice è senza password: cifralo di nuovo quando hai finito.', true); },
    'lock-file'() { QRExport.save(new Blob([S.vault + '\n'], { type: 'application/octet-stream' }), stampName() + '.vaultqr'); },
    'save-style'() {
      const list = store.get('qr-art-styles', []), d = Object.assign({}, S.design); if (d.logo === 'image') d.logo = 'none'; if (/image|photo/.test(d.bgMode)) d.bgMode = 'solid';
      list.unshift({ name: ($('style-name').value.trim() || (lang() === 'it' ? 'Stile' : 'Style') + ' ' + (list.length + 1)).slice(0, 30), design: d });
      if (store.set('qr-art-styles', list.slice(0, 24))) { renderPanel(); toast('Style saved.', 'Stile salvato.'); } else toast('The browser does not allow saving.', 'Il browser non consente di salvare.', true);
    },
    'clear-hist'() { if (!confirm(lang() === 'it' ? 'Svuotare l’elenco dei codici salvati?' : 'Clear the list of saved codes?')) return; try { localStorage.removeItem('qr-art-history'); } catch { /* storage blocked */ } renderPanel(); },
    eye() { const i = $('panel-body').querySelector('.secret input'); i.type = i.type === 'password' ? 'text' : 'password'; },
  };
  ['eyeC', 'ballC', 'logoC'].forEach((k) => { ACT['own-' + k] = () => setDesign({ [k]: k === 'ballC' && S.design.eyeC ? S.design.eyeC : S.design.c1 }); ACT['auto-' + k] = () => setDesign({ [k]: null }); });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act],[data-set],[data-type],[data-tpl],[data-mine],[data-unmine],[data-pal],[data-hist],[data-unhist],[data-batch],[data-level]'); if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.act) return ACT[d.act] && ACT[d.act]();
    if (d.level) { lock.level = d.level; return renderPanel(); }
    if (d.type) { commit(); S.type = d.type; renderPanel(); return commit(); }
    if (d.set) { const i = d.set.indexOf(':'), k = d.set.slice(0, i), v = d.set.slice(i + 1); setDesign({ [k]: v }); if (k === 'logo' && v === 'text') $('logo-text').focus(); if (k === 'bgMode' && /image|photo/.test(v) && !S.images.bg) $('panel-body').querySelector('[data-file="bg"]').click(); return; }
    if (d.tpl) { const t = QRTemplates.list.find((x) => x.id === d.tpl); useTemplate(t); render(); return commit(); }
    if (d.mine) { S.design = QRArt.normalize(store.get('qr-art-styles', [])[d.mine].design); render(); return commit(); }
    if (d.unmine) { const l = store.get('qr-art-styles', []); l.splice(d.unmine, 1); store.set('qr-art-styles', l); return renderPanel(); }
    if (d.pal) { const p = QRTemplates.PALETTES[d.pal]; return setDesign({ c1: p[0], c2: p[1], c3: p[0], bg: p[2], eyeC: null, ballC: null, frameC: p[0] === '#ffe08a' ? p[2] : p[0], bgMode: S.design.bgMode === 'none' ? 'solid' : S.design.bgMode }); }
    if (d.hist) { put(history()[d.hist]); renderPanel('content'); return commit(); }
    if (d.unhist) { const h = history(); h.splice(d.unhist, 1); store.set('qr-art-history', h); return renderPanel(); }
    if (d.batch) { const [k, v] = d.batch.split(':'); batch[k] = k === 'cols' ? Number(v) : v; renderPanel(); }
  });
  $('panel').addEventListener('input', (e) => {
    const t = e.target, d = t.dataset;
    if (d.f) { values()[d.f] = t.type === 'checkbox' ? t.checked : t.value; if (S.type === 'wifi' && d.f === 'sec') renderPanel(); render(); return later(); }
    if (d.lock) { lock[d.lock] = t.value; lockSay(); return meter(); }
    if (d.num) { t.closest('.slide').querySelector('output').textContent = t.value + d.unit; return setDesign({ [d.num]: Number(t.value) }, false); }
    if (d.color) { const h = t.parentNode.querySelector('[data-hex]'); h.value = t.value; h.removeAttribute('aria-invalid'); return setDesign({ [d.color]: t.value }, false); }
    if (d.hex) { let v = t.value.trim(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + [...v.slice(1)].map((x) => x + x).join(''); const good = /^#[0-9a-f]{6}$/i.test(v); t.setAttribute('aria-invalid', String(!good)); if (good) { t.parentNode.querySelector('[data-color]').value = v; setDesign({ [d.hex]: v }, false); } return; }
    if (d.text) return setDesign({ [d.text]: t.value }, false);
    if (d.b) { batch[d.b] = t.type === 'checkbox' ? t.checked : t.value; batchButton(); }
  });
  $('panel').addEventListener('change', async (e) => {
    const t = e.target, k = t.dataset.file, file = t.files && t.files[0]; if (!k || !file) return; t.value = '';
    if (k === 'project') return openProject(file);
    if (k === 'csv') { if (file.size > 2e6) return toast('The file is too large.', 'Il file è troppo grande.', true); batch.list = await QRExport.readText(file); return renderPanel(); }
    try {
      const p = await loadPicture(file, k === 'logo' ? 600 : 1400, k === 'bg'); S.images = Object.assign({}, S.images, { [k]: p });
      setDesign(k === 'logo' ? { logo: 'image' } : {});
    } catch { toast('This picture cannot be opened. Try PNG or JPG.', 'Questa immagine non si apre. Prova PNG o JPG.', true); }
  });
  $('grade').onclick = () => $('check').scrollIntoView({ block: 'center' });
  $('undo').onclick = undo; $('redo').onclick = redo; $('surprise').onclick = surprise;
  const startOver = () => { S.type = 'url'; S.values = {}; S.vault = ''; S.raw = ''; lock.code = lock.made = lock.p = lock.p2 = ''; boardLink(null); S.images = { logo: null, bg: null }; S.design = QRArt.normalize(QRTemplates.design(QRTemplates.list[1], lang())); renderPanel('content'); commit(); };
  $('reset').onclick = startOver;

  // ---- right button: our menu instead of the one of the browser (text fields keep theirs, to paste and correct) ----
  // the picture of the code goes to another program of the family, and the other way round: a picture that arrives becomes the logo
  const hand = () => window.VSBridge && VSBridge.menu(null, async () => new File([await QRExport.image(scene, 'png', 2048)], `${stampName()}.png`, { type: 'image/png' }), { like: { name: `${stampName()}.png`, type: 'image/png' } });
  window.vsBridgeFeed = async (l) => { const f = l[0]; if (/\.qrart$/i.test(f.name)) return openProject(f); try { const p = await loadPicture(f, 600, false); S.images = Object.assign({}, S.images, { logo: p }); setDesign({ logo: 'image' }); toast('Your picture is in the centre of the code.', 'La tua immagine è al centro del codice.'); } catch { toast('This picture cannot be opened. Try PNG or JPG.', 'Questa immagine non si apre. Prova PNG o JPG.', true); } };
  const menu = $('menu'), MENU = { hand, download, copy: copyImage, save: () => remember(true), board: toBoard, undo, redo, surprise, fresh: startOver, project: exportProject, fix: improve };
  const closeMenu = () => { menu.hidden = true; };
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('textarea, input:not([type=range]):not([type=color]):not([type=checkbox]):not([type=file])')) return;
    e.preventDefault(); if (e.target.closest('#menu')) return;
    const row = (k, i, en, it, off, key = '') => `<button type="button" data-m="${k}" ${off ? 'disabled' : ''}>${ic(i)}${B(en, it)}<kbd>${key}</kbd></button>`, no = !scene;
    menu.innerHTML = row('download', 'download', 'Download', 'Scarica', no) + row('copy', 'copy', 'Copy the picture', 'Copia l’immagine', no) + row('hand', 'arrow-right', 'Open the picture in…', 'Apri l’immagine in…', no) + row('save', 'floppy-disk', 'Save in this browser', 'Salva in questo browser', no) + row('board', 'diagram-project', fromBoard ? 'Update the board' : 'Put it on the board', fromBoard ? 'Aggiorna la tavola' : 'Metti sulla tavola', no)
      + '<hr>' + row('undo', 'rotate-left', 'Undo', 'Annulla', past.length < 2, 'Ctrl Z') + row('redo', 'rotate-right', 'Redo', 'Ripeti', !future.length, 'Ctrl Y') + row('surprise', 'wand-magic-sparkles', 'Random look', 'Grafica a caso') + '<hr>' + row('project', 'file-arrow-down', 'Save the project as a file', 'Salva il progetto in un file') + row('fresh', 'plus', 'New code', 'Nuovo codice');
    menu.hidden = false; const r = menu.getBoundingClientRect(); menu.style.left = Math.max(8, Math.min(e.clientX, innerWidth - r.width - 8)) + 'px'; menu.style.top = Math.max(8, Math.min(e.clientY, innerHeight - r.height - 8)) + 'px';
    const f = menu.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true });
  });
  menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; closeMenu(); MENU[b.dataset.m](); });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu')) closeMenu(); }, true);
  document.addEventListener('keydown', (e) => {
    if (menu.hidden) return; if (e.key === 'Escape' || e.key === 'Tab') return closeMenu();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const l = [...menu.querySelectorAll('button:not(:disabled)')], i = l.indexOf(document.activeElement); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); }
  });
  $('download').onclick = download; $('copy').onclick = copyImage; $('save').onclick = () => remember(true); $('share').onclick = share;
  $('format').onchange = sizes; $('to-board').onclick = toBoard;
  if (!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] }))) $('share').hidden = true;
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/range|color|checkbox/.test(e.target.type)) return;
    const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } else if (k === 'y') { e.preventDefault(); redo(); }
  });
  document.addEventListener('vs:lang', () => { sizes(); renderPanel(); });
  new ResizeObserver(render).observe($('canvas-box'));

  // ---- start: ?t=template, #text=... (Chrome extension), #vqr=... (from /protect/) or the draft of this tab ----
  const q = new URLSearchParams(location.search), hash = new URLSearchParams(location.hash.slice(1)), text = hash.get('text'), vq = hash.get('vqr');
  const tpl = QRTemplates.list.find((t) => t.id === q.get('t'));
  if (vq) { put({ vault: vq }); try { const d = JSON.parse(sessionStorage.getItem('qr-protect-design')); if (d) S.design = QRArt.normalize(d); } catch { /* no design */ } }
  else if (text) { const s = text.slice(0, 6000), url = /^https?:\/\/\S+$/i.test(s.trim()); put({ type: url ? 'url' : 'text', values: url ? { url: s.trim() } : { text: s } }); }
  else try { const d = JSON.parse(sessionStorage.getItem('qr-art-draft')); if (d) { put({ type: d.type, values: (d.values || {})[d.type], vault: d.vault, data: d.raw, design: Object.assign({}, d.design, d.design && d.design.logo === 'image' ? { logo: 'none' } : {}) }); } } catch { /* no draft */ }
  if (tpl) useTemplate(tpl);
  if (location.hash || location.search) window.history.replaceState(null, '', location.pathname);
  try { boardLink(q.has('new') ? null : JSON.parse(sessionStorage.getItem('qr-art-edit'))); } catch { boardLink(null); }
  sizes(); renderPanel(vq ? 'templates' : 'content'); render(); commit();
  if (q.has('board')) (async () => {
    try {
      const o = await QRStore.take('edit'); if (!o) return;
      const [logo, bg] = await Promise.all([fromData(o.logo, 600), fromData(o.bg, 1400, true)]);
      S.images = { logo, bg }; put(Object.assign({}, o, { vault: String(o.data).includes('#VQR1.') ? o.data : null })); past.length = 0; boardLink(o.edit); renderPanel('content'); render(); commit();
    } catch { toast('The code could not be loaded from the board.', 'Non è stato possibile caricare il codice dalla tavola.', true); }
  })();
})();
