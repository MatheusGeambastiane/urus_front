import type { JWT } from "next-auth/jwt";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { env } from "@/lib/env";

type ApiUser = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  profile_pic?: string | null;
};

type LoginResponse = {
  access: string;
  refresh: string;
  user: ApiUser;
};

type SessionUpdate = {
  forceRefresh?: boolean;
  sessionId?: string;
  generation?: number;
};

function expired(token: JWT): JWT {
  return { ...token, accessToken: undefined, refreshToken: undefined, error: "RefreshAccessTokenError" };
}

async function refreshBackendToken(token: JWT): Promise<JWT> {
  if (!token.refreshToken) return expired(token);
  // Updating NextAuth can restart data effects before the original retry
  // finishes. A brand-new 15-minute access token cannot have aged out in
  // those first seconds. Stop a persistent 401 from rotating in a loop.
  if (token.lastRotationAt && Date.now() - token.lastRotationAt < 10_000) {
    if (token.error === "RefreshUnavailable") {
      // A manual retry can recheck the current pair without consuming it.
      return { ...token, error: undefined };
    }
    return { ...token, error: "RefreshUnavailable" };
  }
  try {
    const response = await fetch(`${env.apiBaseUrl}/dashboard/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: token.refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if ([400, 401, 403].includes(response.status)) return expired(token);
    if (!response.ok) throw new Error("Refresh unavailable");
    const { access, refresh } = await response.json();
    if (typeof access !== "string" || !access || typeof refresh !== "string" ||
        !refresh || refresh === token.refreshToken) return expired(token);
    return {
      ...token, accessToken: access, refreshToken: refresh,
      generation: (token.generation ?? 0) + 1, lastRotationAt: Date.now(), error: undefined,
    };
  } catch {
    // A network failure does not prove that the session was revoked.
    return { ...token, error: "RefreshUnavailable" };
  }
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
  },
  events: {
    async signOut({ token }) {
      if (!token?.refreshToken) return;
      // NextAuth clears the local cookie even when the API is unreachable.
      await fetch(`${env.apiBaseUrl}/dashboard/auth/logout/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: token.refreshToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }).catch(() => undefined);
    },
  },
  pages: {
    signIn: "/dashboard/login",
  },
  providers: [
    GoogleProvider({
      clientId: env.googleClientId,
      clientSecret: env.googleClientSecret,
      authorization: {
        params: {
          scope: "openid email profile",
        },
      },
    }),
    CredentialsProvider({
      id: "credentials",
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Informe e-mail e senha.");
        }

        const response = await fetch(
          `${env.apiBaseUrl}/dashboard/auth/login/`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
            }),
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error("E-mail ou senha inválidos.");
        }

        const payload = (await response.json()) as LoginResponse;

        return {
          id: String(payload.user.id),
          email: payload.user.email,
          name: `${payload.user.first_name} ${payload.user.last_name}`,
          firstName: payload.user.first_name,
          lastName: payload.user.last_name,
          role: payload.user.role,
          profile_pic: payload.user.profile_pic ?? null,
          accessToken: payload.access,
          refreshToken: payload.refresh,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google") {
        return true;
      }
      if (!account.id_token) {
        return "/dashboard/login?error=GoogleSignin";
      }

      try {
        const response = await fetch(
          `${env.apiBaseUrl}/dashboard/auth/google/`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id_token: account.id_token }),
            cache: "no-store",
          }
        );

        if (!response.ok) {
          const errorData = (await response.json().catch(() => null)) as {
            detail?: string;
          } | null;
          console.error(
            "[dashboard-google-auth] Backend recusou o login:",
            response.status,
            errorData?.detail ?? "Resposta sem detalhes"
          );
          return "/dashboard/login?error=AccessDenied";
        }

        const payload = (await response.json()) as LoginResponse;
        Object.assign(user, {
          id: String(payload.user.id),
          email: payload.user.email,
          name: `${payload.user.first_name} ${payload.user.last_name}`.trim(),
          firstName: payload.user.first_name,
          lastName: payload.user.last_name,
          role: payload.user.role,
          profile_pic: payload.user.profile_pic ?? user.image ?? null,
          accessToken: payload.access,
          refreshToken: payload.refresh,
        });
        return true;
      } catch (error) {
        console.error(
          "[dashboard-google-auth] Falha ao chamar o backend:",
          error
        );
        return "/dashboard/login?error=GoogleSignin";
      }
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.sessionId = crypto.randomUUID();
        token.generation = 0;
        token.accessToken = user.accessToken;
        token.refreshToken = user.refreshToken;
        token.user = {
          id: user.id,
          email: user.email ?? "",
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          name: user.name,
          profile_pic: user.profile_pic ?? null,
        };

        return token;
      }
      // Existing encrypted cookies predate session IDs.
      token.sessionId ??= `legacy-${token.user?.id}`;
      token.generation ??= 0;
      const forceRefresh =
        trigger === "update" &&
        (session as SessionUpdate | undefined)?.forceRefresh === true;
      if (!forceRefresh) {
        // Server Components call getServerSession with a read-only cookie store.
        // Rotating here would blacklist the browser's refresh token without
        // persisting its replacement. Refresh only through the session route.
        return token;
      }
      const observed = session as SessionUpdate;
      if (observed.sessionId !== token.sessionId || observed.generation !== token.generation) {
        return token;
      }
      return refreshBackendToken(token);
    },
    async session({ session, token }) {
      if (token?.user) {
        session.user = token.user;
      }
      session.accessToken = token.accessToken as string | undefined;
      session.sessionId = token.sessionId;
      session.generation = token.generation;
      session.error = token.error;
      return session;
    },
  },
};
