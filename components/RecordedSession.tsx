"use client";
import { useLocale } from "@/components/LocaleProvider";
import { coachingNotice } from "@/lib/i18n/coaching";
import { useCoachingText } from "@/components/CoachingText";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { AudioRecorder } from "@/components/AudioRecorder";
import type { TranscriptReview as Review } from "@/lib/transcription/review";
import { TranscriptReview } from "@/components/TranscriptReview";
import { requestTranscript,confirmTranscript } from "@/app/(app)/practice/transcript-actions";
export function RecordedSession({ sessionId, items, state }: {
  sessionId: string; items: { id: string; position: number; prompt: string }[];
  state: { reviews?: Review[]; usedMs: number; ended: boolean; active: boolean; saved: { id: string; answerId: string; expired: boolean }[] };
}) {
  const t = useCoachingText();
  const locale = useLocale();
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [locked, setLocked] = useState(false);
  const activity = useCallback((value: boolean) => setLocked(value), []);
  const [transcriptMessage,setTranscriptMessage]=useState("");
  const item = items[index];
  if (!item) return <p role="alert">{t("No recording questions are available.")}</p>;
  const saved = state.saved.find(answer => answer.answerId === item.id);
  const review=state.reviews?.find(t=>t.attemptId===saved?.id);
  return <section aria-label={t("Recorded interview questions")}>
    <p>{state.saved.length} {t("of")} {items.length} {t("answers saved privately. Up to six questions or 30 recorded minutes. No per-answer limit.")}</p>
    {state.ended ? <p role="status">{t("Recording has ended. Captured answers are saved below; unreached questions are not failures. Review and confirm each saved transcript before feedback. Unreached questions remain unscored.")}</p> : null}
    {state.active ? <p role="alert">{t("A recording attempt is active or interrupted. Keep its original tab open. Do not start another recording until it is recovered.")}</p> : null}
    <h2 lang="en">Q{item.position}. {item.prompt}</h2>
    {saved ? saved.expired ? <p>{t("Raw audio has expired.")}</p> : <audio controls src={`/api/audio/${saved.id}`} aria-label={t("Replay saved answer")} /> : <p>{state.ended ? t("Unreached or not yet saved.") : t("No recorded answer saved yet.")}</p>}
    {<AudioRecorder sessionId={sessionId} answerId={item.id}
      ended={state.ended} onRecover={id => { const target = items.findIndex(q => q.id === id); if (target >= 0) setIndex(target); }} usedMs={state.usedMs} onActivity={activity} onSaved={() => router.refresh()} />}
    {saved && !locked ? review ? <TranscriptReview key={`${review.id}:${review.revision}`} review={review}
      onConfirm={(id,revision,text)=>confirmTranscript(sessionId,id,revision,text)} onChanged={()=>router.refresh()}/>
      : !saved.expired ? <div>
        <button type="button" onClick={async()=>{const result=await requestTranscript(sessionId,saved.id);setTranscriptMessage(result.message);router.refresh();}}>{t("Prepare transcript")}</button>
        <button type="button" onClick={()=>router.refresh()}>{t("Refresh transcript status")}</button>
        <p role="status">{coachingNotice(locale,transcriptMessage)}</p>
      </div>:null:null}
    <nav aria-label={t("Question navigation")}>
      <button type="button" disabled={locked || index === 0} onClick={() => setIndex(index - 1)}>{t("Previous question")}</button>
      <button type="button" disabled={locked || index >= items.length - 1 || (!state.ended && !saved)}
        onClick={() => setIndex(index + 1)}>{t("Next question")}</button>
    </nav>
    {locked ? <p>{t("Stop and save the captured answer before changing questions. Keep this tab open.")}</p> : null}
  </section>;
}
