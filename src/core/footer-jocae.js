/* 메인 푸터의 조캐
   - 푸터가 다 열리면(app.js 가 FooterJocae.setOpen(true)) 오른쪽에서 튀어나와 손 인사 → 웅크림 → 원근감 있게 뛰어내려 착지
   - 그 뒤로 커서의 가로 위치를 따라 푸터 아래 영역 안에서 걷고, 멈추면 랜덤 포즈
   - 걷기는 assets/images/common/jocae/walk-1~8.svg (이동 거리 기준으로 프레임 진행), 포즈는 같은 폴더의 기존 SVG
   - 푸터가 열려 있는 동안에만 애니메이션 루프가 돌고, 닫히면 멈춥니다. */
(function () {
  'use strict';
  const footer = document.getElementById('sitefooter');
  if (!footer) return;
  const stage = footer.querySelector('.ft-stage');
  const cols = footer.querySelector('.ft-cols');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const SRC = footer.dataset.jocaePath || './assets/images/common/jocae/';
  let open = false;

  const W = 512, H = 560, GROUND = 522;
  const IDLE_POSE = '05-hands-on-hips', PRESENT = '09-present-right';
  // 걷기 시트(walk_sheet_1) 8프레임. 1·5번이 중립 자세, 시트 안에 위아래 흔들림까지 들어 있음
  const WALK = ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'walk-7', 'walk-8'];
  const CYCLE_UNITS = 250;        // 한 주기(두 걸음) 동안 나아가는 거리, 시트 단위
  const SHEET_SCALE = 463 / 416;  // 시트 → 512×560 캔버스 배율
  const WELCOME = '11-welcome';
  const GESTURES = {
    point:    { w: 3, f: [[PRESENT, 140], ['13-point-up', 900], [PRESENT, 140]] },
    bow:      { w: 3, f: [['07-bow', 900]] },
    cheer:    { w: 3, f: [[WELCOME, 150], ['10-celebrate', 900], [WELCOME, 175]] },
    thinking: { w: 3, f: [['02-thinking', 1300]] },
    welcome:  { w: 3, f: [[WELCOME, 1000]] },
    marine:   { w: 1, f: [['01-marine', 1300]] }
  };
  const POSES = [...new Set([IDLE_POSE, WELCOME, ...WALK, ...Object.values(GESTURES).flatMap(g => g.f.map(x => x[0]))])];

  const el = document.createElement('div');
  el.className = 'jocae';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="jocae-flip"><div class="jocae-body">' +
    POSES.map(p => `<img alt="" data-pose="${p}" src="${SRC}${p}.svg" draggable="false">`).join('') + '</div></div>';
  footer.querySelector('.ft-clip').appendChild(el);
  const flipEl = el.firstChild, bodyEl = flipEl.firstChild;
  const imgs = Object.fromEntries([...bodyEl.children].map(i => [i.dataset.pose, i]));

  let shown = null;
  function show(pose, fade) {
    if (pose === shown) return;
    const next = imgs[pose], prev = shown && imgs[shown];
    next.style.transition = 'none';
    next.classList.add('on');
    if (prev) {
      prev.style.transition = fade ? 'opacity .12s linear' : 'none';
      prev.classList.remove('on');
    }
    shown = pose;
  }

  const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  const jocae = (() => {
    let mode = 'hidden';            // hidden | enter | stage
    let fw = 0, fh = 0, box = null; // 푸터 크기, 점선 영역(푸터 기준 좌표)
    let size = 120;                 // 무대 위 키(px)
    let x = 0, v = 0, tx = 0;       // 중심 x, 속도, 목표
    let facing = -1, faceFrom = -1, faceTo = -1, turnT = 1;
    let phase = 0, moving = false;
    let gesture = null, gStart = 0, settling = false, settleTo = 0;
    let nextIdle = 0, lastGesture = '', travelled = 0;
    let enterStart = 0;
    let pointerSeen = false;

    function measure() {
      const fr = footer.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      fw = fr.width; fh = fr.height;
      box = { l: sr.left - fr.left, t: sr.top - fr.top, r: fw, b: fh };
      size = clamp((box.b - box.t) - 14, 78, 150);
    }

    const wOf = h => h * W / H;
    // 중심 x, 발바닥 y, 키 h 로 배치
    function place(cx, footY, h, op) {
      const w = wOf(h);
      el.style.width = w + 'px'; el.style.height = h + 'px';
      el.style.transform = `translate3d(${cx - w / 2}px, ${footY - h * GROUND / H}px, 0)`;
      el.style.opacity = op;
    }
    function peekRect(k) {
      const h = fh * 1.45, w = wOf(h);
      return { cx: fw - w * 0.08 + (1 - k) * w * 0.7, foot: fh * 0.18 + h * GROUND / H, h };
    }
    function stageRect(cx) { return { cx, foot: box.b - 6, h: size }; }
    const minX = () => box.l + wOf(size) * 0.32;
    const maxX = () => box.r - wOf(size) * 0.4;

    function startGesture(name) {
      if (reduce.matches) return;
      if (!name) {
        const pool = Object.entries(GESTURES).filter(([n]) => n !== lastGesture);
        let sum = pool.reduce((s, [, g]) => s + g.w, 0), pick = Math.random() * sum;
        name = pool.find(([, g]) => (pick -= g.w) < 0)[0];
      }
      lastGesture = name;
      gesture = [[IDLE_POSE, 140], ...GESTURES[name].f, [IDLE_POSE, 200]];
      gStart = performance.now();
    }
    function gesturePose(now) {
      let t = now - gStart;
      for (const [p, ms] of gesture) { if (t < ms) return p; t -= ms; }
      return null;
    }

    function setTarget(px) {
      if (mode !== 'stage') return;
      tx = clamp(px, minX(), maxX());
    }

    function enter() {
      measure();
      if (reduce.matches) {
        mode = 'stage'; x = tx = maxX() - 40; facing = faceTo = -1; turnT = 1;
        setPush(1); show(IDLE_POSE, false);
        return;
      }
      enterStart = performance.now(); mode = 'enter';
      facing = faceTo = -1; turnT = 1;
      show(WELCOME, true);
    }
    function leave() { setPush(0); mode = 'hidden'; gesture = null; v = 0; el.style.opacity = 0; }

    let pushNow = -1;
    function setPush(k) {
      k = Math.round(k * 1000) / 1000;
      if (k === pushNow) return;
      pushNow = k; cols.style.setProperty('--push', k);
    }

    function tick(now, dt) {
      if (!box) measure();
      if (mode === 'hidden') {           // 끝까지 열리기 전엔 일반 푸터
        el.style.opacity = 0; setPush(0);
        return;
      }

      if (mode === 'enter') {
        // 큰 조캐가 인사 → 웅크림 → 원근감 있게 뛰어내려 점선 영역에 착지
        const t = now - enterStart;
        const POP = 480, WAVE = POP + 1500, CROUCH = 170, JUMP = 760, LAND = 320;
        flipEl.style.transform = 'scaleX(-1)';

        if (t < WAVE) {
          // 오른쪽에서 톡 튀어나옴(살짝 넘쳤다 돌아옴) + 메뉴가 같이 밀림
          const u = clamp(t / POP, 0, 1);
          const k = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;
          setPush(clamp(k, 0, 1));
          const p = peekRect(k);
          // 손 흔들기: 팔 올림 ↔ 옆으로를 번갈아
          const seq = [[WELCOME, 260], ['13-point-up', 240], [PRESENT, 180], ['13-point-up', 240], [PRESENT, 180], ['13-point-up', 400]];
          let rest = t - POP * 0.6, pose = WELCOME;
          if (rest >= 0) { pose = '13-point-up'; for (const [ps, ms] of seq) { if (rest < ms) { pose = ps; break; } rest -= ms; } }
          show(pose, false);
          bodyEl.style.transform = `rotate(${u < 1 ? (1 - u) * -10 : Math.sin((t - POP) / 1500 * Math.PI * 4) * 1.5}deg)`;
          place(p.cx, p.foot, p.h, 1);
          return;
        }
        setPush(1);
        const from = peekRect(1);
        const to = stageRect(maxX() - wOf(size) * 0.6);

        if (t < WAVE + CROUCH) {
          // 뛰기 전 웅크림
          const c = Math.sin(clamp((t - WAVE) / CROUCH, 0, 1) * Math.PI / 2);
          show(IDLE_POSE, false);
          bodyEl.style.transform = `scale(${1 + c * 0.05}, ${1 - c * 0.09})`;
          place(from.cx, from.foot, from.h, 1);
          return;
        }

        if (t < WAVE + CROUCH + JUMP) {
          const u = (t - WAVE - CROUCH) / JUMP;          // 0 → 1
          // 원근: 깊이 z가 일정하게 멀어지면 화면 크기는 1/(1+kz) → 처음엔 빠르게, 나중엔 천천히 작아짐
          const R = from.h / to.h, z = ease(u);
          const hNow = from.h / (1 + (R - 1) * z);
          const q = (from.h - hNow) / (from.h - to.h);    // 화면상 진행도(원근 보정)
          const cx = from.cx + (to.cx - from.cx) * q;
          const baseFoot = from.foot + (to.foot - from.foot) * q;
          const arc = Math.sin(Math.PI * Math.min(1, u * 1.08)) * hNow * 0.55;
          show(u < 0.48 ? '10-celebrate' : WELCOME, false);
          const stretch = u < 0.25 ? 1 + (0.25 - u) * 0.3 : 1;
          bodyEl.style.transform = `rotate(${Math.sin(Math.PI * u) * -8}deg) scale(${2 - stretch}, ${stretch})`;
          place(cx, baseFoot - Math.max(0, arc), hNow, 1);
          return;
        }

        // 착지: 살짝 눌렸다가 탄력 있게 펴짐
        const l = clamp((t - WAVE - CROUCH - JUMP) / LAND, 0, 1);
        const squash = Math.sin(l * Math.PI) * (1 - l) * 0.22;
        show(l < 0.35 ? WELCOME : IDLE_POSE, l >= 0.35);
        bodyEl.style.transform = `scale(${1 + squash * 0.6}, ${1 - squash})`;
        place(to.cx, to.foot, to.h, 1);
        if (l >= 1) {
          mode = 'stage'; x = tx = to.cx; v = 0; facing = faceFrom = faceTo = -1; turnT = 1;
          bodyEl.style.transform = 'none';
          nextIdle = now + rand(2500, 4500);
        }
        return;
      }

      // ---- stage: 커서 따라 걷기 ----
      const h = size, w = wOf(h);
      const vmax = clamp(h * 1.05, 95, 150), accel = vmax * 2.6;
      const dist = tx - x, dir = Math.sign(dist);
      const wantFace = Math.abs(dist) > 6 ? dir : faceTo;

      // 방향 전환: 먼저 멈추고 → 몸을 돌리고 → 출발
      if (wantFace !== faceTo && Math.abs(v) < 12 && turnT >= 1) {
        faceFrom = facing; faceTo = wantFace; turnT = 0;
      }
      if (turnT < 1) { turnT = Math.min(1, turnT + dt / 0.18); facing = faceFrom + (faceTo - faceFrom) * ease(turnT); }

      let desired = 0;
      if (gesture == null && turnT >= 1 && dir === faceTo && Math.abs(dist) > 2) {
        desired = dir * Math.min(vmax, Math.sqrt(2 * accel * 0.8 * Math.abs(dist)));
      }
      // 출발·정지 모두 가속도 제한 → 미끄러지듯 툭 서지 않음
      v += clamp(desired - v, -accel * dt, accel * dt);
      if (Math.abs(dist) < 1.5 && Math.abs(v) < 6) v = 0;
      const step = v * dt;
      x = clamp(x + step, minX(), maxX());
      travelled += Math.abs(step);

      // 걸음 프레임은 '시간'이 아니라 '이동 거리'로 진행 → 발이 미끄러지지 않음
      const cyclePx = CYCLE_UNITS * SHEET_SCALE * h / H;
      const wasMoving = moving;
      moving = Math.abs(v) > 4;
      let pose, lean = 0;
      const walkPose = () => WALK[Math.floor(phase * WALK.length + 1e-6) % WALK.length];

      if (moving) {
        if (gesture) gesture = null;
        if (!wasMoving && !settling) phase = 0;   // 중립 자세에서 출발
        settling = false;
        phase += Math.abs(step) / cyclePx;
        pose = walkPose();
        lean = (v / vmax) * 1.2 * faceTo;
        nextIdle = now + rand(3500, 6500);
      } else {
        if (wasMoving) {
          // 다음 중립 자세(1번 또는 5번 프레임)까지 걸음을 마저 마치고 섬
          settling = true;
          settleTo = Math.ceil(phase * 2 - 1e-6) / 2;
          if (travelled > 60 && Math.random() < 0.55) setTimeout(() => { if (!moving && mode === 'stage') startGesture(); }, 520);
          travelled = 0;
        }
        if (settling) {
          phase = Math.min(settleTo, phase + dt / 0.55);
          pose = walkPose();
          if (phase >= settleTo) { settling = false; pose = IDLE_POSE; }
        } else if (gesture) {
          pose = gesturePose(now);
          if (!pose) { gesture = null; pose = IDLE_POSE; nextIdle = now + rand(3500, 6500); }
        } else {
          pose = IDLE_POSE;
          if (now > nextIdle) startGesture();
        }
      }
      show(pose, !moving && !settling && !WALK.includes(pose));
      flipEl.style.transform = `scaleX(${facing})`;
      bodyEl.style.transform = `rotate(${lean}deg)`;
      const s = stageRect(x);
      place(s.cx, s.foot, s.h, 1);
    }

    // 커서 따라가기 (화면 어디에 있어도 x좌표를 따라감, 이동은 조캐 영역 안으로 제한)
    window.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const fr = footer.getBoundingClientRect();
      setTarget(e.clientX - fr.left);
      pointerSeen = true;
      if (gesture && Math.abs(tx - x) > 24) gesture = null;
    });
    stage.addEventListener('pointerdown', e => {
      const fr = footer.getBoundingClientRect();
      setTarget(e.clientX - fr.left);
      if (Math.abs(tx - x) < 20 && !moving && !settling) startGesture();   // 바로 옆을 누르면 포즈
    });

    new ResizeObserver(() => { measure(); if (mode === 'stage') { x = clamp(x, minX(), maxX()); tx = clamp(tx, minX(), maxX()); } }).observe(footer);
    return { tick, enter, leave };
  })();

  /* ---- 루프: 푸터가 열려 있거나 조캐가 움직이는 동안만 ---- */
  let raf = 0, last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    jocae.tick(now, dt);
    raf = open ? requestAnimationFrame(frame) : 0;
  }
  function setOpen(v) {
    v = !!v;
    if (v === open) return;
    open = v;
    if (v) {
      jocae.enter();
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    } else {
      jocae.leave();
      cancelAnimationFrame(raf); raf = 0;
    }
  }
  window.FooterJocae = { setOpen };
}());
