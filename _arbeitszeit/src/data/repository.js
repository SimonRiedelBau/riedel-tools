// Datenzugriffsschicht. Die App spricht ausschließlich mit diesem Modul.
//
// Ein „Store“ (Speicher-Backend) muss diese Funktionen anbieten:
//   listEntries()            → alle Einträge inkl. gelöschter (deleted: true, für späteren Sync)
//   putEntry(entry)          → speichern (anlegen oder ersetzen)
//   listSites() / putSite(site)
//   getSettings() / putSettings(settings)
//   replaceAll({entries, sites, settings})
//
// Heute: IndexedDB (localStore.js). Für Supabase später einen zweiten Store mit denselben
// Funktionen bauen (z. B. supabaseStore.js) oder einen Sync-Store, der lokal schreibt und
// im Hintergrund Einträge mit updatedAt > letzter Sync hochlädt. Alle Datensätze haben dafür
// eine UUID, updatedAt und werden beim Löschen nur als deleted markiert.
import { localStore } from './localStore.js';
import { DEFAULT_SETTINGS } from '../lib/calc.js';

let store = localStore;
const listeners = new Set();

export function useStore(s) { store = s; emit(); }
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { for (const fn of listeners) fn(); }

export const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  }));

export const repo = {
  async entries() { return (await store.listEntries()).filter((e) => !e.deleted); },
  async saveEntry(entry) {
    const now = Date.now();
    const e = { note: '', siteId: null, start: null, end: null, breakMin: null, ...entry };
    if (!e.id) { e.id = uuid(); e.createdAt = now; }
    e.updatedAt = now;
    await store.putEntry(e);
    emit();
    return e;
  },
  /** Viele Einträge auf einmal (z. B. Testdaten) – nur eine Änderungsmeldung */
  async saveEntries(list) {
    const now = Date.now();
    for (const entry of list) {
      const e = { note: '', siteId: null, start: null, end: null, breakMin: null, ...entry, updatedAt: now };
      if (!e.id) { e.id = uuid(); e.createdAt = now; }
      await store.putEntry(e);
    }
    emit();
  },
  async deleteEntry(entry) {
    await store.putEntry({ ...entry, deleted: true, updatedAt: Date.now() });
    emit();
  },
  async deleteWhere(pred) {
    const all = await store.listEntries();
    for (const e of all) if (!e.deleted && pred(e)) await store.putEntry({ ...e, deleted: true, updatedAt: Date.now() });
    emit();
  },

  async sites() { return (await store.listSites()).filter((s) => !s.deleted).sort((a, b) => a.name.localeCompare(b.name, 'de')); },
  async saveSite(site) {
    const s = { active: true, ...site, updatedAt: Date.now() };
    if (!s.id) s.id = uuid();
    await store.putSite(s);
    emit();
    return s;
  },
  async deleteSite(site) { await store.putSite({ ...site, deleted: true, updatedAt: Date.now() }); emit(); },

  async settings() { return { ...DEFAULT_SETTINGS, ...((await store.getSettings()) || {}) }; },
  async saveSettings(patch) {
    const cur = await this.settings();
    const next = { ...cur, ...patch, updatedAt: Date.now() };
    await store.putSettings(next);
    emit();
    return next;
  },

  /** JSON-Sicherung (alle Daten inkl. gelöschter Datensätze) */
  async exportJSON() {
    return {
      app: 'riedel-arbeitszeit', version: 1, exportedAt: new Date().toISOString(),
      settings: await this.settings(),
      sites: await store.listSites(),
      entries: await store.listEntries(),
    };
  },
  async importJSON(data) {
    if (!data || data.app !== 'riedel-arbeitszeit' || !Array.isArray(data.entries)) {
      throw new Error('Keine gültige Sicherung der Arbeitszeit-App.');
    }
    await store.replaceAll({ entries: data.entries, sites: data.sites || [], settings: data.settings || {} });
    emit();
  },
};
