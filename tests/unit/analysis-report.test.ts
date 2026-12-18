import {describe,it,expect} from "vitest";
import {assembleAnalysisReport} from "@/lib/analysis/report";
const scores={contentRelevance:5,structureClarity:5,useOfExamples:5,selfAwarenessReflection:5,communication:5};
describe("A2 publication report mapping",()=>{
 for(const language of ["en","zh-Hant"])it(`maps persisted publication to UI in ${language}`,()=>{
  const row={id:"r",owner_id:"o",session_id:"s",job_id:"j",version:1,language,provider:"synthetic",model:"fixture",created_at:"2026-12-17T00:00:00Z",summary:{overallSummary:language==="en"?"Clear":"清楚",keyStrengths:["Clarity"],nextSteps:["Practice"],scores}};
  const inputs=[{answer_id:"a",position:1,question_en:"Why?",confirmed_text:"I helped my team.",raw_text:"Um I helped my team.",duration_ms:30000,transcript_revision:2}];
  const feedback=[{answer_id:"a",answer_revision_id:"v",feedback:{whatWorked:"Clear",whatToImprove:"Details",suggestedReplacementEn:"I helped my team.",followUpQuestions:["How?"],scores}}];
  const report=assembleAnalysisReport(row,inputs,feedback,[{id:"v",answer_id:"a",body:"I helped my team."}]);
  expect(report.language).toBe(language);expect(report.answers[0].feedback.whatWorked).toBe("Clear");
  expect(report.answers[0].delivery?.fillerCount).toBe(1);
  expect(report.answers[0].answerBody).not.toContain("Um");
  expect(()=>assembleAnalysisReport(row,inputs,feedback,[{id:"v",answer_id:"a",body:"wrong revision"}])).toThrow("revision_mismatch");
 });
});
