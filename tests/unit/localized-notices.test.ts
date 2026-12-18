import {expect,it} from "vitest";
import {coachingNotice} from "@/lib/i18n/coaching";
it("suppresses unknown provider and database diagnostics in both languages",()=>{
 for(const locale of ["en","zh-Hant"] as const) {
  const result=coachingNotice(locale,"secret SQL/provider diagnostic");
  expect(result).not.toContain("secret");
  expect(result).toBe(locale==="en"?"Something went wrong. Keep this tab open and retry.":"發生錯誤。請保持此分頁開啟並重試。");
 }
});
it("preserves actionable known transcript conflicts and local recording recovery",()=>{
 expect(coachingNotice("zh-Hant","Transcript changed. Refresh before confirming again.")).toContain("重新整理");
 expect(coachingNotice("zh-Hant","Stop and recover the recording before saving.")).toContain("復原");
 expect(coachingNotice("en","Transcript changed. Refresh before confirming again.")).toBe("Transcript changed. Refresh before confirming again.");
});