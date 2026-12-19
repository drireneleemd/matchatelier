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
 const html=renderToStaticMarkup(<LocaleProvider locale={locale}><SiteHeader locale={locale}/><HomePage/><SiteFooter/></LocaleProvider>);
 expect(html).toContain(locale==="en"?"Comprehensive + per-answer review":"綜合評估與逐題回饋");
 expect(html).toContain(locale==="en"?"Answer strategy—even for curveballs":"應答策略，從容面對意外題");
 expect(html).toContain(locale==="en"?"Discover your stories and strengths":"發掘個人故事與優勢");
 expect((html.match(/class="landing-feature"/g)??[]).length).toBe(5);
 expect(html).toContain('lang="en">Tell me about a challenging clinical experience and what you learned.');
 expect(html).toContain(locale==="en"?"Paid pricing has not been announced.":"付費方案價格尚未公布。");
 expect(html).toContain(locale==="en"?"CV/profile-based story and strength discovery is planned":"根據履歷／個人資料發掘故事與優勢的功能仍在規劃中");
 expect(html).not.toMatch(/35,000|\bguaranteed\b|\$1,500|1–6|question credits/i);
 expect(html).toContain(locale==="en"?"No Match guarantee":"不保證錄取");
 expect(html).toContain(locale==="en"?"Get started":"開始使用");
 expect(html).toContain(locale==="en"?"Crush your residency interview.":"在住院醫師面試中脫穎而出。");
 expect(html).toContain('href="/login"');
 expect(html).toContain('href="/signup"');
 expect(html).toContain('href="/login"');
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
