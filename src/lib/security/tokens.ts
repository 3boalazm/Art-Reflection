import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Guest access tokens (08 §9 "Guests"): the cart and an order's pages are
 * unlocked by a random token kept in an HttpOnly cookie; only its hash is
 * stored, so a database read never yields a usable token.
 */

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function hmacHex(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

/** Constant-time comparison of two hex strings of any length. */
export function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}
