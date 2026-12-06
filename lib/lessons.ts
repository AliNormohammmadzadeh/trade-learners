import fs from "fs";
import path from "path";
import matter from "gray-matter";
import type { Interval, Lesson, LessonChartConfig, LessonLevel, LessonWidget, QuizQuestion } from "./types";
import { INTERVALS } from "./types";

const DIR = path.join(process.cwd(), "content", "lessons");
const LEVELS: LessonLevel[] = ["beginner", "intermediate", "advanced"];
const WIDGETS: LessonWidget[] = ["position-size", "backtest", "psychology"];

function asString(value: unknown, file: string, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${file}: ${field} must be a non-empty string`);
  return value.trim();
}

function parseChart(value: unknown, file: string): LessonChartConfig | undefined {
  if (value == null) return undefined;
  if (typeof value !== "object") throw new Error(`${file}: chart must be an object`);
  const chart = value as Record<string, unknown>;
  const source = chart.source === "live" ? "live" : chart.source === "sample" ? "sample" : null;
  if (!source) throw new Error(`${file}: chart.source must be "live" or "sample"`);
  const interval = chart.interval as Interval | undefined;
  if (interval && !INTERVALS.includes(interval)) throw new Error(`${file}: unknown interval ${String(interval)}`);
  const compareInterval = chart.compareInterval as Interval | undefined;
  if (compareInterval && !INTERVALS.includes(compareInterval)) {
    throw new Error(`${file}: unknown compareInterval`);
  }
  const indicators = Array.isArray(chart.indicators) ? chart.indicators.map(String) : undefined;
  const tabs = Array.isArray(chart.tabs)
    ? chart.tabs.map((tab) => {
        const row = tab as Record<string, unknown>;
        return { id: String(row.id), label: String(row.label), preset: String(row.preset) };
      })
    : undefined;
  return {
    source,
    preset: chart.preset ? String(chart.preset) : undefined,
    symbol: chart.symbol ? String(chart.symbol) : undefined,
    interval,
    compareInterval,
    indicators,
    showPatterns: chart.showPatterns === true,
    tabs,
  };
}

function parseQuiz(value: unknown, file: string): QuizQuestion[] {
  if (!Array.isArray(value) || value.length < 2) throw new Error(`${file}: quiz needs at least 2 questions`);
  return value.map((item, index) => {
    const row = item as Record<string, unknown>;
    const choices = Array.isArray(row.choices) ? row.choices.map(String) : [];
    const answer = Number(row.answer);
    if (choices.length < 3 || !Number.isInteger(answer) || answer < 0 || answer >= choices.length) {
      throw new Error(`${file}: quiz question ${index + 1} is invalid`);
    }
    return {
      question: asString(row.question, file, `quiz[${index}].question`),
      choices,
      answer,
      explain: asString(row.explain, file, `quiz[${index}].explain`),
    };
  });
}

function parseFile(filePath: string): Lesson {
  const file = path.basename(filePath);
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = matter(raw);
  const data = parsed.data as Record<string, unknown>;
  const level = data.level as LessonLevel;
  if (!LEVELS.includes(level)) throw new Error(`${file}: level must be beginner, intermediate, or advanced`);
  const widget = data.widget as LessonWidget | undefined;
  if (widget && !WIDGETS.includes(widget)) throw new Error(`${file}: unknown widget`);
  const slug = asString(data.slug, file, "slug");
  if (slug !== file.replace(/\.md$/, "")) throw new Error(`${file}: slug must match the filename`);
  return {
    slug,
    title: asString(data.title, file, "title"),
    summary: asString(data.summary, file, "summary"),
    level,
    order: Number(data.order),
    minutes: Number(data.minutes),
    chart: parseChart(data.chart, file),
    widget,
    quiz: parseQuiz(data.quiz, file),
    body: parsed.content.trim(),
  };
}

export function getAllLessons(): Lesson[] {
  if (!fs.existsSync(DIR)) return [];
  return fs
    .readdirSync(DIR)
    .filter((file) => file.endsWith(".md"))
    .map((file) => parseFile(path.join(DIR, file)))
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function getLesson(slug: string): Lesson | undefined {
  return getAllLessons().find((lesson) => lesson.slug === slug);
}

export function neighborLessons(slug: string): { prev?: Lesson; next?: Lesson } {
  const lessons = getAllLessons();
  const index = lessons.findIndex((lesson) => lesson.slug === slug);
  return { prev: index > 0 ? lessons[index - 1] : undefined, next: index >= 0 ? lessons[index + 1] : undefined };
}
