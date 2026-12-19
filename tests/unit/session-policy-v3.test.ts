import {describe,expect,it} from "vitest";
import {analysisCallCount,completedAnswerCount,sessionRecordingPolicy,sessionReviewAccess,FREE_SESSION_ALLOWANCE} from "@/lib/sessions/policy-v3";
import {sessionPolicyCopy} from "@/lib/sessions/policy-copy";

describe("director session policy v3",()=>{
 it("allows no question-count ceiling but enforces the cumulative 30-minute cap",()=>{
  expect(sessionRecordingPolicy(0,false)).toEqual({remainingMs:1800000,canContinue:true,questionLimit:null});
  expect(sessionRecordingPolicy(1799999,false).canContinue).toBe(true);
  expect(sessionRecordingPolicy(1800000,false).canContinue).toBe(false);
  expect(sessionRecordingPolicy(1800001,false).remainingMs).toBe(0);
  expect(sessionRecordingPolicy(1,true).canContinue).toBe(false);
 });
 it.each([0,1,4,5,6,7,100])("free users never unlock review or assessment at %i answers",n=>{
  const result=sessionReviewAccess(n,false);
  expect(result.comprehensiveReview).toBe(false);
  expect(result.assessmentScore).toBe(false);
  expect(result.upgradeRequired).toBe(true);
  expect(result.enoughData).toBe(n>=5);
  expect(result.perQuestionFeedback).toBe(n>0);
  expect(analysisCallCount(n,false)).toBe(n);
 });
 it.each([0,1,4,5,6,7,100])("paid users need at least five completed answers: %i",n=>{
  const result=sessionReviewAccess(n,true);
  expect(result.comprehensiveReview).toBe(n>=5);
  expect(result.assessmentScore).toBe(n>=5);
  expect(result.missingAnswers).toBe(Math.max(0,5-n));
  expect(analysisCallCount(n,true)).toBe(n+(n>=5?1:0));
 });
 it("counts distinct completed, confirmed, nonblank answers, not drafts or retakes",()=>{
  const valid={answerId:"a",completed:true,confirmed:true,confirmedText:"My answer"};
  expect(completedAnswerCount([valid,valid,{...valid,answerId:"b",confirmed:false},{...valid,answerId:"c",completed:false},{...valid,answerId:"d",confirmedText:"  "},{...valid,answerId:" "}])).toBe(1);
 });
 it.each([-1,NaN,Infinity,0.5])("rejects invalid evidence counts/durations: %s",n=>{
  expect(()=>sessionReviewAccess(n,true)).toThrow();
  expect(()=>sessionRecordingPolicy(n,false)).toThrow();
 });
 it("does not coerce a client-supplied paid string into authorization",()=>{
  expect(()=>sessionReviewAccess(5,"true" as unknown as boolean)).toThrow();
 });
 it("provides complete bilingual coaching copy and one free session",()=>{
  expect(FREE_SESSION_ALLOWANCE).toBe(1);
  expect(Object.keys(sessionPolicyCopy.en)).toEqual(Object.keys(sessionPolicyCopy["zh-Hant"]));
  for(const copy of Object.values(sessionPolicyCopy))for(const value of Object.values(copy))expect(value.trim()).not.toBe("");
  expect(sessionPolicyCopy.en.minimum).toContain("5");
  expect(sessionPolicyCopy["zh-Hant"].minimum).toContain("5");
 });
});
