import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { env } from "./env";
import { allFindings, type AuditView } from "./audits";
import { CATEGORY_KEYS, METRIC_KEYS, type AiRecommendation, type NormalizedResult } from "./types";

/**
 * Grounded AI recommendations.
 * - Sends ONLY the URL, scores, metrics and findings (no name/email/business/IP).
 * - Asks for JSON, validates it with zod, and drops any recommendation whose
 *   linkedFindingIds don't exist in this audit (proof of grounding).
 * - 30 s timeout, one retry.
 */

export const SYSTEM_PROMPT = `You are a website consultant writing for a non-technical business owner.
You receive measured results from Google PageSpeed Insights as JSON.
Rules:
- Use ONLY the findings, scores and metrics provided. Do not mention any issue, score or check that is not in the input.
- Never invent or change numbers. If you mention a number, copy it exactly.
- Every recommendation must list the finding ids it is based on in linkedFindingIds, using ids from the input only.
- Priority: high = large impact on speed, search visibility or users (usually high-severity findings or poor core metrics); medium = moderate; low = minor or polish.
- Give 3-8 recommendations total (fewer only if there are fewer findings). Plain words, no jargon without a short explanation. No guarantees about rankings or revenue.
- Output valid JSON only, matching the schema. No markdown, no extra text.

JSON schema:
{
  "summary": "2-4 plain sentences about the site's overall state",
  "recommendations": [
    {
      "priority": "high" | "medium" | "low",
      "title": "short title",
      "action": "What to do, in 1-2 sentences",
      "businessReason": "Why it helps the business, 1 sentence",
      "linkedFindingIds": ["finding-id", "..."]
    }
  ]
}`;

const TIMEOUT_MS = 30_000;
const MAX_FINDINGS = 40;

const DEFAULT_MODELS = {
  anthropic: "claude-opus-5-5",
  gemini: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  groq: "openai/gpt-oss-120b",
} as const;

// OpenAI-compatible chat completion endpoints.
const OPENAI_COMPATIBLE_URLS = {
  openai: "https://api.openai.com/v1/chat/completions",
  groq: "https://api.groq.com/openai/v1/chat/completions",
} as const;

const aiOutputSchema = z.object({
  summary: z.string().min(1).max(2000),
  recommendations: z
    .array(
      z.object({
        priority: z.enum(["high", "medium", "low"]),
        title: z.string().min(1).max(200),
        action: z.string().min(1).max(800),
        businessReason: z.string().min(1).max(500),
        linkedFindingIds: z.array(z.string().max(200)).max(20),
      }),
    )
    .max(12),
});

// JSON Schema used for Anthropic structured outputs (mirrors aiOutputSchema).
const AI_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "recommendations"],
  properties: {
    summary: { type: "string" },
    recommendations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["priority", "title", "action", "businessReason", "linkedFindingIds"],
        properties: {
          priority: { type: "string", enum: ["high", "medium", "low"] },
          title: { type: "string" },
          action: { type: "string" },
          businessReason: { type: "string" },
          linkedFindingIds: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
};

export class AiError extends Error {}

/** The compact, personal-data-free payload sent to the LLM. */
export function buildAiInput(audit: Pick<AuditView, "url" | "mobile" | "desktop">) {
  const strategyBlock = (r: NormalizedResult | null) =>
    r
      ? {
          scores: Object.fromEntries(CATEGORY_KEYS.filter((k) => r.scores[k] !== undefined).map((k) => [k, r.scores[k]])),
          metrics: Object.fromEntries(
            METRIC_KEYS.filter((k) => r.metrics[k]?.displayValue).map((k) => [k, r.metrics[k]!.displayValue]),
          ),
        }
      : "not available";

  return {
    url: audit.url,
    mobile: strategyBlock(audit.mobile),
    desktop: strategyBlock(audit.desktop),
    findings: allFindings(audit)
      .slice(0, MAX_FINDINGS)
      .map((f) => ({
        id: f.id,
        category: f.category,
        title: f.title,
        description: f.description.slice(0, 300),
        displayValue: f.displayValue,
        severity: f.severity,
      })),
  };
}

function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1) throw new AiError("No JSON object in AI response");
  return JSON.parse(trimmed.slice(start, end + 1));
}

// ---------- providers ----------

async function callAnthropic(model: string, apiKey: string, userContent: string): Promise<string> {
  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 0 });
  const response = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    // Server-side fallback: if the model declines, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // Low effort keeps latency inside our 30 s budget for this simple, well-specified task.
    output_config: { effort: "low", format: { type: "json_schema", schema: AI_JSON_SCHEMA } },
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userContent }],
  });
  if (response.stop_reason === "refusal") throw new AiError("Model declined the request");
  const text = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  if (!text) throw new AiError(`Empty AI response (stop_reason=${response.stop_reason})`);
  return text;
}

async function callGemini(model: string, apiKey: string, userContent: string): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: userContent }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new AiError(`Gemini HTTP ${res.status}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new AiError("Empty Gemini response");
  return text;
}

/** OpenAI Chat Completions format - also used by Groq, which exposes the same API. */
async function callOpenAICompatible(
  endpoint: string,
  model: string,
  apiKey: string,
  userContent: string,
): Promise<string> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new AiError(`LLM HTTP ${res.status} from ${new URL(endpoint).host}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? "";
  if (!text) throw new AiError("Empty chat-completion response");
  return text;
}

// ---------- main entry ----------

export interface AiResult {
  summary: string;
  recommendations: AiRecommendation[];
  model: string;
  provider: string;
}

export async function generateRecommendations(audit: Pick<AuditView, "url" | "mobile" | "desktop">): Promise<AiResult> {
  const { LLM_PROVIDER: provider, LLM_API_KEY: apiKey, LLM_MODEL } = env();
  const model = LLM_MODEL || DEFAULT_MODELS[provider];
  const input = buildAiInput(audit);
  const knownIds = new Set(input.findings.map((f) => f.id));
  const userContent = `Here are the measured results as JSON:\n${JSON.stringify(input)}`;

  const call =
    provider === "anthropic"
      ? callAnthropic
      : provider === "gemini"
        ? callGemini
        : (m: string, k: string, c: string) => callOpenAICompatible(OPENAI_COMPATIBLE_URLS[provider], m, k, c);

  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await call(model, apiKey, userContent);
      const parsed = aiOutputSchema.parse(extractJson(raw));

      // Grounding check: keep only ids that exist in this audit; drop recs with none left.
      const recommendations = parsed.recommendations
        .map((r) => ({ ...r, linkedFindingIds: [...new Set(r.linkedFindingIds.filter((id) => knownIds.has(id)))] }))
        .filter((r) => r.linkedFindingIds.length > 0)
        .slice(0, 8);

      if (knownIds.size > 0 && recommendations.length === 0) {
        throw new AiError("No grounded recommendations in AI response");
      }
      return { summary: parsed.summary.trim(), recommendations, model, provider };
    } catch (err) {
      lastError = err;
      console.error(`[ai] attempt ${attempt} failed:`, err instanceof Error ? err.message : err);
    }
  }
  throw lastError instanceof Error ? lastError : new AiError("AI generation failed");
}
