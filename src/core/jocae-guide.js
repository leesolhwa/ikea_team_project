/* =========================================================
   조캐 가이드 (src/core/jocae-guide.js)
   메인(Room Atlas) 방에 도착할 때마다:
   ① 미니맵 체크포인트가 푱 → ② 조캐가 구조물 뒤에서 빼꼼 → ③ 걸어 나와 두 줄 자막(인사 + 방 설명)
   → 스크롤하면 ④ 조캐가 다음 방 쪽으로 먼저 뛰어가고 0.75초 뒤 실제로 방 이동
   - 끄려면 index.html 의 jocae-guide 두 줄(CSS, JS)만 지우면 됨
   - 좌표는 1440×900 화면 기준으로 잡은 값을 창 크기에 맞춰 늘림 (화면비가 많이 다르면 방별로 다시 맞춰야 함)
   - 방별 설정은 아래 ROOMS: 숨는 구조물(가림 다각형)·빼꼼 자리·나오는 길·설 자리·자막 방향·나가는 길
   ========================================================= */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var IMG = './assets/images/common/jocae-guide/';
  var DESC = {"about": "이케아의 브랜드/경영철학에 대한 소개입니다.", "ikea-ps": "이케아 시즌/컬렉션을 소개합니다.", "3d-room": "이케아 제품을 3D Room을 통해 실제로 둘러볼 수 있습니다.", "store-family": "이케아 매장 안내와 패밀리 멤버십에 대한 안내입니다.", "restaurant": "이케아에서 판매하는 요리를 소개합니다."};
  var ROOMS = {"about": {"l1": "Hej! 우리 집에 온 걸 환영해요", "occ": [[888, 470], [940, 474], [966, 490], [961, 603], [895, 597], [885, 560]], "hide": [940, 548], "peek": [968, 548], "face": 1, "out": [[968, 548], [994, 550], [996, 628], [720, 690]], "side": 1, "exit": [[720, 690], [1000, 640], [1050, 560], [1078, 515]], "behind": 606, "h": [[548, 46], [690, 52]]}, "ikea-ps": {"l1": "여기는 쇼룸이에요, 천천히 둘러봐요", "occ": [[410, 212], [490, 170], [552, 186], [560, 470], [528, 486], [446, 444], [420, 422]], "hide": [462, 440], "peek": [426, 440], "face": -1, "out": [[426, 440], [398, 456], [560, 652], [872, 612], [818, 512]], "side": 1, "exit": [[818, 512], [905, 612], [1100, 652]], "behind": 470, "h": [[440, 42], [612, 50]], "hopLast": 80, "hStop": 45, "hopFirstExit": 40, "fast": 1}, "3d-room": {"l1": "여기는 제 침실이에요", "occ": [[748, 272], [858, 252], [860, 612], [748, 612]], "hide": [836, 522], "peek": [870, 522], "face": 1, "out": [[870, 522], [902, 605], [955, 652], [760, 548]], "side": 1, "exit": [[760, 548], [985, 652], [1090, 598]], "behind": 605, "h": [[522, 40], [652, 50]], "hopLast": 70, "hStop": 46, "hopFirstExit": 45}, "store-family": {"l1": "여기는 패밀리 라운지예요", "occ": [[595, 576], [650, 553], [738, 567], [738, 702], [612, 704], [595, 690]], "hide": [702, 592], "peek": [750, 592], "face": 1, "out": [[750, 592], [772, 630]], "side": 1, "exit": [[772, 630], [1000, 650], [1108, 640]], "behind": 615, "h": [[592, 46], [630, 49]]}, "restaurant": {"l1": "배고프죠? 여기는 키친이에요", "occ": [[515, 500], [542, 500], [542, 618], [517, 618]], "hide": [524, 602], "peek": [552, 602], "face": 1, "out": [[552, 602], [578, 645], [600, 700]], "side": 1, "exit": [[600, 700], [830, 900]], "behind": 640, "h": [[602, 44], [700, 52]]}};
  var TITLE_TO_ID = {'About':'about','Collection':'ikea-ps','IKEA COLLECTION':'ikea-ps','3D room':'3d-room','Location & Family':'store-family','Restaurant':'restaurant'};
  var SC_EXIT = .75;                 // 스크롤 후 실제 방 이동까지 기다리는 시간(조캐가 먼저 뛰어감)
  var BASE_W = 1440, BASE_H = 900;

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
  function along(P, k) {
    var Ls = [], tot = 0, i;
    for (i = 1; i < P.length; i++) { var d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); Ls.push(d); tot += d; }
    var r = k * tot;
    for (i = 0; i < Ls.length; i++) {
      if (r <= Ls[i] || i === Ls.length - 1) {
        var q = Ls[i] ? Math.min(1, r / Ls[i]) : 1;
        return [L(P[i][0], P[i + 1][0], q), L(P[i][1], P[i + 1][1], q), P[i + 1][0] < P[i][0] ? -1 : 1, i, q, Ls.length];
      }
      r -= Ls[i];
    }
  }

  var room = null, t0 = 0, exitAt = null, raf = 0, passing = false;
  function sx() { return innerWidth / BASE_W; }
  function sy() { return innerHeight / BASE_H; }

  function frame(now) {
    raf = 0;
    if (!room) return;
    var C = ROOMS[room], T = (now - t0) / 1000, SC = exitAt == null ? 1e9 : exitAt;
    var X = sx(), Y = sy(), S = Math.min(X, Y);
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
    var x, y, mode = 'walk', fr = 0, tilt = 0, flip = C.face, hop = 0, op = 1, hOver = null, r2;
    if (t < .9) { var a = eo(seg(t, 0, .35)); x = L(C.hide[0], C.peek[0], a); y = L(C.hide[1], C.peek[1], a); tilt = (-10 * a + Math.sin(seg(t, .35, .9) * Math.PI * 2) * 5 * a) * C.face; }
    else if (t < 2.1) {
      r2 = along(C.out, eio(seg(t, .9, 2.1))); x = r2[0]; y = r2[1]; flip = r2[2];
      fr = Math.floor(t * (C.fast ? 26 : 18)) % 8; hop = Math.abs(Math.sin(t * Math.PI * (C.fast ? 12 : 9))) * 4;
      if (C.hopLast && r2[3] === r2[5] - 1) { hop += Math.sin(r2[4] * Math.PI) * C.hopLast; hOver = L(C.h[1][1], C.hStop, r2[4]); fr = 3; }
    } else if (t < SC) { mode = 'pose'; x = C.out[C.out.length - 1][0]; y = C.out[C.out.length - 1][1]; hop = t < 2.3 ? Math.sin(seg(t, 2.1, 2.3) * Math.PI) * 5 : 0; if (C.hStop) hOver = C.hStop; }
    else {
      var k = seg(t, SC + .1, SC + .7); r2 = along(C.exit, k * k * (3 - 2 * k)); x = r2[0]; y = r2[1]; flip = r2[2];
      fr = Math.floor(t * 22) % 8; hop = Math.abs(Math.sin(t * Math.PI * 11)) * 4; op = 1 - seg(t, SC + .55, SC + .72);
      if (C.hopFirstExit && r2[3] === 0) { hop += Math.sin(r2[4] * Math.PI) * C.hopFirstExit; hOver = L(C.hStop, C.h[1][1], r2[4]); }
    }
    var h = (hOver != null ? hOver : L(C.h[0][1], C.h[1][1], seg(y, C.h[0][0], C.h[1][0]))) * S;
    var isW = mode === 'walk', w = isW ? h * 420 / 460 : h * 1.18 * 710 / 984, H = isW ? h : h * 1.18;
    var px = x * X, py = y * Y;
    // 구조물 뒤에 있을 때(빼꼼~막 나올 때)만 가림
    occ.style.clipPath = (y < C.behind && t < 1.5) ? "path(evenodd,'M0 0H" + innerWidth + 'V' + innerHeight + 'H0Z M' + C.occ.map(function (p) { return (p[0] * X) + ' ' + (p[1] * Y); }).join(' L') + " Z')" : 'none';
    fig.style.width = w + 'px'; fig.style.height = H + 'px'; fig.style.left = (px - w / 2) + 'px'; fig.style.top = (py - H) + 'px'; fig.style.opacity = op;
    walk.style.display = isW ? '' : 'none'; pose.style.display = isW ? 'none' : '';
    walk.style.backgroundPosition = (fr * 100 / 7) + '% 0';
    fig.style.transform = 'translateY(' + (-hop * S) + 'px) scaleX(' + (isW ? flip : (C.side > 0 ? -1 : 1)) + ') rotate(' + tilt + 'deg)';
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
    if (!ROOMS[id]) { hide(); return; }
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
      var cap = enter.closest('.caption'), title = enter.textContent.trim();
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
