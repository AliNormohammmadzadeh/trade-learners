"use client";

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { LessonChart } from "@/components/academy/LessonChart";
import { Quiz } from "@/components/academy/Quiz";
import { PositionSizer, PsychologyChecklist, StrategyLab } from "@/components/academy/Widgets";
import { useLessonProgress } from "@/lib/storage";
import type { Lesson, LessonMeta } from "@/lib/types";

export function LessonView({ lesson, prev, next }: { lesson: Lesson; prev: LessonMeta | null; next: LessonMeta | null }) {
  const [progress, actions] = useLessonProgress();
  const complete = progress.completed.includes(lesson.slug);
  return (
    <article className="mx-auto max-w-4xl px-4 py-6">
      <Link href="/academy" className="text-sm text-muted hover:text-white">
        ← Academy
      </Link>
      <p className="mt-4 text-xs uppercase tracking-[0.16em] text-gold">
        {lesson.level} · {lesson.minutes} min
      </p>
      <h1 className="font-display text-3xl tracking-tight sm:text-4xl">{lesson.title}</h1>
      <p className="mt-2 text-muted">{lesson.summary}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a className="btn" href="#quiz">
          Jump to quiz
        </a>
        <button className="btn" onClick={() => actions.markComplete(lesson.slug)}>
          {complete ? "Completed" : "Mark complete"}
        </button>
      </div>
      {lesson.chart && (
        <div className="mt-6">
          <LessonChart slug={lesson.slug} config={lesson.chart} />
        </div>
      )}
      <div className="lesson-prose mt-6">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{lesson.body}</ReactMarkdown>
      </div>
      {lesson.widget === "position-size" && <PositionSizer />}
      {lesson.widget === "backtest" && <StrategyLab />}
      {lesson.widget === "psychology" && <PsychologyChecklist />}
      <Quiz slug={lesson.slug} questions={lesson.quiz} onPassed={(correct, total) => actions.saveQuiz(lesson.slug, correct, total)} />
      <div className="mt-6 flex justify-between gap-3 text-sm">
        {prev ? <Link className="btn" href={`/academy/${prev.slug}`}>← {prev.title}</Link> : <span />}
        {next ? <Link className="btn" href={`/academy/${next.slug}`}>{next.title} →</Link> : <Link className="btn" href="/academy/practice">Practice →</Link>}
      </div>
    </article>
  );
}
