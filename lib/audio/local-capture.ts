export interface CaptureDraft {
  attemptId: string; sessionId: string; answerId: string; mime: string;
  chunks: Blob[]; elapsedMs: number; remainingMs: number; stopped: boolean;
  expiresAt: number;
}
const DB = "matchatelier-audio-v1";
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("captures", { keyPath: "attemptId" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
/** Resolve only after transaction commit, never merely after request success. */
async function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("captures", mode);
      const request = run(tx.objectStore("captures"));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error("Local recording transaction aborted"));
    });
  } finally { db.close(); }
}
export async function putCapture(draft: CaptureDraft) {
  await transaction("readwrite", store => store.put(draft));
}
export async function removeCapture(id: string) {
  await transaction("readwrite", store => store.delete(id));
}
export async function loadCaptures(sessionId: string): Promise<CaptureDraft[]> {
  const all = await transaction<CaptureDraft[]>("readonly", store => store.getAll());
  const now = Date.now();
  for (const item of all) if (item.expiresAt <= now) await removeCapture(item.attemptId);
  return all.filter(item => item.sessionId === sessionId && item.expiresAt > now);
}
/** Web Locks are origin-wide and released by the browser on tab termination.
 * Unsupported browsers fail closed rather than using racy localStorage leases.
 */
export async function claimRecordingTab(sessionId: string): Promise<() => void> {
  if (!navigator.locks) throw new Error("This browser cannot safely recover recordings across tabs. Use a supported desktop browser.");
  return new Promise((resolve, reject) => {
    void navigator.locks.request("audio-session:" + sessionId, { ifAvailable: true }, async lock => {
      if (!lock) { reject(new Error("Another tab owns this recording. Return to that tab or close it before recovery.")); return; }
      await new Promise<void>(release => resolve(release));
    }).catch(reject);
  });
}
