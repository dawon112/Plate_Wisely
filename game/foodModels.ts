import * as THREE from "three";
import { add, ball, lathe, press, scatter, slab, type Builder, type Vec } from "./foodParts.ts";
import type { FoodShape } from "./foods.ts";
import { moreFoods } from "./foodsMore.ts";

const builders: Record<FoodShape, Builder> = {
  ...moreFoods,
  // 바닥은 평평하고 위는 볼록합니다.
  burger(g) {
    add(g, lathe([[0, -0.32], [0.44, -0.32], [0.52, -0.26], [0.52, -0.18], [0, -0.18]]), 0xd98b3f, "all");
    add(g, lathe([[0, -0.18], [0.54, -0.18], [0.56, -0.12], [0.54, -0.05], [0, -0.05]]), 0x5b3020, "all");
    add(g, new THREE.BoxGeometry(0.82, 0.03, 0.82), 0xffc533, null, [0, -0.035, 0]);
    add(g, lathe([[0, -0.03], [0.55, -0.03], [0.58, 0.0], [0.52, 0.03], [0, 0.03]], 9), 0x6fae3a);
    const bun: [number, number][] = [[0, 0.02], [0.53, 0.02]];
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      bun.push([0.54 * Math.cos(a), 0.05 + 0.3 * Math.sin(a)]);
    }
    add(g, lathe(bun), 0xe39a45, "all", [0, 0, 0], 0.5);
    scatter(12, 0.36, (x, z) => {
      const y = 0.05 + 0.3 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.29));
      add(g, ball(0.028, 0.016, 0.02), 0xfff0cf, null, [x, y, z]);
    });
  },
  // 낮고 둥근 고리. 비교적 안정적입니다.
  donut(g) {
    const ring = (r: number, tube: number) =>
      new THREE.TorusGeometry(r, tube, 12, 26).rotateX(Math.PI / 2);
    add(g, ring(0.35, 0.2), 0xd9964f, "all", [0, 0, 0]);
    add(g, press(ring(0.35, 0.207), 0.02), 0xf078a8, "all", [0, 0.005, 0], 0.35);
    const colors = [0xffffff, 0xffd23f, 0x63c7e8, 0x8bd35a];
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4;
      const r = 0.35 + ((i % 3) - 1) * 0.08;
      const bit = add(
        g,
        new THREE.CapsuleGeometry(0.013, 0.05, 2, 6),
        colors[i % 4],
        null,
        [Math.cos(a) * r, 0.005 + Math.sqrt(0.207 ** 2 - (r - 0.35) ** 2), Math.sin(a) * r],
      );
      bit.rotation.set(Math.PI / 2, 0, a * 3);
    }
  },
  // 얇고 뾰족한 조각. 넓게 받쳐 주지만 끝이 튀어나옵니다.
  pizza(g) {
    const flat = (geometry: THREE.BufferGeometry) => geometry.rotateX(-Math.PI / 2);
    add(g, flat(slab([[-0.5, -0.3], [0.5, -0.3], [0.05, 0.6], [-0.05, 0.6]], 0.16, 0.03)), 0xe0a04e, "all");
    add(g, flat(slab([[-0.42, -0.27], [0.42, -0.27], [0.03, 0.52], [-0.03, 0.52]], 0.06, 0.02)), 0xffcb45, null, [0, 0.075, 0]);
    add(g, new THREE.CapsuleGeometry(0.12, 0.84, 6, 12).rotateZ(Math.PI / 2), 0xc97b32, "crust", [0, 0.03, 0.34]);
    for (const [x, z] of [[-0.2, 0.08], [0.17, 0.02], [0, -0.22]]) {
      add(g, new THREE.CylinderGeometry(0.095, 0.095, 0.03, 16), 0xc8362b, null, [x, 0.11, z]);
    }
    for (const [x, z] of [[0.0, 0.14], [-0.07, -0.05], [0.28, 0.15], [0.04, -0.38]]) {
      add(g, ball(0.035, 0.015, 0.03), 0x4f8f3a, null, [x, 0.115, z]);
    }
  },
  // 누운 닭다리. 한쪽은 통통하고 한쪽은 뼈라서 무게가 치우칩니다.
  chicken(g) {
    const meat = lathe(
      [[0, -0.42], [0.17, -0.39], [0.29, -0.28], [0.33, -0.12], [0.28, 0.06], [0.17, 0.22], [0.1, 0.32], [0, 0.34]],
      18,
    ).rotateZ(-Math.PI / 2);
    add(g, press(meat, -0.24), 0xc9752b, "meat", [-0.12, -0.02, 0], 0.6);
    scatter(16, 0.3, (x, z, i) => {
      const r = 0.31 - Math.abs(x + 0.1) * 0.45;
      if (Math.abs(z) < r * 0.9) {
        add(g, ball(0.035), i % 2 ? 0xe09a48 : 0xb5601f, null, [x - 0.12, Math.sqrt(r * r - z * z) - 0.03, z]);
      }
    });
    add(g, new THREE.CylinderGeometry(0.065, 0.065, 0.34, 10).rotateZ(Math.PI / 2), 0xfff3dc, "bone", [0.36, -0.02, 0]);
    add(g, ball(0.09), 0xfff3dc, "bone", [0.52, -0.02, 0.055]);
    add(g, ball(0.09), 0xfff3dc, "bone", [0.52, -0.02, -0.055]);
  },
  // 묵직하고 비스듬한 족발. 윗면이 기울어 있습니다.
  jokbal(g) {
    const leg = lathe(
      [[0, -0.5], [0.34, -0.5], [0.39, -0.44], [0.38, -0.2], [0.29, 0.1], [0.24, 0.32], [0.25, 0.42], [0.18, 0.52], [0, 0.54]],
      18,
    ).rotateZ(-Math.PI / 2);
    add(g, press(leg, -0.24), 0x8a4320, "all", [0, -0.04, 0], 0.25);
    const cut = (r: number, color: number, x: number) =>
      add(g, press(new THREE.CylinderGeometry(r, r, 0.02, 20).rotateZ(Math.PI / 2), -0.22), color, null, [x, -0.04, 0]);
    cut(0.33, 0xf1c9a5, -0.5);
    cut(0.25, 0xb8705a, -0.508);
    cut(0.09, 0xfff3dc, -0.516);
    for (const z of [0.09, -0.09]) add(g, ball(0.12, 0.1, 0.085), 0x54270f, null, [0.5, -0.09, z], 0.3);
    scatter(9, 0.2, (x, z) => add(g, ball(0.022, 0.01, 0.014), 0xffe6b0, null, [x - 0.12, 0.325 - x * 0.3 - z * z * 1.7, z]));
  },
  // 숟가락으로 떠서 엎은 둥근 볶음밥
  friedrice(g) {
    const dome: [number, number][] = [[0, -0.23], [0.5, -0.23]];
    for (let i = 0; i <= 7; i++) {
      const a = (i / 7) * (Math.PI / 2);
      dome.push([0.54 * Math.cos(a), -0.19 + 0.44 * Math.sin(a)]);
    }
    add(g, lathe(dome), 0xf0b95a, "all");
    const colors = [0xffe3a0, 0xffe3a0, 0xf07a2f, 0xffe3a0, 0x5da33c, 0xffd23f, 0xe8697a];
    scatter(64, 0.52, (x, z, i) => {
      const y = -0.19 + 0.44 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.2916));
      const bit = i % 7 === 2 || i % 7 === 4 || i % 7 === 6;
      const grain = add(g, bit ? new THREE.BoxGeometry(0.06, 0.05, 0.06) : ball(0.05, 0.024, 0.026), colors[i % 7], null, [x, y, z]);
      grain.rotation.set(0, i, 0);
    });
  },
  // 세워 둔 삼각김밥. 꼭대기가 뾰족해서 위에 올리기 어렵습니다.
  onigiri(g) {
    const rice: [number, number][] = [
      [-0.42, -0.4], [0.42, -0.4], [0.5, -0.33], [0.49, -0.24],
      [0.1, 0.37], [0, 0.42], [-0.1, 0.37], [-0.49, -0.24], [-0.5, -0.33],
    ];
    add(g, slab(rice, 0.46, 0.06), 0xfdfaf2, "all");
    add(g, slab([[-0.24, -0.41], [0.24, -0.41], [0.24, 0.02], [-0.24, 0.02]], 0.49, 0.01), 0x21352b, null, [0, 0, 0]);
    scatter(8, 0.12, (x, y) => {
      for (const z of [0.232, -0.232]) add(g, ball(0.018, 0.026, 0.01), 0x3a2a1c, null, [x, y + 0.17, z]);
    });
  },
  // 통통한 왕만두. 가운데 주름이 봉긋합니다.
  mandu(g) {
    const body = lathe([
      [0, -0.27], [0.36, -0.27], [0.48, -0.2], [0.53, -0.07], [0.48, 0.07],
      [0.35, 0.18], [0.2, 0.25], [0.1, 0.32], [0, 0.33],
    ]);
    add(g, body, 0xfbf1dc, "all", [0, 0, 0], 0.55);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const fold = add(g, new THREE.CapsuleGeometry(0.02, 0.26, 3, 6), 0xe9d6b0, null, [Math.cos(a) * 0.26, 0.225, Math.sin(a) * 0.26]);
      fold.rotation.set(0, -a + 0.35, Math.PI / 2 - 0.48);
    }
  },
  // 연어 초밥. 길쭉하고 등이 둥급니다.
  sushi(g) {
    add(g, press(ball(0.5, 0.26, 0.3), -0.15), 0xfdfaf2, "all", [0, -0.09, 0]);
    const fish = press(ball(0.56, 0.2, 0.33), -0.02);
    add(g, fish, 0xff8a4c, "all", [0, 0.07, 0], 0.35);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.18;
      const k = Math.sqrt(1 - (x / 0.56) ** 2);
      const stripe = add(g, new THREE.TorusGeometry(1, 0.045, 5, 14, Math.PI), 0xffd0ae, null, [x, 0.07, 0]);
      stripe.rotation.y = Math.PI / 2;
      stripe.scale.set(0.325 * k, 0.2 * k, 0.3);
    }
  },
  // 쐐기 모양 치즈. 윗면이 비탈입니다.
  cheese(g) {
    add(g, slab([[-0.52, -0.27], [0.52, -0.27], [0.52, -0.13], [-0.52, 0.27]], 0.78, 0.03), 0xffc93c, "all");
    const slope = -Math.atan2(0.4, 1.04);
    for (const [x, z, r] of [[-0.3, 0.16, 0.1], [0.02, -0.17, 0.12], [0.28, 0.14, 0.07], [-0.32, -0.2, 0.06]]) {
      const hole = add(g, new THREE.CylinderGeometry(r, r, 0.012, 18), 0xd99a1e, null, [x, 0.07 - x * 0.385, z]);
      hole.rotation.z = slope;
    }
    for (const [x, y, r] of [[-0.3, -0.05, 0.09], [0.05, -0.12, 0.06]]) {
      for (const z of [0.389, -0.389]) {
        add(g, new THREE.CylinderGeometry(r, r, 0.012, 18).rotateX(Math.PI / 2), 0xd99a1e, null, [x, y, z]);
      }
    }
  },
};

export function createFoodModel(shape: FoodShape): THREE.Group {
  const group = new THREE.Group();
  builders[shape](group);
  return group;
}

/** 모형에서 부딪히는 덩어리들의 꼭짓점을 뽑습니다. 덩어리마다 [x, y, z, x, y, z, ...] */
export function solidPoints(model: THREE.Group, directions = 40): Float32Array[] {
  const solids = new Map<string, Map<string, Vec>>();
  const point = new THREE.Vector3();
  for (const child of model.children) {
    if (!(child instanceof THREE.Mesh) || !child.userData.solid) continue;
    child.updateMatrix();
    const points = solids.get(child.userData.solid) ?? new Map<string, Vec>();
    solids.set(child.userData.solid, points);
    const position = child.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(child.matrix);
      points.set(point.toArray().map((n) => n.toFixed(3)).join(), point.toArray());
    }
  }
  return [...solids.values()].map((points) => new Float32Array(outline([...points.values()], directions).flat()));
}

/** 점이 너무 촘촘하면 접시 위에서 떨립니다. 여러 방향에서 가장 튀어나온 점만 남깁니다. */
function outline(points: Vec[], directions: number): Vec[] {
  const kept = new Set<Vec>();
  for (let i = 0; i < directions; i++) {
    const y = 1 - (2 * (i + 0.5)) / directions;
    const r = Math.sqrt(1 - y * y);
    const [dx, dz] = [Math.cos(i * 2.39996) * r, Math.sin(i * 2.39996) * r];
    const reach = (p: Vec) => p[0] * dx + p[1] * y + p[2] * dz;
    kept.add(points.reduce((best, p) => (reach(p) > reach(best) ? p : best)));
  }
  return [...kept];
}

/** 장면에서 빼면서 GPU 메모리도 함께 정리합니다. */
export function disposeObject(object: THREE.Object3D) {
  object.removeFromParent();
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  });
}
