export interface RetentionRow { id: string; object_path: string }
export interface RetentionStore {
  expired(limit: number): Promise<RetentionRow[]>;
  remove(path: string): Promise<void>;
  markDeleted(id: string): Promise<void>;
  recordFailure(id: string): Promise<void>;
}
/** Storage removal precedes metadata settlement; failures remain eligible next run. */
export async function deleteExpiredAudio(store: RetentionStore, limit = 100) {
  let deleted = 0, failed = 0;
  for (const row of await store.expired(limit)) {
    try {
      await store.remove(row.object_path);
      await store.markDeleted(row.id);
      deleted++;
    } catch {
      failed++;
      await store.recordFailure(row.id);
    }
  }
  return { deleted, failed };
}
