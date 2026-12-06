import type { Metadata } from "next";
import { AcademyBrowser } from "@/components/academy/AcademyBrowser";
import { getAllLessons } from "@/lib/lessons";

export const metadata: Metadata = { title: "Academy" };

export default function AcademyPage() {
  const lessons = getAllLessons().map(({ body: _body, quiz: _quiz, ...meta }) => meta);
  return <AcademyBrowser lessons={lessons} />;
}
