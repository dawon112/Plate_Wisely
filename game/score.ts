import type { Food } from "./foods.ts";

export interface DroppedFood {
  id: string;
  spilled: boolean;
}

/** 음식의 중심이 접시 윗면보다 내려가면 접시 밖으로 떨어진 것입니다. */
export function isBelowPlate(centerY: number, plateTopY: number): boolean {
  return centerY < plateTopY;
}

/** 떨어뜨린 음식을 접시에 남은 것과 쏟은 것으로 나누고, 남은 것만 이 사장의 점수로 더합니다. */
export function scorePlate(foods: Food[], dropped: DroppedFood[], boss: number) {
  const kept: Food[] = [];
  const spilled: Food[] = [];
  for (const item of dropped) {
    const food = foods.find((f) => f.id === item.id);
    if (food) (item.spilled ? spilled : kept).push(food);
  }
  const total = kept.reduce((sum, food) => sum + food.mentions[boss], 0);
  return { kept, spilled, total };
}
