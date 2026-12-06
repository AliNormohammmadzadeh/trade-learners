import type { Metadata } from "next";
import { PracticeLab } from "@/components/academy/PracticeLab";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return <PracticeLab />;
}
