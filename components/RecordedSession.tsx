"use client";
import { appendQuestion, stopSession, completeSession } from "@/app/(app)/practice/actions";
import { sessionPolicyCopy } from "@/lib/sessions/policy-copy";
import { useLocale } from "@/components/LocaleProvider";
import { coachingNotice } from "@/lib/i18n/coaching";
import { useCoachingText } from "@/components/CoachingText";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { AudioRecorder } from "@/components/AudioRecorder";
import type { TranscriptReview as Review } from "@/lib/transcription/review";
import { TranscriptReview } from "@/components/TranscriptReview";
import { requestTranscript,confirmTranscript } from "@/app/(app)/practice/transcript-actions";
export function RecordedSession({ sessionId, items, state, unlimited = false }: {
  unlimited?: boolean; sessionId: string; items: { id: string; position: number; prompt: string }[];
  state: { reviews?: Review[]; usedMs: number; ended: boolean; active: boolean; saved: { id: string; answerId: string; expired: boolean }[] };
}) {
  const t = useCoachingText();
  const locale = useLocale();
  const copy=sessionPolicyCopy[locale];
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [locked, setLocked] = useState(false);
  const activity = useCallback((value: boolean) => setLocked(value), []);
  const [transcriptMessage,setTranscriptMessage]=useState("");
  const item = items[Math.min(index,items.length-1)];
  if (!item) return <p role="alert">{t("No recording questions are available.")}</p>;
  const saved = state.saved.find(answer => answer.answerId === item.id);
  const review=state.reviews?.find(t=>t.attemptId===saved?.id);
  return <section aria-label={t("Recorded interview questions")}>
    <p>{state.saved.length} {unlimited ? copy.scope : t("answers saved privately. Up to six questions or 30 recorded minutes. No per-answer limit.")}</p>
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
      <button type="button" disabled={locked || (index >= items.length - 1 && (!unlimited || state.ended)) || (!state.ended && !saved)}
        onClick={async () => {
          if(index<items.length-1) {setIndex(index+1);return;}
          const result=await appendQuestion(sessionId,item.position);
          if(result.ok) {setIndex(index+1);router.refresh();} else setTranscriptMessage(t("Something went wrong. Keep this tab open and retry."));
        }}>{t("Next question")}</button>
    </nav>
    {unlimited && !state.ended ? <form action={stopSession}>
      <input type="hidden" name="sessionId" value={sessionId}/>
      <p>{copy.stopWarning}</p>
      <button disabled={locked || state.active} type="submit">{copy.stop}</button>
    </form> : null}
    {state.ended && state.saved.length>0 ? <form action={completeSession}>
      <input type="hidden" name="sessionId" value={sessionId}/>
      <button disabled={locked || state.active} type="submit">{locale==="zh-Hant"?"取得回饋":"Get feedback"}</button>
    </form> : null}
    {locked ? <p>{t("Stop and save the captured answer before changing questions. Keep this tab open.")}</p> : null}
  </section>;
}
