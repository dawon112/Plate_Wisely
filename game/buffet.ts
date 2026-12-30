import { GUESTS } from "./config.ts";
import type { Food } from "./foods.ts";
import { shuffle } from "./random.ts";

/** 뷔페 바닥의 배치와 이동 규칙. 화면을 그리는 일은 buffetScene.ts가 맡습니다. */
export interface Point {
  x: number;
  y: number;
}
export interface Rect extends Point {
  w: number;
  h: number;
}
export type Facing = "up" | "down" | "left" | "right";
export interface Station {
  food: Food;
  /** 음식이 놓인 자리 */
  at: Point;
}
export interface Layout {
  counters: Rect[];
  stations: Station[];
  table: Rect;
  seat: Point;
  start: Point;
  /** 손님이 나타나는 자리와 그 앞 식탁 */
  guestSeats: { at: Point; table: Rect }[];
  /** 지나갈 수 없는 것: 음식대와 모든 식탁 */
  obstacles: Rect[];
}
export type Spot = { kind: "food"; id: string; at: Point } | { kind: "seat"; at: Point };

export const ROOM = { w: 2100, h: 1440, wall: 70 };
/** 화면 하나에 담는 넓이. 방이 넓어져도 음식이 보이는 크기는 이 값으로 정해집니다. */
export const VIEW = { w: 1200, h: 800 };
export const PLAYER = { radius: 20, speed: 330 };
/** 이 거리 안에 있으면 스페이스바를 누를 수 있습니다. */
export const REACH = 115;

/** 방을 가로 3칸, 세로 5칸으로 나눠 칸마다 음식대나 내 자리를 놓습니다. */
const COLS = 3;
const ROWS = 5;
const CELL = { w: 680, h: 262, x: 30, y: 100 };
/** 내 자리가 올 수 있는 칸: 가운데, 위, 아래, 왼쪽, 오른쪽 */
const SEAT_CELLS = [7, 1, 13, 6, 8];
const SLOT = 185;
const COUNTER_H = 110;
const PER_COUNTER = 3;
/** 손님 식탁 사이의 간격 */
const TABLE_SLOT = 205;
/** 손님 식탁을 놓도록 비워 두는 칸 */
const GUEST_CELLS = 2;

/** 의자 바로 앞에 놓인 식탁 */
const tableAt = (seat: Point): Rect => ({ x: seat.x - 70, y: seat.y + 23, w: 140, h: 70 });

/** 판마다 새로 뽑는 배치 */
export function createLayout(foods: Food[], random: () => number = Math.random): Layout {
  const center = (cell: number): Point => ({
    x: CELL.x + CELL.w * ((cell % COLS) + 0.5),
    y: CELL.y + CELL.h * (Math.floor(cell / COLS) + 0.5),
  });
  const jitter = (range: number) => (random() * 2 - 1) * range;

  const seatCell = SEAT_CELLS[Math.floor(random() * SEAT_CELLS.length)];
  const middle = center(seatCell);
  const seat = { x: middle.x + jitter(120), y: middle.y + jitter(12) };

  // 음식대 수를 정하고, 음식을 한 접시씩 빈자리가 있는 음식대에 나눠 놓습니다.
  const cells = shuffle(Array.from({ length: COLS * ROWS }, (_, i) => i).filter((c) => c !== seatCell), random);
  const fewest = Math.ceil(foods.length / PER_COUNTER);
  const used = cells.slice(0, Math.min(foods.length, cells.length - GUEST_CELLS, fewest + Math.floor(random() * 3)));
  const groups: Food[][] = used.map(() => []);
  shuffle(foods, random).forEach((food, i) => {
    const open = groups.filter((group) => group.length < PER_COUNTER);
    // 처음에는 음식대마다 하나씩 놓아 빈 음식대가 없게 합니다.
    const group = i < groups.length ? groups[i] : open[Math.floor(random() * open.length)];
    group.push(food);
  });

  const counters: Rect[] = [];
  const stations: Station[] = [];
  groups.forEach((group, i) => {
    const { x, y } = center(used[i]);
    const w = group.length * SLOT;
    const counter = {
      x: x - w / 2 + jitter((CELL.w - w) / 2 - 35),
      y: y - COUNTER_H / 2 + jitter(20),
      w,
      h: COUNTER_H,
    };
    counters.push(counter);
    group.forEach((food, slot) => {
      stations.push({ food, at: { x: counter.x + SLOT * (slot + 0.5), y: counter.y + 35 } });
    });
  });

  // 남은 칸에는 손님 식탁을 나눠 놓습니다.
  const free = cells.slice(used.length);
  const guestSeats = free.flatMap((cell, i) => {
    const count = Math.floor((GUESTS.tables + free.length - 1 - i) / free.length);
    const { x, y } = center(cell);
    const middle = x + jitter((CELL.w - count * TABLE_SLOT) / 2 - 10);
    return Array.from({ length: count }, (_, slot) => {
      const at = { x: middle + (slot - (count - 1) / 2) * TABLE_SLOT, y: y - 25 + jitter(15) };
      return { at, table: tableAt(at) };
    });
  });

  const table = tableAt(seat);
  return {
    counters,
    stations,
    guestSeats,
    table,
    obstacles: [...counters, table, ...guestSeats.map((s) => s.table)],
    seat,
    start: { x: seat.x, y: seat.y - 82 },
  };
}

/** 반지름 r인 사람이 (x, y)에 서면 벽이나 가구에 닿는지 */
export function isBlocked({ obstacles }: Layout, x: number, y: number, r = PLAYER.radius): boolean {
  if (x < r || x > ROOM.w - r || y < ROOM.wall + r || y > ROOM.h - r) return true;
  for (const o of obstacles) {
    const dx = x - Math.max(o.x, Math.min(x, o.x + o.w));
    const dy = y - Math.max(o.y, Math.min(y, o.y + o.h));
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

/** 가로와 세로를 따로 옮겨서, 벽에 비스듬히 부딪혀도 벽을 따라 미끄러집니다. */
export function movePlayer(layout: Layout, from: Point, dir: Point, dt: number): Point {
  const length = Math.hypot(dir.x, dir.y);
  if (length === 0) return from;
  const step = (PLAYER.speed * dt) / Math.max(1, length);
  const x = isBlocked(layout, from.x + dir.x * step, from.y) ? from.x : from.x + dir.x * step;
  const y = isBlocked(layout, x, from.y + dir.y * step) ? from.y : from.y + dir.y * step;
  return { x, y };
}

/** 손이 닿는 가장 가까운 곳. 이미 담은 메뉴는 건너뜁니다. */
export function nearestSpot(layout: Layout, player: Point, taken: string[]): Spot | null {
  const spots: Spot[] = [
    ...layout.stations
      .filter((s) => !taken.includes(s.food.id))
      .map((s): Spot => ({ kind: "food", id: s.food.id, at: s.at })),
    { kind: "seat", at: layout.seat },
  ];
  let best: Spot | null = null;
  let bestDistance = REACH;
  for (const spot of spots) {
    const reach = spot.kind === "seat" ? 75 : REACH;
    const distance = Math.hypot(spot.at.x - player.x, spot.at.y - player.y);
    if (distance <= reach && distance <= bestDistance) {
      best = spot;
      bestDistance = distance;
    }
  }
  return best;
}
