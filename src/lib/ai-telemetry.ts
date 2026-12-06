import { createClient } from "@/lib/supabase/server";

export interface AiDailyTelemetry {
  date: string;
  total_requests: number;
  total_prompt_tokens: number;
  total_candidates_tokens: number;
  total_tokens: number;
  last_model_used: string;
  last_request_at: string;
  error_429_count: number;
}

// 1.500 requests per day on Gemini Free Tier
export const DAILY_REQUEST_LIMIT = 1500;
const DEFAULT_PRIMARY_MODEL = "gemini-3.6-flash";

export async function recordAiUsage(
  model: string,
  promptTokens: number = 0,
  candidatesTokens: number = 0,
  is429: boolean = false
) {
  try {
    const supabase = await createClient();
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const total = (promptTokens || 0) + (candidatesTokens || 0);

    // 1. Prefer atomic security-definer RPC so students can record telemetry safely
    const { error: rpcError } = await supabase.rpc("record_ai_usage_telemetry", {
      p_date: today,
      p_model: model,
      p_prompt_tokens: promptTokens || 0,
      p_candidates_tokens: candidatesTokens || 0,
      p_is_429: is429,
    });

    if (!rpcError) {
      return;
    }

    // 2. Fallback direct upsert if RPC migration is not applied yet
    const { data: existing } = await supabase
      .from("system_settings")
      .select("value")
      .eq("key", `ai_telemetry_${today}`)
      .maybeSingle();

    const current: AiDailyTelemetry = existing?.value || {
      date: today,
      total_requests: 0,
      total_prompt_tokens: 0,
      total_candidates_tokens: 0,
      total_tokens: 0,
      last_model_used: model,
      last_request_at: new Date().toISOString(),
      error_429_count: 0,
    };

    current.total_requests += 1;
    current.total_prompt_tokens += promptTokens;
    current.total_candidates_tokens += candidatesTokens;
    current.total_tokens += total;
    current.last_model_used = model;
    current.last_request_at = new Date().toISOString();
    if (is429) {
      current.error_429_count += 1;
    }

    await supabase.from("system_settings").upsert(
      {
        key: `ai_telemetry_${today}`,
        value: current,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
  } catch (err) {
    console.warn("Failed to record AI telemetry:", err);
  }
}

export async function getAiDailyTelemetry(): Promise<AiDailyTelemetry> {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("system_settings")
      .select("value")
      .eq("key", `ai_telemetry_${today}`)
      .maybeSingle();

    if (data?.value) {
      return data.value as AiDailyTelemetry;
    }
  } catch {
    // fallback
  }

  return {
    date: today,
    total_requests: 0,
    total_prompt_tokens: 0,
    total_candidates_tokens: 0,
    total_tokens: 0,
    last_model_used: DEFAULT_PRIMARY_MODEL,
    last_request_at: new Date().toISOString(),
    error_429_count: 0,
  };
}
