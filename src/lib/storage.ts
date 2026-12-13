import type { TranscriptItem } from "@/types";

/** Minimal IndexedDB wrapper for transcripts + their audio blobs. */
const DB_NAME = "open-stt-db";
const DB_VERSION = 1;
const STORE = "transcripts";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = run(transaction.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => db.close();
      })
  );
}

export async function saveTranscript(item: TranscriptItem): Promise<void> {
  await tx("readwrite", (s) => s.put(item) as unknown as IDBRequest<void>);
}

export async function listTranscripts(): Promise<TranscriptItem[]> {
  const all = await tx<TranscriptItem[]>("readonly", (s) => s.getAll() as IDBRequest<TranscriptItem[]>);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getTranscript(id: string): Promise<TranscriptItem | undefined> {
  return tx<TranscriptItem | undefined>("readonly", (s) => s.get(id) as IDBRequest<TranscriptItem | undefined>);
}

export async function deleteTranscript(id: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(id) as IDBRequest<void>);
}

export async function clearTranscripts(): Promise<void> {
  await tx("readwrite", (s) => s.clear() as IDBRequest<void>);
}

export async function estimateStorageBytes(): Promise<{ usage: number; quota: number }> {
  try {
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
    }
  } catch { /* ignore */ }
  return { usage: 0, quota: 0 };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(1)} ${units[i]}`;
}
