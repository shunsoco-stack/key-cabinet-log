import { DAY_MS, MINUTE_MS, jstDayStart } from "./dates.ts";
import type { CabinetData, CabinetKey, Loan } from "./types.ts";

export const OFFICE_NAME = "（架空）西口オフィス";

export function createSeed(now: number): CabinetData {
  const today = jstDayStart(now);
  const currentMinute = Math.floor(now / MINUTE_MS) * MINUTE_MS;

  function at(hour: number, minute: number, daysAgo = 0) {
    return today - daysAgo * DAY_MS + (hour * 60 + minute) * MINUTE_MS;
  }

  function todayBorrowedAt(hour: number, minute: number, minutesAgo: number) {
    return Math.max(today, Math.min(at(hour, minute), currentMinute - minutesAgo * MINUTE_MS));
  }

  const keys: CabinetKey[] = [
    { id: "side-door", kind: "key", number: "01", name: "通用口", notes: "荷受け口の東側扉" },
    { id: "archives", kind: "key", number: "04", name: "3階書庫", notes: "閉扉後に施錠を確認" },
    { id: "machine-room", kind: "key", number: "07", name: "設備室", notes: "巡回担当用" },
    { id: "mail-room", kind: "key", number: "09", name: "郵便室", notes: "" },
    { id: "south-storage", kind: "key", number: "12", name: "南側倉庫", notes: "緑のタグ" },
    { id: "card-a", kind: "card", number: "C-02", name: "入館カード A", notes: "青ストラップ" },
    { id: "card-b", kind: "card", number: "C-05", name: "入館カード B", notes: "灰色ストラップ" },
    {
      id: "card-night",
      kind: "card",
      number: "C-11",
      name: "夜間入館カード",
      notes: "当直引継ぎ用",
    },
    {
      id: "master-west",
      kind: "master",
      number: "M-01",
      name: "西棟マスターキー",
      notes: "所内扉共通",
    },
  ];

  const records: Omit<Loan, "keyName" | "keyNumber" | "keyKind">[] = [
    {
      id: "equipment-check",
      keyId: "card-a",
      borrower: "大西（設備）",
      purpose: "空調点検の立ち会い",
      borrowedAt: todayBorrowedAt(10, 5, 28),
      dueAt: currentMinute + 205 * MINUTE_MS,
      returnedAt: null,
    },
    {
      id: "delivery",
      keyId: "side-door",
      borrower: "山岸（受付）",
      purpose: "午前便の荷受け",
      borrowedAt: todayBorrowedAt(8, 40, 77),
      dueAt: currentMinute + 39 * MINUTE_MS,
      returnedAt: null,
    },
    {
      id: "night-walk",
      keyId: "machine-room",
      borrower: "当直担当",
      purpose: "夜間巡回後の設備室の確認",
      borrowedAt: at(20, 25, 1),
      dueAt: currentMinute + 157 * MINUTE_MS,
      returnedAt: null,
    },
    {
      id: "record-review",
      keyId: "archives",
      borrower: "小松（総務）",
      purpose: "保存書類の照合",
      borrowedAt: at(15, 45, 1),
      dueAt: at(17, 30, 1),
      returnedAt: null,
    },
    {
      id: "parcel-sort",
      keyId: "mail-room",
      borrower: "庶務担当",
      purpose: "部署別に郵便物を仕分け",
      borrowedAt: at(11, 20, 1),
      dueAt: at(12, 15, 1),
      returnedAt: at(11, 56, 1),
    },
    {
      id: "lock-inspection",
      keyId: "master-west",
      borrower: "施設責任者",
      purpose: "西棟の全扉を施錠点検",
      borrowedAt: at(16, 10, 2),
      dueAt: at(17, 0, 2),
      returnedAt: at(16, 46, 2),
    },
    {
      id: "utility-visit",
      keyId: "card-b",
      borrower: "山岸（受付）",
      purpose: "設備保守員の構内案内",
      borrowedAt: at(13, 5, 4),
      dueAt: at(14, 0, 4),
      returnedAt: at(14, 12, 4),
    },
    {
      id: "storage-access",
      keyId: "south-storage",
      borrower: "小松（総務）",
      purpose: "保管箱の入れ替え",
      borrowedAt: at(9, 25, 5),
      dueAt: at(11, 30, 5),
      returnedAt: at(9, 52, 5),
    },
    {
      id: "night-entry",
      keyId: "card-night",
      borrower: "当直担当",
      purpose: "夜間の入館確認",
      borrowedAt: at(22, 18, 7),
      dueAt: at(8, 30, 6),
      returnedAt: at(7, 58, 6),
    },
  ];

  const loans = records.map((record): Loan => {
    const key = keys.find((entry) => entry.id === record.keyId);
    if (!key) throw new Error(`既定データの鍵が見つかりません (${record.keyId})。`);

    return { ...record, keyName: key.name, keyNumber: key.number, keyKind: key.kind };
  });

  return { version: 1, keys, loans };
}
