import "server-only";
import { z } from "zod";

/**
 * Validated server-side environment variables.
 * Import ONLY from server code (route handlers, server components, lib).
 * The "server-only" import makes the build fail if a client component imports it,
 * so secrets can never be bundled into browser JavaScript.
 *
 * Validation is lazy (on first use) so `next build` works without secrets,
 * but the first request that needs them fails fast with a clear message.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  PAGESPEED_API_KEY: z.string().min(1, "PAGESPEED_API_KEY is required"),
  LLM_API_KEY: z.string().min(1, "LLM_API_KEY is required"),
  LLM_PROVIDER: z.enum(["anthropic", "gemini", "openai", "groq"]).default("anthropic"),
  LLM_MODEL: z.string().optional(),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  APP_URL: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse({
    ...process.env,
    LLM_MODEL: process.env.LLM_MODEL || undefined,
    LLM_PROVIDER: process.env.LLM_PROVIDER || undefined,
  });
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid or missing environment variables:\n${problems}\nSee .env.example.`);
  }
  cached = parsed.data;
  return cached;
}
