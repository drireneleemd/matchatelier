import {describe,it,expect} from "vitest";
import {parseQuestionCount,summaryEligible} from "@/lib/sessions/length";
describe("session length",()=>{
 it("accepts exactly 1-6, rejects coercion and tampering",()=>{
 for(let n=1;n<=6;n++){expect(parseQuestionCount(n)).toBe(n);expect(parseQuestionCount(String(n))).toBe(n);}
 for(const n of [null,undefined,"",0,7,-1,1.5,"1e0"," 1",true,[],{}])expect(()=>parseQuestionCount(n)).toThrow();
 });
 it("summary requires exactly six completed, not six selected",()=>{for(let n=0;n<=7;n++)expect(summaryEligible(n)).toBe(n===6);});
});
