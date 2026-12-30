"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Spot } from "@/game/buffet";
import { BuffetScene } from "@/game/buffetScene";
import { BASE_SCORE, VISIT } from "@/game/config";
import { dealDishes, type Buffet } from "@/game/foods";
import { brandUrl } from "@/game/genrankLinks";
import { LAST_BOSS } from "@/game/menu";
import type { PlateScene, PlateState } from "@/game/plateScene";
import { rankFoods, scorePlate } from "@/game/score";
import Chef from "./Chef";
import Source from "./Source";

/** intro: 사장 소개 / walk: 2D 뷔페 / plate: 3D 담기 / seated: 앉아서 결과 보기 / fall: 손님과 부딪혀 넘어지는 중 / over: 게임 오버 */
type Screen = "intro" | "walk" | "plate" | "seated" | "fall" | "over";

/** 65분 → 1:05 */
const clockText = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

const EMPTY: PlateState = { phase: "idle", heldId: null, dropped: [] };

export default function Game({ buffet: menu, bossIndex }: { buffet: Buffet; bossIndex: number }) {
  const { bosses, foods } = menu;
  const nameOf = (id: string) => foods.find((f) => f.id === id)?.name ?? "";
  const buffetCanvas = useRef<HTMLCanvasElement>(null);
  const plateCanvas = useRef<HTMLCanvasElement>(null);
  const buffet = useRef<BuffetScene | null>(null);
  const plateScene = useRef<PlateScene | null>(null);

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [screen, setScreen] = useState<Screen>("intro");
  const [minutes, setMinutes] = useState(0);
  const [plate, setPlate] = useState<PlateState>(EMPTY);

  const { phase, dropped } = plate;
  const spilled = dropped.filter((d) => d.spilled);
  const hasSpilled = spilled.length > 0;
  // 음식을 흘린 게임 오버는 접시에서, 부딪힌 게임 오버는 뷔페에서 보여 줍니다.
  const in3d = screen === "plate" || (screen === "over" && hasSpilled);
  // 떨어지는 중인 음식은 멈춘 뒤에 점수에 넣습니다.
  const landed = phase === "settling" ? dropped.slice(0, -1) : dropped;
  const { kept, total } = scorePlate(foods, landed, bossIndex);
  const boss = bosses[bossIndex];

  // 새로고침하면 서버가 이 값을 보고 다른 사장을 고릅니다.
  useEffect(() => {
    document.cookie = `${LAST_BOSS}=${bossIndex}; path=/; SameSite=Lax`;
  }, [bossIndex]);

  // 두 화면을 한 번만 만들어 두고, 보이는 쪽만 움직입니다.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { PlateScene } = await import("@/game/plateScene");
        if (cancelled || !plateCanvas.current) return;
        const scene = await PlateScene.create(plateCanvas.current, setPlate);
        if (cancelled || !buffetCanvas.current) return scene.dispose();
        plateScene.current = scene;
        buffet.current = new BuffetScene(
          buffetCanvas.current,
          foods,
          scene.thumbnails,
          (spot) => interactRef.current(spot),
          () => setScreen("fall"),
          setMinutes,
        );
        const dishes = dealDishes(foods);
        scene.newGame(dishes);
        buffet.current.newGame(dishes);
        setReady(true);
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      plateScene.current?.dispose();
      buffet.current?.dispose();
      plateScene.current = null;
      buffet.current = null;
    };
  }, [foods]);

  const interact = (spot: Spot) => {
    if (screen !== "walk") return;
    if (spot.kind === "food") {
      plateScene.current?.pick(spot.id);
      setScreen("plate");
    } else if (dropped.length > 0) {
      buffet.current?.sit();
      setScreen("seated");
    }
  };
  const interactRef = useRef(interact);
  useEffect(() => {
    interactRef.current = interact;
  });

  useEffect(() => {
    if (!ready) return;
    buffet.current?.setActive(!in3d, screen === "walk", screen === "walk" || screen === "plate");
    plateScene.current?.setActive(in3d, screen === "plate");
    if (in3d && screen === "over") plateScene.current?.letGoOfTongs();
  }, [ready, screen, in3d]);

  // 스페이스바를 누르고 있는 동안 새로 뜬 버튼("다시 하기" 등)이 저절로 눌리지 않게 합니다.
  useEffect(() => {
    const ignoreHeldSpace = (event: KeyboardEvent) => {
      if (event.code === "Space" && event.repeat) event.preventDefault();
    };
    window.addEventListener("keydown", ignoreHeldSpace);
    return () => window.removeEventListener("keydown", ignoreHeldSpace);
  }, []);

  // 담기 결과: 흘렸으면 떨어지는 모습을 잠깐 보여준 뒤 게임 오버, 잘 담았으면 뷔페로 돌아갑니다.
  useEffect(() => {
    if (screen !== "plate") return;
    if (hasSpilled) {
      const timer = setTimeout(() => setScreen("over"), 1300);
      return () => clearTimeout(timer);
    }
    if (phase === "idle") {
      const timer = setTimeout(() => {
        buffet.current?.setTaken(dropped.map((d) => d.id));
        setScreen("walk");
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [screen, hasSpilled, phase, dropped]);

  // 이용 시간이 끝나면 걷는 중이든 담는 중이든 게임 오버
  const timeUp = minutes >= VISIT.limitMinutes;
  useEffect(() => {
    if (timeUp && (screen === "walk" || screen === "plate")) setScreen("over");
  }, [timeUp, screen]);

  // 넘어지는 모습을 보여준 뒤 게임 오버
  useEffect(() => {
    if (screen !== "fall") return;
    const timer = setTimeout(() => setScreen("over"), 1300);
    return () => clearTimeout(timer);
  }, [screen]);

  /** 새 판은 음식 종류와 뷔페 배치가 모두 바뀝니다. */
  const restart = () => {
    const dishes = dealDishes(foods);
    plateScene.current?.newGame(dishes);
    buffet.current?.newGame(dishes);
    setScreen("walk");
  };

  const reloadHint = bosses.length > 1 && (
    <>
      <br />
      (새로고침하여 다른 사장님을 찾을 수 있어요!)
    </>
  );

  const again = (
    <div className="again">
      <button className="primary" autoFocus onClick={restart}>
        다시 하기
      </button>
      <Link href="/">다른 뷔페 찾기</Link>
    </div>
  );

  return (
    <main className={screen === "seated" || screen === "over" ? "game" : `game playing ${screen}`}>
      <header className="top">
        <div>
          <h1>{menu.name} 뷔페</h1>
          <p>오늘의 사장: {boss.name}</p>
        </div>
        <p className={minutes >= VISIT.limitMinutes - 20 ? "clock late" : "clock"}>
          <span>지난 시간</span> <strong>{clockText(minutes)}</strong> / {clockText(VISIT.limitMinutes)}
        </p>
        <p className="total">
          <span>담은 음식 {kept.length}개, 점수</span> <strong>{total}</strong>
        </p>
      </header>

      <div className="stage">
        <canvas ref={buffetCanvas} className={in3d ? "off" : undefined} aria-label="뷔페" />
        <canvas ref={plateCanvas} className={in3d ? undefined : "off"} aria-label="접시와 집게" />
      </div>

      {screen === "intro" && (
        <section className="welcome" aria-label="사장 소개">
          <Chef bossId={boss.id} index={bossIndex} />
          <div>
            <h2>
              오늘의 사장은 {boss.name}
            </h2>
            <p className="keys for-mouse">
              이동: <b>WASD</b>
              <br />
              음식 집기, 자리에 앉기: <b>SpaceBar</b>
            </p>
            <p className="keys for-touch">
              이동: <b>화면 끌기</b>
              <br />
              음식 집기, 자리에 앉기: <b>화면 톡 치기</b>
            </p>
            <p className="fine">
              사장님께 {menu.name} 추천을 {boss.trials}번 물었어요. 답변에 자주 나온 브랜드일수록 점수가 높습니다.
            </p>
            <p className="fine">
              음식을 흘리거나 손님과 부딪히면 끝이니 조심하시고
              <br />
              제한시간 {VISIT.limitMinutes / 60}시간을 꼭 지켜주세요!
            </p>
          </div>
          <button
            key={ready ? "ready" : "wait"}
            className="primary"
            autoFocus={ready}
            disabled={!ready}
            onClick={() => setScreen("walk")}
          >
            {ready ? "접시 들기" : failed ? "열 수 없음" : "준비 중"}
          </button>
          {failed && (
            <p role="alert">
              3D 화면을 열지 못했습니다. 브라우저를 최신 버전으로 바꾸거나 다른 브라우저로 열어 주세요.
            </p>
          )}
        </section>
      )}

      {screen === "seated" && (
        <section className="panel result" aria-label="결과">
          <h2>
            총 <strong>{total}</strong>점
          </h2>
          <p className="fine">
            담은 음식 {kept.length}개로 {kept.length * BASE_SCORE}점, 사장님이 말한 횟수로 {total - kept.length * BASE_SCORE}점이에요.
            <br />
            횟수는 {boss.name}의 최근 4주 답변 {boss.trials}개에서 브랜드가 나온 횟수예요. 품질이나 판매 순위가 아닙니다.
            {reloadHint}
          </p>
          <h3>
            {boss.name}의 추천 순위 <small>
              n번은 사장님이 말한 횟수예요. 횟수가 같으면 GenRank 순위가 높은 브랜드가 먼저예요.
            </small>
          </h3>
          <div className="ranking" tabIndex={0} role="region" aria-label="전체 순위">
            <ol>
              {rankFoods(foods, bossIndex).map((food, i) => {
                const mine = kept.includes(food);
                return (
                  <li key={food.id} className={mine ? "mine" : undefined} style={{ "--i": i } as CSSProperties}>
                    <span className="rank">{i + 1}위</span>
                    <a href={brandUrl(food.slug)} target="_blank" rel="noopener">
                      {food.name}
                    </a>
                    {mine && <span className="sr-only">담음</span>}
                    <b>
                      {food.mentions[bossIndex]}번
                      {mine && ` · +${BASE_SCORE + food.mentions[bossIndex]}점`}
                    </b>
                  </li>
                );
              })}
            </ol>
          </div>
          {again}
        </section>
      )}

      {screen === "over" && (
        <section className="panel result over" aria-label="게임 오버">
          <h2>게임 오버</h2>
          <p>
            {hasSpilled
              ? `${spilled.map((d) => nameOf(d.id)).join(", ")} 음식을 흘려서 점수를 받지 못했어요.`
              : timeUp
                ? "이용 시간 2시간이 끝났어요. 자리에 앉지 못해 점수를 받지 못했어요."
                : "손님과 부딪혀 접시를 떨어뜨렸어요. 점수를 받지 못했어요."}
            {reloadHint}
          </p>
          {again}
        </section>
      )}
      <Source buffet={menu} />
    </main>
  );
}
