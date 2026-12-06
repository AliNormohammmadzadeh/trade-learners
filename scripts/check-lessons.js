const fs = require("fs");
const path = require("path");
const matter = require("gray-matter");

const dir = path.join(process.cwd(), "content", "lessons");
const files = fs.readdirSync(dir).filter((file) => file.endsWith(".md"));
const levels = new Set(["beginner", "intermediate", "advanced"]);
const slugs = new Set();
const orders = new Set();
let failed = false;

function bad(message) {
  failed = true;
  console.error(message);
}

for (const file of files) {
  const raw = fs.readFileSync(path.join(dir, file), "utf8");
  const parsed = matter(raw);
  const data = parsed.data;
  const slug = data.slug;
  if (slug !== file.replace(/\.md$/, "")) bad(`${file}: slug does not match filename`);
  if (slugs.has(slug)) bad(`${file}: duplicate slug`);
  slugs.add(slug);
  if (!levels.has(data.level)) bad(`${file}: bad level`);
  if (!Number.isFinite(data.order)) bad(`${file}: order missing`);
  if (orders.has(data.order)) bad(`${file}: duplicate order ${data.order}`);
  orders.add(data.order);
  if (!data.title || !data.summary || !Number.isFinite(data.minutes)) bad(`${file}: missing title, summary, or minutes`);
  if (!parsed.content || parsed.content.trim().length < 400) bad(`${file}: body looks too short`);
  if (!Array.isArray(data.quiz) || data.quiz.length < 2) bad(`${file}: quiz missing`);
  data.quiz?.forEach((question, index) => {
    if (!question.question || !Array.isArray(question.choices) || question.choices.length < 3) bad(`${file}: quiz ${index} malformed`);
    if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.choices.length) {
      bad(`${file}: quiz ${index} answer out of range`);
    }
  });
}

const expected = 26;
if (files.length !== expected) bad(`expected ${expected} lessons, found ${files.length}`);
console.log(`checked ${files.length} lessons`);
if (failed) process.exit(1);
