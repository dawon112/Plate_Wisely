/** 데이터가 나온 GenRank.com 한국어 페이지 주소 */
export const GENRANK_HOME = "https://www.genrank.com/ko-kr";
export const categoryUrl = (key: string) => `${GENRANK_HOME}/c/${encodeURIComponent(key)}`;
export const brandUrl = (slug: string) => `${GENRANK_HOME}/e/${encodeURIComponent(slug)}`;

/** "2026-12-27" → "2026년 12월 27일 주" */
export function weekLabel(week: string): string {
  const [year, month, day] = week.split("-").map(Number);
  return `${year}년 ${month}월 ${day}일 주`;
}
