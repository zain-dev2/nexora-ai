import "server-only";
import { NextResponse } from "next/server";
import { ERROR_MESSAGES, type ErrorCode } from "./errors";

/** Standard error response: { error: { code, message } } with a friendly message. */
export function apiError(code: ErrorCode, status: number, message?: string) {
  return NextResponse.json({ error: { code, message: message ?? ERROR_MESSAGES[code] } }, { status });
}

/** Read a JSON body without throwing on malformed input. */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

/**
 * Wrap a route handler so unexpected exceptions are logged on the server
 * and the browser only receives a generic message (no stack traces, no Prisma errors).
 */
export function safeHandler<Args extends unknown[]>(
  label: string,
  handler: (...args: Args) => Promise<Response>,
) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      // Next.js uses thrown errors for redirect()/notFound(); let those through.
      if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) {
        throw err;
      }
      console.error(`[${label}]`, err);
      return apiError("SERVER_ERROR", 500);
    }
  };
}
