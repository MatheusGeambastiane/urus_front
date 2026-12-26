import type { Metadata } from "next";
import localFont from "next/font/local";
import { getServerSession } from "next-auth";
import "./globals.css";
import { authOptions } from "@/lib/auth-options";
import { AuthSessionProvider } from "@/components/providers/session-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { PwaRegister } from "@/components/providers/pwa-register";
import { SpeedInsights } from "@vercel/speed-insights/next";

// Self-host the same Google Fonts so builds do not depend on remote CSS.
const dashboardDisplay = localFont({
  src: [
    { path: "./fonts/barlowcondensed/BarlowCondensed-Medium.ttf", weight: "500" },
    { path: "./fonts/barlowcondensed/BarlowCondensed-SemiBold.ttf", weight: "600" },
    { path: "./fonts/barlowcondensed/BarlowCondensed-Bold.ttf", weight: "700" },
  ],
  variable: "--font-dashboard-display",
});

const dashboardBody = localFont({
  src: "./fonts/ibmplexsans/IBMPlexSans.ttf",
  weight: "400 600",
  variable: "--font-dashboard-body",
});

export const metadata: Metadata = {
  title: "Urus - Backoffice",
  description: "Sistema de gerenciamento da barbearia Urus",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Urus - Backoffice",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport = {
  themeColor: "#050505",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession(authOptions);
  const themeKey = session?.user?.id
    ? JSON.stringify(`urus-theme:${session.user.id}`).replaceAll("<", "\\u003c")
    : null;

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {themeKey ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `try{document.documentElement.dataset.theme=localStorage.getItem(${themeKey})==="light"?"light":"dark"}catch{document.documentElement.dataset.theme="dark"}`,
            }}
          />
        ) : null}
      </head>
      <body
        className={`${dashboardDisplay.variable} ${dashboardBody.variable} antialiased`}
        suppressHydrationWarning
      >
        <AuthSessionProvider session={session}><ThemeProvider>{children}</ThemeProvider></AuthSessionProvider>
        <PwaRegister />
        <SpeedInsights />
      </body>
    </html>
  );
}
