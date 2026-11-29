/* ==========================================================================
   config.js — 모든 수정 가능한 설정값 (여기만 고치면 대부분 해결됩니다)
   ========================================================================== */

/* 상품 1개 정의 도우미. kind 는 임시 도형 종류(이미지 로딩 실패 시 사용)
   size: 화면 "높이" 대비 비율 (0.2 = 화면 높이의 20%)
   x, y: 초기 위치 (화면 대비 0~1) */
function O(kind, size, x, y, extra) {
  return Object.assign({
    id: kind,                              // 고유 이름 (중복 불가)
    kind: kind,                            // 임시 도형 종류
    src: 'assets/objects/' + kind + '.png', // 이미지 경로 (투명 PNG)
    size: size,                            // 크기 (화면 높이 비율)
    x: x, y: y,                            // 초기 위치
    opacity: 0.9,                          // 투명도 0~1
    rotation: 0,                           // 기본 회전 각도(도)
    sway: 6,                               // 흔들리는 회전 폭(도)
    rotationSpeed: 0.4,                    // 회전 흔들림 속도
    speed: 1,                              // 이동 속도 배율 (클수록 빠름)
    floatRange: 14,                        // 부유 범위(px, 1080p 기준)
    appearOrder: null,                     // 등장 순서 (작을수록 먼저, null=배열 순서)
    vanishPriority: null                   // 사라지는 우선순위 (작을수록 먼저, null=크기 기준 자동)
  }, extra || {});
}

window.CONFIG = {

  /* ---------- 배경 / 빛 색상 ---------- */
  background: {
    top: '#02030a',            // 배경 위쪽 색
    bottom: '#070a1c',         // 배경 아래쪽 색
    glow: [70, 100, 230],      // 배경 푸른빛 색 (R,G,B)
    glowStrength: 0.20         // 배경 푸른빛 강도 (0~1)
  },
  light: { r: 160, g: 182, b: 255 }, // 궤적/파티클/잔상의 빛 색 (R,G,B)
  glow: 0.35,                        // 오브젝트 은은한 글로우 강도 (0~1)
  tint: { enabled: true, amount: 0.22 }, // 상품 이미지에 푸른 홀로그램 색조 입히기

  /* ---------- 성능 ---------- */
  maxPixelDensity: 2,   // 고해상도 화면 해상도 상한 (낮추면 가벼워짐)
  targetFPS: 60,        // 목표 프레임

  /* ---------- 공통 파티클(별빛) / 궤적 ---------- */
  stars: { count: 260, drift: 3 },                       // 별빛 개수, 흐르는 속도
  orbits: { count: 7, alpha: 0.13, speed: 0.00012 },     // 빛의 궤적 개수, 투명도, 움직임 속도

  /* ---------- 등장 연출 ---------- */
  intro: { delay: 300, stagger: 90, duration: 1400 },    // 시작 지연, 상품 간 간격, 등장 시간(ms)

  /* ---------- 페이지 전환 ---------- */
  transition: { ms: 700 },       // 페이지 전환 시간(ms)

  /* ---------- 네비게이션 버튼 ---------- */
  nav: {
    top: '50%',          // 세로 위치 (예: '50%' 중앙, '88%' 하단 쪽)
    edge: '14px',        // 화면 가장자리에서의 거리
    idleOpacity: 0.28,   // 평소 투명도
    hoverOpacity: 0.95   // Hover 시 투명도
  },

  /* ---------- 상품 목록 ---------- */
  objects: [
    O('bag',        0.34, 0.12, 0.60, { speed: 0.7, floatRange: 18, sway: 4 }),
    O('headphones', 0.26, 0.33, 0.27, { speed: 0.8 }),
    O('hoodie',     0.26, 0.48, 0.33, { speed: 0.8 }),
    O('sneaker',    0.17, 0.38, 0.77, { speed: 0.9 }),
    O('burger',     0.12, 0.60, 0.30),
    O('coffee',     0.12, 0.70, 0.21),
    O('perfume',    0.13, 0.31, 0.62),
    O('cake',       0.12, 0.55, 0.53),
    O('cap',        0.10, 0.65, 0.45),
    O('basket',     0.10, 0.88, 0.45),
    O('gift',       0.10, 0.76, 0.40),
    O('bottle',     0.11, 0.70, 0.60),
    O('snack',      0.09, 0.53, 0.76),
    O('mug',        0.06, 0.62, 0.66),
    O('tube',       0.05, 0.86, 0.30, { speed: 1.2 }),
    O('gift',       0.06, 0.70, 0.80, { id: 'gift-small', speed: 1.2 }),
    O('bottle',     0.05, 0.27, 0.82, { id: 'bottle-small', speed: 1.2 })
  ],

  /* ---------- PAGE 01 : 잔상존 ---------- */
  page1: {
    ringMin: 0.075,       // 마우스 주변 가장 안쪽 거리 (화면 반경 비율, 작을수록 가까움)
    ringMax: 0.68,        // 마우스 주변 가장 바깥 거리 (작을수록 가까움)
    mouseClear: 45,       // 마우스와 상품 사이 최소 거리(px, 1080p 기준)
    mouseAttract: 0.16,   // 마우스 주변 사물 추가 유인 강도
    mouseAttractRadius: 0.32, // 마우스 주변 유인이 적용되는 반경(1080p 기준 화면 높이 비율)
    follow: 0.055,        // 마우스를 따라가는 부드러움 (작을수록 느리고 묵직)
    mouseSmooth: 0.10,    // 마우스 위치 보간 정도
    orbitSpeed: 0.05,     // 마우스 주변을 도는 속도
    speedInfluence: 0.4,  // 마우스가 빠를수록 퍼지는 정도
    speedRef: 18,         // 이 속도(px/frame)를 "빠름"으로 간주
    separation: 0.85,     // 상품 간 겹침 방지 거리 배율
    auraAlpha: 0.22,      // 마우스 주변 은은한 빛 세기
    trail: {
      maxPoints: 90,      // 잔상 점 최대 개수 (길이)
      life: 1500,         // 잔상이 사라지는 시간(ms)
      width: 1.4,         // 선 굵기
      alpha: 0.55,        // 선 투명도
      minDistance: 3      // 점 사이 최소 간격(px)
    },
    particles: { count: 120 } // 마우스 주변 빛 입자 개수
  },

  /* ---------- PAGE 02 : 이동존 ---------- */
  page2: {
    follow: {
      pull: 0.45,         // 마우스 쪽으로 끌려오는 정도 (0=제자리, 1=마우스 위치까지)
      ease: 0.04,         // 따라오는 부드러움 (작을수록 느리고 묵직)
      mouseClear: 55      // 마우스와 상품 사이 최소 거리(px, 1080p 기준)
    },
    armDistance: 40,      // 마우스가 이만큼 움직이기 전엔 모든 상품 유지(px)
    progressEase: 0.06,   // X 진행도 보간 (작을수록 느리게 반응)
    vanish: {
      start: 0.05,        // 첫 상품이 사라지기 시작하는 X 위치(0~1)
      end: 0.97,          // 마지막 상품이 완전히 사라지는 X 위치
      width: 0.22,        // 상품 1개가 사라지는 데 걸리는 X 구간 폭
      speed: 0.05,        // 소멸 속도
      restoreSpeed: 0.06, // 복원 속도
      blurMax: 2,         // 최대 블러 단계 (0~2)
      shrink: 0.35,       // 사라질 때 줄어드는 비율
      drift: 50,          // 사라질 때 멀어지는 거리(px)
      ghostAlpha: 0.25,   // 소멸 잔상 투명도
      ghostDistance: 60,  // 소멸 잔상 간격(px)
      dustAmount: 90      // 소멸 시 빛 입자 양
    },
    dustCount: 600,       // 입자 풀 크기
    trail: { maxPoints: 90, life: 1600, width: 1.3, alpha: 0.5, minDistance: 3 }
  }
};
