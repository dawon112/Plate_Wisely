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
    cells: { model_id: string; trials: number; mentions: number }[];
  }[];
}

export const MENU_SIZE = 10;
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

/**
 * 순위 상위만 차리면 사장마다 점수가 거의 같아집니다. 그래서 사장마다
 * "다른 AI보다 유독 자주 말한 브랜드"를 하나씩 먼저 고르고, 나머지를 순위대로 채웁니다.
 */
export function buildBuffet(matrix: Matrix): Buffet | null {
  const count = (row: Matrix["rows"][number], id: string) =>
    row.cells.find((c) => c.model_id === id)?.mentions ?? 0;

  const bosses: Boss[] = matrix.surfaces
    .filter((s) => s.role === "scored" && matrix.rows.some((row) => count(row, s.model_id) > 0))
    .map((s) => ({
      id: s.model_id,
      name: bossName(s.model_id, s.name),
      trials: matrix.rows[0].cells.find((c) => c.model_id === s.model_id)?.trials ?? 0,
    }));
  const rows = matrix.rows
    .map((row) => ({ ...row, mentions: bosses.map((boss) => count(row, boss.id)) }))
    .filter((row) => row.mentions.some((n) => n > 0));
  if (bosses.length === 0 || rows.length < MIN_MENU) return null;

  const chosen = new Set<(typeof rows)[number]>();
  bosses.forEach((_, b) => {
    const favor = (row: (typeof rows)[number]) => {
      const others = row.mentions.reduce((sum, n) => sum + n, 0) - row.mentions[b];
      return row.mentions[b] - others / Math.max(1, bosses.length - 1);
    };
    const favorite = rows
      .filter((row) => !chosen.has(row) && row.mentions[b] > 0)
      .sort((x, y) => favor(y) - favor(x))[0];
    if (favorite && chosen.size < MENU_SIZE) chosen.add(favorite);
  });
  for (const row of rows) {
    if (chosen.size >= MENU_SIZE) break;
    chosen.add(row);
  }

  // 놓인 자리로 순위를 짐작하지 못하게 섞습니다.
  const foods: Food[] = [...chosen]
    .sort((x, y) => hash(x.id) - hash(y.id))
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      mentions: row.mentions,
    }));
  return {
    key: matrix.category.key,
    name: matrix.category.name_ko,
    week: matrix.window.to_week,
    bosses,
    foods,
  };
}

/** 오늘의 사장. 한국 날짜가 바뀌면 다음 사장으로 넘어가고, 하루 동안은 모두에게 같습니다. */
export function bossOfTheDay(now: Date, bossCount: number): number {
  const koreanDay = Math.floor((now.getTime() + 9 * 3600_000) / 86_400_000);
  return koreanDay % bossCount;
}
