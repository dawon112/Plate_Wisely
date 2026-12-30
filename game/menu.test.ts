import assert from "node:assert/strict";
import { test } from "node:test";
import { dealDishes } from "./foods.ts";
import { MENU_SIZE, bossOfTheDay, buildBuffet, type Matrix } from "./menu.ts";
import { seeded } from "./random.ts";
import { sampleFoods } from "./sample.ts";

const MODELS = ["openai/gpt", "serpapi/naver-ai-overview", "google/gemini"];

/** counts[i] = i위 브랜드를 사장별로 말한 횟수 */
function matrix(counts: number[][]): Matrix {
  return {
    category: { key: "test", name_ko: "시험" },
    window: { to_week: "2026-12-27" },
    surfaces: MODELS.map((model_id) => ({ model_id, name: model_id, role: "scored" })),
    rows: counts.map((mentions, i) => ({
      id: `b${i}`,
      slug: `b${i}`,
      name: `브랜드 ${i}`,
      cells: MODELS.map((model_id, m) => ({ model_id, trials: 32, mentions: mentions[m] })),
    })),
  };
}

test("순위가 낮아도 한 사장이 유독 자주 말한 브랜드는 메뉴에 오른다", () => {
  const counts = Array.from({ length: 30 }, () => [4, 4, 4]);
  counts[20] = [9, 0, 0];
  counts[25] = [0, 0, 8];
  const buffet = buildBuffet(matrix(counts))!;
  const ids = buffet.foods.map((f) => f.id);
  assert.equal(ids.length, MENU_SIZE);
  assert.equal(new Set(ids).size, MENU_SIZE);
  assert.ok(ids.includes("b20") && ids.includes("b25") && ids.includes("b0"));
  assert.deepEqual(buffet.foods.find((f) => f.id === "b20")!.mentions, [9, 0, 0]);
});

test("한 번도 언급하지 않은 AI는 사장이 되지 않는다", () => {
  const buffet = buildBuffet(matrix(Array.from({ length: 6 }, () => [3, 0, 2])))!;
  assert.deepEqual(buffet.bosses.map((b) => b.name), ["ChatGPT", "Gemini"]);
  assert.deepEqual(buffet.foods[0].mentions, [3, 2]);
});

test("브랜드가 모자라거나 비어 있으면 뷔페를 열지 않는다", () => {
  assert.equal(buildBuffet(matrix([])), null);
  assert.equal(buildBuffet(matrix([[1, 1, 1], [1, 1, 1]])), null);
});

test("사장은 한국 시간 자정에 바뀐다", () => {
  const before = bossOfTheDay(new Date("2026-12-30T14:59:59Z"), 6);
  const after = bossOfTheDay(new Date("2026-12-30T15:00:00Z"), 6);
  assert.equal(after, (before + 1) % 6);
});

test("판마다 다른 음식이 나오고, 한 판에 같은 음식은 겹치지 않는다", () => {
  const deals = Array.from({ length: 20 }, (_, seed) => Object.values(dealDishes(sampleFoods, seeded(seed))));
  for (const deal of deals) assert.equal(new Set(deal).size, sampleFoods.length);
  assert.equal(new Set(deals.map((deal) => [...deal].sort().join())).size, deals.length);
});
