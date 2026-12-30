import assert from "node:assert/strict";
import { test } from "node:test";
import RAPIER from "@dimforge/rapier3d-compat";
import { FOOD, GRAVITY, PLATE, TONGS } from "./config.ts";
import { dropFood, topOf } from "./foodBody.ts";
import { createFoodModel, solidPoints } from "./foodModels.ts";
import { FOOD_SHAPES } from "./foods.ts";

const ALL = (1 << 16) | 1;
await RAPIER.init();

test("모든 음식은 빈 접시 가운데에 떨어뜨리면 접시에 남고, 무게가 같다", () => {
  for (const shape of FOOD_SHAPES) {
    for (const yaw of [0, 1, 2.5, 4]) {
      const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
      world.createCollider(
        RAPIER.ColliderDesc.cylinder(0.05, PLATE.radius)
          .setTranslation(0, PLATE.topY - 0.05, 0)
          .setCollisionGroups(ALL),
      );
      const solids = solidPoints(createFoodModel(shape));
      const { body } = dropFood(world, solids, { x: 0, y: PLATE.topY + TONGS.clearance, z: 0, yaw }, ALL);
      for (let i = 0; i < 240; i++) world.step();

      const { x, y, z } = body.translation();
      assert.ok(y > PLATE.topY && Math.hypot(x, z) < 0.5, `${shape} ${yaw}: ${x}, ${y}, ${z}`);
      assert.ok(body.linvel().y ** 2 < 0.001, `${shape} 멈추지 않음`);
      const height = topOf(body, solids) - PLATE.topY;
      assert.ok(height > 0.15 && height < 1.1, `${shape} 높이 ${height}`);
      assert.ok(Math.abs(body.mass() - FOOD.mass) < 0.001, `${shape} 무게 ${body.mass()}`);
      world.free();
    }
  }
});
