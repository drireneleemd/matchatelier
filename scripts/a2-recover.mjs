import {pathToFileURL} from "node:url";
/** @param {Record<string,string|undefined>} env */
export async function recover(env=process.env,send=fetch) {
 const origin=new URL(env.SUPABASE_URL??"");
 const job=env.A2_RECOVERY_JOB,request=env.A2_RECOVERY_REQUEST,operator=env.A2_RECOVERY_OPERATOR,action=env.A2_RECOVERY_ACTION,reason=env.A2_RECOVERY_REASON;
 const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
 if(origin.protocol!=="https:"||origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash||
 !env.SUPABASE_SERVICE_ROLE_KEY||![job,request,operator].every(v=>uuid.test(v??""))||
 !["retry","release"].includes(action)||!/^[a-z0-9_]{3,80}$/.test(reason??""))throw Error("recovery_configuration_invalid");
 if(env.A2_RECOVERY_CONFIRM!==job)throw Error("recovery_confirmation_required");
 const response=await send(new URL("/rest/v1/rpc/a2_recover_job",origin),{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),
 headers:{"Content-Type":"application/json",apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:`Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`},
 body:JSON.stringify({p_job:job,p_request:request,p_operator:operator,p_action:action,p_reason:reason})});
 if(!response.ok)throw Error("recovery_failed");
 if(await response.json()!==action)throw Error("recovery_receipt_invalid");
 return {result:action};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
 try{console.log(JSON.stringify(await recover()));}catch{console.error("A2 recovery refused or failed; inspect state privately. No payload logged.");process.exitCode=1;}
}
