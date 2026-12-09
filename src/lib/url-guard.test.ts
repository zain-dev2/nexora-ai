// Run with: npm test   (uses node:test through tsx)
import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePublicUrl } from "./url-guard";

// Fake DNS so tests are fast and don't depend on the network.
const publicLookup = async () => [{ address: "93.184.215.14", family: 4 }];
const privateLookup = async () => [
  { address: "93.184.215.14", family: 4 },
  { address: "10.0.0.7", family: 4 },
];
const failingLookup = async () => {
  throw Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" });
};

test("accepts a valid public domain", async () => {
  const r = await validatePublicUrl("https://example.com/page", { lookup: publicLookup });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.url, "https://example.com/page");
});

test("adds https:// when the scheme is missing", async () => {
  const r = await validatePublicUrl("  example.com  ", { lookup: publicLookup });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.url, "https://example.com/");
});

test("rejects ftp://", async () => {
  const r = await validatePublicUrl("ftp://example.com", { lookup: publicLookup });
  assert.deepEqual(r.ok ? null : r.code, "UNSUPPORTED_SCHEME");
});

test("rejects localhost", async () => {
  const r = await validatePublicUrl("http://localhost", { lookup: publicLookup });
  assert.equal(r.ok ? null : r.code, "PRIVATE_ADDRESS");
});

for (const host of ["127.0.0.1", "10.0.0.5", "169.254.169.254", "192.168.1.1", "172.16.4.4", "0.0.0.0", "100.64.1.1"]) {
  test(`rejects private IPv4 ${host}`, async () => {
    const r = await validatePublicUrl(`http://${host}`, { lookup: publicLookup });
    assert.equal(r.ok ? null : r.code, "PRIVATE_ADDRESS");
  });
}

test("rejects hex-encoded loopback http://0x7f000001", async () => {
  const r = await validatePublicUrl("http://0x7f000001", { lookup: publicLookup });
  assert.equal(r.ok ? null : r.code, "PRIVATE_ADDRESS");
});

for (const host of ["[::1]", "[::]", "[fd00::1]", "[fe80::1]", "[::ffff:127.0.0.1]", "[::ffff:a9fe:a9fe]"]) {
  test(`rejects private IPv6 ${host}`, async () => {
    const r = await validatePublicUrl(`http://${host}/`, { lookup: publicLookup });
    assert.equal(r.ok ? null : r.code, "PRIVATE_ADDRESS");
  });
}

test("rejects user:pass@ credentials", async () => {
  const r = await validatePublicUrl("https://user:pass@example.com", { lookup: publicLookup });
  assert.equal(r.ok ? null : r.code, "CREDENTIALS_IN_URL");
});

test("rejects port 8080", async () => {
  const r = await validatePublicUrl("https://example.com:8080", { lookup: publicLookup });
  assert.equal(r.ok ? null : r.code, "PORT_NOT_ALLOWED");
});

test("allows explicit port 443", async () => {
  const r = await validatePublicUrl("https://example.com:443/", { lookup: publicLookup });
  assert.equal(r.ok, true);
});

test("rejects .internal and .local hostnames", async () => {
  for (const u of ["http://db.internal", "http://printer.local"]) {
    const r = await validatePublicUrl(u, { lookup: publicLookup });
    assert.equal(r.ok ? null : r.code, "PRIVATE_ADDRESS");
  }
});

test("rejects a hostname without a dot", async () => {
  const r = await validatePublicUrl("http://intranet", { lookup: publicLookup });
  assert.equal(r.ok ? null : r.code, "INVALID_URL");
});

test("rejects text that is not a URL", async () => {
  const r = await validatePublicUrl("not a url", { lookup: publicLookup });
  assert.equal(r.ok, false);
});

test("rejects a domain that resolves to a private address", async () => {
  const r = await validatePublicUrl("https://sneaky.example", { lookup: privateLookup });
  assert.equal(r.ok ? null : r.code, "PRIVATE_ADDRESS");
});

test("returns a friendly error for a domain that does not resolve", async () => {
  const r = await validatePublicUrl("https://this-domain-does-not-exist-nexora.invalid", { lookup: failingLookup });
  assert.equal(r.ok ? null : r.code, "NOT_FOUND_DNS");
  if (!r.ok) assert.match(r.message, /couldn't find this website/);
});

test("rejects URLs longer than 2048 characters", async () => {
  const r = await validatePublicUrl("https://example.com/" + "a".repeat(2100), { lookup: publicLookup });
  assert.equal(r.ok ? null : r.code, "URL_TOO_LONG");
});
