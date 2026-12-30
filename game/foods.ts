import { shuffle } from "./random.ts";

export const FOOD_SHAPES = [
  "burger", // 햄버거
  "donut", // 도넛
  "pizza", // 피자 한 조각
  "chicken", // 닭다리
  "jokbal", // 족발
  "friedrice", // 볶음밥 한 스푼
  "onigiri", // 삼각김밥
  "mandu", // 왕만두
  "sushi", // 초밥
  "cheese", // 치즈 조각
  "waffle", // 와플
  "gimbap", // 김밥
  "pudding", // 푸딩
  "pancake", // 팬케이크
  "cupcake", // 컵케이크
  "icecream", // 아이스크림콘
  "friedegg", // 달걀프라이
  "hotdog", // 핫도그
  "taco", // 타코
  "croissant", // 크루아상
  "strawberry", // 딸기
  "watermelon", // 수박
  "banana", // 바나나
  "apple", // 사과
  "shrimp", // 새우튀김
  "corn", // 옥수수
  "eggtart", // 에그타르트
  "sandwich", // 샌드위치
  "cake", // 조각 케이크
  "macaron", // 마카롱
  "steak", // 스테이크
  "toast", // 식빵
  "bungeoppang", // 붕어빵
  "eggroll", // 계란말이
] as const;

export type FoodShape = (typeof FOOD_SHAPES)[number];

/** 뷔페에 차린 음식 하나 = 브랜드 하나 */
export interface Food {
  id: string;
  /** GenRank.com 브랜드 페이지 주소에 쓰는 이름 */
  slug: string;
  /** 브랜드 이름 */
  name: string;
  /** 모든 AI를 합친 GenRank 분야 순위 */
  rank: number;
  /** 사장별로 최근 4주 답변에서 이 브랜드를 말한 횟수. Buffet.bosses와 순서가 같습니다. */
  mentions: number[];
}

/** 사장 = AI 서비스 */
export interface Boss {
  id: string;
  name: string;
  /** 최근 4주 동안 이 분야에서 받은 답변 수 */
  trials: number;
}

/** 이번 판에 어떤 브랜드가 어떤 음식인지 (브랜드 id → 음식 모양) */
export type Dishes = Record<string, FoodShape>;

export interface Buffet {
  key: string;
  name: string;
  /** 가장 최근 측정 주의 시작일 (YYYY-MM-DD) */
  week: string;
  bosses: Boss[];
  foods: Food[];
}

/** 음식을 새로 뽑습니다. 한 판에 같은 음식은 두 번 나오지 않습니다. */
export function dealDishes(foods: Food[], random: () => number = Math.random): Dishes {
  const shapes = shuffle(FOOD_SHAPES, random);
  return Object.fromEntries(foods.map((food, i) => [food.id, shapes[i]]));
}
