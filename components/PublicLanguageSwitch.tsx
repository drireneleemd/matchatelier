"use client";
import { setPublicLocale } from "@/lib/i18n/public-actions";
import type { Locale } from "@/lib/i18n/messages";

export default function PublicLanguageSwitch({locale}:{locale:Locale}) {
 return <form action={setPublicLocale} className="public-language-switch">
  <label className="visually-hidden" htmlFor="public-locale">Language / 語言</label>
  <select key={locale} id="public-locale" name="locale" defaultValue={locale} aria-label="Language / 語言" onChange={event=>event.currentTarget.form?.requestSubmit()}>
   <option value="en">English</option><option value="zh-Hant">繁體中文</option>
  </select>
 </form>;
}
