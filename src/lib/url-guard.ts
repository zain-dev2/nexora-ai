import { promises as dns } from "node:dns";
import { isIP } from "node:net";
import type { ErrorCode } from "./errors";
import { ERROR_MESSAGES } from "./errors";

/**
 * Public URL validator with SSRF protection.
 *
 * PageSpeed Insights fetches the site from Google's servers, not ours, but we
 * still validate strictly: it stops our API from being used to probe internal
 * addresses and protects any server-side fetch we add later.
 *
 * Note: this file intentionally does not import "server-only" so it can be
 * unit-tested with node:test. It is only used by server code.
 */

export type UrlGuardResult =
  | { ok: true; url: string; hostname: string }
  | { ok: false; code: ErrorCode; message: string };

type LookupFn = (host: string) => Promise<{ address: string; family: number }[]>;

const MAX_LENGTH = 2048;
const BLOCKED_SUFFIXES = [".local", ".internal", ".localhost", ".lan", ".home.arpa"];
const DNS_TIMEOUT_MS = 5000;

function fail(code: ErrorCode): UrlGuardResult {
  return { ok: false, code, message: ERROR_MESSAGES[code] };
}

// ---------- IPv4 ----------

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

function inCidr4(ipInt: number, base: string, bits: number): boolean {
  const baseInt = ipv4ToInt(base)!;
  const size = 2 ** (32 - bits);
  return ipInt >= baseInt && ipInt < baseInt + size;
}

const PRIVATE_V4: [string, number][] = [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local (incl. cloud metadata 169.254.169.254)
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved + broadcast (covers everything >= 224 with the line above)
];

export function isPrivateIPv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (n === null) return true; // unparseable -> treat as unsafe
  return PRIVATE_V4.some(([base, bits]) => inCidr4(n, base, bits));
}

// ---------- IPv6 ----------

/** Expand an IPv6 string into 8 16-bit numbers, or null if invalid. */
function expandIPv6(ip: string): number[] | null {
  let addr = ip.toLowerCase();
  const zone = addr.indexOf("%");
  if (zone !== -1) addr = addr.slice(0, zone);

  // Embedded IPv4 at the end, e.g. ::ffff:127.0.0.1
  let tail: number[] = [];
  const lastColon = addr.lastIndexOf(":");
  const lastPart = addr.slice(lastColon + 1);
  if (lastPart.includes(".")) {
    const v4 = ipv4ToInt(lastPart);
    if (v4 === null) return null;
    tail = [Math.floor(v4 / 65536), v4 % 65536];
    addr = addr.slice(0, lastColon + 1) + "0:0"; // placeholder, replaced below
  }

  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 && missing !== 0) return null;
  if (missing < 0) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...rest];
  if (groups.length !== 8) return null;
  const nums: number[] = [];
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    nums.push(parseInt(g, 16));
  }
  if (tail.length) {
    nums[6] = tail[0];
    nums[7] = tail[1];
  }
  return nums;
}

export function isPrivateIPv6(ip: string): boolean {
  const g = expandIPv6(ip);
  if (!g) return true; // unparseable -> unsafe
  const allZeroUpTo = (n: number) => g.slice(0, n).every((x) => x === 0);

  if (allZeroUpTo(8)) return true; // :: unspecified
  if (allZeroUpTo(7) && g[7] === 1) return true; // ::1 loopback
  // IPv4-mapped ::ffff:a.b.c.d and IPv4-compatible ::a.b.c.d -> check the IPv4 part
  if (allZeroUpTo(5) && (g[5] === 0xffff || g[5] === 0)) {
    const v4 = `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
    return isPrivateIPv4(v4);
  }
  // NAT64 64:ff9b::/96 embeds IPv4
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) {
    const v4 = `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
    return isPrivateIPv4(v4);
  }
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0] & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local (deprecated)
  if ((g[0] & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // 2001:db8::/32 documentation
  return false;
}

export function isPrivateAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return isPrivateIPv4(ip);
  if (family === 6) return isPrivateIPv6(ip);
  return true;
}

// ---------- main validator ----------

const defaultLookup: LookupFn = (host) => dns.lookup(host, { all: true, verbatim: true });

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Object.assign(new Error("DNS timeout"), { code: "ETIMEOUT" })), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

export async function validatePublicUrl(
  input: string,
  options: { lookup?: LookupFn } = {},
): Promise<UrlGuardResult> {
  if (typeof input !== "string") return fail("INVALID_URL");
  let raw = input.trim();
  if (!raw) return fail("INVALID_URL");
  if (raw.length > MAX_LENGTH) return fail("URL_TOO_LONG");

  // Add https:// when no scheme was given ("example.com" -> "https://example.com").
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  // "example.com:8080" parses as scheme "example.com" - catch that case too.
  else if (/^[^/]+\.[^/]+:\d+/.test(raw) && !/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return fail("INVALID_URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return fail("UNSUPPORTED_SCHEME");
  if (url.href.length > MAX_LENGTH) return fail("URL_TOO_LONG");
  if (url.username || url.password) return fail("CREDENTIALS_IN_URL");
  if (url.port && url.port !== "80" && url.port !== "443") return fail("PORT_NOT_ALLOWED");

  // WHATWG URL already normalizes tricks like http://0x7f000001 or http://2130706433 to 127.0.0.1.
  let hostname = url.hostname.toLowerCase();
  if (hostname.startsWith("[") && hostname.endsWith("]")) hostname = hostname.slice(1, -1);
  if (hostname.endsWith(".")) hostname = hostname.slice(0, -1);
  if (!hostname) return fail("INVALID_URL");

  // IP-literal hosts: allow only public addresses.
  if (isIP(hostname)) {
    if (isPrivateAddress(hostname)) return fail("PRIVATE_ADDRESS");
  } else {
    if (hostname === "localhost" || BLOCKED_SUFFIXES.some((s) => hostname.endsWith(s))) {
      return fail("PRIVATE_ADDRESS");
    }
    if (!hostname.includes(".")) return fail("INVALID_URL");
    if (!/^[a-z0-9.-]+$/.test(hostname) || hostname.split(".").some((l) => !l || l.length > 63)) {
      return fail("INVALID_URL");
    }

    // Resolve and reject if ANY address is private (prevents DNS names pointing at internal IPs).
    const lookup = options.lookup ?? defaultLookup;
    let addresses: { address: string }[];
    try {
      addresses = await withTimeout(lookup(hostname), DNS_TIMEOUT_MS);
    } catch {
      return fail("NOT_FOUND_DNS");
    }
    if (!addresses.length) return fail("NOT_FOUND_DNS");
    if (addresses.some((a) => isPrivateAddress(a.address))) return fail("PRIVATE_ADDRESS");
  }

  url.hash = "";
  return { ok: true, url: url.toString(), hostname };
}
