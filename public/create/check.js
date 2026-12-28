// Readability check: the design is drawn as a phone would see it (sharp, small, blurred, tilted, dim) and decoded again.
(function (root) {
  'use strict';
  const NAMES = ['sharp', 'small', 'blur', 'tilt', 'dim'];
  function shots(scene) {
    const per = scene.unit / scene.w; // width of a module as a fraction of the picture
    return NAMES.map((name) => {
      const px = { sharp: 8, small: 4.2, blur: 6, tilt: 6, dim: 6 }[name];
      const w = Math.round(Math.min(1500, px / per)), h = Math.round(w * scene.h / scene.w);
      const pad = Math.round(w * 0.06), c = document.createElement('canvas');
      c.width = w + 2 * pad; c.height = h + 2 * pad;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
      if (name === 'blur') x.filter = `blur(${(px * 0.3).toFixed(1)}px)`;
      const src = root.QRArt.toCanvas(scene, w);
      if (name === 'tilt') { x.translate(c.width / 2, c.height / 2); x.transform(0.95, 0.16, -0.1, 0.88, 0, 0); x.translate(-c.width / 2, -c.height / 2); }
      x.drawImage(src, pad, pad);
      const im = x.getImageData(0, 0, c.width, c.height);
      if (name === 'dim') for (let i = 0, s = 7; i < im.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const n = 70 + ((s >> 16) % 25) - 12; for (let k = 0; k < 3; k++) im.data[i + k] = im.data[i + k] * 0.42 + n; }
      return { buf: im.data.buffer, w: c.width, h: c.height };
    });
  }
  let worker = null, seq = 0; const wait = new Map();
  function run(scene, data) {
    if (!worker) { worker = new Worker('/create/check-worker.js?v=4'); worker.onmessage = (e) => { const r = wait.get(e.data.id); wait.delete(e.data.id); if (r) r(e.data.passed); }; }
    const tests = shots(scene), id = ++seq;
    return new Promise((res, rej) => { wait.set(id, res); worker.onerror = rej; worker.postMessage({ id, tests, data }, tests.map((t) => t.buf)); })
      .then((passed) => ({ passed, score: passed.filter(Boolean).length, names: NAMES }));
  }
  root.QRCheck = { run, NAMES };
}(globalThis));
