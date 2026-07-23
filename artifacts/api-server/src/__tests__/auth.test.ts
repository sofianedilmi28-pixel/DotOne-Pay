import { describe, it, expect, vi } from "vitest";
import {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  validateEmail,
  validatePassword,
  COOKIE_NAME,
} from "../services/auth";

describe("auth service", () => {
  // ── Password hashing ────────────────────────────────────────────────────────
  describe("hashPassword / verifyPassword", () => {
    it("produces a hash that verifies correctly", async () => {
      const password = "TestPass123";
      const hash = await hashPassword(password);
      expect(hash).not.toBe(password);
      expect(hash.startsWith("$2")).toBe(true); // bcrypt prefix
      await expect(verifyPassword(password, hash)).resolves.toBe(true);
    });

    it("rejects wrong password", async () => {
      const hash = await hashPassword("CorrectPass1");
      await expect(verifyPassword("WrongPass1", hash)).resolves.toBe(false);
    });

    it("produces different hashes for the same password (salted)", async () => {
      const h1 = await hashPassword("SamePass1");
      const h2 = await hashPassword("SamePass1");
      expect(h1).not.toBe(h2);
    });
  });

  // ── JWT ─────────────────────────────────────────────────────────────────────
  describe("signToken / verifyToken", () => {
    it("round-trips a valid payload", () => {
      const payload = { userId: 42, email: "test@example.com", role: "user" as const };
      const token = signToken(payload);
      const decoded = verifyToken(token);
      expect(decoded.userId).toBe(42);
      expect(decoded.email).toBe("test@example.com");
      expect(decoded.role).toBe("user");
    });

    it("throws on a tampered token", () => {
      const token = signToken({ userId: 1, email: "a@b.com", role: "user" });
      const [header, payload, sig] = token.split(".");
      const tampered = `${header}.${payload}.invalidsig`;
      expect(() => verifyToken(tampered)).toThrow();
    });

    it("returns correct COOKIE_NAME", () => {
      expect(COOKIE_NAME).toBe("dotone_token");
    });
  });

  // ── Validation ──────────────────────────────────────────────────────────────
  describe("validateEmail", () => {
    it("accepts valid emails", () => {
      expect(validateEmail("user@example.com")).toBe(true);
      expect(validateEmail("user+tag@domain.co.uk")).toBe(true);
    });

    it("rejects invalid emails", () => {
      expect(validateEmail("not-an-email")).toBe(false);
      expect(validateEmail("@domain.com")).toBe(false);
      expect(validateEmail("user@")).toBe(false);
    });
  });

  describe("validatePassword", () => {
    it("accepts strong passwords", () => {
      expect(validatePassword("StrongPass1")).toBeNull();
      expect(validatePassword("MySecure99!")).toBeNull();
    });

    it("rejects too-short passwords", () => {
      expect(validatePassword("Short1")).not.toBeNull();
    });

    it("rejects passwords without uppercase", () => {
      expect(validatePassword("alllowercase1")).not.toBeNull();
    });

    it("rejects passwords without digits", () => {
      expect(validatePassword("AllUpperNoDigit")).not.toBeNull();
    });
  });
});
