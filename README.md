# 소비 경험 인터랙티브 전시 — 잔상존 / 이동존

## 1. 프로젝트 폴더 구성
```
consumption-exhibition/
├── index.html      테스트용 시작 페이지
├── page1.html      잔상존 (Afterimage Zone)
├── page2.html      이동존 (Movement Zone)
├── css/            common.css(공통·버튼·전환) / page1.css / page2.css
├── js/             config.js / common.js / page1.js / page2.js / lib/p5.min.js
└── assets/objects/ 상품 PNG 넣는 곳  (assets/fonts/ 는 폰트용)
```

## 2. Visual Studio Code에서 실행
VS Code → `파일 > 폴더 열기` → `consumption-exhibition` 선택.

## 3. Live Server
1. 확장(Extensions)에서 **Live Server**(Ritwick Dey) 설치
2. `page1.html` 또는 `index.html` 을 열고 우측 하단 **Go Live** 클릭
3. 브라우저에서 `F11` 로 전체 화면. (p5.js 는 `js/lib/` 에 포함되어 인터넷 없이도 동작)

## 4. 페이지 이동
- 잔상존 오른쪽 `>` 버튼 → 이동존 / 이동존 왼쪽 `<` 버튼 → 잔상존
- 키보드 `→` `←` 키, 또는 Tab 으로 버튼 포커스 후 Enter

## 4-1. 사람 인식 모드
- 화면 왼쪽 아래 **사람 인식 시작** 버튼을 누르고 브라우저의 카메라 권한을 허용합니다.
- 카메라 영상은 화면에 표시하지 않고, 사람 실루엣을 점으로 표현합니다. 인식 결과로 사물이 사람 주변에서 움직입니다.
- 카메라 영상은 브라우저 안에서 처리되며 업로드되지 않습니다. 인식 라이브러리와 모델을 처음 불러올 때 인터넷 연결이 필요합니다.
- 카메라를 사용할 수 없거나 시작하지 않은 경우 마우스로 계속 조작할 수 있습니다.

## 5. 상품 이미지 교체
투명 배경 PNG 를 `assets/objects/` 에 넣고, `config.js` 의 상품 설정에 `src` 를 지정합니다
(예: `{ src: 'assets/objects/신발.png' }`). 파일이 없거나 로딩 실패 시 임시 도형이 표시됩니다.

## 6. 상품 추가
`config.js` 의 `objects` 배열에 한 줄 추가:
`O('kind', 크기, x, y, { id: '고유이름', src: 'assets/objects/내파일.png' }),`

## 7. 오브젝트 크기
각 줄의 두 번째 값(`0.34` 등). 화면 **높이 대비 비율**입니다.

## 8. 움직임 속도
상품별 `speed`(이동), `rotationSpeed`(회전), `floatRange`(부유 범위). 잔상존 전체는 `page1.follow`, `page1.orbitSpeed`.

## 8-1. 마우스와의 거리
- 잔상존: `page1.ringMin` / `ringMax` / `mouseClear` (작을수록 마우스에 가까움)
- 이동존: `page2.follow.pull`(끌려오는 정도) / `ease`(속도) / `mouseClear`

## 9. 색상
`background`(배경색·푸른빛), `light`(궤적·입자 색), `glow`(글로우), `tint`(상품 푸른 색조).

## 10. 잔상 효과
`page1.trail` / `page2.trail` 의 `maxPoints`(길이), `life`(사라지는 시간), `width`, `alpha`. 입자는 `page1.particles.count`, `page2.dustCount`.

## 11. 소멸 순서
기본은 **크기가 작은 순서**. 특정 상품을 직접 지정하려면 `vanishPriority` 숫자 입력(작을수록 먼저).
시작/끝 위치와 속도: `page2.vanish` (`start`, `end`, `width`, `speed`, `restoreSpeed`).

## 12. 페이지 이동 버튼
위치/투명도: `config.js` 의 `nav` / 전환 시간: `transition.ms` / 모양: `css/common.css` 의 `.nav`.

## 13. JavaScript 파일 역할
- `config.js` : 모든 설정값 (상품·속도·색·효과)
- `common.js` : 이미지 로딩·임시 도형, 배경·별빛·궤적, 마우스 잔상, 입자, 네비게이션·전환
- `page1.js`  : 잔상존 로직 (마우스 주변 유영·거리 유지·겹침 방지)
- `page2.js`  : 이동존 로직 (X 진행도 → 크기 순 소멸/복원)

## 참고
- 이동존은 마우스가 40px 이상 움직여야 반응합니다 (`armDistance`). 버튼 클릭 직후 모든 상품이 사라지는 것을 막기 위함입니다.
- 블러는 브라우저의 Canvas `filter` 를 사용합니다 (Chrome/Edge/Firefox 권장. Safari 는 블러 없이 투명도만 적용).
