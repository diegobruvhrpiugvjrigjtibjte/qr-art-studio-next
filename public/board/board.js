// QR Art Studio: the board (/board/). Drawing and measures are in scene.js, storage in /qr-store.js.
(() => {
  'use strict';
  const Q = QRBoard, DEMO = 'https://qr-art-studio.vaultsemplice.com/', SVGNS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id), lang = () => (document.documentElement.dataset.lang === 'it' ? 'it' : 'en'), T = (en, it) => (lang() === 'it' ? it : en);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const B = (en, it) => `<span class="en">${esc(en)}</span><span class="it">${esc(it)}</span>`, ic = (n, c) => QRIcons.svg(n, c);
  const A = (attr, en, it) => `${attr}="${esc(T(en, it))}" data-en-${attr}="${esc(en)}" data-it-${attr}="${esc(it)}"`;
  const svg = $('svg'), world = $('world'), touchy = matchMedia('(pointer: coarse)').matches, narrow = matchMedia('(max-width: 900px)');

  // ---- state ----
  let P = null, pi = 0, known = null, tool = 'select', selLink = '', copied = null, canStore = true;
  const sel = new Set(), view = { x: 0, y: 0, z: 3 }, IM = new Map(), im = (id) => (id && IM.get(id)) || null;
  const pg = () => P.pages[pi], byId = (id) => pg().items.find((i) => i.id === id), chosen = () => [...sel].map(byId).filter(Boolean), theLink = () => pg().links.find((l) => l.id === selLink), H = (i) => Q.height(i, im), box = (i) => Q.box(i, im);
  const name = (s) => s || T('Untitled board', 'Tavola senza nome'), sheetName = (p, i) => p.name || T('Sheet', 'Foglio') + ' ' + (i + 1);

  // ---- undo and saving ----
  const past = [], future = []; let timer = 0, saveTimer = 0, saving = Promise.resolve();
  const snap = () => JSON.stringify({ name: P.name, pages: P.pages, pi });
  function commit() { clearTimeout(timer); const s = snap(); if (s === past[past.length - 1]) return; const a = past[past.length - 1], real = !a || JSON.stringify(JSON.parse(a).pages) !== JSON.stringify(P.pages) || JSON.parse(a).name !== P.name; past.push(s); if (past.length > 100) past.shift(); future.length = 0; buttons(); if (real) saveSoon(); }
  const later = () => { clearTimeout(timer); timer = setTimeout(commit, 500); };
  function restore(s) { const o = JSON.parse(s); P.name = o.name; P.pages = o.pages; pi = Math.min(o.pi, P.pages.length - 1); [...sel].forEach((i) => byId(i) || sel.delete(i)); selLink = ''; all(); saveSoon(); buttons(); }
  function undo() { commit(); if (past.length < 2) return; future.push(past.pop()); restore(past[past.length - 1]); }
  function redo() { const s = future.pop(); if (!s) return; past.push(s); restore(s); }
  function buttons() { $('undo').disabled = past.length < 2; $('redo').disabled = !future.length; }
  function state(en, it, bad) { $('saved').innerHTML = ic(bad ? 'triangle-exclamation' : 'check') + B(en, it); $('saved').classList.toggle('bad', !!bad); }
  function usedImages() { const ids = new Set(); P.pages.forEach((p) => p.items.forEach((i) => [i.logo, i.bg, i.img].forEach((x) => x && ids.add(x)))); const o = {}; ids.forEach((k) => { if (IM.has(k)) o[k] = IM.get(k).src; }); return o; }
  const pack = () => ({ app: 'qr-art-board', v: 1, id: P.id, name: P.name, updated: P.updated, pages: P.pages, images: usedImages() });
  function saveSoon() { clearTimeout(saveTimer); state('Saving…', 'Salvataggio…'); saveTimer = setTimeout(save, 500); }
  function save() {
    clearTimeout(saveTimer); saveTimer = 0; const who = P;
    saving = saving.then(async () => {
      if (who !== P) return; P.updated = Math.max(Date.now(), (P.updated || 0) + 1);
      try {
        if (!await QRStore.put(pack(), known)) { P.id = Q.uid(); P.name = name(P.name) + T(' (copy)', ' (copia)'); await QRStore.put(pack(), null); $('name').value = P.name; toast('This board was changed in another tab: your version is saved as a copy.', 'Questa tavola è stata cambiata in un’altra scheda: la tua versione è salvata come copia.', true); }
        known = P.updated; canStore = true; localStorage.setItem('qr-art-board-last', P.id); state('Saved in this browser', 'Salvata in questo browser');
      } catch { canStore = false; state('Not saved: export the project', 'Non salvata: esporta il progetto', true); }
    });
    return saving;
  }
  // Saves only when there is something to save: a tab left open must not write over the work of another one.
  const settle = (must) => { commit(); return saveTimer || (must && known == null) ? save() : saving; };
  async function load(o) {
    if (saveTimer) await save(); await saving;
    const p = Q.project(o), pics = await Promise.all(Object.entries(p.images).map(async ([k, s]) => { try { return [k, await QRExport.fromData(s, 2000, s.startsWith('data:image/jpeg'))]; } catch { return null; } }));
    pics.forEach((x) => x && x[1] && IM.set(x[0], x[1])); P = p; pi = 0; known = p.updated || null; sel.clear(); selLink = ''; past.length = future.length = 0; past.push(snap()); buttons(); all(); fit();
  }

  let toastTimer = 0;
  function toast(en, it, bad) { const t = $('toast'); t.innerHTML = ic(bad ? 'triangle-exclamation' : 'circle-check') + '<span>' + B(en, it) + '</span>'; t.className = 'toast is-on' + (bad ? ' bad' : ''); clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast'; }, 4200); }

  // ---- drawing on the screen ----
  let req = 0; const shown = new Map(); let waveKey = '';
  function draw() { if (!req) req = requestAnimationFrame(paint); }
  const inner = (nodes) => QRArt.toSVG({ w: 1, h: 1, nodes }, { inner: true });
  function paint() {
    req = 0; if (!P) return; const p = pg(), z = view.z;
    [world, $('under')].forEach((e) => e.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${z})`));
    const big = p.step * z < 7 ? p.step * (p.step * z < 1.6 ? 25 : 5) : p.step, g = $('grid'), mark = $('grid-mark');
    g.setAttribute('width', big); g.setAttribute('height', big); g.setAttribute('patternTransform', `translate(${view.x} ${view.y}) scale(${z})`);
    mark.setAttribute('d', p.grid === 'lines' ? `M0 0H${big}M0 0V${big}` : `M0 0h0`); mark.setAttribute('stroke-width', (p.grid === 'lines' ? 1 : 2.2) / z); $('grid-rect').setAttribute('visibility', p.grid === 'none' ? 'hidden' : 'visible'); $('grid-top').setAttribute('visibility', p.grid === 'none' || !p.w ? 'hidden' : 'visible');
    const paper = $('paper'); paper.setAttribute('visibility', p.w ? 'visible' : 'hidden'); ['width', 'height'].forEach((k, i) => { paper.setAttribute(k, (i ? p.h : p.w) || 1); $('grid-top').setAttribute(k, (i ? p.h : p.w) * z || 1); }); paper.setAttribute('class', p.bg ? '' : 'clear'); paper.setAttribute('fill', p.bg || '#ffffff');
    $('grid-top').setAttribute('x', view.x); $('grid-top').setAttribute('y', view.y); $('grid-top').setAttribute('class', p.bg && QRArt.lum(p.bg) < 0.25 ? 'on-dark' : '');
    svg.style.background = p.w ? '' : p.bg || '';
    const area = Q.area(p, im), wk = p.waves.on ? JSON.stringify([p.waves, area, p.items.map((i) => [i.t === 'image' ? 0 : i.x, i.y, i.w, i.rot, i.t === 'image' ? 0 : H(i)])]) : '';
    if (wk !== waveKey) { waveKey = wk; $('waves').innerHTML = wk ? inner(Q.waves(p, im, area)) : ''; }
    $('links').innerHTML = Q.links(p, im).map((l) => `<g data-link="${l.id}" class="${l.id === selLink ? 'is-sel' : ''}">${inner(l.nodes)}<path d="${l.nodes[0].d}" class="grab" stroke-width="${Math.max(2, 12 / z)}"/></g>`).join('');
    const layer = $('items'), live = new Set(); let prev = null;
    p.items.forEach((it) => {
      const h = H(it), k = JSON.stringify(it, (a, b) => (/^(x|y|rot|name|lock|values)$/.test(a) ? undefined : b)) + (im(it.img || it.logo || it.bg) ? 1 : 0) + lang(); let e = shown.get(it.id); live.add(it.id);
      if (!e) { e = { g: document.createElementNS(SVGNS, 'g'), k: '' }; e.g.dataset.id = it.id; shown.set(it.id, e); }
      if (e.k !== k) { e.k = k; e.g.innerHTML = `<path class="hit" d="M0 0H${it.w}V${h}H0Z"/>` + inner(Q.nodes(it, im)); }
      e.g.setAttribute('transform', `matrix(${Q.matrix(it, h).join(' ')})`); const want = prev ? prev.nextSibling : layer.firstChild; if (want !== e.g) layer.insertBefore(e.g, want); prev = e.g;
    });
    for (const [id, e] of shown) if (!live.has(id)) { e.g.remove(); shown.delete(id); }
    over(); $('zoom').textContent = Math.round(z / 3.7795 * 100) + '%'; $('hello').hidden = p.items.length > 0;
  }
  let guides = [], marquee = null, wire = null;
  const S = (x, y) => [view.x + x * view.z, view.y + y * view.z];
  function over() {
    let h = ''; const list = chosen(), solo = list.length === 1 && !drag;
    list.forEach((it) => { const m = Q.matrix(it, H(it)), pt = (x, y) => S(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]), c = [pt(0, 0), pt(it.w, 0), pt(it.w, H(it)), pt(0, H(it))];
      h += `<path class="frame${it.lock ? ' is-lock' : ''}" d="M${c.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z"/>`;
      if (solo && !it.lock) {
        const top = pt(it.w / 2, 0), mid = pt(it.w / 2, H(it) / 2), l = Math.hypot(top[0] - mid[0], top[1] - mid[1]) || 1, r = [top[0] + (top[0] - mid[0]) / l * 30, top[1] + (top[1] - mid[1]) / l * 30];
        h += `<path class="frame" d="M${top.join(' ')}L${r.join(' ')}"/><circle class="rot" data-h="rot" cx="${r[0]}" cy="${r[1]}" r="${touchy ? 11 : 7}"/>` + c.map((p, i) => `<circle class="corner" data-h="${i}" cx="${p[0]}" cy="${p[1]}" r="${touchy ? 11 : 6}"/>`).join('');
        [[it.w, H(it) / 2], [it.w / 2, H(it)], [0, H(it) / 2]].forEach(([x, y], i) => { const a = pt(x, y), d = Math.hypot(a[0] - mid[0], a[1] - mid[1]) || 1, q = [a[0] + (a[0] - mid[0]) / d * 18, a[1] + (a[1] - mid[1]) / d * 18]; h += `<circle class="dot" data-h="dot" cx="${q[0]}" cy="${q[1]}" r="${touchy ? 10 : 6}"><title>${T('Drag to connect', 'Trascina per collegare')}</title></circle>`; });
      }
    });
    guides.forEach((g) => { const a = S(g.x == null ? -5000 : g.x, g.y == null ? -5000 : g.y); h += g.x != null ? `<path class="guide" d="M${a[0]} 0V${svg.clientHeight}"/>` : `<path class="guide" d="M0 ${a[1]}H${svg.clientWidth}"/>`; });
    if (marquee) { const a = S(marquee.x, marquee.y); h += `<rect class="marquee" x="${a[0]}" y="${a[1]}" width="${marquee.w * view.z}" height="${marquee.h * view.z}"/>`; }
    if (wire) { const a = S(...wire.from), b = S(...wire.to); h += `<path class="wire" d="M${a.join(' ')}L${b.join(' ')}"/><circle class="wire-end" cx="${b[0]}" cy="${b[1]}" r="5"/>`; if (wire.over) { const o = box(wire.over), q = S(o.x, o.y); h += `<rect class="target" x="${q[0] - 5}" y="${q[1] - 5}" width="${o.w * view.z + 10}" height="${o.h * view.z + 10}" rx="6"/>`; } }
    $('over').innerHTML = h;
  }
  function fit(b) { const r = svg.getBoundingClientRect(); b = b || Q.area(pg(), im) || { x: -100, y: -70, w: 200, h: 140 }; const m = narrow.matches ? 24 : 56; view.z = Math.min(14, Math.max(0.12, Math.min((r.width - 2 * m) / b.w, (r.height - 2 * m) / b.h))); view.x = r.width / 2 - (b.x + b.w / 2) * view.z; view.y = r.height / 2 - (b.y + b.h / 2) * view.z; draw(); }
  function zoom(k, cx, cy) { const r = svg.getBoundingClientRect(), x = cx == null ? r.width / 2 : cx, y = cy == null ? r.height / 2 : cy, z = Math.min(40, Math.max(0.05, view.z * k)); view.x = x - (x - view.x) * z / view.z; view.y = y - (y - view.y) * z / view.z; view.z = z; draw(); }
  const at = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - view.x) / view.z, (e.clientY - r.top - view.y) / view.z]; };
  const middle = () => { const r = svg.getBoundingClientRect(); return [(r.width / 2 - view.x) / view.z, (r.height / 2 - view.y) / view.z]; };
  function all() { $('name').value = P.name; tabs(); inspect(); draw(); }

  // ---- choosing ----
  function choose(ids, add) { if (!add) sel.clear(); ids.forEach((i) => sel.add(i)); selLink = ''; inspect(); draw(); }
  function chooseLink(id) { sel.clear(); selLink = id; inspect(); draw(); }
  function setTool(t) { tool = t; document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === t))); svg.dataset.tool = t; }

  // ---- mouse, pen and fingers ----
  let drag = null, space = false; const fingers = new Map();
  function snapTo(b, off) { // aligns with the sheet and with the other items, otherwise with the grid
    guides = []; if (off) return [0, 0]; const near = 7 / view.z, p = pg(), xs = [], ys = [], put = (r) => { xs.push(r.x, r.x + r.w / 2, r.x + r.w); ys.push(r.y, r.y + r.h / 2, r.y + r.h); };
    if (p.w) put({ x: 0, y: 0, w: p.w, h: p.h }); p.items.forEach((i) => { if (!sel.has(i.id)) put(box(i)); });
    const best = (list, mine) => { let r = null; list.forEach((v) => mine.forEach((m) => { const d = v - m; if (Math.abs(d) < near && (!r || Math.abs(d) < Math.abs(r.d))) r = { d, v }; })); return r; };
    const x = $('snap').getAttribute('aria-pressed') === 'true' ? best(xs, [b.x, b.x + b.w / 2, b.x + b.w]) : null, y = $('snap').getAttribute('aria-pressed') === 'true' ? best(ys, [b.y, b.y + b.h / 2, b.y + b.h]) : null, on = $('snap').getAttribute('aria-pressed') === 'true' && p.grid !== 'none';
    if (x) guides.push({ x: x.v }); if (y) guides.push({ y: y.v }); const st = p.step;
    return [x ? x.d : on ? Math.round(b.x / st) * st - b.x : 0, y ? y.d : on ? Math.round(b.y / st) * st - b.y : 0];
  }
  svg.addEventListener('pointerdown', (e) => {
    closeMenu(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); commit();
    if (e.pointerType === 'touch') { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { cancel(); const [a, b] = [...fingers.values()]; drag = { kind: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; } if (fingers.size > 2) return; }
    try { svg.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const h = e.target.dataset && e.target.dataset.h, g = e.target.closest('[data-id]'), lk = e.target.closest('[data-link]'), it = g && byId(g.dataset.id), p = at(e), base = { p, sx: e.clientX, sy: e.clientY, button: e.button, moved: false };
    if (e.button === 1 || space || (tool === 'hand' && e.button === 0)) { drag = Object.assign(base, { kind: 'pan', vx: view.x, vy: view.y }); e.preventDefault(); return; }
    if (h && e.button === 0) { const i = chosen()[0], b = box(i); if (h === 'dot') { wire = { from: [b.cx, b.cy], to: p, a: i, over: null }; drag = Object.assign(base, { kind: 'wire' }); } else drag = Object.assign(base, { kind: h === 'rot' ? 'rot' : 'size', corner: Number(h), it: i, was: Object.assign({}, i), h: H(i), b }); return; }
    if (it && tool === 'link' && e.button === 0) { const b = box(it); wire = { from: [b.cx, b.cy], to: p, a: it, over: null }; drag = Object.assign(base, { kind: 'wire' }); return; }
    if (it) {
      if (e.shiftKey || ((e.ctrlKey || e.metaKey) && e.button === 0)) { if (sel.has(it.id)) sel.delete(it.id); else sel.add(it.id); selLink = ''; inspect(); draw(); if (!sel.has(it.id)) return; } else if (!sel.has(it.id)) choose([it.id]);
      const list = chosen().filter((i) => !i.lock); drag = Object.assign(base, { kind: 'move', copy: e.altKey && e.button === 0, list: list.map((i) => [i, i.x, i.y]), b: Q.around(list.map(box)), hit: it }); return;
    }
    if (lk) { chooseLink(lk.dataset.link); drag = Object.assign(base, { kind: 'none' }); return; }
    if (e.button === 2 || e.pointerType === 'touch') { drag = Object.assign(base, { kind: 'pan', vx: view.x, vy: view.y, tap: true }); return; }
    drag = Object.assign(base, { kind: 'marquee', had: e.shiftKey ? [...sel] : [] }); if (!e.shiftKey) choose([]);
  });
  svg.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]); if (!drag) return;
    if (drag.kind === 'pinch') { if (fingers.size < 2) return; const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r = svg.getBoundingClientRect(); view.x += c[0] - drag.c[0]; view.y += c[1] - drag.c[1]; zoom(d / drag.d, c[0] - r.left, c[1] - r.top); drag.d = d; drag.c = c; return; }
    if (!drag.moved) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < (e.pointerType === 'touch' ? 8 : 3)) return; drag.moved = true; if (drag.copy) { if (!duplicate(0)) return cancel(); drag.list = chosen().map((i) => [i, i.x, i.y]); drag.b = Q.around(chosen().map(box)); } }
    const p = at(e), dx = p[0] - drag.p[0], dy = p[1] - drag.p[1];
    if (drag.kind === 'pan') { view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; svg.classList.add('is-pan'); }
    if (drag.kind === 'move' && drag.b) { const b = Object.assign({}, drag.b, { x: drag.b.x + dx, y: drag.b.y + dy }), s = snapTo(b, e.ctrlKey || e.metaKey); drag.list.forEach(([i, x, y]) => { i.x = r3(x + dx + s[0]); i.y = r3(y + dy + s[1]); }); }
    if (drag.kind === 'marquee') { marquee = { x: Math.min(p[0], drag.p[0]), y: Math.min(p[1], drag.p[1]), w: Math.abs(dx), h: Math.abs(dy) }; sel.clear(); drag.had.forEach((i) => sel.add(i)); pg().items.forEach((i) => { const b = box(i); if (b.x < marquee.x + marquee.w && marquee.x < b.x + b.w && b.y < marquee.y + marquee.h && marquee.y < b.y + b.h) sel.add(i.id); }); }
    if (drag.kind === 'wire') { wire.to = p; const o = under(p); wire.over = o && o !== wire.a ? o : null; }
    if (drag.kind === 'rot') { let a = Math.atan2(p[1] - drag.b.cy, p[0] - drag.b.cx) * 180 / Math.PI + 90; if (a > 180) a -= 360; const s = e.shiftKey ? 15 : Math.abs(a / 45 - Math.round(a / 45)) < 0.07 ? 45 : 1; drag.it.rot = Math.round(a / s) * s; }
    if (drag.kind === 'size') resize(p, e.shiftKey);
    draw();
  });
  const r3 = (v) => Math.round(v * 100) / 100;
  const under = (p) => [...pg().items].reverse().find((i) => { const b = box(i); return p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h; });
  function resize(p, keep) { // the opposite corner stays where it is
    const { it, was, h, corner: c } = drag, a = was.rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), sx = c === 1 || c === 2 ? 1 : -1, sy = c > 1 ? 1 : -1, fx = drag.b.cx - (cs * sx * was.w - sn * sy * h) / 2, fy = drag.b.cy - (sn * sx * was.w + cs * sy * h) / 2;
    let w = Math.max(2, sx * (cs * (p[0] - fx) + sn * (p[1] - fy))), H2 = Math.max(2, sy * (-sn * (p[0] - fx) + cs * (p[1] - fy)));
    if (it.t !== 'shape' || keep) { const k = Math.max(w / was.w, H2 / h, 2 / Math.min(was.w, h)); w = was.w * k; H2 = h * k; if (it.t === 'text') it.size = Math.max(1, r3(was.size * k)); }
    it.w = Math.min(Q.MAX.side, r3(w)); if (it.h != null) it.h = Math.min(Q.MAX.side, r3(H2)); const nh = H(it); it.x = r3(fx + (cs * sx * it.w - sn * sy * nh) / 2 - it.w / 2); it.y = r3(fy + (sn * sx * it.w + cs * sy * nh) / 2 - nh / 2);
  }
  function cancel() { drag = null; marquee = wire = null; guides = []; svg.classList.remove('is-pan'); draw(); }
  function lift(e) {
    fingers.delete(e.pointerId); const d = drag; if (!d) return; if (d.kind === 'pinch') { if (!fingers.size) cancel(); return; }
    const w = wire; cancel();
    if (d.kind === 'wire') { if (!d.moved && tool !== 'link') return; let to = w.over; if (!to && d.moved) { to = node(w.to); pg().items.push(to); } if (to) connect(w.a, to); if (to && !w.over) choose([to.id]); commit(); return; }
    if (!d.moved) { if (d.button === 2) return menu(e.clientX, e.clientY, d.p); if (d.kind === 'move' && !e.shiftKey && !e.ctrlKey && sel.size > 1) choose([d.hit.id]); if (d.tap) choose([]); return; }
    if (d.kind === 'marquee' || d.kind !== 'pan') inspect(); commit();
  }
  svg.addEventListener('pointerup', lift); svg.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); cancel(); });
  svg.addEventListener('contextmenu', (e) => { e.preventDefault(); if (e.pointerType === 'touch' && drag && !drag.moved) { const p = drag.p; cancel(); fingers.clear(); menu(e.clientX, e.clientY, p); } });
  svg.addEventListener('dblclick', (e) => { const g = e.target.closest('[data-id]'); if (g) edit(byId(g.dataset.id)); else if (e.target.closest('[data-link]')) { const i = $('insp').querySelector('[data-l="label"]'); if (i) i.focus(); } });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const r = svg.getBoundingClientRect(), mouse = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 60); if (e.ctrlKey || e.metaKey || (mouse && !e.shiftKey)) zoom(Math.exp(-Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode ? 30 : 1))) * (mouse ? 0.0017 : 0.01)), e.clientX - r.left, e.clientY - r.top); else { view.x -= e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX; view.y -= e.shiftKey && !e.deltaX ? 0 : e.deltaY; draw(); } }, { passive: false });

  // ---- making things ----
  const full = (n = 1) => { if (pg().items.length + n <= Q.MAX.items) return false; toast(`At most ${Q.MAX.items} items per sheet.`, `Al massimo ${Q.MAX.items} elementi per foglio.`, true); return true; };
  const lines = (l) => { const n = Math.max(0, Q.MAX.links - pg().links.length); if (l.length > n) toast(`At most ${Q.MAX.links} connections per sheet.`, `Al massimo ${Q.MAX.links} collegamenti per foglio.`, true); return l.slice(0, n); };
  function place(it, p) { // centred where asked, or in the first free place near the middle of the screen
    const c = p || middle(), h = H(it); it.x = r3(c[0] - it.w / 2); it.y = r3(c[1] - h / 2);
    if (!p) for (let i = 0; i < 24 && pg().items.some((o) => { const a = box(o), b = box(it); return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }); i++) { it.x = r3(it.x + it.w + 5); if ((i + 1) % 4 === 0) { it.x = r3(c[0] - it.w / 2); it.y = r3(it.y + h + 5); } }
    return it;
  }
  function add(o, p) { if (full()) return null; const it = place(Q.item(o), p); pg().items.push(it); choose([it.id]); commit(); return it; }
  const unit = () => { const a = pg().w ? Math.min(pg().w, pg().h) : 200; return a; };
  const look = (id) => QRTemplates.design(QRTemplates.list.find((t) => t.id === id) || QRTemplates.list[1], lang());
  const node = (p) => place(Q.item({ t: 'shape', w: r3(Math.max(14, unit() * 0.2)), h: r3(Math.max(8, unit() * 0.1)), size: r3(Math.max(2, unit() * 0.024)), text: T('Note', 'Nota') }), p);
  function connect(a, b) { if (a === b || pg().links.some((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id)) || !lines([1]).length) return; const last = pg().links[pg().links.length - 1] || {}; pg().links.push({ id: Q.uid(), a: a.id, b: b.id, style: last.style || 'curve', arrow: last.arrow || 'end', color: last.color || '#1f5eff', sw: last.sw || r3(Math.max(0.3, unit() * 0.004)), dash: !!last.dash, label: '' }); draw(); }
  function duplicate(off = 5) {
    const ids = new Map(), list = chosen(); if (!list.length || full(list.length)) return; const made = list.map((i) => { const c = JSON.parse(JSON.stringify(i)); c.id = Q.uid(); c.lock = false; ids.set(i.id, c.id); c.x += off; c.y += off; return c; });
    lines(pg().links.filter((l) => ids.has(l.a) && ids.has(l.b))).forEach((l) => pg().links.push(Object.assign({}, l, { id: Q.uid(), a: ids.get(l.a), b: ids.get(l.b) }))); pg().items.push(...made); choose(made.map((i) => i.id)); return true;
  }
  function remove() { const p = pg(); if (selLink) p.links = p.links.filter((l) => l.id !== selLink); const gone = new Set(chosen().filter((i) => !i.lock).map((i) => i.id)); p.items = p.items.filter((i) => !gone.has(i.id)); p.links = p.links.filter((l) => !gone.has(l.a) && !gone.has(l.b)); if (sel.size && !gone.size) toast('It is locked: unlock it first.', 'È bloccato: sbloccalo prima.', true); choose([...sel].filter((i) => !gone.has(i))); commit(); }
  function copy() { const l = chosen(); if (!l.length) return ''; const ids = new Set(l.map((i) => i.id)); copied = JSON.stringify({ items: l, links: pg().links.filter((k) => ids.has(k.a) && ids.has(k.b)) }); return `QR Art Studio: ${l.length}`; }
  function paste(p) { if (!copied) return; const o = JSON.parse(copied), ids = new Map(); if (full(o.items.length)) return; const b = Q.around(o.items.map(box)), d = p ? [p[0] - b.cx, p[1] - b.cy] : [6, 6]; o.items.forEach((i) => { const n = Q.uid(); ids.set(i.id, n); i.id = n; i.x += d[0]; i.y += d[1]; }); o.links.forEach((l) => { l.id = Q.uid(); l.a = ids.get(l.a); l.b = ids.get(l.b); }); pg().items.push(...o.items); pg().links.push(...lines(o.links)); copied = JSON.stringify(o); choose(o.items.map((i) => i.id)); commit(); }
  function order(k) { const p = pg(), s = chosen(), rest = p.items.filter((i) => !sel.has(i.id)); if (k === 'front') p.items = rest.concat(s); else if (k === 'back') p.items = s.concat(rest); else { const l = p.items, d = k === 'up' ? 1 : -1, idx = l.map((i, n) => (sel.has(i.id) ? n : -1)).filter((n) => n >= 0); (d > 0 ? idx.reverse() : idx).forEach((n) => { const o = l[n + d]; if (o && !sel.has(o.id)) { l[n + d] = l[n]; l[n] = o; } }); } draw(); commit(); }
  function align(k) {
    const l = chosen().filter((i) => !i.lock), bs = l.map(box); if (!l.length) return; const a = l.length === 1 ? (pg().w ? { x: 0, y: 0, w: pg().w, h: pg().h } : null) : Q.around(bs); if (!a) return;
    if (k === 'dx' || k === 'dy') { const x = k === 'dx', o = l.map((i, n) => [i, bs[n]]).sort((p, q) => (x ? p[1].cx - q[1].cx : p[1].cy - q[1].cy)), sum = o.reduce((s, p) => s + (x ? p[1].w : p[1].h), 0), gap = ((x ? a.w : a.h) - sum) / (o.length - 1); let c = x ? a.x : a.y; o.forEach(([i, b]) => { if (x) { i.x = r3(i.x + c - b.x); c += b.w + gap; } else { i.y = r3(i.y + c - b.y); c += b.h + gap; } }); } else l.forEach((i, n) => { const b = bs[n]; if (k === 'l') i.x += a.x - b.x; if (k === 'c') i.x += a.x + a.w / 2 - b.cx; if (k === 'r') i.x += a.x + a.w - b.x - b.w; if (k === 't') i.y += a.y - b.y; if (k === 'm') i.y += a.y + a.h / 2 - b.cy; if (k === 'b') i.y += a.y + a.h - b.y - b.h; i.x = r3(i.x); i.y = r3(i.y); });
    inspect(); draw(); commit();
  }
  function tidy(l = chosen().filter((i) => !i.lock), gap = r3(unit() * 0.04)) { if (!l.length) return toast('It is locked: unlock it first.', 'È bloccato: sbloccalo prima.', true); const bs = l.map(box), a = Q.around(bs), cw = Math.max(...bs.map((b) => b.w)) + gap, ch = Math.max(...bs.map((b) => b.h)) + gap, cols = pg().w ? Math.max(1, Math.min(l.length, Math.floor((pg().w - Math.max(0, a.x) + gap) / cw), Math.ceil(Math.sqrt(l.length * ch / cw)))) : Math.ceil(Math.sqrt(l.length)); l.forEach((i, n) => { const b = bs[n]; i.x = r3(i.x + a.x + (n % cols) * cw + (cw - gap - b.w) / 2 - b.x); i.y = r3(i.y + a.y + Math.floor(n / cols) * ch + (ch - gap - b.h) / 2 - b.y); }); inspect(); draw(); commit(); }
  function fill(gap) { const it = chosen()[0], p = pg(); if (!it || !p.w) return; const b = box(it), m = Math.min(10, p.w * 0.06), cols = Math.floor((p.w - 2 * m + gap) / (b.w + gap)), rows = Math.floor((p.h - 2 * m + gap) / (b.h + gap)); if (cols < 1 || rows < 1 || cols * rows < 2) return toast('Only one fits on this sheet: make it smaller.', 'In questo foglio ce ne sta uno solo: rimpiccioliscilo.', true); if (full(cols * rows - 1)) return; const x0 = (p.w - cols * (b.w + gap) + gap) / 2, y0 = (p.h - rows * (b.h + gap) + gap) / 2, ids = []; for (let n = 0; n < cols * rows; n++) { const c = n ? Object.assign(JSON.parse(JSON.stringify(it)), { id: Q.uid() }) : it; c.x = r3(it.x - box(it).x + x0 + (n % cols) * (b.w + gap)); c.y = r3(it.y - box(it).y + y0 + Math.floor(n / cols) * (b.h + gap)); if (n) p.items.push(c); ids.push(c.id); } choose(ids); commit(); toast(`${ids.length} copies on the sheet.`, `${ids.length} copie sul foglio.`); }
  async function picture(file, p) { try { const f = await QRExport.loadPicture(file, 1800, /jpe?g/.test(file.type)), id = Q.uid(); IM.set(id, f); const w = unit() * 0.35; add({ t: 'image', img: id, w, h: w * f.h / f.w }, p); } catch { toast('This picture cannot be opened. Try PNG or JPG.', 'Questa immagine non si apre. Prova PNG o JPG.', true); } }
  function edit(it) { if (!it) return; if (it.t === 'qr') return toStudio(it); if (narrow.matches) document.body.classList.add('insp-on'); const t = $('insp').querySelector('textarea'); if (t) { t.focus(); t.select(); } }
  async function toStudio(it) { const no = () => toast('The browser does not allow saving, so the studio cannot be opened from here.', 'Il browser non consente di salvare, quindi da qui non si può aprire lo studio.', true); await settle(true); if (!canStore) return no(); const src = (k) => (im(it[k]) ? im(it[k]).src : null); try { await QRStore.send('edit', { data: it.data, type: it.values ? it.type : null, values: it.values, design: it.design, logo: src('logo'), bg: src('bg'), edit: { project: P.id, page: pg().id, item: it.id } }); } catch { return no(); } location.href = '/create/?board=1'; }

  // ---- properties on the right ----
  const num = (p, en, it, v, o = '') => `<label class="nf"><span>${B(en, it)}</span><input class="field" type="number" step="any" data-p="${p}" value="${r3(v)}" ${o}></label>`;
  const colour = (attr, en, it, v, none) => `<div class="color"><span>${B(en, it)}</span>${none ? `<button type="button" class="x" data-none="${attr}" aria-pressed="${v == null}" ${A('title', 'None', 'Nessuno')} ${A('aria-label', 'None', 'Nessuno')}>${ic('ban')}</button>` : ''}<input type="color" ${attr} value="${v || '#ffffff'}" class="${v == null ? 'off' : ''}" ${A('aria-label', en, it)}></div>`;
  const segs = (attr, list, v) => `<div class="segs">${list.map(([k, en, it, i]) => `<button type="button" data-${attr}="${k}" aria-pressed="${k === v}" ${i ? A('title', en, it) + ' ' + A('aria-label', en, it) : ''}>${i || B(en, it)}</button>`).join('')}</div>`;
  const grp = (en, it, body) => `<section class="grp"><h3>${B(en, it)}</h3>${body}</section>`;
  const act = (k, i, en, it, c = '') => `<button type="button" class="btn btn--sm ${c}" data-do="${k}">${ic(i)}${B(en, it)}</button>`;
  const AL = { l: 'M2 1v18M5 4h11v4H5zM5 12h7v4H5z', c: 'M10 1v18M4 4h12v4H4zM6 12h8v4H6z', r: 'M18 1v18M4 4h11v4H4zM8 12h7v4H8z', t: 'M1 2h18M4 5h4v11H4zM12 5h4v7h-4z', m: 'M1 10h18M4 4h4v12H4zM12 6h4v8h-4z', b: 'M1 18h18M4 4h4v11H4zM12 8h4v7h-4z', dx: 'M2 1v18M18 1v18M8 5h4v10H8z', dy: 'M1 2h18M1 18h18M5 8h10v4H5z' };
  const alIcon = (k) => `<svg viewBox="0 0 20 20" class="ic" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${AL[k]}"/></svg>`;
  const aligns = (more) => `<div class="als">${[['l', 'Left', 'Sinistra'], ['c', 'Centre', 'Centro'], ['r', 'Right', 'Destra'], ['t', 'Top', 'Alto'], ['m', 'Middle', 'Metà'], ['b', 'Bottom', 'Basso']].concat(more ? [['dx', 'Space out horizontally', 'Distanzia in orizzontale'], ['dy', 'Space out vertically', 'Distanzia in verticale']] : []).map(([k, en, it]) => `<button type="button" data-al="${k}" ${A('title', en, it)} ${A('aria-label', en, it)}>${alIcon(k)}</button>`).join('')}</div>`;
  const fonts = (v) => `<select class="field" data-p="font" ${A('aria-label', 'Font', 'Carattere')}>${[['sans', 'Clean', 'Pulito'], ['round', 'Round', 'Tondo'], ['serif', 'Classic', 'Classico'], ['mono', 'Typewriter', 'Macchina'], ['hand', 'Handwritten', 'A mano'], ['impact', 'Poster', 'Manifesto']].map(([k, en, it]) => `<option value="${k}" ${k === v ? 'selected' : ''} data-en-text="${en}" data-it-text="${it}">${T(en, it)}</option>`).join('')}</select>`;
  const PRE = [['map', 'Free map', 'Mappa libera'], ['a4', 'A4 upright', 'A4 verticale'], ['a4l', 'A4 sideways', 'A4 orizzontale'], ['a3', 'A3', 'A3'], ['a5', 'A5', 'A5'], ['a6', 'A6 postcard', 'A6 cartolina'], ['letter', 'US Letter', 'Letter USA'], ['card', 'Business card', 'Biglietto da visita'], ['label', 'Label 6 × 4 cm', 'Etichetta 6 × 4 cm'], ['square', 'Square 10 cm', 'Quadrato 10 cm'], ['poster', 'Poster 50 × 70 cm', 'Poster 50 × 70 cm'], ['big', 'Poster 70 × 100 cm', 'Poster 70 × 100 cm'], ['free', 'Your size', 'Misura tua']];
  const thumbs = new Map(), thumb = (t) => { const k = t.id + lang(); if (!thumbs.has(k)) thumbs.set(k, QRArt.toSVG(QRArt.build(DEMO, QRTemplates.design(t, lang())))); return thumbs.get(k); };

  function inspect() {
    const el = $('insp'), l = chosen(), k = theLink(), p = pg(); let h = '';
    if (k) h = `<h2>${B('Connection', 'Collegamento')}</h2><div class="f"><label for="l-label">${B('Label', 'Etichetta')}</label><input class="field" id="l-label" data-l="label" maxlength="80" value="${esc(k.label)}"></div>`
      + grp('Path', 'Percorso', segs('ls', [['curve', 'Curve', 'Curva'], ['elbow', 'Corners', 'Ad angolo'], ['line', 'Straight', 'Dritta']], k.style)) + grp('Arrows', 'Frecce', segs('la', [['none', 'None', 'Nessuna'], ['end', 'At the end', 'Alla fine'], ['both', 'Both ends', 'Due punte']], k.arrow))
      + grp('Line', 'Linea', `${colour('data-l="color"', 'Colour', 'Colore', k.color)}<label class="nf"><span>${B('Thickness (mm)', 'Spessore (mm)')}</span><input class="field" type="number" step="0.1" min="0.1" max="20" data-l="sw" value="${k.sw}"></label><label class="tick"><input type="checkbox" data-l="dash" ${k.dash ? 'checked' : ''}>${B('Dashed', 'Tratteggiata')}</label>`) + `<div class="acts">${act('flip', 'arrows-rotate', 'Reverse', 'Inverti')}${act('del', 'trash', 'Delete', 'Elimina')}</div>`;
    else if (l.length > 1) h = `<h2>${B(`${l.length} items`, `${l.length} elementi`)}</h2>${grp('Align', 'Allinea', aligns(true))}${grp('Arrange', 'Disponi', `<div class="acts">${act('tidy', 'table-cells', 'In a grid', 'In griglia')}${act('same', 'up-right-and-down-left-from-center', 'Same width', 'Stessa larghezza')}${act('chain', 'diagram-project', 'Connect in order', 'Collega in ordine')}</div>`)}${l.some((i) => i.t === 'qr') ? grp('Look of the codes', 'Grafica dei codici', looks()) : ''}${common(l)}`;
    else if (l.length) h = one(l[0]); else h = sheet(p);
    el.innerHTML = h; el.scrollTop = 0; $('insp-btn').classList.toggle('has', !!(l.length || k));
  }
  const looks = () => `<div class="thumbs">${QRTemplates.list.slice(0, 24).map((t) => `<button type="button" data-look="${t.id}">${thumb(t)}<span>${B(t.name.en, t.name.it)}</span></button>`).join('')}</div>`;
  const common = (l) => { const lk = l.every((i) => i.lock); return grp('Order and more', 'Ordine e altro', `<div class="acts">${act('front', 'arrow-up', 'To front', 'In primo piano')}${act('back', 'arrow-down', 'To back', 'In fondo')}${act('dup', 'clone', 'Duplicate', 'Duplica')}${act('lock', lk ? 'lock-open' : 'lock', lk ? 'Unlock' : 'Lock', lk ? 'Sblocca' : 'Blocca')}${act('del', 'trash', 'Delete', 'Elimina')}</div>`); };
  function one(it) {
    const place = grp('Position and size (mm)', 'Posizione e misure (mm)', `<div class="nums">${num('x', 'X', 'X', it.x)}${num('y', 'Y', 'Y', it.y)}${num('w', 'Width', 'Larghezza', it.w, 'min="1" max="3000"')}${it.h != null ? num('h', 'Height', 'Altezza', it.h, 'min="1" max="3000"') : ''}${num('rot', 'Rotation °', 'Rotazione °', it.rot, 'min="-360" max="360"')}</div>${pg().w ? aligns(false) : ''}`);
    const fillB = pg().w ? grp('Copies', 'Copie', `<div class="inline"><label class="nf"><span>${B('Gap (mm)', 'Distanza (mm)')}</span><input class="field" id="gap" type="number" min="0" max="100" value="5"></label>${act('fill', 'table-cells', 'Fill the sheet', 'Riempi il foglio')}</div>`) : '';
    if (it.t === 'qr') {
      const s = Q.code(it, im), mm = s.unit * it.w / s.w, vault = it.data.includes('#VQR1.');
      return `<h2>${vault ? ic('lock') : ic('qrcode')}${B('QR code', 'QR code')}</h2><button type="button" class="btn btn--primary wide" data-do="studio">${ic('palette')}${B('Edit in the studio', 'Modifica nello studio')}</button>
        ${vault ? `<p class="hint">${B('Protected with a password: the content is encrypted and is not shown.', 'Protetto con password: il contenuto è cifrato e non si vede.')}</p>` : `<div class="f"><label for="q-data">${B('Content', 'Contenuto')}</label><textarea class="field" id="q-data" rows="3" data-p="data" data-max="2953">${esc(it.data)}</textarea><small id="q-err" class="err" hidden></small></div><button type="button" class="btn wide" data-do="seal">${ic('lock')}${B('Protect with a password', 'Proteggi con password')}</button>`}
        <p class="hint ${mm < 0.4 ? 'err' : ''}">${s.ok ? B(`${s.modules} × ${s.modules} dots, ${mm.toFixed(2)} mm each. ${mm < 0.4 ? 'Too small to read well in print: make it larger.' : 'Good for printing.'}`, `${s.modules} × ${s.modules} puntini da ${mm.toFixed(2).replace('.', ',')} mm. ${mm < 0.4 ? 'Troppo piccolo per leggersi bene in stampa: ingrandiscilo.' : 'Va bene per la stampa.'}`) : B('Too much content for one code.', 'Troppo contenuto per un codice.')}</p>${place}${grp('Look', 'Grafica', looks())}${fillB}${common([it])}`;
    }
    const text = (lab) => `<div class="f"><label for="i-text">${B(...lab)}</label><textarea class="field" id="i-text" rows="3" maxlength="${Q.MAX.text}" data-p="text">${esc(it.text)}</textarea></div>`, type = `<div class="nums">${num('size', 'Size (mm)', 'Altezza (mm)', it.size, 'min="1" max="500"')}<label class="nf"><span>${B('Font', 'Carattere')}</span>${fonts(it.font)}</label></div>`;
    if (it.t === 'text') return `<h2>${ic('font')}${B('Text', 'Testo')}</h2>${text(['Text', 'Testo'])}${type}${segs('ta', [['left', 'Left', 'Sinistra'], ['center', 'Centre', 'Centro'], ['right', 'Right', 'Destra']], it.align)}${colour('data-p="color"', 'Colour', 'Colore', it.color)}${place}${common([it])}`;
    if (it.t === 'image') return `<h2>${ic('image')}${B('Picture', 'Immagine')}</h2><label class="slide"><span>${B('Rounded corners', 'Angoli arrotondati')}</span><input type="range" min="0" max="50" data-p="round" value="${it.round}"></label>${place}${fillB}${common([it])}`;
    return `<h2>${ic('note-sticky')}${B('Node', 'Nodo')}</h2>${text(['Text inside', 'Testo dentro'])}${segs('sk', [['round', 'Rounded', 'Arrotondato'], ['rect', 'Rectangle', 'Rettangolo'], ['circle', 'Oval', 'Ovale'], ['diamond', 'Diamond', 'Rombo']], it.kind)}${grp('Colours', 'Colori', colour('data-p="fill"', 'Inside', 'Interno', it.fill, true) + colour('data-p="stroke"', 'Border', 'Bordo', it.stroke, true) + colour('data-p="color"', 'Text', 'Testo', it.color) + `<div class="nums">${num('sw', 'Border (mm)', 'Bordo (mm)', it.sw, 'min="0" max="50"')}</div>`)}${grp('Text', 'Scritta', type)}${place}${fillB}${common([it])}`;
  }
  function sheet(p) {
    const w = p.waves, r = (k, en, it, a, b) => `<label class="slide"><span>${B(en, it)}</span><input type="range" min="${a}" max="${b}" data-w="${k}" value="${w[k]}"></label>`;
    return `<h2>${ic('file')}${B('Sheet', 'Foglio')}</h2><div class="f"><label for="s-name">${B('Name', 'Nome')}</label><input class="field" id="s-name" data-s="name" maxlength="60" value="${esc(p.name)}" placeholder="${esc(sheetName({ name: '' }, pi))}"></div>
      <div class="f"><label for="s-pre">${B('Format', 'Formato')}</label><select class="field" id="s-pre" data-s="preset">${PRE.map(([k, en, it]) => `<option value="${k}" ${k === p.preset ? 'selected' : ''} data-en-text="${en}" data-it-text="${it}">${T(en, it)}</option>`).join('')}</select></div>
      ${p.preset === 'free' ? `<div class="nums"><label class="nf"><span>${B('Width (mm)', 'Larghezza (mm)')}</span><input class="field" type="number" min="10" max="3000" data-s="w" value="${p.w}"></label><label class="nf"><span>${B('Height (mm)', 'Altezza (mm)')}</span><input class="field" type="number" min="10" max="3000" data-s="h" value="${p.h}"></label></div>` : ''}
      ${colour('data-s="bg"', 'Background', 'Sfondo', p.bg, true)}
      ${grp('Grid', 'Griglia', segs('sg', [['dots', 'Dots', 'Punti'], ['lines', 'Lines', 'Linee'], ['none', 'Hidden', 'Nascosta']], p.grid) + `<label class="nf"><span>${B('Step (mm)', 'Passo (mm)')}</span><input class="field" type="number" min="1" max="50" data-s="step" value="${p.step}"></label><p class="hint">${B('It helps you line things up: it is not printed.', 'Serve ad allineare: non viene stampata.')}</p>`)}
      ${grp('Interference', 'Interferenze', `<label class="tick"><input type="checkbox" data-w="on" ${w.on ? 'checked' : ''}>${B('Waves around the items', 'Onde attorno agli elementi')}</label>${w.on ? r('gap', 'Distance between the waves', 'Distanza fra le onde', 2, 25) + r('sw', 'Thickness', 'Spessore', 1, 10) + r('op', 'Strength', 'Intensità', 5, 100) + colour('data-w="color"', 'Colour', 'Colore', w.color) : ''}<p class="hint">${B('Every code sends out round waves and the lines appear where they meet: move a code and they change. They never touch the codes.', 'Ogni codice manda onde rotonde e le linee nascono dove si incontrano: sposta un codice e cambiano. Non toccano mai i codici.')}</p>`)}
      ${grp('Sheet', 'Foglio', `<div class="acts">${act('sdup', 'clone', 'Duplicate', 'Duplica')}${pi ? act('sleft', 'arrow-left', 'Move left', 'Sposta a sinistra') : ''}${pi < P.pages.length - 1 ? act('sright', 'arrow-right', 'Move right', 'Sposta a destra') : ''}${P.pages.length > 1 ? act('sdel', 'trash', 'Delete', 'Elimina') : ''}</div>`)}
      ${p.items.length ? grp('Items', 'Elementi', `<div class="layers">${[...p.items].reverse().map((i) => `<button type="button" data-pick="${i.id}">${ic({ qr: i.data && i.data.includes('#VQR1.') ? 'lock' : 'qrcode', text: 'font', image: 'image', shape: 'note-sticky' }[i.t])}<span>${esc(label(i))}</span>${i.lock ? ic('lock') : ''}</button>`).join('')}</div>`) : ''}`;
  }
  const label = (i) => (i.t === 'qr' ? (i.data.includes('#VQR1.') ? T('Protected code', 'Codice protetto') : i.data.replace(/^https?:\/\/(www\.)?/, '')) : i.t === 'image' ? T('Picture', 'Immagine') : i.text.trim() || T('Node', 'Nodo')).slice(0, 60);
  function tabs() { try { sessionStorage.setItem('qr-art-board-sheet', P.id + '|' + pg().id); } catch { /* storage blocked */ } $('tabs').innerHTML = P.pages.map((p, i) => `<button type="button" role="tab" data-tab="${i}" aria-selected="${i === pi}">${esc(sheetName(p, i))}</button>`).join('') + `<button type="button" data-do="new-sheet" class="plus" ${A('title', 'New sheet', 'Nuovo foglio')} ${A('aria-label', 'New sheet', 'Nuovo foglio')}>${ic('plus')}<span>${B('New sheet', 'Nuovo foglio')}</span></button>`; }
  function goTab(i) { pi = i; sel.clear(); selLink = ''; tabs(); inspect(); fit(); }

  $('insp').addEventListener('input', (e) => {
    const t = e.target, d = t.dataset, v = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' ? (t.value === '' || !isFinite(t.valueAsNumber) ? null : t.valueAsNumber) : t.value; if (v === null) return;
    if (t.type === 'color') { t.classList.remove('off'); const n = t.parentNode.querySelector('[data-none]'); if (n) n.setAttribute('aria-pressed', 'false'); }
    if (d.p) {
      if (d.p === 'data') { const n = QRContent.bytes(v), er = $('q-err'), bad = !v.trim() ? ['Write something: an empty code cannot exist.', 'Scrivi qualcosa: un codice vuoto non può esistere.'] : n > QRContent.CAPACITY.L ? [`Too long: ${n} of ${QRContent.CAPACITY.L} bytes.`, `Troppo lungo: ${n} byte su ${QRContent.CAPACITY.L}.`] : null; er.hidden = !bad; er.innerHTML = bad ? B(...bad) : ''; if (bad) return; }
      chosen().forEach((i) => { if (d.p in i) { i[d.p] = v; Object.assign(i, Q.item(i)); if (d.p === 'data') { i.values = /^https?:\/\/\S+$/.test(v) ? { url: v } : { text: v }; i.type = i.values.url ? 'url' : 'text'; } } });
    } else if (d.l) { const k = theLink(); k[d.l] = d.l === 'sw' ? Math.min(20, Math.max(0.1, v)) : v; } else if (d.w) { pg().waves[d.w] = v; if (d.w === 'on') { commit(); inspect(); } } else if (d.s) { const p = pg(); if (d.s === 'preset') { p.preset = v; const z = Q.SIZES[v]; if (v === 'free') { p.w = p.w || 210; p.h = p.h || 297; } else { p.w = z ? z[0] : 0; p.h = z ? z[1] : 0; } inspect(); fit(); } else p[d.s] = d.s === 'w' || d.s === 'h' ? Math.min(3000, Math.max(10, v)) : d.s === 'step' ? Math.min(50, Math.max(1, v)) : v; if (d.s === 'name') tabs(); } else return;
    draw(); later();
  });
  $('insp').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.do) return DO[d.do] && DO[d.do](); if (d.al) return align(d.al); if (d.pick) { choose([d.pick]); return; }
    if (d.look) { const t = QRTemplates.list.find((x) => x.id === d.look); chosen().forEach((i) => { if (i.t === 'qr') { const s = i.design.frameText; i.design = QRArt.normalize(Object.assign({}, QRTemplates.design(t, lang()), QRTemplates.own(s) ? { frameText: s } : {})); i.logo = i.bg = null; } }); draw(); return commit(); }
    if (d.none) { const m = d.none.match(/data-(\w)="(\w+)"/), on = b.getAttribute('aria-pressed') !== 'true', v = on ? null : '#ffffff'; if (m[1] === 's') pg()[m[2]] = v; else chosen().forEach((i) => { i[m[2]] = v; }); inspect(); draw(); return commit(); }
    const set = { ls: ['style', 1], la: ['arrow', 1], ta: ['align', 0], sk: ['kind', 0], sg: ['grid', 2] }; for (const k in set) if (d[k]) { const [p, w] = set[k]; (w === 1 ? [theLink()] : w === 2 ? [pg()] : chosen()).forEach((o) => { o[p] = d[k]; }); const top = $('insp').scrollTop; inspect(); $('insp').scrollTop = top; draw(); commit(); }
  });
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; commit(); if (b.dataset.tab) goTab(Number(b.dataset.tab)); else DO['new-sheet'](); });

  // ---- menu of the right button ----
  const row = (d, i, en, itx, key = '', off = false) => `<button type="button" data-do="${d}" ${off ? 'disabled' : ''}>${ic(i)}${B(en, itx)}<kbd>${key}</kbd></button>`;
  const fileRows = () => row('new-sheet', 'plus', 'New sheet', 'Nuovo foglio') + row('new-file', 'file', 'New board', 'Nuova tavola') + row('projects', 'folder-open', 'Open another board', 'Apri un’altra tavola');
  const undoRows = () => row('undo', 'rotate-left', 'Undo', 'Annulla', 'Ctrl Z', past.length < 2) + row('redo', 'rotate-right', 'Redo', 'Ripeti', 'Ctrl Y', !future.length);
  function sheetMenu(x, y) { // the sheet is the open one
    popup(x, y, row('srename', 'pen', 'Rename', 'Cambia nome') + row('sdup', 'clone', 'Duplicate', 'Duplica') + row('sexport', 'download', 'Download as PDF', 'Scarica in PDF') + row('shand', 'arrow-right', 'Open the sheet in…', 'Apri il foglio in…') + '<hr>' + row('sleft', 'arrow-left', 'Move left', 'Sposta a sinistra', '', !pi) + row('sright', 'arrow-right', 'Move right', 'Sposta a destra', '', pi === P.pages.length - 1) + '<hr>' + row('new-sheet', 'plus', 'New sheet', 'Nuovo foglio') + row('sempty', 'xmark', 'Empty the sheet', 'Svuota il foglio', '', !pg().items.length) + row('sdel', 'trash', 'Delete', 'Elimina', '', P.pages.length < 2));
  }
  function boardMenu(x, y) { popup(x, y, fileRows() + '<hr>' + row('rename', 'pen', 'Rename the board', 'Cambia nome alla tavola') + row('save-file', 'file-arrow-down', 'Save the board as a file', 'Salva la tavola in un file') + row('export', 'download', 'Export', 'Esporta') + row('check', 'circle-check', 'Print check', 'Controllo di stampa') + '<hr>' + undoRows()); }
  function menu(x, y, p) {
    const it = (!p || under(p)) && sel.size ? chosen() : [], k = theLink(); let h;
    if (it.length) { const q = it.length === 1 && it[0].t === 'qr' ? it[0] : null; h = (q ? row('studio', 'palette', 'Edit in the studio', 'Modifica nello studio') + (q.data.includes('#VQR1.') ? '' : row('seal', 'lock', 'Protect with a password', 'Proteggi con password')) + '<hr>' : '') + (!q && it.length === 1 && it[0].t !== 'image' ? row('edit', 'pen', 'Edit the text', 'Modifica il testo') + '<hr>' : '') + row('cut', 'scissors', 'Cut', 'Taglia', 'Ctrl X') + row('copy', 'copy', 'Copy', 'Copia', 'Ctrl C') + row('dup', 'clone', 'Duplicate', 'Duplica', 'Ctrl D') + (it.length > 1 ? row('chain', 'diagram-project', 'Connect in order', 'Collega in ordine') + row('tidy', 'table-cells', 'In a grid', 'In griglia') : '') + (P.pages.length > 1 ? row('move-to', 'arrow-right', 'Move to another sheet', 'Sposta in un altro foglio') : '') + (q ? row('png1', 'download', 'Download this code', 'Scarica questo codice') : '') + '<hr>' + row('front', 'arrow-up', 'Bring to front', 'Porta in primo piano') + row('back', 'arrow-down', 'Send to back', 'Porta in fondo') + (it.every((i) => i.lock) ? row('lock', 'lock-open', 'Unlock', 'Sblocca') : row('lock', 'lock', 'Lock', 'Blocca')) + '<hr>' + row('del', 'trash', 'Delete', 'Elimina', T('Del', 'Canc')); } else if (k) h = row('link-label', 'pen', 'Write a label', 'Scrivi un’etichetta') + row('flip', 'arrows-rotate', 'Reverse', 'Inverti') + row('del', 'trash', 'Delete', 'Elimina', T('Del', 'Canc'));
    else h = row('add-qr', 'qrcode', 'QR code here', 'QR code qui') + row('add-node', 'note-sticky', 'Node here', 'Nodo qui') + row('add-text', 'font', 'Text here', 'Testo qui') + row('add-image', 'image', 'Picture here', 'Immagine qui') + row('add-list', 'list', 'Codes from a list', 'Codici da un elenco') + '<hr>' + fileRows() + '<hr>' + undoRows() + (copied ? row('paste', 'copy', 'Paste', 'Incolla', 'Ctrl V') : '') + row('all', 'border-all', 'Select everything', 'Seleziona tutto', 'Ctrl A') + row('fit', 'expand', 'See everything', 'Vedi tutto', '0') + row('export', 'download', 'Export', 'Esporta');
    popup(x, y, h, p);
  }
  function popup(x, y, h, p) {
    menuAt = p || null; const m = $('menu'); m.innerHTML = h; m.hidden = false; const r = m.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px'; const f = m.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true });
  }
  let menuAt = null; function closeMenu() { $('menu').hidden = true; }
  $('menu').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; closeMenu(); DO[b.dataset.do](menuAt); });
  $('menu').addEventListener('keydown', (e) => { const l = [...$('menu').querySelectorAll('button:not(:disabled)')], i = l.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); } });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu')) closeMenu(); }, true);

  // Our menu everywhere instead of the one of the browser; text fields keep theirs, to paste and to correct words.
  document.addEventListener('contextmenu', (e) => {
    const t = e.target; if (t.closest('textarea, input:not([type=range]):not([type=color]):not([type=checkbox]):not([type=file])')) return;
    e.preventDefault(); if (!P || dlg.open || t.closest('#menu, #svg')) return; // the sheet opens its own when the button is released
    const tab = t.closest('[data-tab]'), pick = t.closest('[data-pick]'); commit(); if (t.closest('.hello')) { choose([]); return menu(e.clientX, e.clientY, at(e)); }
    if (tab) { const n = Number(tab.dataset.tab); if (n !== pi) goTab(n); sheetMenu(e.clientX, e.clientY); } else if (pick) { choose([pick.dataset.pick]); menu(e.clientX, e.clientY); } else boardMenu(e.clientX, e.clientY);
  });

  // ---- windows ----
  const dlg = $('dlg'); let onDlg = null;
  function ask(en, it, body, on, wide) { onDlg = on; dlg.className = wide ? 'wide-dlg' : ''; dlg.innerHTML = `<form method="dialog"><header><h2>${B(en, it)}</h2><button type="button" class="x" data-close ${A('aria-label', 'Close', 'Chiudi')}>${ic('xmark')}</button></header><div class="dlg__body">${body}</div></form>`; if (!dlg.open) dlg.showModal(); const f = dlg.querySelector('[autofocus]'); if (f) f.focus(); }
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) return dlg.close(); const b = e.target.closest('button'); if (b && onDlg) { e.preventDefault(); onDlg(b.dataset, b); } });
  dlg.addEventListener('submit', (e) => { e.preventDefault(); const b = dlg.querySelector('[data-main]'); if (b && !b.disabled) b.click(); });
  dlg.addEventListener('close', () => { onDlg = null; dlg.innerHTML = ''; });

  let lastLook = 'studio'; const err = `<p id="d-msg" class="err" role="status"></p>`, say = (en, it) => { const m = $('d-msg'); if (m) m.innerHTML = B(en, it); };
  const lookPick = () => `<div class="thumbs thumbs--row">${QRTemplates.list.map((t) => `<button type="button" data-l="${t.id}" aria-pressed="${t.id === lastLook}">${thumb(t)}<span>${B(t.name.en, t.name.it)}</span></button>`).join('')}</div>`;
  const pickLook = (d) => { lastLook = d.l; dlg.querySelectorAll('[data-l]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === lastLook))); };
  const asContent = QRContent.asContent;
  const qrOf = (data, design, w) => { const u = /^https?:\/\/\S+$/i.test(data); return { t: 'qr', data, type: u ? 'url' : 'text', values: u ? { url: data } : { text: data }, design, w }; };
  function newQr(p) {
    ask('New QR code', 'Nuovo QR code', `<div class="f"><label for="d-text">${B('Link or text', 'Link o testo')}</label><textarea class="field" id="d-text" rows="3" autofocus ${A('placeholder', 'www.example.com', 'www.esempio.it')}></textarea></div><span class="label-text">${B('Look', 'Grafica')}</span>${lookPick()}${err}<div class="dlg__foot"><button type="button" class="btn" data-studio>${ic('palette')}${B('Wi-Fi, contacts, password: use the studio', 'Wi-Fi, contatti, password: usa lo studio')}</button><button type="button" class="btn btn--primary" data-main>${ic('plus')}${B('Add', 'Aggiungi')}</button></div>`, async (d) => {
      if (d.l) return pickLook(d); if (d.studio != null) { await settle(true); location.href = '/create/?new=1'; return; }
      const v = asContent($('d-text').value.trim()); if (!v) return say('Write a link or a text.', 'Scrivi un link o un testo.'); if (QRContent.bytes(v) > QRContent.CAPACITY.L) return say(`Too long: ${QRContent.bytes(v)} of ${QRContent.CAPACITY.L} bytes.`, `Troppo lungo: ${QRContent.bytes(v)} byte su ${QRContent.CAPACITY.L}.`);
      dlg.close(); add(qrOf(v, look(lastLook), r3(unit() * 0.24)), p);
    });
  }
  function sealDlg() {
    const it = chosen()[0]; if (!it || it.t !== 'qr' || it.data.includes('#VQR1.')) return; const n = QRContent.bytes(it.data); if (n > VaultQR.MAX_BYTES) return toast(`With a password the content can be at most ${VaultQR.MAX_BYTES} bytes: this has ${n}.`, `Con la password il contenuto può arrivare a ${VaultQR.MAX_BYTES} byte: questo ne ha ${n}.`, true);
    ask('Protect with a password', 'Proteggi con password', `<p class="hint">${B('The content is encrypted on this device and the readable version is removed from the board. Nobody can recover a lost password.', 'Il contenuto viene cifrato su questo dispositivo e la versione leggibile viene tolta dalla tavola. Nessuno può recuperare una password persa.')}</p>
      <div class="f"><label for="d-p">Password</label><input class="field" id="d-p" type="password" autocomplete="new-password" spellcheck="false" autofocus></div><div class="meter" id="d-meter"><i></i><i></i><i></i><i></i></div><div class="f"><label for="d-p2">${B('Repeat the password', 'Ripeti la password')}</label><input class="field" id="d-p2" type="password" autocomplete="new-password" spellcheck="false"></div>
      <button type="button" class="linkish" data-gen>${ic('wand-magic-sparkles')}${B('Create a strong password', 'Crea una password forte')}</button><div class="f"><label for="d-lv">${B('Security level', 'Livello di sicurezza')}</label><select class="field" id="d-lv"><option value="standard">Standard</option><option value="high">${T('High', 'Alta')}</option><option value="max">${T('Maximum', 'Massima')}</option></select></div>${err}<div class="dlg__foot"><button type="button" class="btn btn--primary" data-main>${ic('lock')}${B('Encrypt', 'Cifra')}</button></div>`, async (d, b) => {
      const a = $('d-p'), c = $('d-p2'); if (d.gen != null) { a.type = c.type = 'text'; a.value = c.value = VaultQR.generate(); $('d-meter').dataset.level = 4; return say('Write it down now: it will not be shown again.', 'Scrivila subito: non verrà più mostrata.'); }
      const p = a.value; if (p.length < VaultQR.MIN_PASSWORD || p.length > VaultQR.MAX_PASSWORD) return say(`From ${VaultQR.MIN_PASSWORD} to ${VaultQR.MAX_PASSWORD} characters.`, `Da ${VaultQR.MIN_PASSWORD} a ${VaultQR.MAX_PASSWORD} caratteri.`); if (VaultQR.strength(p) < 2) return say('This password is too easy to guess.', 'Questa password è troppo facile da indovinare.'); if (p !== c.value) return say('The two passwords are different.', 'Le due password sono diverse.');
      b.disabled = true; say('Encrypting…', 'Cifratura in corso…');
      try { const code = await VaultQR.sealAway(it.data, p, $('d-lv').value), was = it.data; if (dlg.open) dlg.close(); const now = byId(it.id); if (!now || now.data !== was) return toast('The code changed meanwhile: try again.', 'Nel frattempo il codice è cambiato: riprova.', true); now.data = VaultQR.link(code); now.values = null; now.type = 'text'; past.length = future.length = 0; inspect(); draw(); commit(); toast('Encrypted and checked: it opens with your password.', 'Cifrato e controllato: si apre con la tua password.'); } catch { b.disabled = false; say('Encryption failed. Reload the page and try again.', 'Cifratura non riuscita. Ricarica la pagina e riprova.'); }
    });
    $('d-p').oninput = () => { $('d-meter').dataset.level = VaultQR.strength($('d-p').value); };
  }
  function listDlg() {
    ask('Codes from a list', 'Codici da un elenco', `<p class="hint">${B('One per line. To put a name under the code write: name ; content', 'Uno per riga. Per mettere un nome sotto il codice scrivi: nome ; contenuto')}</p><textarea class="field mono" id="d-text" rows="7" autofocus placeholder="${T('Table 1', 'Tavolo 1')} ; https://example.com/1"></textarea><span class="label-text">${B('Look', 'Grafica')}</span>${lookPick()}<label class="nf"><span>${B('Width of each code (mm)', 'Larghezza di ogni codice (mm)')}</span><input class="field" id="d-w" type="number" min="10" max="1000" value="${Math.round(unit() * 0.2)}"></label>${err}<div class="dlg__foot"><button type="button" class="btn btn--primary" data-main>${ic('plus')}${B('Put them on the board', 'Mettili sulla tavola')}</button></div>`, (d) => {
      if (d.l) return pickLook(d); const l = QRContent.lines($('d-text').value, 501), W = Math.min(1000, Math.max(10, Number($('d-w').value) || 40)); if (!l.length) return say('Write at least one line.', 'Scrivi almeno una riga.'); if (l.length > 500) return say('At most 500 at a time.', 'Al massimo 500 per volta.'); const long = l.findIndex((x) => QRContent.bytes(x.data) > QRContent.CAPACITY.L); if (long >= 0) return say(`Line ${long + 1} is too long.`, `La riga ${long + 1} è troppo lunga.`);
      const base = pg(), w0 = base.w, m = w0 ? Math.min(12, w0 * 0.06) : 0, g = Math.max(3, W * 0.12); if (w0 && W > w0 - 2 * m) return say('Wider than the sheet.', 'Più largo del foglio.');
      const D = look(lastLook), items = l.map((x) => Q.item(qrOf(x.data, x.name ? Object.assign({}, D, { frame: D.frame === 'none' || D.frame === 'line' ? 'pill' : D.frame, frameText: x.name.slice(0, 40) }) : D, W))), cols = w0 ? Math.max(1, Math.floor((w0 - 2 * m + g) / (W + g))) : Math.ceil(Math.sqrt(l.length)), old = Q.around(base.items.map(box));
      let page = base, x = 0, y = old ? old.y + old.h + g : m, row = 0, ids = [], first = pi; const fresh = [], here = []; if (w0 && old && y + W > base.h - m) page = null; const x0 = w0 ? (w0 - cols * (W + g) + g) / 2 : old ? old.x : 0;
      items.forEach((i) => { const h = H(i); if (x === cols) { x = 0; y += row + g; row = 0; } if (!page || page.items.length + (page === base ? here.length : 0) >= Q.MAX.items || (w0 && y + h > page.h - m && (y > m || x))) { page = Q.page(Object.assign({}, base, { id: '', name: '', items: [], links: [] })); fresh.push(page); if (!ids.length) first = P.pages.length; x = 0; y = m; row = 0; } i.x = r3(x0 + x * (W + g)); i.y = r3(y); row = Math.max(row, h); (page === base ? here : page.items).push(i); ids.push(i.id); x++; });
      if (P.pages.length + fresh.length > Q.MAX.pages) return say(`They would need ${fresh.length} more sheets and a board has at most ${Q.MAX.pages}: make the codes smaller or add fewer.`, `Servirebbero altri ${fresh.length} fogli e una tavola ne ha al massimo ${Q.MAX.pages}: fai i codici più piccoli o mettine meno.`);
      dlg.close(); base.items.push(...here); P.pages.push(...fresh);
      goTab(first); choose(ids.filter(byId)); fit(); commit(); toast(`${items.length} codes added.`, `${items.length} codici aggiunti.`);
    });
  }
  function sheetDlg() { ask('New sheet', 'Nuovo foglio', `<div class="pres">${PRE.map(([k, en, it]) => { const s = Q.SIZES[k] || (k === 'free' ? [150, 100] : [160, 110]), m = Math.max(...s); return `<button type="button" data-k="${k}"><i style="width:${54 * s[0] / m}px;height:${54 * s[1] / m}px" class="${k === 'map' ? 'dash' : ''}"></i><span>${B(en, it)}</span></button>`; }).join('')}</div>`, (d) => { if (!d.k) return; if (P.pages.length >= Q.MAX.pages) return toast(`At most ${Q.MAX.pages} sheets.`, `Al massimo ${Q.MAX.pages} fogli.`, true); dlg.close(); P.pages.splice(pi + 1, 0, Q.page({ preset: d.k })); goTab(pi + 1); commit(); }, true); }

  // ---- projects ----
  function starter(kind) {
    const p = (o) => Q.project({ app: 'qr-art-board', name: '', pages: [].concat(o) }), q = (id, d, l, x, y, w, t) => Object.assign(qrOf(d, look(l), w), { id, x, y }, t ? { design: Object.assign(look(l), { frameText: t }) } : {}), n = (id, x, y, w, h, text, o) => Object.assign({ t: 'shape', id, x, y, w, h, text, size: 5 }, o), tx = (text, x, y, w, size, o) => Object.assign({ t: 'text', text, x, y, w, size }, o);
    if (kind === 'map') return p({ preset: 'map', name: T('Map', 'Mappa'), waves: { on: true, gap: 8, op: 26 }, items: [n('start', 0, 42, 56, 24, T('Start here', 'Si parte da qui'), { fill: '#1f5eff', stroke: null, color: '#ffffff', kind: 'round' }), q('a', DEMO + '#1', 'studio', 96, 0, 46), q('b', DEMO + '#2', 'terracotta', 96, 70, 46), n('c', 190, 18, 50, 22, T('First clue', 'Primo indizio')), q('d', DEMO + '#3', 'confetti', 190, 62, 50)], links: [{ a: 'start', b: 'a', label: T('left', 'a sinistra') }, { a: 'start', b: 'b', label: T('right', 'a destra') }, { a: 'a', b: 'c' }, { a: 'c', b: 'd', dash: true }, { a: 'b', b: 'd' }] });
    if (kind === 'card') return p([{ preset: 'card', name: T('Front', 'Fronte'), items: [tx(T('Name Surname', 'Nome Cognome'), 7, 14, 42, 5.4, { bold: true }), tx(T('What you do', 'Cosa fai'), 7, 23, 42, 3.2, { color: '#566074' }), tx('www.example.com\n+39 000 000 0000', 7, 37, 42, 2.9), q('a', DEMO, 'ink', 52, 13, 27)] }, { preset: 'card', name: T('Back', 'Retro'), bg: '#10254d', waves: { on: true, color: '#7ea6ff', op: 55, gap: 14 }, items: [q('b', DEMO, 'studio', 28, 13, 29)] }]);
    if (kind === 'sign') return p({ preset: 'a5', name: T('Sign', 'Cartello'), bg: '#fbf6ee', items: [tx(T('Look at the menu', 'Guarda il menu'), 14, 20, 120, 13, { align: 'center', font: 'serif', color: '#5b2a17' }), q('a', DEMO, 'terracotta', 29, 52, 90), tx(T('Point your phone camera at the code', 'Inquadra il codice con il telefono'), 14, 176, 120, 5.5, { align: 'center', color: '#5b2a17' })] });
    if (kind === 'labels') { const items = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) items.push(q('', DEMO + '#' + (r * 4 + c + 1), 'menu', 13 + c * 47, 13 + r * 55, 42, `${T('No.', 'N.')} ${r * 4 + c + 1}`)); return p({ preset: 'a4', name: T('Labels', 'Etichette'), items }); }
    return p({ preset: 'a4' });
  }
  const STARTS = [['blank', 'Blank sheet', 'Foglio vuoto', 'file'], ['map', 'Map with nodes', 'Mappa a nodi', 'diagram-project'], ['card', 'Business card', 'Biglietto da visita', 'address-card'], ['sign', 'Table sign', 'Cartello da tavolo', 'utensils'], ['labels', 'Sheet of labels', 'Foglio di etichette', 'table-cells']];
  async function projects() {
    let list = []; try { await settle(); list = await QRStore.all(); } catch { /* storage blocked */ }
    const mini = (o) => { try { const p = Q.project(o).pages[0], s = Q.sheet(p, im); return s ? QRArt.toSVG(s) : ''; } catch { return ''; } };
    ask('Projects', 'Progetti', `<span class="label-text">${B('Start a new one', 'Iniziane uno nuovo')}</span><div class="starts">${STARTS.map(([k, en, it, i]) => `<button type="button" data-start="${k}">${ic(i)}<span>${B(en, it)}</span></button>`).join('')}</div>
      <span class="label-text">${B('Yours, in this browser', 'I tuoi, in questo browser')}</span><div class="projs">${list.map((o) => `<div class="${o.id === P.id ? 'is-now' : ''}"><button type="button" data-open="${o.id}"><i>${mini(o)}</i><span><b>${esc(name(o.name))}</b><small>${new Date(o.updated).toLocaleString(lang() === 'it' ? 'it-IT' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · ${o.pages.length} ${o.pages.length === 1 ? T('sheet', 'foglio') : T('sheets', 'fogli')}</small></span></button><button type="button" class="x" data-copy="${o.id}" ${A('title', 'Duplicate', 'Duplica')} ${A('aria-label', 'Duplicate', 'Duplica')}>${ic('clone')}</button><button type="button" class="x" data-del="${o.id}" ${A('title', 'Delete', 'Elimina')} ${A('aria-label', 'Delete', 'Elimina')}>${ic('trash')}</button></div>`).join('')}</div>
      <div class="dlg__foot"><label class="btn">${ic('folder-open')}${B('Open a file', 'Apri un file')}<input type="file" id="d-file" accept=".qrboard,application/json"></label><button type="button" class="btn" data-file>${ic('file-arrow-down')}${B('Save this board as a file', 'Salva questa tavola in un file')}</button></div><p class="hint">${B('Clearing the data of this browser also deletes the boards: keep a file of the important ones.', 'Se cancelli i dati di questo browser spariscono anche le tavole: di quelle importanti tieni un file.')}</p>`, async (d) => {
      try {
        if (d.start) { await load(starter(d.start)); saveSoon(); dlg.close(); } else if (d.open) { const o = await QRStore.get(d.open); if (o.id !== P.id) await load(o); localStorage.setItem('qr-art-board-last', o.id); dlg.close(); } else if (d.copy) { const o = await QRStore.get(d.copy); o.id = Q.uid(); o.name = name(o.name) + T(' (copy)', ' (copia)'); o.updated = Date.now(); await QRStore.put(o, null); projects(); } else if (d.del) { const o = list.find((x) => x.id === d.del); if (!confirm(T(`Delete "${name(o.name)}"? It cannot be undone.`, `Eliminare "${name(o.name)}"? Non si può annullare.`))) return; clearTimeout(saveTimer); saveTimer = 0; await saving; await QRStore.del(d.del); if (d.del === P.id) { const rest = list.filter((x) => x.id !== d.del); P = null; if (rest.length) await load(rest[0]); else { await load(starter('blank')); } } projects(); } else if (d.file != null) exportFile();
      } catch { toast('It did not work: the project is damaged or the browser blocked it.', 'Non ha funzionato: il progetto è rovinato o il browser lo ha bloccato.', true); }
    }, true);
    $('d-file').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { if (f.size > 8e7) throw new Error('size'); const o = JSON.parse(await f.text()); Q.project(o); o.id = Q.uid(); o.updated = 0; await load(o); known = null; saveSoon(); dlg.close(); toast('Board opened.', 'Tavola aperta.'); } catch { toast('This is not a board of QR Art Studio.', 'Questa non è una tavola di QR Art Studio.', true); } };
  }
  const fileName = () => (P.name || T('board', 'tavola')).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').slice(0, 60);
  function exportFile() { QRExport.save(new Blob([JSON.stringify(pack())], { type: 'application/json' }), fileName() + '.qrboard'); }

  // ---- files ----
  let ex = { k: 'pdf', dpi: 300 };
  function exportDlg() {
    const s = Q.sheet(pg(), im), K = { '8k': 8192, '16k': 16384 }, px = (d) => (!s ? 0 : K[d] ? Math.floor(K[d] * Math.min(1, s.w / s.h)) : Math.round(s.w / 25.4 * d)), top = s ? 16384 * Math.min(1, s.w / s.h) : 0, high = (d) => Math.round(px(d) * (s ? s.h / s.w : 1)), codes = P.pages.reduce((n, p) => n + p.items.filter((i) => i.t === 'qr').length, 0);
    ask('Export', 'Esporta', `<div class="segs segs--col">${[['pdf', 'print', `PDF, all the sheets (${P.pages.length})`, `PDF, tutti i fogli (${P.pages.length})`, 'Real size, sharp at any distance', 'Misure vere, nitido a ogni grandezza'], ['pdf1', 'file', 'PDF, this sheet', 'PDF, solo questo foglio'], ['png', 'image', 'PNG picture of this sheet', 'Immagine PNG di questo foglio'], ['svg', 'shapes', 'SVG of this sheet', 'SVG di questo foglio', 'For graphics software', 'Per i programmi di grafica'], ['zip', 'layer-group', `Every code on its own (${codes})`, `Ogni codice da solo (${codes})`, 'A ZIP with a PNG and an SVG for each', 'Uno ZIP con PNG e SVG di ognuno'], ['file', 'floppy-disk', 'Project file', 'File del progetto', 'To open it again here or on another device', 'Per riaprirla qui o su un altro dispositivo']].map(([k, i, en, it, a, b]) => `<button type="button" data-k="${k}" aria-pressed="${ex.k === k}">${ic(i)}<span>${B(en, it)}${a ? `<small>${B(a, b)}</small>` : ''}</span></button>`).join('')}</div>
      <label class="nf" id="d-res" ${ex.k === 'png' ? '' : 'hidden'}><span>${B('Resolution', 'Risoluzione')}</span><select class="field" id="d-dpi">${[96, 150, 300, 600, 1200].filter((d) => px(d) <= top || d === 96).map((d) => `<option value="${d}" ${d === ex.dpi ? 'selected' : ''}>${d} dpi · ${px(d)} × ${high(d)} px</option>`).join('')}${s ? Object.keys(K).map((d) => `<option value="${d}" ${d === ex.dpi ? 'selected' : ''}>${d.toUpperCase()} · ${px(d)} × ${high(d)} px</option>`).join('') : ''}</select></label>${err}<div class="dlg__foot"><button type="button" class="btn btn--primary" data-main>${ic('download')}${B('Download', 'Scarica')}</button></div>`, async (d, b) => {
      if (d.k) { ex.k = d.k; dlg.querySelectorAll('[data-k]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.k === ex.k))); $('d-res').hidden = ex.k !== 'png'; return; }
      ex.dpi = K[$('d-dpi').value] ? $('d-dpi').value : Number($('d-dpi').value) || 96; if (ex.k === 'file') { exportFile(); return dlg.close(); } b.disabled = true; say('Creating the file…', 'Sto creando il file…'); await new Promise((r) => setTimeout(r, 30));
      try {
        const n = fileName();
        if (ex.k === 'pdf' || ex.k === 'pdf1') { const l = (ex.k === 'pdf' ? P.pages : [pg()]).map((p) => Q.sheet(p, im)).filter(Boolean); if (!l.length) throw new Error('empty'); QRExport.save(await QRPdf.many(l.map((x) => ({ scene: x, w: x.w, h: x.h }))), n + '.pdf'); } else if (ex.k === 'zip') {
          const files = []; let i = 0; for (const p of P.pages) for (const it of p.items) if (it.t === 'qr') { const c = Q.code(it, im); if (!c.ok) continue; const f = `${String(++i).padStart(3, '0')}-${(it.data.includes('#VQR1.') ? 'vault' : it.design.frame !== 'none' && it.design.frameText || label(it)).replace(/[^\w\u00c0-\u024f-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'qr'}`; for (const t of ['png', 'svg']) files.push({ name: `${f}.${t}`, data: new Uint8Array(await (await QRExport.image(c, t, 1200)).arrayBuffer()) }); } if (!i) throw new Error('empty'); QRExport.save(QRExport.zip(files), n + '.zip');
        } else { if (!s) throw new Error('empty'); QRExport.save(await QRExport.image(s, ex.k, Math.max(1, px(ex.dpi))), `${n}.${ex.k}`); }
        if (dlg.open) dlg.close(); toast('File downloaded.', 'File scaricato.');
      } catch (e) { b.disabled = false; if (e.message === 'empty') say('There is nothing to export yet.', 'Non c’è ancora niente da esportare.'); else say('This device cannot create such a large picture: lower the resolution or choose PDF.', 'Questo dispositivo non riesce a creare un’immagine così grande: abbassa la risoluzione o scegli PDF.'); }
    });
  }
  async function checkDlg() {
    const list = P.pages.flatMap((p, i) => Q.problems(p, im).map((x) => Object.assign(x, { page: i }))); if (!list.length) return toast('Add a QR code first.', 'Aggiungi prima un QR code.', true);
    const W = { long: () => ['Too much content', 'Troppo contenuto'], small: (b) => [`Too small: make it at least ${b.need} mm wide`, `Troppo piccolo: fallo largo almeno ${b.need} mm`], out: () => ['It goes off the sheet', 'Esce dal foglio'], over: () => ['Something may be covering it', 'Qualcosa potrebbe coprirlo'], read: (b) => [`Hard to read: ${b.score} out of 5`, `Si legge a fatica: ${b.score} su 5`] };
    const row = (x, i) => `<button type="button" data-go="${i}" class="${x.bad.length ? 'n' : x.done ? 'y' : ''}">${ic(x.bad.length ? 'triangle-exclamation' : x.done ? 'circle-check' : 'ellipsis')}<span><b>${esc(label(x.item))}</b><small>${esc(sheetName(P.pages[x.page], x.page))} · ${x.mm.toFixed(2)} mm${x.bad.map((b) => ' · ' + B(...W[b.k](b))).join('')}${x.done && !x.bad.length ? ' · ' + B('ready to print', 'pronto per la stampa') : ''}</small></span></button>`;
    ask('Print check', 'Controllo di stampa', `<p class="hint">${B('Every code is read back small, blurred, tilted and in poor light, and its real size on paper is checked. Then try one with a phone.', 'Ogni codice viene riletto piccolo, sfocato, inclinato e con poca luce, e si controlla la misura vera sulla carta. Poi provane uno col telefono.')}</p><p id="c-sum" class="hint"></p><div class="checks" id="checks">${list.map(row).join('')}</div>`, (d) => { if (d.go == null) return; const x = list[d.go]; dlg.close(); if (x.page !== pi) goTab(x.page); choose([x.item.id]); const b = box(x.item); fit({ x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w * 2, h: b.h * 2 }); }, true);
    const memo = new Map();
    for (let i = 0; i < list.length && dlg.open && $('checks'); i++) {
      const x = list[i], k = x.item.data + JSON.stringify(x.item.design); if (x.scene.ok) { try { if (!memo.has(k)) memo.set(k, (await QRCheck.run(x.scene, x.item.data)).score); if (memo.get(k) < 4) x.bad.push({ k: 'read', score: memo.get(k) }); x.done = true; } catch { /* no result: the row stays neutral */ } }
      if (!$('checks')) return; $('checks').children[i].outerHTML = row(x, i); const n = list.filter((y) => y.bad.length).length; $('c-sum').innerHTML = B(`Checked ${i + 1} of ${list.length} · ${n} to fix`, `Controllati ${i + 1} di ${list.length} · ${n} da sistemare`);
    }
  }
  function helpDlg() { const r = (k, en, it) => `<div><kbd>${k}</kbd><span>${B(en, it)}</span></div>`; ask('Mouse and keyboard', 'Mouse e tastiera', `<div class="keys">${r(T('Drag', 'Trascina'), 'Move an item, with the left or the right button', 'Sposta un elemento, col tasto sinistro o destro')}${r(T('Right button', 'Tasto destro'), 'On an empty place: drag to move the view, click for the menu', 'Su un punto vuoto: trascina per spostare la vista, clicca per il menu')}${r(T('Right button', 'Tasto destro'), 'On a sheet name at the bottom: rename, duplicate, move, delete', 'Sul nome di un foglio in basso: cambia nome, duplica, sposta, elimina')}${r(T('Wheel', 'Rotella'), 'Zoom', 'Zoom')}${r(T('Alt + drag', 'Alt + trascina'), 'Make a copy', 'Crea una copia')}${r(T('Ctrl while dragging', 'Ctrl mentre trascini'), 'Move freely, without snapping', 'Sposta senza agganci')}${r('Shift', 'Select several; keep the proportions; rotate by 15°', 'Seleziona più elementi; mantiene le proporzioni; ruota di 15°')}${r('V H L', 'Select, move the view, connect', 'Seleziona, sposta la vista, collega')}${r('Q N T', 'QR code, node, text', 'QR code, nodo, testo')}${r(T('Arrows', 'Frecce'), 'Move by 1 mm, with Shift by 10', 'Sposta di 1 mm, con Shift di 10')}${r('Ctrl Z / Y', 'Undo, redo', 'Annulla, ripeti')}${r('Ctrl C / V / D', 'Copy, paste, duplicate', 'Copia, incolla, duplica')}${r('0', 'See the whole sheet', 'Vedi tutto il foglio')}</div><p class="hint">${B('You can also paste a link or drop a picture on the board. ', 'Puoi anche incollare un link o trascinare un’immagine sulla tavola. ')}<a href="/guide/#board">${B('Read the guide', 'Leggi la guida')}</a></p>`); }

  let picAt = null;
  function renameSheet() {
    ask('Rename the sheet', 'Cambia nome al foglio', `<div class="f"><label for="d-name">${B('Name', 'Nome')}</label><input class="field" id="d-name" maxlength="60" autocomplete="off" autofocus value="${esc(pg().name)}" placeholder="${esc(sheetName({ name: '' }, pi))}"></div><div class="dlg__foot"><button type="button" class="btn btn--primary" data-main>${ic('check')}${B('Save', 'Salva')}</button></div>`, () => { pg().name = $('d-name').value.trim(); dlg.close(); tabs(); inspect(); commit(); }); $('d-name').select();
  }
  function moveDlg() {
    const list = chosen().filter((i) => !i.lock); if (!list.length) return toast('It is locked: unlock it first.', 'È bloccato: sbloccalo prima.', true);
    ask('Move to another sheet', 'Sposta in un altro foglio', `<div class="layers">${P.pages.map((p, i) => (i === pi ? '' : `<button type="button" data-to="${i}">${ic('file')}<span>${esc(sheetName(p, i))}</span></button>`)).join('')}</div>${err}`, (d) => {
      if (d.to == null) return; const from = pg(), to = P.pages[d.to], ids = new Set(list.map((i) => i.id)); if (to.items.length + list.length > Q.MAX.items) return say(`At most ${Q.MAX.items} items per sheet.`, `Al massimo ${Q.MAX.items} elementi per foglio.`);
      const go = from.links.filter((l) => ids.has(l.a) && ids.has(l.b)), fresh = new Map(), there = new Set(to.items.map((i) => i.id)); from.items = from.items.filter((i) => !ids.has(i.id)); from.links = from.links.filter((l) => !ids.has(l.a) && !ids.has(l.b));
      list.forEach((i) => { const n = there.has(i.id) ? Q.uid() : i.id; fresh.set(i.id, n); i.id = n; }); to.items.push(...list); dlg.close(); goTab(Number(d.to)); to.links.push(...lines(go.map((l) => Object.assign(l, { a: fresh.get(l.a), b: fresh.get(l.b) })))); choose(list.map((i) => i.id)); commit();
    });
  }
  const broken = () => toast('It did not work on this device.', 'Su questo dispositivo non ha funzionato.', true);
  const DO = {
    edit: () => edit(chosen()[0]), cut() { copy(); remove(); }, 'move-to': moveDlg, srename: renameSheet, rename() { $('name').focus(); $('name').select(); }, 'save-file': () => exportFile(), 'link-label'() { if (narrow.matches) document.body.classList.add('insp-on'); const i = $('insp').querySelector('[data-l="label"]'); if (i) i.focus(); },
    async 'new-file'() { try { await settle(); await load(starter('blank')); saveSoon(); toast('New board. The one before is in Projects.', 'Nuova tavola. Quella di prima è in Progetti.'); } catch { broken(); } },
    async png1() { const it = chosen()[0], c = it && it.t === 'qr' && Q.code(it, im); if (!c || !c.ok) return broken(); try { QRExport.save(await QRExport.image(c, 'png', 2048), fileName() + '.png'); toast('File downloaded.', 'File scaricato.'); } catch { broken(); } },
    shand() { const s = Q.sheet(pg(), im); if (!s) return toast('There is nothing to export yet.', 'Non c’è ancora niente da esportare.', true); if (window.VSBridge) VSBridge.menu(null, async () => new File([await QRPdf.many([{ scene: s, w: s.w, h: s.h }])], fileName() + '.pdf', { type: 'application/pdf' }), { like: { name: fileName() + '.pdf', type: 'application/pdf' } }); }, // to another program of the family
    async sexport() { const s = Q.sheet(pg(), im); if (!s) return toast('There is nothing to export yet.', 'Non c’è ancora niente da esportare.', true); try { QRExport.save(await QRPdf.many([{ scene: s, w: s.w, h: s.h }]), fileName() + '.pdf'); toast('File downloaded.', 'File scaricato.'); } catch { broken(); } },
    sempty() { pg().items = []; pg().links = []; choose([]); commit(); toast('Sheet emptied: Undo brings everything back.', 'Foglio svuotato: con Annulla torna tutto.'); },
    'add-qr': (p) => newQr(p), 'add-node'(p) { if (full()) return; const n = node(p || undefined); pg().items.push(n); choose([n.id]); commit(); edit(n); }, 'add-text'(p) { const i = add({ t: 'text', text: T('Your text', 'Il tuo testo'), w: r3(unit() * 0.4), size: r3(unit() * 0.035) }, p); edit(i); }, 'add-image'(p) { picAt = p || null; $('pic').click(); }, 'add-list': listDlg,
    'new-sheet': sheetDlg, projects, export: exportDlg, check: checkDlg, help: helpDlg, fit: () => fit(), all: () => choose(pg().items.map((i) => i.id)), 'zoom-in': () => zoom(1.25), 'zoom-out': () => zoom(0.8), undo, redo, copy: () => { copy(); toast('Copied.', 'Copiato.'); }, paste: (p) => paste(p), dup() { duplicate(); commit(); }, del: remove,
    front: () => order('front'), back: () => order('back'), up: () => order('up'), down: () => order('down'), lock() { const l = chosen(), on = !l.every((i) => i.lock); l.forEach((i) => { i.lock = on; }); inspect(); draw(); commit(); }, studio: () => toStudio(chosen()[0]), seal: sealDlg,
    flip() { const k = theLink(); [k.a, k.b] = [k.b, k.a]; draw(); commit(); }, tidy: () => tidy(), same() { const l = chosen(), w = l[0].w; l.forEach((i) => { if (i.lock) return; if (i.h != null) i.h = r3(i.h * w / i.w); i.w = w; }); inspect(); draw(); commit(); }, chain() { const l = chosen(); l.slice(1).forEach((b, i) => connect(l[i], b)); draw(); commit(); }, fill: () => fill(Math.min(100, Math.max(0, Number($('gap').value) || 0))),
    sdup() { if (P.pages.length >= Q.MAX.pages) return; const c = Q.page(JSON.parse(JSON.stringify(pg()))); c.id = Q.uid(); c.name = c.name ? (c.name + T(' (copy)', ' (copia)')).slice(0, 60) : ''; P.pages.splice(pi + 1, 0, c); goTab(pi + 1); commit(); }, sleft() { const l = P.pages; [l[pi - 1], l[pi]] = [l[pi], l[pi - 1]]; pi--; tabs(); inspect(); commit(); }, sright() { const l = P.pages; [l[pi + 1], l[pi]] = [l[pi], l[pi + 1]]; pi++; tabs(); inspect(); commit(); }, sdel() { P.pages.splice(pi, 1); goTab(Math.max(0, pi - 1)); commit(); toast('Sheet deleted: Undo brings it back.', 'Foglio eliminato: con Annulla torna.'); },
    snap() { const b = $('snap'), on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); toast(...(on ? ['Snapping on.', 'Agganci attivi.'] : ['Snapping off.', 'Agganci spenti.'])); }, insp: () => document.body.classList.toggle('insp-on'),
  };
  document.querySelectorAll('.bd [data-do]').forEach((b) => { if (!b.closest('#insp, #tabs')) b.addEventListener('click', () => { if (!P) return; commit(); DO[b.dataset.do](); }); });
  document.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
  $('pic').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) picture(f, picAt || undefined); picAt = null; };
  $('name').oninput = () => { P.name = $('name').value; later(); };
  svg.addEventListener('dragover', (e) => e.preventDefault());
  svg.addEventListener('drop', (e) => { e.preventDefault(); const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/')), t = e.dataTransfer.getData('text/plain').trim(), p = at(e); if (f) picture(f, p); else if (t && QRContent.bytes(t) <= QRContent.CAPACITY.L) add(qrOf(asContent(t), look(lastLook), r3(unit() * 0.24)), p); });

  // ---- keyboard ----
  const typing = (e) => dlg.open || (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !/^(range|color|checkbox)$/.test(e.target.type));
  document.addEventListener('copy', (e) => { if (typing(e) || !sel.size || String(getSelection())) return; e.clipboardData.setData('text/plain', copy()); e.preventDefault(); });
  document.addEventListener('cut', (e) => { if (typing(e) || !sel.size) return; e.clipboardData.setData('text/plain', copy()); e.preventDefault(); remove(); });
  document.addEventListener('paste', (e) => { if (!P || typing(e)) return; const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')), t = e.clipboardData.getData('text/plain').trim(); e.preventDefault(); if (f) return picture(f); if (/^QR Art Studio: \d+$/.test(t)) return paste(); if (!t) return; if (QRContent.bytes(t) > QRContent.CAPACITY.L) return toast('Too long for one QR code.', 'Troppo lungo per un QR code.', true); add(qrOf(asContent(t), look(lastLook), r3(unit() * 0.24))); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (drag) { if (drag.copy && drag.moved) { cancel(); restore(past[past.length - 1]); return; } if (drag.list) drag.list.forEach(([i, x, y]) => { i.x = x; i.y = y; }); else if (drag.was) Object.assign(drag.it, drag.was); cancel(); } else if (!$('menu').hidden) closeMenu(); else if (!dlg.open) { document.body.classList.remove('insp-on'); if (typing(e)) e.target.blur(); else { choose([]); setTool('select'); } } return; }
    if (!P || typing(e)) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, go = (f) => { e.preventDefault(); f(); };
    if (e.target.tagName === 'BUTTON' && (k === ' ' || k === 'enter')) return; if (k === ' ') { e.preventDefault(); space = true; svg.classList.add('is-hand'); return; }
    if (c) { if (k === 'z') go(e.shiftKey ? redo : undo); else if (k === 'y') go(redo); else if (k === 'd') go(DO.dup); else if (k === 'a') go(DO.all); else if (k === 's') go(() => settle(true)); else if (k === '=' || k === '+') go(DO['zoom-in']); else if (k === '-') go(DO['zoom-out']); else if (k === '0') go(DO.fit); return; }
    if (e.altKey) return; const mv = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (mv && sel.size) return go(() => { chosen().forEach((i) => { if (!i.lock) { i.x = r3(i.x + mv[0] * (e.shiftKey ? 10 : 1)); i.y = r3(i.y + mv[1] * (e.shiftKey ? 10 : 1)); } }); const l = chosen(); if (l.length === 1) ['x', 'y'].forEach((n) => { const f = $('insp').querySelector(`[data-p="${n}"]`); if (f) f.value = r3(l[0][n]); }); draw(); later(); });
    if (k === 'delete' || k === 'backspace') go(remove); else if (k === 'v') setTool('select'); else if (k === 'h') setTool('hand'); else if (k === 'l') setTool('link'); else if (k === 'q') go(() => newQr()); else if (k === 'n') go(DO['add-node']); else if (k === 't') go(DO['add-text']); else if (k === '0') fit(); else if (k === '+' || k === '=') zoom(1.25); else if (k === '-') zoom(0.8); else if (k === '?') helpDlg(); else if (k === '[') order('down'); else if (k === ']') order('up'); else if (k === 'enter' && sel.size === 1) go(() => edit(chosen()[0]));
  });
  document.addEventListener('keyup', (e) => { if (e.key === ' ') { space = false; svg.classList.remove('is-hand'); } });
  addEventListener('blur', () => { space = false; svg.classList.remove('is-hand'); }); addEventListener('visibilitychange', () => { if (document.hidden && P && (saveTimer || timer)) { commit(); save(); } }); addEventListener('pagehide', () => { if (P && saveTimer) save(); });
  document.addEventListener('vs:lang', () => { if (P) { if (dlg.open) dlg.close(); tabs(); inspect(); draw(); } }); new ResizeObserver(draw).observe(svg);

  // ---- start: the last board, plus a code arriving from the studio ----
  (async () => {
    setTool('select'); let last = null, got = null, was = ''; try { was = sessionStorage.getItem('qr-art-board-sheet') || ''; } catch { /* storage blocked */ } const q = new URLSearchParams(location.search); if (location.search) history.replaceState(null, '', location.pathname);
    try { const id = localStorage.getItem('qr-art-board-last'); last = id ? await QRStore.get(id) : (await QRStore.all())[0]; if (q.has('add')) got = await QRStore.take('add'); if (got && got.edit) last = await QRStore.get(got.edit.project) || last; } catch { canStore = false; }
    try { await load(last || starter(got || q.has('blank') ? 'blank' : 'map')); } catch { await load(starter('blank')); }
    const sheetWas = P.pages.findIndex((p) => P.id + '|' + p.id === was); if (sheetWas > 0) { goTab(sheetWas); past.length = 0; past.push(snap()); }
    if (canStore) state(last ? 'Saved in this browser' : 'Not changed yet', last ? 'Salvata in questo browser' : 'Non ancora modificata'); else state('Not saved: export the project', 'Non salvata: esporta il progetto', true);
    if (!got) return; const ids = {};
    for (const k of ['logo', 'bg']) if (got[k]) try { const f = await QRExport.fromData(got[k], k === 'logo' ? 600 : 1400, k === 'bg'); if (f) { ids[k] = Q.uid(); IM.set(ids[k], f); } } catch { /* the code stays without its picture */ }
    const o = Object.assign({ t: 'qr', data: got.data, type: got.type, values: got.values, design: got.design, w: r3(unit() * 0.28) }, ids), i = got.edit && P.pages.findIndex((p) => p.id === got.edit.page), old = i >= 0 && got.edit && P.pages[i].items.find((x) => x.id === got.edit.item);
    if (old) { if (i !== pi) goTab(i); const n = Q.item(Object.assign({}, old, o, { w: old.w, logo: ids.logo || null, bg: ids.bg || null })); Object.assign(old, n); choose([old.id]); commit(); toast('Code updated on the board.', 'Codice aggiornato sulla tavola.'); } else { const it = Q.item(o); if (it) { add(o, pg().items.length ? undefined : pg().w ? [pg().w / 2, pg().h / 2] : [0, 0]); if (!pg().w) fit(); toast('Code added to the board: drag it where you want.', 'Codice aggiunto alla tavola: trascinalo dove vuoi.'); } }
  })();
})();
