import type { Food } from "./foods.ts";

/** 테스트에서만 쓰는 지어낸 음식 30개. 사장은 둘입니다. */
export const sampleFoods: Food[] = Array.from({ length: 30 }, (_, i) => ({
  id: `f${i}`,
  slug: `f${i}`,
  name: `음식 ${i}`,
  rank: i + 1,
  mentions: [i % 10, 9 - (i % 10)],
}));
