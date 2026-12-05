/* =========================================================
   3D 룸 로딩 화면 (공용: room15.html · room46.html 이 같이 씀)
   사용법 (페이지 쪽):
     <link rel="stylesheet" href="room-loading.css">   ← <head> 안
     <div id="load"></div><script src="room-loading.js"></script>   ← <body> 맨 앞쪽 (모델 불러오기 전에)
     모델 코드에서: RoomLoader.set(0~1 또는 null) · RoomLoader.finish() · RoomLoader.fail('문구')
   - % 는 실제 로딩만 (뒤로 안 감). 로고는 선으로 그려지고, 로딩이 길면 역순으로 지웠다가 다시 그림
   - 문구 12개 1.8초 순환(랜덤 시작) → 100% 에서 '완성!'
   - 조캐: 푸터 조캐 그림(assets/images/common/jocae)을 선만 #0C3494 로 바꿔 씀. 커서 따라 걷기, 100% 에서 만세
   - 확인용 주소: ?loading=hold&p=60 (그 % 에서 멈춤) · ?loading=slow (12초 느린 로딩 흉내)
   ========================================================= */
(function () {
  'use strict';
  // 자리(#load)가 없으면 만들고, 로딩 화면 내용을 채움
  var root = document.getElementById('load');
  if (!root) { root = document.createElement('div'); root.id = 'load'; (document.body || document.documentElement).appendChild(root); }
  var MARKUP = `<div class="ld">
  <p class="ld-p" aria-hidden="true">0%</p>
  <svg class="ld-logo" viewBox="0 0 1162 466" aria-hidden="true">
    <defs>
      <!-- 로고 모양: assets/images/common/footer-logo.svg 와 같은 패스 -->
      <path id="ldE" pathLength="1" d="M23.2402 233C23.2402 347.555 256.989 442.7 581.081 442.7C905.175 442.7 1138.76 347.555 1138.76 233C1138.76 118.445 905.011 23.2998 581.081 23.2998C257.16 23.2998 23.2402 118.445 23.2402 233Z"/>
      <path id="ldT" pathLength="1" d="M539.726 302.958C543.387 308.165 547.383 313.058 552.056 317.462H426.305C426.305 312.569 421.483 302.631 416.151 294.803C410.819 286.985 382.011 244.113 382.011 244.113V302.958C382.011 307.838 382.011 312.569 384.509 317.462H279.755C282.253 312.569 282.253 307.838 282.253 302.958V163.113C282.253 158.22 282.253 153.489 279.755 148.609H384.509C382.011 153.489 382.011 158.22 382.011 163.113V224.23C382.011 224.23 415.489 181.533 423.145 171.585C428.978 164.093 436.137 153.492 436.137 148.612H545.388C537.893 153.492 529.572 162.301 522.742 170.443C516.745 177.62 482.769 218.208 482.769 218.208C482.769 218.208 533.071 293.337 539.73 302.961L539.726 302.958ZM572.704 163.113V302.958C572.704 307.838 572.704 312.569 570.206 317.462H772.394V270.526C767.398 272.959 762.562 272.959 757.566 272.959H672.462V250.802H754.232V215.269H672.462V192.937H757.566C762.562 192.937 767.398 192.937 772.394 195.222V148.447H570.206C572.704 153.492 572.704 158.22 572.704 163.113ZM1052.52 302.958C1054.19 308.33 1057.01 313.223 1060.69 317.462H951.097C951.597 312.569 949.761 307.838 947.763 302.958C947.763 302.958 946.1 299.042 943.767 293.334L942.766 290.887H879.647L878.646 293.496C878.646 293.496 876.81 298.227 875.147 303.12C873.485 308 871.648 312.731 872.313 317.624H785.883C789.382 313.385 792.042 308.492 793.704 303.12L845.507 163.275C847.33 158.382 849.167 153.65 848.505 148.77H994.556C993.232 153.65 995.892 158.382 997.729 163.275C1002.05 173.863 1048.86 293.499 1052.52 302.958ZM928.938 255.193L913.622 216.085C912.286 212.496 911.124 208.745 910.288 204.995C909.626 208.745 908.626 212.496 907.289 216.085C906.789 217.716 900.295 234.828 892.8 255.193H928.938ZM230.124 148.609H116.203C118.701 153.489 118.701 158.22 118.701 163.113V302.958C118.701 307.838 118.701 312.569 116.203 317.462H230.124C227.626 312.569 227.626 307.838 227.626 302.958V163.113C227.626 158.22 227.626 153.489 230.124 148.609ZM1017.54 161.97C1017.04 150.075 1026.53 140.127 1038.7 139.8H1040.2C1052.52 139.638 1062.67 149.097 1062.85 161.155V161.97C1063.17 174.19 1053.35 184.468 1040.7 184.792C1028.21 185.118 1017.71 175.494 1017.38 163.11C1017.54 162.783 1017.54 162.294 1017.54 161.967L1017.54 161.97ZM1022.04 161.97C1022.04 171.744 1030.21 179.737 1040.2 179.737C1050.19 179.737 1058.35 171.744 1058.35 161.97C1058.35 152.184 1050.19 144.204 1040.2 144.204C1030.53 143.877 1022.38 151.217 1022.04 160.666V161.97ZM1035.7 175.171H1031.71V148.447H1041.86C1046.7 148.609 1050.36 152.35 1050.36 157.081C1050.36 160.343 1048.52 163.278 1045.52 164.909L1051.35 175.174H1046.86L1041.53 165.724H1035.7V175.171ZM1035.7 161.97H1041.2C1043.86 162.132 1046.2 160.178 1046.2 157.566C1046.2 154.958 1044.36 152.673 1041.7 152.673H1035.7V161.97Z"/>
    </defs>
    <!-- 인트로 설계도처럼 선이 그려짐: 바깥 타원 → 안쪽 타원 → 글자 순서 (진행률에 맞춰) -->
    <path class="ld-guide" d="M0 233H1162M581 0V466"/>
    <ellipse class="ld-line" data-from="0" data-to=".4" cx="581" cy="233" rx="572" ry="222" pathLength="1"/>
    <use class="ld-line" data-from=".12" data-to=".55" href="#ldE"/>
    <g class="ld-text" data-from=".35" data-to="1"></g><!-- 글자: 스크립트가 #ldT 를 글자 획별로 나눠 왼쪽부터 차례로 그림 -->
    <circle class="ld-tip" r="9" cx="-99" cy="-99"/>
  </svg>
  <div class="ld-msg" aria-hidden="true"></div>
  <p class="ld-sr" role="alert" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></p>
</div>`;
  root.className = 'rl'; root.innerHTML = MARKUP; root.removeAttribute('style');
  root.setAttribute('role', 'progressbar'); root.setAttribute('aria-label', '3D 룸을 불러오는 중'); root.setAttribute('aria-valuemin', '0'); root.setAttribute('aria-valuemax', '100'); root.setAttribute('aria-valuenow', '0');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MSGS = [
    '- 급하게 청소하는 중...',
    '- 소파 위 쿠션을 정리하는 중...',
    '- 따뜻한 조명을 켜는 중...',
    '- 혹시 몰라 의자를 하나 더 놓는 중...',
    '- 설명서를 거꾸로 보고 있었네요...',
    '- 이번엔 설명서대로 조립하는 중...',
    '- 남는 나사는 모른 척하는 중...',
    '- 가구를 하나씩 조립하는 중...',
    '- 마지막 나사를 조이는 중...',
    '- 삐뚤어진 선반을 바로잡는 중...',
    '- 러그의 주름을 펴는 중...',
    '- 열심히 집을 꾸미는 중...'
  ];
  var SCRIPT_SRC = document.currentScript && document.currentScript.src;

  // 1순위: 따로 도는 일꾼(Web Worker, room-loading-worker.js)이 그림판에 그림 → 3D 를 준비하느라 페이지가 멈춰도 로딩 화면은 안 끊김
  // 일꾼을 못 쓰는 브라우저(또는 주소에 ?loading=dom)면 아래 기존 방식(startDom)으로 그림. 겉모습·움직임은 둘이 같음
  if (!tryWorker()) startDom();

  /* ================= 기존 방식: 페이지에서 직접 그림 (일꾼을 못 쓸 때) ================= */
  function startDom() {
  var MSG_MS = 1800, MIN_MS = 2500, DRAW_SEC = 3.2, DONE_HOLD = 1000, FADE_MS = 750;
  var pctEl = root.querySelector('.ld-p'), box = root.querySelector('.ld-msg'), sr = root.querySelector('.ld-sr');
  var t0 = performance.now(), shown = 0, goal = 0, lastP = -1, finished = false, completed = false, failed = false, raf = 0, last = t0;

  /* ---------- 문구 순환 ---------- */
  var idx; do { idx = Math.floor(Math.random() * MSGS.length); } while (idx === 5);   // '이번엔 설명서대로'는 '거꾸로' 다음에만 나오게
  var cur = document.createElement('span'); cur.textContent = MSGS[idx]; box.appendChild(cur);
  function swap(text, cls) {
    var nx = document.createElement('span'); nx.textContent = text;
    if (reduce) { box.textContent = ''; if (cls) nx.className = cls; box.appendChild(nx); cur = nx; return; }
    nx.className = 'in' + (cls ? ' ' + cls : ''); box.appendChild(nx); nx.getBoundingClientRect();
    nx.className = cls || '';
    var old = cur; old.className += ' out'; setTimeout(function () { old.remove(); }, 500); cur = nx;
  }
  var msgTimer = setInterval(function () { idx = (idx + 1) % MSGS.length; swap(MSGS[idx]); }, MSG_MS);

  /* ---------- 조캐 ---------- */
  var jocae = (function () {
    var SRC = '../../../assets/images/common/jocae/', W = 512, H = 560, GROUND = 522;
    var IDLE = '05-hands-on-hips', PRESENT = '09-present-right', WELCOME = '11-welcome';
    var WALK = ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'walk-7', 'walk-8'];
    var CYCLE_UNITS = 250, SHEET_SCALE = 463 / 416;
    var GESTURES = {
      point: [[PRESENT, 140], ['13-point-up', 900], [PRESENT, 140]],
      bow: [['07-bow', 900]],
      cheer: [[WELCOME, 150], ['10-celebrate', 900], [WELCOME, 175]],
      thinking: [['02-thinking', 1300]],
      welcome: [[WELCOME, 1000]]
    };
    var POSES = [IDLE, WELCOME, '10-celebrate', '02-thinking'].concat(WALK);
    Object.keys(GESTURES).forEach(function (k) { GESTURES[k].forEach(function (f) { if (POSES.indexOf(f[0]) < 0) POSES.push(f[0]); }); });

    var el = document.createElement('div'); el.className = 'ld-jocae'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="jf"><div class="jb">' + POSES.map(function (p) { return '<img alt="" data-pose="' + p + '" draggable="false">'; }).join('') + '</div></div>';
    root.appendChild(el);
    var flipEl = el.firstChild, bodyEl = flipEl.firstChild, imgs = {};
    [].forEach.call(bodyEl.children, function (i) { imgs[i.dataset.pose] = i; });
    // 로딩 화면용 색: 면은 비우고 선만 #0C3494 (원본 SVG 는 푸터용이라 그대로 두고, 불러와서 색만 바꿔 씀)
    //  - 걷기 그림: 파란 몸통 면(#0058A3) 삭제, 흰 선 → #0C3494  /  포즈 그림: 원래 흰 선만 있음 → #0C3494
    var LINE = '#0C3494';
    el.style.visibility = 'hidden';
    Promise.all(POSES.map(function (p) {
      return fetch(SRC + p + '.svg').then(function (r) { return r.text(); }).then(function (s) {
        s = s.replace(/<path[^>]*fill="#0058A3"[^>]*\/>/gi, '').replace(/#FFFFFF/gi, LINE);
        imgs[p].src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
      });
    })).catch(function () {}).then(function () { el.style.visibility = ''; });

    var shownPose = null;
    function show(p, fade) {
      if (p === shownPose) return;
      var nx = imgs[p], pv = shownPose && imgs[shownPose];
      nx.style.transition = 'none'; nx.classList.add('on');
      if (pv) { pv.style.transition = fade ? 'opacity .12s linear' : 'none'; pv.classList.remove('on'); }
      shownPose = p;
    }
    var ease = function (t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var rand = function (a, b) { return a + Math.random() * (b - a); };
    var wOf = function (h) { return h * W / H; };

    var fw = 0, fh = 0, size = 120, x = 0, v = 0, tx = 0;
    var facing = -1, faceFrom = -1, faceTo = -1, turnT = 1, phase = 0, moving = false;
    var gesture = null, gStart = 0, settling = false, settleTo = 0, nextIdle = 0, lastG = '', travelled = 0;
    var pointerAt = -1e9, nextWander = 0, lock = null, lockAt = 0;

    function measure() { fw = root.clientWidth; fh = root.clientHeight; size = clamp(fh * .15, 90, 150); }
    function minX() { return fw * .05 + wOf(size) * .32; }
    function maxX() { return fw * .95 - wOf(size) * .4; }
    function place(cx, footY, h) {
      var w = wOf(h);
      el.style.width = w + 'px'; el.style.height = h + 'px';
      el.style.transform = 'translate3d(' + (cx - w / 2) + 'px,' + (footY - h * GROUND / H) + 'px,0)';
    }
    function foot() { return fh - Math.max(110, fh * .19); }   // 발 위치: 화면 아래에서 19% 위 (일꾼 방식과 같게)
    function startGesture() {
      if (reduce) return;
      var pool = Object.keys(GESTURES).filter(function (n) { return n !== lastG; });
      var name = pool[Math.floor(Math.random() * pool.length)];
      lastG = name; gesture = [[IDLE, 140]].concat(GESTURES[name], [[IDLE, 200]]); gStart = performance.now();
    }
    function gesturePose(now) {
      var t = now - gStart;
      for (var i = 0; i < gesture.length; i++) { if (t < gesture[i][1]) return gesture[i][0]; t -= gesture[i][1]; }
      return null;
    }

    measure(); x = tx = clamp(fw * .64, minX(), maxX()); nextIdle = t0 + rand(1500, 3000); nextWander = t0 + 1200;
    show(reduce ? IDLE : WELCOME, false);
    addEventListener('resize', function () { measure(); x = clamp(x, minX(), maxX()); tx = clamp(tx, minX(), maxX()); });
    root.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || lock) return;
      tx = clamp(e.clientX, minX(), maxX()); pointerAt = performance.now();
      if (gesture && Math.abs(tx - x) > 24) gesture = null;
    });

    function tick(now, dt) {
      var h = size;
      if (lock) {   // 완성(만세)·실패(생각) 포즈: 제자리에서
        show(lock, true); flipEl.style.transform = 'scaleX(' + facing + ')';
        var hop = (!reduce && lock === '10-celebrate') ? Math.abs(Math.sin((now - lockAt) / 260 * Math.PI)) * h * .08 * Math.max(0, 1 - (now - lockAt) / 1200) : 0;
        bodyEl.style.transform = 'none'; place(x, foot() - hop, h); return;
      }
      if (reduce) { show(IDLE, false); place(x, foot(), h); return; }
      // 커서가 한동안 없으면 혼자 산책
      if (now - pointerAt > 3500 && now > nextWander && !moving && !settling && !gesture) { tx = rand(minX(), maxX()); nextWander = now + rand(3200, 5500); }

      var vmax = clamp(h * 1.05, 95, 150), accel = vmax * 2.6;
      var dist = tx - x, dir = Math.sign(dist);
      var wantFace = Math.abs(dist) > 6 ? dir : faceTo;
      if (wantFace !== faceTo && Math.abs(v) < 12 && turnT >= 1) { faceFrom = facing; faceTo = wantFace; turnT = 0; }
      if (turnT < 1) { turnT = Math.min(1, turnT + dt / .18); facing = faceFrom + (faceTo - faceFrom) * ease(turnT); }
      var desired = 0;
      if (gesture == null && turnT >= 1 && dir === faceTo && Math.abs(dist) > 2) desired = dir * Math.min(vmax, Math.sqrt(2 * accel * .8 * Math.abs(dist)));
      v += clamp(desired - v, -accel * dt, accel * dt);
      if (Math.abs(dist) < 1.5 && Math.abs(v) < 6) v = 0;
      var step = v * dt; x = clamp(x + step, minX(), maxX()); travelled += Math.abs(step);

      var cyclePx = CYCLE_UNITS * SHEET_SCALE * h / H, wasMoving = moving, pose, lean = 0;
      moving = Math.abs(v) > 4;
      var walkPose = function () { return WALK[Math.floor(phase * WALK.length + 1e-6) % WALK.length]; };
      if (moving) {
        gesture = null; if (!wasMoving && !settling) phase = 0; settling = false;
        phase += Math.abs(step) / cyclePx; pose = walkPose(); lean = (v / vmax) * 1.2 * faceTo; nextIdle = now + rand(3000, 5500);
      } else {
        if (wasMoving) { settling = true; settleTo = Math.ceil(phase * 2 - 1e-6) / 2; if (travelled > 60 && Math.random() < .55) setTimeout(function () { if (!moving && !lock) startGesture(); }, 520); travelled = 0; }
        if (settling) { phase = Math.min(settleTo, phase + dt / .55); pose = walkPose(); if (phase >= settleTo) { settling = false; pose = IDLE; } }
        else if (gesture) { pose = gesturePose(now); if (!pose) { gesture = null; pose = IDLE; nextIdle = now + rand(3000, 5500); } }
        else { pose = (now - t0 < 900) ? WELCOME : IDLE; if (now > nextIdle) startGesture(); }
      }
      show(pose, !moving && !settling && WALK.indexOf(pose) < 0);
      flipEl.style.transform = 'scaleX(' + facing + ')';
      bodyEl.style.transform = 'rotate(' + lean + 'deg)';
      place(x, foot(), h);
    }
    function pose(p) { lock = p; lockAt = performance.now(); v = 0; gesture = null; settling = false; }
    return { tick: tick, pose: pose };
  })();

  /* ---------- 진행률 ---------- */
  var tip = root.querySelector('.ld-tip');
  (function splitText() {   // 글자 패스를 획(서브패스)별로 나눔 → 왼쪽 글자부터, 길이에 비례한 구간을 이어서 그림
    var g = root.querySelector('.ld-text'), src = document.getElementById('ldT'), NS = 'http://www.w3.org/2000/svg';
    var from = +g.dataset.from, to = +g.dataset.to;
    // ® 는 원본이 두 줄 테두리(링·R 외곽+구멍)라 복잡해 보임 → 원본 ® 획은 빼고, 원 하나 + R 한 획(가운데 선)으로 바꿔 그림
    var REG = [
      'M1040.2 141.7A20.3 20.3 0 1 1 1040.2 182.3A20.3 20.3 0 1 1 1040.2 141.7',                                   // 원
      'M1033.7 175.2V150.5H1041.7C1045.6 150.5 1048.3 153.3 1048.3 157.2C1048.3 161.1 1045.6 163.8 1041.7 163.8H1033.7M1043.3 163.8L1049.1 175.2'   // R
    ];
    var parts = src.getAttribute('d').split(/(?=M)/).filter(function (d) { var xy = d.slice(1).trim().split(/[\s,]+/).map(parseFloat); return !(xy[0] > 1010 && xy[1] < 200); })   /* ® 영역(오른쪽 위)의 획만 뺌 */.concat(REG).map(function (d) {
      var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d.trim()); p.setAttribute('pathLength', '1'); p.setAttribute('class', 'ld-line'); g.appendChild(p);
      var b = p.getBBox(); return { p: p, x: b.x, w: b.width * b.height, len: p.getTotalLength() };
    });
    parts.sort(function (a, b) { return Math.abs(a.x - b.x) < 8 ? b.w - a.w : a.x - b.x; });   // 왼쪽부터, 같은 글자면 바깥선 먼저
    var total = parts.reduce(function (s, q) { return s + q.len; }, 0), acc = 0;
    parts.forEach(function (q) { q.p.dataset.from = (from + (to - from) * acc / total).toFixed(4); acc += q.len; q.p.dataset.to = (from + (to - from) * acc / total).toFixed(4); g.appendChild(q.p); });
  })();
  var LINES = [].map.call(root.querySelectorAll('.ld-line'), function (el) {
    var geo = el.tagName.toLowerCase() === 'use' ? document.querySelector(el.getAttribute('href')) : el;   // <use> 는 원본 패스로 길이를 잼
    return { el: el, geo: geo, len: geo.getTotalLength(), from: +el.dataset.from, to: +el.dataset.to, k: -1 };
  });
  /* 로고 그리기는 % 와 따로 움직임 (% 는 실제 로딩만, 절대 뒤로 안 감)
     그리기(DRAW_SEC) → 다 그렸는데 아직 로딩 중이면 잠깐 멈춤(LOOP_HOLD) → 역순으로 지움(ERASE_SEC) → 잠깐 쉼(LOOP_REST) → 다시 그리기 … 반복
     로딩이 끝나면: 지우던 중이어도 그 자리에서 다시 그리기로 방향을 바꾸고, 다 그려지면 완성 */
  var draw = 0, drawState = 'draw', stateAt = t0, loops = 0;
  var LOOP_HOLD = 900, ERASE_SEC = 1.8, LOOP_REST = 300;
  function stepDraw(now, dt) {
    var done = finished && shown === 1;
    if (drawState === 'draw') {
      var fast = done && loops > 0 ? 1.9 : 1;   // 반복하다가 로딩이 끝났으면 마지막 그리기는 빠르게 (오래 기다리게 하지 않게)
      draw = Math.min(1, draw + dt / DRAW_SEC * fast * Math.min(1, .35 + (now - stateAt) / 900));   // 출발은 살살
      if (draw >= 1 && !done) { drawState = 'hold'; stateAt = now; }
    } else if (drawState === 'hold') {
      if (done) drawState = 'draw';
      else if (now - stateAt > LOOP_HOLD) { drawState = 'erase'; stateAt = now; loops++; }
    } else if (drawState === 'erase') {
      if (done) { drawState = 'draw'; stateAt = now - 900; }   // 끝났으면 바로 되돌려 그림
      else { draw = Math.max(0, draw - dt / ERASE_SEC); if (draw <= 0) { drawState = 'rest'; stateAt = now; } }
    } else if (drawState === 'rest') {
      if (done || now - stateAt > LOOP_REST) { drawState = 'draw'; stateAt = now; }
    }
  }
  function render() {
    var p = Math.round(shown * 100);
    if (p !== lastP) { pctEl.textContent = p + '%'; root.setAttribute('aria-valuenow', p); lastP = p; }
    // 로고 선: 각 선이 맡은 구간(from~to) 동안 처음부터 끝까지 그려짐. 펜 끝(점)은 지금 그리는 선의 끝을 따라감
    var d = draw - Math.sin(2 * Math.PI * draw) / (2 * Math.PI) * .5;   // 처음·끝은 살짝 느리게, 가운데는 빠르게 (항상 한 방향)
    var tipAt = null;
    for (var i = 0; i < LINES.length; i++) {
      var L = LINES[i], k = Math.max(0, Math.min(1, (d - L.from) / (L.to - L.from)));
      if (k !== L.k) { L.el.style.strokeDashoffset = (1 - k).toFixed(4); L.k = k; }
      if (k > 0 && k < 1) tipAt = [L, k];
    }
    if (tipAt) { var pt = tipAt[0].geo.getPointAtLength(tipAt[0].len * tipAt[1]); tip.setAttribute('cx', pt.x.toFixed(1)); tip.setAttribute('cy', pt.y.toFixed(1)); tip.style.opacity = 1; }
    else tip.style.opacity = 0;
    root.classList.toggle('drawn', draw >= 1);
  }
  function complete() {
    completed = true; clearInterval(msgTimer);
    swap('완성!', 'win'); sr.textContent = '3D 룸 준비 완료'; jocae.pose('10-celebrate');
    setTimeout(function () {
      root.classList.add('done');
      setTimeout(function () { cancelAnimationFrame(raf); root.remove(); }, FADE_MS);
    }, DONE_HOLD);
  }
  function frame(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!failed) {
      if (finished) goal = Math.max(goal, Math.min(1, (now - t0) / MIN_MS));   // 다 받았어도 최소 2.5초에 걸쳐 100% 로
      else if (!hold && goal < .9 && shown >= goal - .01) goal = Math.min(.9, goal + .002);   // 받는 동안 멈춰 보이지 않게
      // % 속도 제한: 로딩이 빨라도 첫 그리기와 같은 속도(DRAW_SEC)보다 빨리 오르지 않음 → 숫자와 선이 같이 차오름
      if (reduce) shown = goal;
      else {
        var cap = dt / DRAW_SEC * Math.min(1, .35 + (now - t0) / 900);
        shown += Math.min((goal - shown) * Math.min(1, dt * 5), cap);
      }
      if (finished && goal >= 1 && shown > .997) shown = 1;
      if (hold) draw = shown;            // 디자인 확인용 고정: 로고도 그 % 만큼
      else if (reduce) draw = 1;         // 움직임 줄이기: 그리기·반복 없이 완성된 로고
      else stepDraw(now, dt);
      render();
      if (shown === 1 && draw >= 1 && !completed) complete();
    }
    jocae.tick(now, dt);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  // 디자인 확인용: 주소 뒤에 ?loading=hold 를 붙이면 45%에서 멈춰 있음 (?loading=hold&p=70 처럼 % 지정 가능)
  var hold = /[?&]loading=hold\b/.test(location.search);
  if (hold) { var hp = /[?&]p=(\d+)/.exec(location.search); goal = shown = Math.min(99, hp ? +hp[1] : 45) / 100; }

  // 확인용: ?loading=slow 면 모델을 다 받아도 12초까지는 로딩 중인 척 (느린 인터넷에서 로고가 풀렸다 다시 그려지는 모습 확인)
  var slowMs = /[?&]loading=slow\b/.test(location.search) ? 12000 : 0;

  window.RoomLoader = hold ? { set: function () {}, finish: function () {}, fail: function () {} } : {
    // k: 0~1 받은 비율, null 이면 전체 크기를 모르는 경우. 압축 전송이면 받은 양이 전체보다 커질 수 있어 97%에서 멈춤
    set: function (k) { if (finished || failed) return; goal = k === null ? Math.min(.9, goal + (.9 - goal) * .04) : Math.max(goal, Math.min(.97, k)); },
    finish: function () { var w = slowMs - (performance.now() - t0); if (w > 0) setTimeout(function () { finished = true; }, w); else finished = true; },
    fail: function (msg) { failed = true; clearInterval(msgTimer); root.classList.add('fail'); pctEl.textContent = ''; swap(msg); sr.textContent = msg; jocae.pose('02-thinking'); }
  };
  }   // startDom 끝

  /* ================= 일꾼 방식: 그림판(canvas)을 일꾼에게 넘기고, 여기서는 진행 신호·커서만 전달 ================= */
  function tryWorker() {
    if (/[?&]loading=dom\b/.test(location.search)) return false;   // 확인용: ?loading=dom 이면 기존 방식
    if (/Apple/.test(navigator.vendor || '')) return false;   // 아이폰·아이패드·맥 사파리(아이폰용 크롬 포함, 모두 WebKit): 일꾼 그리기가 방 모델 읽기를 계속 막아 로딩이 끝나지 않음 → 기존 방식으로 그림 (모양·움직임 같음)
    if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap || !HTMLCanvasElement.prototype.transferControlToOffscreen) return false;
    var worker;
    try { worker = new Worker(new URL('room-loading-worker.js', SCRIPT_SRC || location.href).href); } catch (e) { return false; }
    var ld = root.querySelector('.ld'), sr = root.querySelector('.ld-sr'), svg = root.querySelector('.ld-logo'), NS = 'http://www.w3.org/2000/svg';
    var hold = /[?&]loading=hold\b/.test(location.search), hp = /[?&]p=(\d+)/.exec(location.search);
    var slowMs = /[?&]loading=slow\b/.test(location.search) ? 12000 : 0, t0 = performance.now();

    // 로고 선 정보: 일꾼은 SVG 를 못 재므로, 선마다 길이와 펜 끝 위치(일정 간격 점)를 여기서 재서 넘김
    function geo(d, from, to) {
      var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p);
      var len = p.getTotalLength(), n = Math.max(8, Math.min(400, Math.ceil(len / 8))), pts = [];
      for (var i = 0; i <= n; i++) { var q = p.getPointAtLength(len * i / n); pts.push(Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10); }
      var b = p.getBBox(); p.remove();
      return { d: d, len: len, pts: pts, from: from, to: to, x: b.x, a: b.width * b.height };
    }
    // 바깥 타원(0~40%) → 안쪽 타원(12~55%) → 글자(35~100%, 왼쪽 글자부터 획 길이만큼) — 기존 방식과 같은 순서
    var lines = [geo('M1153 233A572 222 0 1 1 9 233A572 222 0 1 1 1153 233', 0, .4), geo(document.getElementById('ldE').getAttribute('d'), .12, .55)];
    var REG = 'M1040.2 141.7A20.3 20.3 0 1 1 1040.2 182.3A20.3 20.3 0 1 1 1040.2 141.7' +   // ® 원 하나
              'M1033.7 175.2V150.5H1041.7C1045.6 150.5 1048.3 153.3 1048.3 157.2C1048.3 161.1 1045.6 163.8 1041.7 163.8H1033.7M1043.3 163.8L1049.1 175.2';   // R 한 획
    var parts = document.getElementById('ldT').getAttribute('d').split(/(?=M)/)
      .filter(function (d) { var xy = d.slice(1).trim().split(/[\s,]+/).map(parseFloat); return !(xy[0] > 1010 && xy[1] < 200); })   /* 원본 ® 획은 빼고 */
      .concat(REG.split(/(?=M)/)).map(function (d) { return geo(d.trim(), 0, 0); });
    parts.sort(function (a, b) { return Math.abs(a.x - b.x) < 8 ? b.a - a.a : a.x - b.x; });
    var total = parts.reduce(function (s, q) { return s + q.len; }, 0), acc = 0;
    parts.forEach(function (q) { q.from = .35 + .65 * acc / total; acc += q.len; q.to = .35 + .65 * acc / total; });
    lines = lines.concat(parts).map(function (l) { return { d: l.d, len: l.len, pts: l.pts, from: l.from, to: l.to }; });

    var canvas = document.createElement('canvas'); canvas.className = 'rl-cv'; canvas.setAttribute('aria-hidden', 'true');
    ld.style.display = 'none'; root.appendChild(sr); root.appendChild(canvas);
    var off = canvas.transferControlToOffscreen();
    var ready = false, fell = false, lastK, finishedF = false, failMsg = null;
    function fallback() {   // 일꾼 파일을 못 불러오면 기존 방식으로 이어서
      if (fell || ready) return; fell = true;
      try { worker.terminate(); } catch (e) {}
      canvas.remove(); ld.style.display = ''; startDom();
      if (lastK !== undefined) RoomLoader.set(lastK);
      if (failMsg) RoomLoader.fail(failMsg); else if (finishedF) RoomLoader.finish();
    }
    worker.onerror = function (e) { if (!ready) { if (e.preventDefault) e.preventDefault(); fallback(); } };
    worker.onmessage = function (e) {
      var m = e.data;
      if (m.type === 'ready') ready = true;
      else if (m.type === 'pct') root.setAttribute('aria-valuenow', m.p);
      else if (m.type === 'complete') sr.textContent = '3D 룸 준비 완료';
      else if (m.type === 'done') { root.classList.add('done'); setTimeout(function () { worker.terminate(); root.remove(); }, 750); }
      else if (m.type === 'stats') window.__rlStats = m.gaps;
    };
    function dims() { return { w: root.clientWidth || innerWidth, h: root.clientHeight || innerHeight, dpr: Math.min(window.devicePixelRatio || 1, 2) }; }
    var d0 = dims();
    worker.postMessage({ type: 'init', canvas: off, w: d0.w, h: d0.h, dpr: d0.dpr, lines: lines, msgs: MSGS, reduce: reduce, hold: hold, holdP: Math.min(99, hp ? +hp[1] : 45) / 100 }, [off]);
    addEventListener('resize', function () { if (!fell) { var d = dims(); worker.postMessage({ type: 'size', w: d.w, h: d.h, dpr: d.dpr }); } });
    root.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch' && !fell) worker.postMessage({ type: 'ptr', x: e.clientX }); });
    window.RoomLoaderStats = function () { worker.postMessage({ type: 'stats' }); };   // 확인용: 일꾼 프레임이 길게 끊긴 순간 → window.__rlStats

    // 조캐 그림: 선만 #0C3494 로 바꿔 한 장씩 그림으로 만든 뒤 일꾼에게 넘김 (원본 SVG 는 푸터용이라 그대로)
    var JSRC = '../../../assets/images/common/jocae/';
    var POSES = ['05-hands-on-hips', '11-welcome', '10-celebrate', '02-thinking', 'walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'walk-7', 'walk-8', '09-present-right', '13-point-up', '07-bow'];
    Promise.all(POSES.map(function (p) {
      return fetch(JSRC + p + '.svg').then(function (r) { return r.text(); }).then(function (s) {
        s = s.replace(/<path[^>]*fill="#0058A3"[^>]*\/>/gi, '').replace(/#FFFFFF/gi, '#0C3494');
        return new Promise(function (res, rej) {
          var im = new Image();
          im.onload = function () { var c = document.createElement('canvas'); c.width = 512; c.height = 560; c.getContext('2d').drawImage(im, 0, 0, 512, 560); createImageBitmap(c).then(function (b) { res([p, b]); }, rej); };
          im.onerror = rej; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
        });
      });
    })).then(function (arr) {
      if (fell) return;
      var o = {}, tr = []; arr.forEach(function (x) { o[x[0]] = x[1]; tr.push(x[1]); });
      worker.postMessage({ type: 'jocae', bitmaps: o }, tr);
    }).catch(function () {});

    window.RoomLoader = hold ? { set: function () {}, finish: function () {}, fail: function () {} } : {
      set: function (k) { lastK = k; if (!fell) worker.postMessage({ type: 'set', k: k }); },
      finish: function () { var go = function () { finishedF = true; if (!fell) worker.postMessage({ type: 'finish' }); }; var w = slowMs - (performance.now() - t0); if (w > 0) setTimeout(go, w); else go(); },
      fail: function (msg) { failMsg = msg; root.classList.add('fail'); sr.textContent = msg; if (!fell) worker.postMessage({ type: 'fail', msg: msg }); }
    };
    return true;
  }
}());
