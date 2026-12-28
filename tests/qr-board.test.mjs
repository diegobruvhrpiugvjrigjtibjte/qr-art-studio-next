// node --test tests/qr-board.test.mjs   (board, limits, password levels and PDF shapes of QR Art Studio)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), process.env.QR_SITE || '../../qr-art-studio');
['vendor/qrcode-generator.js', 'vendor/argon2.umd.min.js', 'icons.js', 'qr-engine.js', 'qr-content.js', 'qr-export.js', 'qr-pdf.js', 'vault-qr.js', 'board/scene.js'].forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));
const { QRBoard: Q, QRContent: C, QRPdf, QRArt, VaultQR: V } = globalThis, none = () => null;

test('too long values are refused, never cut', () => {
  assert.equal(C.build('url', { url: 'https://a.it/' + 'x'.repeat(2100) }).error, 'long'); assert.equal(C.build('text', { text: 'x'.repeat(2901) }).field, 'text'); assert.equal(C.build('text', { text: 'x'.repeat(2900) }).data.length, 2900);
  assert.equal(C.build('wifi', { ssid: 'x'.repeat(33), sec: 'WPA', pass: '12345678' }).error, 'long'); assert.ok(C.build('sepa', { iban: 'IT60X0542811101000000123456', name: 'x'.repeat(71) }).error);
});
test('the declared capacity is the real one', () => { for (const [ec, n] of Object.entries(C.CAPACITY)) { const s = QRArt.build('x'.repeat(n), { ec }); assert.equal(s.modules, 177); assert.equal(QRArt.build('x'.repeat(n + 1), { ec }).ok, false); } });
test('password levels open again, limits hold', async () => {
  for (const [l, p] of Object.entries(V.LEVELS)) { const c = await V.seal('ciao è', 'una frase lunga 42', l); assert.equal(V.parse(c).passes, p); assert.equal(await V.open(c, 'una frase lunga 42'), 'ciao è'); await assert.rejects(V.open(c, 'altra password 1'), { code: 'wrong_password' }); }
  const big = await V.seal('é'.repeat(1000), 'una frase lunga 42'); assert.equal(QRArt.build(V.link(big), {}).ok, true); assert.equal(await V.open(big, 'una frase lunga 42'), 'é'.repeat(1000));
  await assert.rejects(V.seal('x'.repeat(2001), 'una frase lunga 42'), { code: 'too_long' }); await assert.rejects(V.seal('x', 'x'.repeat(129)), { code: 'long_password' }); await assert.rejects(V.seal('x', 'corta'), { code: 'short_password' });
  assert.ok(V.strength('aaaaaaaaaaaa') < 2); assert.ok(V.strength('password1234') < 2); for (let i = 0; i < 50; i++) { const g = V.generate(); assert.match(g, /^([a-z2-9]{4}-){4}[a-z2-9]{4}$/); assert.equal(V.strength(g), 4); }
});
test('a hostile project cannot carry markup or absurd values', () => {
  const bad = '"><script>alert(1)</script>', p = Q.project({ app: 'qr-art-board', id: bad, name: bad, images: { [bad]: 'x', a: 'data:image/svg+xml;base64,AAAA', b: 'javascript:1' }, pages: [{ id: bad, preset: '__proto__', bg: bad, items: [{ t: 'shape', id: bad, x: 1e99, y: 'NaN', w: -5, h: Infinity, fill: bad, stroke: bad, color: bad, font: bad, kind: bad, text: bad, size: 1e9 }, { t: 'text', id: 'a', text: bad, align: bad }, { t: 'qr', data: 'x', design: { c1: bad, frameText: bad, frame: 'pill' }, logo: bad }, { t: 'evil' }, null], links: [{ a: 'a', b: 'zz' }, { a: 'a', b: 'a' }], waves: { on: 1, color: bad } }] });
  assert.deepEqual(p.images, {}); assert.equal(p.pages[0].items.length, 3); assert.equal(p.pages[0].links.length, 0); const svg = QRArt.toSVG(Q.sheet(p.pages[0], none)); assert.ok(!/<script/i.test(svg)); assert.ok(!/NaN|Infinity|undefined/.test(svg)); assert.throws(() => Q.project({ app: 'x' }));
});
test('links end outside both items and follow them', () => { const a = { x: 0, y: 0, w: 40, h: 40, cx: 20, cy: 20 }; for (const [dx, dy] of [[100, 0], [-100, 5], [0, 90], [10, -90]]) for (const st of Q.LINES) { const b = { x: dx, y: dy, w: 40, h: 40, cx: dx + 20, cy: dy + 20 }, r = Q.route(a, b, st, 1), out = (p, o) => p[0] <= o.x || p[0] >= o.x + o.w || p[1] <= o.y || p[1] >= o.y + o.h; assert.ok(out(r.p, a) && out(r.q, b)); assert.ok(!/NaN/.test(r.d(r.p, r.q))); } });
test('waves never enter the clear space of a code, even rotated', () => {
  const pg = Q.page({ preset: 'a4', waves: { on: true }, items: [{ t: 'qr', data: 'https://a.it', x: 60, y: 80, w: 60, rot: 30 }, { t: 'shape', x: 20, y: 200, w: 30, h: 20 }] }), d = Q.waves(pg, none, Q.area(pg, none))[0].d, it = pg.items[0], a = -30 * Math.PI / 180, h = Q.height(it, none); let n = 0;
  for (const m of d.matchAll(/([\d.-]+) ([\d.-]+)/g)) { const x = m[1] - 90, y = m[2] - 80 - h / 2, u = x * Math.cos(a) - y * Math.sin(a), v = x * Math.sin(a) + y * Math.cos(a); assert.ok(Math.abs(u) > 30 || Math.abs(v) > h / 2, 'line on the code'); n++; } assert.ok(n > 500);
});
test('print check finds small, outside and covered codes', () => { const pg = Q.page({ preset: 'a4', items: [{ t: 'qr', data: 'https://example.com', x: 10, y: 10, w: 8 }, { t: 'qr', data: 'https://example.com', x: 190, y: 100, w: 40 }, { t: 'shape', x: 200, y: 110, w: 5, h: 5 }, { t: 'qr', data: 'https://example.com', x: 50, y: 150, w: 40 }] }), r = Q.problems(pg, none).map((x) => x.bad.map((b) => b.k).join()); assert.deepEqual(r, ['small', 'out,over', '']); });
test('SVG paths become PDF shapes', () => { assert.equal(QRPdf.path('M1 2h3v4l-1-1Z'), '1 2 m\n4 2 l\n4 6 l\n3 5 l\nh'); assert.match(QRPdf.path('M0 0A5 5 0 0110 0'), /10 0 c$/); for (const [k, i] of Object.entries(globalThis.QRIcons.all)) assert.ok(!/NaN/.test(QRPdf.path(i[2])), k); const t = QRPdf.tiles(1000, 1000); assert.ok(t.cols * (t.pw - 20) >= 1000 && t.rows * (t.ph - 20) >= 1000); });
test('alignment marks stay solid and a logo never hides too much', () => {
  const s = QRArt.build('https://www.example.com/pagina', { mod: 'star' }); assert.ok(s.nodes.some((n) => n.rule === 'evenodd' && n.d.split('M').length === 4), 'one mark: outside, inside, centre');
  const size = (ec) => { const r = QRArt.build('https://www.example.com/pagina', { mod: 'square', ec, logo: 'icon:star', logoSize: 34 }), plate = r.nodes.find((n) => n.fill === '#ffffff' && n.d.includes('A') && n !== r.nodes[0]); return r.level === ec && plate ? Number(plate.d.match(/V([\d.]+)/)[1]) - Number(plate.d.match(/^M[\d.]+ ([\d.]+)/)[1]) : 0; };
  assert.ok(size('L') < size('M') && size('M') < size('H'), [size('L'), size('M'), size('H')].join());
});
