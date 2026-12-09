// Small formatting helpers safe for both server and client.

export function formatMoney(amount: string | number, currency: string): string {
  const n = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(n)) return `${currency} ${amount}`;
  return `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDateTime(d: string | Date): string {
  return new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
}

export function formatDate(d: string | Date): string {
  return new Date(d).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" });
}

export function scoreBand(score: number | undefined): "good" | "average" | "poor" | "na" {
  if (score === undefined || score === null) return "na";
  if (score >= 90) return "good";
  if (score >= 50) return "average";
  return "poor";
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}
