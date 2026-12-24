import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth-options";

export async function getDashboardSession() {
  const session = await getServerSession(authOptions);

  if (!session?.user || session.error === "RefreshAccessTokenError") {
    redirect("/dashboard/login");
  }

  return session;
}
