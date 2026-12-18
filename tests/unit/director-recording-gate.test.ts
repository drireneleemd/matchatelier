import { describe,it,expect } from "vitest";
import { directorRecordingConfigured,recordingEnabledForUser } from "@/lib/audio/recording-gate";
const director="11111111-1111-4111-8111-111111111111";
describe("account-scoped recording gate",()=>{
 it("defaults closed and rejects broad/malformed configuration",()=>{
  for(const env of [{},{DIRECTOR_RECORDING_SMOKE_ENABLED:"true"},{DIRECTOR_RECORDING_SMOKE_ENABLED:"true",DIRECTOR_RECORDING_SMOKE_USER_ID:"*"}]){
   expect(directorRecordingConfigured(env)).toBe(false);
   expect(recordingEnabledForUser(director,env)).toBe(false);
  }
 });
 it("enables only the exact authenticated account",()=>{
  const env={DIRECTOR_RECORDING_SMOKE_ENABLED:"true",DIRECTOR_RECORDING_SMOKE_USER_ID:director};
  expect(recordingEnabledForUser(director,env)).toBe(true);
  expect(recordingEnabledForUser("22222222-2222-4222-8222-222222222222",env)).toBe(false);
  expect(recordingEnabledForUser("",env)).toBe(false);
  expect(recordingEnabledForUser(director,{...env,DIRECTOR_RECORDING_SMOKE_ENABLED:"false"})).toBe(false);
 });
});
