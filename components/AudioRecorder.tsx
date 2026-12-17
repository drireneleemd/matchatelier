"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AUDIO_BUCKET, AUDIO_MIMES, RECORDING_CONSENT_COPY, RECORDING_CONSENT_LABEL, RECORDING_CONSENT_VERSION, remainingMs } from "@/lib/audio/contract";
async function call(op: string, args: Record<string, unknown> = {}) {
  const r = await fetch("/api/audio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, ...args }) });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error);
  return data;
}
export function AudioRecorder({ sessionId, answerId, usedMs, onSaved, onActivity }: {
  sessionId: string; answerId: string; usedMs: number; onSaved?: () => void; onActivity?: (locked: boolean) => void;
}) {
  const [consent, setConsent] = useState(false);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stopPending, setStopPending] = useState(false);
  const [message, setMessage] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [used, setUsed] = useState(usedMs);
  const [left, setLeft] = useState(remainingMs(usedMs));
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const attempt = useRef("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const localUrl = useRef("");
  useEffect(() => { onActivity?.(recording || busy || stopPending || Boolean(blob)); }, [recording, busy, stopPending, blob, onActivity]);
  function preview(next: Blob) {
    if (localUrl.current) URL.revokeObjectURL(localUrl.current);
    localUrl.current = URL.createObjectURL(next);
    setUrl(localUrl.current);
    setBlob(next);
  }
  useEffect(() => () => {
    if (localUrl.current) URL.revokeObjectURL(localUrl.current);
    if (timer.current) clearInterval(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach(t => t.stop());
  }, []);
  async function checkMic() {
    setBusy(true);
    try {
      if (!consent) throw new Error("Consent is required before microphone access.");
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
        throw new Error("Use a supported desktop browser. Your session allowance is unchanged; Story Bank remains available.");
      await call("consent", { granted: true, version: RECORDING_CONSENT_VERSION });
      stream.current?.getTracks().forEach(t => t.stop());
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      setReady(true); setMessage("Microphone connected. Record a short answer and replay it to check your sound.");
    } catch { setReady(false); setMessage("Microphone unavailable. Enable microphone access or switch browsers and retry. No text fallback; your allowance is unchanged by this check."); }
    finally { setBusy(false); }
  }
  async function start() {
    setBusy(true);
    try {
      if (!ready || !consent || !stream.current?.getAudioTracks().some(t => t.readyState === "live")) throw new Error("Check your microphone again.");
      // Settle every take before replacing its local bytes; retakes never refund time.
      if (blob) {
        const settled = await save();
        if (!settled) return;
        setMessage("Previous take saved and counted. Check remaining time, then record again.");
        return;
      }
      const mime = AUDIO_MIMES.find(m => MediaRecorder.isTypeSupported(m));
      if (!mime) throw new Error("This browser's audio format is unsupported.");
      const rec = new MediaRecorder(stream.current!, { mimeType: mime, audioBitsPerSecond: 64000 });
      const data = await call("begin", { sessionId, answerId, mime });
      attempt.current = data.attemptId;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        if (timer.current) clearInterval(timer.current);
        setStopPending(true); setRecording(false); preview(new Blob(chunks, { type: mime }));
        void call("stop", { attemptId: data.attemptId }).then(s => {
          setStopPending(false); setUsed(s.usedMs); setLeft(remainingMs(s.usedMs));
          setMessage(s.ended ? "Recording time reached. Save this captured answer; remaining questions will be marked unreached." : "Replay, save, or re-record. Retakes count toward your 24 minutes.");
        }).catch(() => setMessage("Stop could not be confirmed. Keep this tab open and retry recovery before recording again."));
      };
      recorder.current = rec; setBlob(null);
      rec.start(1000); setRecording(true);
      const started = performance.now();
      timer.current = setInterval(() => {
        const remaining = Math.max(0, data.remainingMs - (performance.now() - started));
        setLeft(remaining);
        if (!remaining && rec.state === "recording") rec.stop();
      }, 100);
      stream.current!.getAudioTracks().forEach(t => { t.onended = () => { if (rec.state === "recording") rec.stop(); }; });
    } catch (e) { setMessage(e instanceof Error ? e.message : "Recording failed"); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!blob) return;
    setBusy(true);
    try {
      const ticket = await call("upload", { attemptId: attempt.current, size: blob.size });
      const client = createClient();
      if (!client) throw new Error("Storage unavailable");
      const { error } = await client.storage.from(AUDIO_BUCKET).uploadToSignedUrl(ticket.path, ticket.token, blob, { contentType: blob.type });
      // A previous response may be lost: finalization verifies the existing object.
      if (error && !/already exists|duplicate/i.test(error.message)) throw error;
      const settled = await call("finalize", { attemptId: attempt.current });
      if (typeof settled.usedMs === "number") { setUsed(settled.usedMs); setLeft(remainingMs(settled.usedMs)); }
      setBlob(null); setMessage("Answer saved privately. Feedback will be available after the analysis pipeline is enabled."); onSaved?.(); return true;
    } catch (e) { setMessage(e instanceof Error ? e.message : "Upload failed. Keep this tab open to retry."); return false; }
    finally { setBusy(false); }
  }
  return <section className="card" aria-label="Record answer">
    <p id="recording-consent-detail">{RECORDING_CONSENT_COPY}</p>
    <label><input aria-describedby="recording-consent-detail" type="checkbox" checked={consent} disabled={recording || busy} onChange={e => { setConsent(e.target.checked); if (!e.target.checked) { stream.current?.getTracks().forEach(t => t.stop()); setReady(false); } }} /> {RECORDING_CONSENT_LABEL}</label>
    <p>Recording time remaining: {Math.ceil(left / 1000)} seconds. No per-answer limit. Retakes count.</p>
    <button type="button" disabled={!RECORDING_CONSENT_COPY || !consent || busy || recording} onClick={checkMic}>Check microphone</button>
    <button type="button" disabled={!consent || !ready || busy || recording || stopPending || remainingMs(used) === 0} onClick={start}>{blob ? "Re-record answer" : "Record answer"}</button>
    <button type="button" disabled={!recording} onClick={() => recorder.current?.stop()}>Stop recording</button>
    {url && blob ? <audio controls src={url} aria-label="Replay recorded answer" /> : null}
    <button type="button" disabled={!blob || busy || recording || stopPending} onClick={save}>Save recorded answer</button>
    <p role="status">{message}</p>
  </section>;
}
