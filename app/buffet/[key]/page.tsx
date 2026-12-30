import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import Game from "@/components/Game";
import Lobby from "@/components/Lobby";
import type { Buffet } from "@/game/foods";
import { LAST_BOSS, pickBoss } from "@/game/menu";
import { GenRankError, getBuffet, type GenRankProblem } from "@/lib/genrank";

type Result = { buffet: Buffet | null | undefined } | { problem: GenRankProblem };

async function load(props: PageProps<"/buffet/[key]">): Promise<Result> {
  const { key } = await props.params;
  try {
    return { buffet: await getBuffet(key) };
  } catch (error) {
    if (!(error instanceof GenRankError)) throw error;
    console.error(error.message);
    return { problem: error.problem };
  }
}

export async function generateMetadata(props: PageProps<"/buffet/[key]">): Promise<Metadata> {
  const result = await load(props);
  if ("problem" in result || !result.buffet) return { robots: { index: false } };
  const { name, foods } = result.buffet;
  return {
    title: `${name} 뷔페 | AI 추천 뷔페`,
    description: `${foods
      .slice(0, 4)
      .map((f) => f.name)
      .join(", ")} 등 AI가 추천한 ${name} 브랜드를 접시에 쌓는 게임. 출처: GenRank.com`,
  };
}

export default async function Page(props: PageProps<"/buffet/[key]">) {
  const result = await load(props);
  if ("problem" in result) return <Lobby problem={result.problem} />;
  const { buffet } = result;
  if (buffet === undefined) notFound();
  if (buffet === null) {
    return (
      <Lobby>
        <p className="notice">이 분야는 뷔페를 차릴 만큼 브랜드가 모이지 않았어요.</p>
        <Link href="/">처음으로</Link>
      </Lobby>
    );
  }
  const last = parseInt((await cookies()).get(LAST_BOSS)?.value ?? "", 10);
  return <Game key={buffet.key} buffet={buffet} bossIndex={pickBoss(buffet.bosses.length, last)} />;
}
