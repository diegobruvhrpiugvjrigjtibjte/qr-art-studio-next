// QR Art Studio: files made on the device (images, PDF, ZIP). Nothing is sent anywhere.
(function (root) {
  'use strict';
  const enc = new TextEncoder();
  const blobOf = (cv, type, q) => new Promise((res, rej) => cv.toBlob((b) => (b && b.type === type ? res(b) : rej(new Error('format'))), type, q));

  function save(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function image(scene, format, px, flat) {
    if (format === 'svg') return new Blob([root.QRArt.toSVG(scene, { width: 1000 })], { type: 'image/svg+xml' });
    if (format === 'jpg') return blobOf(root.QRArt.toCanvas(scene, px, flat || '#ffffff'), 'image/jpeg', 0.95);
    return blobOf(root.QRArt.toCanvas(scene, px), format === 'webp' ? 'image/webp' : 'image/png', 0.95);
  }

  // ---- PDF: pages with lossless pictures placed in millimetres ----
  async function pixels(cv) {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, rgb = new Uint8Array(cv.width * cv.height * 3);
    for (let i = 0, j = 0; i < d.length; i += 4) { rgb[j++] = d[i]; rgb[j++] = d[i + 1]; rgb[j++] = d[i + 2]; }
    return new Uint8Array(await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  }
  // pages: [{ w, h, items: [{ image: index, x, y, w, h }] }] in mm from the top left; images: [{ w, h, data }]
  function pdf(pages, images) {
    const parts = [], at = []; let len = 0;
    const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, head, stream) => { at[n] = len; put(`${n} 0 obj\n`); if (stream) { put(`<<${head}/Length ${stream.length}>>\nstream\n`); put(stream); put('\nendstream'); } else put(`<<${head}>>`); put('\nendobj\n'); };
    const k = 72 / 25.4, F = (v) => (v * k).toFixed(3), img = (i) => 3 + i, page = (i) => 3 + images.length + i * 2;
    put('%PDF-1.4\n%\u00e2\u00e3\n');
    obj(1, '/Type/Catalog/Pages 2 0 R');
    obj(2, `/Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => page(i) + ' 0 R').join(' ')}]`);
    images.forEach((im, i) => obj(img(i), `/Type/XObject/Subtype/Image/Width ${im.w}/Height ${im.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/FlateDecode`, im.data));
    pages.forEach((p, i) => {
      const used = [...new Set(p.items.map((it) => it.image))];
      obj(page(i), `/Type/Page/Parent 2 0 R/MediaBox[0 0 ${F(p.w)} ${F(p.h)}]/Resources<</XObject<<${used.map((n) => `/I${n} ${img(n)} 0 R`).join('')}>>>>/Contents ${page(i) + 1} 0 R`);
      obj(page(i) + 1, '', enc.encode(p.items.map((it) => `q ${F(it.w)} 0 0 ${F(it.h)} ${F(it.x)} ${F(p.h - it.y - it.h)} cm /I${it.image} Do Q`).join('\n')));
    });
    const total = 3 + images.length + pages.length * 2, xref = len;
    put(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let n = 1; n < total; n++) put(String(at[n]).padStart(10, '0') + ' 00000 n \n');
    put(`trailer\n<</Size ${total}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  async function pdfOne(scene, cm) {
    const cv = root.QRArt.toCanvas(scene, Math.min(3200, Math.max(1200, Math.round(cm / 2.54 * 400))), '#ffffff'), w = cm * 10, h = w * scene.h / scene.w;
    return pdf([{ w, h, items: [{ image: 0, x: 0, y: 0, w, h }] }], [{ w: cv.width, h: cv.height, data: await pixels(cv) }]);
  }
  // A4 sheets with `cols` codes per row
  async function pdfSheet(scenes, cols, tick) {
    const images = [], pages = [], M = 12, G = 7, W = (210 - 2 * M - G * (cols - 1)) / cols;
    let x = 0, y = M, page = null, rowH = 0;
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i], h = W * s.h / s.w;
      if (x === cols) { x = 0; y += rowH + G; rowH = 0; }
      if (!page || y + h > 297 - M) { if (page) { x = 0; } page = { w: 210, h: 297, items: [] }; pages.push(page); y = M; rowH = 0; }
      const cv = root.QRArt.toCanvas(s, Math.round(W / 25.4 * 300), '#ffffff');
      images.push({ w: cv.width, h: cv.height, data: await pixels(cv) });
      page.items.push({ image: i, x: M + x * (W + G), y, w: W, h }); rowH = Math.max(rowH, h); x++;
      if (tick) await tick(i + 1);
    }
    return pdf(pages, images);
  }

  // ---- ZIP without compression (pictures are already compressed) ----
  let table = null;
  function crc32(b) {
    if (!table) { table = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } }
    let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0;
  }
  function zip(files) {
    const now = new Date(), time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const out = [], dir = []; let at = 0, dirLen = 0;
    for (const file of files) {
      const name = enc.encode(file.name), crc = crc32(file.data), n = file.data.length;
      const head = (sig, size, central) => {
        const v = new DataView(new ArrayBuffer(size)); let o = 0; const w16 = (x) => { v.setUint16(o, x, true); o += 2; }, w32 = (x) => { v.setUint32(o, x >>> 0, true); o += 4; };
        w32(sig); if (central) w16(20); w16(20); w16(0x0800); w16(0); w16(time); w16(date); w32(crc); w32(n); w32(n); w16(name.length); w16(0);
        if (central) { w16(0); w16(0); w16(0); w32(0); w32(at); }
        return new Uint8Array(v.buffer);
      };
      const c = head(0x02014b50, 46, true), l = head(0x04034b50, 30, false);
      out.push(l, name, file.data); dir.push(c, name); at += 30 + name.length + n; dirLen += 46 + name.length;
    }
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dirLen, true); e.setUint32(16, at, true);
    return new Blob([...out, ...dir, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }

  root.QRExport = { save, image, pdfOne, pdfSheet, zip, crc32 };
}(globalThis));
