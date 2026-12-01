"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { initializeStorage, readStorage, STORAGE_KEY, transact } from "@/lib/storage";
import type { CabinetData, Result } from "@/lib/types";

type CabinetState = ReturnType<typeof readStorage> | { status: "loading" };
type Update = (fresh: CabinetData, now: number) => Result<CabinetData>;

type CabinetContextValue = {
  state: CabinetState;
  now: number | null;
  commit: (update: Update, expectedRaw?: string | null) => Promise<Result<CabinetData>>;
};

const CabinetContext = createContext<CabinetContextValue | null>(null);

const browserStorage: Pick<Storage, "getItem" | "setItem"> = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
};

async function withWriteLock<T>(callback: () => T): Promise<T> {
  if (navigator.locks) {
    return navigator.locks.request(STORAGE_KEY, callback);
  }
  return callback();
}

export function CabinetProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CabinetState>({ status: "loading" });
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;

    function refreshClock() {
      setNow(Date.now());
    }

    function refreshStorage() {
      setState(readStorage(browserStorage, Date.now()));
      refreshClock();
    }

    function onStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) refreshStorage();
    }

    void withWriteLock(() => {
      const instant = Date.now();
      return initializeStorage(browserStorage, instant);
    })
      .then((initial) => {
        if (mounted) {
          setState(initial);
          refreshClock();
        }
      })
      .catch(() => {
        if (mounted)
          setState({ status: "error", message: "ブラウザの保存領域を開けませんでした。" });
      });

    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refreshStorage);
    window.addEventListener("pageshow", refreshStorage);
    const timer = window.setInterval(refreshClock, 15_000);
    return () => {
      mounted = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refreshStorage);
      window.removeEventListener("pageshow", refreshStorage);
      window.clearInterval(timer);
    };
  }, []);

  async function commit(update: Update, expectedRaw?: string | null): Promise<Result<CabinetData>> {
    try {
      const result = await withWriteLock(() => {
        const instant = Date.now();
        return transact(browserStorage, instant, (fresh) => update(fresh, instant), expectedRaw);
      });
      setNow(Date.now());
      if (!result.ok) {
        setState(readStorage(browserStorage, Date.now()));
        return result;
      }

      setState({ status: "ready", ...result.value });
      return { ok: true, value: result.value.data };
    } catch {
      return {
        ok: false,
        message: "保存を開始できませんでした。ブラウザの保存設定を確認してください。",
      };
    }
  }

  return (
    <CabinetContext.Provider value={{ state, now, commit }}>{children}</CabinetContext.Provider>
  );
}

export function useCabinet() {
  const context = useContext(CabinetContext);
  if (!context) throw new Error("CabinetProvider is required");
  return context;
}
