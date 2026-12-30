// npm test  (node --test "tests/*.test.cjs")
const test = require('node:test');
const assert = require('node:assert/strict');
// Both files are plain browser scripts: run them as such, so they set globals as in a page.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
for (const file of ['../public/vendor/argon2.umd.min.js', '../public/vault-qr.js']) {
  const full = path.join(__dirname, file);
  vm.runInThisContext(fs.readFileSync(full, 'utf8'), { filename: full });
}
const { VaultQR } = globalThis;

const PW = 'ponte rosso sopra il fiume';

test('a link goes in and comes back out, only with the right password', async () => {
  const url = 'https://example.com/documento-privato?id=42';
  const code = await VaultQR.seal(url, PW);
  assert.match(code, /^VQR1\.[A-Za-z0-9_-]+$/);
  assert.ok(!code.includes('example'), 'the link is not readable in the code');
  const link = VaultQR.link(code);
  assert.ok(link.startsWith('https://vaultsemplice.com/qr#VQR1.'));
  assert.equal(await VaultQR.open(link, PW), url);
  assert.equal(await VaultQR.open('#' + code, PW), url);
  await assert.rejects(VaultQR.open(code, PW + 'x'), { code: 'wrong_password' });
  assert.deepEqual(VaultQR.classify(url), { kind: 'link', url, host: 'example.com', secure: true });
});

test('two codes of the same content differ, and the length is rounded', async () => {
  const a = await VaultQR.seal('ciao', PW);
  const b = await VaultQR.seal('ciao a tutti!', PW);
  assert.notEqual(a, await VaultQR.seal('ciao', PW));
  assert.equal(a.length, b.length, 'contents under 16 bytes give codes of the same length');
});

test('any changed byte is refused', async () => {
  const code = await VaultQR.seal('testo segreto', PW);
  const bytes = Buffer.from(code.slice(5), 'base64url');
  for (const i of [3, 20, 31, 40, bytes.length - 1]) {
    const bad = Buffer.from(bytes); bad[i] ^= 1;
    await assert.rejects(VaultQR.open('VQR1.' + bad.toString('base64url'), PW), { code: 'wrong_password' }, `byte ${i}`);
  }
  // header bytes: version or parameters out of range are refused before deriving the key
  for (const [i, v] of [[0, 2], [1, 30], [2, 200], [2, 1]]) {
    const bad = Buffer.from(bytes); bad[i] = v;
    await assert.rejects(VaultQR.open('VQR1.' + bad.toString('base64url'), PW), { code: 'unsupported' });
  }
  // header changed inside the allowed range: the key differs, so it does not open
  const other = Buffer.from(bytes); other[2] = 4;
  await assert.rejects(VaultQR.open('VQR1.' + other.toString('base64url'), PW), { code: 'wrong_password' });
});

test('wrong inputs give clear errors', async () => {
  assert.throws(() => VaultQR.parse('https://example.com'), { code: 'not_vault_qr' });
  assert.throws(() => VaultQR.parse('VQR1.abc'), { code: 'damaged' });
  assert.throws(() => VaultQR.parse('VQR1.<script>'), { code: 'not_vault_qr' });
  await assert.rejects(VaultQR.seal('x', 'corta'), { code: 'short_password' });
  await assert.rejects(VaultQR.seal('', PW), { code: 'empty' });
  await assert.rejects(VaultQR.seal('a'.repeat(2001), PW), { code: 'too_long' });
});

test('Wi-Fi and text content, Unicode password', async () => {
  const wifi = 'WIFI:S:Casa\\;Rossi;T:WPA;P:pa\\:ss\\\\w;;';
  const code = await VaultQR.seal(wifi, 'pässwörd-àèìòù');
  const out = await VaultQR.open(code, 'pässwörd-àèìòù'); // same password, decomposed form
  assert.deepEqual(VaultQR.classify(out), { kind: 'wifi', ssid: 'Casa;Rossi', password: 'pa:ss\\w', security: 'WPA' });
  assert.deepEqual(VaultQR.classify('javascript:alert(1)'), { kind: 'text', text: 'javascript:alert(1)' });
  assert.deepEqual(VaultQR.classify('https://a b'), { kind: 'text', text: 'https://a b' });
  const note = 'Codice cassaforte: 4815\nNon condividere.';
  assert.equal(await VaultQR.open(await VaultQR.seal(note, PW), PW), note);
});

// The shared sample codes of the Vault Semplice engine (copied from tests/vectors/vault-qr.json of
// github.com/diegobruvhrpiugvjrigjtibjte/vault-semplice): every app opens them, QR Art Studio too.
test('opens the shared Vault QR sample codes of every Vault Semplice app', async () => {
  const file = path.join(__dirname, 'vectors', 'vault-qr.json');
  for (const v of JSON.parse(fs.readFileSync(file, 'utf8')).vectors) {
    const pw = v.name === 'nfd-password' ? 'caf\u00e9 password' : v.password;
    assert.equal(await VaultQR.open(v.link, pw), v.content, v.name);
  }
});

test('altered and deceptive codes are refused', async () => {
  const code = await VaultQR.seal('ciao', PW);
  assert.throws(() => VaultQR.parse(code + 'AAAA'), { code: 'damaged' }, 'extra bytes');
  assert.throws(() => VaultQR.parse('VQR1.' + 'A'.repeat(4000)), { code: 'not_vault_qr' }, 'too long');
  assert.throws(() => VaultQR.parse('x'.repeat(70000)), { code: 'damaged' });
  const max = 'a'.repeat(2000);
  assert.equal(await VaultQR.open(await VaultQR.seal(max, PW), PW), max, 'the longest content opens');
  assert.equal(VaultQR.classify('https://bank.example@evil.example/').kind, 'text');
  assert.equal(VaultQR.classify('WIFI:__proto__:x;S:Casa;;').ssid, 'Casa');
});
