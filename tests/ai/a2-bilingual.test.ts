import {describe,it,expect,vi} from "vitest";
import {OpenAiProvider} from "@/lib/ai/openai";
import {buildAnalyzeAnswerPrompt,buildSummarizeSessionPrompt} from "@/lib/ai/prompts";
const scores={contentRelevance:5,structureClarity:5,useOfExamples:5,selfAwarenessReflection:5,communication:5};
describe("bilingual synthetic provider contract evaluation (not live model quality)",()=>{
 for(const language of ["en","zh-Hant"] as const){
 const feedback={whatWorked:language==="en"?"You describe listening to your colleague.":"你描述了聆聽同事意見的過程。",whatToImprove:language==="en"?"Add your own specific example and reflection.":"請補充自己的具體例子與反思。",suggestedReplacementEn:"I listened to my colleague.",followUpQuestions:["What did you learn?"],scores};
 const summary={overallSummary:language==="en"?"Make the reflection more specific.":"請讓反思更具體。",keyStrengths:[feedback.whatWorked],nextSteps:[feedback.whatToImprove],scores};
 const input={questionEn:"Describe teamwork.",answerBody:"I listened to my colleague.",language,maxOutputTokens:1400};
 it(language+": validates structured answer and summary with correct prompt language",async()=>{
  const send=vi.fn(async(_url:RequestInfo|URL,init?:RequestInit)=>{
   const body=JSON.parse(String(init?.body));
   expect(body.max_completion_tokens).toBe(1400);
   expect(body.messages[0].content).toContain(language==="en"?"English":"Traditional Chinese");
   expect(body.messages[0].content).toContain("Never invent facts");
   return Response.json({choices:[{message:{content:JSON.stringify(body.response_format.json_schema.name==="answer_feedback"?feedback:summary)}}],usage:{prompt_tokens:100,completion_tokens:100}});
  });
  const provider=new OpenAiProvider("fixture","synthetic-key",send);
  expect((await provider.analyzeAnswer(input)).data).toEqual(feedback);
  expect((await provider.summarizeSession({items:[{...input,feedback}],language,maxOutputTokens:1400})).data).toEqual(summary);
  expect(send).toHaveBeenCalledTimes(2);
  expect(buildAnalyzeAnswerPrompt(input).system).toContain("followUpQuestions in English");
  expect(buildSummarizeSessionPrompt({items:[{...input,feedback}],language,maxOutputTokens:1400}).user).toContain(input.answerBody);
 });
 it(language+": rejects prohibited outcome claims and malformed scores before delivery",async()=>{
  for(const bad of [{...feedback,whatWorked:language==="en"?"You will definitely match.":"保證錄取"},{...feedback,scores:{...scores,communication:11}},{...feedback,followUpQuestions:[]}]){
   const provider=new OpenAiProvider("fixture","synthetic-key",async()=>Response.json({choices:[{message:{content:JSON.stringify(bad)}}]}));
   await expect(provider.analyzeAnswer(input)).rejects.toThrow();
  }
 });
 it(language+": oversize UTF-8 requests never reach provider",async()=>{
  const send=vi.fn();const provider=new OpenAiProvider("fixture","synthetic-key",send);
  await expect(provider.analyzeAnswer({...input,answerBody:"繁".repeat(64000)})).rejects.toThrow("analysis_request_too_large");
  expect(send).not.toHaveBeenCalled();
 });
 }
});
