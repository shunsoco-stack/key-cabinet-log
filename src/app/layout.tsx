import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { CabinetProvider } from "@/components/cabinet-provider";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "鍵・入館カードの貸出返却ボード",
    template: "%s | 鍵・入館カードの貸出返却ボード",
  },
  description: "鍵・入館カードの所在、返却期限、貸出履歴を確認できる受付向けのデモです。",
  icons: { icon: "/cabinet-icon.svg" },
};

export const viewport: Viewport = { themeColor: "#142d27", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <CabinetProvider>
          <AppShell>{children}</AppShell>
        </CabinetProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
