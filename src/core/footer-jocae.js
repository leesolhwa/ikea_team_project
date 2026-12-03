/* 메인 푸터의 조캐
   - 출구에 도착하면(body.at-exit) 화면 아래 가운데-오른쪽에서 '뾱' 올라와 고개를 갸웃("응? 이거 뭐지?" + '?' 말풍선)
     푸터가 1/3·2/3 올라올 때는 푸터 윗변 뒤에 매달려 같이 올라옴 (빼꼼 조캐, .jocae-peek)
   - 빼꼼 조캐를 누르면(클릭·탭·Enter) 남은 스크롤 없이 푸터가 한 번에 다 열림
   - 푸터가 다 열리면(클릭이든 스크롤 3번이든, app.js 가 FooterJocae.setOpen(true)) 빼꼼하던 그 자리에서 뿅 뛰어올라 푸터 안에 착지
   - 그 뒤로 커서의 가로 위치를 따라 푸터 아래 영역 안에서 걷고, 멈추면 랜덤 포즈
   - 푸터가 다시 내려가면 폴짝 뛰어올랐다가 화면 아래로 쏙 숨고, 출구 자리에서 다시 '뾱' 빼꼼
   - 걷기는 assets/images/common/jocae/walk-1~8.svg (이동 거리 기준으로 프레임 진행), 포즈는 같은 폴더의 기존 SVG
   - 푸터가 열려 있는 동안에만 애니메이션 루프가 돌고, 닫히면 멈춥니다. */
(function () {
  'use strict';
  const footer = document.getElementById('sitefooter');
  if (!footer) return;
  const stage = footer.querySelector('.ft-stage');
  const cols = footer.querySelector('.ft-cols');
  const team = footer.querySelector('.ft-team');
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

  /* ---- 빼꼼 조캐: 푸터 밖(푸터가 닫혀 있는 동안엔 inert 라 그 안에선 못 누름)에 두고,
     CSS 가 --footer-p 를 따라 푸터 윗변과 같이 올리고 내림. 푸터(z 4) 뒤(z 3)라 몸은 가려지고 고개만 보임 ---- */
  const THINK = '02-thinking', CELEBRATE = '10-celebrate';
  const peek = document.createElement('button');
  peek.type = 'button';
  peek.className = 'jocae-peek';
  peek.setAttribute('aria-label', '조캐를 눌러 푸터 열기');
  peek.innerHTML = '<span class="jp-pop"><span class="jp-tilt">' +
    // 그림을 가면(mask)으로 써서 선 색을 테마에 맞춤(밝은 화면에선 파란 선, 어두운 화면·푸터 위에선 흰 선)
    // (CSS 변수 안 주소는 CSS 파일 기준으로 풀리므로 전체 주소로 넘김)
    [THINK, CELEBRATE, WELCOME, IDLE_POSE].map(p => `<i data-pose="${p}" style="--src:url('${new URL(SRC + p + '.svg', document.baseURI).href}')"></i>`).join('') +
    '</span><span class="jp-q" aria-hidden="true">?</span></span>';
  footer.before(peek);
  const peekPop = peek.firstChild, peekTilt = peekPop.firstChild;
  const peekImgs = Object.fromEntries([...peekTilt.children].map(i => [i.dataset.pose, i]));
  function peekShow(pose) { for (const [p, i] of Object.entries(peekImgs)) i.classList.toggle('on', p === pose); }
  peekShow(THINK);

  // 누르면 남은 스크롤(최대 3번)을 건너뛰고 푸터를 바로 끝까지 올림 (app.js 의 출구 카운터를 채움)
  peek.addEventListener('click', e => {
    e.stopPropagation();
    if (open || !document.body.classList.contains('at-exit')) return;
    peekShow(CELEBRATE);
    peek.classList.add('surprised');
    try { clearTimeout(footerSnap); exitPushes = FOOTER_PUSHES; schedule(); } catch (er) {}
  });
  // 빼꼼 위에서 밀어도(터치) 방 화면에서 민 것처럼 푸터가 올라오게
  let peekTouchY = null;
  peek.addEventListener('touchstart', e => { peekTouchY = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  peek.addEventListener('touchend', e => {
    if (peekTouchY !== null && Math.abs(peekTouchY - e.changedTouches[0].clientY) > 42) {
      try { step(Math.sign(peekTouchY - e.changedTouches[0].clientY)); } catch (er) {}
    }
    peekTouchY = null;
  }, { passive: true });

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
      lightTeam(cx, footY - h * 0.45, h);
    }
    // 팀원 이름: 조캐 몸 가운데를 중심으로 둥글게 밝아짐 (CSS 가 --jx·--jy·--jr 로 그림)
    let teamOn = null;
    function lightTeam(cx, cy, h) {
      if (!team) return;
      if (cx == null) {
        if (teamOn === false) return;
        teamOn = false; team.style.setProperty('--jx', '-9999px'); team.style.setProperty('--jg', 0); return;
      }
      teamOn = true;
      const lx = cx - team.offsetLeft, ly = cy - team.offsetTop;
      // 이름 상자까지의 거리(안에 있으면 0) → 가까울수록 빛 번짐이 진해짐
      const dx = Math.max(0, -lx, lx - team.offsetWidth), dy = Math.max(0, -ly, ly - team.offsetHeight);
      team.style.setProperty('--jx', lx.toFixed(1) + 'px');
      team.style.setProperty('--jy', ly.toFixed(1) + 'px');
      team.style.setProperty('--jg', clamp(1 - Math.hypot(dx, dy) / (h * 0.9), 0, 1).toFixed(3));
      team.style.setProperty('--jr', (h * 1.05).toFixed(0) + 'px');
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

    let jump = null;   // 빼꼼 자리에서 뛰어오를 때의 출발점·도착점(화면 좌표)
    const RIDE = 560, CROUCH = 150, JUMP = 700, LAND = 320;   // 푸터와 같이 올라옴 → 웅크림 → 점프 → 착지 (ms)
    function enter() {
      measure();
      if (reduce.matches) {
        mode = 'stage'; x = tx = maxX() - 40; facing = faceTo = -1; turnT = 1;
        setPush(1); show(IDLE_POSE, false); peek.classList.add('gone');
        return;
      }
      // 숨으러 뛰어가던 중에 다시 열리면 기다리지 않고 지금 자리에서 바로 다시 뛰어듦
      enterStart = performance.now() - (mode === 'exit' ? RIDE : 0);
      mode = 'enter'; jump = null; exitJ = null;
      facing = faceTo = -1; turnT = 1;
      el.style.opacity = 0;
    }
    // 원래 자리(출구 화면 아래, 푸터 윗변 뒤)로 바로 옮겨 둠.
    // tuck: 일단 화면 아래로 숨겨 둔 채로 옮긴 뒤 다시 '뾱' 올라오게
    function resetPeek(tuck) {
      peek.classList.add('snap');
      if (tuck) peek.classList.add('tucked');
      peek.classList.remove('jumping', 'front', 'gone', 'surprised');
      peek.style.cssText = ''; peekTilt.style.transform = '';
      peekShow(THINK);
      void peek.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => peek.classList.remove('snap', 'tucked')));
    }

    // 푸터가 닫히면: 푸터 안 조캐가 폴짝 뛰어올랐다가 화면 아래로 쏙 숨고 → 출구 자리에서 다시 '뾱'
    const EXIT_MS = 650;
    let exitJ = null, exitStart = 0;
    function leave() {
      setPush(0); gesture = null; v = 0; jump = null;
      // 지금 보이는 조캐(푸터 안 조캐, 또는 뛰어드는 중인 빼꼼 조캐)의 화면 위치
      const fromEl = el.style.opacity === '1' && mode !== 'hidden';
      const from = fromEl ? el.getBoundingClientRect() : peek.classList.contains('jumping') && !peek.classList.contains('gone') ? peekPop.getBoundingClientRect() : null;
      el.style.opacity = 0; lightTeam(null);
      if (!from || reduce.matches) { mode = 'hidden'; resetPeek(); return; }

      // 숨을 자리 = 빼꼼 조캐의 원래 자리에서 그림이 화면 아래로 다 내려간 곳 (잠깐 CSS 자리를 재 봄)
      const css = peek.style.cssText, cls = peek.className;
      peek.className = 'jocae-peek snap'; peek.style.cssText = '';
      const rb = peek.getBoundingClientRect();
      peek.className = cls; peek.style.cssText = css;
      peek.classList.add('jumping', 'front', 'snap'); peek.classList.remove('gone', 'surprised');

      const h0 = from.height, foot0 = from.top + h0 * GROUND / H, cx0 = from.left + from.width / 2;
      const h1 = rb.height, foot1 = rb.top + h1 * 1.05 + h1 * GROUND / H, cx1 = rb.left + rb.width / 2;
      // 포물선: 키의 0.6배쯤 폴짝 올랐다가 화면 아래로 떨어짐
      const D = foot1 - foot0, K = h0 * 0.6;
      const b = -2 * K - 2 * Math.sqrt(K * K + Math.max(0, D) * K), a = D - b;
      exitJ = { h0, foot0, cx0, h1, cx1, a, b };
      mode = 'exit'; exitStart = performance.now();
      peekShow(CELEBRATE);
      placePeek(cx0, foot0, h0);
    }
    const busy = () => mode === 'exit';

    // 빼꼼 조캐의 지금 모습(화면 좌표)에서 출발 → 푸터 안 걷는 자리(바로 아래쪽)로 도착
    function startJump() {
      const r = peekPop.getBoundingClientRect(), fr = footer.getBoundingClientRect();
      const h0 = r.height, foot0 = r.top + h0 * GROUND / H, cx0 = r.left + r.width / 2;
      const landX = clamp(cx0 - fr.left, minX(), maxX());
      const to = stageRect(landX);
      // 포물선: 정점에서 발이 푸터 윗변보다 키의 절반쯤 위 → 거기서 푸터 안으로 떨어짐
      // y(u) = foot0 + b·u + a·u², 끝값 = 도착 발 위치, 최솟값(정점) = top
      const D = (fr.top + to.foot) - foot0, K = Math.max(8, foot0 - (fr.top - h0 * 0.5));
      const b = -2 * K - 2 * Math.sqrt(K * K + Math.max(0, D) * K), a = D - b;
      peekShow(IDLE_POSE);
      peek.classList.add('jumping');
      return { h0, foot0, cx0, landX, a, b };
    }
    function placePeek(cx, footY, h) {
      const w = wOf(h);
      peek.style.width = w + 'px'; peek.style.height = h + 'px';
      peek.style.transform = `translate3d(${cx - w / 2}px, ${footY - h * GROUND / H}px, 0)`;
    }

    let pushNow = -1;
    function setPush(k) {
      k = Math.round(k * 1000) / 1000;
      if (k === pushNow) return;
      pushNow = k; cols.style.setProperty('--push', k);
    }

    function tick(now, dt) {
      if (!box) measure();
      if (mode === 'hidden') {           // 끝까지 열리기 전엔 일반 푸터
        el.style.opacity = 0; setPush(0); lightTeam(null);
        return;
      }

      if (mode === 'exit') {
        // 푸터가 내려가는 동안: 폴짝 뛰어올랐다가 화면 아래로 쏙 → 다 숨으면 출구 자리에서 다시 '뾱'
        const J = exitJ, u = clamp((now - exitStart) / EXIT_MS, 0, 1);
        const h = J.h0 + (J.h1 - J.h0) * ease(u);
        const cx = J.cx0 + (J.cx1 - J.cx0) * ease(u);
        peekShow(u < 0.45 ? CELEBRATE : WELCOME);
        peekTilt.style.transform = `scaleX(-1) rotate(${Math.sin(Math.PI * u) * 8}deg)`;
        placePeek(cx, J.foot0 + J.b * u + J.a * u * u, h);
        if (u >= 1) { mode = 'hidden'; exitJ = null; resetPeek(true); }
        return;
      }

      if (mode === 'enter') {
        // 빼꼼 조캐가 푸터와 같이 다 올라옴 → 웅크림 → 뿅 뛰어올라 푸터 안 걷는 자리에 착지
        const t = now - enterStart;
        flipEl.style.transform = 'scaleX(-1)';
        setPush(ease(clamp((t - RIDE) / (CROUCH + JUMP), 0, 1)));   // 메뉴가 원래처럼 왼쪽 위로 비켜 줌

        if (t < RIDE) return;   // 푸터가 올라오는 동안은 CSS 가 빼꼼 조캐를 푸터 윗변에 붙여 둠
        if (!jump) jump = startJump();
        const fr = footer.getBoundingClientRect();
        const to = stageRect(jump.landX);
        const toCx = fr.left + to.cx, toFoot = fr.top + to.foot;

        if (t < RIDE + CROUCH) {
          // 뛰기 전 웅크림
          const c = Math.sin(clamp((t - RIDE) / CROUCH, 0, 1) * Math.PI / 2);
          peekTilt.style.transform = `scaleX(-1) scale(${1 + c * 0.05}, ${1 - c * 0.09})`;
          placePeek(jump.cx0, jump.foot0, jump.h0);
          return;
        }

        if (t < RIDE + CROUCH + JUMP) {
          const u = (t - RIDE - CROUCH) / JUMP;          // 0 → 1
          const hNow = jump.h0 + (to.h - jump.h0) * ease(u);
          const cx = jump.cx0 + (toCx - jump.cx0) * ease(u);
          // 포물선 + 푸터가 그새 조금 움직였으면 끝으로 갈수록 실제 도착점에 맞춤
          const plan = jump.foot0 + jump.b * u + jump.a * u * u;
          const footY = plan + (toFoot - (jump.foot0 + jump.a + jump.b)) * u * u;
          if (footY < fr.top) peek.classList.add('front');   // 발이 푸터 윗변을 넘으면 푸터 앞으로
          peekShow(u < 0.48 ? CELEBRATE : WELCOME);
          const stretch = u < 0.25 ? 1 + (0.25 - u) * 0.3 : 1;
          peekTilt.style.transform = `scaleX(-1) rotate(${Math.sin(Math.PI * u) * -8}deg) scale(${2 - stretch}, ${stretch})`;
          placePeek(cx, footY, hNow);
          return;
        }

        // 착지부터는 푸터 안의 조캐로 바통 터치(같은 자리·같은 크기)
        peek.classList.add('gone');
        // 착지: 살짝 눌렸다가 탄력 있게 펴짐
        const l = clamp((t - RIDE - CROUCH - JUMP) / LAND, 0, 1);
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
    return { tick, enter, leave, busy };
  })();

  /* ---- 루프: 푸터가 열려 있거나 조캐가 움직이는 동안만 ---- */
  let raf = 0, last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    jocae.tick(now, dt);
    raf = open || jocae.busy() ? requestAnimationFrame(frame) : 0;   // 닫힌 뒤에도 숨으러 뛰어가는 동안은 계속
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
      if (jocae.busy()) { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
      else { cancelAnimationFrame(raf); raf = 0; }
    }
  }
  window.FooterJocae = { setOpen };
}());
