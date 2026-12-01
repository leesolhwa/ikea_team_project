/* =========================================================
   조캐 가이드 (src/core/jocae-guide.js)
   메인(Room Atlas) 방에 도착할 때마다:
   ① 미니맵 체크포인트가 푱 → ② 조캐가 구조물 뒤에서 빼꼼 → ③ 걸어 나와 두 줄 자막(인사 + 방 설명)
   → 스크롤하면 ④ 조캐가 다음 방 쪽으로 먼저 뛰어가고 0.75초 뒤 실제로 방 이동
   - 끄려면 index.html 의 jocae-guide 두 줄(CSS, JS)만 지우면 됨
   - 위치는 전부 장면의 3D 좌표(미터)로 저장 → 매 프레임 메인 카메라로 화면에 투영(AtlasView.project)
     그래서 화면 크기·비율·마우스 시차가 달라도 조캐가 가구에 붙어 있음
   - 조캐 키 HM(미터)도 장면 기준이라 멀리 있으면 작아지고 가까우면 커짐
   - 방별 설정 ROOMS: 숨는 구조물(가림 다각형 꼭짓점)·숨은 자리·빼꼼 자리·나오는 길·설 자리·나가는 길 [x, y(높이), z]
   ========================================================= */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var IMG = './assets/images/common/jocae-guide/';
  var DESC = {"about": "이케아의 브랜드/경영철학에 대한 소개입니다.", "ikea-ps": "이케아 시즌/컬렉션을 소개합니다.", "3d-room": "이케아 제품을 3D Room을 통해 실제로 둘러볼 수 있습니다.", "store-family": "이케아 매장 안내와 패밀리 멤버십에 대한 안내입니다.", "restaurant": "이케아에서 판매하는 요리를 소개합니다."};
  var ROOMS = {"about": {"l1": "Hej! 우리 집에 온 걸 환영해요", "face": 1, "side": 1, "fast": 0, "hide": [7.394, 0, 10.656], "peek": [7.622, -0.0, 10.576], "out": [[7.623, 0, 10.57], [7.818, 0, 10.558], [7.463, 0, 12.042], [6.1, -0.0, 13.052]], "exit": [[6.102, 0, 13.05], [7.448, 0, 12.178], [8.171, 0, 10.677], [8.965, 0, 9.011]], "occ": [[6.939, 0.699, 10.865], [7.347, 0.667, 10.753], [7.551, 0.537, 10.713], [7.534, -0.381, 10.842], [7.023, -0.342, 10.982], [6.937, -0.042, 10.965]], "hopLast": 0.0, "hopFirstExit": 0.0}, "ikea-ps": {"l1": "여기는 쇼룸이에요, 천천히 둘러봐요", "face": -1, "side": 1, "fast": 1, "hide": [5.502, 0, -1.547], "peek": [5.115, 0, -1.06], "out": [[5.114, 0, -1.061], [6.175, 0, 0.366], [7.361, 0, 1.379], [7.313, 0.36, 2.266]], "exit": [[7.313, 0.36, 2.266], [7.507, 0, 1.411], [7.985, 0, -0.29]], "occ": [[5.316, 0.559, -0.95], [9.051, -0.022, -5.294], [9.049, -0.553, -5.274], [5.323, -0.026, -0.939]], "hopLast": 0.38, "hopFirstExit": 0.217}, "3d-room": {"l1": "여기는 제 침실이에요", "face": 1, "side": 1, "fast": 0, "hide": [19.876, 0, 1.156], "peek": [20.272, 0, 1.413], "out": [[20.273, 0, 1.411], [17.973, 0, 3.461], [17.59, 0, 4.07], [16.87, 0.52, 3.113]], "exit": [[16.871, 0.52, 3.112], [17.745, 0, 4.164], [19.359, 0, 4.14]], "occ": [[18.814, 3.383, 0.501], [20.011, 3.628, 1.32], [19.881, -1.126, 1.563], [18.666, -1.138, 0.714]], "hopLast": 0.38, "hopFirstExit": 0.245}, "store-family": {"l1": "여기는 패밀리 라운지예요", "face": 1, "side": 1, "fast": 0, "hide": [23.254, 0, 10.563], "peek": [23.573, 0, 10.473], "out": [[23.574, 0, 10.472], [23.802, 0, 10.943]], "exit": [[23.802, 0, 10.942], [24.993, 0, 10.787], [25.58, 0, 10.478]], "occ": [[22.613, 0.166, 10.859], [22.955, 0.313, 10.745], [23.52, 0.221, 10.601], [23.547, -0.642, 10.706], [22.757, -0.649, 10.925], [22.647, -0.56, 10.944]], "hopLast": 0.0, "hopFirstExit": 0.0}, "restaurant": {"l1": "배고프죠? 여기는 키친이에요", "face": 1, "side": 1, "fast": 0, "hide": [20.347, 0, 2.859], "peek": [20.508, 0, 2.843], "out": [[20.509, 0, 2.843], [20.84, 0, 3.232], [21.094, -0.0, 3.587]], "exit": [[21.094, 0, 3.587], [21.963, 0, 4.196]], "occ": [[20.338, 0.616, 2.862], [20.485, 0.616, 2.842], [20.509, -0.032, 2.96], [20.373, -0.03, 2.978]], "hopLast": 0.0, "hopFirstExit": 0.0}};
  var HM = 0.25;   // 조캐 키(미터). 크기를 바꾸려면 이 값만
  var TITLE_TO_ID = {'about':'about','collection':'ikea-ps','ikea collection':'ikea-ps','3d room':'3d-room','location & family':'store-family','restaurant':'restaurant'};
  var SC_EXIT = .75;                 // 스크롤 후 실제 방 이동까지 기다리는 시간(조캐가 먼저 뛰어감)

  var root = document.createElement('div');
  root.id = 'jocae';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="jc-occ"><div class="jc-fig"><div class="jc-walk"></div><div class="jc-pose"></div></div></div>' +
    '<div class="jc-sub"><b></b><span></span><i></i></div><div class="jc-cp"></div>';
  var live = document.createElement('p');      // 화면 읽기 프로그램용 (자막 내용을 한 번에 읽어 줌)
  live.className = 'jc-sr'; live.setAttribute('aria-live', 'polite');
  function $(s) { return root.querySelector(s); }
  var occ, fig, walk, pose, sub, cp;

  function cl(x) { return Math.max(0, Math.min(1, x)); }
  function seg(t, a, b) { return cl((t - a) / (b - a)); }
  function eo(x) { return 1 - Math.pow(1 - x, 3); }
  function eio(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function L(a, b, t) { return a + (b - a) * t; }
  function proj(p) { return window.AtlasView && AtlasView.project(p[0], p[1], p[2]); }
  function along(P, k) {   // 3D 길 위의 점 + 화면에서 왼쪽/오른쪽 어디로 가는지
    var Ls = [], tot = 0, i;
    for (i = 1; i < P.length; i++) { var d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); Ls.push(d); tot += d; }
    var r = k * tot;
    for (i = 0; i < Ls.length; i++) {
      if (r <= Ls[i] || i === Ls.length - 1) {
        var q = Ls[i] ? Math.min(1, r / Ls[i]) : 1, a = P[i], b = P[i + 1];
        var pa = proj(a), pb = proj(b);
        return [[L(a[0], b[0], q), L(a[1], b[1], q), L(a[2], b[2], q)], pa && pb && pb[0] < pa[0] ? -1 : 1, i, q, Ls.length];
      }
      r -= Ls[i];
    }
  }

  var room = null, t0 = 0, exitAt = null, raf = 0, passing = false;

  function frame(now) {
    raf = 0;
    if (!room) return;
    var C = ROOMS[room], T = (now - t0) / 1000, SC = exitAt == null ? 1e9 : exitAt;
    // ① 체크포인트 푱
    var pin = document.querySelector('#minimap .checkpoint.active .pin');
    var q1 = seg(T, 0, .55);
    if (pin && q1 < 1) {
      var pr = pin.getBoundingClientRect(), b = Math.sin(Math.PI * Math.min(1, q1 * 1.4)) * (1 - q1 * .3);
      cp.style.left = (pr.left + pr.width / 2) + 'px'; cp.style.top = (pr.top + pr.height / 2) + 'px'; cp.style.opacity = q1 > 0 ? 1 : 0;
      cp.style.setProperty('--s', 1 + b * 1.4); cp.style.setProperty('--r', eo(q1) * 3.2); cp.style.setProperty('--ra', 1 - q1);
    } else cp.style.opacity = 0;
    var t = T - .45;
    if (t < 0) { fig.style.opacity = 0; sub.style.opacity = 0; raf = requestAnimationFrame(frame); return; }
    var w3, mode = 'walk', fr = 0, tilt = 0, flip = C.face, hopM = 0, op = 1, r2, bob = 0;
    if (t < .9) { var a = eo(seg(t, 0, .35)); w3 = [L(C.hide[0], C.peek[0], a), L(C.hide[1], C.peek[1], a), L(C.hide[2], C.peek[2], a)]; tilt = (-10 * a + Math.sin(seg(t, .35, .9) * Math.PI * 2) * 5 * a) * C.face; }
    else if (t < 2.1) {
      r2 = along(C.out, eio(seg(t, .9, 2.1))); w3 = r2[0]; flip = r2[1];
      fr = Math.floor(t * (C.fast ? 26 : 18)) % 8; bob = Math.abs(Math.sin(t * Math.PI * (C.fast ? 12 : 9)));
      if (C.hopLast && r2[2] === r2[4] - 1) { hopM = Math.sin(r2[3] * Math.PI) * C.hopLast; fr = 3; }
    } else if (t < SC) { mode = 'pose'; w3 = C.out[C.out.length - 1]; bob = t < 2.3 ? Math.sin(seg(t, 2.1, 2.3) * Math.PI) * 1.2 : 0; }
    else {
      var k = seg(t, SC + .1, SC + .7); r2 = along(C.exit, k * k * (3 - 2 * k)); w3 = r2[0]; flip = r2[1];
      fr = Math.floor(t * 22) % 8; bob = Math.abs(Math.sin(t * Math.PI * 11)); op = 1 - seg(t, SC + .55, SC + .72);
      if (C.hopFirstExit && r2[2] === 0) hopM = Math.sin(r2[3] * Math.PI) * C.hopFirstExit;
    }
    var P = proj(w3);
    if (!P) { fig.style.opacity = 0; sub.style.opacity = 0; raf = requestAnimationFrame(frame); return; }
    var ppm = P[3] / P[2];                      // 그 자리에서 1m = ppm px
    var h = HM * ppm, px = P[0], py = P[1] - hopM * ppm - bob * h * .08;
    var isW = mode === 'walk', w = isW ? h * 420 / 460 : h * 1.18 * 710 / 984, H = isW ? h : h * 1.18;
    // 구조물 뒤에 있을 때(빼꼼~막 나올 때)만 가림 — 가림 다각형도 3D 꼭짓점을 매번 투영
    var poly = t < 1.5 ? C.occ.map(proj) : null;
    occ.style.clipPath = poly && poly.every(Boolean) ? "path(evenodd,'M0 0H" + innerWidth + 'V' + innerHeight + 'H0Z M' + poly.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' L') + " Z')" : 'none';
    fig.style.width = w + 'px'; fig.style.height = H + 'px'; fig.style.left = (px - w / 2) + 'px'; fig.style.top = (py - H) + 'px'; fig.style.opacity = op;
    walk.style.display = isW ? '' : 'none'; pose.style.display = isW ? 'none' : '';
    walk.style.backgroundPosition = (fr * 100 / 7) + '% 0';
    fig.style.transform = 'scaleX(' + (isW ? flip : (C.side > 0 ? -1 : 1)) + ') rotate(' + tilt + 'deg)';
    // ③ 조캐 옆 두 줄 자막 (설명은 타자 치듯)
    var kk = mode === 'pose' ? eo(seg(t, 2.25, 2.5)) : 0, tt = t - 2.3, TX = DESC[room];
    sub.querySelector('b').textContent = C.l1;
    var n = Math.floor(TX.length * seg(tt, 0, 1.1));
    sub.querySelector('span').textContent = TX.slice(0, n);
    sub.querySelector('i').style.opacity = n < TX.length || Math.floor(tt * 2.2) % 2 ? 1 : 0;
    sub.style.opacity = kk; sub.style.textAlign = C.side > 0 ? 'left' : 'right';
    var sw = sub.offsetWidth;
    sub.style.left = (C.side > 0 ? px + w / 2 + 14 : px - w / 2 - 14 - sw) + 'px'; sub.style.top = (py - H + H * .02) + 'px';
    sub.style.transform = 'translateX(' + ((1 - kk) * -8 * C.side) + 'px)';
    if (exitAt != null && t > SC + .8) { hide(); return; }
    raf = requestAnimationFrame(frame);
  }
  function hide() { room = null; exitAt = null; root.classList.remove('on'); document.documentElement.classList.remove('jocae-on'); if (raf) cancelAnimationFrame(raf); raf = 0; }
  function play(id) {
    if (!ROOMS[id] || !window.AtlasView) { hide(); return; }
    room = id; exitAt = null; t0 = performance.now();
    root.classList.add('on'); document.documentElement.classList.add('jocae-on');
    live.textContent = ROOMS[id].l1 + '. ' + DESC[id];
    if (!raf) raf = requestAnimationFrame(frame);
  }
  // 아래로 스크롤(→, ↓ 포함)하면 조캐가 먼저 뛰어가고, 잠시 뒤 원래 입력을 다시 보내 방을 이동
  function wantsNext(e) {
    if (e.type === 'wheel') return e.deltaY > 0 && !e.ctrlKey;
    return e.key === 'ArrowDown' || e.key === 'ArrowRight';
  }
  function intercept(e) {
    if (passing || !room) return;
    if (document.querySelector('dialog[open]')) return;
    if (!wantsNext(e)) { if (e.type === 'wheel' && e.deltaY < 0) hide(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (exitAt != null) return;                       // 이미 뛰어가는 중
    exitAt = (performance.now() - t0) / 1000 - .45;   // 조캐 시간 기준
    var again = e.type === 'wheel' ? new WheelEvent('wheel', { deltaY: e.deltaY, deltaMode: e.deltaMode, bubbles: true, cancelable: true })
                                    : new KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true });
    setTimeout(function () { passing = true; try { window.dispatchEvent(again); } finally { passing = false; } }, SC_EXIT * 1000);
  }

  function init() {
    var enter = document.getElementById('enter');
    if (!enter) return;
    document.body.appendChild(root); document.body.appendChild(live);
    occ = $('.jc-occ'); fig = $('.jc-fig'); walk = $('.jc-walk'); pose = $('.jc-pose'); sub = $('.jc-sub'); cp = $('.jc-cp');
    walk.style.backgroundImage = 'url(' + IMG + 'walk.png)'; pose.style.backgroundImage = 'url(' + IMG + 'pose.png)';
    window.addEventListener('wheel', intercept, { capture: true, passive: false });
    window.addEventListener('keydown', intercept, true);
    var last = '';
    function check() {
      var cap = enter.closest('.caption'), title = enter.textContent.trim().toLowerCase();
      var shown = !(cap && (cap.hidden || getComputedStyle(cap).visibility === 'hidden' || getComputedStyle(cap).opacity === '0'));
      if (title !== last && shown && !document.getElementById('intro') && !document.getElementById('fp-splash')) { last = title; play(TITLE_TO_ID[title]); }
      if (!shown && room && exitAt == null) { /* 방 이동 중 */ }
    }
    new MutationObserver(check).observe(enter, { childList: true, characterData: true, subtree: true });
    document.addEventListener('intro:done', function () { setTimeout(check, 50); });
    setInterval(check, 400);   // 스플래시가 끝나고 캡션이 다시 보일 때 등
    check();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
