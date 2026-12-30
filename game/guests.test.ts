import assert from "node:assert/strict";
import { test } from "node:test";
import { createLayout, isBlocked, type Point } from "./buffet.ts";
import { GUESTS, VISIT } from "./config.ts";
import { Crowd, createPathfinder } from "./guests.ts";
import { seeded } from "./random.ts";
import { sampleFoods } from "./sample.ts";

const open = (seed: number) => {
  const layout = createLayout(sampleFoods, seeded(seed));
  return { layout, crowd: new Crowd(layout, seeded(seed + 1000)) };
};
const run = (crowd: Crowd, player: Point, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 30; i++) {
    crowd.update(1 / 30, player);
    each?.();
  }
};
const AWAY = { x: -1000, y: -1000 };

test("손님은 이용 시간이 끝날 때까지 계속 늘고, 그 뒤에는 오지 않는다", () => {
  const { crowd, layout } = open(1);
  run(crowd, layout.start, GUESTS.firstAt - 1);
  assert.equal(crowd.guests.length, 0);
  run(crowd, AWAY, 2);
  assert.equal(crowd.guests.length, 1);
  run(crowd, AWAY, GUESTS.every);
  assert.equal(crowd.guests.length, 2);
  run(crowd, AWAY, 300);
  const limit = VISIT.limitMinutes / VISIT.minutesPerSecond;
  assert.equal(crowd.guests.length, Math.floor((limit - GUESTS.firstAt) / GUESTS.every) + 1);
  assert.ok(crowd.guests.length > GUESTS.tables);
});

test("한 자리에 두 손님이 함께 앉지 않는다", () => {
  for (let seed = 0; seed < 25; seed++) {
    const { crowd } = open(seed);
    run(crowd, AWAY, 120, () => {
      const seats = crowd.guests.filter((g) => g.seated).map((g) => g.seat);
      assert.equal(new Set(seats).size, seats.length, `배치 ${seed}`);
    });
  }
});

test("손님은 음식대나 식탁을 뚫고 지나가지 않고, 여러 메뉴를 돌아다닌다", () => {
  for (let seed = 0; seed < 25; seed++) {
    const { crowd, layout } = open(seed);
    const visited = new Set<number>();
    run(crowd, AWAY, 120, () => {
      for (const { at, seated, station } of crowd.guests) {
        if (!seated) assert.ok(!isBlocked(layout, at.x, at.y), `배치 ${seed}: ${at.x}, ${at.y}`);
        visited.add(station);
      }
    });
    assert.ok(visited.size >= 6, `배치 ${seed}: 메뉴 ${visited.size}곳`);
  }
});

test("모든 손님 자리에서 모든 메뉴로 가는 길이 있다", () => {
  for (let seed = 0; seed < 60; seed++) {
    const { layout } = open(seed);
    const findPath = createPathfinder(layout);
    for (const { at } of layout.guestSeats) {
      for (const station of layout.stations) {
        assert.ok(findPath(at, { x: station.at.x, y: station.at.y + 105 }).length > 0, `배치 ${seed}`);
      }
    }
  }
});

test("플레이어 가까이에서는 나타나지 않고, 앉아 있는 동안에는 부딪히지 않는다", () => {
  for (let seed = 0; seed < 30; seed++) {
    const { crowd, layout } = open(seed);
    const player = layout.guestSeats[0].at;
    run(crowd, player, GUESTS.firstAt + 0.1);
    for (const guest of crowd.guests) {
      assert.ok(guest.seated);
      assert.ok(Math.hypot(guest.at.x - player.x, guest.at.y - player.y) > GUESTS.safeDistance);
      assert.equal(crowd.bumps(guest.at), false);
    }
  }
});

test("걷는 손님과 겹치면 부딪힌다", () => {
  const { crowd } = open(3);
  run(crowd, AWAY, GUESTS.firstAt + GUESTS.sitSeconds + 2);
  const { x, y } = crowd.guests[0].at;
  assert.equal(crowd.bumps({ x: x + 10, y }), true);
  assert.equal(crowd.bumps({ x: x + GUESTS.bumpDistance + 1, y }), false);
});

test("접시 화면에서도 시간이 가고, 돌아온 직후에는 손님이 잠깐 멈춘다", () => {
  const { crowd } = open(4);
  run(crowd, AWAY, GUESTS.firstAt + 5);
  crowd.passTime(GUESTS.every);
  crowd.giveGrace();
  const before = crowd.guests.map((g) => g.at);
  run(crowd, AWAY, GUESTS.graceSeconds * 0.9);
  assert.deepEqual(crowd.guests.map((g) => g.at), before);
  run(crowd, AWAY, 1);
  assert.equal(crowd.guests.length, 2);
});
