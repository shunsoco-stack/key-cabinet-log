import type { Metadata } from "next";
import { KeysScreen } from "@/components/keys-screen";

export const metadata: Metadata = { title: "鍵マスタ" };

export default function KeysPage() {
  return <KeysScreen />;
}
