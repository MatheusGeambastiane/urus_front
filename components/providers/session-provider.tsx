"use client";

import type { Session } from "next-auth";
import { SessionProvider, useSession } from "next-auth/react";
import { redirect, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logoutDashboard, renewSession } from "@/lib/dashboard-session";
import { tokenIsExpired } from "@/src/features/shared/utils/auth";

type Props = {
  children: React.ReactNode;
  session: Session | null;
};

function DashboardSession({ children }: Pick<Props, "children">) {
  const path = usePathname();
  const { data, update, status } = useSession();
  const [failed, setFailed] = useState(false);
  const protectedPage = path.startsWith("/dashboard/") &&
    !["/dashboard/login", "/dashboard/password-reset"].includes(path);

  useEffect(() => {
    if (!protectedPage) return;
    const unavailable = () => setFailed(true);
    window.addEventListener("dashboard-auth-unavailable", unavailable);
    const resume = () => {
      if (document.visibilityState === "visible" && data?.accessToken &&
          !data.error && tokenIsExpired(data.accessToken, 30_000)) {
        void renewSession(data, update).catch(unavailable);
      }
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    return () => {
      window.removeEventListener("dashboard-auth-unavailable", unavailable);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, [protectedPage, data, update]);

  if (!protectedPage) return children;
  if (status === "loading" && !data) return <p>Verificando sessão…</p>;
  if (!data) redirect("/dashboard/login");
  if (!data.accessToken || data.error === "RefreshAccessTokenError") {
    redirect("/dashboard/login?error=SessionExpired");
  }
  if (failed || data.error) {
    return (
      <main className="mx-auto max-w-md space-y-4 p-8">
        <p role="alert">Não foi possível validar a sessão. Dados indisponíveis.</p>
        <button type="button" onClick={async () => {
          if (await renewSession(data, update)) window.location.reload();
        }}>Tentar novamente</button>
        <button type="button" onClick={() => void logoutDashboard()}>Voltar ao login</button>
      </main>
    );
  }
  return children;
}

export function AuthSessionProvider({ children, session }: Props) {
  return (
    <SessionProvider session={session} refetchOnWindowFocus={false}>
      <DashboardSession>{children}</DashboardSession>
    </SessionProvider>
  );
}
