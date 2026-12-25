import { DefaultSession } from "next-auth";

type AppUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  profile_pic?: string | null;
  name?: string | null;
};

declare module "next-auth" {
  interface Session {
    user?: AppUser & DefaultSession["user"];
    accessToken?: string;
    sessionId?: string;
    generation?: number;
    error?: "RefreshAccessTokenError" | "RefreshUnavailable";
  }

  interface User extends AppUser {
    accessToken: string;
    refreshToken: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    lastRotationAt?: number;
    user?: AppUser & DefaultSession["user"];
    accessToken?: string;
    refreshToken?: string;
    sessionId?: string;
    generation?: number;
    error?: "RefreshAccessTokenError" | "RefreshUnavailable";
  }
}
