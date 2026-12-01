import type { Metadata } from "next";
import { LoansScreen } from "@/components/loans-screen";

export const metadata: Metadata = { title: "貸出・履歴" };

export default function LoansPage() {
  return <LoansScreen />;
}
