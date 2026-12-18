import {analysisEnvelope} from "@/lib/ai/bounds";
import { createServiceClient } from "@/lib/supabase/service";
import { createAiProvider } from "@/lib/ai";
import { runAnalysisOnce } from "@/lib/analysis/worker";
export const runtime = "nodejs";
export const maxDuration = 120;
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (process.env.A2_ANALYSIS_WORKER_ENABLED !== "true") return Response.json({ error: "disabled" }, { status: 503 });
  const ceiling = Number(process.env.A2_ANALYSIS_CALL_CEILING_MICROUSD);
  const ai = createAiProvider();
  const db = createServiceClient();
  if (!db || !ai.provider || ai.provider.name === "fake" || !Number.isSafeInteger(ceiling) || ceiling < 1 || ceiling > 1000000) return Response.json({ error: "not_configured" }, { status: 503 });
  try { const reservation=analysisEnvelope(process.env,ai.provider.model,Math.min(ai.config.maxOutputTokens,1400),ceiling);
  return Response.json(await runAnalysisOnce(db, ai.provider, reservation, Math.min(ai.config.maxOutputTokens, 1400))); }
  catch { return Response.json({ error: "worker_unavailable" }, { status: 503 }); }
}
