"use client";
import { useCoachingText } from "@/components/CoachingText";
import { useEffect, useRef, useState } from "react";
import { AUDIO_MIMES, RECORDING_CONSENT_COPY, RECORDING_CONSENT_LABEL, RECORDING_CONSENT_VERSION } from "@/lib/audio/contract";

/** Local-only mic test: no upload or allowance reservation until explicit Start. */
export function RecordingPreflight({ idempotencyKey, enabled, startSession, availableCredits = 6 }: {
  availableCredits?: number; idempotencyKey: string; enabled: boolean; startSession: (data: FormData) => Promise<void>;
}) {
  const t = useCoachingText();
  const [consent, setConsent] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [heard, setHeard] = useState(false);
  const [message, setMessage] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const preview = useRef("");
  const cancelled = useRef(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  function cleanup() {
    if (timeout.current) clearTimeout(timeout.current);
    stream.current?.getTracks().forEach(track => track.stop());
  }
  function reset() {
    cancelled.current = true;
    if (rec.current?.state === "recording") rec.current.stop();
    cleanup();
    if (preview.current) URL.revokeObjectURL(preview.current);
    preview.current = "";
    setUrl(""); setHeard(false); setRecording(false);
  }
  useEffect(() => () => {
    cancelled.current = true;
    if (rec.current?.state === "recording") rec.current.stop();
    cleanup();
    if (preview.current) URL.revokeObjectURL(preview.current);
  }, []);
  async function testMic() {
    if (!consent || busy) return;
    reset(); cancelled.current = false; setBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
        throw new Error("Unsupported recording browser.");
      const mime = AUDIO_MIMES.find(value => MediaRecorder.isTypeSupported(value));
      if (!mime) throw new Error("Unsupported audio format.");
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (cancelled.current) { cleanup(); return; }
      const recorder = new MediaRecorder(stream.current, { mimeType: mime });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        cleanup(); setRecording(false);
        if (cancelled.current) return;
        const blob = new Blob(chunks, { type: mime });
        if (!blob.size) { setMessage("No audio captured. Retry the microphone test."); return; }
        preview.current = URL.createObjectURL(blob); setUrl(preview.current);
        setMessage("Play the test, then confirm you can hear your voice. Test audio stays in this tab and is not uploaded.");
      };
      recorder.onerror = () => { reset(); setMessage("Microphone test failed. Retry; your allowance is unchanged."); };
      rec.current = recorder; recorder.start(); setRecording(true);
      setMessage("Say a few words, then stop the microphone test.");
      timeout.current = setTimeout(() => { if (recorder.state === "recording") recorder.stop(); }, 10000);
    } catch {
      cleanup(); setMessage("Microphone unavailable. Enable microphone access or use a supported browser and retry. Your allowance is unchanged. Story Bank remains available; there is no text-only interview fallback.");
    } finally { setBusy(false); }
  }
  return <form action={startSession}>
    <label>{t("Session length")}<select name="questionCount" defaultValue={String(Math.max(1, Math.min(6, availableCredits)))} disabled={!enabled}>{[1,2,3,4,5,6].map(n => <option key={n} value={n} disabled={n > availableCredits}>{n} {t("questions")}</option>)}</select></label>
    <p>{t("6 question credits = 1 session. Credits are reserved at start, charged on feedback delivery, and unused credits are released. Summary requires 6 completed answers.")}</p>
    <p id="preflight-consent">{RECORDING_CONSENT_COPY}</p>
    <label><input type="checkbox" name="recordingConsent" value="yes" checked={consent}
      disabled={busy} aria-describedby="preflight-consent"
      onChange={event => { reset(); setConsent(event.target.checked); }} /> {RECORDING_CONSENT_LABEL}</label>
    <input type="hidden" name="consentVersion" value={RECORDING_CONSENT_VERSION} />
    <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
    <button type="button" disabled={!enabled || !consent || busy || recording} onClick={testMic}>{t("Microphone check")}</button>
    <button type="button" disabled={!recording} onClick={() => rec.current?.stop()}>{t("Stop microphone test")}</button>
    {url ? <audio controls src={url} aria-label={t("Replay microphone test")} /> : null}
    <label><input type="checkbox" name="micPreflight" value="passed" checked={heard}
      disabled={!url || recording || !consent}
      onChange={event => setHeard(event.target.checked)} />{t("I played the test and can hear my voice.")}</label>
    <button type="submit" className="button-cta" disabled={!enabled || !consent || !heard || busy || recording}>{t("Start Mock Interview →")}</button>
    <p role="status">{t(message)}</p>
  </form>;
}
