import assert from "node:assert/strict";
import { test } from "node:test";
import { BASE_SCORE } from "./config.ts";
import { sampleFoods } from "./sample.ts";
import { isBelowPlate, scorePlate, rankFoods } from "./score.ts";

const dropped = [
  { id: "f1", spilled: false },
  { id: "f2", spilled: true },
  { id: "f3", spilled: false },
];

test("접시에 남은 음식만 더하고 쏟은 음식은 뺀다", () => {
  const result = scorePlate(sampleFoods, dropped, 0);
  assert.equal(result.total, 2 * BASE_SCORE + 1 + 3);
  assert.deepEqual(result.kept.map((f) => f.id), ["f1", "f3"]);
  assert.deepEqual(result.spilled.map((f) => f.id), ["f2"]);
});

test("같은 접시라도 사장이 바뀌면 점수가 바뀐다", () => {
  assert.equal(scorePlate(sampleFoods, dropped, 1).total, 2 * BASE_SCORE + 8 + 6);
});

test("사장이 한 번도 말하지 않은 음식도 무사히 담으면 기본 점수를 받는다", () => {
  assert.equal(scorePlate(sampleFoods, [{ id: "f0", spilled: false }], 0).total, BASE_SCORE);
});

test("아무것도 담지 않으면 0점이다", () => {
  assert.equal(scorePlate(sampleFoods, [], 0).total, 0);
});

test("중심이 접시 윗면보다 낮으면 쏟은 음식이다", () => {
  assert.equal(isBelowPlate(1.5, 1.2), false);
  assert.equal(isBelowPlate(0.3, 1.2), true);
});

test("순위는 사장이 많이 말한 순서이고, 횟수가 같으면 GenRank 순위가 높은 브랜드가 먼저다", () => {
  // [말한 횟수, GenRank 순위]
  const foods = [[3, 5], [0, 2], [8, 4], [3, 1], [0, 3]].map(([n, rank], i) => ({
    id: `r${i}`,
    slug: `r${i}`,
    name: `${i}`,
    rank,
    mentions: [0, n],
  }));
  assert.deepEqual(rankFoods(foods, 1).map((f) => f.id), ["r2", "r3", "r0", "r1", "r4"]);
});
