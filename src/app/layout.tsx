import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { ThemeProvider } from "@/components/theme-provider";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { SyncScheduler } from "@/hooks/use-sync-scheduler";
import { AuthProvider } from "@/modules/auth/use-auth";
import { StorageMigration } from "@/modules/fichas/StorageMigration";
import { FloatingGroupShortcuts } from "@/modules/fichas/ui/shared/floating-group-shortcuts";
import { AppSidebar } from "@/modules/manager/ui/app-sidebar";
import { FloatingRollerButton } from "@/modules/rolagens/ui/floating-roller-button";
import { TaleSpireBridge } from "@/modules/talespire";
import "./globals.css";

const TALESPIRE_EARLY_CALLBACK_BOOTSTRAP = `
(function () {
  if (typeof window === "undefined") return;
  window.__castlesTaleSpireEventBuffer = window.__castlesTaleSpireEventBuffer || { rolls: [], states: [] };
  if (typeof window.handleTaleSpireStateChange !== "function") {
    window.handleTaleSpireStateChange = function (ev) {
      window.__castlesTaleSpireEventBuffer.states.push(ev);
    };
  }
  if (typeof window.handleTaleSpireRollResult !== "function") {
    window.handleTaleSpireRollResult = function (ev) {
      window.__castlesTaleSpireEventBuffer.rolls.push(ev);
    };
  }
})();
`;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Castles & Crusades APP",
  description: "Geradores para o sistema Castles & Crusades",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased relative min-h-screen overflow-auto md:h-auto`}
      >
        <Script id="talespire-symbiote-bootstrap" strategy="beforeInteractive">
          {TALESPIRE_EARLY_CALLBACK_BOOTSTRAP}
        </Script>
        <TaleSpireBridge />
        <StorageMigration />
        <AuthProvider>
          <SyncScheduler />
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <SidebarProvider>
              <AppSidebar />
              <main className="relative isolate w-full min-w-0 flex-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(ellipse_80%_60%_at_50%_-15%,rgba(245,158,11,0.11),transparent_70%)] dark:bg-[radial-gradient(ellipse_80%_60%_at_50%_-15%,rgba(245,158,11,0.09),transparent_70%)]"
                />
                <div className="p-4 pt-0 md:p-10 md:pt-0 min-w-0">
                  {children}
                </div>
              </main>
            </SidebarProvider>
            <FloatingGroupShortcuts />
            <FloatingRollerButton />
            <Toaster />
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
