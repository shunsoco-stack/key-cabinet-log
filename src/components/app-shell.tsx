"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { formatDate, formatTime } from "@/lib/dates";
import { OFFICE_NAME } from "@/lib/seed";
import { useCabinet } from "./cabinet-provider";
import { Icon, type IconName } from "./icon";
import { AppLink, Notice } from "./ui";

const destinations: { href: string; title: string; short: string; icon: IconName }[] = [
  { href: "/", title: "ダッシュボード", short: "ホーム", icon: "grid" },
  { href: "/loans", title: "貸出・履歴", short: "貸出・履歴", icon: "history" },
  { href: "/keys", title: "鍵マスタ", short: "鍵マスタ", icon: "key" },
  { href: "/backup", title: "バックアップ", short: "保存", icon: "archive" },
  { href: "/about", title: "このデモについて", short: "情報", icon: "info" },
];

function Navigation({ pathname }: { pathname: string }) {
  return (
    <nav className="navigation" aria-label="主要メニュー">
      {destinations.map(({ href, title, short, icon }) => {
        const active = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
        return (
          <AppLink
            href={href}
            key={href}
            className="nav-link"
            aria-current={active ? "page" : undefined}
          >
            <Icon name={icon} />
            <span className="nav-full">{title}</span>
            <span className="nav-short">{short}</span>
          </AppLink>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state, now } = useCabinet();

  return (
    <div className="app-frame">
      <a href="#main-content" className="skip-link">
        本文へ移動
      </a>
      <aside className="rail">
        <AppLink href="/" className="wordmark">
          <span className="brand-icon">
            <Icon name="cabinet" />
          </span>
          <span>
            <strong>鍵キャビネット</strong>
            <small>鍵・入館カードの貸出管理</small>
          </span>
        </AppLink>
        <Navigation pathname={pathname} />
        <div className="rail-footer">
          <span className="status-dot" />
          デモ用の架空データです
        </div>
      </aside>
      <div className="workspace">
        <header className="office-bar">
          <div className="office-name">
            <Icon name="cabinet" />
            <span>{OFFICE_NAME}</span>
          </div>
          <div className="office-date">
            <Icon name="calendar" />
            {now !== null ? (
              <time dateTime={new Date(now).toISOString()}>
                {formatDate(now)}
                <span className="office-time"> {formatTime(now)} JST</span>
              </time>
            ) : (
              <span>日本時間</span>
            )}
          </div>
        </header>
        <main id="main-content" className="page" tabIndex={-1}>
          {state.status === "error" && <Notice error>{state.message}</Notice>}
          {children}
          <p className="mobile-disclosure">デモ用の架空データです</p>
        </main>
      </div>
    </div>
  );
}
