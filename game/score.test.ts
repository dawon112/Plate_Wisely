import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleFoods } from "./sample.ts";
import { isBelowPlate, scorePlate } from "./score.ts";

const dropped = [
  { id: "f1", spilled: false },
  { id: "f2", spilled: true },
  { id: "f3", spilled: false },
];

test("접시에 남은 음식만 더하고 쏟은 음식은 뺀다", () => {
  const result = scorePlate(sampleFoods, dropped, 0);
  assert.equal(result.total, 1 + 3);
  assert.deepEqual(result.kept.map((f) => f.id), ["f1", "f3"]);
  assert.deepEqual(result.spilled.map((f) => f.id), ["f2"]);
});

test("같은 접시라도 사장이 바뀌면 점수가 바뀐다", () => {
  assert.equal(scorePlate(sampleFoods, dropped, 1).total, 8 + 6);
});

test("아무것도 담지 않으면 0점이다", () => {
  assert.equal(scorePlate(sampleFoods, [], 0).total, 0);
});

test("중심이 접시 윗면보다 낮으면 쏟은 음식이다", () => {
  assert.equal(isBelowPlate(1.5, 1.2), false);
  assert.equal(isBelowPlate(0.3, 1.2), true);
});
