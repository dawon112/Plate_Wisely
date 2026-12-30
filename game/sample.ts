import type { Food } from "./foods.ts";

/** 테스트에서만 쓰는 지어낸 음식 10개. 사장은 둘입니다. */
export const sampleFoods: Food[] = Array.from({ length: 10 }, (_, i) => ({
  id: `f${i}`,
  slug: `f${i}`,
  name: `음식 ${i}`,
  mentions: [i, 9 - i],
}));
