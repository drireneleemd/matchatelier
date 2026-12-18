import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {LocaleProvider} from "@/components/LocaleProvider";
import HomePage from "@/app/(public)/page";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import {coachingText,coachingZh} from "@/lib/i18n/coaching";
it.each(["en","zh-Hant"] as const)("renders public copy in %s without changing links",locale=>{
 const html=renderToStaticMarkup(<LocaleProvider locale={locale}><SiteHeader/><HomePage/><SiteFooter/></LocaleProvider>);
 expect(html).toContain(locale==="en"?"Three workspaces":"三大工作區");
 expect(html).toContain(locale==="en"?"Get started":"開始使用");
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
