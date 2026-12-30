// Vault QR: a normal QR code whose content is encrypted with a password.
//
// The QR holds a link to https://vaultsemplice.com/qr#VQR1.<data> (Android App Links open the
// Vault Semplice app; without it the page offers the download and this site's /open/ page).
// Format: VAULT-QR.md in the Vault Semplice engine; same codes as every Vault Semplice app.
// Everything after "#" stays in the browser: the server never receives the code.
//
// <data> is base64url of:
//   version (1 byte, = 1) | Argon2 memory, log2 KiB (1 byte) | Argon2 passes (1 byte)
//   | salt (16 bytes) | nonce (12 bytes) | AES-256-GCM ciphertext + tag (16 bytes)
// Key = Argon2id(password NFC, salt, memory, passes, parallelism 1, 32 bytes), the same
// derivation Vault Semplice uses for its vaults (64 MiB; 3 passes Standard, 6 High, 10 Maximum).
// The first 31 bytes (header, salt, nonce) are authenticated as additional data.
// The plaintext is the UTF-8 content padded with zero bytes to a multiple of 16,
// so the QR does not reveal the exact length.
(function (root) {
  'use strict';

  var PREFIX = 'VQR1.';
  var OPEN_URL = 'https://vaultsemplice.com/qr#';
  var VERSION = 1;
  var MEM_LOG2 = 16;      // 2^16 KiB = 64 MiB
  var LEVELS = { standard: 3, high: 6, max: 10 }; // Argon2 passes: every Vault Semplice app reads 2 to 10
  var HEADER = 3, SALT = 16, NONCE = 12, TAG = 16;
  var MAX_BYTES = 2000;   // what still fits in the largest QR code once encrypted
  // The longest code any Vault Semplice app makes: longer input is refused before any work.
  var MAX_CODE_BYTES = HEADER + SALT + NONCE + TAG + Math.ceil((MAX_BYTES + 1) / 16) * 16;
  var EASY_BYTES = 500;   // up to here phones read the code without effort
  var MIN_PASSWORD = 10, MAX_PASSWORD = 128;

  var enc = new TextEncoder();
  var dec = new TextDecoder('utf-8', { fatal: true });

  function fail(code) { var e = new Error(code); e.code = code; return e; }

  function concat() {
    var len = 0, i;
    for (i = 0; i < arguments.length; i++) len += arguments[i].length;
    var out = new Uint8Array(len), at = 0;
    for (i = 0; i < arguments.length; i++) { out.set(arguments[i], at); at += arguments[i].length; }
    return out;
  }

  function toB64url(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromB64url(text) {
    if (text.length > Math.ceil(MAX_CODE_BYTES * 4 / 3) || !/^[A-Za-z0-9_-]+$/.test(text)) throw fail('not_vault_qr');
    var s = text.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin;
    try { bin = atob(s); } catch (e) { throw fail('damaged'); }
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    if (toB64url(out) !== text) throw fail('damaged');
    return out;
  }

  async function deriveKey(password, salt, memLog2, passes) {
    var hashwasm = root.hashwasm;
    if (!hashwasm || !hashwasm.argon2id) throw fail('no_argon2');
    var raw = await hashwasm.argon2id({
      password: String(password).normalize('NFC'), salt: salt, parallelism: 1,
      iterations: passes, memorySize: Math.pow(2, memLog2), hashLength: 32, outputType: 'binary',
    });
    var key = await root.crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    raw.fill(0);
    return key;
  }

  function checkPassword(password) {
    if (typeof password !== 'string' || password.normalize('NFC').length < MIN_PASSWORD) throw fail('short_password');
    if (password.normalize('NFC').length > MAX_PASSWORD) throw fail('long_password');
  }

  // Returns the code "VQR1.<data>". level: 'standard' (default), 'high' or 'max'.
  async function seal(content, password, level) {
    checkPassword(password);
    var passes = LEVELS[level || 'standard'];
    if (!passes) throw fail('bad_level');
    var body = enc.encode(String(content || ''));
    if (!body.length) throw fail('empty');
    if (body.length > MAX_BYTES) throw fail('too_long');
    if (body.indexOf(0) !== -1) throw fail('bad_content');
    var padded = new Uint8Array(Math.ceil((body.length + 1) / 16) * 16);
    padded.set(body);
    var salt = root.crypto.getRandomValues(new Uint8Array(SALT));
    var nonce = root.crypto.getRandomValues(new Uint8Array(NONCE));
    var aad = concat(new Uint8Array([VERSION, MEM_LOG2, passes]), salt, nonce);
    var key = await deriveKey(password, salt, MEM_LOG2, passes);
    var sealed = new Uint8Array(await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad }, key, padded));
    // read it back before handing it over: a code that does not open must never be printed
    var back = new Uint8Array(await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad }, key, sealed));
    if (back.length !== padded.length || back.some(function (b, i) { return b !== padded[i]; })) throw fail('failed');
    padded.fill(0); body.fill(0); back.fill(0);
    return PREFIX + toB64url(concat(aad, sealed));
  }

  // Accepts the full link, "#VQR1..." or the bare code. Returns { bytes, version, memLog2, passes }.
  function parse(input) {
    if (typeof input !== 'string' || input.length > 64 * 1024) throw fail('damaged');
    var text = input.trim();
    var at = text.indexOf(PREFIX);
    if (at === -1) throw fail('not_vault_qr');
    var data = text.slice(at + PREFIX.length).split(/[\s&?#]/)[0];
    var bytes = fromB64url(data);
    if (bytes.length < HEADER + SALT + NONCE + TAG + 16 || bytes.length > MAX_CODE_BYTES || (bytes.length - HEADER - SALT - NONCE - TAG) % 16 !== 0) throw fail('damaged');
    if (bytes[0] !== VERSION) throw fail('unsupported');
    // Refuse parameters a forged code could use to freeze the phone or weaken the key.
    if (bytes[1] < 15 || bytes[1] > 18 || bytes[2] < 2 || bytes[2] > 10) throw fail('unsupported');
    return { bytes: bytes, version: bytes[0], memLog2: bytes[1], passes: bytes[2] };
  }

  async function open(input, password) {
    var p = parse(input);
    var b = p.bytes;
    var aad = b.subarray(0, HEADER + SALT + NONCE);
    var salt = b.subarray(HEADER, HEADER + SALT);
    var nonce = b.subarray(HEADER + SALT, HEADER + SALT + NONCE);
    var key = await deriveKey(password, salt, p.memLog2, p.passes);
    var plain;
    try {
      plain = new Uint8Array(await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad }, key, b.subarray(aad.length)));
    } catch (e) { throw fail('wrong_password'); }
    var end = plain.length;
    while (end > 0 && plain[end - 1] === 0) end--;
    try {
      if (!end || end > MAX_BYTES || plain.length !== Math.ceil((end + 1) / 16) * 16 || plain.subarray(0, end).indexOf(0) !== -1) throw fail('damaged');
      return dec.decode(plain.subarray(0, end));
    } catch (e) { throw fail('damaged'); } finally { plain.fill(0); }
  }

  function link(code) { return OPEN_URL + code; }

  // WIFI:S:<ssid>;T:<type>;P:<password>;H:<hidden>;;  with \ escapes
  function parseWifi(text) {
    var body = text.slice(5), fields = Object.create(null), key = '', val = '', inKey = true;
    for (var i = 0; i < body.length; i++) {
      var ch = body[i];
      if (ch === '\\' && i + 1 < body.length) { (inKey ? (key += body[++i]) : (val += body[++i])); continue; }
      if (inKey && ch === ':') { inKey = false; continue; }
      if (!inKey && ch === ';') { fields[key.toUpperCase()] = val; key = ''; val = ''; inKey = true; continue; }
      if (inKey) key += ch; else val += ch;
    }
    if (!inKey && key) fields[key.toUpperCase()] = val;
    return { ssid: fields.S || '', password: fields.P || '', security: fields.T || '' };
  }

  // What the decrypted content is, so the page can show it safely.
  function classify(text) {
    if (/^https?:\/\//i.test(text) && !/\s/.test(text)) {
      try {
        var u = new URL(text);
        if ((u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password) return { kind: 'link', url: u.href, host: u.hostname, secure: u.protocol === 'https:' };
      } catch (e) { /* not a valid URL: shown as text */ }
    }
    if (/^WIFI:/i.test(text)) return Object.assign({ kind: 'wifi' }, parseWifi(text));
    return { kind: 'text', text: text };
  }

  // Same as seal()/open(), in a separate worker that is closed at the end: the page does not
  // freeze during Argon2 and the memory with the password and the key is thrown away.
  function away(op, args) {
    return new Promise(function (res, rej) {
      var w = new root.Worker('/vault-worker.js?v=7'), end = function () { clearTimeout(timer); w.terminate(); };
      var timer = setTimeout(function () { end(); rej(fail('failed')); }, 120000);
      w.onmessage = function (e) { end(); if (e.data.code) rej(fail(e.data.code)); else res(e.data.out); };
      w.onerror = function (e) { if (e.preventDefault) e.preventDefault(); end(); rej(fail('no_argon2')); };
      w.postMessage({ op: op, args: args });
    });
  }

  // Rough estimate, severe on purpose: length, variety and repetition. 0 empty, 1 refused, 2 enough, 3 good, 4 strong.
  function strength(p) {
    if (p.length < MIN_PASSWORD) return p ? 1 : 0;
    var words = p.trim().split(/[\s._-]+/).filter(function (w) { return w.length > 2; }), uniq = new Set(p.toLowerCase()).size;
    var sets = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(function (r) { return r.test(p); }).length;
    if (uniq < 6 || /^(.{1,4})\1+$/.test(p) || /1234|qwerty|password|abcd/i.test(p)) return 1;
    var bits = Math.min(p.length, uniq * 1.6) * (sets >= 3 ? 4.6 : sets === 2 ? 3.8 : 3) * (words.length >= 4 ? 1.1 : 1);
    return bits < 45 ? 2 : bits < 66 ? 3 : 4;
  }
  // 20 characters without look-alikes (about 99 bits), in groups of four
  function generate() {
    var abc = 'abcdefghjkmnpqrstuvwxyz23456789', out = [];
    while (out.length < 20) { var b = root.crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) out.push(abc[b % 31]); }
    return out.join('').replace(/(.{4})(?=.)/g, '$1-');
  }

  var api = {
    PREFIX: PREFIX, OPEN_URL: OPEN_URL, MAX_BYTES: MAX_BYTES, EASY_BYTES: EASY_BYTES, MIN_PASSWORD: MIN_PASSWORD, MAX_PASSWORD: MAX_PASSWORD, LEVELS: LEVELS,
    seal: seal, open: open, parse: parse, link: link, classify: classify, strength: strength, generate: generate,
    sealAway: function (content, password, level) { return away('seal', [content, password, level]); },
    openAway: function (code, password) { return away('open', [code, password]); },
  };
  root.VaultQR = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
