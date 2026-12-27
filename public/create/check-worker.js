// Reads the finished QR code back with a real decoder (jsQR) under several conditions, off the main thread.
importScripts('/vendor/jsQR.js');
onmessage = (e) => {
  const { id, tests, data } = e.data;
  const passed = tests.map((t) => {
    try { const r = jsQR(new Uint8ClampedArray(t.buf), t.w, t.h, { inversionAttempts: 'attemptBoth' }); return Boolean(r) && (r.data === data || new TextDecoder().decode(new Uint8Array(r.binaryData)) === data); }
    catch { return false; }
  });
  postMessage({ id, passed });
};
