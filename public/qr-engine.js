// QR Art Studio: drawing engine.
//
// build(data, design, images) returns a scene: a list of paths, texts and images in plain units.
// The same scene is drawn on a canvas (preview, PNG, JPG, WebP, PDF) and written as SVG, so every
// export is identical to the preview. No network, no DOM needed for build() and toSVG().
(function (root) {
  'use strict';

  var DEFAULTS = {
    mod: 'rounded', size: 100, eye: 'rounded', ball: 'rounded', shape: 'square', margin: 4, round: 4,
    mode: 'solid', c1: '#0b1220', c2: '#1f5eff', c3: '#0f7b4f', angle: 45, eyeC: null, ballC: null,
    bgMode: 'solid', bg: '#ffffff', bg2: '#dbe7ff', bgAngle: 90, veil: 75, dot: 50,
    logo: 'none', logoText: '', logoC: null, logoSize: 24, logoPlate: 'square',
    frame: 'none', frameText: 'SCAN ME', frameC: '#0b1220', font: 'sans', ec: 'auto',
  };
  var ENUM = {
    mod: ['square', 'rounded', 'dots', 'fluid', 'barsv', 'barsh', 'classy', 'leaf', 'diamond', 'hexagon', 'star', 'sparkle', 'heart', 'flower', 'plus', 'bubbles', 'mosaic', 'small'],
    eye: ['square', 'soft', 'rounded', 'circle', 'drop', 'petal', 'leaf', 'octagon', 'dots', 'gaps'],
    ball: ['square', 'rounded', 'circle', 'drop', 'leaf', 'octagon', 'diamond', 'star', 'heart', 'flower', 'grid', 'bars'],
    shape: ['square', 'circle'],
    mode: ['solid', 'linear', 'radial', 'multi'],
    bgMode: ['solid', 'gradient', 'none', 'image', 'photo'],
    logoPlate: ['square', 'circle', 'none'],
    frame: ['none', 'line', 'bottom', 'top', 'pill', 'bubble', 'corners', 'polaroid', 'phone', 'ticket', 'ring'],
    font: ['sans', 'round', 'serif', 'mono', 'hand', 'impact'],
    ec: ['auto', 'L', 'M', 'Q', 'H'],
  };
  var RANGE = { size: [60, 100], margin: [1, 8], round: [0, 14], angle: [0, 360], bgAngle: [0, 360], veil: [0, 95], dot: [30, 100], logoSize: [12, 34] };
  var FONTS = {
    sans: 'Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    round: '"Arial Rounded MT Bold", "Varela Round", Nunito, "Trebuchet MS", sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: 'Consolas, Menlo, "Courier New", monospace',
    hand: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
    impact: 'Impact, Haettenschweiler, "Arial Narrow", sans-serif',
  };
  var WEIGHT = { sans: 700, round: 700, serif: 700, mono: 700, hand: 700, impact: 400 };
  // brand colours of the built-in logos; the others use the QR colour
  var LOGO_COLORS = {
    instagram: '#d62976', whatsapp: '#1da851', facebook: '#1877f2', tiktok: '#010101', 'x-twitter': '#0f1419', youtube: '#ff0000',
    linkedin: '#0a66c2', telegram: '#229ed9', spotify: '#1aa34a', github: '#181717', discord: '#5865f2', pinterest: '#e60023',
    google: '#4285f4', paypal: '#003087', apple: '#1d1d1f', android: '#2f9e5b', threads: '#101010', twitch: '#9146ff', heart: '#e11d48',
  };

  var isColor = function (c) { return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c); };
  var f = function (n) { return String(Math.round(n * 100) / 100); };

  // Keeps only known fields with valid values: designs also come from files and from the local history.
  function normalize(input) {
    var d = Object.assign({}, DEFAULTS), s = input && typeof input === 'object' ? input : {};
    Object.keys(ENUM).forEach(function (k) { if (ENUM[k].indexOf(s[k]) >= 0) d[k] = s[k]; });
    Object.keys(RANGE).forEach(function (k) { var v = Number(s[k]); if (s[k] != null && isFinite(v)) d[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], v)); });
    ['c1', 'c2', 'c3', 'bg', 'bg2', 'frameC'].forEach(function (k) { if (isColor(s[k])) d[k] = s[k].toLowerCase(); });
    ['eyeC', 'ballC', 'logoC'].forEach(function (k) { d[k] = isColor(s[k]) ? s[k].toLowerCase() : null; });
    if (typeof s.frameText === 'string') d.frameText = s.frameText.slice(0, 40);
    if (typeof s.logoText === 'string') d.logoText = Array.from(s.logoText).slice(0, 4).join('');
    if (typeof s.logo === 'string' && (/^(none|text|image)$/.test(s.logo) || /^icon:[a-z-]+$/.test(s.logo))) d.logo = s.logo;
    return d;
  }

  // ---- colour helpers ----
  function lum(hex) {
    var v = [1, 3, 5].map(function (i) { var c = parseInt(hex.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function inkOn(bg) { return contrast('#ffffff', bg) >= contrast('#0b1220', bg) ? '#ffffff' : '#0b1220'; }

  // ---- path helpers ----
  function rr(x, y, w, h, r) {
    var a = typeof r === 'number' ? [r, r, r, r] : r, m = Math.min(w, h) / 2;
    a = a.map(function (v) { return Math.max(0, Math.min(v, m)); });
    var c = function (rad, ex, ey) { return rad ? 'A' + f(rad) + ' ' + f(rad) + ' 0 0 1 ' + f(ex) + ' ' + f(ey) : ''; };
    return 'M' + f(x + a[0]) + ' ' + f(y) + 'H' + f(x + w - a[1]) + c(a[1], x + w, y + a[1]) + 'V' + f(y + h - a[2]) + c(a[2], x + w - a[2], y + h)
      + 'H' + f(x + a[3]) + c(a[3], x, y + h - a[3]) + 'V' + f(y + a[0]) + c(a[0], x + a[0], y) + 'Z';
  }
  function circ(cx, cy, r) { return 'M' + f(cx - r) + ' ' + f(cy) + 'a' + f(r) + ' ' + f(r) + ' 0 1 1 ' + f(2 * r) + ' 0a' + f(r) + ' ' + f(r) + ' 0 1 1 ' + f(-2 * r) + ' 0Z'; }
  function poly(pts) { return 'M' + pts.map(function (p) { return f(p[0]) + ' ' + f(p[1]); }).join('L') + 'Z'; }
  function radial(cx, cy, n, rot, rad) { var p = []; for (var i = 0; i < n; i++) { var a = rot + i * 2 * Math.PI / n, r = rad(i); p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; }

  // Shapes used both for modules and for the centre of the corners. r = half side.
  function shape(kind, cx, cy, r) {
    switch (kind) {
      case 'circle': return circ(cx, cy, r);
      case 'diamond': return poly([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]]);
      case 'hexagon': return poly(radial(cx, cy, 6, Math.PI / 6, function () { return r * 1.06; }));
      case 'octagon': return poly(radial(cx, cy, 8, Math.PI / 8, function () { return r * 1.082; }));
      case 'star': return poly(radial(cx, cy + r * 0.06, 10, -Math.PI / 2, function (i) { return i % 2 ? r * 0.72 : r * 1.2; }));
      case 'sparkle': {
        var k = r * 0.42, q = r * 1.14;
        return 'M' + f(cx) + ' ' + f(cy - q) + 'Q' + f(cx + k) + ' ' + f(cy - k) + ' ' + f(cx + q) + ' ' + f(cy) + 'Q' + f(cx + k) + ' ' + f(cy + k) + ' ' + f(cx) + ' ' + f(cy + q)
          + 'Q' + f(cx - k) + ' ' + f(cy + k) + ' ' + f(cx - q) + ' ' + f(cy) + 'Q' + f(cx - k) + ' ' + f(cy - k) + ' ' + f(cx) + ' ' + f(cy - q) + 'Z';
      }
      case 'heart': {
        var h = r * 1.08;
        return 'M' + f(cx) + ' ' + f(cy + h * 0.95) + 'C' + f(cx - h * 1.5) + ' ' + f(cy + h * 0.05) + ' ' + f(cx - h * 0.95) + ' ' + f(cy - h * 1.35) + ' ' + f(cx) + ' ' + f(cy - h * 0.5)
          + 'C' + f(cx + h * 0.95) + ' ' + f(cy - h * 1.35) + ' ' + f(cx + h * 1.5) + ' ' + f(cy + h * 0.05) + ' ' + f(cx) + ' ' + f(cy + h * 0.95) + 'Z';
      }
      case 'flower': {
        var p = r * 0.5;
        return circ(cx - p, cy - p, p) + circ(cx + p, cy - p, p) + circ(cx - p, cy + p, p) + circ(cx + p, cy + p, p) + rr(cx - p, cy - p, 2 * p, 2 * p, 0);
      }
      case 'plus': { var t = r * 0.62; return poly([[cx - t, cy - r], [cx + t, cy - r], [cx + t, cy - t], [cx + r, cy - t], [cx + r, cy + t], [cx + t, cy + t], [cx + t, cy + r], [cx - t, cy + r], [cx - t, cy + t], [cx - r, cy + t], [cx - r, cy - t], [cx - t, cy - t]]); }
      default: return rr(cx - r, cy - r, 2 * r, 2 * r, 0);
    }
  }

  function hash(r, c, k) { var h = Math.imul(r + 101, 374761393) ^ Math.imul(c + 57, 668265263) ^ Math.imul(k + 11, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  // Path of one module. dark(r, c) tells whether a neighbour is on (for the styles that join up).
  function modulePath(style, r, c, x, y, u, scale, dark) {
    var s = u * scale, o = (u - s) / 2, cx = x + u / 2, cy = y + u / 2;
    switch (style) {
      case 'square': return rr(x + o, y + o, s, s, 0);
      case 'small': return rr(x + u * 0.12, y + u * 0.12, u * 0.76, u * 0.76, 0);
      case 'rounded': return rr(x + o, y + o, s, s, s * 0.32);
      case 'dots': return circ(cx, cy, s * 0.5);
      case 'bubbles': return circ(cx, cy, s * (0.42 + 0.11 * hash(r, c, 1)));
      case 'mosaic': { var q = s * (0.82 + 0.18 * hash(r, c, 2)); return rr(cx - q / 2, cy - q / 2, q, q, q * 0.12); }
      case 'leaf': return rr(x + o, y + o, s, s, [s * 0.5, 0, s * 0.5, 0]);
      case 'fluid': case 'classy': {
        var n = dark(r - 1, c), e = dark(r, c + 1), b = dark(r + 1, c), w = dark(r, c - 1), h = u * 0.5;
        if (style === 'fluid') return rr(x, y, u, u, [n || w ? 0 : h, n || e ? 0 : h, b || e ? 0 : h, b || w ? 0 : h]);
        return rr(x, y, u, u, [n || w ? 0 : h, 0, b || e ? 0 : h, 0]);
      }
      default: return shape(style, cx, cy, s / 2 * ({ diamond: 1.16, star: 1.16, sparkle: 1.12, heart: 1.06 }[style] || 1));
    }
  }
  // Inner fillets: a light cell surrounded by three joined dark cells gets a rounded corner.
  function filletPath(r, c, x, y, u, dark) {
    var k = u * 0.38, d = '';
    var n = dark(r - 1, c), e = dark(r, c + 1), b = dark(r + 1, c), w = dark(r, c - 1);
    if (n && w && dark(r - 1, c - 1)) d += 'M' + f(x) + ' ' + f(y) + 'H' + f(x + k) + 'A' + f(k) + ' ' + f(k) + ' 0 0 0 ' + f(x) + ' ' + f(y + k) + 'Z';
    if (n && e && dark(r - 1, c + 1)) d += 'M' + f(x + u) + ' ' + f(y) + 'V' + f(y + k) + 'A' + f(k) + ' ' + f(k) + ' 0 0 0 ' + f(x + u - k) + ' ' + f(y) + 'Z';
    if (b && e && dark(r + 1, c + 1)) d += 'M' + f(x + u) + ' ' + f(y + u) + 'H' + f(x + u - k) + 'A' + f(k) + ' ' + f(k) + ' 0 0 0 ' + f(x + u) + ' ' + f(y + u - k) + 'Z';
    if (b && w && dark(r + 1, c - 1)) d += 'M' + f(x) + ' ' + f(y + u) + 'V' + f(y + u - k) + 'A' + f(k) + ' ' + f(k) + ' 0 0 0 ' + f(x + k) + ' ' + f(y + u) + 'Z';
    return d;
  }

  // Corner radii by role: o = towards the corner of the code, i = towards its centre, s = the other two.
  function roles(pos, o, i, s) { return pos === 0 ? [o, s, i, s] : pos === 1 ? [s, o, s, i] : [s, i, s, o]; }

  // One finder pattern: {ring, ball} as paths (ring uses the even-odd rule).
  function eyePaths(ringStyle, ballStyle, pos, x, y, u) {
    var S = 7 * u, ring = '', ball = '', cx = x + S / 2, cy = y + S / 2, i, r;
    var R = { square: [0, 0, 0], soft: [1, 1, 1], rounded: [2.2, 2.2, 2.2], circle: [3.5, 3.5, 3.5], drop: [2.4, 0.3, 2.4], petal: [0.3, 2.4, 2.4], leaf: [0.3, 0.3, 2.4] }[ringStyle];
    if (R) {
      var out = roles(pos, R[0] * u, R[1] * u, R[2] * u);
      ring = rr(x, y, S, S, out) + rr(x + u, y + u, 5 * u, 5 * u, out.map(function (v) { return Math.max(0, v - u); }));
    } else if (ringStyle === 'octagon') {
      var oct = function (m, k) { var a = x + m, b = y + m, w = S - 2 * m; return poly([[a + k, b], [a + w - k, b], [a + w, b + k], [a + w, b + w - k], [a + w - k, b + w], [a + k, b + w], [a, b + w - k], [a, b + k]]); };
      ring = oct(0, 2 * u) + oct(u, 1.42 * u);
    } else if (ringStyle === 'dots') {
      for (i = 0; i < 7; i++) {
        [[i, 0], [i, 6]].forEach(function (p) { ring += circ(x + (p[0] + 0.5) * u, y + (p[1] + 0.5) * u, u * 0.56); });
        if (i > 0 && i < 6) [[0, i], [6, i]].forEach(function (p) { ring += circ(x + (p[0] + 0.5) * u, y + (p[1] + 0.5) * u, u * 0.56); });
      }
    } else { // gaps: four rounded bars
      ring = rr(x + u * 0.35, y, S - u * 0.7, u, u / 2) + rr(x + u * 0.35, y + 6 * u, S - u * 0.7, u, u / 2) + rr(x, y + u * 0.35, u, S - u * 0.7, u / 2) + rr(x + 6 * u, y + u * 0.35, u, S - u * 0.7, u / 2);
    }
    var bx = x + 2 * u, by = y + 2 * u, B = 3 * u;
    if (ballStyle === 'square') ball = rr(bx, by, B, B, 0);
    else if (ballStyle === 'rounded') ball = rr(bx, by, B, B, u * 0.9);
    else if (ballStyle === 'drop') ball = rr(bx, by, B, B, roles(pos, 1.2 * u, 0, 1.2 * u));
    else if (ballStyle === 'leaf') ball = rr(bx, by, B, B, roles(pos, 0, 0, 1 * u));
    else if (ballStyle === 'grid') { for (r = 0; r < 3; r++) for (i = 0; i < 3; i++) ball += circ(bx + (i + 0.5) * u, by + (r + 0.5) * u, u * 0.57); ball += rr(bx + u * 0.35, by + u * 0.35, u * 2.3, u * 2.3, 0); }
    else if (ballStyle === 'bars') { for (i = 0; i < 3; i++) ball += rr(bx + (i + 0.04) * u, by, u * 0.92, B, u * 0.46); ball += rr(bx + u * 0.4, by + u * 0.7, u * 2.2, u * 1.6, 0); }
    else ball = shape(ballStyle, cx, cy, B / 2 * (ballStyle === 'star' || ballStyle === 'heart' ? 1.2 : ballStyle === 'diamond' ? 1.14 : 1)) + (ballStyle === 'diamond' ? rr(cx - u * 1.22, cy - u * 1.22, u * 2.44, u * 2.44, u * 0.5) : '');
    return { ring: ring, ball: ball };
  }

  // ---- QR matrix ----
  function tryMake(data, level) {
    var q = root.qrcode;
    q.stringToBytes = q.stringToBytesFuncs['UTF-8']; // the library default breaks accents and emoji
    try { var qr = q(0, level); qr.addData(data); qr.make(); return qr; } catch (e) { return null; }
  }
  // Automatic correction: the strongest level that keeps the modules reasonably large.
  function encode(data, ec, hasLogo) {
    if (ec !== 'auto') { var one = tryMake(data, ec); return one && { qr: one, level: ec }; }
    var plan = hasLogo ? [['H', 77], ['Q', 177], ['M', 177], ['L', 177]] : [['H', 49], ['Q', 65], ['M', 105], ['L', 177]];
    for (var i = 0; i < plan.length; i++) { var qr = tryMake(data, plan[i][0]); if (qr && qr.getModuleCount() <= plan[i][1]) return { qr: qr, level: plan[i][0] }; }
    return null;
  }
  function alignment(n) {
    var v = (n - 17) / 4, res = [];
    if (v < 2) return res;
    var num = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (num * 2 - 2)) * 2, pos = [6];
    for (var p = n - 7; pos.length < num; p -= step) pos.splice(1, 0, p);
    pos.forEach(function (a) { pos.forEach(function (b) { if (!((a === 6 && b === 6) || (a === 6 && b === n - 7) || (a === n - 7 && b === 6))) res.push([a, b]); }); });
    return res;
  }

  // ---- text ----
  var measure = null;
  function textWidth(text, size, font) {
    if (typeof document !== 'undefined') {
      measure = measure || document.createElement('canvas').getContext('2d');
      measure.font = WEIGHT[font] + ' ' + size + 'px ' + FONTS[font];
      return measure.measureText(text).width;
    }
    return Array.from(text).length * size * 0.64;
  }
  function textNode(text, x, y, maxW, size, font, fill) {
    var w = textWidth(text, size, font);
    if (w > maxW) size = size * maxW / w;
    return { t: 'text', x: x, y: y + size * 0.35, size: size, text: text, font: font, fill: fill };
  }

  function gradient(mode, angle, x, y, s, stops) {
    if (mode === 'radial') return { type: 'radial', cx: x + s / 2, cy: y + s / 2, r: s * 0.62, stops: stops };
    var a = angle * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), l = (Math.abs(dx) + Math.abs(dy)) * s / 2;
    return { type: 'linear', x1: x + s / 2 - dx * l, y1: y + s / 2 - dy * l, x2: x + s / 2 + dx * l, y2: y + s / 2 + dy * l, stops: stops };
  }

  function build(data, design, images) {
    var D = normalize(design), im = images || {};
    if (!data) return { ok: false, reason: 'empty' };
    if (!im.bg && (D.bgMode === 'image' || D.bgMode === 'photo')) D.bgMode = 'solid';
    if (!im.logo && D.logo === 'image') D.logo = 'none';
    if (D.logo === 'text' && !D.logoText.trim()) D.logo = 'none';
    var enc = encode(data, D.ec, D.logo !== 'none');
    if (!enc) return { ok: false, reason: 'too_long' };
    var qr = enc.qr, n = qr.getModuleCount(), nodes = [], photo = D.bgMode === 'photo';
    var round = D.shape === 'circle' && !photo;
    var FR = D.frame, text = D.frameText.trim();

    // ---- layout: the QR card is a 1000 x 1000 square inside the frame ----
    var card = { x: 0, y: 0, s: 1000 }, W = 1000, H = 1000, R = D.round * 10;
    if (FR === 'line') { card.x = card.y = 34; W = H = 1068; }
    if (FR === 'bottom') { card.x = card.y = 34; W = 1068; H = 1034 + 190; }
    if (FR === 'top') { card.x = 34; card.y = 190; W = 1068; H = 1034 + 190; }
    if (FR === 'pill') { H = 1170; }
    if (FR === 'bubble') { card.y = 220; H = 1220; }
    if (FR === 'corners') { card.x = card.y = 50; W = 1100; H = text ? 1260 : 1100; }
    if (FR === 'polaroid') { card.x = card.y = 60; W = 1120; H = 1290; }
    if (FR === 'phone') { card.x = 70; card.y = 170; W = 1140; H = 1500; }
    if (FR === 'ticket') { card.x = card.y = 40; W = 1080; H = 1290; }
    if (FR === 'ring') { var ringD = round ? 1290 : 1640; card.x = card.y = (ringD - 1000) / 2; W = H = ringD; }

    var fc = D.frameC, ink = inkOn(fc);
    var frameOnCard = FR === 'pill' || FR === 'corners' || FR === 'polaroid' || FR === 'ticket';
    var bodyD = '', holeR = Math.max(0, R - 10);
    if (FR === 'none') bodyD = rr(0, 0, W, H, R);
    if (FR === 'line') bodyD = rr(11, 11, W - 22, H - 22, R + 12);
    if (FR === 'pill' || FR === 'corners') bodyD = rr(0, 0, W, H, R);
    if (FR === 'polaroid') bodyD = rr(5, 5, W - 10, H - 10, 14);
    if (FR === 'bottom' || FR === 'top' || FR === 'phone') bodyD = rr(card.x, card.y, 1000, 1000, holeR);
    if (FR === 'bubble') bodyD = rr(0, card.y, 1000, 1000, R);
    if (FR === 'ring') bodyD = circ(W / 2, H / 2, W / 2 - 128);
    if (FR === 'ticket') {
      var ny = 1062, nr = 34, a = 8, b = W - 8, bot = H - 8, k = 40;
      bodyD = 'M' + (a + k) + ' ' + a + 'H' + (b - k) + 'A' + k + ' ' + k + ' 0 0 1 ' + b + ' ' + (a + k) + 'V' + (ny - nr) + 'A' + nr + ' ' + nr + ' 0 0 0 ' + b + ' ' + (ny + nr) + 'V' + (bot - k)
        + 'A' + k + ' ' + k + ' 0 0 1 ' + (b - k) + ' ' + bot + 'H' + (a + k) + 'A' + k + ' ' + k + ' 0 0 1 ' + a + ' ' + (bot - k) + 'V' + (ny + nr) + 'A' + nr + ' ' + nr + ' 0 0 0 ' + a + ' ' + (ny - nr) + 'V' + (a + k) + 'A' + k + ' ' + k + ' 0 0 1 ' + (a + k) + ' ' + a + 'Z';
    }
    var bx = FR === 'bottom' || FR === 'top' || FR === 'phone' || FR === 'bubble' ? { x: card.x, y: card.y, w: 1000, h: 1000 } : { x: 0, y: 0, w: W, h: H };

    // ---- background ----
    if (D.bgMode === 'solid' || photo) nodes.push({ t: 'path', d: bodyD, fill: D.bg });
    else if (D.bgMode === 'gradient') nodes.push({ t: 'path', d: bodyD, fill: gradient('linear', D.bgAngle, bx.x, bx.y, Math.max(bx.w, bx.h), [D.bg, D.bg2]) });
    else if (D.bgMode === 'image') {
      nodes.push({ t: 'image', img: im.bg, x: bx.x, y: bx.y, w: bx.w, h: bx.h, clip: bodyD });
      nodes.push({ t: 'path', d: bodyD, fill: D.bg, op: D.veil / 100 });
    }

    // ---- frame ----
    if (FR === 'line') nodes.push({ t: 'path', d: bodyD, stroke: fc, sw: 22 });
    if (FR === 'bottom' || FR === 'top') {
      nodes.push({ t: 'path', d: rr(0, 0, W, H, R + 24) + bodyD, fill: fc, rule: 'evenodd' });
      nodes.push(textNode(text, W / 2, FR === 'bottom' ? 1034 + 92 : 98, 900, 104, D.font, ink));
    }
    if (FR === 'pill' && text) {
      var tw = Math.min(800, Math.max(260, textWidth(text, 74, D.font) + 110));
      nodes.push({ t: 'path', d: rr((W - tw) / 2, 1000, tw, 124, 62), fill: fc }, textNode(text, W / 2, 1062, tw - 80, 74, D.font, ink));
    }
    if (FR === 'bubble') {
      nodes.push({ t: 'path', d: rr(60, 0, W - 120, 160, 46) + poly([[W / 2 - 42, 158], [W / 2 + 42, 158], [W / 2, 206]]), fill: fc });
      nodes.push(textNode(text, W / 2, 80, 780, 84, D.font, ink));
    }
    if (FR === 'corners') {
      var L = 190, m = 24, w1 = W - 24, h1 = 1076, q = 46, cr = function (d) { nodes.push({ t: 'path', d: d, stroke: fc, sw: 26, cap: true }); };
      cr('M' + m + ' ' + (m + L) + 'V' + (m + q) + 'A' + q + ' ' + q + ' 0 0 1 ' + (m + q) + ' ' + m + 'H' + (m + L));
      cr('M' + (w1 - L) + ' ' + m + 'H' + (w1 - q) + 'A' + q + ' ' + q + ' 0 0 1 ' + w1 + ' ' + (m + q) + 'V' + (m + L));
      cr('M' + w1 + ' ' + (h1 - L) + 'V' + (h1 - q) + 'A' + q + ' ' + q + ' 0 0 1 ' + (w1 - q) + ' ' + h1 + 'H' + (w1 - L));
      cr('M' + (m + L) + ' ' + h1 + 'H' + (m + q) + 'A' + q + ' ' + q + ' 0 0 1 ' + m + ' ' + (h1 - q) + 'V' + (h1 - L));
      if (text) nodes.push(textNode(text, W / 2, 1172, 980, 96, D.font, fc));
    }
    if (FR === 'polaroid') {
      nodes.push({ t: 'path', d: bodyD, stroke: fc, sw: 6, op: 0.35 });
      if (text) nodes.push(textNode(text, W / 2, 1172, 960, 104, D.font, fc));
    }
    if (FR === 'phone') {
      nodes.push({ t: 'path', d: rr(0, 0, W, H, 130) + bodyD, fill: fc, rule: 'evenodd' });
      nodes.push({ t: 'path', d: rr(W / 2 - 130, 62, 260, 46, 23), fill: ink, op: 0.28 });
      nodes.push({ t: 'path', d: rr(W / 2 - 170, H - 58, 340, 14, 7), fill: ink, op: 0.5 });
      if (text) nodes.push(textNode(text, W / 2, 1300, 940, 104, D.font, ink));
    }
    if (FR === 'ticket') {
      nodes.push({ t: 'path', d: bodyD, stroke: fc, sw: 14 });
      nodes.push({ t: 'path', d: 'M70 1062H' + (W - 70), stroke: fc, sw: 8, dash: [22, 18] });
      if (text) nodes.push(textNode(text, W / 2, 1172, 900, 100, D.font, fc));
    }
    if (FR === 'ring') {
      nodes.push({ t: 'path', d: circ(W / 2, H / 2, W / 2) + bodyD, fill: fc, rule: 'evenodd' });
      if (text) ringText(nodes, text, W / 2, W / 2 - 64, D.font, ink);
    }

    // ---- modules ----
    var ring = round ? n / Math.SQRT2 + 1.5 : 0;
    var side = round ? 2 * (ring + D.margin * 0.5) : n + 2 * D.margin;
    var u = card.s / side, ox = card.x + (card.s - n * u) / 2, oy = card.y + (card.s - n * u) / 2, qs = n * u;
    var isEye = function (r, c) { return (r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7); };
    var hole = 0, mid = n / 2;
    if (D.logo !== 'none') hole = n * Math.min(D.logoSize, { L: 13, M: 20 }[enc.level] || 99) / 200; // a logo may only hide what the correction can rebuild
    var inHole = function (r, c) {
      if (!hole) return false;
      var dy = Math.abs(r + 0.5 - mid), dx = Math.abs(c + 0.5 - mid);
      return D.logoPlate === 'square' ? dx < hole + 0.35 && dy < hole + 0.35 : Math.hypot(dx, dy) < hole + 0.55;
    };
    // The small alignment marks stay solid with every style: readers lean on them to straighten the picture.
    var marks = {}, solid = !photo && D.mod !== 'square';
    if (solid) alignment(n).forEach(function (p) { if (!hole || !(inHole(p[0], p[1]) || inHole(p[0] - 2, p[1] - 2) || inHole(p[0] + 2, p[1] + 2) || inHole(p[0] - 2, p[1] + 2) || inHole(p[0] + 2, p[1] - 2))) for (var i = -2; i <= 2; i++) for (var j = -2; j <= 2; j++) marks[(p[0] + i) + ',' + (p[1] + j)] = 1; });
    var on = function (r, c) {
      if (marks[r + ',' + c]) return false;
      if (r >= 0 && c >= 0 && r < n && c < n) return qr.isDark(r, c) && !isEye(r, c) && !inHole(r, c);
      if (!round || (r >= -1 && c >= -1 && r <= n && c <= n)) return false;
      return Math.hypot(r + 0.5 - mid, c + 0.5 - mid) < ring - 0.5 && hash(r, c, 7) < 0.48;
    };
    var from = round ? -Math.ceil(ring) : 0, to = round ? n + Math.ceil(ring) : n;
    var colors = [D.c1, D.c2, D.c3], buckets = ['', '', ''], add = function (d, r, c) { buckets[D.mode === 'multi' ? Math.floor(hash(r, c, 3) * 3) : 0] += d; };
    var gbox = round ? [ox + qs / 2 - ring * u, oy + qs / 2 - ring * u, 2 * ring * u] : [ox, oy, qs];
    var main = D.mode === 'linear' || D.mode === 'radial' ? gradient(D.mode, D.angle, gbox[0], gbox[1], gbox[2], [D.c1, D.c2]) : D.c1;
    var r, c, start, light = '';

    if (photo) {
      var pad = Math.min(1, D.margin) * u;
      nodes.push({ t: 'image', img: im.bg, x: ox - pad, y: oy - pad, w: qs + 2 * pad, h: qs + 2 * pad, clip: rr(ox - pad, oy - pad, qs + 2 * pad, qs + 2 * pad, pad) });
      var full = {}, dot = D.dot / 100;
      alignment(n).forEach(function (p) { for (var i = -2; i <= 2; i++) for (var j = -2; j <= 2; j++) full[(p[0] + i) + ',' + (p[1] + j)] = 1; });
      for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
        if (isEye(r, c) || inHole(r, c)) continue;
        var x = ox + c * u, y = oy + r * u, big = full[r + ',' + c];
        var d = big ? rr(x, y, u, u, 0) : modulePath(D.mod === 'fluid' || D.mod === 'classy' || D.mod.indexOf('bars') === 0 ? 'dots' : D.mod, r, c, x + u * (1 - dot) / 2, y + u * (1 - dot) / 2, u * dot, 1, on);
        if (qr.isDark(r, c)) add(d, r, c); else light += d;
      }
      // light border around the corners, so the readers find them on any picture
      [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
        var ex = p[1] ? ox + p[1] * u - u : ox - pad, ey = p[0] ? oy + p[0] * u - u : oy - pad;
        light += rr(ex, ey, 8 * u + (p[1] ? pad : pad), 8 * u + pad, u);
      });
      nodes.push({ t: 'path', d: light, fill: D.bg });
    } else if (D.mod === 'barsv' || D.mod === 'barsh') {
      var v = D.mod === 'barsv', th = u * 0.86 * D.size / 100, off = (u - th) / 2;
      for (var i1 = from; i1 < to; i1++) {
        start = null;
        for (var j1 = from; j1 <= to; j1++) {
          var is = j1 < to && (v ? on(j1, i1) : on(i1, j1));
          if (is && start === null) start = j1;
          if (!is && start !== null) {
            var len = (j1 - start) * u - 2 * off;
            add(v ? rr(ox + i1 * u + off, oy + start * u + off, th, len, th / 2) : rr(ox + start * u + off, oy + i1 * u + off, len, th, th / 2), v ? start : i1, v ? i1 : start);
            start = null;
          }
        }
      }
    } else {
      for (r = from; r < to; r++) for (c = from; c < to; c++) {
        if (on(r, c)) add(modulePath(D.mod, r, c, ox + c * u, oy + r * u, u, D.size / 100, on), r, c);
        else if (D.mod === 'fluid' && !inHole(r, c)) add(filletPath(r, c, ox + c * u, oy + r * u, u, on), r, c);
      }
    }
    var markD = ''; if (solid) alignment(n).forEach(function (p) { if (!marks[p[0] + ',' + p[1]]) return; var x = ox + (p[1] - 2) * u, y = oy + (p[0] - 2) * u; markD += rr(x, y, 5 * u, 5 * u, 1.2 * u) + rr(x + u, y + u, 3 * u, 3 * u, 0.4 * u) + rr(x + 2 * u, y + 2 * u, u, u, 0.35 * u); });
    if (markD) nodes.push({ t: 'path', d: markD, fill: main, rule: 'evenodd' });
    buckets.forEach(function (d, i) { if (d) nodes.push({ t: 'path', d: d, fill: D.mode === 'multi' ? colors[i] : main }); });

    // ---- corners ----
    var ringD2 = '', ballD = '';
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p, i) { var e = eyePaths(D.eye, D.ball, i, ox + p[1] * u, oy + p[0] * u, u); ringD2 += e.ring; ballD += e.ball; });
    nodes.push({ t: 'path', d: ringD2, fill: D.eyeC || main, rule: D.eye === 'dots' || D.eye === 'gaps' ? 'nonzero' : 'evenodd' });
    nodes.push({ t: 'path', d: ballD, fill: D.ballC || D.eyeC || main });

    // ---- logo ----
    if (hole) {
      var ls = hole * u, lx = ox + qs / 2, ly = oy + qs / 2, plateD = D.logoPlate === 'circle' ? circ(lx, ly, ls) : rr(lx - ls, ly - ls, 2 * ls, 2 * ls, ls * 0.28);
      if (D.logoPlate !== 'none') nodes.push({ t: 'path', d: plateD, fill: D.bg });
      var inner = ls * (D.logoPlate === 'circle' ? 0.66 : 0.8);
      if (D.logo === 'image') {
        var iw = im.logo.w || 1, ih = im.logo.h || 1, fill = D.logoPlate === 'none' ? 1 : D.logoPlate === 'circle' ? 0.94 : 0.9;
        if (D.logoPlate === 'circle') nodes.push({ t: 'image', img: im.logo, x: lx - ls * fill, y: ly - ls * fill, w: 2 * ls * fill, h: 2 * ls * fill, clip: circ(lx, ly, ls * fill) });
        else { var k2 = 2 * ls * fill / Math.max(iw, ih); nodes.push({ t: 'image', img: im.logo, x: lx - iw * k2 / 2, y: ly - ih * k2 / 2, w: iw * k2, h: ih * k2, clip: rr(lx - iw * k2 / 2, ly - ih * k2 / 2, iw * k2, ih * k2, ls * 0.12) }); }
      } else if (D.logo === 'text') {
        nodes.push(textNode(D.logoText, lx, ly, inner * 1.9, inner * 1.75, D.font, D.logoC || D.c1));
      } else {
        var ic = root.QRIcons && root.QRIcons.all[D.logo.slice(5)];
        if (ic) { var sc = 2 * inner / Math.max(ic[0], ic[1]); nodes.push({ t: 'path', d: ic[2], fill: D.logoC || LOGO_COLORS[D.logo.slice(5)] || D.c1, m: [sc, 0, 0, sc, lx - ic[0] * sc / 2, ly - ic[1] * sc / 2] }); }
      }
    }
    return { ok: true, w: W, h: H, nodes: nodes, modules: n, version: (n - 17) / 4, level: enc.level, unit: u, design: D, frameOnCard: frameOnCard };
  }

  // Text along the top of a circle, repeated along the bottom when it is short enough.
  function ringText(nodes, text, c, r, font, fill) {
    var size = 84, chars = Array.from(text), gap = 0.06;
    var widths = function () { return chars.map(function (ch) { return textWidth(ch, size, font) * 1.04 + size * gap; }); };
    var ws = widths(), total = ws.reduce(function (a, b) { return a + b; }, 0), max = Math.PI * r * 0.86;
    if (total > max) { size *= max / total; ws = widths(); total = ws.reduce(function (a, b) { return a + b; }, 0); }
    var arc = function (top) {
      var at = -total / 2;
      chars.forEach(function (ch, i) {
        var a = (at + ws[i] / 2) / r; at += ws[i];
        var rad = top ? r - size * 0.35 : r + size * 0.35;
        nodes.push({ t: 'text', x: 0, y: 0, size: size, text: ch, font: font, fill: fill, m: top
          ? [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), c + rad * Math.sin(a), c - rad * Math.cos(a)]
          : [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a), c + rad * Math.sin(a), c + rad * Math.cos(a)] });
      });
    };
    arc(true); arc(false);
  }

  // ---- canvas ----
  function draw(scene, ctx, scale) {
    var paint = function (p) {
      if (typeof p === 'string') return p;
      var g = p.type === 'radial' ? ctx.createRadialGradient(p.cx, p.cy, 0, p.cx, p.cy, p.r) : ctx.createLinearGradient(p.x1, p.y1, p.x2, p.y2);
      p.stops.forEach(function (s, i) { g.addColorStop(i / (p.stops.length - 1), s); });
      return g;
    };
    ctx.save(); ctx.scale(scale, scale);
    var each = function (o) {
      ctx.save();
      if (o.op != null) ctx.globalAlpha = o.op;
      if (o.m) ctx.transform.apply(ctx, o.m);
      if (o.t === 'group') {
        if (o.clip) ctx.clip(new Path2D(o.clip));
        o.nodes.forEach(each);
      } else if (o.t === 'path') {
        var p = new Path2D(o.d);
        if (o.fill) { ctx.fillStyle = paint(o.fill); ctx.fill(p, o.rule || 'nonzero'); }
        if (o.stroke) { ctx.strokeStyle = paint(o.stroke); ctx.lineWidth = o.sw; if (o.cap) ctx.lineCap = ctx.lineJoin = 'round'; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke(p); }
      } else if (o.t === 'text') {
        ctx.font = WEIGHT[o.font] + ' ' + o.size + 'px ' + FONTS[o.font]; ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = o.fill; ctx.fillText(o.text, o.x, o.y);
      } else if (o.t === 'image' && o.img && o.img.el) {
        if (o.clip) ctx.clip(new Path2D(o.clip));
        ctx.imageSmoothingQuality = 'high';
        var k = Math.max(o.w / o.img.w, o.h / o.img.h), sw = o.w / k, sh = o.h / k;
        ctx.drawImage(o.img.el, (o.img.w - sw) / 2, (o.img.h - sh) / 2, sw, sh, o.x, o.y, o.w, o.h);
      }
      ctx.restore();
    };
    scene.nodes.forEach(each);
    ctx.restore();
  }
  // New canvas `px` wide; `flat` paints a colour underneath (JPG and PDF have no transparency).
  function toCanvas(scene, px, flat) {
    var cv = document.createElement('canvas'), k = px / scene.w;
    cv.width = Math.round(px); cv.height = Math.round(scene.h * k);
    var ctx = cv.getContext('2d', { willReadFrequently: px < 900 });
    if (flat) { ctx.fillStyle = flat; ctx.fillRect(0, 0, cv.width, cv.height); }
    draw(scene, ctx, k);
    return cv;
  }

  // ---- SVG ----
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); }
  var uid = 0;
  function toSVG(scene, opts) {
    opts = opts || {};
    var defs = '', body = '', id = 'q' + (++uid) + '_', k = 0;
    var paint = function (p) {
      if (typeof p === 'string') return p;
      var name = id + (k++), stops = p.stops.map(function (s, i) { return '<stop offset="' + f(i / (p.stops.length - 1)) + '" stop-color="' + s + '"/>'; }).join('');
      defs += p.type === 'radial' ? '<radialGradient id="' + name + '" gradientUnits="userSpaceOnUse" cx="' + f(p.cx) + '" cy="' + f(p.cy) + '" r="' + f(p.r) + '">' + stops + '</radialGradient>'
        : '<linearGradient id="' + name + '" gradientUnits="userSpaceOnUse" x1="' + f(p.x1) + '" y1="' + f(p.y1) + '" x2="' + f(p.x2) + '" y2="' + f(p.y2) + '">' + stops + '</linearGradient>';
      return 'url(#' + name + ')';
    };
    var each = function (o) {
      var a = (o.op != null ? ' opacity="' + f(o.op) + '"' : '') + (o.m ? ' transform="matrix(' + o.m.map(function (v) { return Math.round(v * 1e5) / 1e5; }).join(' ') + ')"' : '');
      if (o.t === 'group') {
        var gc = ''; if (o.clip) { var gn = id + (k++); defs += '<clipPath id="' + gn + '"><path d="' + o.clip + '"/></clipPath>'; gc = ' clip-path="url(#' + gn + ')"'; }
        body += '<g' + a + gc + '>'; o.nodes.forEach(each); body += '</g>';
      } else if (o.t === 'path') {
        body += '<path d="' + o.d + '" fill="' + (o.fill ? paint(o.fill) : 'none') + '"' + (o.rule === 'evenodd' ? ' fill-rule="evenodd"' : '')
          + (o.stroke ? ' stroke="' + paint(o.stroke) + '" stroke-width="' + o.sw + '"' + (o.cap ? ' stroke-linecap="round" stroke-linejoin="round"' : '') + (o.dash ? ' stroke-dasharray="' + o.dash.join(' ') + '"' : '') : '') + a + '/>';
      } else if (o.t === 'text') {
        body += '<text x="' + f(o.x) + '" y="' + f(o.y) + '" font-family="' + esc(FONTS[o.font]) + '" font-size="' + f(o.size) + '" font-weight="' + WEIGHT[o.font] + '" text-anchor="' + ({ left: 'start', right: 'end' }[o.align] || 'middle') + '" fill="' + o.fill + '"' + a + '>' + esc(o.text) + '</text>';
      } else if (o.t === 'image' && o.img && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(o.img.src)) {
        var cl = ''; if (o.clip) { var nm = id + (k++); defs += '<clipPath id="' + nm + '"><path d="' + o.clip + '"/></clipPath>'; cl = ' clip-path="url(#' + nm + ')"'; }
        body += '<image x="' + f(o.x) + '" y="' + f(o.y) + '" width="' + f(o.w) + '" height="' + f(o.h) + '" preserveAspectRatio="xMidYMid slice" href="' + o.img.src + '"' + cl + a + '/>';
      }
    };
    scene.nodes.forEach(each);
    if (opts.inner) return (defs ? '<defs>' + defs + '</defs>' : '') + body;
    var size = opts.width ? ' width="' + opts.width + '" height="' + f(opts.width * scene.h / scene.w) + '"' : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + f(scene.w) + ' ' + f(scene.h) + '"' + size + (opts.attrs || '') + '>' + (defs ? '<defs>' + defs + '</defs>' : '') + body + '</svg>';
  }

  // Small samples for the option buttons.
  function sample(kind, value) {
    var o = '<svg viewBox="0 0 70 70" fill="currentColor" aria-hidden="true">';
    if (kind === 'mod') {
      var M = ['1101', '1011', '1110', '0111'], on = function (r, c) { return !!(M[r] && M[r][c] === '1'); }, d = '', u = 15, p = 5;
      if (value === 'barsv') [[0, 0, 3], [1, 0, 1], [1, 2, 2], [2, 1, 3], [3, 0, 2], [3, 3, 1]].forEach(function (b) { d += rr(p + b[0] * u + 1, p + b[1] * u + 1, u - 2, b[2] * u - 2, 6.5); });
      else if (value === 'barsh') [[0, 0, 2], [3, 0, 1], [0, 1, 1], [2, 1, 2], [0, 2, 3], [1, 3, 3]].forEach(function (b) { d += rr(p + b[0] * u + 1, p + b[1] * u + 1, b[2] * u - 2, u - 2, 6.5); });
      else for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) { if (on(r, c)) d += modulePath(value, r, c, p + c * u, p + r * u, u, 1, on); else if (value === 'fluid') d += filletPath(r, c, p + c * u, p + r * u, u, on); }
      return o + '<path d="' + d + '"/></svg>';
    }
    var e = eyePaths(kind === 'eye' ? value : 'soft', kind === 'ball' ? value : 'rounded', 0, 7, 7, 8), dim = ' opacity=".28"';
    return o + '<path fill-rule="' + (value === 'dots' || value === 'gaps' ? 'nonzero' : 'evenodd') + '" d="' + e.ring + '"' + (kind === 'ball' ? dim : '') + '/><path d="' + e.ball + '"' + (kind === 'eye' ? dim : '') + '/></svg>';
  }

  root.QRArt = { DEFAULTS: DEFAULTS, ENUM: ENUM, RANGE: RANGE, FONTS: FONTS, normalize: normalize, build: build, draw: draw, toCanvas: toCanvas, toSVG: toSVG, sample: sample, contrast: contrast, lum: lum, inkOn: inkOn, alignment: alignment, textWidth: textWidth, WEIGHT: WEIGHT, rr: rr, circ: circ, poly: poly };
}(typeof globalThis !== 'undefined' ? globalThis : this));
