"use client";
import { useLocale } from "@/components/LocaleProvider";
import { coachingNotice } from "@/lib/i18n/coaching";
import { useCoachingText } from "@/components/CoachingText";
import { useState } from "react";
import type { TranscriptReview as Review } from "@/lib/transcription/review";
import { transcriptMetrics } from "@/lib/transcription/metrics";
export function TranscriptReview({review,onConfirm,onChanged,disabled=false}:{
 review:Review;onConfirm:(id:string,revision:number,text:string)=>Promise<{ok:boolean;message:string}>;
 onChanged?:()=>void;disabled?:boolean;
}) {
  const t = useCoachingText();
  const locale = useLocale();
 const [text,setText]=useState(review.confirmedText??review.rawText);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [confirmed,setConfirmed]=useState(false);
 const metrics=transcriptMetrics(text,review.durationMs);
 return <section aria-label={t("Transcript review")}>
  <h3>{t("Check your transcript before feedback")}</h3>
  <p>{t("Correct transcription mistakes without polishing your answer. Keep audible um, uh and erm. Transcription can omit fillers.")}</p>
  <details><summary>{t("Original machine transcript")}</summary><p lang="en">{review.rawText||t("No speech detected.")}</p></details>
  <label htmlFor={`transcript-${review.id}`}>{t("Transcript for feedback")}</label>
  <textarea lang="en" id={`transcript-${review.id}`} maxLength={20000} value={text} disabled={busy||disabled||confirmed}
   onChange={e=>setText(e.target.value)} />
  <p>{t(metrics.paceLabel)}: {metrics.paceWordsPerMinute.toFixed(1)}</p>
  <p>{t(metrics.fillerLabel)}: {metrics.fillerCount} ({metrics.fillersPerMinute.toFixed(1)} {t("per minute")})</p>
  <p>{t(metrics.limitation)}</p>
  <button type="button" disabled={busy||disabled||confirmed||text.length>20000} onClick={async()=>{
   setBusy(true);setMessage("");
   try {
    const result=await onConfirm(review.id,review.revision,text);setMessage(result.message);
    if(result.ok){setConfirmed(true);onChanged?.();}
   } catch {setMessage("Confirmation failed. Your edits are still shown. Refresh if another tab changed this transcript.");}
   finally{setBusy(false);}
  }}>{busy?t("Confirming…"):confirmed?t("Transcript confirmed"):t("Confirm transcript")}</button>
  {review.confirmedText!==null?<p>{t("Previously confirmed. Changes require confirmation again.")}</p>:null}
  <p role="status">{coachingNotice(locale,message)}</p>
 </section>;
}
