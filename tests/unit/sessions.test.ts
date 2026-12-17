import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EntitlementService } from "@/lib/entitlements/service";
import { InMemoryEntitlementRepository } from "@/lib/entitlements/in-memory";
import { InsufficientAllowanceError } from "@/lib/entitlements/errors";
import type { Grant } from "@/lib/entitlements/types";
import { InMemorySessionRepository } from "@/lib/sessions/in-memory";
import {
  PILOT_QUESTION_SLUGS,
  resolvePilotQuestions,
} from "@/lib/sessions/questions";
import { SessionService } from "@/lib/sessions/service";
import { canTransition } from "@/lib/sessions/state";
import {
  AnswerConflictError,
  IncompleteSessionError,
  InvalidSessionTransitionError,
  QuestionSeedError,
  SessionNotFoundError,
  type QuestionVersion,
} from "@/lib/sessions/types";

const OWNER = "user-1";
const NOW = new Date("2026-12-17T12:00:00Z");

function seededQuestions(): QuestionVersion[] {
  return PILOT_QUESTION_SLUGS.map((slug, i) => ({
    id: `q-${i + 1}`,
    slug,
    version: 1,
    promptEn: `Question ${i + 1}?`,
    category: "general",
    isActive: true,
  }));
}

function pilotGrant(ownerId = OWNER): Grant {
  return {
    id: `grant-${ownerId}`,
    ownerId,
    planId: "pilot_free",
    source: "pilot",
    status: "active",
    sessionAllowance: 1,
    features: {
      entire_features: true,
      summary_feedback: true,
      human_feedback: false,
    },
    startsAt: new Date("2026-12-17T00:00:00Z"),
    expiresAt: null,
    createdAt: new Date("2026-12-17T00:00:00Z"),
  };
}

function setup(options: { grant?: boolean; questions?: QuestionVersion[] } = {}) {
  const sessionRepo = new InMemorySessionRepository(
    options.questions ?? seededQuestions(),
  );
  const entitlementRepo = new InMemoryEntitlementRepository(
    options.grant === false ? [] : [pilotGrant()],
  );
  const entitlements = new EntitlementService(entitlementRepo);
  const service = new SessionService(sessionRepo, entitlements);
  return { service, sessionRepo, entitlementRepo, entitlements };
}

async function answerAll(
  service: SessionService,
  sessionId: string,
  answerIds: string[],
) {
  for (const [i, answerId] of answerIds.entries()) {
    await service.saveAnswer(OWNER, sessionId, answerId, `Answer ${i + 1}`, NOW);
  }
}

describe("question seed/version contract", () => {
  it("seed.sql seeds exactly the 8 contract slugs in order", () => {
    const seed = readFileSync("supabase/seed.sql", "utf8");
    const slugs = [...seed.matchAll(/\('([a-z-]+)', 1,/g)].map((m) => m[1]);
    expect(slugs).toEqual([...PILOT_QUESTION_SLUGS]);
  });

  it("resolves highest active version per slug, in contract order", () => {
    const rows = seededQuestions().reverse();
    rows.push({ ...rows[0], id: "q-newer", version: 2 });
    rows.push({ ...rows[1], id: "q-inactive-newer", version: 3, isActive: false });
    const resolved = resolvePilotQuestions(rows);
    expect(resolved.map((q) => q.slug)).toEqual([...PILOT_QUESTION_SLUGS]);
    expect(resolved[7].id).toBe("q-newer");
    expect(resolved[6].version).toBe(1);
  });

  it("throws when a slug has no active seeded question", () => {
    const rows = seededQuestions().slice(0, 7);
    expect(() => resolvePilotQuestions(rows)).toThrow(QuestionSeedError);
  });
});

describe("session state machine", () => {
  it("allows only valid transitions", () => {
    expect(canTransition("in_progress", "submitted")).toBe(true);
    expect(canTransition("in_progress", "abandoned")).toBe(true);
    expect(canTransition("submitted", "abandoned")).toBe(false);
    expect(canTransition("abandoned", "in_progress")).toBe(false);
    expect(canTransition("completed", "submitted")).toBe(false);
  });
});

describe("create pilot session", () => {
  it("creates one session with 8 snapshotted questions and reserves allowance", async () => {
    const { service, entitlements } = setup();
    const { detail, created } = await service.createPilotSession(OWNER, "k1", NOW);
    expect(created).toBe(true);
    expect(detail.session.status).toBe("in_progress");
    expect(detail.session.questionCount).toBe(8);
    expect(detail.answers).toHaveLength(8);
    expect(detail.answers.map((a) => a.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(detail.questions.map((q) => q.slug)).toEqual([...PILOT_QUESTION_SLUGS]);
    const effective = await entitlements.getEffective(OWNER, NOW);
    expect(effective.remaining).toBe(0);
    expect(effective.consumed).toBe(1);
  });

  it("is idempotent per key (double-click) and resumes active session for new keys", async () => {
    const { service, entitlements } = setup();
    const first = await service.createPilotSession(OWNER, "k1", NOW);
    const again = await service.createPilotSession(OWNER, "k1", NOW);
    const otherKey = await service.createPilotSession(OWNER, "k2", NOW);
    expect(again.created).toBe(false);
    expect(again.detail.session.id).toBe(first.detail.session.id);
    expect(otherKey.created).toBe(false);
    expect(otherKey.detail.session.id).toBe(first.detail.session.id);
    expect((await entitlements.getEffective(OWNER, NOW)).consumed).toBe(1);
  });

  it("fails without consuming or leaving an orphan when seed is incomplete", async () => {
    const { service, sessionRepo, entitlements } = setup({
      questions: seededQuestions().slice(0, 7),
    });
    await expect(service.createPilotSession(OWNER, "k1", NOW)).rejects.toThrow(
      QuestionSeedError,
    );
    expect(await sessionRepo.listSessions(OWNER, 5)).toHaveLength(0);
    expect((await entitlements.getEffective(OWNER, NOW)).remaining).toBe(1);
  });

  it("fails with upgrade block and no orphan when allowance is used", async () => {
    const { service, sessionRepo } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    await answerAll(service, detail.session.id, detail.answers.map((a) => a.id));
    await service.completeSession(OWNER, detail.session.id, NOW);
    await expect(service.createPilotSession(OWNER, "k2", NOW)).rejects.toThrow(
      InsufficientAllowanceError,
    );
    const sessions = await sessionRepo.listSessions(OWNER, 5);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].status).toBe("submitted");
  });

  it("does not leak sessions across owners", async () => {
    const { service } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    await expect(
      service.getSessionDetail("user-2", detail.session.id),
    ).rejects.toThrow(SessionNotFoundError);
    expect(await service.listRecentSessions("user-2")).toHaveLength(0);
  });
});

describe("answer, complete, abandon", () => {
  it("saves answers as revisions and tracks progress", async () => {
    const { service } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    const first = detail.answers[0];
    await service.saveAnswer(OWNER, detail.session.id, first.id, "Draft", NOW);
    const saved = await service.saveAnswer(
      OWNER, detail.session.id, first.id, "Better draft", NOW,
    );
    expect(saved.body).toBe("Better draft");
    expect(saved.revisionCount).toBe(2);
    const reloaded = await service.getSessionDetail(OWNER, detail.session.id);
    expect(reloaded.answeredCount).toBe(1);
    expect(reloaded.answers[0].body).toBe("Better draft");
  });

  it("complete requires all 8 answers, then settles the allowance", async () => {
    const { service, entitlementRepo } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    await expect(
      service.completeSession(OWNER, detail.session.id, NOW),
    ).rejects.toThrow(IncompleteSessionError);
    await answerAll(service, detail.session.id, detail.answers.map((a) => a.id));
    const done = await service.completeSession(OWNER, detail.session.id, NOW);
    expect(done.status).toBe("submitted");
    expect(done.submittedAt).toEqual(NOW);
    const reservations = await entitlementRepo.listReservations(OWNER);
    expect(reservations).toHaveLength(1);
    expect(reservations[0].status).toBe("settled");
    await expect(
      service.completeSession(OWNER, detail.session.id, NOW),
    ).rejects.toThrow(InvalidSessionTransitionError);
    await expect(
      service.saveAnswer(OWNER, detail.session.id, detail.answers[0].id, "late", NOW),
    ).rejects.toThrow(InvalidSessionTransitionError);
  });

  it("abandon releases the allowance and the pilot can start again", async () => {
    const { service, entitlements } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    const abandoned = await service.abandonSession(OWNER, detail.session.id, NOW);
    expect(abandoned.status).toBe("abandoned");
    expect((await entitlements.getEffective(OWNER, NOW)).remaining).toBe(1);
    // Same stale form key after abandon must not trap the user.
    const retry = await service.createPilotSession(OWNER, "k1", NOW);
    expect(retry.created).toBe(true);
    expect(retry.detail.session.id).not.toBe(detail.session.id);
    await expect(
      service.abandonSession(OWNER, detail.session.id, NOW),
    ).rejects.toThrow(InvalidSessionTransitionError);
  });
});

describe("pilot state", () => {
  it("reports available → in_progress → used", async () => {
    const { service } = setup();
    expect(await service.getPilotState(OWNER)).toEqual({
      kind: "available", remaining: 1,
    });
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    await service.saveAnswer(OWNER, detail.session.id, detail.answers[0].id, "A", NOW);
    const inProgress = await service.getPilotState(OWNER);
    expect(inProgress.kind).toBe("in_progress");
    if (inProgress.kind === "in_progress") {
      expect(inProgress.answeredCount).toBe(1);
      expect(inProgress.session.id).toBe(detail.session.id);
    }
    await answerAll(service, detail.session.id, detail.answers.map((a) => a.id));
    await service.completeSession(OWNER, detail.session.id, NOW);
    const used = await service.getPilotState(OWNER);
    expect(used.kind).toBe("used");
    if (used.kind === "used") expect(used.session?.status).toBe("submitted");
  });

  it("reports no_grant when no pilot grant was issued", async () => {
    const { service } = setup({ grant: false });
    expect(await service.getPilotState(OWNER)).toEqual({ kind: "no_grant" });
  });
});

describe("autosave revisions and conflicts (B06)", () => {
  it("each settled save with changed content appends one revision", async () => {
    const { service } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    const first = detail.answers[0];
    const one = await service.saveAnswer(
      OWNER, detail.session.id, first.id, "Draft", NOW, 0,
    );
    expect(one.revisionCount).toBe(1);
    const two = await service.saveAnswer(
      OWNER, detail.session.id, first.id, "Draft, improved", NOW, 1,
    );
    expect(two.revisionCount).toBe(2);
    const reloaded = await service.getSessionDetail(OWNER, detail.session.id);
    expect(reloaded.answers[0].body).toBe("Draft, improved");
    expect(reloaded.answers[0].revisionCount).toBe(2);
  });

  it("saving an unchanged body appends no duplicate revision", async () => {
    const { service } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    const first = detail.answers[0];
    await service.saveAnswer(OWNER, detail.session.id, first.id, "Same", NOW, 0);
    const again = await service.saveAnswer(
      OWNER, detail.session.id, first.id, "Same", NOW, 1,
    );
    expect(again.revisionCount).toBe(1);
  });

  it("a stale-tab save conflicts instead of clobbering the newer revision", async () => {
    const { service } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    const first = detail.answers[0];
    await service.saveAnswer(
      OWNER, detail.session.id, first.id, "Tab A version", NOW, 0,
    );
    const stale = service.saveAnswer(
      OWNER, detail.session.id, first.id, "Tab B stale version", NOW, 0,
    );
    await expect(stale).rejects.toThrow(AnswerConflictError);
    await expect(stale).rejects.toMatchObject({
      latestBody: "Tab A version",
      revisionCount: 1,
    });
    const reloaded = await service.getSessionDetail(OWNER, detail.session.id);
    expect(reloaded.answers[0].body).toBe("Tab A version");
    expect(reloaded.answers[0].revisionCount).toBe(1);
  });

  it("retrying a save whose response was lost is idempotent", async () => {
    const { service } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    const first = detail.answers[0];
    await service.saveAnswer(OWNER, detail.session.id, first.id, "Saved", NOW, 0);
    // Same body, stale base (client never saw the success response).
    const retry = await service.saveAnswer(
      OWNER, detail.session.id, first.id, "Saved", NOW, 0,
    );
    expect(retry.revisionCount).toBe(1);
    expect(retry.body).toBe("Saved");
  });

  it("autosave cannot write another owner's answer", async () => {
    const { service } = setup();
    const { detail } = await service.createPilotSession(OWNER, "k1", NOW);
    await expect(
      service.saveAnswer(
        "user-2", detail.session.id, detail.answers[0].id, "hijack", NOW, 0,
      ),
    ).rejects.toThrow(SessionNotFoundError);
  });
});
