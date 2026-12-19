import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
// Real Next production SSR/actions/navigation; only the external auth/REST boundary is synthetic.
// This is not a live Supabase/RLS acceptance claim.
const ids=["11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222"];
const profiles=new Map(ids.map(id=>[id,{id,display_name:"Synthetic Tester",feedback_language:"en"}]));
const writes=[];
const screenshotDir="artifacts/ui";
await mkdir(screenshotDir,{recursive:true});
const stub=createServer(async(req,res)=>{
 res.setHeader("Content-Type","application/json");
 let owner;try{owner=JSON.parse(Buffer.from((req.headers.authorization??"").split(".")[1],"base64url").toString()).sub;}catch{}
 const url=new URL(req.url,"http://127.0.0.1:54329");
 if(url.pathname==="/auth/v1/user" && profiles.has(owner)){res.end(JSON.stringify({id:owner,email:owner+"@example.test",email_confirmed_at:"2026-12-17T00:00:00Z",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}));return;}
 if(url.pathname==="/rest/v1/profiles"){
  if(req.method==="POST"){
   let body="";for await(const chunk of req)body+=chunk;
   const row=JSON.parse(body);assert.equal(row.id,owner);profiles.set(owner,{...profiles.get(owner),...row});writes.push(row);
   res.end(JSON.stringify(row));return;
  }
  const id=(url.searchParams.get("id")??"").replace("eq.","");
  assert.equal(id,owner);res.end(JSON.stringify(profiles.get(owner)));return;
 }
 res.end(req.headers.accept?.includes("vnd.pgrst.object")?"null":"[]");
});
await new Promise(resolve=>stub.listen(54329,"127.0.0.1",resolve));
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3101"],{stdio:"inherit",env:process.env});
let browser;
try{
 for(let i=0;i<120;i++){try{if((await fetch("http://127.0.0.1:3101/login")).ok)break;}catch{}await delay(500);}
 browser=await chromium.launch();
 async function context(id){
  const ctx=await browser.newContext();
  const exp=Math.floor(Date.now()/1000)+3600;
  const jwt=[{alg:"HS256",typ:"JWT"},{sub:id,exp,aud:"authenticated",role:"authenticated"}].map(x=>Buffer.from(JSON.stringify(x)).toString("base64url")).join(".")+".synthetic";
  const session={access_token:jwt,refresh_token:"synthetic",expires_at:exp,expires_in:3600,token_type:"bearer",user:{id,email:id+"@example.test"}};
  await ctx.addCookies([{name:"sb-127-auth-token",value:"base64-"+Buffer.from(JSON.stringify(session)).toString("base64url"),domain:"127.0.0.1",path:"/"}]);
  return ctx;
 }
 const a=await context(ids[0]),b=await context(ids[1]),page=await a.newPage(),other=await b.newPage();
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:3101/");
 assert.equal(await page.locator("#public-locale").inputValue(),"en");
 await page.locator("#public-locale").selectOption("zh-Hant");
 await page.getByRole("heading",{name:"在住院醫師面試中脫穎而出。",exact:true}).waitFor();
 assert.equal(await page.locator("#public-locale").inputValue(),"zh-Hant");

 assert.equal(await page.locator(".landing-feature").count(),5);
 assert.equal(await page.locator(".landing-value").count(),0);
 assert.equal(await page.locator(".landing-visual-question p").innerText(),"Tell me about a challenging clinical experience and what you learned.");
 assert.equal(await page.locator(".landing-visual-question p").getAttribute("lang"),"en");
 assert.doesNotMatch(await page.locator(".landing-page").innerText(),/\$1,500|1–6|question credits/);

 await page.getByText("根據履歷／個人資料發掘故事與優勢的功能仍在規劃中", {exact:false}).waitFor();
 await page.screenshot({path:screenshotDir+"/landing-zh-Hant.png",fullPage:true});
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.screenshot({path:screenshotDir+"/landing-zh-Hant-mobile.png",fullPage:true});
 await page.setViewportSize({width:1280,height:720});
 await page.locator("#public-locale").selectOption("en");
 await page.getByRole("heading",{name:"Crush your residency interview.",exact:true}).waitFor();

 assert.equal(await page.locator(".landing-feature").count(),5);
 assert.equal(await page.locator(".landing-value").count(),0);
 assert.equal(await page.locator(".landing-visual-question p").innerText(),"Tell me about a challenging clinical experience and what you learned.");
 assert.equal(await page.locator(".landing-visual-question p").getAttribute("lang"),"en");
 assert.doesNotMatch(await page.locator(".landing-page").innerText(),/\$1,500|1–6|question credits/);

 await page.getByText("Get personalized feedback, answer strategy, and story development.",{exact:true}).waitFor();
 await page.getByText("CV/profile-based story and strength discovery is planned", {exact:false}).waitFor();
 await page.getByText("Paid pricing has not been announced.", {exact:false}).waitFor();
 await page.screenshot({path:screenshotDir+"/landing.png",fullPage:true});
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.screenshot({path:screenshotDir+"/landing-mobile.png",fullPage:true});
 await page.setViewportSize({width:1280,height:720});
 await page.goto("http://127.0.0.1:3101/dashboard");
 await page.screenshot({path:screenshotDir+"/dashboard.png",fullPage:true});
 await page.goto("http://127.0.0.1:3101/practice");
 await page.screenshot({path:screenshotDir+"/practice.png",fullPage:true});
 assert.equal(await page.getByText(/on this deployment|allowance is unchanged|no credits were reserved/i).count(),0);
 await page.goto("http://127.0.0.1:3101/feedback");
 await page.screenshot({path:screenshotDir+"/feedback.png",fullPage:true});
 await page.goto("http://127.0.0.1:3101/settings");
 await page.screenshot({path:screenshotDir+"/settings-en.png",fullPage:true});
 await page.locator("#feedbackLanguage").selectOption("zh-Hant");
 await page.locator("form.auth-form button[type=submit]").click();
 await page.getByRole("heading",{name:"帳號設定",exact:true}).waitFor();
 await page.waitForFunction(()=>!document.querySelector('button[type="submit"]').disabled);
 assert.equal(await page.locator("#feedbackLanguage").inputValue(),"zh-Hant");
 assert.equal(await page.locator("#feedbackLanguage option:checked").innerText(),"繁體中文");
 assert.equal(profiles.get(ids[0]).feedback_language,"zh-Hant");
 await page.reload();assert.equal(await page.locator("#feedbackLanguage").inputValue(),"zh-Hant");
 await page.screenshot({path:screenshotDir+"/settings-zh-Hant.png",fullPage:true});
 await page.goto("http://127.0.0.1:3101/story");await page.getByRole("heading",{name:"故事庫",exact:true}).waitFor();
 await other.goto("http://127.0.0.1:3101/settings");await other.getByRole("heading",{name:"Account settings",exact:true}).waitFor();
 assert.equal(await other.locator("#feedbackLanguage").inputValue(),"en");
 await page.goto("http://127.0.0.1:3101/settings");
 await page.locator("#feedbackLanguage").selectOption("en");
 await page.locator("form.auth-form button[type=submit]").click();
 await page.getByRole("heading",{name:"Account settings",exact:true}).waitFor();
 await page.waitForFunction(()=>!document.querySelector('button[type="submit"]').disabled);
 // Director regression: heading changed but uncontrolled select reset to zh-Hant.
 assert.equal(await page.locator("#feedbackLanguage").inputValue(),"en");
 assert.equal(await page.locator("#feedbackLanguage option:checked").innerText(),"English");
 assert.equal(profiles.get(ids[0]).feedback_language,"en");
 await page.locator("form.auth-form").evaluate(form=>form.reset());
 assert.equal(await page.locator("#feedbackLanguage").inputValue(),"en");
 await page.reload();assert.equal(await page.locator("#feedbackLanguage").inputValue(),"en");
 assert.equal(await page.locator("#feedbackLanguage option:checked").innerText(),"English");

 assert.equal(writes.length,4); // public locale preference plus two Settings saves
 // Expanded profile: search, three interests, custom slot, optional scores, save/reload.
 assert.equal(await page.locator("#contactEmail").inputValue(),ids[0]+"@example.test");
 await page.locator("#specialtySearch0").fill("radiology");
 await page.locator("#specialties0").selectOption("Diagnostic Radiology");
 await page.locator("#specialties1").selectOption("Internal Medicine");
 await page.locator("#specialties2").selectOption("other");
 await page.locator("#specialtyOther2").fill("Combined specialty");
 await page.locator("#interviewYear").fill("2027");
 await page.locator("#matchYear").fill("2028");
 await page.locator("#contactEmail").fill("editable@example.test");
 await page.locator("#step1Status").selectOption("pass");
 await page.locator("#step2Ck").fill("250");
 await page.locator("#usceType").selectOption("mixed");
 await page.locator("#usceMonths").fill("3");
 await page.locator("#ecfmgStatus").selectOption("in_progress");
 await page.locator("#trainingStage").selectOption("graduate");
 await page.locator("#useProfileContext").check();
 await page.locator("form.auth-form button[type=submit]").click();
 await page.getByRole("status").waitFor();
 await page.waitForFunction(()=>!document.querySelector('button[type="submit"]').disabled);
 await page.reload();
 assert.equal(await page.locator("#contactEmail").inputValue(),"editable@example.test");
 assert.equal(await page.locator("#step2Ck").inputValue(),"250");
 assert.equal(await page.locator("#usceType").inputValue(),"mixed");
 assert.equal(await page.locator("#usceMonths").inputValue(),"3");
 assert.equal(await page.locator("#ecfmgStatus").inputValue(),"in_progress");
 assert.equal(await page.locator("#trainingStage").inputValue(),"graduate");
 assert.equal(await page.locator("#specialtyOther2").inputValue(),"Combined specialty");
 assert.deepEqual(profiles.get(ids[0]).specialties,["Diagnostic Radiology","Internal Medicine","Combined specialty"]);
 await other.reload();assert.equal(await other.locator("#step2Ck").inputValue(),"");
 // Onboarding reuses the persisted profile and account-prefill contract.
 await page.goto("http://127.0.0.1:3101/onboarding");
 assert.equal(await page.locator("#contactEmail").inputValue(),"editable@example.test");
 assert.equal(await page.locator("#specialties0").inputValue(),"Diagnostic Radiology");
 await page.goto("http://127.0.0.1:3101/settings");
 await page.getByRole("button",{name:"Clear optional profile fields",exact:true}).click();
 await page.locator("form.auth-form button[type=submit]").click();
 await page.waitForFunction(()=>!document.querySelector('button[type="submit"]').disabled);
 await page.reload();
 assert.equal(await page.locator("#contactEmail").inputValue(),"");
 assert.equal(await page.locator("#step2Ck").inputValue(),"");
 assert.equal(await page.locator("#useProfileContext").isChecked(),false);
 for(const id of ["usceType","usceMonths","ecfmgStatus","trainingStage"])assert.equal(await page.locator("#"+id).inputValue(),"");
 assert.deepEqual(profiles.get(ids[0]).specialties,[]);
 assert.deepEqual(errors,[]);
 await a.close();await b.close();
 console.log("PASS production settings action -> SSR layout -> reload/navigation, en/zh-Hant, two-account isolation (synthetic external boundary)");
}finally{await browser?.close();server.kill("SIGTERM");await new Promise(resolve=>stub.close(resolve));}
