import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Lobby, { Results } from "@/components/Lobby";
import { GenRankError, searchCategories, type Category, type GenRankProblem } from "@/lib/genrank";

async function readKeyword(props: PageProps<"/">): Promise<string> {
  const { q } = await props.searchParams;
  return (Array.isArray(q) ? q[0] : (q ?? "")).trim().slice(0, 40);
}

export async function generateMetadata(props: PageProps<"/">): Promise<Metadata> {
  const keyword = await readKeyword(props);
  return keyword ? { title: `${keyword} 뷔페 찾기 | AI 추천 뷔페` } : {};
}

export default async function Page(props: PageProps<"/">) {
  const keyword = await readKeyword(props);
  if (!keyword) return <Lobby />;
  if (keyword.length < 2) {
    return (
      <Lobby keyword={keyword}>
        <p className="notice">두 글자 이상 넣어 주세요.</p>
      </Lobby>
    );
  }

  let found: Category[] = [];
  let problem: GenRankProblem | undefined;
  try {
    found = await searchCategories(keyword);
  } catch (error) {
    if (!(error instanceof GenRankError)) throw error;
    console.error(error.message);
    problem = error.problem;
  }
  if (problem) return <Lobby keyword={keyword} problem={problem} />;
  if (found.length === 1) redirect(`/buffet/${found[0].key}`);

  return (
    <Lobby keyword={keyword}>
      {found.length > 0 ? (
        <Results items={found.map((c) => ({ key: c.key, name: c.name_ko }))} />
      ) : (
        <p className="notice">
          ‘{keyword}’ 뷔페는 아직 없어요. 브랜드 이름보다 ‘커피’, ‘운동화’ 같은 종류로 찾아 보세요.
        </p>
      )}
    </Lobby>
  );
}
