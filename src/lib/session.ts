import "server-only";
import { cookies } from "next/headers";
import { keyedHash, randomToken } from "./crypto";
import { db } from "./db";

const COOKIE = "byp_session";
const MAX_AGE = 60 * 60 * 24 * 180;

/** The anonymous account behind this browser's cookie, or null. */
export async function currentUser(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const { rows } = await db().query<{ id: string }>("select id from users where token_hash = $1", [keyedHash("session", token)]);
  return rows[0]?.id ?? null;
}

/** Creates the anonymous account on first use. Only call from a route handler. */
export async function ensureUser(): Promise<string> {
  const existing = await currentUser();
  if (existing) {
    await db().query("update users set last_seen_at = now() where id = $1", [existing]);
    return existing;
  }
  const token = randomToken();
  const { rows } = await db().query<{ id: string }>("insert into users (token_hash) values ($1) returning id", [keyedHash("session", token)]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE_COOKIE !== "1",
  });
  return rows[0]!.id;
}

export async function deleteCurrentUser(): Promise<boolean> {
  const id = await currentUser();
  (await cookies()).delete(COOKIE);
  if (!id) return false;
  await db().query("delete from users where id = $1", [id]);
  return true;
}
