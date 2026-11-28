// Encrypting YouTube refresh tokens, and signing local storage links.
// Tokens: AES-256-GCM with TOKEN_KEY (32 random bytes, base64). Stored as "v1:" + base64url(iv | ciphertext | tag),
// which is exactly what Python's cryptography AESGCM produces, so the worker can decrypt it.
import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

function tokenKey() {
  const raw = process.env.TOKEN_KEY;
  if (!raw) throw new Error("TOKEN_KEY is not set. Make one with: openssl rand -base64 32");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("TOKEN_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32)");
  return key;
}

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", tokenKey(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return "v1:" + Buffer.concat([iv, ct, c.getAuthTag()]).toString("base64url");
}

export function decrypt(stored: string) {
  if (!stored.startsWith("v1:")) throw new Error("Unknown token format");
  const buf = Buffer.from(stored.slice(3), "base64url");
  const d = createDecipheriv("aes-256-gcm", tokenKey(), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(buf.length - 16));
  return Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]).toString("utf8");
}

function signingKey() {
  const k = process.env.AUTH_SECRET;
  if (!k) throw new Error("AUTH_SECRET is not set");
  return k;
}

export function sign(text: string) {
  return createHmac("sha256", signingKey()).update(text).digest("base64url");
}

export function verify(text: string, sig: string) {
  const a = Buffer.from(sign(text));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** A short, stable folder name per user, so storage keys never contain the email address. */
export function ownerFolder(email: string) {
  return createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 16);
}
