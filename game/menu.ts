import type { Boss, Buffet, Food } from "./foods.ts";

/** GenRank API /categories/{key}/matrix 응답에서 쓰는 부분 */
export interface Matrix {
  category: { key: string; name_ko: string };
  window: { to_week: string };
  surfaces: { model_id: string; name: string; role: string }[];
  rows: {
    id: string;
    slug: string;
    name: string;
    rank: number;
    cells: { model_id: string; trials: number; mentions: number }[];
  }[];
}

export const MENU_SIZE = 30;
/** 이보다 적으면 고르는 재미가 없어 뷔페를 열지 않습니다. */
export const MIN_MENU = 5;

function bossName(modelId: string, fallback: string): string {
  if (modelId.endsWith("/naver-ai-overview")) return "네이버 AI 브리핑";
  if (modelId.endsWith("/naver-ai-mode")) return "네이버 AI탭";
  if (modelId.endsWith("/google-ai-overview")) return "구글 AI 개요";
  if (modelId.startsWith("openai/")) return "ChatGPT";
  if (modelId.startsWith("anthropic/")) return "Claude";
  if (modelId.startsWith("google/")) return "Gemini";
  return fallback;
}

/** 순서만 섞는 값. 같은 음식은 언제나 같은 값이 나옵니다. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 순위가 높은 브랜드부터 MENU_SIZE개를 차립니다. */
export function buildBuffet(matrix: Matrix): Buffet | null {
  const count = (row: Matrix["rows"][number], id: string) =>
    row.cells.find((c) => c.model_id === id)?.mentions ?? 0;

  const scored = matrix.surfaces.filter((s) => s.role === "scored");
  const rows = matrix.rows
    .filter((row) => scored.some((s) => count(row, s.model_id) > 0))
    .slice(0, MENU_SIZE);
  if (rows.length < MIN_MENU) return null;
  const bosses: Boss[] = scored
    .filter((s) => rows.some((row) => count(row, s.model_id) > 0))
    .map((s) => ({
      id: s.model_id,
      name: bossName(s.model_id, s.name),
      trials: rows[0].cells.find((c) => c.model_id === s.model_id)?.trials ?? 0,
    }));

  // 놓인 자리로 순위를 짐작하지 못하게 섞습니다.
  const foods: Food[] = [...rows]
    .sort((x, y) => hash(x.id) - hash(y.id))
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      rank: row.rank,
      mentions: bosses.map((boss) => count(row, boss.id)),
    }));
  return {
    key: matrix.category.key,
    name: matrix.category.name_ko,
    week: matrix.window.to_week,
    bosses,
    foods,
  };
}

/** 바로 전 사장의 번호를 적어 두는 쿠키 이름 */
export const LAST_BOSS = "last-boss";

/** 무작위 사장. 새로고침했는데 같은 사장이 또 나오지 않도록 바로 전 사장은 뺍니다. */
export function pickBoss(bossCount: number, last: number, random: () => number = Math.random): number {
  const others = Array.from({ length: bossCount }, (_, i) => i).filter((i) => i !== last);
  return others[Math.floor(random() * others.length)] ?? 0;
}
