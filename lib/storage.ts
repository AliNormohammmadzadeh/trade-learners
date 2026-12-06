"use client";

import { useCallback, useEffect, useState } from "react";
import { defaultIndicators } from "./indicators";
import type { Drawing, IndicatorSettings, PatternLayers } from "./types";

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function useStoredState<T>(key: string, initial: T): [T, (value: T | ((prev: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = readJson<T>(key);
    if (stored != null) setValue(stored);
    setReady(true);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore quota */
    }
  }, [key, ready, value]);

  return [value, setValue, ready];
}

export function useWatchlist(): [string[], (symbol: string) => void, boolean] {
  const [symbols, setSymbols, ready] = useStoredState<string[]>("tl:watchlist:v1", []);
  const toggle = useCallback(
    (symbol: string) => {
      setSymbols((prev) => (prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]));
    },
    [setSymbols],
  );
  return [symbols, toggle, ready];
}

export function useIndicatorSettings(): [IndicatorSettings, (value: IndicatorSettings) => void, boolean] {
  return useStoredState<IndicatorSettings>("tl:indicators:v1", defaultIndicators());
}

export function usePatternLayers(): [PatternLayers, (value: PatternLayers) => void] {
  const [layers, setLayers] = useStoredState<PatternLayers>("tl:layers:v1", {
    candles: true,
    levels: true,
    charts: true,
  });
  return [layers, setLayers];
}

export function useDrawings(storageKey: string): [Drawing[], (value: Drawing[]) => void, boolean] {
  const [all, setAll, ready] = useStoredState<Record<string, Drawing[]>>("tl:drawings:v1", {});
  const drawings = all[storageKey] ?? [];
  const setDrawings = useCallback(
    (next: Drawing[]) => {
      setAll((prev) => ({ ...prev, [storageKey]: next }));
    },
    [setAll, storageKey],
  );
  return [drawings, setDrawings, ready];
}

export type LessonProgress = {
  completed: string[];
  quizzes: Record<string, { correct: number; total: number }>;
};

export function useLessonProgress(): [
  LessonProgress,
  {
    markComplete: (slug: string) => void;
    saveQuiz: (slug: string, correct: number, total: number) => void;
  },
] {
  const [progress, setProgress] = useStoredState<LessonProgress>("tl:progress:v1", {
    completed: [],
    quizzes: {},
  });
  const markComplete = useCallback(
    (slug: string) => {
      setProgress((prev) =>
        prev.completed.includes(slug) ? prev : { ...prev, completed: [...prev.completed, slug] },
      );
    },
    [setProgress],
  );
  const saveQuiz = useCallback(
    (slug: string, correct: number, total: number) => {
      setProgress((prev) => ({
        ...prev,
        completed: prev.completed.includes(slug) ? prev.completed : [...prev.completed, slug],
        quizzes: { ...prev.quizzes, [slug]: { correct, total } },
      }));
    },
    [setProgress],
  );
  return [progress, { markComplete, saveQuiz }];
}

export type PracticeScore = { correct: number; total: number; streak: number; bestStreak: number };

export function usePracticeScore(): [PracticeScore, (won: boolean) => void] {
  const [score, setScore] = useStoredState<PracticeScore>("tl:practice:v1", {
    correct: 0,
    total: 0,
    streak: 0,
    bestStreak: 0,
  });
  const record = useCallback(
    (won: boolean) => {
      setScore((prev) => {
        const streak = won ? prev.streak + 1 : 0;
        return {
          correct: prev.correct + (won ? 1 : 0),
          total: prev.total + 1,
          streak,
          bestStreak: Math.max(prev.bestStreak, streak),
        };
      });
    },
    [setScore],
  );
  return [score, record];
}
