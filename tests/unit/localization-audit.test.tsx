import React from "react";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import FeedbackPreview from "@/components/FeedbackPreview";
import Dashboard from "@/components/Dashboard";
import { LocaleProvider } from "@/components/LocaleProvider";
import { coachingNotice } from "@/lib/i18n/coaching";
describe("localization audit", () => {
 it("localizes empty feedback and dashboard without inventing data", () => {
  const html=renderToStaticMarkup(<LocaleProvider locale="zh-Hant"><FeedbackPreview/><Dashboard/></LocaleProvider>);
  expect(html).toContain("尚非您的資料");
  expect(html).toContain("尚無分數");
  expect(html).toContain("您的進度");
  expect(html).not.toContain("Your key strengths will be listed here.");
 });
 it("preserves actionable allowlisted errors and hides unknown details", () => {
  expect(coachingNotice("zh-Hant","Confirm every recorded transcript before requesting feedback. Your allowance has not been settled.")).toContain("尚未結算");
  expect(coachingNotice("en","secret database detail")).not.toContain("secret");
 });
});
