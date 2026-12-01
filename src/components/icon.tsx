import type { ReactNode } from "react";

const artwork = {
  cabinet: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="3" />
      <path d="M4 10h16m-11 5h6m-6-8h6" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  history: (
    <>
      <path d="M3 12a9 9 0 1 1 3 6.7M3 6v6h6m3-4v5l3 2" />
    </>
  ),
  key: (
    <path d="M14.5 3a5.5 5.5 0 0 0-5.2 7.3L3 16.6V21h4.4l1.3-1.3v-2.4h2.4l2.6-2.6A5.5 5.5 0 1 0 14.5 3Zm2 4h.01" />
  ),
  card: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18m-14 5h4" />
    </>
  ),
  archive: (
    <>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9m-9 4h4" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-8h.01" />
    </>
  ),
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  alert: (
    <>
      <path d="M10.3 4.7a2 2 0 0 1 3.4 0L21 17a2 2 0 0 1-1.7 3H4.7A2 2 0 0 1 3 17l7.3-12.3Z" />
      <path d="M12 9v4m0 3h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  shield: (
    <>
      <path d="m12 3 7 3v5c0 5-3.1 7.8-7 10-3.9-2.2-7-5-7-10V6l7-3Z" />
      <path d="m9.5 12 1.8 1.8 3.2-3.4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4m8-4v4" />
    </>
  ),
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />,
  upload: <path d="M12 16V4m-5 5 5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />,
  check: <path d="m5 12 4.3 4.3L19 7" />,
  undo: <path d="M9 5 4 10l5 5m-5-5h10a5 5 0 1 1 0 10h-2" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof artwork;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {artwork[name]}
    </svg>
  );
}
