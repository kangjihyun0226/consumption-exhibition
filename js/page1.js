/* page1.js — 잔상존: 마우스 주변을 유영하는 소비 상품 */
const C1 = CONFIG.page1;
let objs = [],
  drawOrder = [],
  trail,
  dust,
  speedN = 0,
  ambient = 0;
const sm = { x: 0, y: 0 },
  psm = { x: 0, y: 0 };

function setup() {
  Ex.setup();
  trail = new Ex.Trail(C1.trail.maxPoints);
  dust = new Ex.Dust(C1.particles.count);
  sm.x = psm.x = width / 2;
  sm.y = psm.y = height / 2;
  Ex.initUI();
  Ex.loadSprites().then(() => {
    buildObjects();
    Ex.enter();
  });
}
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  Ex.resize();
}

function buildObjects() {
  const defs = CONFIG.objects,
    n = defs.length;
  const rank = defs
    .map((d, i) => i)
    .sort((a, b) => defs[a].size - defs[b].size); // 작은 것이 안쪽
  const maxS = Math.max(...defs.map((d) => d.size));
  objs = defs.map((d, i) => {
    const r = rank.indexOf(i);
    return {
      i,
      d,
      slot: Math.sqrt((r + 0.5) / n),
      a0: r * 2.39996,
      ph: Math.random() * 6.28,
      z: d.size / maxS,
      order: d.appearOrder === null ? i : d.appearOrder,
      x: d.x * width,
      y: d.y * height,
      vx: 0,
      vy: 0,
    };
  });
  drawOrder = objs.slice().sort((a, b) => a.d.size - b.d.size);
}

function updateObjects(dt, t, target) {
  const W = width,
    H = height,
    sc = H / 1080,
    rm = 1 + speedN * C1.speedInfluence,
    rx = target.isPerson ? Math.max(target.width * 0.65, H * 0.12) : W * 0.46,
    ry = target.isPerson ? Math.max(target.height * 0.65, H * 0.12) : H * 0.42;
  for (const o of objs) {
    const d = o.d,
      sz = d.size * H;
    const a = o.a0 + t * d.speed * C1.orbitSpeed * (o.i % 2 ? 1 : -1),
      fr = d.floatRange * sc;
    const nx = (noise(o.i * 13.1, t * 0.12 * d.speed) - 0.5) * 2 * fr;
    const ny =
      (noise(o.i * 7.7 + 100, t * 0.1 * d.speed) - 0.5) * 2 * fr +
      Math.sin(t * 0.7 * d.speed + o.ph) * fr * 0.5;
    const R = (C1.ringMin + (C1.ringMax - C1.ringMin) * o.slot) * rm;
    let tx = sm.x + Math.cos(a) * rx * R + nx,
      ty = sm.y + Math.sin(a) * ry * R + ny;
    const fromMouseX = tx - sm.x,
      fromMouseY = ty - sm.y,
      fromMouse = Math.hypot(fromMouseX, fromMouseY),
      attractRadius = H * C1.mouseAttractRadius;
    if (fromMouse < attractRadius) {
      const influence =
        C1.mouseAttract *
        (1 - fromMouse / attractRadius) *
        (1 - fromMouse / attractRadius);
      tx -= fromMouseX * influence;
      ty -= fromMouseY * influence;
    }
    const f = Ex.k(C1.follow * d.speed * (1 - 0.5 * speedN), dt);
    o.vx = (tx - o.x) * f;
    o.vy = (ty - o.y) * f;
    o.x += o.vx;
    o.y += o.vy;
    const dx = o.x - sm.x,
      dy = o.y - sm.y,
      dd = Math.hypot(dx, dy);
    if (target.isPerson) {
      const gap = Math.max(40 * sc, H * 0.06),
        safeX = target.width * 0.5 + sz * 0.5 + gap,
        safeY = target.height * 0.5 + sz * 0.5 + gap,
        a = dd ? Math.atan2(dy, dx) : o.a0,
        ca = Math.cos(a),
        sa = Math.sin(a),
        edge = 1 / Math.sqrt((ca / safeX) ** 2 + (sa / safeY) ** 2);
      if (dd < edge) {
        const p = (edge - dd) * 0.2;
        o.x += ca * p;
        o.y += sa * p;
      }
    } else {
      const minD = C1.mouseClear * sc + sz * 0.5;
      if (dd < minD) {
        const p = (minD - dd) * 0.2,
          safeD = dd || 1;
        o.x += (dx / safeD) * p;
        o.y += (dy / safeD) * p;
      }
    }
  }
  for (let i = 0; i < objs.length; i++)
    for (let j = i + 1; j < objs.length; j++) {
      const a = objs[i],
        b = objs[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        dd = Math.hypot(dx, dy) || 1;
      const min = (a.d.size + b.d.size) * H * 0.45 * C1.separation;
      if (dd < min) {
        const p = (min - dd) * 0.06,
          ux = (dx / dd) * p,
          uy = (dy / dd) * p;
        a.x -= ux;
        a.y -= uy;
        b.x += ux;
        b.y += uy;
      }
    }
  for (const o of objs) {
    const m = o.d.size * H * 0.4;
    o.x = Ex.clamp(o.x, m, W - m);
    o.y = Ex.clamp(o.y, m, H - m);
  }
}

function draw() {
  const ctx = Ex.ctx;
  Ex.tick();
  const dt = Ex.dt,
    now = Ex.now,
    t = now / 1000,
    W = width,
    H = height,
    M = Ex.getTarget();
  const mx = M.x,
    my = M.y,
    ks = Ex.k(C1.mouseSmooth, dt);
  sm.x += (mx - sm.x) * ks;
  sm.y += (my - sm.y) * ks;
  const sp = (Math.hypot(sm.x - psm.x, sm.y - psm.y) / dt) * 16.667;
  psm.x = sm.x;
  psm.y = sm.y;
  speedN += (Math.min(sp / C1.speedRef, 1) - speedN) * Ex.k(0.08, dt);

  Ex.drawBackground(ctx);
  Ex.drawOrbits(
    ctx,
    t,
    W * 0.5 + (sm.x - W * 0.5) * 0.3,
    H * 0.5 + (sm.y - H * 0.5) * 0.3,
  );
  Ex.drawStars(ctx, t);
  Ex.drawAura(
    ctx,
    sm.x,
    sm.y,
    M.isPerson ? Math.max(M.height * 0.48, H * 0.08) : H * 0.28,
    C1.auraAlpha,
  );
  if (M.moved) trail.add(sm.x, sm.y, now, C1.trail.minDistance);
  trail.draw(ctx, now, C1.trail);
  Ex.drawPerson(ctx);

  if (Ex.ready && objs.length) {
    updateObjects(dt, t, M);
    for (const o of drawOrder) {
      const d = o.d,
        it = Ex.intro(o.order);
      const rot =
        (d.rotation * Math.PI) / 180 +
        (Math.sin(t * d.rotationSpeed + o.ph) * d.sway * Math.PI) / 180 +
        Ex.clamp(o.vx * 0.01, -0.25, 0.25);
      const size =
        d.size *
        H *
        (0.9 + 0.1 * it) *
        (1 + 0.025 * Math.sin(t * 0.6 * d.speed + o.ph));
      Ex.drawSprite(
        ctx,
        o.i,
        o.x,
        o.y,
        size,
        rot,
        d.opacity * (0.6 + 0.4 * o.z) * it,
        0,
        CONFIG.glow,
      );
    }
    Ex.drawSpriteOverlaps(ctx);
    ambient += dt;
    if (ambient > 140) {
      ambient = 0;
      const o = objs[(Math.random() * objs.length) | 0];
      dust.emit(
        o.x + (Math.random() - 0.5) * o.d.size * H * 0.5,
        o.y + (Math.random() - 0.5) * o.d.size * H * 0.5,
        (Math.random() - 0.5) * 0.2,
        -0.1 - Math.random() * 0.2,
        2500,
        1 + Math.random() * 1.4,
      );
    }
  }
  if (speedN > 0.05) {
    dust.emit(
      sm.x + (Math.random() - 0.5) * 14,
      sm.y + (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 0.6,
      (Math.random() - 0.5) * 0.6,
      1400,
      1 + Math.random() * 1.6,
    );
  }
  dust.draw(ctx, dt);
}
