import {readFileSync} from "node:fs";
import {describe,it,expect} from "vitest";
import {coachingZh,coachingNotice} from "@/lib/i18n/coaching";
describe("localization static copy/error inventory",()=>{
 it("covers recording, transcript, auth, feedback static keys",()=>{
 const paths=["AudioRecorder","RecordingPreflight","RecordedSession","TranscriptReview","AuthForm","ResetPasswordForm","OnboardingForm","FeedbackStateView","FeedbackPreview","FeedbackReport","Dashboard"];
 for(const name of paths){
 const source=readFileSync("components/"+name+".tsx","utf8");
 for(const match of source.matchAll(/(?:\bt\(|text=|setMessage\()\s*("(?:[^"\\]|\\.)*")/g)){
 const key=JSON.parse(match[1]);if(key)expect(coachingZh[key],name+": "+key).toBeTruthy();
 }
 }
 });
 it("localizes validation and recovery without exposing unknown details",()=>{
 const source=readFileSync("lib/auth/validation.ts","utf8");
 for(const m of source.matchAll(/errors.push\(("(?:[^"\\]|\\.)*")\)/g))expect(coachingZh[JSON.parse(m[1])]).toBeTruthy();
 expect(coachingNotice("zh-Hant","private DB error")).not.toContain("private");
 expect(coachingNotice("en","The delivered report could not be verified. Contact support; do not request another analysis.")).toContain("do not request");
 });
});
