import assert from "node:assert/strict";
import { test } from "node:test";
import { PLAYER, ROOM, createLayout, movePlayer, nearestSpot, type Layout, type Point } from "./buffet.ts";
import { GUESTS } from "./config.ts";
import { seeded } from "./random.ts";
import { sampleFoods } from "./sample.ts";

const LAYOUTS = Array.from({ length: 300 }, (_, seed) => createLayout(sampleFoods, seeded(seed)));

const walk = (layout: Layout, from: Point, dir: Point, seconds: number) => {
  let p = from;
  for (let i = 0; i < seconds * 60; i++) p = movePlayer(layout, p, dir, 1 / 60);
  return p;
};

/** 시작 위치에서 실제로 걸어서 손이 닿는 모든 곳 */
function reachable(layout: Layout): Set<string> {
  const step = 22;
  const found = new Set<string>();
  const seen = new Set<string>();
  const queue = [layout.start];
  while (queue.length > 0 && found.size < layout.stations.length + 1) {
    const p = queue.pop()!;
    const key = `${Math.round(p.x / step)},${Math.round(p.y / step)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const spot = nearestSpot(layout, p, []);
    if (spot) found.add(spot.kind === "food" ? spot.id : "seat");
    for (const dir of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const next = movePlayer(layout, p, dir, step / PLAYER.speed);
      if (next.x !== p.x || next.y !== p.y) queue.push(next);
    }
  }
  return found;
}

test("어떤 배치에서도 모든 음식과 내 자리까지 걸어갈 수 있다", () => {
  LAYOUTS.forEach((layout, seed) => {
    const found = reachable(layout);
    for (const food of sampleFoods) assert.ok(found.has(food.id), `배치 ${seed}: ${food.id}`);
    assert.ok(found.has("seat"), `배치 ${seed}: 내 자리`);
  });
});

test("음식대와 식탁은 방 안에 있고 서로 겹치지 않는다", () => {
  for (const layout of LAYOUTS) {
    const boxes = layout.obstacles;
    assert.equal(layout.guestSeats.length, GUESTS.tables);
    boxes.forEach((a, i) => {
      assert.ok(a.x > 0 && a.y > ROOM.wall && a.x + a.w < ROOM.w && a.y + a.h < ROOM.h);
      for (const b of boxes.slice(i + 1)) {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        assert.ok(apart);
      }
    });
    assert.equal(new Set(layout.stations.map((s) => s.food.id)).size, sampleFoods.length);
  }
});

test("내 자리는 가운데, 위, 아래, 왼쪽, 오른쪽에 고루 나온다", () => {
  const zones = new Map<string, number>();
  for (const { seat } of LAYOUTS) {
    const zone = `${Math.floor((seat.x / ROOM.w) * 3)},${Math.floor(((seat.y - 110) / 1290) * 3)}`;
    zones.set(zone, (zones.get(zone) ?? 0) + 1);
  }
  assert.deepEqual([...zones.keys()].sort(), ["0,1", "1,0", "1,1", "1,2", "2,1"]);
  for (const count of zones.values()) assert.ok(count > 30);
});

test("음식이 적은 뷔페도 차릴 수 있다", () => {
  for (let seed = 0; seed < 50; seed++) {
    const layout = createLayout(sampleFoods.slice(0, 5), seeded(seed));
    assert.equal(layout.stations.length, 5);
    assert.ok(layout.counters.every((c) => c.w > 0));
  }
});

test("대각선으로 걸어도 속도가 빨라지지 않는다", () => {
  const [layout] = LAYOUTS;
  const p = movePlayer(layout, layout.start, { x: 1, y: -1 }, 0.1);
  const moved = Math.hypot(p.x - layout.start.x, p.y - layout.start.y);
  assert.ok(Math.abs(moved - PLAYER.speed * 0.1) < 0.001);
});

test("이미 담은 메뉴는 다시 고를 수 없다", () => {
  const [layout] = LAYOUTS;
  const { food, at } = layout.stations[0];
  const front = { x: at.x, y: at.y + 97 };
  assert.deepEqual(nearestSpot(layout, front, []), { kind: "food", id: food.id, at });
  const next = nearestSpot(layout, front, [food.id]);
  assert.ok(next?.kind !== "food" || next.id !== food.id);
});

test("시작 위치에서 아래로 걸으면 내 자리에 앉을 수 있다", () => {
  for (const layout of LAYOUTS) {
    assert.equal(nearestSpot(layout, walk(layout, layout.start, { x: 0, y: 1 }, 1), [])?.kind, "seat");
  }
});
