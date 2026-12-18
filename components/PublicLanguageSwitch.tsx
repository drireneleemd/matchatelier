"use client";
import { setPublicLocale } from "@/lib/i18n/public-actions";
import type { Locale } from "@/lib/i18n/messages";
import { useEffect, useState } from "react";
export default function PublicLanguageSwitch({locale}:{locale:Locale}) {
 const [selected,setSelected]=useState<Locale>(locale);
 useEffect(()=>setSelected(locale),[locale]);
 return <form action={setPublicLocale} className="public-language-switch">
  <label className="visually-hidden" htmlFor="public-locale">Language / 語言</label>
  <select id="public-locale" name="locale" value={selected} aria-label="Language / 語言" onChange={event=>{setSelected(event.target.value as Locale);event.currentTarget.form?.requestSubmit();}}>
   <option value="en">English</option><option value="zh-Hant">繁體中文</option>
  </select>
 </form>;
}
