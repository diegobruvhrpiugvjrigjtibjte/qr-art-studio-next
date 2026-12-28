// node --test tests/qr-content.test.mjs   (contents, drawing engine and hostile designs of QR Art Studio)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const R = new URL('../public/', import.meta.url);
for (const f of ['vendor/qrcode-generator.js', 'icons.js', 'qr-engine.js', 'qr-templates.js', 'qr-content.js']) vm.runInThisContext(fs.readFileSync(new URL(f, R), 'utf8'), { filename: f });
vm.runInThisContext('(0,eval)("var module;globalThis.jsQR=undefined")');
const { build } = QRContent, d = (t, v) => build(t, v).data, e = (t, v) => build(t, v).error;
test('links', () => { assert.equal(d('url', { url: ' www.example.com ' }), 'https://www.example.com'); assert.equal(d('url', { url: 'https://a.it/x?y=1', source: 'poster' }), 'https://a.it/x?y=1&utm_source=poster'); assert.equal(e('url', { url: 'two words' }), 'url'); assert.equal(e('url', { url: 'abc' }), 'url'); assert.equal(d('url', {}), ''); });
test('wifi', () => { assert.equal(d('wifi', { ssid: 'Casa;1', pass: 'a:b,c\\d"12', sec: 'WPA' }), 'WIFI:T:WPA;S:Casa\\;1;P:a\\:b\\,c\\\\d\\"12;;'); assert.equal(d('wifi', { ssid: 'Bar', sec: 'nopass', hidden: true }), 'WIFI:T:nopass;S:Bar;H:true;;'); assert.equal(e('wifi', { ssid: 'x', pass: 'short' }), 'wifipass'); });
test('phones', () => { assert.equal(d('whatsapp', { prefix: '+39', phone: '333 123-4567', msg: 'Ciao è' }), 'https://wa.me/393331234567?text=Ciao%20%C3%A8'); assert.equal(d('phone', { phone: '0041 79 1234567' }), 'tel:+41791234567'); assert.equal(e('phone', { phone: '12' }), 'phone'); assert.equal(d('sms', { phone: '+393331234567', msg: 'a' }), 'SMSTO:+393331234567:a'); });
test('contact', () => { const v = d('vcard', { first: 'Anna', last: 'Rossi; B', org: 'A, B', cell: '+39 333 1', note: 'a\nb' }); assert.match(v, /N:Rossi\\; B;Anna;;;\r\nFN:Anna Rossi\\; B\r\nORG:A\\, B\r\nTEL;TYPE=CELL:\+393331/); assert.match(v, /NOTE:a\\nb\r\nEND:VCARD$/); });
test('event', () => { assert.match(d('event', { title: 'Festa', start: '2027-01-05T20:30', end: '2027-01-05T23:00' }), /DTSTART:20270105T203000\r\nDTEND:20270105T230000/); assert.equal(e('event', { title: 'x', start: '2027-01-05T20:30', end: '2027-01-04T20:30' }), 'dates'); });
test('bank transfer', () => { const r = build('sepa', { name: 'Mario', iban: 'IT60 X054 2811 1010 0000 0123 456', amount: '12,5', reason: 'Quota' }); assert.equal(r.data, 'BCD\n002\n1\nSCT\n\nMario\nIT60X0542811101000000123456\nEUR12.50\n\n\nQuota'); assert.equal(r.ec, 'M'); assert.equal(e('sepa', { name: 'M', iban: 'IT60X0542811101000000123457' }), 'iban'); assert.equal(e('sepa', { name: 'M', iban: 'IT60X0542811101000000123456', amount: '-1' }), 'amount'); });
test('others', () => { assert.equal(d('social', { net: 'tiktok', user: '@anna' }), 'https://www.tiktok.com/@anna'); assert.equal(d('email', { to: 'a@b.it', subj: 'Ciao & via' }), 'mailto:a@b.it?subject=Ciao%20%26%20via'); assert.equal(d('paypal', { user: 'paypal.me/Anna', amount: '5' }), 'https://paypal.me/Anna/5.00EUR'); assert.equal(d('maps', { q: 'Colosseo, Roma' }), 'https://www.google.com/maps/search/?api=1&query=Colosseo%2C%20Roma'); });
test('every template and every option draws', () => {
  for (const t of QRTemplates.list) assert.ok(QRArt.build('https://a.it', QRTemplates.design(t, 'it')).ok, t.id);
  for (const k of Object.keys(QRArt.ENUM)) for (const v of QRArt.ENUM[k]) { const s = QRArt.build('https://a.it', { [k]: v, logo: 'icon:heart' }); assert.ok(s.ok); assert.doesNotMatch(QRArt.toSVG(s), /NaN|undefined|Infinity/, k + v); }
  assert.equal(QRArt.build('x'.repeat(4000), {}).reason, 'too_long');
});
test('hostile designs cannot put code into the SVG', () => {
  const bad = '"/><script>alert(1)</script>';
  const s = QRArt.build('https://a.it', { c1: bad, c2: bad, bg: bad, eyeC: bad, frameC: bad, frame: 'bottom', frameText: bad, logo: 'text', logoText: '<a>"', mod: bad, size: bad, angle: 'x', font: bad }, { bg: { src: bad, w: 1, h: 1 } });
  assert.doesNotMatch(QRArt.toSVG(s), /<script|<a>/); assert.equal(QRArt.normalize({ logo: 'icon:"><x' }).logo, 'none');
});
test('foreign numbers lose the national zero, Italian ones keep it', () => {
  assert.equal(d('whatsapp', { prefix: '+44', phone: '07700 900123' }), 'https://wa.me/447700900123'); assert.equal(d('phone', { prefix: '+49', phone: '0151 23456789' }), 'tel:+4915123456789'); assert.equal(d('phone', { prefix: '+39', phone: '06 1234567' }), 'tel:+39061234567'); assert.equal(d('phone', { phone: '+44 (0)20 7946 0018' }), 'tel:+442079460018');
});
test('lists: names, links and codes', () => {
  const one = (s) => { const r = QRContent.lines(s, 9)[0]; return [r.name, r.data]; };
  assert.deepEqual(one('Sala 1; www.a.it/1'), ['Sala 1', 'https://www.a.it/1']); assert.deepEqual(one('Sala 1,https://a.it/1'), ['Sala 1', 'https://a.it/1']); assert.deepEqual(one('"Sala; 1";"a ""b"""'), ['Sala; 1', 'a "b"']); assert.deepEqual(one('"Sala, 1",https://a.it'), ['Sala, 1', 'https://a.it']);
  for (const s of ['WIFI:T:WPA;S:Casa;P:password1;;', 'https://a.it/a;b=1', 'https://a.it/?q=1,2', 'LOTTO.A12', 'Rossi, Anna', 'foto.jpeg', '1.2.3']) assert.deepEqual(one(s), ['', s]);
  assert.deepEqual(one('miosito.it/menu'), ['', 'https://miosito.it/menu']); assert.equal(QRContent.lines('\ufeffa\r\n\r\nb', 9).length, 2);
});
test('the text of the frame: ours or written by the person', () => { assert.ok(QRTemplates.own('OFFERTA DI NATALE')); for (const t of QRTemplates.list) for (const l of ['it', 'en']) { const x = QRTemplates.design(t, l).frameText; if (x) assert.ok(!QRTemplates.own(x), x); } });
