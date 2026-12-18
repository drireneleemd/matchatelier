"use client";
import { useCoachingText } from "./CoachingText";
/** Static UI copy only. Never supply user or provider content. */
export function CoachingCopy({text}:{text:string}) { const t=useCoachingText(); return <>{t(text)}</>; }
