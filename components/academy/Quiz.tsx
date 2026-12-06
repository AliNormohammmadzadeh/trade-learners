"use client";

import { useState } from "react";
import { cx } from "@/lib/format";
import type { QuizQuestion } from "@/lib/types";

export function Quiz({
  slug,
  questions,
  onPassed,
}: {
  slug: string;
  questions: QuizQuestion[];
  onPassed: (correct: number, total: number) => void;
}) {
  const [picked, setPicked] = useState<number[]>(() => questions.map(() => -1));
  const [submitted, setSubmitted] = useState(false);
  const correct = questions.filter((question, index) => picked[index] === question.answer).length;
  const ready = picked.every((value) => value >= 0);

  return (
    <section id="quiz" className="card mt-8 p-5">
      <h2 className="font-display text-2xl">Check yourself</h2>
      <p className="mt-1 text-sm text-muted">Three questions. A miss is useful — read the note under it.</p>
      <ol className="mt-4 space-y-5">
        {questions.map((question, index) => (
          <li key={`${slug}-${index}`}>
            <p className="font-medium">
              {index + 1}. {question.question}
            </p>
            <div className="mt-2 space-y-2">
              {question.choices.map((choice, choiceIndex) => {
                const selected = picked[index] === choiceIndex;
                const show = submitted && (selected || choiceIndex === question.answer);
                const good = submitted && choiceIndex === question.answer;
                const bad = submitted && selected && choiceIndex !== question.answer;
                return (
                  <button
                    key={choice}
                    className={cx(
                      "block w-full rounded-xl border px-3 py-2 text-left text-sm",
                      good && "border-up/60 bg-up/10",
                      bad && "border-down/60 bg-down/10",
                      !show && selected && "border-gold/60 bg-gold/10",
                      !show && !selected && "border-line hover:border-white/20",
                    )}
                    onClick={() => {
                      if (submitted) return;
                      setPicked((prev) => prev.map((value, item) => (item === index ? choiceIndex : value)));
                    }}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
            {submitted && <p className="mt-2 text-sm text-muted">{question.explain}</p>}
          </li>
        ))}
      </ol>
      {!submitted ? (
        <button
          className="btn btn-active mt-5"
          disabled={!ready}
          onClick={() => {
            setSubmitted(true);
            onPassed(correct, questions.length);
          }}
        >
          Submit answers
        </button>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <p className="text-sm">
            Score {correct}/{questions.length}. {correct === questions.length ? "Clean sweep." : "The notes above are the part worth keeping."}
          </p>
          <button
            className="btn"
            onClick={() => {
              setPicked(questions.map(() => -1));
              setSubmitted(false);
            }}
          >
            Try again
          </button>
        </div>
      )}
    </section>
  );
}
