import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "./env";

export const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

/** Keyed hash, with the purpose mixed in so hashes of different kinds can't be compared. */
export const keyedHash = (purpose: string, value: string) =>
  createHmac("sha256", env().SESSION_SECRET).update(`${purpose}\0${value}`).digest("hex");

export const randomToken = () => randomBytes(32).toString("base64url");

export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}
