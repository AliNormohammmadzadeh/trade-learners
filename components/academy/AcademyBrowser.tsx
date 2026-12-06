"use client";

import Link from "next/link";
import { cx } from "@/lib/format";
import { useLessonProgress } from "@/lib/storage";
import type { LessonLevel, LessonMeta } from "@/lib/types";

const LEVELS: { id: LessonLevel; title: string; blurb: string }[] = [
  { id: "beginner", title: "Beginner", blurb: "What a candle is, how swings build a trend, and where price tends to pause." },
  { id: "intermediate", title: "Intermediate", blurb: "The standard indicators, candle and chart patterns, and divergences." },
  { id: "advanced", title: "Advanced", blurb: "Multi-timeframe work, Wyckoff, SMC, Ichimoku, risk, psychology, and a toy backtest." },
];

export function AcademyBrowser({ lessons }: { lessons: LessonMeta[] }) {
  const [progress] = useLessonProgress();
  const done = progress.completed.length;
  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <p className="text-xs uppercase tracking-[0.18em] text-gold">Academy</p>
      <h1 className="font-display text-3xl tracking-tight sm:text-4xl">From the first candle to a testable plan</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        {lessons.length} short lessons. Each one has a chart, a plain-language explanation, and a quiz. Progress stays in this browser.
      </p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-panel2">
        <div className="h-full bg-gold" style={{ width: `${lessons.length ? (done / lessons.length) * 100 : 0}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">
        {done}/{lessons.length} complete · <Link className="text-gold" href="/academy/practice">Practice on hidden history</Link>
      </p>
      <div className="mt-8 space-y-8">
        {LEVELS.map((level) => {
          const group = lessons.filter((lesson) => lesson.level === level.id);
          const groupDone = group.filter((lesson) => progress.completed.includes(lesson.slug)).length;
          return (
            <section key={level.id}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl">{level.title}</h2>
                  <p className="text-sm text-muted">{level.blurb}</p>
                </div>
                <p className="text-xs text-muted">{groupDone}/{group.length}</p>
              </div>
              <ol className="mt-3 space-y-2">
                {group.map((lesson) => {
                  const quiz = progress.quizzes[lesson.slug];
                  const complete = progress.completed.includes(lesson.slug);
                  return (
                    <li key={lesson.slug}>
                      <Link href={`/academy/${lesson.slug}`} className="card flex items-start gap-3 px-4 py-3 hover:border-gold/40">
                        <span className={cx("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs", complete ? "bg-gold text-ink" : "bg-panel2 text-muted")}>
                          {lesson.order}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium">{lesson.title}</span>
                          <span className="mt-0.5 block text-sm text-muted">{lesson.summary}</span>
                          <span className="mt-1 block text-xs text-muted">
                            {lesson.minutes} min
                            {quiz ? ` · quiz ${quiz.correct}/${quiz.total}` : ""}
                            {complete ? " · done" : ""}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}
