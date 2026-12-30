import { PLAYER, ROOM, isBlocked, type Facing, type Layout, type Point } from "./buffet.ts";
import { GUESTS, VISIT } from "./config.ts";

export interface Guest {
  /** 몇 번째로 온 손님인지. 생김새를 이 번호로 정합니다. */
  order: number;
  /** 몇 번째 자리에서 나왔는지 */
  seat: number;
  at: Point;
  facing: Facing;
  moving: boolean;
  walkTime: number;
  seated: boolean;
  /** 나타난 뒤 지난 시간(초) */
  age: number;
  /** 앞으로 지나갈 점들 */
  path: Point[];
  /** 구경 중인 메뉴와, 그 앞에서 더 서성거릴 횟수 */
  station: number;
  strolls: number;
  /** 다음 행동까지 서 있을 시간(초) */
  rest: number;
}

/** 시간이 지날수록 늘어나는 손님들 */
export class Crowd {
  readonly guests: Guest[] = [];
  private clock = 0;
  private grace = 0;
  private findPath: (from: Point, to: Point) => Point[];

  private layout: Layout;
  private random: () => number;

  constructor(layout: Layout, random: () => number = Math.random) {
    this.layout = layout;
    this.random = random;
    this.findPath = createPathfinder(layout);
  }

  /** 접시 화면에서도 시간은 갑니다. 손님은 움직이지 않지만, 돌아오면 그만큼 빨리 늘어납니다. */
  passTime(dt: number) {
    this.clock += dt;
  }

  /** 뷔페로 돌아왔을 때 주위를 살필 시간을 줍니다. */
  giveGrace() {
    this.grace = GUESTS.graceSeconds;
  }

  update(dt: number, player: Point) {
    this.clock += dt;
    if (this.grace > 0) {
      this.grace -= dt;
      for (const guest of this.guests) guest.moving = false;
      return;
    }
    // 이용 시간이 끝나면 더 오지 않습니다.
    const open = Math.min(this.clock, VISIT.limitMinutes / VISIT.minutesPerSecond);
    const due = Math.floor((open - GUESTS.firstAt) / GUESTS.every) + 1;
    if (this.guests.length < due) this.spawn(player);
    for (const guest of this.guests) this.act(guest, dt, player);
  }

  /** 앉아 있는 손님과는 부딪히지 않습니다. */
  bumps(player: Point): boolean {
    return this.guests.some((g) => !g.seated && distance(g.at, player) < GUESTS.bumpDistance);
  }

  private spawn(player: Point) {
    const free = this.layout.guestSeats
      .map((seat, i) => ({ seat: seat.at, i }))
      .filter(({ seat, i }) => {
        const used = this.guests.some((g) => g.seated && g.seat === i);
        return !used && distance(seat, player) > GUESTS.safeDistance;
      });
    if (free.length === 0) return;
    const { seat, i } = this.pick(free);
    this.guests.push({
      order: this.guests.length,
      seat: i,
      at: seat,
      facing: "down",
      moving: false,
      walkTime: 0,
      seated: true,
      age: 0,
      path: [],
      station: -1,
      strolls: 0,
      rest: GUESTS.sitSeconds,
    });
  }

  private act(guest: Guest, dt: number, player: Point) {
    guest.age += dt;
    guest.moving = guest.path.length > 0;
    if (guest.moving) {
      this.walk(guest, dt);
      if (guest.path.length === 0) {
        guest.facing = "up";
        guest.rest = 0.7 + this.random() * 1.3;
      }
      return;
    }
    guest.rest -= dt;
    if (guest.rest > 0) return;
    guest.seated = false;
    if (guest.strolls > 0) {
      guest.strolls--;
      guest.path = this.findPath(guest.at, this.inFrontOf(guest.station));
    } else {
      this.chooseStation(guest, player);
    }
  }

  /** 다른 손님이나 플레이어가 없는 메뉴를 골라 갑니다. */
  private chooseStation(guest: Guest, player: Point) {
    const { stations } = this.layout;
    const others = stations.map((_, i) => i).filter((i) => i !== guest.station);
    const quiet = others.filter(
      (i) => distance(stations[i].at, player) > 170 && !this.guests.some((g) => g.station === i),
    );
    guest.station = this.pick(quiet.length > 0 ? quiet : others);
    guest.strolls = 2 + Math.floor(this.random() * 3);
    guest.path = this.findPath(guest.at, this.inFrontOf(guest.station));
  }

  private inFrontOf(station: number): Point {
    const { at } = this.layout.stations[station];
    return { x: at.x + (this.random() * 2 - 1) * 70, y: at.y + 102 + this.random() * 20 };
  }

  private walk(guest: Guest, dt: number) {
    guest.walkTime += dt * 0.6;
    let left = GUESTS.speed * dt;
    while (left > 0 && guest.path.length > 0) {
      const [next] = guest.path;
      const far = distance(guest.at, next);
      if (far > 0) guest.facing = facingOf(next.x - guest.at.x, next.y - guest.at.y);
      if (far <= left) {
        guest.at = next;
        guest.path.shift();
      } else {
        guest.at = {
          x: guest.at.x + ((next.x - guest.at.x) / far) * left,
          y: guest.at.y + ((next.y - guest.at.y) / far) * left,
        };
      }
      left -= far;
    }
  }

  private pick<T>(items: T[]): T {
    return items[Math.floor(this.random() * items.length)];
  }
}

export function facingOf(dx: number, dy: number): Facing {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** 바닥을 격자로 나눠 음식대와 식탁을 돌아가는 길을 찾습니다. */
export function createPathfinder(layout: Layout): (from: Point, to: Point) => Point[] {
  const size = 30;
  // 모서리에 스치지 않도록 몸집보다 조금 넉넉하게 봅니다.
  const blocked = (x: number, y: number) => isBlocked(layout, x, y, PLAYER.radius + 2);
  const cols = Math.floor(ROOM.w / size);
  const rows = Math.floor(ROOM.h / size);
  const pointOf = (i: number): Point => ({ x: ((i % cols) + 0.5) * size, y: (Math.floor(i / cols) + 0.5) * size });
  const open = Array.from({ length: cols * rows }, (_, i) => {
    const { x, y } = pointOf(i);
    return !blocked(x, y);
  });

  const clear = (a: Point, b: Point) => {
    const steps = Math.ceil(distance(a, b) / 8);
    for (let i = 1; i <= steps; i++) {
      if (blocked(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false;
    }
    return true;
  };
  /** 막히지 않고 바로 갈 수 있는 가장 가까운 칸 */
  const cellNear = (p: Point) => {
    let best = -1;
    let bestDistance = PLAYER.radius * 5;
    open.forEach((free, i) => {
      if (!free) return;
      const d = distance(p, pointOf(i));
      if (d < bestDistance && clear(p, pointOf(i))) {
        best = i;
        bestDistance = d;
      }
    });
    return best;
  };

  return (from, to) => {
    if (blocked(to.x, to.y)) return [];
    if (clear(from, to)) return [to];
    const start = cellNear(from);
    const goal = cellNear(to);
    if (start < 0 || goal < 0) return [];
    // 도착점에서 거꾸로 퍼져 나가면, 각 칸에 다음에 갈 칸이 적힙니다.
    const next = new Int32Array(cols * rows).fill(-1);
    next[goal] = goal;
    const queue = [goal];
    for (let head = 0; head < queue.length && next[start] < 0; head++) {
      const cell = queue[head];
      const x = cell % cols;
      const y = Math.floor(cell / cols);
      const visit = (dx: number, dy: number) => {
        const nx = x + dx;
        const ny = y + dy;
        const i = ny * cols + nx;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || !open[i] || next[i] >= 0) return;
        // 모서리를 가로지르지 않습니다.
        if (dx !== 0 && dy !== 0 && !(open[y * cols + nx] && open[ny * cols + x])) return;
        next[i] = cell;
        queue.push(i);
      };
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) visit(dx, dy);
    }
    if (next[start] < 0) return [];
    const points = [pointOf(start)];
    for (let cell = start; cell !== goal; cell = next[cell]) points.push(pointOf(next[cell]));
    points.push(to);

    // 한 번에 똑바로 갈 수 있는 곳까지는 꺾지 않고 갑니다.
    const path: Point[] = [];
    let here = from;
    for (let i = 0; i < points.length; ) {
      let farthest = i;
      while (farthest + 1 < points.length && clear(here, points[farthest + 1])) farthest++;
      here = points[farthest];
      path.push(here);
      i = farthest + 1;
    }
    return path;
  };
}
