/* =========================================================
   3D 룸 로딩 화면 — 그리는 일꾼 (Web Worker)
   room-loading.js 가 만들고, 화면 그림판(canvas)을 넘겨 줌.
   3D 모델을 해석하느라 페이지(메인)가 몇 초씩 멈춰도, 이 일꾼은 따로 돌아서
   로고 그리기 · 문구 · 조캐 걷기가 끊기지 않음.
   - 메인 → 일꾼: init(그림판·로고 선 정보·문구) / size / set(받은 비율) / finish / fail / ptr(커서 x) / jocae(조캐 그림)
   - 일꾼 → 메인: ready / pct(접근성용 %) / complete('완성!') / done(이제 걷어내도 됨)
   움직임 규칙은 room-loading.js 의 기존(DOM) 방식과 같음
   ========================================================= */
'use strict';

const COLOR = '#0C3494', RED = '#c0262d';
const FONT = 'Pretendard, "Noto Sans KR", system-ui, sans-serif';
const FONT_URL = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/static/woff2/Pretendard-';
const MSG_MS = 1800, MIN_MS = 2500, DRAW_SEC = 3.2, DONE_HOLD = 1000;
const LOOP_HOLD = 900, ERASE_SEC = 1.8, LOOP_REST = 300;   // 로딩이 길 때: 다 그림 → 멈춤 → 역순으로 지움 → 쉼 → 다시 그림

let cv = null, ctx = null, W = 0, H = 0, DPR = 1, LY = null;
let LINES = [], GUIDE = null, MSGS = [];
let reduce = false, hold = false;
let t0 = 0, last = 0, shown = 0, goal = 0, finished = false, failed = false, completed = false, lastP = -1;
let draw = 0, drawState = 'draw', stateAt = 0, loops = 0, guideA = 1;
let msgIdx = 0, msgAt = 0, cur = null, prev = null;
const gaps = [];   // 확인용: 이 일꾼의 프레임 간격이 길었던 순간

const now = () => performance.now();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const raf = self.requestAnimationFrame ? f => self.requestAnimationFrame(f) : f => setTimeout(() => f(now()), 16);

self.onmessage = e => {
  const m = e.data;
  if (m.type === 'init') {
    cv = m.canvas; ctx = cv.getContext('2d');
    LINES = m.lines.map(l => Object.assign(l, { p: new Path2D(l.d) }));
    GUIDE = new Path2D('M0 233H1162M581 0V466');
    MSGS = m.msgs; reduce = m.reduce; hold = m.hold;
    if (hold) goal = shown = m.holdP;
    size(m.w, m.h, m.dpr);
    t0 = last = stateAt = msgAt = now();
    do { msgIdx = Math.floor(Math.random() * MSGS.length); } while (msgIdx === 5 && MSGS.length > 6);   // '이번엔 설명서대로'는 '거꾸로' 다음에만
    cur = { text: MSGS[msgIdx], cls: '', t: t0 - 1000 };
    J.init();
    loadFonts();
    raf(frame);
    self.postMessage({ type: 'ready' });
  } else if (m.type === 'size') size(m.w, m.h, m.dpr);
  else if (m.type === 'set') {
    if (finished || failed || hold) return;
    goal = m.k === null ? Math.min(.9, goal + (.9 - goal) * .04) : Math.max(goal, Math.min(.97, m.k));   // 압축 전송이면 받은 양이 전체보다 커질 수 있어 97%에서 멈춤
  } else if (m.type === 'finish') { if (!hold) finished = true; }
  else if (m.type === 'fail') { if (failed) return; failed = true; setMsg(m.msg, 'fail'); J.pose('02-thinking'); }
  else if (m.type === 'ptr') J.pointer(m.x);
  else if (m.type === 'jocae') J.imgs = m.bitmaps;
  else if (m.type === 'stats') self.postMessage({ type: 'stats', gaps: gaps.slice() });
};

function loadFonts() {
  if (!self.FontFace || !self.fonts) return;
  [['Medium', '500'], ['SemiBold', '600'], ['Bold', '700']].forEach(([n, w]) => {
    new FontFace('Pretendard', 'url(' + FONT_URL + n + '.woff2)', { weight: w }).load().then(f => self.fonts.add(f)).catch(() => {});
  });
}

/* ---------- 자리 잡기: 기존 화면(% → 로고 → 문구, 가운데보다 살짝 위)과 같은 배치 ---------- */
function size(w, h, dpr) {
  W = w; H = h; DPR = dpr || 1;
  cv.width = Math.max(1, Math.round(w * DPR)); cv.height = Math.max(1, Math.round(h * DPR));
  const logoW = Math.min(340, w * .7), logoH = logoW * 466 / 1162;
  const msgFont = clamp(w * .04, 14, 16), msgH = msgFont * 1.6, pctH = 24, gap = 16;
  const total = pctH + gap + logoH + gap + msgH, top = (h - total) / 2 - h * .04;
  LY = { logoW, logoH, logoX: (w - logoW) / 2, logoY: top + pctH + gap, pctY: top + pctH / 2, msgY: top + pctH + gap + logoH + gap, msgH, msgFont };
  J.measure();
}

/* ---------- 문구 ---------- */
function setMsg(text, cls) { prev = cur; cur = { text, cls, t: now() }; msgAt = cur.t; }

/* ---------- 로고 그리기 상태 (기존과 같음) ---------- */
function stepDraw(t, dt) {
  const done = finished && shown === 1;
  if (drawState === 'draw') {
    const fast = done && loops > 0 ? 1.9 : 1;   // 반복하다 로딩이 끝났으면 마지막 그리기는 빠르게
    draw = Math.min(1, draw + dt / DRAW_SEC * fast * Math.min(1, .35 + (t - stateAt) / 900));
    if (draw >= 1 && !done) { drawState = 'hold'; stateAt = t; }
  } else if (drawState === 'hold') {
    if (done) drawState = 'draw';
    else if (t - stateAt > LOOP_HOLD) { drawState = 'erase'; stateAt = t; loops++; }
  } else if (drawState === 'erase') {
    if (done) { drawState = 'draw'; stateAt = t - 900; }
    else { draw = Math.max(0, draw - dt / ERASE_SEC); if (draw <= 0) { drawState = 'rest'; stateAt = t; } }
  } else if (drawState === 'rest') {
    if (done || t - stateAt > LOOP_REST) { drawState = 'draw'; stateAt = t; }
  }
}

function complete() {
  completed = true;
  setMsg('완성!', 'win'); J.pose('10-celebrate');
  self.postMessage({ type: 'complete' });
  setTimeout(() => self.postMessage({ type: 'done' }), DONE_HOLD);
}

function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000);
  if (t - last > 50 && t - t0 > 300) gaps.push([Math.round(last - t0), Math.round(t - last)]);
  last = t;
  if (!failed) {
    if (finished) goal = Math.max(goal, Math.min(1, (t - t0) / MIN_MS));   // 다 받았어도 최소 2.5초에 걸쳐 100%
    else if (!hold && goal < .9 && shown >= goal - .01) goal = Math.min(.9, goal + .002);   // 받는 동안 멈춰 보이지 않게
    if (reduce) shown = goal;
    else shown += Math.min((goal - shown) * Math.min(1, dt * 5), dt / DRAW_SEC * Math.min(1, .35 + (t - t0) / 900));
    if (finished && goal >= 1 && shown > .997) shown = 1;
    if (hold) draw = shown; else if (reduce) draw = 1; else stepDraw(t, dt);
    if (shown === 1 && draw >= 1 && !completed) complete();
    const p = Math.round(shown * 100); if (p !== lastP) { lastP = p; self.postMessage({ type: 'pct', p }); }
  }
  if (!completed && !failed && t - msgAt > MSG_MS) { msgIdx = (msgIdx + 1) % MSGS.length; setMsg(MSGS[msgIdx], ''); }
  guideA += ((draw >= 1 ? 0 : 1) - guideA) * Math.min(1, dt / .2);
  J.tick(t, dt);
  render(t);
  raf(frame);
}

/* ---------- 그리기 ---------- */
const easeMsg = x => { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); };
function render(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // %
  if (!failed) { ctx.fillStyle = COLOR; ctx.font = '600 20px ' + FONT; ctx.fillText(Math.round(shown * 100) + '%', W / 2, LY.pctY); }
  // 로고 (viewBox 1162×466 기준 좌표)
  ctx.save(); ctx.translate(LY.logoX, LY.logoY); const s = LY.logoW / 1162; ctx.scale(s, s);
  ctx.strokeStyle = COLOR; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (guideA > .01) { ctx.globalAlpha = .18 * guideA; ctx.lineWidth = 1.6; ctx.lineCap = 'butt'; ctx.setLineDash([6, 10]); ctx.lineDashOffset = 0; ctx.stroke(GUIDE); ctx.globalAlpha = 1; ctx.lineCap = 'round'; }
  const d = draw - Math.sin(2 * Math.PI * draw) / (2 * Math.PI) * .5;   // 처음·끝은 살짝 느리게
  ctx.lineWidth = 3.6; let tip = null;
  for (const L of LINES) {
    const k = clamp((d - L.from) / (L.to - L.from), 0, 1);
    if (k <= 0) continue;
    if (k >= 1) ctx.setLineDash([]); else { ctx.setLineDash([L.len * k, L.len * 2]); ctx.lineDashOffset = 0; tip = [L, k]; }
    ctx.stroke(L.p);
  }
  ctx.setLineDash([]);
  if (tip && guideA > .05) {   // 지금 그리는 선의 펜 끝
    const P = tip[0].pts, n = P.length / 2 - 1, f = tip[1] * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    const x = P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * u, y = P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * u;
    ctx.fillStyle = COLOR; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // 문구: 새 문구는 아래에서 올라오고, 이전 문구는 위로 빠짐
  ctx.save(); ctx.beginPath(); ctx.rect(0, LY.msgY, W, LY.msgH); ctx.clip();
  const mid = LY.msgY + LY.msgH / 2, e = reduce ? 1 : easeMsg((t - cur.t) / 450);
  if (prev && e < 1) drawMsg(prev, mid - e * LY.msgH, 1 - e);
  drawMsg(cur, mid + (1 - e) * LY.msgH, e);
  ctx.restore();
  // 조캐
  J.draw(t);
}
function drawMsg(m, y, a) {
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.fillStyle = m.cls === 'fail' ? RED : COLOR;
  ctx.font = m.cls === 'win' ? '700 18px ' + FONT : '500 ' + LY.msgFont + 'px ' + FONT;
  ctx.fillText(m.text, W / 2, y);
  ctx.globalAlpha = 1;
}

/* ---------- 조캐: 바닥에서 커서 가로 위치를 따라 걷고, 멈추면 랜덤 포즈 (푸터 조캐와 같은 방식) ---------- */
const J = (() => {
  const W0 = 512, H0 = 560, GROUND = 522;
  const IDLE = '05-hands-on-hips', PRESENT = '09-present-right', WELCOME = '11-welcome';
  const WALK = ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'walk-7', 'walk-8'];
  const CYCLE_UNITS = 250, SHEET_SCALE = 463 / 416;
  const GESTURES = {
    point: [[PRESENT, 140], ['13-point-up', 900], [PRESENT, 140]],
    bow: [['07-bow', 900]],
    cheer: [[WELCOME, 150], ['10-celebrate', 900], [WELCOME, 175]],
    thinking: [['02-thinking', 1300]],
    welcome: [[WELCOME, 1000]]
  };
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const wOf = h => h * W0 / H0;
  let size = 120, x = 0, v = 0, tx = 0, facing = -1, faceFrom = -1, faceTo = -1, turnT = 1, phase = 0, moving = false;
  let gesture = null, gStart = 0, settling = false, settleTo = 0, nextIdle = 0, lastG = '', travelled = 0;
  let pointerAt = -1e9, nextWander = 0, lock = null, lockAt = 0, pose = WELCOME, lean = 0, hop = 0, ready = false;
  const minX = () => W * .05 + wOf(size) * .32, maxX = () => W * .95 - wOf(size) * .4;
  const foot = () => H - Math.max(110, H * .19);   // 발 위치: 화면 아래에서 19% 위 (너무 바닥에 붙어 보이지 않게)
  function startGesture() {
    if (reduce) return;
    const pool = Object.keys(GESTURES).filter(n => n !== lastG), name = pool[Math.floor(Math.random() * pool.length)];
    lastG = name; gesture = [[IDLE, 140]].concat(GESTURES[name], [[IDLE, 200]]); gStart = now();
  }
  function gesturePose(t) { let r = t - gStart; for (const g of gesture) { if (r < g[1]) return g[0]; r -= g[1]; } return null; }
  const api = {
    imgs: null,
    measure() { size = clamp(H * .15, 90, 150); if (ready) { x = clamp(x, minX(), maxX()); tx = clamp(tx, minX(), maxX()); } },
    init() { ready = true; x = tx = clamp(W * .64, minX(), maxX()); nextIdle = now() + rand(1500, 3000); nextWander = now() + 1200; pose = reduce ? IDLE : WELCOME; },
    pointer(px) { if (lock) return; tx = clamp(px, minX(), maxX()); pointerAt = now(); if (gesture && Math.abs(tx - x) > 24) gesture = null; },
    pose(p) { lock = p; lockAt = now(); v = 0; gesture = null; settling = false; },
    tick(t, dt) {
      const h = size; hop = 0; lean = 0;
      if (lock) {
        pose = lock;
        if (!reduce && lock === '10-celebrate') hop = Math.abs(Math.sin((t - lockAt) / 260 * Math.PI)) * h * .08 * Math.max(0, 1 - (t - lockAt) / 1200);
        return;
      }
      if (reduce) { pose = IDLE; return; }
      if (t - pointerAt > 3500 && t > nextWander && !moving && !settling && !gesture) { tx = rand(minX(), maxX()); nextWander = t + rand(3200, 5500); }   // 커서가 없으면 혼자 산책
      const vmax = clamp(h * 1.05, 95, 150), accel = vmax * 2.6, dist = tx - x, dir = Math.sign(dist);
      const wantFace = Math.abs(dist) > 6 ? dir : faceTo;
      if (wantFace !== faceTo && Math.abs(v) < 12 && turnT >= 1) { faceFrom = facing; faceTo = wantFace; turnT = 0; }
      if (turnT < 1) { turnT = Math.min(1, turnT + dt / .18); facing = faceFrom + (faceTo - faceFrom) * ease(turnT); }
      let desired = 0;
      if (gesture == null && turnT >= 1 && dir === faceTo && Math.abs(dist) > 2) desired = dir * Math.min(vmax, Math.sqrt(2 * accel * .8 * Math.abs(dist)));
      v += clamp(desired - v, -accel * dt, accel * dt);
      if (Math.abs(dist) < 1.5 && Math.abs(v) < 6) v = 0;
      const step = v * dt; x = clamp(x + step, minX(), maxX()); travelled += Math.abs(step);
      const cyclePx = CYCLE_UNITS * SHEET_SCALE * h / H0, wasMoving = moving;
      moving = Math.abs(v) > 4;
      const walkPose = () => WALK[Math.floor(phase * WALK.length + 1e-6) % WALK.length];
      if (moving) {
        gesture = null; if (!wasMoving && !settling) phase = 0; settling = false;
        phase += Math.abs(step) / cyclePx; pose = walkPose(); lean = (v / vmax) * 1.2 * faceTo; nextIdle = t + rand(3000, 5500);
      } else {
        if (wasMoving) { settling = true; settleTo = Math.ceil(phase * 2 - 1e-6) / 2; if (travelled > 60 && Math.random() < .55) setTimeout(() => { if (!moving && !lock) startGesture(); }, 520); travelled = 0; }
        if (settling) { phase = Math.min(settleTo, phase + dt / .55); pose = walkPose(); if (phase >= settleTo) { settling = false; pose = IDLE; } }
        else if (gesture) { pose = gesturePose(t); if (!pose) { gesture = null; pose = IDLE; nextIdle = t + rand(3000, 5500); } }
        else { pose = (t - t0 < 900) ? WELCOME : IDLE; if (t > nextIdle) startGesture(); }
      }
    },
    draw() {
      const img = api.imgs && api.imgs[pose]; if (!img) return;
      const h = size, w = wOf(h), top = foot() - hop - h * GROUND / H0;
      ctx.save();
      ctx.translate(x, top + h * .93);   // 발 근처를 축으로 좌우 뒤집기·기울이기
      ctx.scale(facing, 1); ctx.rotate(lean * Math.PI / 180);
      ctx.drawImage(img, -w / 2, -h * .93, w, h);
      ctx.restore();
    }
  };
  return api;
})();
