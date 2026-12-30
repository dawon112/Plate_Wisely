import Link from "next/link";
import type { ReactNode } from "react";
import type { GenRankProblem } from "@/lib/genrank";
import { LinkPending, SearchButton } from "./Pending";
import Source from "./Source";

const PROBLEMS: Record<GenRankProblem, string> = {
  "no-key": "서버에 GenRank API 키가 없어 뷔페를 열 수 없습니다. GENRANK_API_KEY를 확인해 주세요.",
  limit: "오늘 받아 올 수 있는 데이터를 다 썼습니다. 이미 열었던 뷔페는 그대로 들어갈 수 있어요.",
  down: "GenRank.com에서 데이터를 받지 못했습니다. 잠시 뒤에 다시 시도해 주세요.",
};

/** 키워드를 넣는 첫 화면. 검색 결과와 오류도 이 틀 안에 보여 줍니다. */
export default function Lobby({
  keyword = "",
  problem,
  children,
}: {
  keyword?: string;
  problem?: GenRankProblem;
  children?: ReactNode;
}) {
  return (
    <main className="lobby">
      <h1>AI 추천 뷔페</h1>
      <p className="lead">
        키워드를 넣으면 AI가 추천한 브랜드로 뷔페가 열려요. 오늘의 사장이 자주 말한 음식을 골라,
        흘리지 말고 접시에 쌓으세요.
      </p>
      <form action="/" className="search">
        <label htmlFor="keyword">어떤 뷔페를 열까요?</label>
        <div>
          <input
            id="keyword"
            name="q"
            key={keyword}
            defaultValue={keyword}
            placeholder="예: 커피"
            minLength={2}
            maxLength={40}
            required
            autoComplete="off"
            enterKeyHint="search"
          />
          <SearchButton />
        </div>
      </form>
      {problem && (
        <p className="notice" role="alert">
          {PROBLEMS[problem]}
        </p>
      )}
      {children}
      <Source />
    </main>
  );
}

export function Results({ items }: { items: { key: string; name: string }[] }) {
  return (
    <ul className="results">
      {items.map((item) => (
        <li key={item.key}>
          <Link href={`/buffet/${item.key}`} prefetch={false}>
            <b>{item.name}</b>
            <LinkPending />
          </Link>
        </li>
      ))}
    </ul>
  );
}
