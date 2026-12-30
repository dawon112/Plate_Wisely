import "server-only";
import { cache } from "react";
import { buildBuffet, type Matrix } from "@/game/menu";
import type { Buffet } from "@/game/foods";

// GenRank API는 이 파일에서만, 서버에서만 부릅니다. 키는 .env.local의 GENRANK_API_KEY에 둡니다.
const BASE = "https://www.genrank.com/api/v2";
/** 지수는 매주 바뀝니다. 응답을 하루 저장해 두고 쓰면 새 주도 하루 안에 반영됩니다. */
const CACHE_SECONDS = 86_400;

/** no-key: 키 없음 / limit: 호출 한도 초과 / down: 느리거나 오류 */
export type GenRankProblem = "no-key" | "limit" | "down";

export class GenRankError extends Error {
  constructor(readonly problem: GenRankProblem, detail: string) {
    super(`GenRank API: ${detail}`);
  }
}

export interface Category {
  key: string;
  name_ko: string;
  level: number;
  brands: number;
}

async function get<T>(path: string, query: Record<string, string> = {}): Promise<T> {
  const key = process.env.GENRANK_API_KEY;
  if (!key) throw new GenRankError("no-key", "GENRANK_API_KEY가 없습니다.");

  const url = `${BASE}${path}?${new URLSearchParams({ language: "ko", ...query })}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
      cache: "force-cache",
      next: { revalidate: CACHE_SECONDS },
    });
  } catch {
    throw new GenRankError("down", `${path} 연결 실패`);
  }
  if (!response.ok) {
    throw new GenRankError(response.status === 429 ? "limit" : "down", `${path} ${response.status}`);
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new GenRankError("down", `${path} 응답을 읽지 못함`);
  }
}

// 한 화면을 그리는 동안 여러 번 불러도 요청은 한 번만 나갑니다.
const getCategories = cache(async () => {
  const { categories } = await get<{ categories: Category[] }>("/categories");
  return categories;
});

/** 브랜드를 음식으로 차리는 게임이라, 사람, 동물, 단체 같은 분야는 빼고 이 분야만 엽니다. */
const BRAND_ROOTS = ["products", "services", "software", "content", "places"];

/** 맨 위 단계(제품, 서비스 등)는 너무 넓어서 뺍니다. */
const playable = (category: Category) =>
  category.level >= 2 &&
  category.brands >= 10 &&
  BRAND_ROOTS.includes(category.key.split("-")[0]);

/** 저장해 둔 분야 이름에서 먼저 찾고, 없을 때만 질문 내용까지 API로 검색합니다. */
export async function searchCategories(keyword: string): Promise<Category[]> {
  const squash = (text: string) => text.toLowerCase().replace(/\s/g, "");
  const wanted = squash(keyword);
  const byName = (await getCategories())
    .filter((c) => playable(c) && squash(c.name_ko).includes(wanted))
    .sort((a, b) => a.name_ko.length - b.name_ko.length);
  if (byName.length > 0) return byName.slice(0, 8);

  const { categories } = await get<{ categories: Category[] }>("/categories", {
    q: keyword,
    limit: "20",
  });
  return categories.filter(playable).slice(0, 8);
}

/** 없는 분야면 undefined, 브랜드가 모자라 차릴 수 없으면 null */
export const getBuffet = cache(async (key: string): Promise<Buffet | null | undefined> => {
  // 목록에 있는 분야만 불러서, 아무 주소나 넣어도 호출 한도를 쓰지 않게 합니다.
  const category = (await getCategories()).find((c) => c.key === key);
  if (!category) return undefined;
  if (!playable(category)) return null;
  return buildBuffet(await get<Matrix>(`/categories/${key}/matrix`, { limit: "50" }));
});
