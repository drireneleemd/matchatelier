import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {LocaleProvider} from "@/components/LocaleProvider";
import HomePage from "@/app/(public)/page";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PublicLanguageSwitch from "@/components/PublicLanguageSwitch";
import {coachingText,coachingZh} from "@/lib/i18n/coaching";
it.each(["en","zh-Hant"] as const)("renders public copy in %s without changing links",locale=>{
 const html=renderToStaticMarkup(<LocaleProvider locale={locale}><SiteHeader/><PublicLanguageSwitch locale={locale}/><HomePage/><SiteFooter/></LocaleProvider>);
 expect(html).toContain(locale==="en"?"Practice your residency interview. Get coached in your language.":"練習美國住院醫師面試，以您熟悉的語言獲得指導。");
 expect(html).toContain(locale==="en"?"Bilingual coaching. English performance.":"雙語指導，英文作答。");
 expect(html).toContain(locale==="en"?"Choose 1–6 questions for a session.":"每場可選擇 1 至 6 題。");
 expect(html).toContain(locale==="en"?"Story Bank":"故事庫");
 expect(html).not.toMatch(/35,000|guaranteed|保證錄取/);
 expect(html).toContain(locale==="en"?"Get started":"開始使用");
 expect(html).toContain(locale==="en"?"Practice your residency interview. Get coached in your language.":"練習美國住院醫師面試，以您熟悉的語言獲得指導。");
 expect(html).toContain("public-locale");
 expect(html).toContain('href="/login"');
 expect(html).toContain('href="/practice"');
 expect(html).toContain(locale==="en"?"No Match guarantee":"不保證錄取");
});
it("each static coaching translation has a nonempty English identity and Chinese value",()=>{
 for(const [key,value] of Object.entries(coachingZh)){
  expect(value.trim()).not.toBe("");
  expect(coachingText("en",key)).toBe(key);
  expect(coachingText("zh-Hant",key)).toBe(value);
 }
});

it.each(["en","zh-Hant"] as const)("renders selected public locale %s",locale=>{
 const html=renderToStaticMarkup(<LocaleProvider locale={locale}><PublicLanguageSwitch locale={locale}/></LocaleProvider>);
 expect(html).toContain('value="'+locale+'"');
});
