"use client";
import { useLocale } from "./LocaleProvider";
import { coachingText } from "@/lib/i18n/coaching";
export function useCoachingText() {
  const locale = useLocale();
  return (text: string) => coachingText(locale, text);
}
