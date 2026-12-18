import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const component = readFileSync("components/RecordingPreflight.tsx", "utf8");
const actions = readFileSync("app/(app)/practice/actions.ts", "utf8");
describe("A1 preflight wiring (static regression, not browser proof)", () => {
  it("does not upload test audio or reserve allowance", () => {
    expect(component).not.toContain("fetch(");
    expect(component).not.toContain("createPilotSession(");
    expect(component).toContain("getUserMedia");
    expect(component).toContain("Replay microphone test");
    expect(component).toContain('name="micPreflight"');
  });
  it("guards the start action before reservation", () => {
    const start = actions.slice(actions.indexOf("export async function startSession"), actions.indexOf("export async function saveAnswer"));
    expect(start.indexOf('formData.get("micPreflight")')).toBeLessThan(start.indexOf("createPilotSession"));
    expect(start).toContain("RECORDING_CONSENT_VERSION");
  });
});
