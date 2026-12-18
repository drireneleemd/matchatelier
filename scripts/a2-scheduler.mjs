import {pathToFileURL} from "node:url";
/** @param {Record<string,string|undefined>} env */
export async function tickWorkers(env=process.env,send=fetch) {
 const origin=new URL(env.A2_WORKER_ORIGIN??"");
 if(origin.protocol!=="https:"||origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash||!env.CRON_SECRET||!env.JOBS_WORKER_SECRET)throw Error("configuration_invalid");
 const results=[],failures=[];
 for(const [path,secret,method] of [["transcription",env.JOBS_WORKER_SECRET,"POST"],["analysis",env.CRON_SECRET,"POST"],["health",env.CRON_SECRET,"GET"]]) {
  try {
   const response=await send(new URL("/api/jobs/"+path,origin),{method,headers:{authorization:`Bearer ${secret}`},redirect:"error",signal:AbortSignal.timeout(280000)});
   if(!response.ok)throw Error("http_"+response.status);
   const result=await response.json();
   const outcome=result.kind??result.status;
   if(method==="POST"&&!["idle","checkpointed","delivered","succeeded"].includes(outcome))throw Error("worker_not_successful");
   if(method==="GET"&&result.healthy!==true)throw Error("queue_unhealthy");
   results.push({worker:path,outcome:method==="GET"?"healthy":outcome});
  }catch(error){failures.push(error instanceof Error&&/^http_[0-9]{3}$/.test(error.message)?error.message:"worker_failed");}
 }
 if(failures.length)throw Error(failures.join(","));
 return results;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{console.log(JSON.stringify(await tickWorkers()));}catch{console.error("A2 worker/queue alarm: inspect aggregate health and workflow status. No payload logged.");process.exitCode=1;}
}
