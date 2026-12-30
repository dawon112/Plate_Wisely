import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { FOOD, GRAVITY, PLATE, SETTLE, TONGS } from "./config";
import { TAP } from "./buffetScene";
import { dropFood, topOf } from "./foodBody";
import { createFoodModel, disposeObject, solidPoints } from "./foodModels";
import { FOOD_SHAPES, type Dishes, type FoodShape } from "./foods";
import { isBelowPlate, type DroppedFood } from "./score";

/** idle: 집게가 빈 상태 / holding: 집게로 든 상태 / settling: 떨어뜨린 음식이 멈추기를 기다리는 중 */
export type Phase = "idle" | "holding" | "settling";

export interface PlateState {
  phase: Phase;
  heldId: string | null;
  dropped: DroppedFood[];
}

interface FoodBody extends DroppedFood {
  body: RAPIER.RigidBody;
  colliders: RAPIER.Collider[];
  solids: Float32Array[];
  model: THREE.Group;
  /** 정지 판정 기준 위치. 여기서 벗어나면 움직인 것으로 봅니다. */
  anchor: THREE.Vector3;
}

const STEP = 1 / 60;

/** 집게가 벌어지는 축의 높이와, 똑바로 섰을 때 집는 너비의 절반 */
const pivotY = 2;
const gripX = FOOD.radius + 0.04;

function gripAngleFor(solids: Float32Array[], yaw: number): number {
  let half = 0;
  for (const p of solids) {
    for (let i = 0; i < p.length; i += 3) {
      // 집게가 닿는 가운데 높이에서만 너비를 잽니다.
      if (Math.abs(p[i + 1]) < 0.18) {
        half = Math.max(half, Math.abs(p[i] * Math.cos(yaw) + p[i + 2] * Math.sin(yaw)));
      }
    }
  }
  return Math.atan2(half + 0.04, pivotY) - Math.atan2(gripX, pivotY);
}

// 쏟은 음식이 접시 위 음식을 받쳐 주지 못하도록 충돌 그룹을 나눕니다.
// 형식: (내 그룹 << 16) | 부딪힐 그룹
const G_WORLD = 1;
const G_FOOD = 2;
const G_SPILLED = 4;
const groups = (own: number, hits: number) => (own << 16) | hits;
const WORLD_GROUPS = groups(G_WORLD, G_WORLD | G_FOOD | G_SPILLED);
const FOOD_GROUPS = groups(G_FOOD, G_WORLD | G_FOOD);
const SPILLED_GROUPS = groups(G_SPILLED, G_WORLD | G_SPILLED);

const ON_PLATE_COLOR = 0x1d9a6c;
const OFF_PLATE_COLOR = 0xe5482d;

export class PlateScene {
  static async create(
    canvas: HTMLCanvasElement,
    onChange: (state: PlateState) => void,
  ): Promise<PlateScene> {
    await RAPIER.init();
    return new PlateScene(canvas, onChange);
  }

  /** 음식 목록 버튼에 쓸 그림 (음식 모양 → 이미지 주소) */
  readonly thumbnails: Record<FoodShape, string>;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  private world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  private foods: FoodBody[] = [];

  private phase: Phase = "idle";
  private dishes: Dishes = {};
  private heldId: string | null = null;
  private heldModel: THREE.Group | null = null;
  private heldSolids: Float32Array[] = [];
  /** 집게가 벌어진 정도. 든 음식의 너비에 맞춥니다. */
  private gripAngle = 0;

  private tongs = new THREE.Group();
  private arms: THREE.Group[] = [];
  private marker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private target = new THREE.Vector2(0, 0);
  /** 음식을 흘린 순간 집게가 멈춘 자리. 그 뒤로는 마우스를 따라가지 않습니다. */
  private stoppedAt: THREE.Vector3 | null = null;
  /** 집게를 놓기까지 남은 시간(초). 게임 오버가 아니면 null */
  private letGoIn: number | null = null;
  /** 놓쳐서 떨어지는 집게 */
  private tongsBody: RAPIER.RigidBody | null = null;
  private stackTop = PLATE.topY;
  private cameraLift = 0;

  private accumulator = 0;
  private stillFor = 0;
  private settlingFor = 0;
  private lastTime = 0;

  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PLATE.topY);
  private playable = false;
  private dragId: number | null = null;
  private dragStart = { x: 0, y: 0, time: 0, moved: false };
  private dragPoint = new THREE.Vector3();
  private resizeObserver: ResizeObserver;

  private constructor(
    private canvas: HTMLCanvasElement,
    private onChange: (state: PlateState) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.thumbnails = this.renderThumbnails();

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.buildLights();
    this.buildTable();
    this.buildPlate();
    this.buildTongs();
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(FOOD.radius * 0.82, FOOD.radius, 32),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthTest: false }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.visible = false;
    this.scene.add(this.marker);

    window.addEventListener("keydown", this.onKeyDown);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerEnd);
    canvas.addEventListener("pointercancel", this.onPointerEnd);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement ?? canvas);
    this.resize();
  }

  // ---------- 밖에서 부르는 동작 ----------

  /** 뷔페를 걷는 동안에는 접시를 그대로 멈춰 두어, 쌓은 모양이 다음 담기까지 유지됩니다. */
  setActive(active: boolean, playable: boolean) {
    this.playable = playable;
    this.renderer.setAnimationLoop(active ? this.frame : null);
  }

  /** 집게로 음식을 집습니다. */
  pick(id: string) {
    if (this.phase === "settling") return;
    if (this.foods.some((f) => f.id === id)) return;
    const shape = this.dishes[id];
    if (!shape) return;
    this.clearHeld();
    this.heldId = id;
    this.heldModel = createFoodModel(shape);
    // 집을 때마다 다른 방향을 보게 해서, 같은 음식도 매번 다르게 쌓입니다.
    this.heldModel.rotation.y = Math.random() * Math.PI * 2;
    this.heldSolids = solidPoints(this.heldModel);
    this.gripAngle = gripAngleFor(this.heldSolids, this.heldModel.rotation.y);
    this.tongs.add(this.heldModel);
    this.phase = "holding";
    this.emit();
  }

  /** 게임 오버: 잠시 뒤 집게를 놓칩니다. */
  letGoOfTongs() {
    this.letGoIn ??= TONGS.letGoAfter;
  }

  private drop() {
    if (this.phase !== "holding" || !this.heldId || !this.heldModel) return;
    const { x, y, z } = this.tongs.position;
    const solids = this.heldSolids;
    const { body, colliders } = dropFood(
      this.world,
      solids,
      { x, y, z, yaw: this.heldModel.rotation.y },
      FOOD_GROUPS,
    );
    const model = this.heldModel;
    this.scene.add(model);
    model.position.set(x, y, z);
    this.foods.push({
      id: this.heldId,
      spilled: false,
      body,
      colliders,
      solids,
      model,
      anchor: new THREE.Vector3(x, y, z),
    });
    this.heldId = null;
    this.heldModel = null;
    this.stillFor = 0;
    this.settlingFor = 0;
    this.phase = "settling";
    this.emit();
  }

  /** 접시를 비우고 새 판을 시작합니다. */
  newGame(dishes: Dishes) {
    this.dishes = dishes;
    this.clearHeld();
    for (const food of this.foods) {
      this.world.removeRigidBody(food.body);
      disposeObject(food.model);
    }
    this.foods = [];
    this.resetTongs();
    this.stackTop = PLATE.topY;
    this.target.set(0, 0);
    this.phase = "idle";
    this.emit();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerEnd);
    this.canvas.removeEventListener("pointercancel", this.onPointerEnd);
    disposeObject(this.scene);
    this.renderer.dispose();
    this.world.free();
  }

  private emit() {
    this.onChange({
      phase: this.phase,
      heldId: this.heldId,
      dropped: this.foods.map(({ id, spilled }) => ({ id, spilled })),
    });
  }

  private clearHeld() {
    if (this.heldModel) disposeObject(this.heldModel);
    this.heldModel = null;
    this.heldId = null;
  }

  // ---------- 조작 ----------

  private pointOnPlate(event: PointerEvent): THREE.Vector3 | null {
    const rect = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(
      new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      ),
      this.camera,
    );
    return this.raycaster.ray.intersectPlane(this.aimPlane, new THREE.Vector3());
  }

  private setTarget(x: number, z: number) {
    this.target.set(x, z).clampLength(0, TONGS.reach);
  }

  private onKeyDown = (event: KeyboardEvent) => {
    // defaultPrevented: 뷔페에서 이 음식을 집은 그 한 번의 누름으로 바로 떨어뜨리지 않게 합니다.
    if (!this.playable || event.code !== "Space" || event.defaultPrevented) return;
    event.preventDefault();
    if (!event.repeat) this.drop();
  };

  private onPointerDown = (event: PointerEvent) => {
    if (!this.playable) return;
    if (event.pointerType === "mouse") {
      if (event.button === 0) this.drop();
      return;
    }
    // 터치: 손가락이 음식을 가리지 않도록, 끈 만큼만 집게를 옮깁니다.
    const point = this.pointOnPlate(event);
    if (this.dragId !== null || !point) return;
    this.dragId = event.pointerId;
    this.dragPoint.copy(point);
    this.dragStart = { x: event.clientX, y: event.clientY, time: event.timeStamp, moved: false };
    this.canvas.setPointerCapture(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent) => {
    const isMouse = event.pointerType === "mouse";
    if (!isMouse && event.pointerId !== this.dragId) return;
    const point = this.pointOnPlate(event);
    if (!point) return;
    if (isMouse) {
      this.setTarget(point.x, point.z);
    } else {
      const { x, y } = this.dragStart;
      if (Math.hypot(event.clientX - x, event.clientY - y) > TAP.move) this.dragStart.moved = true;
      this.setTarget(
        this.target.x + point.x - this.dragPoint.x,
        this.target.y + point.z - this.dragPoint.z,
      );
      this.dragPoint.copy(point);
    }
  };

  private onPointerEnd = (event: PointerEvent) => {
    if (event.pointerId !== this.dragId) return;
    this.dragId = null;
    const { time, moved } = this.dragStart;
    if (event.type === "pointerup" && !moved && event.timeStamp - time < TAP.time) this.drop();
  };

  // ---------- 매 프레임 ----------

  private frame = (time: number) => {
    const dt = Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;

    this.accumulator += dt;
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      this.stepPhysics();
    }
    for (const food of this.foods) {
      food.model.position.copy(food.body.translation());
      food.model.quaternion.copy(food.body.rotation());
    }
    this.updateTongs(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private stepPhysics() {
    this.world.step();

    let still = true;
    let newlySpilled = false;
    for (const food of this.foods) {
      const position = food.body.translation();
      const y = position.y;
      if (!food.spilled && isBelowPlate(y, PLATE.topY)) {
        // 떨어진 집게가 밀어낸 음식은 게임 오버 뒤의 일이라 점수를 바꾸지 않습니다.
        if (!this.tongsBody) {
          food.spilled = true;
          newlySpilled = true;
        }
        for (const collider of food.colliders) collider.setCollisionGroups(SPILLED_GROUPS);
        food.body.setLinearDamping(1);
      }
      if (food.spilled) continue;
      if (food.anchor.distanceTo(position as THREE.Vector3) > SETTLE.maxMove) {
        food.anchor.copy(position);
        still = false;
      }
    }

    if (newlySpilled && !this.stoppedAt) {
      const { x, z } = this.tongs.position;
      this.stoppedAt = new THREE.Vector3(x, this.stackTop + TONGS.clearance + 0.7, z);
    }

    let changed = newlySpilled;
    if (this.phase === "settling") {
      this.settlingFor += STEP;
      this.stillFor = still ? this.stillFor + STEP : 0;
      if (
        this.stillFor >= SETTLE.holdSeconds ||
        this.settlingFor >= SETTLE.timeoutSeconds
      ) {
        this.stackTop = this.foods
          .filter((food) => !food.spilled)
          .reduce((top, food) => Math.max(top, topOf(food.body, food.solids)), PLATE.topY);
        this.phase = "idle";
        changed = true;
      }
    }
    // 흘린 음식은 멈추기를 기다리지 않고 바로 알립니다.
    if (changed) this.emit();
  }

  /** 집게를 물리 물체로 바꿔 접시와 음식 위로 떨어뜨립니다. */
  private releaseTongs() {
    const { x, y, z } = this.tongs.position;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        // 앞으로 넘어지면 결과 창에 가려지므로 뒤쪽으로 기울입니다.
        .setAngvel({ x: -0.9, y: 0.6, z: x < 0 ? 0.9 : -0.9 })
        .setAngularDamping(0.6)
        .setCcdEnabled(true),
    );
    this.tongs.updateMatrixWorld(true);
    const toTongs = this.tongs.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    this.tongs.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const half = box.setFromBufferAttribute(part.geometry.attributes.position).getSize(new THREE.Vector3()).multiplyScalar(0.5);
      const at = new THREE.Vector3();
      const turn = new THREE.Quaternion();
      toTongs.clone().multiply(part.matrixWorld).decompose(at, turn, new THREE.Vector3());
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
          .setTranslation(at.x, at.y, at.z)
          .setRotation(turn)
          .setMass(0.08)
          .setFriction(0.5)
          .setRestitution(0.15)
          .setCollisionGroups(WORLD_GROUPS),
        body,
      );
    });
    this.tongsBody = body;
  }

  private resetTongs() {
    if (this.tongsBody) this.world.removeRigidBody(this.tongsBody);
    this.tongsBody = null;
    this.stoppedAt = null;
    this.letGoIn = null;
    this.tongs.position.set(0, PLATE.topY + TONGS.clearance + 0.7, 0);
    this.tongs.quaternion.identity();
  }

  private updateTongs(dt: number) {
    if (this.letGoIn !== null && !this.tongsBody) {
      this.letGoIn -= dt;
      if (this.letGoIn <= 0) this.releaseTongs();
    }
    if (this.tongsBody) {
      this.tongs.position.copy(this.tongsBody.translation());
      this.tongs.quaternion.copy(this.tongsBody.rotation());
      return;
    }
    const holding = this.phase === "holding";
    const ease = 1 - Math.exp(-14 * dt);
    const position = this.tongs.position;
    const goalX = this.stoppedAt?.x ?? this.target.x;
    const goalZ = this.stoppedAt?.z ?? this.target.y;
    position.x += (goalX - position.x) * ease;
    position.z += (goalZ - position.z) * ease;
    const height = this.stoppedAt?.y ?? this.stackTop + TONGS.clearance + (holding ? 0 : 0.7);
    position.y += (height - position.y) * (1 - Math.exp(-7 * dt));

    const angle = holding ? this.gripAngle : 0.22;
    this.arms.forEach((arm, i) => {
      const goal = i === 0 ? angle : -angle;
      arm.rotation.z += (goal - arm.rotation.z) * ease;
    });

    this.marker.visible = holding;
    if (!holding) return;
    // 집게 바로 아래에 무엇이 있는지 찾아 떨어질 자리를 표시합니다.
    const from = { x: position.x, y: position.y - FOOD.height / 2, z: position.z };
    const hit = this.world.castRay(new RAPIER.Ray(from, { x: 0, y: -1, z: 0 }), 20, true);
    const y = hit ? from.y - hit.timeOfImpact : 0;
    this.marker.position.set(position.x, y + 0.02, position.z);
    this.marker.material.color.setHex(
      y >= PLATE.topY - 0.01 ? ON_PLATE_COLOR : OFF_PLATE_COLOR,
    );
  }

  private updateCamera(dt: number) {
    const lift = this.stackTop - PLATE.topY;
    this.cameraLift += (lift - this.cameraLift) * (1 - Math.exp(-3 * dt));
    // 화면이 좁은 휴대폰에서도 접시와 집게가 모두 보이도록 거리를 맞춥니다.
    const halfHeight = 2.15 + this.cameraLift * 0.55;
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(halfHeight / tan, 2.25 / (tan * this.camera.aspect));
    const centerY = PLATE.topY + 0.75 + this.cameraLift * 0.5;
    this.camera.position.set(0, centerY + distance * 0.62, distance * 0.785);
    this.camera.lookAt(0, centerY, 0);
  }

  private resize() {
    const parent = this.canvas.parentElement ?? this.canvas;
    const { clientWidth: width, clientHeight: height } = parent;
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  // ---------- 장면 만들기 ----------

  private buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb8a894, 1.5));
    const sun = new THREE.DirectionalLight(0xfff6e8, 2.0);
    sun.position.set(2.5, 9, 3.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -5;
    sun.shadow.camera.right = sun.shadow.camera.top = 5;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);
  }

  private buildTable() {
    // 식탁색은 화면 배경(CSS)이 맡고, 여기서는 그림자만 그립니다.
    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.ShadowMaterial({ opacity: 0.5 }),
    );
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    this.scene.add(table);
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(40, 0.5, 40)
        .setTranslation(0, -0.5, 0)
        .setFriction(0.9)
        .setCollisionGroups(WORLD_GROUPS),
    );
  }

  private buildPlate() {
    const { radius, topY, lipHeight } = PLATE;
    const profile = [
      [0, 0], [radius * 0.5, 0], [radius * 0.47, 0.08], [0.24, 0.2], [0.2, topY - 0.3],
      [0.5, topY - 0.14], [radius, topY - 0.08], [radius + 0.07, topY + lipHeight],
      [radius - 0.02, topY + lipHeight], [radius - 0.08, topY], [0, topY],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const plate = new THREE.Mesh(
      new THREE.LatheGeometry(profile, 36),
      new THREE.MeshStandardMaterial({
        color: 0xfdfdfb,
        flatShading: true,
        roughness: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    plate.castShadow = true;
    plate.receiveShadow = true;
    this.scene.add(plate);

    const fixed = (desc: RAPIER.ColliderDesc) =>
      this.world.createCollider(
        desc.setFriction(FOOD.friction).setCollisionGroups(WORLD_GROUPS),
      );
    fixed(RAPIER.ColliderDesc.cylinder(0.05, radius).setTranslation(0, topY - 0.05, 0));
    fixed(RAPIER.ColliderDesc.cylinder(topY / 2 - 0.05, 0.24).setTranslation(0, topY / 2 - 0.05, 0));
    // 접시 테두리: 낮은 턱을 작은 상자로 빙 둘러 만듭니다.
    const pieces = 32;
    for (let i = 0; i < pieces; i++) {
      const angle = (i / pieces) * Math.PI * 2;
      const half = -angle / 2;
      fixed(
        RAPIER.ColliderDesc.cuboid(0.04, lipHeight / 2, (Math.PI * radius) / pieces + 0.01)
          .setTranslation(Math.cos(angle) * radius, topY + lipHeight / 2, Math.sin(angle) * radius)
          .setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) }),
      );
    }
  }

  private buildTongs() {
    const metal = () =>
      new THREE.MeshStandardMaterial({
        color: 0xc9d3d8,
        flatShading: true,
        metalness: 0.35,
        roughness: 0.35,
      });
    const length = Math.hypot(pivotY, gripX);
    for (const side of [1, -1]) {
      const arm = new THREE.Group();
      arm.position.y = pivotY;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, length, 0.16), metal());
      bar.position.set((side * gripX) / 2, -pivotY / 2, 0);
      bar.rotation.z = side * Math.atan2(gripX, pivotY);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.42), metal());
      pad.position.set(side * gripX, -pivotY, 0);
      bar.castShadow = pad.castShadow = true;
      arm.add(bar, pad);
      this.arms.push(arm);
      this.tongs.add(arm);
    }
    const joint = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: 0xe5482d, flatShading: true }),
    );
    joint.rotation.x = Math.PI / 2;
    joint.position.y = pivotY;
    this.tongs.add(joint);
    this.tongs.position.set(0, PLATE.topY + TONGS.clearance + 0.7, 0);
    this.scene.add(this.tongs);
  }

  private renderThumbnails(): Record<FoodShape, string> {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d0c6, 2.4));
    const light = new THREE.DirectionalLight(0xffffff, 2.2);
    light.position.set(2, 4, 3);
    scene.add(light);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 10);
    camera.position.set(0, 1.75, 2.1);
    camera.lookAt(0, -0.02, 0);

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(144, 144, false);
    const images = {} as Record<FoodShape, string>;
    for (const shape of FOOD_SHAPES) {
      const model = createFoodModel(shape);
      scene.add(model);
      this.renderer.render(scene, camera);
      images[shape] = this.canvas.toDataURL("image/png");
      disposeObject(model);
    }
    return images;
  }
}
