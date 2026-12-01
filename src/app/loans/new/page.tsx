import type { Metadata } from "next";
import { NewLoanScreen } from "@/components/new-loan-screen";

export const metadata: Metadata = { title: "新規貸出" };

export default function NewLoanPage() {
  return <NewLoanScreen />;
}
