import { timingSafeEqual } from "node:crypto";
import { runTranscriptionWorker } from "@/lib/transcription/runner";
export const runtime="nodejs";
export const maxDuration=300;
export async function POST(request:Request) {
 const secret=process.env.JOBS_WORKER_SECRET?.trim();
 const expected=Buffer.from(`Bearer ${secret??""}`);
 const received=Buffer.from(request.headers.get("authorization")??"");
 if(!secret||secret.length<32||received.length!==expected.length||!timingSafeEqual(received,expected))
  return Response.json({error:"unauthorized"},{status:401});
 if(process.env.A2_TRANSCRIPTION_WORKER_ENABLED!=="true") return Response.json({status:"disabled"},{status:503});
 try{return Response.json(await runTranscriptionWorker());}
 catch{return Response.json({error:"worker_unavailable"},{status:503});}
}
