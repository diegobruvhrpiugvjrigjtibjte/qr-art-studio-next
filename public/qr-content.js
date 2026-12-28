// QR Art Studio: what goes inside a QR code.
// Every type lists its fields (the studio draws the form from here) and turns the values into the text of the code.
// build(type, values) -> { data } or { data: '', error: 'key' } (texts of the errors: ERRORS).
(function (root) {
  'use strict';

  var PREFIXES = [['+39', 'Italia'], ['+41', 'Svizzera'], ['+33', 'France'], ['+34', 'España'], ['+49', 'Deutschland'], ['+43', 'Österreich'], ['+44', 'United Kingdom'], ['+353', 'Ireland'], ['+1', 'USA / Canada'],
    ['+351', 'Portugal'], ['+32', 'Belgique'], ['+31', 'Nederland'], ['+30', 'Ελλάδα'], ['+40', 'România'], ['+48', 'Polska'], ['+45', 'Danmark'], ['+46', 'Sverige'], ['+47', 'Norge'], ['+355', 'Shqipëria'], ['+380', 'Україна'],
    ['+90', 'Türkiye'], ['+212', 'Maroc'], ['+216', 'Tunisie'], ['+20', 'Egypt'], ['+55', 'Brasil'], ['+54', 'Argentina'], ['+52', 'México'], ['+91', 'India'], ['+86', '中国'], ['+81', '日本'], ['+82', '대한민국'], ['+61', 'Australia']];
  var SOCIALS = {
    instagram: ['Instagram', 'https://www.instagram.com/'], facebook: ['Facebook', 'https://www.facebook.com/'], tiktok: ['TikTok', 'https://www.tiktok.com/@'], youtube: ['YouTube', 'https://www.youtube.com/@'],
    'x-twitter': ['X', 'https://x.com/'], linkedin: ['LinkedIn', 'https://www.linkedin.com/in/'], threads: ['Threads', 'https://www.threads.net/@'], pinterest: ['Pinterest', 'https://www.pinterest.com/'],
    twitch: ['Twitch', 'https://www.twitch.tv/'], snapchat: ['Snapchat', 'https://www.snapchat.com/add/'], github: ['GitHub', 'https://github.com/'],
  };
  var P = function (en, it) { return { en: en, it: it }; };
  var phone = [{ id: 'prefix', kind: 'prefix', label: P('Country', 'Paese'), w: 'third' }, { id: 'phone', kind: 'tel', label: P('Number', 'Numero'), ph: P('333 1234567', '333 1234567'), w: 'rest' }];

  var TYPES = [
    { id: 'url', icon: 'link', name: P('Link', 'Link'), fields: [
      { id: 'url', kind: 'url', label: P('Web address', 'Indirizzo web'), ph: P('www.example.com', 'www.esempio.com') },
      { id: 'source', group: 'utm', label: P('Source', 'Sorgente'), ph: P('poster', 'locandina') }, { id: 'medium', group: 'utm', label: P('Medium', 'Mezzo'), ph: P('qr', 'qr') }, { id: 'campaign', group: 'utm', label: P('Campaign', 'Campagna'), ph: P('summer', 'estate') }],
      group: P('Tags to count the visits (UTM)', 'Etichette per contare le visite (UTM)') },
    { id: 'wifi', icon: 'wifi', name: P('Wi-Fi', 'Wi-Fi'), fields: [
      { id: 'ssid', label: P('Network name', 'Nome della rete'), ph: P('Home Wi-Fi', 'Wi-Fi di casa') },
      { id: 'sec', kind: 'select', label: P('Security', 'Sicurezza'), opts: [['WPA', P('WPA / WPA2 / WPA3', 'WPA / WPA2 / WPA3')], ['WEP', P('WEP (old)', 'WEP (vecchia)')], ['nopass', P('None, open network', 'Nessuna, rete aperta')]] },
      { id: 'pass', kind: 'secret', label: P('Password', 'Password'), when: function (v) { return v.sec !== 'nopass'; } },
      { id: 'hidden', kind: 'check', label: P('Hidden network', 'Rete nascosta') }] },
    { id: 'vcard', icon: 'address-card', name: P('Contact', 'Contatto'), fields: [
      { id: 'first', label: P('First name', 'Nome'), w: 'half' }, { id: 'last', label: P('Last name', 'Cognome'), w: 'half' },
      { id: 'org', label: P('Company', 'Azienda'), w: 'half' }, { id: 'title', label: P('Role', 'Ruolo'), w: 'half' },
      { id: 'cell', kind: 'tel', label: P('Mobile', 'Cellulare'), ph: P('+39 333 1234567', '+39 333 1234567'), w: 'half' }, { id: 'work', kind: 'tel', label: P('Work phone', 'Telefono lavoro'), w: 'half' },
      { id: 'email', kind: 'email', label: P('Email', 'Email'), w: 'half' }, { id: 'site', kind: 'url', label: P('Website', 'Sito web'), w: 'half' },
      { id: 'street', group: 'more', label: P('Street', 'Via e numero') }, { id: 'zip', group: 'more', label: P('Postcode', 'CAP'), w: 'third' }, { id: 'city', group: 'more', label: P('City', 'Città'), w: 'rest' }, { id: 'country', group: 'more', label: P('Country', 'Paese') }, { id: 'note', group: 'more', label: P('Note', 'Nota') }],
      group: P('Address and note', 'Indirizzo e nota') },
    { id: 'whatsapp', icon: 'whatsapp', name: P('WhatsApp', 'WhatsApp'), fields: phone.concat([{ id: 'msg', kind: 'area', label: P('Message already written (optional)', 'Messaggio già scritto (facoltativo)'), ph: P('Hi! I would like some information', 'Ciao! Vorrei qualche informazione') }]) },
    { id: 'social', icon: 'share-nodes', name: P('Social', 'Social'), fields: [
      { id: 'net', kind: 'select', label: P('Network', 'Social'), opts: Object.keys(SOCIALS).map(function (k) { return [k, P(SOCIALS[k][0], SOCIALS[k][0])]; }), w: 'third' },
      { id: 'user', label: P('User name or link', 'Nome utente o link'), ph: P('username', 'nome utente'), w: 'rest' }] },
    { id: 'text', icon: 'align-left', name: P('Text', 'Testo'), fields: [{ id: 'text', kind: 'area', rows: 6, label: P('Text', 'Testo'), ph: P('Type your text', 'Scrivi il tuo testo') }] },
    { id: 'event', icon: 'calendar-day', name: P('Event', 'Evento'), fields: [
      { id: 'title', label: P('Title', 'Titolo') }, { id: 'start', kind: 'datetime', label: P('Start', 'Inizio'), w: 'half' }, { id: 'end', kind: 'datetime', label: P('End', 'Fine'), w: 'half' },
      { id: 'place', label: P('Place', 'Luogo') }, { id: 'desc', kind: 'area', label: P('Description', 'Descrizione') }] },
    { id: 'maps', icon: 'location-dot', name: P('Place', 'Luogo'), fields: [{ id: 'q', label: P('Address, place or coordinates', 'Indirizzo, luogo o coordinate'), ph: P('Colosseum, Rome', 'Colosseo, Roma'), hint: P('Opens Google Maps on the phone.', 'Apre Google Maps sul telefono.') }] },
    { id: 'email', icon: 'envelope', name: P('Email', 'Email'), fields: [{ id: 'to', kind: 'email', label: P('Recipient', 'Destinatario'), ph: P('name@example.com', 'nome@esempio.com') }, { id: 'subj', label: P('Subject', 'Oggetto') }, { id: 'body', kind: 'area', label: P('Message', 'Messaggio') }] },
    { id: 'phone', icon: 'phone', name: P('Call', 'Chiamata'), fields: phone },
    { id: 'sms', icon: 'comment-sms', name: P('SMS', 'SMS'), fields: phone.concat([{ id: 'msg', kind: 'area', label: P('Message', 'Messaggio') }]) },
    { id: 'telegram', icon: 'telegram', name: P('Telegram', 'Telegram'), fields: [{ id: 'user', label: P('User, group or channel', 'Utente, gruppo o canale'), ph: P('username', 'nome utente') }] },
    { id: 'sepa', icon: 'money-bill-transfer', name: P('Bank transfer', 'Bonifico'), fields: [
      { id: 'name', label: P('Payee', 'Beneficiario') }, { id: 'iban', label: P('IBAN', 'IBAN'), ph: P('IT60 X054 2811 1010 0000 0123 456', 'IT60 X054 2811 1010 0000 0123 456') },
      { id: 'amount', kind: 'number', label: P('Amount in euro (optional)', 'Importo in euro (facoltativo)'), w: 'half' }, { id: 'reason', label: P('Reason', 'Causale'), w: 'half' }],
      note: P('SEPA payment code (EPC standard). It works with the banking apps that read these codes: not all of them do, so try it with yours.', 'Codice per bonifico SEPA (standard EPC). Funziona con le app bancarie che leggono questi codici: non tutte lo fanno, provalo con la tua.') },
    { id: 'paypal', icon: 'paypal', name: P('PayPal', 'PayPal'), fields: [{ id: 'user', label: P('PayPal.Me name', 'Nome PayPal.Me'), ph: P('username', 'nome utente'), w: 'half' }, { id: 'amount', kind: 'number', label: P('Amount in euro (optional)', 'Importo in euro (facoltativo)'), w: 'half' }] },
    { id: 'review', icon: 'star', name: P('Google review', 'Recensione'), fields: [{ id: 'pid', label: P('Google Place ID', 'ID luogo di Google'), ph: P('ChIJ...', 'ChIJ...') }],
      note: P('Opens the page where customers write a Google review. Look up the ID of your business in the Google "Place ID Finder".', 'Apre la pagina dove i clienti scrivono una recensione su Google. Cerca l’ID della tua attività con "Place ID Finder" di Google.') },
  ];

  var ERRORS = {
    phone: P('The number does not look complete.', 'Il numero non sembra completo.'),
    url: P('This web address does not look right.', 'Questo indirizzo web non sembra corretto.'),
    email: P('This email address does not look right.', 'Questo indirizzo email non sembra corretto.'),
    iban: P('The IBAN is wrong: check the digits.', 'L’IBAN è sbagliato: controlla le cifre.'),
    amount: P('The amount must be between 0.01 and 999,999,999.99.', 'L’importo deve essere tra 0,01 e 999.999.999,99.'),
    dates: P('The end comes before the start.', 'La fine viene prima dell’inizio.'),
    wifipass: P('A WPA password has at least 8 characters.', 'Una password WPA ha almeno 8 caratteri.'),
    payee: P('Write the name of the payee.', 'Scrivi il nome del beneficiario.'),
    long: P('Too long: shorten the text marked in red.', 'Troppo lungo: accorcia il testo segnato in rosso.'),
    user: P('The user name contains characters that are not allowed.', 'Il nome utente contiene caratteri non ammessi.'),
  };

  var t = function (v) { return v == null ? '' : String(v).trim(); };
  var ok = function (d) { return { data: d }; }, bad = function (e) { return { data: '', error: e }; }, none = { data: '' };

  function webAddress(s) {
    s = t(s); if (!s) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^([^/:]+\.[^/:]+|localhost):\d+/i.test(s)) s = (/^localhost\b/i.test(s) ? 'http://' : 'https://') + s;
    if (/\s/.test(s)) return null;
    if (/^https?:/i.test(s)) { try { var u = new URL(s); if (u.hostname.indexOf('.') < 0 && u.hostname !== 'localhost') return null; } catch (e) { return null; } }
    return s;
  }
  function intl(v) {
    var n = t(v.phone); if (!n) return '';
    var plus = /^(\+|00)/.test(n), d = n.replace(/\(0\)/, plus ? '' : '0').replace(/^00/, '').replace(/\D/g, '');
    if (!plus && (v.prefix || '+39') !== '+39') d = d.replace(/^0/, ''); // 07700... in the UK is +44 7700...: only Italy keeps the zero
    var full = plus ? d : (v.prefix || '+39').replace(/\D/g, '') + d;
    return d.length < 5 || full.length > 15 ? null : full;
  }
  function amount(s) {
    s = t(s).replace(',', '.'); if (!s) return '';
    var n = Number(s); return isFinite(n) && n >= 0.01 && n <= 999999999.99 ? n.toFixed(2) : null;
  }
  function ibanOk(s) {
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s) || (s.slice(0, 2) === 'IT' && s.length !== 27)) return false;
    var r = 0, x = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, function (c) { return c.charCodeAt(0) - 55; });
    for (var i = 0; i < x.length; i++) r = (r * 10 + Number(x[i])) % 97;
    return r === 1;
  }
  var wesc = function (s) { return s.replace(/([\\;,:"])/g, '\\$1'); };
  var vesc = function (s) { return t(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1'); };
  var stamp = function (s) { return t(s).replace(/[-:]/g, '').slice(0, 13) + '00'; };
  var handle = function (s) { return t(s).replace(/^@/, ''); };

  var BUILD = {
    url: function (v) {
      var u = webAddress(v.url); if (u === '') return none; if (u === null) return bad('url');
      var tags = [['utm_source', v.source], ['utm_medium', v.medium], ['utm_campaign', v.campaign]].filter(function (p) { return t(p[1]); });
      if (tags.length && /^https?:/i.test(u)) { var x = new URL(u); tags.forEach(function (p) { x.searchParams.set(p[0], t(p[1])); }); u = x.href; }
      return ok(u);
    },
    text: function (v) { return t(v.text) ? ok(String(v.text)) : none; },
    wifi: function (v) {
      var s = v.ssid || ''; if (!t(s)) return none;
      var sec = v.sec || 'WPA', p = v.pass || '';
      if (sec === 'WPA' && p.length < 8) return bad('wifipass');
      return ok('WIFI:T:' + sec + ';S:' + wesc(s) + ';' + (sec === 'nopass' ? '' : 'P:' + wesc(p) + ';') + (v.hidden ? 'H:true;' : '') + ';');
    },
    vcard: function (v) {
      if (!t(v.first) && !t(v.last) && !t(v.org)) return none;
      if (t(v.email) && !/^\S+@\S+\.\S+$/.test(t(v.email))) return bad('email');
      var site = webAddress(v.site); if (site === null) return bad('url');
      var L = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vesc(v.last) + ';' + vesc(v.first) + ';;;', 'FN:' + vesc([t(v.first), t(v.last)].filter(Boolean).join(' ') || v.org)];
      if (t(v.org)) L.push('ORG:' + vesc(v.org)); if (t(v.title)) L.push('TITLE:' + vesc(v.title));
      if (t(v.cell)) L.push('TEL;TYPE=CELL:' + t(v.cell).replace(/[^\d+]/g, '')); if (t(v.work)) L.push('TEL;TYPE=WORK:' + t(v.work).replace(/[^\d+]/g, ''));
      if (t(v.email)) L.push('EMAIL:' + vesc(v.email)); if (site) L.push('URL:' + site);
      if (t(v.street) || t(v.city) || t(v.zip) || t(v.country)) L.push('ADR:;;' + vesc(v.street) + ';' + vesc(v.city) + ';;' + vesc(v.zip) + ';' + vesc(v.country));
      if (t(v.note)) L.push('NOTE:' + vesc(v.note));
      return ok(L.concat('END:VCARD').join('\r\n'));
    },
    whatsapp: function (v) { var n = intl(v); if (n === '') return none; if (!n) return bad('phone'); return ok('https://wa.me/' + n + (t(v.msg) ? '?text=' + encodeURIComponent(t(v.msg)) : '')); },
    phone: function (v) { var n = intl(v); return n === '' ? none : n ? ok('tel:+' + n) : bad('phone'); },
    sms: function (v) { var n = intl(v); return n === '' ? none : n ? ok('SMSTO:+' + n + ':' + t(v.msg)) : bad('phone'); },
    telegram: function (v) { var u = handle(v.user); if (!u) return none; if (/^https?:\/\//i.test(u)) return webAddress(u) ? ok(u) : bad('url'); return /^[A-Za-z0-9_+-]+$/.test(u) ? ok('https://t.me/' + u) : bad('user'); },
    social: function (v) {
      var u = handle(v.user); if (!u) return none;
      if (/^(https?:\/\/|www\.)/i.test(u)) { var w = webAddress(u); return w ? ok(w) : bad('url'); }
      return /[\s?#]/.test(u) ? bad('user') : ok((SOCIALS[v.net] || SOCIALS.instagram)[1] + encodeURI(u));
    },
    email: function (v) {
      if (!t(v.to)) return none; if (!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(t(v.to))) return bad('email');
      var q = [['subject', v.subj], ['body', v.body]].filter(function (p) { return t(p[1]); }).map(function (p) { return p[0] + '=' + encodeURIComponent(t(p[1]).replace(/\r?\n/g, '\r\n')); }).join('&');
      return ok('mailto:' + t(v.to) + (q ? '?' + q : ''));
    },
    event: function (v) {
      if (!t(v.title) || !t(v.start)) return none; if (t(v.end) && t(v.end) < t(v.start)) return bad('dates');
      var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'SUMMARY:' + vesc(v.title), 'DTSTART:' + stamp(v.start)];
      if (t(v.end)) L.push('DTEND:' + stamp(v.end)); if (t(v.place)) L.push('LOCATION:' + vesc(v.place)); if (t(v.desc)) L.push('DESCRIPTION:' + vesc(v.desc));
      return ok(L.concat('END:VEVENT', 'END:VCALENDAR').join('\r\n'));
    },
    maps: function (v) { return t(v.q) ? ok('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(t(v.q))) : none; },
    review: function (v) { var p = t(v.pid); return !p ? none : /^[\w-]{10,}$/.test(p) ? ok('https://search.google.com/local/writereview?placeid=' + p) : bad('user'); },
    paypal: function (v) { var u = handle(v.user).replace(/^(https?:\/\/)?(www\.)?paypal\.(me|com\/paypalme)\//i, ''); if (!u) return none; if (!/^[A-Za-z0-9]+$/.test(u)) return bad('user'); var a = amount(v.amount); return a === null ? bad('amount') : ok('https://paypal.me/' + u + (a ? '/' + a + 'EUR' : '')); },
    // EPC069-12, version 002: the standard asks for correction level M
    sepa: function (v) {
      var i = t(v.iban).replace(/\s/g, '').toUpperCase(); if (!i) return none; if (!ibanOk(i)) return bad('iban');
      var name = t(v.name).slice(0, 70); if (!name) return bad('payee');
      var a = amount(v.amount); if (a === null) return bad('amount');
      return { data: ['BCD', '002', '1', 'SCT', '', name, i, a ? 'EUR' + a : '', '', '', t(v.reason).slice(0, 140)].join('\n').replace(/\n+$/, ''), ec: 'M' };
    },
  };

  // Longest value of each field, in characters. The whole code has its own limit too: see CAPACITY.
  var LIMITS = { url: 2048, text: 2900, ssid: 32, pass: 64, phone: 20, cell: 24, work: 24, amount: 12, iban: 42, pid: 200, msg: 1000, body: 1500, desc: 1000, note: 500, q: 300, subj: 200, user: 300, site: 500, email: 254, to: 254, reason: 140 };
  function limit(type, id) { return type === 'sepa' && id === 'name' ? 70 : LIMITS[id] || 120; }
  // Bytes that fit in the largest QR code (177 x 177) for each level of error correction
  var CAPACITY = { L: 2953, M: 2331, Q: 1663, H: 1273 };
  var bytes = function (s) { return new TextEncoder().encode(s || '').length; };

  // One text typed or pasted by a person: a web address without https:// gets it, "LOT.A12" or "file.txt" stay as they are.
  var TLD = /\.([a-z]{2}|com|net|org|info|biz|edu|gov|app|dev|shop|store|online|site|website|cloud|blog|tech|art|design|studio|club|xyz|live|life|world|travel|hotel|restaurant|pizza|cafe|bar|menu|events|agency|group|email|link|page|pro|name|mobi|academy|school|digital|media|news|photo|photography|video|music|games|space|today|zone|coop|museum|bio|social|services|solutions|center|city|house|land|farm|wine|fashion|jewelry|fitness|health|clinic|care|legal|finance|bank)$/i;
  function asContent(s) {
    if (/^www\.\S+$/i.test(s)) return webAddress(s) || s;
    var m = s.match(/^([a-z0-9-]+(?:\.[a-z0-9-]+)+)(\/\S*)?$/i);
    return m && (TLD.test(m[1]) || (m[2] && /\.[a-z]{2,}$/i.test(m[1]))) ? webAddress(s) || s : s;
  }
  // Lists: "name; content", also with tabs, or with commas when a link follows. A line that is already a content is never split.
  function lines(text, max) {
    var un = function (x) { return x.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"'); }, known = /^"?(https?:\/\/|www\.|wifi:|mailto:|tel:|smsto:|geo:)/i;
    return String(text).replace(/^\ufeff/, '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, max).map(function (l) {
      var m = null;
      if (!known.test(l)) {
        m = l.match(/^("(?:[^"]|"")*")\s*[;\t](.*)$/) || l.match(/^([^";\t][^;\t]*|)[;\t](.*)$/);
        if (!m) { m = l.match(/^("(?:[^"]|"")*"|[^,"]*)\s*,(.*)$/); if (m && !known.test(m[2].trim())) m = null; }
      }
      return m && m[2].trim() ? { name: un(m[1]), data: asContent(un(m[2])) } : { name: '', data: asContent(un(l)) };
    });
  }

  function build(type, values) {
    var T = TYPES.find(function (x) { return x.id === type; }), v = values || {};
    if (!T) return none;
    var over = T.fields.find(function (x) { return typeof v[x.id] === 'string' && (!x.when || x.when(v)) && v[x.id].length > limit(type, x.id); });
    return over ? { data: '', error: 'long', field: over.id } : BUILD[type](v);
  }

  root.QRContent = { TYPES: TYPES, PREFIXES: PREFIXES, SOCIALS: SOCIALS, ERRORS: ERRORS, build: build, limit: limit, CAPACITY: CAPACITY, bytes: bytes, webAddress: webAddress, asContent: asContent, lines: lines };
}(typeof globalThis !== 'undefined' ? globalThis : this));
