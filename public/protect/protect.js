// QR Art Studio: /protect/. Encrypts a short content with a password (vault-qr.js) and puts it in a QR code.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const lang = () => (document.documentElement.dataset.lang === 'it' ? 'it' : 'en');
  const B = (en, it) => `<span class="en">${en}</span><span class="it">${it}</span>`;
  const LOOKS = [{ mod: 'fluid', eye: 'rounded', ball: 'circle', c1: '#0b1220', ballC: '#1f5eff' }, { mod: 'square', eye: 'square', ball: 'square', c1: '#000000' }, { mod: 'rounded', eye: 'circle', ball: 'circle', c1: '#143a8c', bg: '#f3f8ff' }, { mod: 'classy', eye: 'leaf', ball: 'leaf', c1: '#8f3a1f', bg: '#fbf1e7' }, { mod: 'dots', eye: 'circle', ball: 'circle', c1: '#1e5b3a', bg: '#f2f7ec' }]
    .map((d) => Object.assign({ frame: 'pill', frameC: d.c1 }, d));
  let kind = 'link', code = '', look = 0, raw = '', custom = null;

  function setKind(k) {
    kind = k; document.querySelectorAll('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === k)));
    document.querySelectorAll('[data-for]').forEach((e) => { e.hidden = e.dataset.for !== k; }); changed();
  }
  function content() {
    if (kind === 'link') { const u = QRContent.webAddress($('p-link').value); return u === null ? { error: ['This web address does not look right.', 'Questo indirizzo web non sembra corretto.'] } : { data: u }; }
    if (kind === 'text') return { data: $('p-text').value.trim() ? $('p-text').value : '' };
    const pass = $('p-wpass').value, r = QRContent.build('wifi', { ssid: $('p-ssid').value, pass, sec: pass ? 'WPA' : 'nopass' });
    return r.error ? { error: [QRContent.ERRORS[r.error].en, QRContent.ERRORS[r.error].it] } : r;
  }
  const bytes = (s) => new TextEncoder().encode(s || '').length;
  function say(en, it, cls) { const m = $('p-msg'); m.innerHTML = en ? B(en, it) : ''; m.className = 'vqr__status' + (cls ? ' ' + cls : ''); }
  function changed() {
    const n = bytes(content().data); $('count').innerHTML = n ? B(`${n} of ${VaultQR.MAX_BYTES} bytes`, `${n} byte su ${VaultQR.MAX_BYTES}`) : ''; $('count').classList.toggle('err', n > VaultQR.MAX_BYTES);
    if (code) { code = ''; $('ready').hidden = true; $('empty').hidden = false; say('You changed something: create the code again.', 'Hai cambiato qualcosa: crea di nuovo il codice.'); }
  }
  // Rough estimate, on purpose severe: length, variety and repetition.
  function strength(p) {
    if (p.length < VaultQR.MIN_PASSWORD) return p ? 1 : 0;
    const words = p.trim().split(/[\s._-]+/).filter((w) => w.length > 2), uniq = new Set(p.toLowerCase()).size, sets = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
    if (uniq < 6 || /^(.{1,4})\1+$/.test(p) || /1234|qwerty|password|abcd/i.test(p)) return 1;
    const bits = Math.min(p.length, uniq * 1.6) * (sets >= 3 ? 4.6 : sets === 2 ? 3.8 : 3) * (words.length >= 4 ? 1.1 : 1);
    return bits < 45 ? 2 : bits < 66 ? 3 : 4;
  }
  function meter() {
    const l = strength($('p-pass').value); $('meter').dataset.level = l;
    $('meter-text').innerHTML = [B('At least 10 characters. A phrase of four or more words works well.', 'Almeno 10 caratteri. Va bene una frase di quattro o più parole.'), B('Too weak: easy to guess.', 'Troppo debole: facile da indovinare.'), B('Just enough: make it longer if the content matters.', 'Appena sufficiente: allungala se il contenuto è importante.'), B('Good.', 'Buona.'), B('Strong.', 'Forte.')][l];
  }
  function generate() { // 16 characters without look-alikes, about 79 bits
    const abc = 'abcdefghjkmnpqrstuvwxyz23456789', out = []; while (out.length < 16) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) out.push(abc[b % 31]); }
    const p = out.join('').replace(/(.{4})(?=.)/g, '$1-'); $('p-pass').value = $('p-pass2').value = p; $('p-pass').type = $('p-pass2').type = 'text'; changed(); meter();
    say('Write this password down now: it will not be shown again.', 'Scrivi subito questa password: non verrà più mostrata.');
  }
  const design = () => QRArt.normalize(Object.assign({}, look < 0 ? custom : LOOKS[look], look < 0 ? {} : { frameText: lang() === 'it' ? 'PROTETTO' : 'PROTECTED' }));
  const scene = () => QRArt.build(VaultQR.link(code), design());
  function draw() {
    if (!code) return;
    $('p-qr').innerHTML = QRArt.toSVG(scene());
    const list = custom ? [-1].concat(LOOKS.map((_, i) => i)) : LOOKS.map((_, i) => i);
    $('looks').innerHTML = list.map((i) => `<button type="button" data-look="${i}" aria-pressed="${i === look}" aria-label="${lang() === 'it' ? 'Stile' : 'Style'} ${i + 2}">${QRArt.toSVG(QRArt.build('VAULT', Object.assign({}, i < 0 ? custom : LOOKS[i], { frame: 'none', logo: 'none' })))}</button>`).join('');
    $('p-try').href = '/open/#' + code; $('p-studio').href = '/create/#vqr=' + code;
  }
  async function make(e) {
    e.preventDefault();
    const c = content(), p = $('p-pass').value;
    if (c.error) return say(c.error[0], c.error[1], 'err');
    if (!c.data) return say('Write the content to protect first.', 'Scrivi prima il contenuto da proteggere.', 'err');
    if (bytes(c.data) > VaultQR.MAX_BYTES) return say('Too much content: up to 500 bytes.', 'Contenuto troppo lungo: massimo 500 byte.', 'err');
    if (p.length < VaultQR.MIN_PASSWORD) return say('The password needs at least 10 characters.', 'La password deve avere almeno 10 caratteri.', 'err');
    if (p !== $('p-pass2').value) return say('The two passwords are different.', 'Le due password sono diverse.', 'err');
    $('p-go').disabled = true; say('Encrypting on this device…', 'Cifratura in corso su questo dispositivo…');
    try {
      const made = await VaultQR.seal(c.data, p);
      if (content().data !== c.data || $('p-pass').value !== p) return say('You changed something: create the code again.', 'Hai cambiato qualcosa: crea di nuovo il codice.', 'err');
      code = made; $('empty').hidden = true; $('ready').hidden = false; draw(); say('Protected code ready. Try to open it before sharing it.', 'Codice protetto pronto. Prova ad aprirlo prima di condividerlo.', 'ok');
      if (innerWidth < 900) $('result').scrollIntoView();
    } catch { say('Encryption failed. Reload the page and try again.', 'Cifratura non riuscita. Ricarica la pagina e riprova.', 'err'); } finally { $('p-go').disabled = false; }
  }
  const name = () => 'vault-qr-' + new Date().toISOString().slice(0, 10);

  $('kinds').onclick = (e) => { const b = e.target.closest('[data-kind]'); if (b) setKind(b.dataset.kind); };
  $('form').oninput = (e) => { changed(); if (e.target.id === 'p-pass') meter(); };
  $('form').onsubmit = make; $('p-gen').onclick = generate;
  $('p-eye').onclick = () => { const t = $('p-pass').type === 'password' ? 'text' : 'password'; $('p-pass').type = $('p-pass2').type = t; };
  $('looks').onclick = (e) => { const b = e.target.closest('[data-look]'); if (b) { look = Number(b.dataset.look); draw(); } };
  $('p-png').onclick = async () => QRExport.save(await QRExport.image(scene(), 'png', 2048), name() + '.png');
  $('p-svg').onclick = async () => QRExport.save(await QRExport.image(scene(), 'svg'), name() + '.svg');
  $('p-file').onclick = () => QRExport.save(new Blob([code + '\n'], { type: 'application/octet-stream' }), name() + '.vaultqr');
  $('p-studio').onclick = () => { try { sessionStorage.setItem('qr-protect-design', JSON.stringify(design())); } catch { /* storage blocked */ } };
  document.addEventListener('vs:lang', draw);

  // content handed over by the studio (it never leaves the browser and is removed at once)
  try {
    const o = JSON.parse(sessionStorage.getItem('qr-protect')); sessionStorage.removeItem('qr-protect');
    if (o && o.data) {
      raw = String(o.data); const c = VaultQR.classify(raw);
      if (c.kind === 'link') { setKind('link'); $('p-link').value = raw; }
      else if (c.kind === 'wifi' && !/;H:true/.test(raw) && c.security !== 'WEP') { setKind('wifi'); $('p-ssid').value = c.ssid; $('p-wpass').value = c.password; }
      else { setKind('text'); $('p-text').value = raw; }
      if (o.design) { custom = QRArt.normalize(o.design); if (custom.logo === 'image') custom.logo = 'none'; if (/image|photo/.test(custom.bgMode)) custom.bgMode = 'solid'; look = -1; }
      changed();
    }
  } catch { /* nothing to load */ }
})();
