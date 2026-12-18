import { pathToFileURL } from "node:url";
export async function tickWorkers(env=process.env, send=fetch) {
 const origin=new URL(env.A2_WORKER_ORIGIN ?? "");
 if(origin.protocol!=="https:" || origin.username || origin.password || origin.pathname!=="/" || origin.search || origin.hash || !env.CRON_SECRET) throw new Error("scheduler_configuration_invalid");
 return Promise.all(["transcription","analysis"].map(async kind=>{
  const response=await send(new URL(`/api/jobs/${kind}`,origin),{method:"POST",redirect:"error",headers:{authorization:`Bearer ${env.CRON_SECRET}`},signal:AbortSignal.timeout(130000)});
  if(!response.ok)throw new Error(`scheduler_${kind}_http_${response.status}`);
  const value=await response.json(),result=kind==="analysis"?value.kind:value.status;
  if(!(kind==="analysis"?["idle","checkpointed","delivered"]:["idle","succeeded"]).includes(result))throw new Error(`scheduler_${kind}_not_healthy`);
  return {kind,result};
 }));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
 try {for(let round=0;round<4;round++){
  const outcomes=await tickWorkers();console.log(JSON.stringify({round,outcomes}));
  if(outcomes.every(o=>o.result==="idle"))break;
 }}catch{console.error("A2 scheduler tick failed; inspect job state and configuration. No provider payload logged.");process.exitCode=1;}
}
