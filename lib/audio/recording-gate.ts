/** Server-only policy. Pass only the identity returned by authenticated getUser(). */
export function directorRecordingConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
 return env.DIRECTOR_RECORDING_SMOKE_ENABLED === "true" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(env.DIRECTOR_RECORDING_SMOKE_USER_ID ?? "");
}
export function recordingEnabledForUser(userId: string, env: NodeJS.ProcessEnv = process.env): boolean {
 return directorRecordingConfigured(env) && userId === env.DIRECTOR_RECORDING_SMOKE_USER_ID;
}
