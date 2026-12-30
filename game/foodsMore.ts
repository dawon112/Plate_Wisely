import * as THREE from "three";
import { add, ball, lathe, press, rod, scatter, slab, type Builder } from "./foodParts.ts";

/** 접시에 눕히는 납작한 조각 */
const lying = (geometry: THREE.BufferGeometry) => geometry.rotateX(-Math.PI / 2);
/** 세로로 만든 둥근 덩어리를 옆으로 눕힙니다. */
const sideways = (geometry: THREE.BufferGeometry) => geometry.rotateZ(-Math.PI / 2);
const disc = (r: number, h: number, segments = 22) => new THREE.CylinderGeometry(r, r, h, segments);

/** 반원 모양의 점들 */
function arc(r: number, from: number, to: number, cy = 0, steps = 14): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return [Math.cos(a) * r, Math.sin(a) * r + cy];
  });
}

export const moreFoods = {
  waffle(g) {
    const side: [number, number][] = [[-0.42, -0.46], [0.42, -0.46], [0.46, -0.42], [0.46, 0.42], [0.42, 0.46], [-0.42, 0.46], [-0.46, 0.42], [-0.46, -0.42]];
    add(g, lying(slab(side, 0.2, 0.03)), 0xd9943f, "all");
    for (let i = -2; i <= 2; i++) {
      add(g, new THREE.BoxGeometry(0.07, 0.06, 0.88), 0xeab263, "all", [i * 0.2, 0.12, 0]);
      add(g, new THREE.BoxGeometry(0.88, 0.06, 0.07), 0xeab263, "all", [0, 0.12, i * 0.2]);
    }
    add(g, new THREE.BoxGeometry(0.2, 0.08, 0.2), 0xffe98a, null, [0.03, 0.17, 0.02]).rotation.y = 0.5;
  },
  gimbap(g) {
    add(g, lathe([[0, -0.24], [0.42, -0.24], [0.45, -0.2], [0.45, 0.2], [0.42, 0.24], [0, 0.24]], 24), 0x1f3329, "all");
    add(g, disc(0.4, 0.01), 0xfdfaf2, null, [0, 0.243, 0]);
    const colors = [0xffd23f, 0xf07a2f, 0x4f9a3f, 0xe8697a, 0x8a5a34];
    colors.forEach((color, i) => {
      const a = (i / 5) * Math.PI * 2;
      add(g, disc(0.085, 0.012, 12), color, null, [Math.cos(a) * 0.14, 0.25, Math.sin(a) * 0.14]);
    });
  },
  pudding(g) {
    add(g, lathe([[0, -0.27], [0.48, -0.27], [0.5, -0.23], [0.38, 0.16], [0, 0.16]], 24), 0xffd873, "all", [0, 0, 0], 0.35);
    add(g, lathe([[0, 0.15], [0.39, 0.13], [0.38, 0.2], [0.3, 0.25], [0, 0.27]], 24), 0x8c4a1c, "all", [0, 0, 0], 0.2);
  },
  pancake(g) {
    const cake: [number, number][] = [[0, -0.07], [0.42, -0.07], [0.48, -0.02], [0.48, 0.02], [0.42, 0.07], [0, 0.07]];
    const offsets = [[0.02, 0], [-0.04, 0.03], [0.03, -0.02]];
    offsets.forEach(([x, z], i) => {
      add(g, lathe(cake, 24), 0xf0c27a, "all", [x, (i - 1) * 0.14, z]);
      add(g, disc(0.41, 0.012), 0xb9702e, null, [x, (i - 1) * 0.14 + 0.068, z]);
    });
    add(g, disc(0.26, 0.02), 0x8a4513, null, [0, 0.22, 0.02], 0.15);
    add(g, new THREE.BoxGeometry(0.17, 0.07, 0.17), 0xffe98a, null, [0, 0.255, 0]).rotation.y = 0.4;
  },
  cupcake(g) {
    add(g, lathe([[0, -0.38], [0.3, -0.38], [0.42, -0.02], [0, -0.02]], 18), 0xd8503f, "all");
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pleat = add(g, new THREE.BoxGeometry(0.02, 0.37, 0.05), 0xffffff, null, [Math.cos(a) * 0.365, -0.2, Math.sin(a) * 0.365]);
      pleat.rotation.set(0, -a, -0.32, "YXZ");
    }
    const swirl: [number, number][] = [[0, -0.03], [0.47, -0.02], [0.5, 0.06], [0.42, 0.13], [0.36, 0.14], [0.36, 0.21], [0.27, 0.27], [0.21, 0.28], [0.2, 0.33], [0.08, 0.42], [0, 0.45]];
    add(g, lathe(swirl, 24), 0xfff0dd, "all");
    const colors = [0xf078a8, 0x63c7e8, 0xffd23f];
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      add(g, ball(0.028), colors[i % 3], null, [Math.cos(a) * 0.42, 0.13, Math.sin(a) * 0.42]);
    }
  },
  // 누운 아이스크림콘. 한쪽은 둥글고 한쪽은 뾰족합니다.
  icecream(g) {
    add(g, sideways(lathe([[0, -0.16], [0.25, -0.16], [0.26, -0.1], [0.03, 0.58], [0, 0.59]], 18)), 0xdc9b4a, "cone", [0, -0.02, 0]);
    add(g, press(ball(0.31), -0.25), 0xffa6c1, "scoop", [-0.27, 0, 0]);
    add(g, press(sideways(lathe([[0, -0.2], [0.3, -0.2], [0.31, -0.13], [0.2, -0.1], [0, -0.1]], 18)), -0.24), 0xffa6c1, null, [0.02, 0, 0]);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const x = -0.3 + Math.cos(a) * 0.17;
      const z = Math.sin(a) * 0.17;
      add(g, ball(0.026), 0x6b3a22, null, [x, Math.sqrt(0.0961 - (x + 0.27) ** 2 - z * z), z]);
    }
  },
  friedegg(g) {
    const edge = Array.from({ length: 22 }, (_, i): [number, number] => {
      const a = (i / 22) * Math.PI * 2;
      const r = 0.47 + 0.05 * Math.sin(a * 3) + 0.03 * Math.cos(a * 5);
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
    add(g, lying(slab(edge, 0.12, 0.04)), 0xfffdf6, "all", [0, -0.05, 0], 0.4);
    add(g, ball(0.21, 0.16, 0.21), 0xffb01f, "all", [0.04, 0.01, 0.02], 0.25);
  },
  hotdog(g) {
    for (const z of [0.15, -0.15]) add(g, press(rod(0.19, 0.96), -0.16), 0xd98f42, "all", [0, -0.04, z]);
    add(g, rod(0.12, 1.14), 0xb8432c, "all", [0, 0.11, 0], 0.35);
    for (let i = 0; i < 17; i++) {
      add(g, ball(0.03), 0xffcf2e, null, [-0.44 + i * 0.055, 0.225, Math.sin(i * 1.3) * 0.05], 0.4);
    }
  },
  // 접힌 쪽이 아래로 간 타코. 아래가 둥글어 흔들립니다.
  taco(g) {
    const shell = (r: number, bottom: number) =>
      arc(r, Math.PI, Math.PI * 2, 0.2).map(([x, y]): [number, number] => [x, Math.max(bottom, y)]);
    add(g, slab(shell(0.54, -0.31), 0.4, 0.05), 0xf0b040, "all");
    add(g, slab(shell(0.47, -0.25).map(([x, y]) => [x, y + 0.05]), 0.28, 0.02), 0x7a4426, null, [0, 0.01, 0]);
    const colors = [0x6fae3a, 0xd8392b, 0xffd23f, 0x6fae3a];
    for (let i = 0; i < 15; i++) {
      add(g, ball(0.075, 0.055, 0.075), colors[i % 4], "all", [-0.4 + (i / 14) * 0.8, 0.25, ((i % 3) - 1) * 0.09]);
    }
  },
  croissant(g) {
    const solids = ["left", "left", "left", "middle", "right", "right", "right"];
    solids.forEach((solid, i) => {
      const t = (i - 3) / 3;
      const a = t * 1.35;
      const r = 0.25 - Math.abs(t) * 0.12;
      const part = add(g, press(ball(0.16, r, r), -0.16), i % 2 ? 0xd98a35 : 0xc67826, solid, [
        Math.sin(a) * 0.44, 0, Math.cos(a) * 0.44 - 0.22,
      ], 0.5);
      part.rotation.y = a;
    });
  },
  // 꼭지를 바닥에 두고 선 딸기. 끝이 뾰족합니다.
  strawberry(g) {
    const body: [number, number][] = [[0, -0.32], [0.26, -0.32], [0.42, -0.22], [0.45, -0.08], [0.36, 0.13], [0.19, 0.32], [0.07, 0.42], [0, 0.43]];
    add(g, lathe(body, 24), 0xe0322f, "all", [0, 0, 0], 0.4);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      add(g, ball(0.17, 0.03, 0.08), 0x4f9a3f, null, [Math.cos(a) * 0.33, -0.3, Math.sin(a) * 0.33]).rotation.y = -a;
    }
    for (let i = 0; i < 34; i++) {
      const y = -0.2 + (i / 34) * 0.5;
      const next = body.findIndex((point, k) => k > 1 && point[1] >= y);
      const [[r0, y0], [r1, y1]] = [body[next - 1], body[next]];
      const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
      const a = i * 2.4;
      add(g, ball(0.017, 0.026, 0.017), 0xffe08a, null, [Math.cos(a) * r, y, Math.sin(a) * r]);
    }
  },
  // 잘린 면을 바닥에 두고 선 수박
  watermelon(g) {
    const half = (r: number) => arc(r, 0, Math.PI, -0.27, 18);
    add(g, slab(half(0.55), 0.34, 0.02), 0x2f7a3a, "all");
    add(g, slab(half(0.5), 0.35, 0.01), 0xeaf5d0);
    add(g, slab(half(0.46), 0.36, 0.01), 0xe8433f);
    for (const [x, y] of [[-0.25, -0.14], [0, -0.16], [0.25, -0.14], [-0.13, 0.0], [0.13, 0.0], [0, 0.1]]) {
      for (const z of [0.18, -0.18]) add(g, ball(0.022, 0.036, 0.01), 0x2a1a16, null, [x, y, z]);
    }
  },
  banana(g) {
    for (let i = 0; i < 17; i++) {
      const t = (i - 8) / 8;
      const solid = t < -0.4 ? "left" : t > 0.4 ? "right" : "middle";
      const a = t * 1.05;
      const r = 0.15 - Math.abs(t) ** 3 * 0.07;
      const part = add(g, press(ball(0.16, r, r), -0.12), 0xffd62e, solid, [Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55 - 0.42], 0.5);
      part.rotation.y = a;
    }
    for (const s of [1, -1]) add(g, ball(0.05), 0x5a3b1c, null, [s * 0.55, 0, -0.2]);
  },
  apple(g) {
    const body: [number, number][] = [[0, -0.36], [0.2, -0.38], [0.33, -0.32], [0.44, -0.14], [0.48, 0.06], [0.43, 0.24], [0.28, 0.35], [0.12, 0.34], [0, 0.26]];
    add(g, lathe(body, 24), 0xd8302f, "all", [0, 0, 0], 0.3);
    add(g, new THREE.CylinderGeometry(0.02, 0.026, 0.2, 8), 0x5a3b1c, null, [0.01, 0.36, 0]).rotation.z = -0.2;
    add(g, ball(0.12, 0.02, 0.06), 0x4f9a3f, null, [0.13, 0.42, 0]).rotation.z = 0.35;
  },
  shrimp(g) {
    const body: [number, number][] = [[0, -0.52], [0.13, -0.5], [0.21, -0.4], [0.18, -0.28], [0.22, -0.16], [0.18, -0.03], [0.19, 0.1], [0.14, 0.22], [0.1, 0.32], [0, 0.34]];
    add(g, press(sideways(lathe(body, 16)), -0.16), 0xe8b04c, "body", [0, 0, 0], 0.9);
    scatter(22, 0.4, (x, z) => {
      if (Math.abs(z) < 0.15 && x < 0.18) {
        add(g, ball(0.045, 0.03, 0.045), 0xf5cf7a, null, [x - 0.08, 0.165 * Math.sqrt(1 - (z / 0.19) ** 2), z]);
      }
    });
    for (const s of [1, -1]) {
      add(g, ball(0.17, 0.035, 0.075), 0xe8542f, "tail", [0.43, 0, s * 0.07]).rotation.y = -s * 0.45;
    }
  },
  corn(g) {
    add(g, press(sideways(lathe([[0, -0.5], [0.17, -0.48], [0.24, -0.34], [0.24, 0.1], [0.17, 0.4], [0.08, 0.52], [0, 0.54]], 16)), -0.2), 0xf2b91f, "all");
    for (let i = 0; i < 11; i++) {
      const x = -0.4 + i * 0.082;
      const r = x < 0.1 ? 0.235 : 0.235 - (x - 0.1) * 0.24;
      const ring = add(g, new THREE.TorusGeometry(r, 0.03, 6, 14), 0xffd84a, null, [x, 0, 0], 0.45);
      ring.rotation.y = Math.PI / 2;
      ring.scale.y = 0.93;
    }
    for (const s of [1, -1]) add(g, ball(0.3, 0.05, 0.13), 0x7fb548, null, [-0.32, -0.08, s * 0.2]).rotation.x = s * 0.9;
  },
  eggtart(g) {
    add(g, lathe([[0, -0.18], [0.36, -0.18], [0.52, 0.15], [0.5, 0.18], [0.42, 0.16], [0.4, 0.08], [0, 0.08]], 24), 0xd99a4a, "all");
    add(g, lathe([[0.43, 0.1], [0.3, 0.13], [0, 0.14]], 24), 0xffc93c, "all", [0, 0, 0], 0.25);
    scatter(6, 0.3, (x, z, i) => add(g, disc(0.04 + (i % 3) * 0.02, 0.008, 12), 0x9a5a20, null, [x, 0.137, z]));
  },
  // 삼각으로 자른 샌드위치
  sandwich(g) {
    const half = (s: number): [number, number][] => [[-0.52 * s, -0.27 * s], [0.52 * s, -0.27 * s], [0, 0.46 * s]];
    const layers: [number, number, number, number][] = [
      [-0.15, 0.13, 1, 0xe2b877], [-0.065, 0.05, 1.04, 0x7cb342], [-0.015, 0.05, 1, 0xf08a8a],
      [0.03, 0.04, 1.02, 0xffc93c], [0.07, 0.04, 1, 0xd8392b], [0.15, 0.13, 1, 0xe2b877],
    ];
    for (const [y, h, s, color] of layers) add(g, lying(slab(half(s), h, 0.015)), color, "all", [0, y, 0]);
  },
  // 딸기를 올린 조각 케이크
  cake(g) {
    const wedge = (s: number): [number, number][] => [[-0.38 * s, -0.36 * s], [0.38 * s, -0.36 * s], [0.03, 0.5 * s], [-0.03, 0.5 * s]];
    const layers: [number, number, number][] = [[-0.2, 0.14, 0xf5d592], [-0.11, 0.05, 0xfffaf0], [-0.02, 0.14, 0xf5d592], [0.09, 0.09, 0xfffaf0]];
    for (const [y, h, color] of layers) add(g, lying(slab(wedge(1), h, 0.015)), color, "all", [0, y, 0]);
    add(g, lathe([[0, -0.1], [0.1, -0.1], [0.13, -0.03], [0.07, 0.1], [0, 0.14]], 14), 0xe0322f, "berry", [0, 0.22, 0.12], 0.35);
    for (const x of [-0.2, 0.2]) add(g, ball(0.06, 0.05, 0.06), 0xfffaf0, null, [x, 0.15, 0.24]);
  },
  macaron(g) {
    add(g, lathe([[0, -0.21], [0.3, -0.2], [0.44, -0.13], [0.46, -0.06], [0, -0.06]], 24), 0x8fd0b0, "all", [0, 0, 0], 0.55);
    add(g, disc(0.41, 0.13), 0xfff3dc, "all");
    add(g, lathe([[0, 0.06], [0.46, 0.06], [0.44, 0.13], [0.3, 0.2], [0, 0.22]], 24), 0x8fd0b0, "all", [0, 0, 0], 0.55);
    for (const y of [0.065, -0.065]) {
      add(g, new THREE.TorusGeometry(0.445, 0.025, 6, 26).rotateX(Math.PI / 2), 0xa9dfc4, null, [0, y, 0]);
    }
  },
  steak(g) {
    const cut: [number, number][] = [[-0.5, -0.1], [-0.38, -0.34], [-0.05, -0.4], [0.3, -0.34], [0.5, -0.1], [0.46, 0.18], [0.2, 0.36], [-0.15, 0.32], [-0.42, 0.18]];
    add(g, lying(slab(cut, 0.24, 0.05)), 0xf3d9b8, "all");
    add(g, lying(slab(cut.map(([x, y]) => [x * 0.9, y * 0.9]), 0.25, 0.04)), 0x8a3f28, "all", [0, 0.01, 0], 0.45);
    for (let i = -2; i <= 2; i++) {
      add(g, new THREE.BoxGeometry(0.035, 0.012, 0.5 - Math.abs(i) * 0.07), 0x3d1a10, null, [i * 0.17, 0.137, 0]).rotation.y = 0.35;
    }
    add(g, ball(0.06, 0.02, 0.03), 0x4f8f3a, null, [0.1, 0.15, 0.06]);
  },
  // 세워 둔 도톰한 식빵
  toast(g) {
    const bread = (s: number): [number, number][] =>
      ([[-0.36, -0.4], [0.36, -0.4], [0.4, -0.36], [0.4, 0.08], [0.47, 0.2], [0.42, 0.34], [0.25, 0.4], [-0.25, 0.4], [-0.42, 0.34], [-0.47, 0.2], [-0.4, 0.08], [-0.4, -0.36]] as [number, number][])
        .map(([x, y]) => [x * s, y * s]);
    add(g, slab(bread(1), 0.36, 0.03), 0xb8702c, "all");
    add(g, slab(bread(0.9), 0.375, 0.01), 0xf8e2b4);
    for (const z of [0.19, -0.19]) add(g, new THREE.BoxGeometry(0.2, 0.2, 0.02), 0xffe06a, null, [0.02, 0.02, z]).rotation.z = 0.3;
  },
  bungeoppang(g) {
    const body: [number, number][] = arc(1, 0, Math.PI * 2, 0, 20).slice(0, 20).map(([x, y]) => [x * 0.4 - 0.12, y * 0.29]);
    add(g, lying(slab(body, 0.3, 0.09)), 0xc9802f, "body", [0, 0, 0], 0.6);
    add(g, lying(slab([[0.18, -0.08], [0.55, -0.27], [0.48, 0], [0.55, 0.27], [0.18, 0.08]], 0.22, 0.05)), 0xc9802f, "tail", [0, -0.04, 0], 0.6);
    for (const y of [0.15]) {
      add(g, ball(0.035, 0.02, 0.035), 0x5a2f12, null, [-0.36, y, -0.06]);
      for (let i = 0; i < 6; i++) {
        const scale = add(g, new THREE.TorusGeometry(0.07, 0.014, 5, 10, Math.PI), 0x8f5218, null, [-0.18 + Math.floor(i / 2) * 0.12, y, i % 2 ? 0.07 : -0.07]);
        scale.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
      }
    }
    for (const z of [-0.12, 0, 0.12]) add(g, new THREE.BoxGeometry(0.16, 0.012, 0.018), 0x8f5218, null, [0.42, 0.072, z]).rotation.y = -z * 2;
  },
  // 통째로 누운 계란말이
  eggroll(g) {
    const roll = arc(1, 0, Math.PI * 2, 0, 20).slice(0, 20).map(([x, y]): [number, number] => [x * 0.31, Math.max(-0.2, y * 0.24)]);
    add(g, slab(roll, 1.0, 0.04).rotateY(Math.PI / 2), 0xffd34d, "all");
    for (const s of [1, -1]) {
      for (const r of [0.75, 0.5, 0.25]) {
        const ring = add(g, new THREE.TorusGeometry(r * 0.27, 0.012, 5, 18), 0xe09a28, null, [s * 0.502, 0, 0]);
        ring.rotation.y = Math.PI / 2;
        ring.scale.y = 0.8;
      }
    }
    scatter(18, 0.42, (x, z, i) => {
      if (Math.abs(z) < 0.24) add(g, ball(0.03, 0.012, 0.022), i % 3 ? 0x5da33c : 0xf07a2f, null, [x, 0.24 * Math.sqrt(1 - (z / 0.31) ** 2), z]);
    });
  },
} satisfies Record<string, Builder>;
