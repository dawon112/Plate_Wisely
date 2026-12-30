import * as THREE from "three";

/**
 * 음식 모형. 크기는 모두 지름 1.1 안팎이고, 생김새는 제각각입니다.
 * solid 이름을 붙인 부분은 보이는 모양 그대로 부딪히고, 나머지는 장식입니다.
 * 같은 이름끼리는 하나의 덩어리로 묶입니다.
 */
type Solid = string | null;
export type Vec = [number, number, number];

export function add(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  color: number,
  solid: Solid = null,
  position: Vec = [0, 0, 0],
  roughness = 0.75,
) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness }));
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.solid = solid;
  group.add(mesh);
  return mesh;
}

/** [반지름, 높이] 점들을 세로축으로 돌려 만든 둥근 덩어리 */
export const lathe = (points: [number, number][], segments = 20) =>
  new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );

export const ball = (rx: number, ry = rx, rz = rx) => new THREE.SphereGeometry(1, 18, 12).scale(rx, ry, rz);

/** 가로로 누운 막대. 양 끝이 둥급니다. */
export const rod = (r: number, length: number) =>
  new THREE.CapsuleGeometry(r, length - r * 2, 6, 14).rotateZ(Math.PI / 2);

/** 바닥을 살짝 눌러 평평하게 만듭니다. 둥근 음식이 끝없이 구르지 않게 합니다. */
export function press(geometry: THREE.BufferGeometry, bottom: number) {
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < bottom) position.setY(i, bottom);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** 옆에서 본 모양을 두께만큼 밀어낸 덩어리. 가운데가 원점입니다. */
export function slab(outline: [number, number][], depth: number, bevel: number) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  }).translate(0, 0, -depth / 2 + bevel);
}

/** 윗면에 고르게 흩어진 자리 (황금각) */
export function scatter(count: number, spread: number, place: (x: number, z: number, i: number) => void) {
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4;
    const r = spread * Math.sqrt((i + 0.5) / count);
    place(Math.cos(angle) * r, Math.sin(angle) * r, i);
  }
}

export type Builder = (group: THREE.Group) => void;
