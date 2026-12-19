/* page2.js — 이동존: 마우스 X 위치에 따라 작은 상품부터 사라짐 */
const C2 = CONFIG.page2, V = C2.vanish;
let objs = [], drawOrder = [], trail, dust, prog = 0, armed = false;
const sm = { x: 0, y: 0 };

function setup() {
  Ex.setup();
  trail = new Ex.Trail(C2.trail.maxPoints);
  dust = new Ex.Dust(C2.dustCount);
  sm.x = width / 2; sm.y = height / 2;
  Ex.initUI();
  Ex.loadSprites().then(() => { buildObjects(); Ex.enter(); });
}
function windowResized() { resizeCanvas(windowWidth, windowHeight); Ex.resize(); }

function buildObjects() {
  const defs = CONFIG.objects, n = defs.length;
  const key = (d) => (d.vanishPriority === null ? d.size * 100 : d.vanishPriority); // 작은 값부터 소멸
  const rank = defs.map((d, i) => i).sort((a, b) => key(defs[a]) - key(defs[b]));
  objs = defs.map((d, i) => {
    const r = rank.indexOf(i);
    return { i, d, ph: Math.random() * 6.28, z: d.size / Math.max(...defs.map((q) => q.size)), vis: 1,
             order: d.appearOrder === null ? i : d.appearOrder,
             start: V.start + (n > 1 ? r / (n - 1) : 0) * (V.end - V.start - V.width) };
  });
  drawOrder = objs.slice().sort((a, b) => a.d.size - b.d.size);
}

function draw() {
  const ctx = Ex.ctx; Ex.tick();
  const dt = Ex.dt, now = Ex.now, t = now / 1000, W = width, H = height, sc = H / 1080, M = Ex.getTarget();

  // 마우스 X → 0~1 진행도 (처음엔 모든 상품이 보이도록, 마우스가 움직이기 시작한 후부터 반응)
  if (!armed && M.moved && M.travel > C2.armDistance) armed = true;
  prog += ((armed ? Ex.clamp(M.x / W, 0, 1) : 0) - prog) * Ex.k(C2.progressEase, dt);
  const mx = M.isPerson || M.moved ? M.x : W / 2, my = M.isPerson || M.moved ? M.y : H / 2, ks = Ex.k(0.12, dt);
  sm.x += (mx - sm.x) * ks; sm.y += (my - sm.y) * ks;

  Ex.drawBackground(ctx);
  Ex.drawOrbits(ctx, t, sm.x, sm.y);
  Ex.drawStars(ctx, t);
  Ex.drawAura(ctx, sm.x, sm.y, M.isPerson ? Math.max(M.height * 0.3, H * 0.06) : H * 0.16, 0.12);
  if (M.moved) trail.add(sm.x, sm.y, now, C2.trail.minDistance);
  trail.draw(ctx, now, C2.trail);
  Ex.drawPerson(ctx);

  if (Ex.ready && objs.length) {
    const kv = Ex.k(V.speed, dt), kr = Ex.k(V.restoreSpeed, dt);
    for (const o of drawOrder) {
      const d = o.d, sz = d.size * H, fr = d.floatRange * sc;
      const target = 1 - Ex.smooth((prog - o.start) / V.width), prev = o.vis;
      o.vis += (target - o.vis) * (target < o.vis ? kv : kr);
      const vis = o.vis, v = 1 - vis, it = Ex.intro(o.order);
      const hx = d.x * W + (noise(o.i * 13.1, t * 0.12 * d.speed) - 0.5) * 2 * fr;
      const hy = d.y * H + (noise(o.i * 7.7 + 100, t * 0.10 * d.speed) - 0.5) * 2 * fr + Math.sin(t * 0.7 * d.speed + o.ph) * fr * 0.5;
      if (o.px === undefined) { o.px = hx; o.py = hy; }
      // 마우스 쪽으로 끌려오되, 마우스에 붙지는 않도록 거리 유지
      const pull = C2.follow.pull * (0.6 + 0.5 * d.speed) * (1 - 0.4 * o.z);
      const f = Ex.k(C2.follow.ease * d.speed, dt);
      o.px += (hx + (sm.x - hx) * pull - o.px) * f; o.py += (hy + (sm.y - hy) * pull - o.py) * f;
      const dx = o.px - sm.x, dy = o.py - sm.y, dd = Math.hypot(dx, dy);
      if (M.isPerson) {
        const gap = Math.max(40 * sc, H * 0.06),
          safeX = M.width * 0.5 + sz * 0.5 + gap,
          safeY = M.height * 0.5 + sz * 0.5 + gap,
          a = dd ? Math.atan2(dy, dx) : o.ph,
          ca = Math.cos(a),
          sa = Math.sin(a),
          edge = 1 / Math.sqrt((ca / safeX) ** 2 + (sa / safeY) ** 2);
        if (dd < edge) {
          const q = (edge - dd) * 0.2;
          o.px += ca * q;
          o.py += sa * q;
        }
      } else {
        const minD = C2.follow.mouseClear * sc + sz * 0.5;
        if (dd < minD) {
          const q = (minD - dd) * 0.2, safeD = dd || 1;
          o.px += dx / safeD * q;
          o.py += dy / safeD * q;
        }
      }
      const x = o.px + v * V.drift * sc * (0.5 + o.z), y = o.py - v * V.drift * sc * 0.4;
      const rot = d.rotation * Math.PI / 180 + Math.sin(t * d.rotationSpeed + o.ph) * d.sway * Math.PI / 180;
      const alpha = d.opacity * (0.6 + 0.4 * o.z) * it * vis, blur = Math.min(2, v * V.blurMax);
      const size = sz * (1 - V.shrink * v) * (0.9 + 0.1 * it);
      if (v > 0.02 && vis > 0.02) Ex.drawSprite(ctx, o.i, x - V.ghostDistance * sc * v * (0.6 + o.z), y, size, rot, alpha * V.ghostAlpha * Math.sin(Math.PI * v) * 2, blur, 0, false);
      Ex.drawSprite(ctx, o.i, x, y, size, rot, alpha, blur, CONFIG.glow * vis);
      const delta = prev - vis;
      if (Math.abs(delta) > 0.0008) {
        const n = Math.min(6, Math.ceil(Math.abs(delta) * V.dustAmount));
        for (let q = 0; q < n; q++) dust.emit(x + (Math.random() - 0.5) * size * 0.8, y + (Math.random() - 0.5) * size * 0.8,
          delta > 0 ? 0.3 + Math.random() * 0.9 : -(0.2 + Math.random() * 0.5), (Math.random() - 0.5) * 0.5 - 0.2, 1200 + Math.random() * 1000, 0.8 + Math.random() * 1.4);
      }
    }
    Ex.drawSpriteOverlaps(ctx);
  }
  dust.draw(ctx, dt);
}
