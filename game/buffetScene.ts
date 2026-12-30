import {
  ROOM,
  VIEW,
  createLayout,
  movePlayer,
  nearestSpot,
  type Facing,
  type Layout,
  type Point,
  type Rect,
  type Spot,
  type Station,
} from "./buffet";
import { VISIT } from "./config";
import type { Dishes, Food, FoodShape } from "./foods";
import { Crowd, facingOf, type Guest } from "./guests";

/** 톡 친 것으로 보는 최대 시간(ms)과 움직임(px). 이보다 길면 끌어서 걷는 중입니다. */
export const TAP = { time: 300, move: 10 };

const KEYS: Record<string, Point> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const INK = "#241c17";
const GOLD = "#c79a55";
const ACCENT = "#d23d22";
const SKIN = "#f6cfa8";
/** 손님마다 다른 옷과 머리 색 */
const GUEST_LOOKS = [
  { shirt: "#4a7fc4", hair: "#e6ddd0" },
  { shirt: "#8a5aa8", hair: "#a3a6ab" },
  { shirt: "#4f8f4a", hair: "#bd6f30" },
  { shirt: "#c2577f", hair: "#9a5a3c" },
  { shirt: "#8391a5", hair: "#d8b25a" },
  { shirt: "#2f9c95", hair: "#5b3a29" },
  { shirt: "#d9774a", hair: "#4a4a52" },
  { shirt: "#e3dccb", hair: "#a8462f" },
  { shirt: "#5a5fa8", hair: "#c98f4e" },
  { shirt: "#a3b84f", hair: "#7a5c80" },
  { shirt: "#e09bb5", hair: "#5b3a29" },
  { shirt: "#7a4a35", hair: "#e6ddd0" },
];
const FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif';
/** 휴대폰에서 너무 작아지지 않도록 하는 최소 확대 비율. 넘치면 카메라가 따라갑니다. */
const MIN_SCALE = 0.62;
const STICK = 46;

interface Person {
  at: Point;
  facing: Facing;
  moving: boolean;
  walkTime: number;
  seated: boolean;
}

/** 접시를 든 플레이어가 돌아다니는 2D 뷔페 화면 */
export class BuffetScene {
  private ctx: CanvasRenderingContext2D;
  private images = new Map<FoodShape, HTMLImageElement>();
  private dishes: Dishes = {};
  private layout: Layout;
  private taken: string[] = [];
  private player: Point;
  private facing: Facing = "up";
  private walkTime = 0;
  private moving = false;
  private seated = false;
  private crowd: Crowd;
  /** 넘어진 뒤 지난 시간(초). 넘어지지 않았으면 null */
  private fallen: number | null = null;
  private active = true;
  private playable = false;
  private ticking = false;
  /** 뷔페에 들어온 뒤 지난 실제 시간(초) */
  private clock = 0;
  private minute = 0;
  private actionKey = window.matchMedia("(pointer: coarse)").matches ? "톡" : "스페이스";
  private near: Spot | null = null;

  private keys = new Set<string>();
  private stick: { id: number; from: Point; to: Point; since: number; moved: boolean } | null = null;

  private width = 0;
  private height = 0;
  private frameId = 0;
  private lastTime = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    private foods: Food[],
    thumbnails: Record<FoodShape, string>,
    /** 음식이나 자리 앞에서 스페이스바를 누르거나 화면을 톡 쳤을 때 */
    private onInteract: (spot: Spot) => void,
    /** 손님과 부딪혀 넘어졌을 때 */
    private onBump: () => void,
    /** 게임 속 시간이 1분 지날 때마다 */
    private onMinute: (minute: number) => void,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.layout = createLayout(foods);
    this.player = this.layout.start;
    this.crowd = new Crowd(this.layout);
    for (const [shape, src] of Object.entries(thumbnails) as [FoodShape, string][]) {
      const image = new Image();
      image.src = src;
      this.images.set(shape, image);
    }
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.stopInput);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerEnd);
    canvas.addEventListener("pointercancel", this.onPointerEnd);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement ?? canvas);
    this.resize();
    this.frameId = requestAnimationFrame(this.frame);
  }

  /** active: 화면을 그릴지 / playable: 걷고 담을 수 있는지 / ticking: 이용 시간이 가는지 */
  setActive(active: boolean, playable: boolean, ticking: boolean) {
    this.ticking = ticking;
    if (active && !this.active) this.crowd.giveGrace();
    this.active = active;
    this.playable = playable;
    this.stopInput();
  }

  setTaken(ids: string[]) {
    this.taken = ids;
  }

  private interact() {
    if (!this.playable || !this.near) return;
    // 화면이 바뀌는 사이에 손님과 부딪히지 않게 바로 멈춥니다.
    if (this.near.kind === "food") this.playable = false;
    this.onInteract(this.near);
  }

  sit() {
    this.seated = true;
    this.facing = "down";
    this.player = this.layout.seat;
    this.stopInput();
  }

  /** 새 판: 음식대와 내 자리의 위치, 음식 종류가 모두 바뀝니다. */
  newGame(dishes: Dishes) {
    this.dishes = dishes;
    this.layout = createLayout(this.foods);
    this.seated = false;
    this.facing = "up";
    this.player = this.layout.start;
    this.taken = [];
    this.crowd = new Crowd(this.layout);
    this.fallen = null;
    this.clock = 0;
    this.minute = 0;
    this.onMinute(0);
  }

  dispose() {
    cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.stopInput);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerEnd);
    this.canvas.removeEventListener("pointercancel", this.onPointerEnd);
  }

  // ---------- 조작 ----------

  // event.code를 쓰면 한글 입력 상태에서도 같은 키로 인식됩니다.
  private onKeyDown = (event: KeyboardEvent) => {
    if (!this.playable || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) this.interact();
    }
    if (KEYS[event.code]) {
      event.preventDefault();
      this.keys.add(event.code);
    }
  };

  private onKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };

  private stopInput = () => {
    this.keys.clear();
    this.stick = null;
  };

  private localPoint(event: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private onPointerDown = (event: PointerEvent) => {
    if (!this.playable || this.stick) return;
    const point = this.localPoint(event);
    this.stick = { id: event.pointerId, from: point, to: point, since: event.timeStamp, moved: false };
    this.canvas.setPointerCapture(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.stick?.id !== event.pointerId) return;
    const { from } = this.stick;
    const to = this.localPoint(event);
    this.stick.to = to;
    if (Math.hypot(to.x - from.x, to.y - from.y) > TAP.move) this.stick.moved = true;
  };

  private onPointerEnd = (event: PointerEvent) => {
    if (this.stick?.id !== event.pointerId) return;
    const { since, moved } = this.stick;
    this.stick = null;
    if (event.type === "pointerup" && !moved && event.timeStamp - since < TAP.time) this.interact();
  };

  private direction(): Point {
    let x = 0;
    let y = 0;
    for (const key of this.keys) {
      x += KEYS[key].x;
      y += KEYS[key].y;
    }
    if (this.stick) {
      const dx = (this.stick.to.x - this.stick.from.x) / STICK;
      const dy = (this.stick.to.y - this.stick.from.y) / STICK;
      if (Math.hypot(dx, dy) > 0.2) {
        x += dx;
        y += dy;
      }
    }
    return { x, y };
  }

  // ---------- 매 프레임 ----------

  private frame = (time: number) => {
    this.frameId = requestAnimationFrame(this.frame);
    const dt = Math.min((time - this.lastTime) / 1000, 0.05);
    this.lastTime = time;
    if (this.ticking && this.fallen === null) this.tick(dt);
    if (!this.active) return this.crowd.passTime(dt);

    if (this.fallen !== null) this.fallen += dt;
    else if (!this.seated) {
      const dir = this.direction();
      this.moving = dir.x !== 0 || dir.y !== 0;
      if (this.moving) {
        this.player = movePlayer(this.layout, this.player, dir, dt);
        this.walkTime += dt;
        this.facing = facingOf(dir.x, dir.y);
      }
    }
    if (this.playable || this.seated) this.crowd.update(dt, this.player);
    if (this.playable && this.crowd.bumps(this.player)) this.fall();
    const near = this.seated || this.fallen !== null ? null : nearestSpot(this.layout, this.player, this.taken);
    if (spotKey(near) !== spotKey(this.near)) {
      this.near = near;
    }
    this.draw(time / 1000);
  };

  private tick(dt: number) {
    this.clock += dt;
    const minute = Math.min(VISIT.limitMinutes, Math.floor(this.clock * VISIT.minutesPerSecond));
    if (minute === this.minute) return;
    this.minute = minute;
    this.onMinute(minute);
  }

  private fall() {
    this.fallen = 0;
    this.playable = false;
    this.moving = false;
    this.stopInput();
    this.onBump();
  }

  private resize() {
    const parent = this.canvas.parentElement ?? this.canvas;
    this.width = parent.clientWidth;
    this.height = parent.clientHeight;
    const ratio = Math.min(window.devicePixelRatio, 2);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
  }

  // ---------- 그리기 ----------

  private draw(time: number) {
    const { ctx, width, height } = this;
    const ratio = this.canvas.width / Math.max(1, width);
    const scale = Math.max(MIN_SCALE, Math.min(width / VIEW.w, height / VIEW.h));
    const camera = (view: number, room: number, focus: number) =>
      view >= room * scale
        ? (view - room * scale) / 2
        : Math.min(0, Math.max(view - room * scale, view / 2 - focus * scale));

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    const left = camera(width, ROOM.w, this.player.x);
    const top = camera(height, ROOM.h, this.player.y);
    ctx.translate(left, top);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, ROOM.w, ROOM.h);
    ctx.clip();

    this.drawRoom();
    const { counters, stations, table, seat } = this.layout;
    counters.forEach((counter) => this.drawCounter(counter));
    stations.forEach((station) => this.drawStation(station));
    const { guests } = this.crowd;
    this.layout.guestSeats.forEach((guestSeat, i) => {
      this.drawChair(guestSeat.at.x, guestSeat.at.y - 8, "#86684a");
      const sitting = guests.find((g) => g.seat === i && g.seated);
      if (sitting) this.drawGuest(sitting, time);
      this.drawTable(guestSeat.table, "#f3eee6");
    });
    this.drawChair(seat.x, seat.y - 8, ACCENT);
    // 아래쪽에 있는 사람이 앞에 보이게 합니다.
    const walking = guests.filter((g) => !g.seated).sort((a, b) => a.at.y - b.at.y);
    if (this.seated) {
      walking.forEach((guest) => this.drawGuest(guest, time));
      this.drawPlayer(time);
      this.drawTable(table, "#ffe3b8");
      this.drawPlate(table.x + table.w / 2, table.y + 30);
    } else {
      this.drawTable(table, "#ffe3b8");
      this.text("내 자리", table.x + table.w / 2, table.y + 28, 20, INK);
      const behind = walking.filter((guest) => guest.at.y <= this.player.y);
      behind.forEach((guest) => this.drawGuest(guest, time));
      this.drawPlayer(time);
      walking.slice(behind.length).forEach((guest) => this.drawGuest(guest, time));
      if (this.playable) this.drawBubble(time);
    }
    ctx.restore();
    if (this.playable) this.drawSeatPointer(left + seat.x * scale, top + (seat.y + 30) * scale);
    this.drawStick();
  }

  private box(x: number, y: number, w: number, h: number, r: number, color: string) {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, w, h, r);
    this.ctx.fill();
  }

  private oval(x: number, y: number, rx: number, ry: number, color: string) {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    this.ctx.fill();
  }

  private text(value: string, x: number, y: number, size: number, color: string) {
    this.ctx.font = `700 ${size}px ${FONT}`;
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    this.ctx.fillStyle = color;
    this.ctx.fillText(value, x, y);
  }

  /** 브랜드 이름표. 길면 두 줄로 나누고, 그래도 넘치면 줄입니다. */
  private label(value: string, x: number, y: number, color: string) {
    const { ctx } = this;
    const maxWidth = 172;
    ctx.font = `700 20px ${FONT}`;
    if (ctx.measureText(value).width <= maxWidth) return this.text(value, x, y, 20, color);

    ctx.font = `700 15px ${FONT}`;
    const fits = (text: string) => ctx.measureText(text).width <= maxWidth;
    let first = "";
    for (const word of value.split(" ")) {
      const next = first ? `${first} ${word}` : word;
      if (!fits(next)) break;
      first = next;
    }
    if (!first) while (fits(value.slice(0, first.length + 1))) first = value.slice(0, first.length + 1);
    let second = value.slice(first.length).trim();
    if (!fits(second)) {
      while (!fits(`${second}…`)) second = second.slice(0, -1);
      second = `${second.trimEnd()}…`;
    }
    this.text(first, x, second ? y - 9 : y, 15, color);
    this.text(second, x, y + 9, 15, color);
  }

  private drawRoom() {
    const { ctx } = this;
    ctx.fillStyle = "#3b3633";
    ctx.fillRect(0, 0, ROOM.w, ROOM.h);
    ctx.fillStyle = "#322e2b";
    const tile = 80;
    for (let y = 0; y * tile < ROOM.h; y++) {
      for (let x = y % 2; x * tile < ROOM.w; x += 2) {
        ctx.fillRect(x * tile, y * tile, tile, tile);
      }
    }
    ctx.fillStyle = "#171412";
    ctx.fillRect(0, 0, ROOM.w, ROOM.wall);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, ROOM.wall - 5, ROOM.w, 5);
    for (let x = 150; x < ROOM.w; x += 225) {
      this.box(x - 45, 12, 90, 36, 6, "#e9bd72");
      ctx.fillStyle = "#171412";
      ctx.fillRect(x - 2, 12, 4, 36);
    }
  }

  private drawCounter({ x, y, w, h }: Rect) {
    this.box(x + 6, y + 10, w, h, 12, "rgba(0, 0, 0, 0.35)");
    this.box(x, y, w, h, 12, "#6d4326");
    this.box(x, y, w, h - 34, 12, GOLD);
    this.box(x, y, w, h - 38, 12, "#f5efe4");
    // 진열대 앞면의 세로 주름
    this.ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
    for (let i = x + 20; i < x + w - 10; i += 40) this.ctx.fillRect(i, y + h - 34, 20, 30);
  }

  private drawStation({ food: { id, name }, at }: Station) {
    const taken = this.taken.includes(id);
    const near = this.near?.kind === "food" && this.near.id === id;
    this.oval(at.x, at.y + 14, 50, 21, near ? "#ffd23f" : "#cdc3b3");
    this.oval(at.x, at.y + 11, 43, 16, "#ebe4d8");
    const image = this.images.get(this.dishes[id]);
    if (!taken && image?.complete) this.ctx.drawImage(image, at.x - 40, at.y - 46, 80, 80);
    this.label(taken ? "담았어요" : name, at.x, at.y + 57, taken ? "#d8b592" : "#ffffff");
  }

  private drawChair(x: number, y: number, color: string) {
    this.box(x - 25, y - 34, 50, 42, 10, color);
    this.box(x - 20, y - 12, 40, 26, 8, "rgba(0, 0, 0, 0.16)");
  }

  private drawTable({ x, y, w, h }: Rect, color: string) {
    this.box(x + 5, y + 8, w, h, 14, "rgba(0, 0, 0, 0.35)");
    this.box(x, y, w, h, 14, "#b98a55");
    this.box(x, y, w, h - 12, 14, color);
  }

  /** 접시와, 지금까지 담은 음식 탑 */
  private drawPlate(x: number, y: number) {
    this.oval(x, y + 4, 25, 9, "#a9baba");
    this.oval(x, y, 25, 9, "#ffffff");
    this.taken.forEach((id, i) => {
      const image = this.images.get(this.dishes[id]);
      const side = i % 2 ? 9 : -9;
      const level = Math.floor(i / 2);
      if (image?.complete) this.ctx.drawImage(image, x + side - 13, y - 20 - level * 11, 26, 26);
    });
  }

  private drawPlayer(time: number) {
    if (this.fallen !== null) return this.drawFall(this.fallen);
    const { player: at, facing, moving, walkTime, seated } = this;
    this.drawPerson({ at, facing, moving, walkTime, seated }, "#f2b632", "#8f5631", time, !seated);
  }

  private drawGuest(guest: Guest, time: number) {
    const { shirt, hair } = GUEST_LOOKS[guest.order % GUEST_LOOKS.length];
    this.ctx.globalAlpha = Math.min(1, guest.age / 0.4);
    this.drawPerson(guest, shirt, hair, time, false);
    this.ctx.globalAlpha = 1;
  }

  private drawPerson(person: Person, shirt: string, hair: string, time: number, plate: boolean) {
    const { at: { x, y }, facing, seated } = person;
    const step = person.moving && !seated ? Math.sin(person.walkTime * 14) : 0;
    const bob = seated ? Math.sin(time * 3) : Math.abs(step) * -3;
    const side = facing === "left" ? -1 : facing === "right" ? 1 : 0;
    const plateX = x + side * 26;
    const plateY = y - 22 + bob + (facing === "up" ? -8 : 4);

    this.oval(x, y + 2, 22, 8, "rgba(0, 0, 0, 0.35)");
    if (!seated) {
      this.box(x - 13, y - 10 + Math.max(0, step) * -5, 10, 12, 4, "#bfa88a");
      this.box(x + 3, y - 10 + Math.min(0, step) * 5, 10, 12, 4, "#bfa88a");
    }
    if (plate && facing === "up") this.drawPlate(plateX, plateY);
    this.box(x - 18, y - 36 + bob, 36, 32, 11, shirt);
    this.drawHead(x, y - 51 + bob, facing, side, hair);
    if (plate && facing !== "up") {
      this.drawPlate(plateX, plateY);
      this.oval(plateX - 21, plateY + 3, 5, 5, SKIN);
      this.oval(plateX + 21, plateY + 3, 5, 5, SKIN);
    }
  }

  /** 머리카락 색으로 머리를 통째로 칠하고, 그 안쪽에만 얼굴을 그려 윤곽이 늘 맞습니다. */
  private drawHead(x: number, y: number, facing: Facing, side: number, hair: string) {
    const { ctx } = this;
    this.oval(x, y, 22, 21, hair);
    if (facing === "up") return;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 21, 0, 0, Math.PI * 2);
    ctx.clip();
    this.oval(x + side * 9, y + 11, 21, 18, SKIN);
    ctx.restore();
    if (side <= 0) this.oval(x - 7 + side * 6, y + 4, 2.6, 3.4, INK);
    if (side >= 0) this.oval(x + 7 + side * 6, y + 4, 2.6, 3.4, INK);
  }

  /** 앞으로 넘어지면서 접시와 음식이 흩어집니다. */
  private drawFall(seconds: number) {
    const { ctx, player: { x, y } } = this;
    const side = this.facing === "left" ? -1 : 1;
    const tip = Math.min(1, seconds / 0.35) ** 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * tip * (Math.PI / 2));
    ctx.translate(-x, -y);
    const pose: Person = { at: { x, y }, facing: "down", moving: false, walkTime: 0, seated: false };
    this.drawPerson(pose, "#f2b632", "#8f5631", 0, false);
    ctx.restore();

    // 떠올랐다가 바닥에 떨어지는 움직임
    const flight = Math.min(1, seconds / 0.6);
    const hop = Math.sin(flight * Math.PI) * 60;
    const plateX = x + side * (26 + flight * 84);
    this.oval(plateX, y + 4 - hop, 25, 9, "#a9baba");
    this.oval(plateX, y - hop, 25, 9, "#ffffff");
    this.taken.forEach((id, i) => {
      const image = this.images.get(this.dishes[id]);
      if (!image?.complete) return;
      const angle = i * 2.4;
      const spread = flight * (36 + (i % 3) * 14);
      ctx.save();
      ctx.translate(plateX + Math.cos(angle) * spread, y + Math.sin(angle) * spread * 0.6 - hop * 1.2);
      ctx.rotate(flight * (i % 2 ? 2 : -2));
      ctx.drawImage(image, -16, -16, 32, 32);
      ctx.restore();
    });
  }

  private drawBubble(time: number) {
    if (!this.near) return;
    const { ctx } = this;
    const spot = this.near;
    const name = spot.kind === "food" ? this.foods.find((f) => f.id === spot.id)?.name : "";
    const needsFood = spot.kind === "seat" && this.taken.length === 0;
    const label = needsFood ? "먼저 음식을 담아 오세요" : spot.kind === "seat" ? "앉기" : `${name} 담기`;
    ctx.font = `700 22px ${FONT}`;
    const capWidth = ctx.measureText(this.actionKey).width * (16 / 22) + 18;
    const keyWidth = needsFood ? 0 : capWidth + 10;
    const w = ctx.measureText(label).width + keyWidth + 32;
    const x = Math.min(ROOM.w - w / 2 - 8, Math.max(w / 2 + 8, spot.at.x));
    const y = (spot.kind === "seat" ? this.player.y - 118 : spot.at.y - 66) + Math.sin(time * 4) * 2;
    this.box(x - w / 2, y - 22, w, 44, 12, "#fff6e4");
    if (!needsFood) {
      this.box(x - w / 2 + 12, y - 14, capWidth, 28, 6, INK);
      this.text(this.actionKey, x - w / 2 + 12 + capWidth / 2, y + 1, 16, "#ffffff");
    }
    this.text(label, x + keyWidth / 2, y + 1, 22, INK);
  }

  /** 내 자리가 화면 밖에 있으면 가장자리에서 방향을 알려 줍니다. (x, y)는 화면에서의 위치입니다. */
  private drawSeatPointer(x: number, y: number) {
    const { ctx, width, height } = this;
    if (x > 0 && x < width && y > 0 && y < height) return;
    const px = Math.min(width - 56, Math.max(56, x));
    const py = Math.min(height - 34, Math.max(34, y));
    this.box(px - 42, py - 17, 84, 34, 10, ACCENT);
    this.text("내 자리", px, py + 1, 16, "#ffffff");
    const angle = Math.atan2(y - py, x - px);
    // 알약 모양 바깥에 화살촉을 붙입니다.
    const reach = Math.min(42 / Math.abs(Math.cos(angle) || 1e-6), 17 / Math.abs(Math.sin(angle) || 1e-6));
    ctx.save();
    ctx.translate(px + Math.cos(angle) * reach, py + Math.sin(angle) * reach);
    ctx.rotate(angle);
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-2, -9);
    ctx.lineTo(-2, 9);
    ctx.fill();
    ctx.restore();
  }

  private drawStick() {
    if (!this.stick) return;
    const { from, to } = this.stick;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const shrink = Math.min(1, STICK / Math.max(1, Math.hypot(dx, dy)));
    this.oval(from.x, from.y, STICK, STICK, "rgba(255, 255, 255, 0.2)");
    this.oval(from.x + dx * shrink, from.y + dy * shrink, 22, 22, "rgba(255, 255, 255, 0.85)");
  }
}

function spotKey(spot: Spot | null): string {
  if (!spot) return "";
  return spot.kind === "food" ? spot.id : "seat";
}
