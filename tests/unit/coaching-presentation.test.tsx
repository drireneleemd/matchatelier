import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../../components/LocaleProvider";
import Dashboard from "../../components/Dashboard";
import { TranscriptReview } from "../../components/TranscriptReview";
describe("profile locale presentation", () => {
 it("switches dashboard copy on a new provider render without changing session data", () => {
  const render = (locale: "en" | "zh-Hant") => renderToStaticMarkup(<LocaleProvider locale={locale}><Dashboard /></LocaleProvider>);
  expect(render("en")).toContain("Welcome to MatchAtelier");
  expect(render("zh-Hant")).toContain("歡迎使用 MatchAtelier");
  expect(render("en")).not.toContain("歡迎使用");
 });
 it("keeps English transcript content verbatim in Chinese coaching UI", () => {
  const rawText = "I worked with the team.";
  const review = {id:"t",attemptId:"a",answerId:"answer",rawText,confirmedText:null,revision:1,durationMs:1000};
  const html = renderToStaticMarkup(<LocaleProvider locale="zh-Hant"><TranscriptReview review={review} onConfirm={async()=>({ok:true,message:""})}/></LocaleProvider>);
  expect(html).toContain("產生回饋前請確認逐字稿");
  expect(html).toContain(rawText);
 });
});
