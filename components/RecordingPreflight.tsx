"use client";
import { useCoachingText } from "@/components/CoachingText";
import { useEffect, useRef, useState } from "react";
import { AUDIO_MIMES, RECORDING_CONSENT_COPY, RECORDING_CONSENT_LABEL, RECORDING_CONSENT_VERSION } from "@/lib/audio/contract";

const ENV_KEY = "matchatelier.environment.v1";
async function checkStorage() {
  if (!navigator.locks || !window.indexedDB) throw new Error("storage");
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("matchatelier-preflight", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("probe");
    request.onerror = () => reject(new Error("storage"));
    request.onblocked = () => reject(new Error("storage"));
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("probe", "readwrite");
      tx.objectStore("probe").put("ok", "probe");
      tx.objectStore("probe").delete("probe");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(new Error("storage")); };
    };
  });
}
/** Local-only checks. No upload, credits or provider calls before explicit Start. */
export function RecordingPreflight({ idempotencyKey, enabled, startSession, availableCredits = 6 }: {
  availableCredits?: number; idempotencyKey: string; enabled: boolean; startSession: (data: FormData) => Promise<void>;
}) {
  const t = useCoachingText();
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [questionCount, setQuestionCount] = useState(Math.max(1, Math.min(6, availableCredits)));
  const [consent, setConsent] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [played, setPlayed] = useState(false);
  const [heard, setHeard] = useState(false);
  const [fullCheck, setFullCheck] = useState(true);
  const [environment, setEnvironment] = useState(false);
  const [message, setMessage] = useState("");
  const generation = useRef(0);
  const pending = useRef(false);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const preview = useRef("");
  const fingerprint = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function reset() {
    generation.current++;
    if (timer.current) clearTimeout(timer.current);
    const old = rec.current; rec.current = null;
    if (old?.state === "recording") old.stop();
    stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
    if (preview.current) URL.revokeObjectURL(preview.current);
    preview.current = ""; fingerprint.current = "";
    pending.current = false;
    setUrl(""); setPlayed(false); setHeard(false); setRecording(false); setBusy(false);
    setEnvironment(false); setFullCheck(true); setMessage("");
  }
  useEffect(() => {
    const changed = () => { reset(); try { localStorage.removeItem(ENV_KEY); } catch {} };
    navigator.mediaDevices?.addEventListener?.("devicechange", changed);
    return () => {
      navigator.mediaDevices?.removeEventListener?.("devicechange", changed);
      generation.current++;
      if (timer.current) clearTimeout(timer.current);
      if (rec.current?.state === "recording") rec.current.stop();
      stream.current?.getTracks().forEach(track => track.stop());
      if (preview.current) URL.revokeObjectURL(preview.current);
    };
  }, []);
  function open() { reset(); setConsent(false); dialog.current?.showModal(); }
  async function testMic() {
    if (rec.current?.state === "recording") {
      setBusy(true); rec.current.stop(); return;
    }
    if (!consent || pending.current || busy) return;
    reset(); const token = generation.current; pending.current = true; setBusy(true);
    let media: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("unsupported");
      const mime = AUDIO_MIMES.find(value => MediaRecorder.isTypeSupported(value));
      if (!mime) throw new Error("unsupported");
      media = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (token !== generation.current) { media.getTracks().forEach(track => track.stop()); return; }
      stream.current = media;
      const settings = media.getAudioTracks()[0]?.getSettings();
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (token !== generation.current) { media.getTracks().forEach(track => track.stop()); return; }
      fingerprint.current = JSON.stringify([navigator.userAgent, settings?.deviceId || "", devices.filter(d => d.kind === "audioinput" || d.kind === "audiooutput").map(d => [d.kind,d.deviceId,d.groupId]).sort()]);
      let remembered = false;
      try { remembered = localStorage.getItem(ENV_KEY) === fingerprint.current; } catch {}
      if (!remembered) await checkStorage();
      if (token !== generation.current) { media.getTracks().forEach(track => track.stop()); return; }
      setFullCheck(!remembered); setEnvironment(remembered);
      const recorder = new MediaRecorder(media, { mimeType: mime });
      const captured = media;
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        captured.getTracks().forEach(track => track.stop());
        if (token !== generation.current) return;
        if (timer.current) clearTimeout(timer.current);
        rec.current = null; stream.current = null; setRecording(false); setBusy(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || mime });
        if (!blob.size) { setMessage("No audio captured. Retry the microphone test."); return; }
        preview.current = URL.createObjectURL(blob); setUrl(preview.current);
        setMessage("Play the test, then confirm you can hear your voice. Test audio stays in this tab and is not uploaded.");
      };
      recorder.onerror = () => {
        if (token !== generation.current) return;
        reset(); setMessage("Microphone test failed. Retry; your allowance is unchanged.");
      };
      rec.current = recorder;
      // Flush chunks periodically; stop still waits for the final dataavailable event.
      recorder.start(250); setRecording(true); setBusy(false);
      setMessage("Say a few words, then stop the microphone test.");
      timer.current = setTimeout(() => { if (recorder.state === "recording") { setBusy(true); recorder.stop(); } }, 10000);
    } catch {
      media?.getTracks().forEach(track => track.stop());
      if (token === generation.current) {
        reset(); setMessage("Microphone or local recovery storage unavailable. Check permissions and use a supported desktop browser, then retry. No credits were reserved.");
      }
    } finally { if (token === generation.current) { pending.current = false; } }
  }
  const ready = enabled && consent && heard && played && environment && !busy && !recording;
  return <form action={async data => {
    if (!ready) return;
    try { if (fingerprint.current) localStorage.setItem(ENV_KEY, fingerprint.current); } catch {}
    await startSession(data);
  }}>
    <label>{t("Session length")}<select name="questionCount" value={questionCount} onChange={event => { setQuestionCount(Number(event.target.value)); open(); }} disabled={!enabled}>{[1,2,3,4,5,6].map(n => <option key={n} value={n} disabled={n > availableCredits}>{n} {t("questions")}</option>)}</select></label>
    <button type="button" disabled={!enabled} onClick={open}>{t("Continue")}</button>
    <dialog ref={dialog} onCancel={reset} aria-labelledby="interview-setup-heading">
      <h2 id="interview-setup-heading">{t("Interview setup")}</h2>
      <p>{t(questionCount < 5 ? "Per-answer feedback only. Complete at least 5 answers for a comprehensive assessment. Session limit: 30 recorded minutes." : "Per-question feedback plus a comprehensive assessment after at least 5 completed answers. Session limit: 30 recorded minutes.")}</p>
      <p id="preflight-consent">{t(RECORDING_CONSENT_COPY)}</p>
      <label><input type="checkbox" name="recordingConsent" value="yes" checked={consent} aria-describedby="preflight-consent"
        onChange={event => { reset(); setConsent(event.target.checked); }} /> {t(RECORDING_CONSENT_LABEL)}</label>
      <input type="hidden" name="consentVersion" value={RECORDING_CONSENT_VERSION} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <button type="button" aria-pressed={recording} aria-label={t(recording ? "Stop microphone test" : "Test my microphone")}
        disabled={!enabled || !consent || busy} onClick={testMic}><span aria-hidden="true">{recording ? "■" : "▶"}</span> {t("Test my microphone")}</button>
      {url ? <audio key={url} controls src={url} aria-label={t("Replay microphone test")}
        onTimeUpdate={event => { if (event.currentTarget.currentTime > 0) setPlayed(true); }}
        onError={() => { setPlayed(false); setHeard(false); setMessage("Playback failed. Test your microphone again."); }} /> : null}
      <label><input type="checkbox" name="micPreflight" value="passed" checked={heard}
        disabled={!url || !played || recording || !consent} onChange={event => setHeard(event.target.checked)} />{t("I played the test and can hear my voice.")}</label>
      {url && fullCheck ? <fieldset><legend>{t("First session or device change: environment check")}</legend>
        <label><input type="checkbox" checked={environment} onChange={event => setEnvironment(event.target.checked)} />{t("My microphone and speakers are correct, my voice is clear, and my room is quiet.")}</label>
      </fieldset> : null}
      <button type="submit" className="button-cta" disabled={!ready}>{t("Start Mock Interview →")}</button>
      <p role="status">{t(message)}</p>
      <button type="button" onClick={() => { reset(); dialog.current?.close(); }}>{t("Cancel")}</button>
    </dialog>
  </form>;
}
