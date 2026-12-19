import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
export function shouldSkip({branch,message,paths,known=true}) {
 if(branch!=="main" && (/^(wip|draft)(\/|$)/i.test(branch??"") || /^(wip|draft)(\b|:)/i.test(message??""))) return true;
 return known && paths.length>0 && paths.every(p=>/^(docs\/|supabase\/migrations\/)/.test(p) || /^(README|AGENTS)\.md$/.test(p));
}
export function decision(env=process.env,git=(args)=>execFileSync("git",args,{encoding:"utf8"}).trim()) {
 const branch=env.VERCEL_GIT_COMMIT_REF;
 const message=env.VERCEL_GIT_COMMIT_MESSAGE??"";
 if(shouldSkip({branch,message,paths:[],known:false})) return 0;
 try {
  const base=env.VERCEL_GIT_PREVIOUS_SHA;
  if(!base || !/^[a-f0-9]{40}$/.test(base)) return 1;
  const paths=git(["diff","--name-only",base,"HEAD"]).split("\n").filter(Boolean);
  return shouldSkip({branch,message,paths})?0:1;
 } catch {return 1;}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) process.exit(decision());
