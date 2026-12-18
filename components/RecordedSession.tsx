"use client";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { AudioRecorder } from "@/components/AudioRecorder";
export function RecordedSession({ sessionId, items, state }: {
  sessionId: string; items: { id: string; position: number; prompt: string }[];
  state: { usedMs: number; ended: boolean; active: boolean; saved: { id: string; answerId: string; expired: boolean }[] };
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [locked, setLocked] = useState(false);
  const activity = useCallback((value: boolean) => setLocked(value), []);
  const item = items[index];
  if (!item) return <p role="alert">No recording questions are available.</p>;
  const saved = state.saved.find(answer => answer.answerId === item.id);
  return <section aria-label="Recorded interview questions">
    <p>{state.saved.length} of {items.length} answers saved privately. Up to six questions or 24 recorded minutes. No per-answer limit.</p>
    {state.ended ? <p role="status">Recording has ended. Captured answers are saved below; unreached questions are not failures. Transcription and feedback are not enabled yet.</p> : null}
    {state.active ? <p role="alert">A recording attempt is active or interrupted. Keep its original tab open. Do not start another recording until it is recovered.</p> : null}
    <h2>Q{item.position}. {item.prompt}</h2>
    {saved ? saved.expired ? <p>Raw audio has expired.</p> : <audio controls src={`/api/audio/${saved.id}`} aria-label="Replay saved answer" /> : <p>{state.ended ? "Unreached or not yet saved." : "No recorded answer saved yet."}</p>}
    {!state.ended || state.active ? <AudioRecorder sessionId={sessionId} answerId={item.id}
      ended={state.ended} onRecover={id => { const target = items.findIndex(q => q.id === id); if (target >= 0) setIndex(target); }} usedMs={state.usedMs} onActivity={activity} onSaved={() => router.refresh()} /> : null}
    <nav aria-label="Question navigation">
      <button type="button" disabled={locked || index === 0} onClick={() => setIndex(index - 1)}>Previous question</button>
      <button type="button" disabled={locked || index >= items.length - 1 || (!state.ended && !saved)}
        onClick={() => setIndex(index + 1)}>Next question</button>
    </nav>
    {locked ? <p>Stop and save the captured answer before changing questions. Keep this tab open.</p> : null}
  </section>;
}
