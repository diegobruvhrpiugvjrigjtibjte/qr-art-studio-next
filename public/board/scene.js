// QR Art Studio board: projects, sheets and how they are drawn. Measures are in millimetres.
// Everything becomes the same kind of scene as qr-engine.js, so screen, PNG, SVG and PDF are identical.
(function (root) {
  'use strict';
  const A = root.QRArt;
  const SIZES = { map: null, a4: [210, 297], a4l: [297, 210], a3: [297, 420], a5: [148, 210], a6: [105, 148], letter: [216, 279], card: [85, 55], square: [100, 100], label: [60, 40], poster: [500, 700], big: [700, 1000] };
  const MAX = { items: 600, links: 800, pages: 40, side: 3000, text: 2000 };
  const FONTS = Object.keys(A.FONTS), SHAPES = ['rect', 'round', 'circle', 'diamond'], LINES = ['curve', 'elbow', 'line'], ARROWS = ['none', 'end', 'both'];

  // ---- safe reading: projects also come from files, so only known values get through ----
  const num = (v, d, a, b) => { const n = Number(v); return v == null || !isFinite(n) ? d : Math.min(b, Math.max(a, Math.round(n * 1000) / 1000)); };
  const col = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : v === null ? null : d);
  const one = (v, list, d) => (list.includes(v) ? v : d);
  const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n) : '');
  const key = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : '');
  const uid = () => Array.from(root.crypto.getRandomValues(new Uint8Array(9)), (b) => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');

  function item(o) {
    if (!o || typeof o !== 'object') return null;
    const b = { id: key(o.id) || uid(), t: o.t, name: str(o.name, 60), x: num(o.x, 0, -20000, 20000), y: num(o.y, 0, -20000, 20000), rot: num(o.rot, 0, -360, 360), lock: !!o.lock, w: num(o.w, 40, 1, MAX.side) };
    if (o.t === 'qr') {
      if (typeof o.data !== 'string' || !o.data) return null;
      const v = {}; if (o.values && typeof o.values === 'object') Object.keys(o.values).slice(0, 20).forEach((k) => { if (key(k) && /^(string|boolean)$/.test(typeof o.values[k])) v[k] = typeof o.values[k] === 'string' ? str(o.values[k], 3000) : o.values[k]; });
      return Object.assign(b, { data: str(o.data, 3000).replace(/\r?\n/g, (m) => m), type: key(o.type) || 'text', values: o.values ? v : null, design: A.normalize(o.design), logo: key(o.logo) || null, bg: key(o.bg) || null });
    }
    if (o.t === 'text') return Object.assign(b, { text: str(o.text, MAX.text), size: num(o.size, 6, 1, 500), font: one(o.font, FONTS, 'sans'), color: col(o.color, '#0b1220') || '#0b1220', align: one(o.align, ['left', 'center', 'right'], 'left') });
    if (o.t === 'shape') return Object.assign(b, { h: num(o.h, 30, 1, MAX.side), kind: one(o.kind, SHAPES, 'round'), fill: col(o.fill, '#ffffff'), stroke: col(o.stroke, '#1f5eff'), sw: num(o.sw, 0.6, 0, 50), text: str(o.text, MAX.text), size: num(o.size, 5, 1, 500), font: one(o.font, FONTS, 'sans'), color: col(o.color, '#0b1220') || '#0b1220' });
    if (o.t === 'image' && key(o.img)) return Object.assign(b, { h: num(o.h, 40, 1, MAX.side), img: o.img, round: num(o.round, 0, 0, 50) });
    return null;
  }
  function page(o) {
    o = o && typeof o === 'object' ? o : {}; const preset = o.preset === 'free' ? 'free' : Object.prototype.hasOwnProperty.call(SIZES, o.preset) ? o.preset : 'a4', s = SIZES[preset];
    const items = (Array.isArray(o.items) ? o.items : []).slice(0, MAX.items).map(item).filter(Boolean), ids = new Set(); items.forEach((i) => { while (ids.has(i.id)) i.id = uid(); ids.add(i.id); });
    const w = o.waves && typeof o.waves === 'object' ? o.waves : {};
    return {
      id: key(o.id) || uid(), name: str(o.name, 60), preset, w: preset === 'free' ? num(o.w, 210, 10, MAX.side) : s ? s[0] : 0, h: preset === 'free' ? num(o.h, 297, 10, MAX.side) : s ? s[1] : 0,
      bg: col(o.bg, '#ffffff'), grid: one(o.grid, ['none', 'dots', 'lines'], 'dots'), step: num(o.step, 5, 1, 50),
      waves: { on: !!w.on, color: col(w.color, '#1f5eff') || '#1f5eff', gap: num(w.gap, 7, 2, 25), op: num(w.op, 28, 5, 100), sw: num(w.sw, 3, 1, 10) },
      items,
      links: (Array.isArray(o.links) ? o.links : []).slice(0, MAX.links).filter((l) => l && ids.has(l.a) && ids.has(l.b) && l.a !== l.b).map((l) => ({ id: key(l.id) || uid(), a: l.a, b: l.b, style: one(l.style, LINES, 'curve'), arrow: one(l.arrow, ARROWS, 'end'), color: col(l.color, '#1f5eff') || '#1f5eff', sw: num(l.sw, 0.8, 0.1, 20), dash: !!l.dash, label: str(l.label, 80) })),
    };
  }
  function project(o) {
    if (!o || o.app !== 'qr-art-board' || !Array.isArray(o.pages)) throw new Error('file');
    const pages = o.pages.slice(0, MAX.pages).map(page), images = {}; if (!pages.length) pages.push(page({}));
    if (o.images && typeof o.images === 'object') Object.keys(o.images).slice(0, 300).forEach((k) => { if (key(k) && root.QRExport.isPicture(o.images[k])) images[k] = o.images[k]; });
    return { app: 'qr-art-board', v: 1, id: key(o.id) || uid(), name: str(o.name, 80), updated: num(o.updated, 0, 0, 1e15), pages, images };
  }

  // ---- text ----
  const LH = 1.28, wraps = new Map();
  function wrap(text, size, font, w) {
    const k = [text, size, font, w].join('|'); if (wraps.has(k)) return wraps.get(k);
    const W = (s) => A.textWidth(s, size * 10, font) / 10, out = [];
    text.split(/\r?\n/).forEach((line) => {
      let cur = ''; line.split(/(\s+)/).forEach((word) => {
        if (!cur.trim() && !word.trim()) return; if (W((cur + word).trimEnd()) <= w) { cur += word; return; }
        if (cur.trim()) { out.push(cur.trimEnd()); cur = ''; } if (!word.trim()) return;
        while (W(word) > w && word.length > 1) { let n = word.length - 1; while (n > 1 && W(word.slice(0, n)) > w) n--; out.push(word.slice(0, n)); word = word.slice(n); } cur = word;
      }); out.push(cur.trimEnd());
    });
    if (wraps.size > 800) wraps.clear(); wraps.set(k, out); return out;
  }

  // ---- items ----
  const codes = new Map(); // the scene of a code is made once and reused until something changes
  function code(it, im) {
    const k = it.data + '\n' + JSON.stringify(it.design) + (it.logo || '') + '|' + (it.bg || '') + (im(it.logo) ? 1 : 0) + (im(it.bg) ? 1 : 0); let s = codes.get(k);
    if (!s) { s = A.build(it.data, it.design, { logo: im(it.logo), bg: im(it.bg) }); if (!s.ok) s = { ok: false, w: 1000, h: 1000, unit: 1000, modules: 0, nodes: [{ t: 'path', d: A.rr(0, 0, 1000, 1000, 40), fill: '#fde8e8' }] }; if (codes.size > 700) codes.clear(); codes.set(k, s); }
    return s;
  }
  const height = (it, im) => { if (it.t === 'qr') { const s = code(it, im); return it.w * s.h / s.w; } return it.t === 'text' ? Math.max(1, wrap(it.text || ' ', it.size, it.font, it.w).length) * it.size * LH : it.h; };
  function outline(kind, w, h, r) {
    if (kind === 'circle') { const a = w / 2, b = h / 2; return `M0 ${b}A${a} ${b} 0 0 1 ${w} ${b}A${a} ${b} 0 0 1 0 ${b}Z`; }
    if (kind === 'diamond') return `M${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}L0 ${h / 2}Z`;
    return A.rr(0, 0, w, h, kind === 'round' ? (r == null ? Math.min(w, h) * 0.16 : r) : 0);
  }
  function nodes(it, im) { // from the top left corner, not rotated
    const h = height(it, im), out = [];
    if (it.t === 'qr') { const s = code(it, im), k = it.w / s.w; out.push({ t: 'group', m: [k, 0, 0, k, 0, 0], nodes: s.nodes }); }
    if (it.t === 'image') { const p = im(it.img), clip = outline('round', it.w, h, Math.min(it.w, h) * it.round / 100); if (p) out.push({ t: 'image', img: p, x: 0, y: 0, w: it.w, h, clip }); else out.push({ t: 'path', d: clip, fill: '#dfe5ee' }); }
    if (it.t === 'shape') {
      const n = { t: 'path', d: outline(it.kind, it.w, h) }; if (it.fill) n.fill = it.fill; if (it.stroke && it.sw) { n.stroke = it.stroke; n.sw = it.sw; } if (n.fill || n.stroke) out.push(n);
      if (it.text) { const pad = it.kind === 'circle' ? 0.15 : it.kind === 'diamond' ? 0.25 : 0.07, l = wrap(it.text, it.size, it.font, it.w * (1 - 2 * pad)), y0 = h / 2 - l.length * it.size * LH / 2; l.forEach((s, i) => { if (s) out.push({ t: 'text', x: it.w / 2, y: y0 + it.size * (0.98 + i * LH), size: it.size, text: s, font: it.font, fill: it.color }); }); }
    }
    if (it.t === 'text') wrap(it.text, it.size, it.font, it.w).forEach((s, i) => { if (s) out.push({ t: 'text', x: it.align === 'center' ? it.w / 2 : it.align === 'right' ? it.w : 0, y: it.size * (0.98 + i * LH), size: it.size, text: s, font: it.font, fill: it.color, align: it.align }); });
    return out;
  }
  function matrix(it, h) { const a = it.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cx = it.x + it.w / 2, cy = it.y + h / 2; return [c, s, -s, c, cx - c * it.w / 2 + s * h / 2, cy - s * it.w / 2 - c * h / 2]; }
  function box(it, im) { // upright rectangle around a rotated item
    const h = height(it, im), a = it.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), W = it.w * c + h * s, H = it.w * s + h * c, cx = it.x + it.w / 2, cy = it.y + h / 2;
    return { x: cx - W / 2, y: cy - H / 2, w: W, h: H, cx, cy };
  }
  function around(boxes) { if (!boxes.length) return null; const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y)), X = Math.max(...boxes.map((b) => b.x + b.w)), Y = Math.max(...boxes.map((b) => b.y + b.h)); return { x, y, w: X - x, h: Y - y, cx: (x + X) / 2, cy: (y + Y) / 2 }; }

  // ---- links: they leave from the side that faces the other item and stop before it ----
  const f = (v) => Math.round(v * 100) / 100;
  function route(a, b, style, sw) {
    const dx = b.cx - a.cx, dy = b.cy - a.cy, flat = Math.abs(dx) / (a.w + b.w) >= Math.abs(dy) / (a.h + b.h), g = 1 + sw, s = flat ? Math.sign(dx) || 1 : Math.sign(dy) || 1;
    const p = flat ? [a.cx + s * (a.w / 2 + g), a.cy] : [a.cx, a.cy + s * (a.h / 2 + g)], q = flat ? [b.cx - s * (b.w / 2 + g), b.cy] : [b.cx, b.cy - s * (b.h / 2 + g)], n = flat ? [s, 0] : [0, s];
    const dist = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (style === 'line') { const u = dist ? [(q[0] - p[0]) / dist, (q[1] - p[1]) / dist] : n; return { p, q, out: u, in: u, mid: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], d: (P, Q) => `M${f(P[0])} ${f(P[1])}L${f(Q[0])} ${f(Q[1])}` }; }
    if (style === 'elbow') { const m = flat ? (p[0] + q[0]) / 2 : (p[1] + q[1]) / 2; return { p, q, out: n, in: n, mid: flat ? [m, (p[1] + q[1]) / 2] : [(p[0] + q[0]) / 2, m], d: (P, Q) => (flat ? `M${f(P[0])} ${f(P[1])}H${f(m)}V${f(Q[1])}H${f(Q[0])}` : `M${f(P[0])} ${f(P[1])}V${f(m)}H${f(Q[0])}V${f(Q[1])}`) }; }
    const c = Math.max(dist * 0.42, 3);
    return { p, q, out: n, in: n, mid: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], d: (P, Q) => `M${f(P[0])} ${f(P[1])}C${f(P[0] + n[0] * c)} ${f(P[1] + n[1] * c)} ${f(Q[0] - n[0] * c)} ${f(Q[1] - n[1] * c)} ${f(Q[0])} ${f(Q[1])}` };
  }
  function linkNodes(l, a, b, bg) {
    const r = route(a, b, l.style, l.sw), L = l.sw * 4 + 1.2, back = (p, u, k) => [p[0] + u[0] * k, p[1] + u[1] * k], tip = (p, u) => { const m = back(p, u, -L), v = [-u[1] * L * 0.42, u[0] * L * 0.42]; return A.poly([p, [m[0] + v[0], m[1] + v[1]], [m[0] - v[0], m[1] - v[1]]]); };
    const Q = l.arrow === 'none' ? r.q : back(r.q, r.in, -L * 0.8), P = l.arrow === 'both' ? back(r.p, r.out, L * 0.8) : r.p, out = [{ t: 'path', d: r.d(P, Q), stroke: l.color, sw: l.sw, cap: true, dash: l.dash ? [l.sw * 3, l.sw * 2.6] : undefined }];
    if (l.arrow !== 'none') out.push({ t: 'path', d: tip(r.q, r.in), fill: l.color }); if (l.arrow === 'both') out.push({ t: 'path', d: tip(r.p, [-r.out[0], -r.out[1]]), fill: l.color });
    if (l.label) { const z = Math.max(3.4, l.sw * 3.4), w = A.textWidth(l.label, z * 10, 'sans') / 10 + z * 1.3, h = z * 1.7; out.push({ t: 'path', d: A.rr(r.mid[0] - w / 2, r.mid[1] - h / 2, w, h, h / 2), fill: bg || '#ffffff', stroke: l.color, sw: Math.min(l.sw, 0.6) }, { t: 'text', x: r.mid[0], y: r.mid[1] + z * 0.35, size: z, text: l.label, font: 'sans', fill: A.contrast('#0b1220', bg || '#ffffff') > 4 ? '#0b1220' : '#ffffff' }); }
    return out;
  }

  // ---- interference: every item sends out round waves; the lines are where the waves cancel each other ----
  function waves(pg, im, area) {
    const W = pg.waves, src = pg.items.filter((i) => i.t === 'qr').concat(pg.items.filter((i) => i.t === 'shape')).slice(0, 24).map((i) => box(i, im)); if (!W.on || !src.length || !area) return [];
    const base = Math.min(area.w, area.h), len = base * W.gap / 100, k = 2 * Math.PI / len; let st = len / 9; st = Math.max(st, Math.sqrt(area.w * area.h / 70000));
    const nx = Math.ceil(area.w / st) + 1, ny = Math.ceil(area.h / st) + 1, F = new Float32Array(nx * ny), far = new Uint8Array(nx * ny); // on a free map the waves stop at some distance
    for (let j = 0, n = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) { const x = area.x + i * st, y = area.y + j * st; let v = 0, near = Infinity; for (const s of src) { const d = Math.hypot(x - s.cx, y - s.cy); near = Math.min(near, d - (s.w + s.h) / 4); v += Math.cos(k * d) / (1 + Math.pow(3 * d / base, 1.6)); } F[n] = v; if (!pg.w && near > base * 0.3) far[n] = 1; }
    // codes, texts and shapes keep a clear space around them
    const gap = Math.max(1.5, base * 0.012), shut = pg.items.filter((i) => i.t !== 'image').map((i) => { const h = height(i, im), a = -i.rot * Math.PI / 180; return { cx: i.x + i.w / 2, cy: i.y + h / 2, c: Math.cos(a), s: Math.sin(a), w: i.w / 2 + gap, h: h / 2 + gap }; });
    const covered = (x, y) => shut.some((b) => { const dx = x - b.cx, dy = y - b.cy; return Math.abs(dx * b.c - dy * b.s) < b.w && Math.abs(dx * b.s + dy * b.c) < b.h; });
    // contour at zero, joined into long lines
    const next = new Map(), points = new Map(), add = (a, b) => { (next.get(a) || next.set(a, []).get(a)).push(b); (next.get(b) || next.set(b, []).get(b)).push(a); };
    const cross = (n0, n1, id, x0, y0, x1, y1) => { if (!points.has(id)) { const a = F[n0], b = F[n1], t = a / (a - b); points.set(id, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); } return id; };
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const n = j * nx + i, a = F[n] > 0, b = F[n + 1] > 0, c = F[n + nx + 1] > 0, d = F[n + nx] > 0; if (a === b && b === c && c === d) continue;
      const x = area.x + i * st, y = area.y + j * st; if (far[n] || covered(x + st / 2, y + st / 2)) continue; const e = [];
      if (a !== b) e.push(cross(n, n + 1, n * 2, x, y, x + st, y)); if (b !== c) e.push(cross(n + 1, n + nx + 1, (n + 1) * 2 + 1, x + st, y, x + st, y + st)); if (d !== c) e.push(cross(n + nx, n + nx + 1, (n + nx) * 2, x, y + st, x + st, y + st)); if (a !== d) e.push(cross(n, n + nx, n * 2 + 1, x, y, x, y + st));
      add(e[0], e[1]); if (e.length === 4) add(e[2], e[3]);
    }
    let path = ''; const seen = new Set(), walk = (p) => { let line = 'M', last = p, n = 0; for (let q = p; q != null; n++) { seen.add(q); last = q; const c = points.get(q); line += (n ? 'L' : '') + f(c[0]) + ' ' + f(c[1]); q = next.get(q).find((r) => !seen.has(r)); } path += line + (n > 2 && next.get(last).includes(p) ? 'Z' : ''); };
    for (const [p, n] of next) if (n.length === 1 && !seen.has(p)) walk(p); for (const p of next.keys()) if (!seen.has(p)) walk(p);
    return path ? [{ t: 'path', d: path, stroke: W.color, sw: Math.max(0.05, len * W.sw / 60), cap: true, op: W.op / 100 }] : [];
  }

  // ---- a whole sheet, ready to be drawn or saved ----
  function area(pg, im) { if (pg.w) return { x: 0, y: 0, w: pg.w, h: pg.h }; const b = around(pg.items.map((i) => box(i, im))); if (!b) return null; const m = Math.max(10, Math.min(b.w, b.h) * 0.12); return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }; }
  function links(pg, im) { const at = new Map(pg.items.map((i) => [i.id, i])); return pg.links.map((l) => ({ id: l.id, nodes: linkNodes(l, box(at.get(l.a), im), box(at.get(l.b), im), pg.bg) })); }
  function sheet(pg, im) {
    const a = area(pg, im); if (!a) return null; const out = [];
    if (pg.bg) out.push({ t: 'path', d: `M0 0H${a.w}V${a.h}H0Z`, fill: pg.bg });
    out.push({ t: 'group', m: [1, 0, 0, 1, -a.x, -a.y], nodes: waves(pg, im, a).concat(...links(pg, im).map((l) => l.nodes), pg.items.map((i) => ({ t: 'group', m: matrix(i, height(i, im)), nodes: nodes(i, im) }))) });
    return { ok: true, w: a.w, h: a.h, nodes: [{ t: 'group', clip: `M0 0H${a.w}V${a.h}H0Z`, nodes: out }] };
  }

  // ---- print check: does every code have room, size and nothing on top? ----
  function hits(a, b) { return a.x < b.x + b.w - 0.2 && b.x < a.x + a.w - 0.2 && a.y < b.y + b.h - 0.2 && b.y < a.y + a.h - 0.2; }
  function problems(pg, im) {
    const list = [];
    pg.items.forEach((it, n) => {
      if (it.t !== 'qr') return; const s = code(it, im), b = box(it, im), mm = s.unit * it.w / s.w, bad = [];
      if (!s.ok) bad.push({ k: 'long' }); else if (mm < 0.4) bad.push({ k: 'small', need: Math.ceil(it.w * 0.4 / mm) });
      if (pg.w && (b.x < -0.5 || b.y < -0.5 || b.x + b.w > pg.w + 0.5 || b.y + b.h > pg.h + 0.5)) bad.push({ k: 'out' });
      if (pg.items.slice(n + 1).some((o) => hits(b, box(o, im)))) bad.push({ k: 'over' });
      list.push({ item: it, scene: s, mm, bad });
    });
    return list;
  }

  root.QRBoard = { SIZES, MAX, SHAPES, LINES, ARROWS, uid, item, page, project, code, height, nodes, matrix, box, around, route, links, waves, area, sheet, problems };
}(globalThis));
