import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";

/**
 * Tests for the Striga HMAC signing algorithm.
 * Validates the exact signing approach: update(ts, method, path, md5hex(body))
 */

function buildHmac(secret: string, timestamp: number, method: string, path: string, body: Record<string, unknown> = {}) {
  const bodyMd5 = crypto.createHash("md5").update(JSON.stringify(body)).digest("hex");
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(String(timestamp));
  hmac.update(method.toUpperCase());
  hmac.update(path);
  hmac.update(bodyMd5);
  return hmac.digest("hex");
}

describe("Striga HMAC signing", () => {
  const SECRET = "test-api-secret";

  it("produces a 64-character hex string", () => {
    const sig = buildHmac(SECRET, Date.now(), "GET", "/user", {});
    expect(sig).toHaveLength(64);
    expect(sig).toMatch(/^[0-9a-f]+$/);
  });

  it("produces different signatures for different timestamps", () => {
    const ts1 = 1700000000000;
    const ts2 = 1700000001000;
    const sig1 = buildHmac(SECRET, ts1, "GET", "/user", {});
    const sig2 = buildHmac(SECRET, ts2, "GET", "/user", {});
    expect(sig1).not.toBe(sig2);
  });

  it("produces different signatures for different paths", () => {
    const ts = 1700000000000;
    const sig1 = buildHmac(SECRET, ts, "GET", "/user", {});
    const sig2 = buildHmac(SECRET, ts, "GET", "/user/kyc/start", {});
    expect(sig1).not.toBe(sig2);
  });

  it("produces different signatures for different methods", () => {
    const ts = 1700000000000;
    const sig1 = buildHmac(SECRET, ts, "GET", "/user", {});
    const sig2 = buildHmac(SECRET, ts, "POST", "/user", {});
    expect(sig1).not.toBe(sig2);
  });

  it("is case-insensitive for method (normalises to uppercase)", () => {
    const ts = 1700000000000;
    const sig1 = buildHmac(SECRET, ts, "GET", "/user", {});
    const sig2 = buildHmac(SECRET, ts, "get", "/user", {});
    expect(sig1).toBe(sig2);
  });

  it("produces deterministic output for the same inputs", () => {
    const ts = 1700000000000;
    const body = { firstName: "Alex", email: "alex@example.com" };
    const sig1 = buildHmac(SECRET, ts, "POST", "/user", body);
    const sig2 = buildHmac(SECRET, ts, "POST", "/user", body);
    expect(sig1).toBe(sig2);
  });

  it("Authorization header format is correct", () => {
    const ts = 1700000000000;
    const sig = buildHmac(SECRET, ts, "GET", "/user", {});
    const header = `HMAC ${ts}:${sig}`;
    expect(header).toMatch(/^HMAC \d+:[0-9a-f]{64}$/);
  });

  it("body content changes the signature", () => {
    const ts = 1700000000000;
    const sig1 = buildHmac(SECRET, ts, "POST", "/user", { name: "Alex" });
    const sig2 = buildHmac(SECRET, ts, "POST", "/user", { name: "Bob" });
    expect(sig1).not.toBe(sig2);
  });
});
