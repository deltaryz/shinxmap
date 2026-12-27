/* hands save files from the front page to a map page of the same site. They wait in this browser's own storage and are deleted when read. */
(() => {
'use strict';
const FLAG = 'shinxmap.v1.pass', KEEP = 120000;              // an older hand-over was abandoned
const open = () => new Promise((ok, no) => { const r = indexedDB.open('shinxmap', 1); r.onupgradeneeded = () => r.result.createObjectStore('pass'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
const run = (db, f) => new Promise((ok, no) => { const t = db.transaction('pass', 'readwrite'), q = f(t.objectStore('pass')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); });
const flag = v => { try { v === null ? sessionStorage.removeItem(FLAG) : sessionStorage.setItem(FLAG, v); return true; } catch (e) { return false; } };
window.shinxPass = {
  waiting() { try { return sessionStorage.getItem(FLAG) !== null; } catch (e) { return false; } },
  async give(files) {
    const l = []; for (const f of files.slice(0, 20)) l.push({name: f.name, d: f.size > 16 << 20 ? new ArrayBuffer(0) : await f.arrayBuffer(), size: f.size});
    const db = await open(); await run(db, s => s.put({at: Date.now(), l}, 'files')); db.close(); if (!flag('1')) throw new Error('storage');
  },
  busy: false,                                              // taken, but not on the screen yet: no reload now (pwa.js)
  async take() {
    flag(null); this.busy = true; setTimeout(() => { this.busy = false; }, 1e4);
    try {
      const db = await open(), v = await run(db, s => { const q = s.get('files'); s.delete('files'); return q; }); db.close();
      if (!v || Date.now() - v.at > KEEP) return [];
      return v.l.map(f => ({name: f.name, size: f.size, arrayBuffer: async () => f.d}));
    } catch (e) { return []; }
  }
};
})();
