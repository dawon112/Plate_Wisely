/** 접시 화면의 조절값. 난이도는 대부분 여기서 바꿀 수 있습니다. */
export const PLATE = {
  /** 접시 반지름. 줄이면 어려워집니다. */
  radius: 1.05,
  /** 접시 윗면의 높이 (식탁이 0) */
  topY: 1.2,
  lipHeight: 0.07,
};

/** 음식의 대략적인 크기와, 모든 음식이 똑같이 쓰는 무게. 생김새는 foodModels.ts에 있습니다. */
export const FOOD = {
  radius: 0.56,
  height: 0.56,
  mass: 1,
  /** 마찰. 줄이면 미끄러워서 어려워집니다. */
  friction: 0.9,
  /** 튕김. 늘리면 어려워집니다. */
  restitution: 0.02,
  /** 흔들림이 잦아드는 정도. 줄이면 오래 흔들립니다. */
  angularDamping: 4,
};

/** 무사히 담은 음식마다 주는 점수. 여기에 사장이 그 브랜드를 말한 횟수를 더합니다. */
export const BASE_SCORE = 1;

export const TONGS = {
  /** 가장 높은 음식 위로 집게가 떠 있는 높이. 늘리면 어려워집니다. */
  clearance: 0.9,
  /** 접시 중심에서 집게가 움직일 수 있는 거리 */
  reach: 1.6,
  /** 음식을 흘려 게임 오버가 된 뒤 집게를 떨어뜨리기까지의 시간(초) */
  letGoAfter: 0.8,
};

export const SETTLE = {
  /** 접시 위 음식이 모두 holdSeconds 동안 이 거리보다 덜 움직이면 멈춘 것으로 봅니다. */
  maxMove: 0.03,
  holdSeconds: 0.5,
  /** 계속 흔들려도 이 시간(초)이 지나면 다음으로 넘어갑니다. */
  timeoutSeconds: 5,
};

export const GRAVITY = -9.81;

/** 뷔페 이용 시간. 게임 속 시간이라 실제보다 빨리 갑니다. */
export const VISIT = {
  /** 이 시간(분) 안에 내 자리에 앉아야 합니다. */
  limitMinutes: 120,
  /** 실제 1초마다 지나는 게임 속 시간(분). 늘리면 어려워집니다. */
  minutesPerSecond: 1,
};

/** 뷔페를 돌아다니는 손님. 부딪히면 게임 오버입니다. */
export const GUESTS = {
  /** 손님 식탁 수. 손님은 비어 있는 식탁에서 이용 시간이 끝날 때까지 계속 나타납니다. */
  tables: 5,
  /** 첫 손님이 나타나는 시간(초)과, 그 뒤 한 명씩 늘어나는 간격(초). 줄이면 어려워집니다. */
  firstAt: 8,
  every: 10,
  /** 걷는 속도. 플레이어는 330입니다. */
  speed: 100,
  /** 나타나서 일어서기까지 앉아 있는 시간(초). 플레이어가 피할 여유입니다. */
  sitSeconds: 2,
  /** 플레이어와 이보다 가까운 자리에서는 나타나지 않습니다. */
  safeDistance: 260,
  /** 이보다 가까워지면 부딪힌 것으로 봅니다. */
  bumpDistance: 34,
  /** 접시 화면에서 돌아온 직후 손님이 멈춰 있는 시간(초) */
  graceSeconds: 1,
};
