"use client";

import { renewSession } from "@/lib/dashboard-session";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useSession } from "next-auth/react";
import { createTokenRefreshService, type TokenRefreshService } from "@/src/features/shared/utils/auth";

export type AuthContext = {
  accessToken: string | null;
  fetchWithAuth: TokenRefreshService["fetchWithAuth"];
  userRole: string | undefined;
  profilePic: string | null;
};

export function useAuth(): AuthContext {
  const { data: session, update } = useSession();
  const accessToken = session?.accessToken ?? null;

  const userRole = (session?.user as { role?: string } | undefined)?.role;

  const profilePic =
    typeof session?.user === "object"
      ? ((session.user as { profile_pic?: string | null }).profile_pic ??
        (session.user as { image?: string | null }).image ??
        null)
      : null;

  // NextAuth changes update's identity while loading. Avoid restarting every
  // dashboard request (including writes) just because a refresh is in flight.
  const updateRef = useRef(update);
  useLayoutEffect(() => { updateRef.current = update; }, [update]);
  const sessionId = session?.sessionId;
  const generation = session?.generation;
  const { fetchWithAuth } = useMemo(
    () =>
      createTokenRefreshService({
        accessToken,
        refreshAccessToken: async () => sessionId
          ? renewSession({ sessionId, generation }, updateRef.current)
          : null,
      }),
    [accessToken, generation, sessionId],
  );

  return { accessToken, fetchWithAuth, userRole, profilePic };
}
