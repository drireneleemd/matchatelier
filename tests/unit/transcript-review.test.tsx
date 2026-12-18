import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect,vi} from "vitest";
import {TranscriptReview} from "@/components/TranscriptReview";
describe("transcript review",()=>{
 it("retains raw and corrected versions, accessible editor and honest metric labels",()=>{
  const html=renderToStaticMarkup(<TranscriptReview review={{id:"t",attemptId:"a",answerId:"q",rawText:"um raw",confirmedText:"uh corrected",revision:1,durationMs:60000}} onConfirm={vi.fn()}/>);
  expect(html).toContain("um raw");expect(html).toContain("uh corrected");
  expect(html).toContain("Estimated pace");expect(html).toContain("including pauses");
  expect(html).toContain("detected in transcript");expect(html).toContain("Confirm transcript");
  expect(html).toContain('for="transcript-t"');
 });
});
