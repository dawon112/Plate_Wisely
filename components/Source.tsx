import type { Buffet } from "@/game/foods";
import { GENRANK_HOME, categoryUrl, weekLabel } from "@/game/genrankLinks";

/** 데이터를 보여 주는 화면마다 붙이는 출처. 공모전 규칙이라 지우면 안 됩니다. */
export default function Source({ buffet }: { buffet?: Buffet }) {
  return (
    <p className="source">
      출처:{" "}
      <a href={GENRANK_HOME} target="_blank" rel="noopener">
        GenRank.com
      </a>
      {buffet && (
        <>
          {" "}
          <a href={categoryUrl(buffet.key)} target="_blank" rel="noopener">
            {buffet.name} 순위
          </a>
          , {weekLabel(buffet.week)}까지 4주 측정
        </>
      )}
    </p>
  );
}
