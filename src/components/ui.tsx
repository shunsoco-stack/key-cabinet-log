// Document navigation lets the service worker return the offline page shell.
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "./icon";

export function AppLink(props: ComponentProps<"a">) {
  return <a {...props} />;
}

export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

export function NewLoanLink() {
  return (
    <AppLink className="button primary" href="/loans/new">
      <Icon name="plus" />
      新規貸出
    </AppLink>
  );
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <p
      className={error ? "notice notice-error" : "notice notice-success"}
      role={error ? "alert" : "status"}
    >
      <Icon name={error ? "alert" : "check"} /> <span>{children}</span>
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty-state">{children}</p>;
}
