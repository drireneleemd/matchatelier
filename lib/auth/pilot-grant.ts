/** Pilot grant issuance (B03): exactly one grant, source='pilot',
 * session_allowance=1, entire features, human feedback locked.
 * Idempotent: re-running for the same owner returns the existing grant. */
import { PILOT_SESSION_LIMIT } from "@/lib/pilot";

export interface PilotGrantRow {
  id: string; owner_id: string; plan_id: string; source: string;
  status: string; session_allowance: number;
  features: Record<string, unknown>;
}
export interface PilotGrantRepository {
  findPilotGrant(ownerId: string): Promise<PilotGrantRow | null>;
  insertPilotGrant(row: Omit<PilotGrantRow, "id">): Promise<PilotGrantRow>;
}
export const PILOT_GRANT_FEATURES = {
  entire_features: true, summary_feedback: true, human_feedback: false,
} as const;

export async function ensurePilotGrant(
  repo: PilotGrantRepository, ownerId: string,
): Promise<{ grant: PilotGrantRow; created: boolean }> {
  const existing = await repo.findPilotGrant(ownerId);
  if (existing) return { grant: existing, created: false };
  try {
    const grant = await repo.insertPilotGrant({
      owner_id: ownerId, plan_id: "pilot_free", source: "pilot",
      status: "active", session_allowance: PILOT_SESSION_LIMIT,
      features: { ...PILOT_GRANT_FEATURES },
    });
    return { grant, created: true };
  } catch (err) {
    // Unique partial index (migration 20261217000004) makes concurrent
    // issuance lose the race here; return the winner instead of failing.
    const winner = await repo.findPilotGrant(ownerId);
    if (winner) return { grant: winner, created: false };
    throw err;
  }
}

/** In-memory repo for unit tests. */
export class InMemoryPilotGrantRepository implements PilotGrantRepository {
  rows: PilotGrantRow[] = []; private seq = 0;
  async findPilotGrant(ownerId: string) {
    return this.rows.find((r) => r.owner_id === ownerId && r.source === "pilot") ?? null;
  }
  async insertPilotGrant(row: Omit<PilotGrantRow, "id">) {
    if (await this.findPilotGrant(row.owner_id))
      throw new Error("duplicate pilot grant");
    const created = { ...row, id: `grant-${++this.seq}` };
    this.rows.push(created); return created;
  }
}
