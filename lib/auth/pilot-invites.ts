/** Invite-only pilot gating (CEO 2026-12-17): pilot testers are
 * selected via survey (form caps at 10) and added to pilot_invites.
 * The pilot grant (session + AI spend) is issued only to invited
 * emails, unless PILOT_OPEN=true. Public signup stays open. */

export type PilotInviteStatus = "invited" | "claimed" | "revoked";
export interface PilotInviteRow {
  id: string; email: string; status: PilotInviteStatus;
  claimed_by: string | null;
}
export interface PilotInviteRepository {
  findInviteByEmail(email: string): Promise<PilotInviteRow | null>;
  /** invited -> claimed for owner; returns updated row or null if the
   * row was no longer claimable (race/revoked/claimed by another). */
  claimInvite(id: string, ownerId: string): Promise<PilotInviteRow | null>;
}
export type PilotAccess =
  | { allowed: true; via: "invite" | "open" }
  | { allowed: false; reason: "not_invited" | "revoked" | "claimed_by_other" };

export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const pilotOpenFromEnv = (v: string | undefined) =>
  v?.trim().toLowerCase() === "true";

export async function evaluatePilotAccess(
  repo: PilotInviteRepository,
  args: { email: string | null | undefined; ownerId: string; pilotOpen: boolean },
): Promise<PilotAccess> {
  if (args.pilotOpen) return { allowed: true, via: "open" };
  const email = args.email ? normalizeEmail(args.email) : "";
  if (!email) return { allowed: false, reason: "not_invited" };
  const invite = await repo.findInviteByEmail(email);
  if (!invite) return { allowed: false, reason: "not_invited" };
  if (invite.status === "revoked") return { allowed: false, reason: "revoked" };
  if (invite.status === "claimed")
    return invite.claimed_by === args.ownerId
      ? { allowed: true, via: "invite" }
      : { allowed: false, reason: "claimed_by_other" };
  const claimed = await repo.claimInvite(invite.id, args.ownerId);
  if (claimed?.claimed_by === args.ownerId)
    return { allowed: true, via: "invite" };
  // Lost a race: re-read to classify honestly.
  const after = await repo.findInviteByEmail(email);
  if (after?.status === "claimed" && after.claimed_by === args.ownerId)
    return { allowed: true, via: "invite" };
  if (after?.status === "revoked") return { allowed: false, reason: "revoked" };
  return { allowed: false, reason: "claimed_by_other" };
}

export class InMemoryPilotInviteRepository implements PilotInviteRepository {
  rows: PilotInviteRow[] = []; private seq = 0;
  add(email: string, status: PilotInviteStatus = "invited", claimedBy: string | null = null) {
    const row = { id: `invite-${++this.seq}`, email: normalizeEmail(email), status, claimed_by: claimedBy };
    this.rows.push(row); return row;
  }
  async findInviteByEmail(email: string) {
    return this.rows.find((r) => r.email === normalizeEmail(email)) ?? null;
  }
  async claimInvite(id: string, ownerId: string) {
    const row = this.rows.find((r) => r.id === id);
    if (!row || row.status !== "invited") return null;
    row.status = "claimed"; row.claimed_by = ownerId; return row;
  }
}
