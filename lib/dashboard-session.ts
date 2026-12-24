"use client";

import type { Session } from "next-auth";
import { signOut, type useSession } from "next-auth/react";

type Update = ReturnType<typeof useSession>["update"];
const pending = new Map<string, Promise<string | null>>();

// Serialize cookie writes across tabs. The server compares the observed
// session and generation again after the lock, before calling Django.
async function withSessionLock<T>(action: () => Promise<T>): Promise<T> {
  if (navigator.locks) return await navigator.locks.request("dashboard-session", action);
  return action();
}

export function renewSession(session: Session, update: Update) {
  const { sessionId, generation } = session;
  const key = JSON.stringify([sessionId, generation]);
  const active = pending.get(key);
  if (active) return active;
  const renewal = withSessionLock(async () => {
    const result = await update({ forceRefresh: true, sessionId, generation });
    // Never replay a request as another login.
    if (!result || result.sessionId !== sessionId || result.error) return null;
    return result.accessToken ?? null;
  }).finally(() => pending.delete(key));
  pending.set(key, renewal);
  return renewal;
}

export function logoutDashboard() {
  return withSessionLock(() => signOut({ callbackUrl: "/dashboard/login" }));
}
