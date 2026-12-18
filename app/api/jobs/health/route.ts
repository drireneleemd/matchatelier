import {createServiceClient} from "@/lib/supabase/service";
export const runtime="nodejs";
export async function GET(request:Request) {
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!==`Bearer ${secret}`)return Response.json({error:"unauthorized"},{status:401});
 if(process.env.A2_QUEUE_MONITOR_ENABLED!=="true")return Response.json({error:"disabled"},{status:503});
 const db=createServiceClient();
 if(!db)return Response.json({error:"not_configured"},{status:503});
 try {
  const {data,error}=await db.rpc("a2_queue_health");
  if(error||!data)throw Error("health_unavailable");
  const healthy=data.overdue===0&&data.expiredLeases===0&&data.failed===0&&Number(data.monthlyHeldMicrousd)<45000000;
  return Response.json({healthy,...data},{status:healthy?200:503,headers:{"Cache-Control":"no-store"}});
 }catch{return Response.json({error:"health_unavailable"},{status:503});}
}
