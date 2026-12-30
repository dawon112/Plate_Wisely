import assert from "node:assert/strict";
import { test } from "node:test";
import { FOOD_SHAPES, dealDishes } from "./foods.ts";
import { MENU_SIZE, buildBuffet, pickBoss, type Matrix } from "./menu.ts";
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
      rank: i + 1,
      cells: MODELS.map((model_id, m) => ({ model_id, trials: 32, mentions: mentions[m] })),
    })),
  };
}

test("순위가 높은 브랜드부터 메뉴에 오른다", () => {
  const counts = Array.from({ length: 50 }, () => [4, 4, 4]);
  counts[3] = [0, 0, 0];
  counts[40] = [9, 9, 9];
  const ids = buildBuffet(matrix(counts))!.foods.map((f) => f.id);
  // 아무도 말하지 않은 브랜드(b3)는 건너뛰고 다음 순위가 올라옵니다.
  const expected = Array.from({ length: MENU_SIZE + 1 }, (_, i) => `b${i}`).filter((id) => id !== "b3");
  assert.deepEqual([...ids].sort(), expected.sort());
});

test("메뉴 수는 준비한 음식 모양보다 많지 않다", () => {
  assert.ok(MENU_SIZE <= FOOD_SHAPES.length);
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

test("사장은 무작위로 나오고, 바로 전 사장은 다시 나오지 않는다", () => {
  const random = seeded(1);
  const seen = new Set<number>();
  for (let i = 0; i < 300; i++) seen.add(pickBoss(6, 3, random));
  assert.deepEqual([...seen].sort(), [0, 1, 2, 4, 5]);
  // 전 사장이 없거나, 사장이 한 명뿐인 분야
  for (let i = 0; i < 300; i++) seen.add(pickBoss(6, NaN, random));
  assert.equal(seen.size, 6);
  assert.equal(pickBoss(1, 0, random), 0);
});

test("판마다 다른 음식이 나오고, 한 판에 같은 음식은 겹치지 않는다", () => {
  const deals = Array.from({ length: 20 }, (_, seed) => Object.values(dealDishes(sampleFoods, seeded(seed))));
  for (const deal of deals) assert.equal(new Set(deal).size, sampleFoods.length);
  assert.equal(new Set(deals.map((deal) => [...deal].sort().join())).size, deals.length);
});
