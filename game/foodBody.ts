import RAPIER from "@dimforge/rapier3d-compat";
import { FOOD } from "./config.ts";

export interface Pose {
  x: number;
  y: number;
  z: number;
  /** 세로축으로 돌린 각도 */
  yaw: number;
}

/** 보이는 모양 그대로 부딪히는 음식을 떨어뜨립니다. 생김새가 달라도 무게는 모두 같습니다. */
export function dropFood(
  world: RAPIER.World,
  solids: Float32Array[],
  { x, y, z, yaw }: Pose,
  collisionGroups: number,
) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setAngularDamping(FOOD.angularDamping)
      .setCcdEnabled(true),
  );
  const colliders = solids.map((points) => {
    const hull = RAPIER.ColliderDesc.convexHull(points);
    if (!hull) throw new Error("음식 모양을 만들지 못했습니다.");
    return world.createCollider(
      hull
        .setFriction(FOOD.friction)
        .setRestitution(FOOD.restitution)
        .setCollisionGroups(collisionGroups),
      body,
    );
  });
  const volume = colliders.reduce((sum, c) => sum + c.volume(), 0);
  for (const collider of colliders) collider.setMass((FOOD.mass * collider.volume()) / volume);
  return { body, colliders };
}

/** 지금 자세에서 가장 높은 점의 높이 */
export function topOf(body: RAPIER.RigidBody, solids: Float32Array[]): number {
  const { x, y, z, w } = body.rotation();
  // 회전 행렬의 y 줄만 있으면 높이를 구할 수 있습니다.
  const ax = 2 * (x * y + w * z);
  const ay = 1 - 2 * (x * x + z * z);
  const az = 2 * (y * z - w * x);
  let top = -Infinity;
  for (const p of solids) {
    for (let i = 0; i < p.length; i += 3) top = Math.max(top, p[i] * ax + p[i + 1] * ay + p[i + 2] * az);
  }
  return body.translation().y + top;
}
