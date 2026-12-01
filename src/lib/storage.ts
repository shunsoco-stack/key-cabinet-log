import { validateCabinetData } from "./backup.ts";
import { createSeed } from "./seed.ts";
import type { CabinetData, Result } from "./types.ts";

export const STORAGE_KEY = "kcl:v1";

type CabinetStorage = Pick<Storage, "getItem" | "setItem">;
type StorageState =
  { status: "ready"; data: CabinetData; raw: string | null } | { status: "error"; message: string };
type SavedData = { data: CabinetData; raw: string };

export function readStorage(storage: CabinetStorage, now: number): StorageState {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: "error", message: "ブラウザーの保存領域を読み取れません。" };
  }

  if (raw === null) {
    return { status: "ready", data: createSeed(now), raw: null };
  }

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {
      status: "error",
      message: "保存データを読み取れません。内容を保護するため、保存を停止しました。",
    };
  }

  const validated = validateCabinetData(value);
  if (!validated.ok) {
    return {
      status: "error",
      message: `保存データの形式に問題があります。内容を保護するため、保存を停止しました。${validated.message}`,
    };
  }

  // 保存済みの記録は、端末時計が巻き戻っていても読み込む。
  return { status: "ready", data: validated.value, raw };
}

function writeStorage(storage: CabinetStorage, data: CabinetData): Result<SavedData> {
  try {
    const raw = JSON.stringify(data);
    storage.setItem(STORAGE_KEY, raw);
    return { ok: true, value: { data, raw } };
  } catch {
    return {
      ok: false,
      message: "ブラウザーに保存できませんでした。空き容量やブラウザーの設定を確認してください。",
    };
  }
}

export function initializeStorage(storage: CabinetStorage, now: number): StorageState {
  const current = readStorage(storage, now);
  if (current.status === "error" || current.raw !== null) return current;

  const saved = writeStorage(storage, current.data);
  if (!saved.ok) return { status: "error", message: saved.message };
  return { status: "ready", ...saved.value };
}

export function transact(
  storage: CabinetStorage,
  now: number,
  update: (latest: CabinetData) => Result<CabinetData>,
  expectedRaw?: string | null,
): Result<SavedData> {
  const latest = readStorage(storage, now);
  if (latest.status === "error") return { ok: false, message: latest.message };
  if (expectedRaw !== undefined && latest.raw !== expectedRaw) {
    return {
      ok: false,
      message: "別のタブで保存データが更新されました。最新の内容を確認してからやり直してください。",
    };
  }

  const updated = update(latest.data);
  if (!updated.ok) return updated;

  const validated = validateCabinetData(updated.value);
  if (!validated.ok) return validated;
  return writeStorage(storage, validated.value);
}
