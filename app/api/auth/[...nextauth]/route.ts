import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authOptions } from "@/lib/auth-options";

const handler = NextAuth(authOptions);

// A slow session read in another tab must not overwrite the new rotated
// cookie. Only the CSRF-protected session update slides its expiry.
export async function GET(request: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  const response: Response = await handler(request, context);
  if ((await context.params).nextauth[0] === "session" && response.ok) {
    const cookies = response.headers.getSetCookie();
    response.headers.delete("set-cookie");
    for (const cookie of cookies) {
      if (!/^(?:__Secure-)?next-auth\.session-token(?:\.\d+)?=/.test(cookie)) {
        response.headers.append("set-cookie", cookie);
      }
    }
  }
  return response;
}

export { handler as POST };
