import type { Editor } from "../core/editor";
import type { DocumentState } from "../core/raster";

export const defaults = {
  dark: false,
  rulers: false,
  thumbnails: true,
  recovery: true,
  recent: true,
};
export function preferences() {
  const prefs = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem("bpaint-interface") || "{}");
    for (const key of Object.keys(prefs) as (keyof typeof prefs)[])
      if (typeof saved[key] === "boolean") prefs[key] = saved[key];
  } catch {}
  return prefs;
}

export type Backup = {
  id: string;
  name: string;
  time: number;
  state: DocumentState;
};
let connection: Promise<IDBDatabase> | undefined;
async function access<T>(
  name: "recent" | "backups",
  operation: (store: IDBObjectStore) => IDBRequest<T>,
  mode: IDBTransactionMode = "readwrite",
) {
  const db = await (connection ??= new Promise<IDBDatabase>(
    (resolve, reject) => {
      const request = indexedDB.open("bpaint-library", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("recent");
        request.result.createObjectStore("backups", { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    },
  ));
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(name, mode);
    const req = operation(tx.objectStore(name));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
export const library = {
  recent: () => access<File[]>("recent", (s) => s.getAll(), "readonly"),
  clear: () => access("recent", (s) => s.clear()),
  remember: (file: File) =>
    access("recent", (s) => {
      const keys = s.getAllKeys();
      keys.onsuccess = () => {
        const old = keys.result.filter((k) => (k as string[])[1] === file.name);
        for (const key of old) s.delete(key);
        const remaining = keys.result.filter((k) => !old.includes(k));
        for (const key of remaining.slice(0, -7)) s.delete(key);
        s.put(file, [Date.now(), file.name]);
      };
      return keys;
    }),
  backups: () => access<Backup[]>("backups", (s) => s.getAll(), "readonly"),
  remove: (id: string) => access("backups", (s) => s.delete(id)),
};

export class Recovery {
  private versions = new Map<Editor, number>();
  private ids = new WeakMap<Editor, string>();
  track(doc: Editor, id: string) {
    this.ids.set(doc, id);
    this.versions.set(doc, doc.state.version);
  }
  sync(docs: Editor[], report: (error: unknown) => void) {
    for (const doc of this.versions.keys()) {
      if (docs.includes(doc) && doc.dirty) continue;
      this.versions.delete(doc);
      library.remove(this.ids.get(doc)!).catch(report);
    }
    for (const doc of docs) {
      if (!doc.dirty || this.versions.get(doc) === doc.state.version) continue;
      const id =
        this.ids.get(doc) ??
        crypto.getRandomValues(new Uint32Array(4)).join("-");
      const version = doc.state.version;
      this.track(doc, id);
      const { width, height, layers, activeLayerId } = doc.state;
      const backup: Backup = {
        id,
        time: Date.now(),
        name: doc.name,
        state: { width, height, layers, activeLayerId, selection: null },
      };
      access("backups", (s) => s.put(backup)).catch((error) => {
        if (this.versions.get(doc) === version) this.versions.set(doc, -1);
        report(error);
      });
    }
  }
}
