import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonView } from "@/components/academy/LessonView";
import { getAllLessons, getLesson, neighborLessons } from "@/lib/lessons";

export function generateStaticParams() {
  return getAllLessons().map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lesson = getLesson(slug);
  return { title: lesson?.title ?? "Lesson", description: lesson?.summary };
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();
  const neighbors = neighborLessons(slug);
  const prev = neighbors.prev ? { ...neighbors.prev, body: "", quiz: [] } : null;
  const next = neighbors.next ? { ...neighbors.next, body: "", quiz: [] } : null;
  return <LessonView lesson={lesson} prev={prev} next={next} />;
}
