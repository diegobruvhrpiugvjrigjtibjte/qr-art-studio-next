// QR Art Studio: PDF files with real vector shapes, so a code stays sharp at any size, even metres wide.
// It draws the same scenes as qr-engine.js. Letters are placed as high resolution pictures, because the
// fonts of the device cannot be copied into the file.
(function (root) {
  'use strict';
  const enc = new TextEncoder(), K = 72 / 25.4;
  const N = (v) => { const s = (Math.round(v * 1e5) / 1e5).toString(); return s.includes('e') ? '0' : s; };
  const rgb = (h) => [1, 3, 5].map((i) => N(parseInt(h.slice(i, i + 2), 16) / 255)).join(' ');
  const deflate = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

  // ---- SVG path -> PDF operators (arcs and quadratic curves become cubic ones) ----
  function arc(x1, y1, rx, ry, rot, large, sweep, x2, y2, curve) {
    if (!rx || !ry || (x1 === x2 && y1 === y2)) return curve(x1, y1, x2, y2, x2, y2);
    rx = Math.abs(rx); ry = Math.abs(ry);
    const f = rot * Math.PI / 180, cf = Math.cos(f), sf = Math.sin(f), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, xp = cf * dx + sf * dy, yp = -sf * dx + cf * dy;
    const l = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    const q = Math.max(0, (rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp) / (rx * rx * yp * yp + ry * ry * xp * xp)), c = (large === sweep ? -1 : 1) * Math.sqrt(q);
    const cxp = c * rx * yp / ry, cyp = -c * ry * xp / rx, cx = cf * cxp - sf * cyp + (x1 + x2) / 2, cy = sf * cxp + cf * cyp + (y1 + y2) / 2;
    const a0 = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx); let d = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - a0;
    if (sweep && d < 0) d += 2 * Math.PI; if (!sweep && d > 0) d -= 2 * Math.PI;
    const n = Math.max(1, Math.ceil(Math.abs(d) / (Math.PI / 2) - 1e-6)), t = 4 / 3 * Math.tan(d / n / 4);
    const at = (a, k) => { const x = Math.cos(a) - k * Math.sin(a), y = Math.sin(a) + k * Math.cos(a); return [cx + cf * rx * x - sf * ry * y, cy + sf * rx * x + cf * ry * y]; };
    for (let i = 0; i < n; i++) { const a = a0 + d * i / n, b = a0 + d * (i + 1) / n, p = at(a, t), r = at(b, -t), e = i === n - 1 ? [x2, y2] : at(b, 0); curve(p[0], p[1], r[0], r[1], e[0], e[1]); }
  }
  function path(d) {
    let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = '', lc = null, lq = null; const out = [];
    const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
    const re = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy;
    const num = () => { skip(); re.lastIndex = i; const m = re.exec(d); if (!m) throw new Error('path'); i = re.lastIndex; return Number(m[0]); };
    const flag = () => { skip(); return d[i++] === '1'; };
    const line = (a, b) => { x = a; y = b; out.push(N(x) + ' ' + N(y) + ' l'); }, curve = (a, b, c, e, g, h) => { out.push([a, b, c, e, g, h].map(N).join(' ') + ' c'); x = g; y = h; };
    for (;;) {
      skip(); if (i >= d.length) break;
      if (/[a-z]/i.test(d[i])) cmd = d[i++]; else if (cmd === 'M') cmd = 'L'; else if (cmd === 'm') cmd = 'l';
      const C = cmd.toUpperCase(), rel = cmd !== C, ox = rel ? x : 0, oy = rel ? y : 0; let kc = null, kq = null;
      if (C === 'Z') { out.push('h'); x = sx; y = sy; } else if (C === 'M') { x = ox + num(); y = oy + num(); sx = x; sy = y; out.push(N(x) + ' ' + N(y) + ' m'); } else if (C === 'L') { const a = ox + num(); line(a, oy + num()); } else if (C === 'H') line(ox + num(), y); else if (C === 'V') line(x, oy + num());
      else if (C === 'C' || C === 'S') { const a = C === 'C' ? [ox + num(), oy + num()] : lc ? [2 * x - lc[0], 2 * y - lc[1]] : [x, y], b = [ox + num(), oy + num()], e = [ox + num(), oy + num()]; curve(a[0], a[1], b[0], b[1], e[0], e[1]); kc = b; } else if (C === 'Q' || C === 'T') { const a = C === 'Q' ? [ox + num(), oy + num()] : lq ? [2 * x - lq[0], 2 * y - lq[1]] : [x, y], e = [ox + num(), oy + num()], x0 = x, y0 = y; curve(x0 + 2 / 3 * (a[0] - x0), y0 + 2 / 3 * (a[1] - y0), e[0] + 2 / 3 * (a[0] - e[0]), e[1] + 2 / 3 * (a[1] - e[1]), e[0], e[1]); kq = a; } else if (C === 'A') { const rx = num(), ry = num(), r = num(), l = flag(), s = flag(), a = ox + num(), b = oy + num(); arc(x, y, rx, ry, r, l, s, a, b, curve); x = a; y = b; } else throw new Error('path');
      lc = kc; lq = kq;
    }
    return out.join('\n');
  }

  // ---- document ----
  class Doc {
    constructor() { this.objs = []; this.pages = []; this.cache = new Map(); this.catalog = this.ref(); this.tree = this.ref(); this.font = this.ref(); }
    ref() { this.objs.push(null); return this.objs.length; }
    async set(id, head, data) { const b = data == null ? null : await deflate(typeof data === 'string' ? enc.encode(data) : data); this.objs[id - 1] = { head: b ? `${head}/Filter/FlateDecode/Length ${b.length}` : head, data: b }; return id; }
    async picture(cv) {
      if (this.cache.has(cv)) return this.cache.get(cv);
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, n = cv.width * cv.height, col = new Uint8Array(n * 3), al = new Uint8Array(n); let see = false;
      for (let i = 0, j = 0, k = 0; i < d.length; i += 4) { col[j++] = d[i]; col[j++] = d[i + 1]; col[j++] = d[i + 2]; if (d[i + 3] !== 255) see = true; al[k++] = d[i + 3]; }
      const base = `/Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/BitsPerComponent 8`;
      const mask = see ? await this.set(this.ref(), base + '/ColorSpace/DeviceGray', al) : 0;
      const id = await this.set(this.ref(), base + '/ColorSpace/DeviceRGB' + (mask ? `/SMask ${mask} 0 R` : ''), col);
      this.cache.set(cv, id); return id;
    }
    // A scene becomes a reusable drawing, in its own units, from the top left.
    async form(scene) {
      const id = this.ref(), out = [], res = { XObject: {}, Shading: {}, ExtGState: {} }; let n = 0;
      const use = (kind, value) => { const old = Object.keys(res[kind]).find((k) => res[kind][k] === value); if (old) return old; const name = 'R' + n++; res[kind][name] = value; return name; };
      const clip = (d) => out.push(path(d), 'W n');
      const placed = (im, x, y, w, h) => out.push(`q ${N(w)} 0 0 ${N(-h)} ${N(x)} ${N(y + h)} cm /${use('XObject', im + ' 0 R')} Do Q`);
      const each = async (o) => {
        out.push('q');
        if (o.op != null) out.push(`/${use('ExtGState', `<</ca ${N(o.op)}/CA ${N(o.op)}>>`)} gs`);
        if (o.m) out.push(o.m.map(N).join(' ') + ' cm');
        if (o.t === 'group') { if (o.clip) clip(o.clip); for (const c of o.nodes) await each(c); } else if (o.t === 'path') {
          const p = path(o.d), eo = o.rule === 'evenodd' ? '*' : '';
          if (typeof o.fill === 'string') out.push(rgb(o.fill) + ' rg', p, 'f' + eo);
          else if (o.fill) {
            const g = o.fill, fn = `<</FunctionType 2/Domain[0 1]/C0[${rgb(g.stops[0])}]/C1[${rgb(g.stops[g.stops.length - 1])}]/N 1>>`;
            const sh = g.type === 'radial' ? `/ShadingType 3/Coords[${[g.cx, g.cy, 0, g.cx, g.cy, g.r].map(N).join(' ')}]` : `/ShadingType 2/Coords[${[g.x1, g.y1, g.x2, g.y2].map(N).join(' ')}]`;
            out.push('q', p, `W${eo} n`, `/${use('Shading', `<<${sh}/ColorSpace/DeviceRGB/Extend[true true]/Function ${fn}>>`)} sh`, 'Q');
          }
          if (o.stroke) out.push(rgb(o.stroke) + ' RG', N(o.sw) + ' w', o.cap ? '1 J 1 j' : '0 J', `[${(o.dash || []).map(N).join(' ')}] 0 d`, p, 'S');
        } else if (o.t === 'text' && o.text) {
          const w = root.QRArt.textWidth(o.text, o.size, o.font) + o.size * 0.5, h = o.size * 1.6, k = Math.min(400 / o.size, 8000 / w), key = [o.text, o.font, o.fill, k * o.size].join('|');
          let cv = this.cache.get(key);
          if (!cv) { cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k); const c = cv.getContext('2d'); c.scale(k, k); c.font = `${root.QRArt.WEIGHT[o.font]} ${o.size}px ${root.QRArt.FONTS[o.font]}`; c.textAlign = 'center'; c.fillStyle = o.fill; c.fillText(o.text, w / 2, o.size * 1.15); this.cache.set(key, cv); }
          const left = o.align === 'left' ? o.x - o.size * 0.25 : o.align === 'right' ? o.x - w + o.size * 0.25 : o.x - w / 2;
          placed(await this.picture(cv), left, o.y - o.size * 1.15, cv.width / k, cv.height / k);
        } else if (o.t === 'image' && o.img && o.img.el) { if (o.clip) clip(o.clip); const s = Math.max(o.w / o.img.w, o.h / o.img.h), w = o.img.w * s, h = o.img.h * s; out.push(path(`M${o.x} ${o.y}h${o.w}v${o.h}h${-o.w}z`), 'W n'); placed(await this.picture(o.img.el), o.x + (o.w - w) / 2, o.y + (o.h - h) / 2, w, h); }
        out.push('Q');
      };
      for (const o of scene.nodes) await each(o);
      const dict = Object.keys(res).filter((k) => Object.keys(res[k]).length).map((k) => `/${k}<<${Object.entries(res[k]).map(([a, b]) => `/${a} ${b}`).join('')}>>`).join('');
      return this.set(id, `/Type/XObject/Subtype/Form/BBox[0 0 ${N(scene.w)} ${N(scene.h)}]/Resources<<${dict}>>`, out.join('\n'));
    }
    // items: [{ form, x, y, k, clip: [x, y, w, h] }] in millimetres from the top left; k = millimetres per unit; notes: [{ x, y, text }]
    async page(w, h, items, notes) {
      const body = items.map((i) => `q ${i.clip ? `${N(i.clip[0] * K)} ${N((h - i.clip[1] - i.clip[3]) * K)} ${N(i.clip[2] * K)} ${N(i.clip[3] * K)} re W n ` : ''}${N(i.k * K)} 0 0 ${N(-i.k * K)} ${N(i.x * K)} ${N((h - i.y) * K)} cm /F${i.form} Do Q`)
        .concat((notes || []).map((t) => (t.line ? `q .6 G .4 w ${t.line.map((v, j) => N((j % 2 ? h - v : v) * K)).join(' ').replace(/^(\S+ \S+) (.*)$/, '$1 m $2 l S')} Q` : `BT .45 g /T 8 Tf ${N(t.x * K)} ${N((h - t.y) * K)} Td (${t.text.replace(/[^\x20-\x7e]|[()\\]/g, '')}) Tj ET`))).join('\n');
      const c = await this.set(this.ref(), '', body), id = this.ref(); this.pages.push(id);
      return this.set(id, `/Type/Page/Parent ${this.tree} 0 R/MediaBox[0 0 ${N(w * K)} ${N(h * K)}]/Resources<</Font<</T ${this.font} 0 R>>/XObject<<${[...new Set(items.map((i) => i.form))].map((f) => `/F${f} ${f} 0 R`).join('')}>>>>/Contents ${c} 0 R`);
    }
    async blob() {
      await this.set(this.catalog, `/Type/Catalog/Pages ${this.tree} 0 R`); await this.set(this.tree, `/Type/Pages/Count ${this.pages.length}/Kids[${this.pages.map((p) => p + ' 0 R').join(' ')}]`); await this.set(this.font, '/Type/Font/Subtype/Type1/BaseFont/Helvetica');
      const parts = [], at = []; let len = 0; const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
      put('%PDF-1.4\n%\u00e2\u00e3\n');
      this.objs.forEach((o, i) => { at.push(len); put(`${i + 1} 0 obj\n<<${o.head}>>`); if (o.data) { put('\nstream\n'); put(o.data); put('\nendstream'); } put('\nendobj\n'); });
      const xref = len; put(`xref\n0 ${at.length + 1}\n0000000000 65535 f \n` + at.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${at.length + 1}/Root ${this.catalog} 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
      return new Blob(parts, { type: 'application/pdf' });
    }
  }

  // One page as large as the code
  async function one(scene, cm) { const doc = new Doc(), w = cm * 10, k = w / scene.w; await doc.page(w, scene.h * k, [{ form: await doc.form(scene), x: 0, y: 0, k }]); return doc.blob(); }
  // Several scenes, one page each: pages = [{ scene, w, h }] in millimetres
  async function many(pages) { const doc = new Doc(); for (const p of pages) await doc.page(p.w, p.h, [{ form: await doc.form(p.scene), x: 0, y: 0, k: p.w / p.scene.w }]); return doc.blob(); }
  // A4 sheets with `cols` codes per row
  async function sheet(scenes, cols, tick) {
    const doc = new Doc(), M = 12, G = 7, W = (210 - 2 * M - G * (cols - 1)) / cols; let x = 0, y = M, items = [], rowH = 0;
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i], h = W * s.h / s.w;
      if (x === cols) { x = 0; y += rowH + G; rowH = 0; }
      if (items.length && y + h > 297 - M) { await doc.page(210, 297, items); items = []; x = 0; y = M; rowH = 0; }
      items.push({ form: await doc.form(s), x: M + x * (W + G), y, k: W / s.w }); rowH = Math.max(rowH, h); x++;
      if (tick) await tick(i + 1);
    }
    if (items.length) await doc.page(210, 297, items);
    return doc.blob();
  }
  // How a poster is divided over A4 sheets, upright or sideways, whichever needs fewer
  function tiles(w, h) {
    const M = 10, plan = (pw, ph) => { const cols = Math.ceil(w / (pw - 2 * M) - 1e-6), rows = Math.ceil(h / (ph - 2 * M) - 1e-6); return { pw, ph, cols, rows, n: cols * rows, M }; };
    const a = plan(210, 297), b = plan(297, 210); return b.n < a.n ? b : a;
  }
  // The code cut into A4 sheets to be glued together: thin lines show where to cut
  async function poster(scene, cm) {
    const doc = new Doc(), form = await doc.form(scene), w = cm * 10, k = w / scene.w, h = scene.h * k, t = tiles(w, h), cw = t.pw - 2 * t.M, ch = t.ph - 2 * t.M;
    for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) {
      const vw = Math.min(cw, w - c * cw), vh = Math.min(ch, h - r * ch), x0 = t.M, y0 = t.M, x1 = x0 + vw, y1 = y0 + vh, cuts = [];
      [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]].forEach(([x, y, a, b]) => cuts.push({ line: [x + a * 1.5, y, x + a * 6, y] }, { line: [x, y + b * 1.5, x, y + b * 6] }));
      await doc.page(t.pw, t.ph, [{ form, x: x0 - c * cw, y: y0 - r * ch, k, clip: [x0, y0, vw, vh] }], cuts.concat({ x: t.pw / 2 - 12, y: 6, text: `${String.fromCharCode(65 + r % 26)}${c + 1}  (${r * t.cols + c + 1}/${t.n})` }));
    }
    return doc.blob();
  }
  root.QRPdf = { Doc, path, one, many, sheet, poster, tiles };
}(globalThis));
