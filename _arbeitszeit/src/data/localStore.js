// Speicher-Backend: IndexedDB im Browser (offline, nur auf diesem Gerät).
import { openDB } from 'idb';

let dbp = null;
function db() {
  if (!dbp) {
    dbp = openDB('riedel-arbeitszeit', 1, {
      upgrade(d) {
        const s = d.createObjectStore('entries', { keyPath: 'id' });
        s.createIndex('date', 'date');
        d.createObjectStore('sites', { keyPath: 'id' });
        d.createObjectStore('meta');
      },
    });
  }
  return dbp;
}

export const localStore = {
  async listEntries() { return (await db()).getAll('entries'); },
  async putEntry(e) { await (await db()).put('entries', e); },
  async listSites() { return (await db()).getAll('sites'); },
  async putSite(s) { await (await db()).put('sites', s); },
  async getSettings() { return (await db()).get('meta', 'settings'); },
  async putSettings(s) { await (await db()).put('meta', s, 'settings'); },
  async replaceAll({ entries, sites, settings }) {
    const d = await db();
    const tx = d.transaction(['entries', 'sites', 'meta'], 'readwrite');
    await tx.objectStore('entries').clear();
    await tx.objectStore('sites').clear();
    for (const e of entries) await tx.objectStore('entries').put(e);
    for (const s of sites) await tx.objectStore('sites').put(s);
    await tx.objectStore('meta').put(settings, 'settings');
    await tx.done;
  },
};
