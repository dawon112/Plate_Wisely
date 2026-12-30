import { BASE_SCORE } from "./config.ts";
import type { Food } from "./foods.ts";

export interface DroppedFood {
  id: string;
  spilled: boolean;
}

/** 음식의 중심이 접시 윗면보다 내려가면 접시 밖으로 떨어진 것입니다. */
export function isBelowPlate(centerY: number, plateTopY: number): boolean {
  return centerY < plateTopY;
}

/** 떨어뜨린 음식을 접시에 남은 것과 쏟은 것으로 나누고, 남은 것만 기본 점수와 이 사장이 말한 횟수를 더합니다. */
export function scorePlate(foods: Food[], dropped: DroppedFood[], boss: number) {
  const kept: Food[] = [];
  const spilled: Food[] = [];
  for (const item of dropped) {
    const food = foods.find((f) => f.id === item.id);
    if (food) (item.spilled ? spilled : kept).push(food);
  }
  const total = kept.reduce((sum, food) => sum + BASE_SCORE + food.mentions[boss], 0);
  return { kept, spilled, total };
}

/** 이 사장이 많이 말한 순서. 횟수가 같으면 GenRank 전체 순위가 높은 브랜드가 먼저입니다. */
export function rankFoods(foods: Food[], boss: number): Food[] {
  return [...foods].sort((a, b) => b.mentions[boss] - a.mentions[boss] || a.rank - b.rank);
}
