import { recordAiUsage } from "./ai-telemetry";

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export type GeminiMessage = {
  role: "user" | "model";
  parts: GeminiPart[];
};

export interface GeminiRouterNodeSpec {
  name: string;
  displayName: string;
  tierLabel: string;
  roleTag: string;
  latencyLabel: string;
  contextTokens: string;
  statusLabel: string;
  description: string;
}

export const GEMINI_MODEL_SPECS: GeminiRouterNodeSpec[] = [
  {
    name: "gemini-3.6-flash",
    displayName: "Gemini 3.6 Flash",
    tierLabel: "Primary Node",
    roleTag: "Primary Speed & Depth",
    latencyLabel: "~350ms",
    contextTokens: "1,048,576",
    statusLabel: "Active Serving",
    description:
      "Model default berlatensi rendah untuk ringkasan materi, kuis interaktif, dan tutor akademik.",
  },
  {
    name: "gemini-3.7-flash",
    displayName: "Gemini 3.7 Flash",
    tierLabel: "Failover 1",
    roleTag: "Standby",
    latencyLabel: "Hot Standby",
    contextTokens: "1,048,576",
    statusLabel: "Hot Standby",
    description:
      "Rute redundansi generasi 3.7 jika model utama mengalami antrean rate limit (429).",
  },
  {
    name: "gemini-3.8-flash",
    displayName: "Gemini 3.8 Flash",
    tierLabel: "Failover 2",
    roleTag: "Standby",
    latencyLabel: "Hot Standby",
    contextTokens: "1,048,576",
    statusLabel: "Hot Standby",
    description:
      "Jalur failover sekunder berkapasitas tinggi untuk menjaga stabilitas saat jam sibuk kuliah.",
  },
  {
    name: "gemini-3.1-flash-lite",
    displayName: "Gemini 3.1 Flash Lite",
    tierLabel: "Safety Net",
    roleTag: "Ultra-Light",
    latencyLabel: "Ultra-Light",
    contextTokens: "1,048,576",
    statusLabel: "Emergency Net",
    description:
      "Node pemulihan beban ringan untuk memastikan setiap interaksi mahasiswa tetap tuntas.",
  },
];

export const GEMINI_MODELS = [
  ...GEMINI_MODEL_SPECS.map((spec) => spec.name),
  "gemini-flash-latest",
];

async function executeGeminiRequest(
  contents: GeminiMessage[],
  systemInstruction: string | undefined,
  errorPrefix: string
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum dikonfigurasi di environment variable.");
  }

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: 0.65,
      topP: 0.95,
      thinkingConfig: {
        thinkingBudget: 0,
      },
    },
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  let lastError = "";

  for (const model of GEMINI_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        const usage = data?.usageMetadata;
        await recordAiUsage(
          model,
          usage?.promptTokenCount || 0,
          usage?.candidatesTokenCount || 0,
          false
        ).catch(() => {});

        return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      }

      const errorText = await res.text();
      if (res.status === 429) {
        await recordAiUsage(model, 0, 0, true).catch(() => {});
      }
      lastError = `[${model}] ${res.status}: ${errorText}`;
      console.warn(`Gemini call failed with ${model}:`, res.status, errorText);

      // If 400 Bad Request (e.g. invalid argument / unsupported mime), don't retry identical payload
      if (res.status === 400) {
        throw new Error(`${errorPrefix} (400): ${errorText}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes(`${errorPrefix} (400)`)) {
        throw err;
      }
      lastError = msg;
    }
  }

  if (lastError.includes("429") || lastError.includes("RESOURCE_EXHAUSTED")) {
    throw new Error(
      "Layanan AI sedang sibuk (kuota permintaan tercapai). Mohon tunggu beberapa detik lalu coba lagi."
    );
  }

  throw new Error(`Gagal menghubungi layanan AI: ${lastError}`);
}

export async function callGemini(
  promptOrParts: string | GeminiPart[],
  systemInstruction?: string
): Promise<string> {
  const parts: GeminiPart[] =
    typeof promptOrParts === "string" ? [{ text: promptOrParts }] : promptOrParts;

  return executeGeminiRequest(
    [{ role: "user", parts }],
    systemInstruction,
    "Gemini API Error"
  );
}

export async function callGeminiChat(
  history: GeminiMessage[],
  systemInstruction?: string
): Promise<string> {
  return executeGeminiRequest(history, systemInstruction, "Gemini Chat Error");
}
