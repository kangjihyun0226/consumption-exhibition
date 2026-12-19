/* common.js — 두 페이지 공용: 스프라이트, 배경, 궤적, 입자, 네비게이션 */
(function () {
  const C = window.CONFIG;
  const TAU = Math.PI * 2;
  const Ex = (window.Ex = {});
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  Ex.clamp = clamp;
  Ex.smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  Ex.k = (f, dt) => 1 - Math.pow(1 - f, dt / 16.667); // 프레임 독립 보간 계수
  Ex.rgba = (a) => 'rgba(' + C.light.r + ',' + C.light.g + ',' + C.light.b + ',' + a + ')';
  Ex.sprites = []; Ex.ready = false; Ex.dt = 16.7; Ex.now = 0; Ex.t0 = 0;
  Ex.mouse = { x: 0, y: 0, moved: false, fx: null, fy: null, travel: 0 };
  let MASK_W = 240;
  const MASK_H = 180, MASK_STEP = 3;
  const person = Ex.person = {
    tracking: false, detected: false, dots: [], x: window.innerWidth / 2,
    y: window.innerHeight / 2, width: 0, height: 0, travel: 0,
    originX: null, originY: null, video: null, stream: null,
    segmenter: null, frameRequest: 0, maskCanvas: document.createElement('canvas'),
    maskCtx: null, controls: null, status: null, button: null
  };
  person.maskCanvas.width = MASK_W;
  person.maskCanvas.height = MASK_H;
  person.maskCtx = person.maskCanvas.getContext('2d', { willReadFrequently: true });

  /* 마우스 추적 (리스너는 한 번만 등록) */
  if (!window.__exInit) {
    window.__exInit = true;
    window.addEventListener('pointermove', (e) => {
      const m = Ex.mouse;
      m.x = e.clientX; m.y = e.clientY; m.moved = true;
      if (m.fx === null) { m.fx = m.x; m.fy = m.y; }
      m.travel = Math.hypot(m.x - m.fx, m.y - m.fy);
    }, { passive: true });
  }

  function setPersonStatus(message) {
    if (person.status) person.status.textContent = message;
  }

  function loadSegmentationLibrary() {
    if (window.SelfieSegmentation) return Promise.resolve();
    if (window.__exSegmentationLibrary) return window.__exSegmentationLibrary;
    window.__exSegmentationLibrary = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/selfie_segmentation.js';
      script.onload = resolve;
      script.onerror = () => {
        window.__exSegmentationLibrary = null;
        reject(new Error('사람 인식 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'));
      };
      document.head.appendChild(script);
    });
    return window.__exSegmentationLibrary;
  }

  function maskToScreen(x, y) {
    const scaleX = window.innerWidth / MASK_W;
    const scaleY = window.innerHeight / MASK_H;
    return { x: window.innerWidth - x * scaleX, y: y * scaleY };
  }

  function handleSegmentationResults(results) {
    const ctx = person.maskCtx;
    ctx.clearRect(0, 0, MASK_W, MASK_H);
    ctx.drawImage(results.segmentationMask, 0, 0, MASK_W, MASK_H);
    const pixels = ctx.getImageData(0, 0, MASK_W, MASK_H).data;
    const dots = [];
    let minX = MASK_W, minY = MASK_H, maxX = -1, maxY = -1;
    for (let y = 0; y < MASK_H; y += MASK_STEP) {
      for (let x = 0; x < MASK_W; x += MASK_STEP) {
        const i = (y * MASK_W + x) * 4;
        const confidence = Math.min(pixels[i + 3], Math.max(pixels[i], pixels[i + 1], pixels[i + 2]));
        if (confidence < 96) continue;
        dots.push(x + MASK_STEP / 2, y + MASK_STEP / 2, confidence / 255);
        minX = Math.min(minX, x); minY = Math.min(minY, y);
        maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      }
    }
    person.dots = dots;
    const detected = dots.length > 30;
    if (detected) {
      const center = maskToScreen((minX + maxX) / 2, (minY + maxY) / 2);
      const topLeft = maskToScreen(maxX, minY);
      const bottomRight = maskToScreen(minX, maxY);
      person.x = center.x;
      person.y = center.y;
      person.width = Math.abs(bottomRight.x - topLeft.x);
      person.height = Math.abs(bottomRight.y - topLeft.y);
      if (person.originX === null) {
        person.originX = person.x;
        person.originY = person.y;
      }
      person.travel = Math.hypot(person.x - person.originX, person.y - person.originY);
    }
    if (person.detected !== detected) {
      person.detected = detected;
      setPersonStatus(detected ? '사람 인식 중 · 카메라 영상은 화면에 표시되지 않습니다' : '사람을 찾는 중…');
    }
  }

  async function processSegmentationFrame() {
    if (!person.tracking || !person.video || !person.segmenter) return;
    try {
      if (person.video.readyState >= 2) await person.segmenter.send({ image: person.video });
    } catch (error) {
      console.error('사람 인식 중 오류가 발생했습니다.', error);
      stopPersonTracking();
      setPersonStatus('사람 인식에 실패했습니다. 카메라를 다시 시작해 주세요.');
      return;
    }
    if (person.tracking) person.frameRequest = requestAnimationFrame(processSegmentationFrame);
  }

  function stopPersonTracking() {
    person.tracking = false;
    person.detected = false;
    person.dots = [];
    person.originX = person.originY = null;
    if (person.frameRequest) cancelAnimationFrame(person.frameRequest);
    person.frameRequest = 0;
    if (person.stream) person.stream.getTracks().forEach((track) => track.stop());
    person.stream = null;
    if (person.video) {
      person.video.srcObject = null;
      person.video.remove();
    }
    person.video = null;
    if (person.segmenter) {
      const segmenter = person.segmenter;
      person.segmenter = null;
      Promise.resolve(segmenter.close()).catch((error) => console.error('사람 인식 모델을 종료하지 못했습니다.', error));
    }
    if (person.button) {
      person.button.disabled = false;
      person.button.textContent = '사람 인식 시작';
      person.button.setAttribute('aria-pressed', 'false');
    }
    setPersonStatus('마우스로 제어 중');
  }

  async function startPersonTracking() {
    if (person.tracking || (person.button && person.button.disabled)) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setPersonStatus('웹캠은 HTTPS 또는 localhost 환경에서 사용할 수 있습니다.');
      return;
    }
    person.button.disabled = true;
    setPersonStatus('카메라 권한을 기다리는 중…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
          aspectRatio: { ideal: window.innerWidth / window.innerHeight }
        }
      });
      person.stream = stream;
      const video = document.createElement('video');
      video.className = 'person-camera-feed';
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      document.body.appendChild(video);
      person.video = video;
      await video.play();
      if (video.videoWidth && video.videoHeight) {
        MASK_W = Math.max(MASK_STEP, Math.round(MASK_H * video.videoWidth / video.videoHeight));
        person.maskCanvas.width = MASK_W;
      }
      setPersonStatus('사람 인식 모델을 불러오는 중…');
      await loadSegmentationLibrary();
      const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/';
      const segmenter = new window.SelfieSegmentation({ locateFile: (file) => base + file });
      person.segmenter = segmenter;
      segmenter.setOptions({ modelSelection: 1 });
      segmenter.onResults(handleSegmentationResults);
      person.tracking = true;
      person.button.textContent = '사람 인식 끄기';
      person.button.setAttribute('aria-pressed', 'true');
      setPersonStatus('사람을 찾는 중…');
      await processSegmentationFrame();
      if (person.tracking) person.button.disabled = false;
    } catch (error) {
      console.error('사람 인식을 시작하지 못했습니다.', error);
      stopPersonTracking();
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        setPersonStatus('카메라 권한이 필요합니다. 브라우저의 카메라 설정을 확인해 주세요.');
      } else if (error.name === 'NotReadableError') {
        setPersonStatus('카메라를 사용할 수 없습니다. 다른 앱에서 사용 중인지 확인해 주세요.');
      } else if (error.name === 'NotFoundError') {
        setPersonStatus('사용 가능한 카메라를 찾지 못했습니다.');
      } else {
        setPersonStatus(error.message || '사람 인식을 시작하지 못했습니다.');
      }
    }
  }

  window.addEventListener('pagehide', stopPersonTracking);

  Ex.getTarget = function () {
    if (person.tracking) {
      return {
        x: person.x, y: person.y, moved: person.detected,
        travel: person.travel, isPerson: true,
        width: person.width, height: person.height
      };
    }
    const m = Ex.mouse;
    return {
      x: m.moved ? m.x : window.innerWidth / 2,
      y: m.moved ? m.y : window.innerHeight / 2,
      moved: m.moved, travel: m.travel, isPerson: false, width: 0, height: 0
    };
  };

  /* ---------- 임시 도형 (이미지 로딩 실패 시) : 200x200 좌표계 ---------- */
  function rr(c, x, y, w, h, r) {
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function P(c) {
    c.fillStyle = 'rgba(160,185,255,0.22)'; c.fill();
    c.strokeStyle = 'rgba(215,228,255,0.9)'; c.lineWidth = 3; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
  }
  const SHAPES = {
    bag(c) { c.beginPath(); c.moveTo(45, 75); c.lineTo(155, 75); c.lineTo(165, 185); c.lineTo(35, 185); c.closePath(); P(c);
      c.beginPath(); c.moveTo(75, 75); c.bezierCurveTo(75, 22, 125, 22, 125, 75); c.stroke(); },
    sneaker(c) { c.beginPath(); c.moveTo(20, 140); c.lineTo(30, 95); c.quadraticCurveTo(60, 90, 80, 100); c.quadraticCurveTo(100, 117, 130, 110);
      c.quadraticCurveTo(175, 115, 182, 140); c.lineTo(182, 156); c.lineTo(20, 156); c.closePath(); P(c);
      c.beginPath(); c.moveTo(20, 142); c.lineTo(182, 142); c.stroke(); },
    hoodie(c) { c.beginPath(); c.moveTo(70, 40); c.lineTo(30, 70); c.lineTo(45, 115); c.lineTo(62, 105); c.lineTo(62, 175); c.lineTo(138, 175);
      c.lineTo(138, 105); c.lineTo(155, 115); c.lineTo(170, 70); c.lineTo(130, 40); c.quadraticCurveTo(100, 68, 70, 40); c.closePath(); P(c); },
    headphones(c) { c.beginPath(); c.arc(100, 100, 62, Math.PI, 0); c.stroke();
      c.beginPath(); rr(c, 30, 98, 28, 52, 11); P(c); c.beginPath(); rr(c, 142, 98, 28, 52, 11); P(c); },
    coffee(c) { c.beginPath(); c.moveTo(60, 72); c.lineTo(140, 72); c.lineTo(130, 182); c.lineTo(70, 182); c.closePath(); P(c);
      c.beginPath(); rr(c, 55, 58, 90, 14, 4); P(c); c.beginPath(); c.moveTo(112, 58); c.lineTo(126, 18); c.stroke(); },
    burger(c) { c.beginPath(); c.moveTo(35, 95); c.quadraticCurveTo(35, 42, 100, 42); c.quadraticCurveTo(165, 42, 165, 95); c.closePath(); P(c);
      c.beginPath(); rr(c, 32, 100, 136, 20, 10); P(c); c.beginPath(); rr(c, 30, 123, 140, 12, 6); P(c); c.beginPath(); rr(c, 35, 138, 130, 28, 12); P(c); },
    perfume(c) { c.beginPath(); rr(c, 55, 85, 90, 92, 8); P(c); c.beginPath(); rr(c, 88, 62, 24, 23, 3); P(c); c.beginPath(); rr(c, 82, 38, 36, 24, 3); P(c); },
    cake(c) { c.beginPath(); c.moveTo(25, 150); c.lineTo(25, 95); c.lineTo(175, 112); c.lineTo(175, 150); c.closePath(); P(c);
      c.beginPath(); c.moveTo(25, 122); c.lineTo(175, 134); c.stroke(); c.beginPath(); c.arc(70, 88, 13, 0, TAU); P(c); },
    cap(c) { c.beginPath(); c.moveTo(40, 132); c.quadraticCurveTo(40, 58, 108, 58); c.quadraticCurveTo(162, 62, 160, 132); c.closePath(); P(c);
      c.beginPath(); c.moveTo(28, 132); c.quadraticCurveTo(90, 120, 190, 142); c.quadraticCurveTo(100, 158, 28, 132); c.closePath(); P(c); },
    gift(c) { c.beginPath(); rr(c, 45, 92, 110, 84, 4); P(c); c.beginPath(); rr(c, 38, 70, 124, 24, 4); P(c);
      c.beginPath(); c.rect(95, 70, 10, 106); P(c); c.beginPath(); c.arc(86, 58, 14, 0, TAU); c.arc(114, 58, 14, 0, TAU); c.stroke(); },
    bottle(c) { c.beginPath(); rr(c, 88, 38, 24, 32, 3); P(c); c.beginPath(); rr(c, 66, 68, 68, 118, 20); P(c); },
    basket(c) { c.beginPath(); c.moveTo(32, 96); c.lineTo(168, 96); c.lineTo(152, 178); c.lineTo(48, 178); c.closePath(); P(c);
      c.beginPath(); c.moveTo(62, 96); c.bezierCurveTo(62, 28, 138, 28, 138, 96); c.stroke(); },
    snack(c) { c.beginPath(); rr(c, 55, 48, 90, 134, 6); P(c); c.beginPath(); c.moveTo(55, 62); c.lineTo(145, 62); c.moveTo(55, 168); c.lineTo(145, 168); c.stroke(); },
    tube(c) { c.beginPath(); rr(c, 80, 38, 40, 122, 8); P(c); c.beginPath(); rr(c, 86, 156, 28, 24, 3); P(c); },
    mug(c) { c.beginPath(); c.moveTo(50, 98); c.lineTo(150, 98); c.quadraticCurveTo(150, 162, 100, 162); c.quadraticCurveTo(50, 162, 50, 98); c.closePath(); P(c);
      c.beginPath(); c.ellipse(100, 172, 70, 10, 0, 0, TAU); c.stroke(); },
    box(c) { c.beginPath(); rr(c, 40, 60, 120, 90, 8); P(c); }
  };

  /* ---------- 스프라이트 (사전 렌더링: 선명 / 약한 블러 / 강한 블러) ---------- */
  const S = 256, PAD = 32, T = S + PAD * 2, BLURS = [0, 3, 9];
  function makeSprite(def, img) {
    const base = document.createElement('canvas'); base.width = base.height = S;
    const b = base.getContext('2d');
    if (img) {
      const r = Math.min(S / img.width, S / img.height), w = img.width * r, h = img.height * r;
      b.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
    } else {
      b.scale(S / 200, S / 200); (SHAPES[def.kind] || SHAPES.box)(b); b.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (C.tint.enabled) {
      b.globalCompositeOperation = 'source-atop'; b.fillStyle = Ex.rgba(C.tint.amount);
      b.fillRect(0, 0, S, S); b.globalCompositeOperation = 'source-over';
    }
    const levels = BLURS.map((px) => {
      const c = document.createElement('canvas'); c.width = c.height = T;
      const x = c.getContext('2d');
      if (px && 'filter' in x) x.filter = 'blur(' + px + 'px)';
      x.drawImage(base, PAD, PAD);
      return c;
    });
    return { levels: levels, scale: T / S };
  }

  /* 이미지 사전 로딩 (실패하면 임시 도형으로 대체) */
  Ex.loadSprites = function () {
    return Promise.all(C.objects.map((def, i) => new Promise((res) => {
      const done = (img) => { Ex.sprites[i] = makeSprite(def, img); res(); };
      if (!def.src) return done(null);
      const im = new Image();
      im.onload = () => done(im); im.onerror = () => done(null); im.src = def.src;
    }))).then(() => { Ex.ready = true; });
  };

  /* blur: 0~2 (단계 사이는 크로스페이드) */
  Ex.drawSprite = function (ctx, i, x, y, size, rot, alpha, blur, glow, register) {
    const s = Ex.sprites[i];
    if (!s || alpha <= 0.003) return;
    const D = size * s.scale, h = D / 2, lv = s.levels;
    const b = clamp(blur, 0, 2), i0 = Math.min(1, Math.floor(b)), f = b - i0;
    if (register !== false) {
      Ex._spriteFrame = Ex._spriteFrame || [];
      Ex._spriteFrame.push({ i, x, y, size, rot, alpha, blur });
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.globalAlpha = alpha * (1 - f); ctx.drawImage(lv[i0], -h, -h, D, D);
    if (f > 0.01) { ctx.globalAlpha = alpha * f; ctx.drawImage(lv[i0 + 1], -h, -h, D, D); }
    if (glow > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha * glow * (1 - f * 0.6); ctx.drawImage(lv[2], -h, -h, D, D); }
    ctx.restore();
  };

  function drawSpriteForMask(ctx, sprite, x, y, size, rot, alpha) {
    const s = Ex.sprites[sprite];
    if (!s) return;
    const D = size * s.scale, h = D / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.drawImage(s.levels[0], -h, -h, D, D);
    ctx.restore();
  }

  function regionCanvas(w, h, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * dpr));
    c.height = Math.max(1, Math.ceil(h * dpr));
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { canvas: c, ctx: x };
  }

  Ex.drawSpriteOverlaps = function (ctx) {
    const frame = Ex._spriteFrame || [];
    if (frame.length < 2) return;
    const dpr = Math.max(1, ctx.canvas.width / Math.max(1, window.innerWidth));
    for (let a = 0; a < frame.length; a++) {
      for (let b = a + 1; b < frame.length; b++) {
        const qa = frame[a], qb = frame[b];
        const ra = qa.size * 0.5, rb = qb.size * 0.5;
        const left = Math.max(qa.x - ra, qb.x - rb);
        const top = Math.max(qa.y - ra, qb.y - rb);
        const right = Math.min(qa.x + ra, qb.x + rb);
        const bottom = Math.min(qa.y + ra, qb.y + rb);
        if (right <= left || bottom <= top) continue;

        const pad = Math.min(10, Math.max(3, (ra + rb) * 0.025));
        const rx = left - pad, ry = top - pad;
        const rw = right - left + pad * 2, rh = bottom - top + pad * 2;
        const temp = regionCanvas(rw, rh, dpr);
        const mask = regionCanvas(rw, rh, dpr);
        const result = regionCanvas(rw, rh, dpr);
        temp.ctx.translate(-rx, -ry);
        mask.ctx.translate(-rx, -ry);

        drawSpriteForMask(temp.ctx, qa.i, qa.x, qa.y, qa.size, qa.rot, qa.alpha);
        temp.ctx.globalCompositeOperation = ['multiply', 'overlay', 'screen', 'darken'][(qa.i + qb.i) % 4];
        drawSpriteForMask(temp.ctx, qb.i, qb.x, qb.y, qb.size, qb.rot, qb.alpha);

        drawSpriteForMask(mask.ctx, qa.i, qa.x, qa.y, qa.size, qa.rot, 1);
        mask.ctx.globalCompositeOperation = 'source-in';
        drawSpriteForMask(mask.ctx, qb.i, qb.x, qb.y, qb.size, qb.rot, 1);

        result.ctx.clearRect(0, 0, rw, rh);
        result.ctx.drawImage(temp.canvas, 0, 0, rw, rh);
        const area = (right - left) * (bottom - top);
        const minArea = Math.min(qa.size * qa.size, qb.size * qb.size);
        const overlapRatio = Ex.smooth(clamp(area / minArea, 0, 1));
        result.ctx.globalCompositeOperation = 'source-in';
        result.ctx.globalAlpha = 0.26 + overlapRatio * 0.54;
        result.ctx.drawImage(mask.canvas, 0, 0, rw, rh);

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.96;
        ctx.drawImage(result.canvas, rx, ry, rw, rh);
        ctx.restore();
      }
    }
  };

  /* ---------- 캔버스 / 프레임 ---------- */
  let bg = null, aura = null, stars = [];
  function buildBG(w, h) {
    bg = document.createElement('canvas'); bg.width = Math.max(2, w >> 1); bg.height = Math.max(2, h >> 1);
    const c = bg.getContext('2d'), W = bg.width, H = bg.height, g = C.background, gl = g.glow;
    const lin = c.createLinearGradient(0, 0, 0, H); lin.addColorStop(0, g.top); lin.addColorStop(1, g.bottom);
    c.fillStyle = lin; c.fillRect(0, 0, W, H);
    const glows = [[0.5, 0.95, 0.65, 1], [0.18, 0.3, 0.45, 0.45], [0.85, 0.2, 0.4, 0.35]];
    glows.forEach((q) => {
      const r = Math.max(W, H) * q[2], rg = c.createRadialGradient(W * q[0], H * q[1], 0, W * q[0], H * q[1], r);
      rg.addColorStop(0, 'rgba(' + gl[0] + ',' + gl[1] + ',' + gl[2] + ',' + g.glowStrength * q[3] + ')');
      rg.addColorStop(1, 'rgba(' + gl[0] + ',' + gl[1] + ',' + gl[2] + ',0)');
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
    });
  }
  Ex.setup = function () {
    pixelDensity(Math.min(window.devicePixelRatio || 1, C.maxPixelDensity));
    createCanvas(windowWidth, windowHeight);
    frameRate(C.targetFPS);
    Ex.ctx = drawingContext;
    if (!stars.length) for (let i = 0; i < C.stars.count; i++) stars.push({ x: Math.random(), y: Math.random(), z: 0.25 + Math.random() * 0.75, p: Math.random() * TAU, s: 0.0004 + Math.random() * 0.0012 });
    aura = document.createElement('canvas'); aura.width = aura.height = 128;
    const a = aura.getContext('2d'), rg = a.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, Ex.rgba(0.9)); rg.addColorStop(0.35, Ex.rgba(0.25)); rg.addColorStop(1, Ex.rgba(0));
    a.fillStyle = rg; a.fillRect(0, 0, 128, 128);
    buildBG(width, height);
  };
  Ex.resize = function () { buildBG(width, height); };
  Ex.tick = function () { Ex._spriteFrame = []; Ex.dt = Math.min(deltaTime || 16.7, 50); Ex.now = millis(); };
  Ex.enter = function () { Ex.t0 = millis(); requestAnimationFrame(() => document.body.classList.remove('entering')); };
  Ex.intro = function (order) { return Ex.smooth((Ex.now - Ex.t0 - C.intro.delay - order * C.intro.stagger) / C.intro.duration); };

  /* ---------- 배경 요소 ---------- */
  Ex.drawBackground = function (ctx) {
    ctx.globalAlpha = 1;
    if (person.tracking) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.drawImage(bg, 0, 0, width, height);
    }
  };
  Ex.drawPerson = function (ctx) {
    if (!person.tracking || !person.detected) return;
    const scaleX = width / MASK_W;
    const scaleY = height / MASK_H;
    const dotRadius = Math.max(1, MASK_STEP * Math.min(scaleX, scaleY) * 0.32);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < person.dots.length; i += 3) {
      const x = width - person.dots[i] * scaleX;
      const y = person.dots[i + 1] * scaleY;
      ctx.fillStyle = 'rgba(190,215,255,' + (0.25 + person.dots[i + 2] * 0.72) + ')';
      ctx.beginPath();
      ctx.arc(x, y, dotRadius, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };
  Ex.drawStars = function (ctx, t) {
    const W = width, H = height; ctx.fillStyle = Ex.rgba(1);
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i], tw = 0.5 + 0.5 * Math.sin(t * 1000 * s.s + s.p);
      ctx.globalAlpha = (0.12 + 0.55 * tw) * s.z;
      const x = ((s.x * W + t * C.stars.drift * s.z) % W + W) % W, sz = 0.6 + s.z * 1.4;
      ctx.fillRect(x, s.y * H, sz, sz);
    }
    ctx.globalAlpha = 1;
  };
  Ex.drawOrbits = function (ctx, t, cx, cy) {
    const W = width, H = height, n = C.orbits.count, ms = t * 1000;
    ctx.save(); ctx.lineWidth = 1; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1 || 1), rx = W * (0.30 + 0.34 * k), ry = H * (0.10 + 0.30 * k);
      const ox = cx + Math.sin(ms * 0.00007 + i) * W * 0.03, oy = cy + H * (0.04 + 0.08 * k) + Math.cos(ms * 0.00005 + i * 2) * H * 0.02;
      const rot = -0.18 + Math.sin(ms * 0.00004 + i * 1.7) * 0.07;
      ctx.strokeStyle = Ex.rgba(C.orbits.alpha * (0.45 + 0.55 * (1 - k)));
      ctx.beginPath(); ctx.ellipse(ox, oy, rx, ry, rot, 0, TAU); ctx.stroke();
      const a = ms * C.orbits.speed * (1 + k * 0.8) * (i % 2 ? -1 : 1) + i * 1.3;
      const px = ox + Math.cos(a) * rx * Math.cos(rot) - Math.sin(a) * ry * Math.sin(rot);
      const py = oy + Math.cos(a) * rx * Math.sin(rot) + Math.sin(a) * ry * Math.cos(rot);
      ctx.fillStyle = Ex.rgba(0.8); ctx.globalAlpha = 0.7; ctx.fillRect(px - 1, py - 1, 2.2, 2.2); ctx.globalAlpha = 1;
    }
    ctx.restore();
  };
  Ex.drawAura = function (ctx, x, y, r, a) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    ctx.drawImage(aura, x - r, y - r, r * 2, r * 2); ctx.restore();
  };

  /* ---------- 마우스 잔상 (링 버퍼) ---------- */
  Ex.Trail = function (max) {
    this.max = max; this.x = new Float32Array(max); this.y = new Float32Array(max); this.t = new Float64Array(max);
    this.n = 0; this.head = 0; this.lx = -1e9; this.ly = -1e9;
  };
  Ex.Trail.prototype.add = function (x, y, now, minD) {
    if (Math.hypot(x - this.lx, y - this.ly) < minD) return;
    this.lx = x; this.ly = y; const i = this.head;
    this.x[i] = x; this.y[i] = y; this.t[i] = now;
    this.head = (i + 1) % this.max; if (this.n < this.max) this.n++;
  };
  Ex.Trail.prototype.draw = function (ctx, now, o) {
    ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
    let px = 0, py = 0, has = false;
    for (let k = 0; k < this.n; k++) {
      const i = (this.head - this.n + k + this.max * 2) % this.max, life = 1 - (now - this.t[i]) / o.life;
      if (life <= 0) { has = false; continue; }
      if (has) {
        ctx.strokeStyle = Ex.rgba(o.alpha * life * life); ctx.lineWidth = o.width * (0.35 + 0.65 * life);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(this.x[i], this.y[i]); ctx.stroke();
      }
      px = this.x[i]; py = this.y[i]; has = true;
    }
    ctx.restore();
  };

  /* ---------- 빛 입자 풀 (고정 크기, 객체 재사용) ---------- */
  Ex.Dust = function (n) {
    this.n = n; this.head = 0;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.s = new Float32Array(n);
  };
  Ex.Dust.prototype.emit = function (x, y, vx, vy, life, size) {
    const i = this.head; this.head = (i + 1) % this.n;
    this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.life[i] = life; this.max[i] = life; this.s[i] = size;
  };
  Ex.Dust.prototype.draw = function (ctx, dt) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = Ex.rgba(1);
    const f = dt / 16.667;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; this.x[i] += this.vx[i] * f; this.y[i] += this.vy[i] * f; this.vx[i] *= 0.995; this.vy[i] *= 0.995;
      const a = Math.max(0, this.life[i] / this.max[i]);
      ctx.globalAlpha = a * 0.75; ctx.fillRect(this.x[i], this.y[i], this.s[i], this.s[i]);
    }
    ctx.restore();
  };

  /* ---------- 네비게이션 / 페이지 전환 ---------- */
  Ex.go = function (href) {
    if (document.body.classList.contains('leaving')) return;
    document.body.classList.add('leaving');
    setTimeout(() => { location.href = href; }, C.transition.ms);
  };
  Ex.initUI = function () {
    const r = document.documentElement.style, n = C.nav;
    r.setProperty('--nav-top', n.top); r.setProperty('--nav-edge', n.edge);
    r.setProperty('--nav-idle', n.idleOpacity); r.setProperty('--nav-hover', n.hoverOpacity);
    r.setProperty('--tr', C.transition.ms + 'ms');
    if (!person.controls) {
      const controls = document.createElement('section');
      controls.className = 'tracking-controls';
      controls.setAttribute('aria-label', '사람 인식 설정');
      const button = document.createElement('button');
      button.className = 'tracking-button';
      button.type = 'button';
      button.textContent = '사람 인식 시작';
      button.setAttribute('aria-pressed', 'false');
      const status = document.createElement('span');
      status.className = 'tracking-status';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      status.textContent = '마우스로 제어 중';
      button.addEventListener('click', () => {
        if (person.tracking) stopPersonTracking();
        else startPersonTracking();
      });
      controls.append(button, status);
      document.body.appendChild(controls);
      person.controls = controls;
      person.button = button;
      person.status = status;
    }
    if (window.__exUI) return; window.__exUI = true;
    document.querySelectorAll('a.nav').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); Ex.go(a.getAttribute('href')); }));
    window.addEventListener('keydown', (e) => {
      const sel = e.key === 'ArrowRight' ? 'a.nav-next' : e.key === 'ArrowLeft' ? 'a.nav-prev' : null;
      const a = sel && document.querySelector(sel); if (a) Ex.go(a.getAttribute('href'));
    });
    window.addEventListener('pageshow', (e) => { if (e.persisted) document.body.classList.remove('leaving'); });
  };
})();
