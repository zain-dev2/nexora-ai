/**
 * Display names for the configured AI provider, used in the data-sharing notice
 * on the landing page and results page. Kept separate from ai.ts so pages can
 * show the notice without importing the AI client code. No secrets here.
 */
export const PROVIDER_NAMES = {
  anthropic: "Anthropic (Claude)",
  gemini: "Google (Gemini)",
  openai: "OpenAI",
  groq: "Groq",
} as const;

/** Human-readable provider name for the data-sharing notice. */
export function currentProviderName(): string {
  const p = (process.env.LLM_PROVIDER || "anthropic") as keyof typeof PROVIDER_NAMES;
  return PROVIDER_NAMES[p] ?? "our AI provider";
}
