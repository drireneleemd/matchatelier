"use client";
import { useLocale } from "./LocaleProvider";
import { coachingText,coachingNotice } from "@/lib/i18n/coaching";
/** Only static UI text and allowlisted application notices; never user/AI content. */
export function CoachingCopy({text,notice=false}:{text:string;notice?:boolean}) {
 const locale=useLocale(); return <>{notice?coachingNotice(locale,text):coachingText(locale,text)}</>;
}
