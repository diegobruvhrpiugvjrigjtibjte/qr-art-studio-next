// QR Art Studio: board projects, kept in this browser (IndexedDB) and never sent anywhere.
// "inbox" passes one code between the studio and the board; it is deleted as soon as it is read.
(function (root) {
  'use strict';
  let db = null;
  const done = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
  function open() {
    if (db) return db;
    db = new Promise((res, rej) => {
      const r = indexedDB.open('qr-art-studio', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('inbox'); };
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; res(r.result); }; r.onerror = () => { db = null; rej(r.error); }; r.onblocked = () => rej(new Error('blocked'));
    });
    return db;
  }
  const store = async (name, mode) => (await open()).transaction(name, mode).objectStore(name);
  const all = async () => (await done((await store('projects', 'readonly')).getAll())).sort((a, b) => b.updated - a.updated);
  const get = async (id) => done((await store('projects', 'readonly')).get(id));
  const del = async (id) => done((await store('projects', 'readwrite')).delete(id));
  // Refuses to overwrite a copy saved meanwhile by another tab: known = the "updated" this tab last saw.
  async function put(project, known) {
    const t = (await open()).transaction('projects', 'readwrite'), s = t.objectStore('projects');
    return new Promise((res, rej) => {
      let clash = false; const g = s.get(project.id);
      g.onsuccess = () => { if (g.result && known != null && g.result.updated !== known) clash = true; else s.put(project); };
      t.oncomplete = () => res(!clash); t.onerror = t.onabort = () => rej(t.error || new Error('storage'));
    });
  }
  const send = async (name, value) => done((await store('inbox', 'readwrite')).put(value, name));
  async function take(name) { const s = await store('inbox', 'readwrite'), v = await done(s.get(name)); await done((await store('inbox', 'readwrite')).delete(name)); return v; }
  root.QRStore = { all, get, put, del, send, take };
}(globalThis));
