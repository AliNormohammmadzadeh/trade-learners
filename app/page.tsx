import type { Metadata } from "next";
import { Dashboard } from "@/components/market/Dashboard";

export const metadata: Metadata = { title: "Markets" };

export default function HomePage() {
  return <Dashboard />;
}
