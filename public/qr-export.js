// QR Art Studio: files made on the device (images and ZIP; PDF is in qr-pdf.js). Nothing is sent anywhere.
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

  // ---- pictures chosen by the person, made smaller and redrawn (this also drops their metadata) ----
  function loadPicture(file, max, jpeg) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const w0 = im.naturalWidth || 600, h0 = im.naturalHeight || 600, k = Math.min(1, max / Math.max(w0, h0)), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w0 * k)); cv.height = Math.max(1, Math.round(h0 * k));
        const x = cv.getContext('2d'); if (jpeg) { x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); } x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); res({ el: cv, w: cv.width, h: cv.height, src: cv.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.88) });
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
      im.src = url;
    });
  }
  const isPicture = (src) => typeof src === 'string' && src.length < 12e6 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src);
  function fromData(src, max, jpeg) {
    if (!isPicture(src)) return Promise.resolve(null);
    const at = src.indexOf(','), bin = atob(src.slice(at + 1)), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return loadPicture(new Blob([b], { type: src.slice(5, src.indexOf(';')) }), max, jpeg);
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

  root.QRExport = { save, image, loadPicture, fromData, isPicture, zip, crc32 };
}(globalThis));
