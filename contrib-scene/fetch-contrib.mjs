import fs from 'node:fs';

const USER = process.env.GH_USER || 'kodo-senpai';
const out = process.argv[2] || 'data.json';
const url = `https://github.com/users/${USER}/contributions`;

const res = await fetch(url, {
  headers: { 'user-agent': 'Mozilla/5.0 (profile-contrib-graph)' }
});
if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
const html = await res.text();

const tooltips = new Map();
for (const m of html.matchAll(/<tool-tip\b[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g)) {
  tooltips.set(m[1], m[2].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
}

const cells = [];
for (const m of html.matchAll(/<td\b[^>]*>/g)) {
  const tag = m[0];
  if (!tag.includes('ContributionCalendar-day')) continue;
  const date = tag.match(/data-date="([^"]+)"/)?.[1];
  const level = Number(tag.match(/data-level="(\d+)"/)?.[1] ?? 0);
  const id = tag.match(/\bid="([^"]+)"/)?.[1];
  if (date) cells.push({ date, level, id });
}

const days = cells.map(c => {
  const tip = tooltips.get(c.id) || '';
  let count = 0;
  if (!/No contributions/i.test(tip)) {
    const n = tip.match(/(\d[\d,]*)\s+contribution/i);
    count = n ? Number(n[1].replace(/,/g, '')) : 0;
  }
  return { d: c.date, c: count, l: c.level };
}).sort((a, b) => a.d.localeCompare(b.d));

if (days.length < 300) throw new Error(`unexpected calendar size: ${days.length}`);

let total = 0, activeDays = 0, bestStreak = 0, run = 0, maxCount = 0;
for (const day of days) {
  total += day.c;
  if (day.c > 0) activeDays++;
  maxCount = Math.max(maxCount, day.c);
  if (day.c > 0) { run++; bestStreak = Math.max(bestStreak, run); } else run = 0;
}
let currentStreak = 0;
for (let i = days.length - 1; i >= 0 && days[i].c > 0; i--) currentStreak++;

const data = {
  user: USER,
  start: days[0].d,
  end: days[days.length - 1].d,
  total,
  activeDays,
  currentStreak,
  bestStreak,
  maxCount,
  days
};
fs.writeFileSync(out, JSON.stringify(data));
console.log(`wrote ${out}: ${days.length} days, ${total} contributions, ${activeDays} active days, streak ${currentStreak}/${bestStreak}, max ${maxCount}`);
