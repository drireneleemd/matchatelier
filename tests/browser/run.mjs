import assert from "node:assert/strict";
import { createServer } from "node:http";
import { build } from "esbuild";
import { chromium } from "./node_modules/playwright/index.mjs";
const bundle = await build({ stdin: { contents: `
import React from "react";
import { createRoot } from "react-dom/client";
import { LocaleProvider } from "./components/LocaleProvider";
import { TranscriptReview } from "./components/TranscriptReview";
import { AudioRecorder } from "./components/AudioRecorder";
import { RecordingPreflight } from "./components/RecordingPreflight";
window.mountPreflight = locale => createRoot(document.getElementById("root")).render(React.createElement(LocaleProvider,{locale},React.createElement(RecordingPreflight,{enabled:true,idempotencyKey:"fixture",availableCredits:6,startSession:async data=>{window.starts=(window.starts||0)+1;window.selected=data.get("questionCount");}})));
import { CaptureRecovery } from "./lib/audio/capture-recovery";
import * as storage from "./lib/audio/local-capture";
window.mountReview = props => createRoot(document.getElementById("root")).render(React.createElement(TranscriptReview, props));
window.mountLocalizedReview = (locale, props) => { window.localizedRoot ??= createRoot(document.getElementById("root")); window.localizedRoot.render(React.createElement(LocaleProvider,{locale},React.createElement(TranscriptReview,props))); };
window.capture = { CaptureRecovery, ...storage };
window.mount = props => createRoot(document.getElementById("root")).render(React.createElement(AudioRecorder, props));
`, resolveDir: process.cwd(), loader: "tsx" }, bundle: true, write: false, jsx: "automatic",
 plugins: [{ name: "fake-storage-upload-only", setup(b) { b.onResolve({filter: /^@\/lib\/supabase\/client$/}, () => ({ path: "upload", namespace: "fake" }));
 b.onLoad({filter: /.*/, namespace: "fake"}, () => ({contents: 'export const createClient = () => ({ storage: { from: () => ({ uploadToSignedUrl: async () => ({ error: null }) }) } });', loader: "js"})); }}] });
const server = createServer((req,res) => { res.setHeader("Content-Type", req.url === "/bundle.js" ? "text/javascript" : "text/html"); res.end(req.url === "/bundle.js" ? bundle.outputFiles[0].text : '<div id="root"></div><script src="/bundle.js"></script>'); });
await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({headless:true});
const context = await browser.newContext();
async function page() { const p = await context.newPage(); p.on("pageerror", e => { console.error(e); }); await p.goto(url); await p.waitForFunction(() => window.capture); return p; }
try {
 const a = await page(), b = await page();
 await a.evaluate(async () => {
  const { CaptureRecovery } = window.capture; window.c = new CaptureRecovery("native");
  await window.c.begin({attemptId:"native-attempt",sessionId:"native",answerId:"q3",mime:"audio/webm",chunks:[],elapsedMs:0,remainingMs:1000,stopped:false,expiresAt:Date.now()+60000});
  await window.c.append(new Blob(["committed-audio"]),1000);
 });
 assert.match(await b.evaluate(async () => {
  const c = new window.capture.CaptureRecovery("native");
  try { await c.recover(async () => { throw new Error("MUST NOT STOP OWNER"); }); return "unexpected"; } catch(e) { return e.message; }
 }), /Another tab/);
 await a.reload(); await a.waitForFunction(() => window.capture);
 assert.deepEqual(await a.evaluate(async () => {
  const c = new window.capture.CaptureRecovery("native"); const d = await c.recover(async () => {});
  const result = {answer:d.answerId,remaining:c.remaining(),text:await d.chunks[0].text()};
  try { await c.settle(async () => { throw new Error("offline"); }); } catch {}
  if (!(await window.capture.loadCaptures("native")).length) throw new Error("lost bytes");
  await c.settle(async () => ({})); await c.close(); return result;
 }),{answer:"q3",remaining:0,text:"committed-audio"});
 console.log("PASS native IndexedDB reload + cross-tab Web Lock + cap + retry");
 // Real DOM/component, native persistence/locks; media and network deliberately synthetic.
 const ui = await page();
 await ui.evaluate(() => {
  window.ops=[]; window.failFinalize=true;
  window.fetch=async (_url,init) => {
   const body=JSON.parse(init.body); window.ops.push(body);
   if(body.op==="finalize" && window.failFinalize) return new Response(JSON.stringify({error:"offline"}),{status:503});
   return new Response(JSON.stringify(body.op==="begin" ? {attemptId:"ui-attempt",remainingMs:150} : body.op==="upload" ? {path:"p",token:"t"} : {usedMs:1800000,ended:true}));
  };
  const track={readyState:"live",stop(){this.readyState="ended";},onended:null};
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[track],getAudioTracks:()=>[track]})}});
  window.MediaRecorder=class {
   static isTypeSupported(){return true;}
   state="inactive";
   start(){this.state="recording";}
   stop(){this.state="inactive";this.ondataavailable({data:new Blob(["final-partial"])});this.onstop();}
  };
  window.mount({sessionId:"ui",answerId:"q6",usedMs:1799850});
 });
 await ui.getByRole("checkbox").check(); await ui.getByRole("button",{name:"Check microphone",exact:true}).click();
 await ui.getByRole("button",{name:"Record answer",exact:true}).click();
 await ui.getByText("Recording time remaining: 0 seconds.",{exact:false}).waitFor();
 await ui.getByRole("button",{name:"Save recorded answer",exact:true}).click();
 await ui.getByRole("status").filter({hasText:"Something went wrong. Keep this tab open and retry."}).waitFor();
 assert.equal(await ui.evaluate(async()=> (await window.capture.loadCaptures("ui"))[0].chunks.length),1);
 assert.equal(await ui.getByRole("button",{name:"Record answer",exact:true}).count(),0);
 await ui.reload(); await ui.waitForFunction(() => window.capture);
 await ui.evaluate(() => {
  window.ops=[];window.fetch=async (_url,init)=>{const b=JSON.parse(init.body);window.ops.push(b);return new Response(JSON.stringify(b.op==="upload"?{path:"p",token:"t"}:{usedMs:1800000,ended:true}));};
  window.mount({sessionId:"ui",answerId:"q1",usedMs:1800000,ended:true,onRecover:id=>{window.recoveredAnswer=id;}});
 });
 await ui.getByRole("button",{name:"Recover interrupted answer",exact:true}).click();
 await ui.getByRole("status").filter({hasText:"Interrupted answer recovered"}).waitFor();
 assert.equal(await ui.evaluate(()=>window.recoveredAnswer),"q6");
 await ui.getByRole("button",{name:"Save recorded answer",exact:true}).click();
 await ui.getByRole("status").filter({hasText:"Answer saved privately"}).waitFor();
 assert.equal(await ui.evaluate(async()=> (await window.capture.loadCaptures("ui")).length),0);
 assert.ok(await ui.getByRole("button",{name:"Record answer",exact:true}).isDisabled());
 console.log("PASS recorder DOM auto-cap -> failed save -> reload -> recover original answer -> save at ended cap");
 const review=await page();
 await review.evaluate(()=>{
  window.reviewCalls=[];
  window.mountReview({review:{id:"review",attemptId:"take",answerId:"q",rawText:"um raw",confirmedText:null,revision:2,durationMs:60000},
   onConfirm:async(id,revision,text)=>{window.reviewCalls.push({id,revision,text});return {ok:false,message:"Transcript changed. Refresh before confirming again."};}});
 });
 await review.getByLabel("Transcript for feedback",{exact:true}).fill("uh corrected um erm");
 await review.getByRole("button",{name:"Confirm transcript",exact:true}).click();
 await review.getByRole("status").filter({hasText:"Transcript changed"}).waitFor();
 assert.equal(await review.getByLabel("Transcript for feedback",{exact:true}).inputValue(),"uh corrected um erm");
 assert.deepEqual(await review.evaluate(()=>window.reviewCalls),[{id:"review",revision:2,text:"uh corrected um erm"}]);
 await review.getByText("Fillers detected in transcript (um / uh / erm): 3",{exact:false}).waitFor();
 await review.getByText("including pauses",{exact:false}).waitFor();
 const success=await page();
 await success.evaluate(()=>window.mountReview({review:{id:"confirmed",attemptId:"take",answerId:"q",rawText:"um original",confirmedText:null,revision:0,durationMs:60000},
  onConfirm:async()=>({ok:true,message:"Transcript confirmed."})}));
 await success.getByRole("button",{name:"Confirm transcript",exact:true}).click();
 await success.getByRole("button",{name:"Transcript confirmed",exact:true}).waitFor();
 assert.ok(await success.getByLabel("Transcript for feedback",{exact:true}).isDisabled());
 console.log("PASS transcript DOM edit + metric labels + stale rejection retains edits + confirmed state");

 const bilingual=await page();
 await bilingual.evaluate(()=>{
  window.localizedProps={review:{id:"bilingual",attemptId:"take",answerId:"q",rawText:"um My original English answer.",confirmedText:null,revision:0,durationMs:60000},onConfirm:async()=>({ok:true,message:"Transcript confirmed."})};
  window.mountLocalizedReview("zh-Hant",window.localizedProps);
 });
 await bilingual.getByRole("button",{name:"確認逐字稿",exact:true}).waitFor();
 await bilingual.getByLabel("用於回饋的逐字稿",{exact:true}).fill("uh My edited English answer.");
 await bilingual.evaluate(()=>window.mountLocalizedReview("en",window.localizedProps));
 await bilingual.getByRole("button",{name:"Confirm transcript",exact:true}).waitFor();
 assert.equal(await bilingual.getByLabel("Transcript for feedback",{exact:true}).inputValue(),"uh My edited English answer.");
 await bilingual.evaluate(()=>window.mountLocalizedReview("zh-Hant",window.localizedProps));
 assert.equal(await bilingual.getByLabel("用於回饋的逐字稿",{exact:true}).inputValue(),"uh My edited English answer.");
 console.log("PASS bilingual live locale switch preserves edited performance text");
 for(const locale of ["en","zh-Hant"]) {
  const setup=await page();
  await setup.evaluate(locale=>window.mountPreflight(locale),locale);
  const select=setup.locator('select[name="questionCount"]');
  await select.waitFor();
  assert.equal(await setup.getByRole("dialog").count(),0);
  for(const count of ["4","5","6","1"]) {
   await select.selectOption(count);
   const modal=setup.getByRole("dialog");
   await modal.waitFor();
   assert.match(await modal.innerText(),locale==="en"?(Number(count)<5?/Per-answer feedback only/:/Per-question feedback plus/):(Number(count)<5?/僅提供逐題回饋/:/另提供綜合評估/));
   assert.match(await modal.innerText(),/30/);
   assert.ok(await modal.locator('button[type="submit"]').isDisabled());
   assert.equal(await setup.evaluate(()=>window.starts||0),0);
   await modal.getByRole("button",{name:locale==="en"?"Cancel":"取消",exact:true}).click();
  }
  await setup.getByRole("button",{name:locale==="en"?"Continue":"繼續",exact:true}).click();
  await setup.getByRole("dialog").waitFor();
  await setup.keyboard.press("Escape");
  assert.equal(await setup.getByRole("dialog").count(),0);
  assert.equal(await setup.evaluate(()=>window.starts||0),0);
 }
 console.log("PASS bilingual selector popup 1/4/5/6 + Continue/Escape/cancel; no reservation or premature Start");

 // Native MediaRecorder + decodable oscillator stream + actual HTML audio playback.
 for (const locale of ["en","zh-Hant"]) {
  const mic = await page();
  await mic.evaluate(() => localStorage.clear());
  async function mountMic() {
   await mic.evaluate(locale => {
    window.deviceVersion = window.deviceVersion || "one";
    window.networkCalls=0; window.fetch=async()=>{window.networkCalls++;throw Error("no preflight network");};
    const devices = new EventTarget();
    devices.enumerateDevices=async()=>[{kind:"audioinput",deviceId:window.deviceVersion,groupId:"g"}];
    devices.getUserMedia=async()=>{
     if(window.denyMic) throw new DOMException("denied","NotAllowedError");
     const ac=new AudioContext(); window.ac=ac;
     const oscillator=ac.createOscillator(); const dest=ac.createMediaStreamDestination();
     oscillator.connect(dest);oscillator.start();ac.resume();
     const track=dest.stream.getAudioTracks()[0];
     track.getSettings=()=>({deviceId:window.deviceVersion});
     window.lastTrack=track; return dest.stream;
    };
    Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:devices});
    window.mountPreflight(locale);
   },locale);
   await mic.getByRole("button",{name:locale==="en"?"Continue":"繼續",exact:true}).click();
   await mic.locator('[name="recordingConsent"]').check();
  }
  async function recordReplay() {
   const toggle=mic.getByRole("button",{name:locale==="en"?"Test my microphone":"測試我的麥克風",exact:true});
   await toggle.click();
   const stop=mic.getByRole("button",{name:locale==="en"?"Stop microphone test":"停止麥克風測試",exact:true});
   await stop.waitFor();
   assert.match(await stop.innerText(),/■/);
   await mic.waitForTimeout(650);
   await stop.click();
   await mic.locator("audio").waitFor();
   assert.ok(await mic.locator('[name="micPreflight"]').isDisabled());
   await mic.locator("audio").evaluate(async audio=>{await audio.play();});
   await mic.waitForFunction(()=>document.querySelector("audio")?.currentTime>0);
   await mic.waitForFunction(()=>!document.querySelector('[name="micPreflight"]').disabled);
   await mic.locator('[name="micPreflight"]').check();
   assert.equal(await mic.evaluate(()=>window.lastTrack.readyState),"ended");
   assert.equal(await mic.evaluate(()=>window.networkCalls),0);
  }
  await mountMic();
  await recordReplay();
  assert.ok(await mic.locator('button[type="submit"]').isDisabled());
  await mic.locator("fieldset input").check();
  assert.ok(await mic.locator('button[type="submit"]').isEnabled());
  await mic.locator('button[type="submit"]').click();
  await mic.waitForFunction(()=>window.starts===1);
  // New session: environment remembered, but recording/playback confirmation never reused.
  await mic.reload(); await mic.waitForFunction(()=>window.capture);
  await mountMic();
  assert.ok(await mic.locator('button[type="submit"]').isDisabled());
  await recordReplay();
  assert.equal(await mic.locator("fieldset").count(),0);
  assert.ok(await mic.locator('button[type="submit"]').isEnabled());
  await mic.evaluate(()=>{window.deviceVersion="two";navigator.mediaDevices.dispatchEvent(new Event("devicechange"));});
  // Native EventTarget updates are batched; await the React commit, not a fixed delay.
  await mic.waitForFunction(()=>document.querySelector('button[type="submit"]').disabled);
  assert.ok(await mic.locator('button[type="submit"]').isDisabled());
  await recordReplay();
  assert.equal(await mic.locator("fieldset").count(),1);
  assert.ok(await mic.locator('button[type="submit"]').isDisabled());
  await mic.getByRole("button",{name:locale==="en"?"Cancel":"取消",exact:true}).click();
  await mic.getByRole("button",{name:locale==="en"?"Continue":"繼續",exact:true}).click();
  await mic.locator('[name="recordingConsent"]').check();
  await mic.evaluate(()=>{window.denyMic=true;});
  await mic.getByRole("button",{name:locale==="en"?"Test my microphone":"測試我的麥克風",exact:true}).click();
  await mic.getByRole("status").filter({hasText:locale==="en"?"We could not access your microphone":"無法使用麥克風"}).waitFor();
  assert.ok(await mic.locator('button[type="submit"]').isDisabled());
  assert.equal(await mic.evaluate(()=>window.networkCalls),0);
  await mic.close();
 }
 console.log("PASS native microphone toggle, decoded playback, checkbox gate, per-session reset, remembered environment, device change and denial (en/zh-Hant)");

} finally { await context.close(); await browser.close(); await new Promise(resolve=>server.close(resolve)); }
