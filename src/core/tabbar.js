// 공통 헤더 (예전 섹션 탭바) — 왼쪽 IKEA 로고 · 가운데 메뉴(About · Collection · 3D Room · L&F_store · Restaurant) · 오른쪽 나가기
// 색: BLUE = 남색 글자, WHITE = 흰 글자. 아래 가는 선 위에 지금 섹션까지(+섹션 안 진행) 진한 선.
// 나가기 버튼은 상세페이지에서만 오른쪽에 생김. 로고를 누르면 메인 첫 방(About)으로.
//
// 사용법 (상세페이지)
//   <header class="fp-tabbar" data-fp-tabbar data-active="about"></header>
//   <script src="../../../src/core/tabbar.js"></script>   ← header 바로 다음 (페이지 스크립트보다 먼저)
//   <link rel="stylesheet" href="../../../src/styles/tabbar.css">
//   - data-active : about | collection | rooms | stores | food
//   - 색: data-theme="light" = 흰 글자(남색 배경 위), 없으면 남색 글자. data-auto-theme 을 주면 아래 배경을 보고 알아서 바꿈
//   - 메인(index.html)은 data-mode="main": 나가기 버튼 없이, 메뉴를 누르면 그 방으로 걸어감 ('fp:tab' 이벤트)
//
// window.FPTabbar.setActive(id) · setProgress(0~1, 지금 섹션 안에서의 진행) · onExit(fn: true 를 돌려주면 기본 나가기 막음)
(function () {
  var host = document.querySelector('[data-fp-tabbar]');
  if (!host) return;
  var script = document.currentScript || document.querySelector('script[src*="core/tabbar.js"]');
  var root = new URL('../../', script ? script.src : location.href).href;   // 저장소 루트
  var TABS = [
    { id: 'about', label: 'About', page: 'src/sections/about/about-ikea.html', room: 'about', x: 16.705 },
    { id: 'collection', label: 'Collection', page: 'src/sections/collection/collection.html', room: 'ikea-ps', x: 33.447 },
    { id: 'rooms', label: '3D Room', page: 'src/sections/rooms/room3d.html', room: '3d-room', x: 50.073 },
    { id: 'stores', label: 'L&F_store', page: 'src/sections/stores/store-family.html', room: 'store-family', x: 66.78 },
    { id: 'food', label: 'Restaurant', page: 'src/sections/food/restaurant.html', room: 'restaurant', x: 83.39 }
  ];
  var main = host.dataset.mode === 'main';
  // 상세페이지에도 공통 커서(원 + Click 안내)를 자동으로 붙임: cursor.js · cursor.css · Alexandria 글꼴
  if (!main && !window.__fpCursor && !document.querySelector('script[src*="core/cursor.js"]')) {
    var base = new URL('../', script ? script.src : location.href).href;   // src/
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'styles/cursor.css'; document.head.appendChild(css);
    if (!document.querySelector('link[href*="family=Alexandria"]')) { var gf = document.createElement('link'); gf.rel = 'stylesheet'; gf.href = 'https://fonts.googleapis.com/css2?family=Alexandria:wght@400;500&display=swap'; document.head.appendChild(gf); }
    var js = document.createElement('script'); js.src = base + 'core/cursor.js'; document.head.appendChild(js);
  }
  var active = host.dataset.active || '';
  var byId = function (id) { for (var i = 0; i < TABS.length; i++) if (TABS[i].id === id || TABS[i].room === id) return TABS[i]; return null; };
  var cur = byId(active);
  var ICON = '<svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="round" aria-hidden="true"><path d="M17.5007 4.66797H5.83398V21.0013C5.83398 21.6201 6.07982 22.2136 6.5174 22.6512C6.95499 23.0888 7.54848 23.3346 8.16732 23.3346H17.5007M18.6673 10.5013L22.1673 14.0013L18.6673 17.5013M22.1673 14.0013H10.5007"/></svg>';
  var html = '<a class="fp-head-logo" href="' + root + 'index.html?room=about" aria-label="IKEA 메인으로"><img src="' + root + 'assets/images/common/footer-logo.svg" alt="IKEA" width="75" height="30"></a>';
  html += '<nav class="fp-tab-nav" aria-label="섹션">';
  TABS.forEach(function (t) {
    var href = main ? root + 'index.html?room=' + t.room : root + t.page;
    html += '<a href="' + href + '" data-tab="' + t.id + '" data-room="' + t.room + '" style="--x:' + t.x + '%"' + (cur === t ? ' aria-current="page"' : '') + '>' + t.label.replace('&', '&amp;') + '</a>';
  });
  html += '</nav>';
  if (!main) html += '<a class="exit fp-tab-exit" href="' + root + 'index.html?room=' + (cur ? cur.room : 'about') + '" aria-label="쇼룸으로 나가기" title="쇼룸으로 나가기">' + ICON + '<span>나가기</span></a>';
  html += '<i class="line fp-tab-line"></i><i class="line progress fp-tab-progress"></i>';
  host.innerHTML = html;
  host.classList.add('fp-tabbar');
  if (main) host.classList.add('fp-tabbar--main');

  var bar = host.querySelector('.fp-tab-progress');
  var prog = 0;
  function paint() {   // 진한 선: 전체 다섯 칸 중 지금 섹션까지 + 섹션 안 진행만큼
    var i = cur ? TABS.indexOf(cur) : -1;
    bar.style.transform = 'scaleX(' + (i < 0 ? 0 : (i + prog) / TABS.length).toFixed(4) + ')';
  }
  paint();

  var exitHandlers = [];
  host.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    if (a.classList.contains('fp-tab-exit')) {
      for (var k = 0; k < exitHandlers.length; k++) if (exitHandlers[k](e) === true) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      e.preventDefault();
      leave(a.href);   // 원이 마우스 자리에서 커지며 화면을 덮은 뒤 메인으로
      return;
    }
    if (a.classList.contains('fp-head-logo')) {   // 로고: 메인 첫 방으로 (메인에서는 About 으로 걸어감)
      e.preventDefault();
      if (main) document.dispatchEvent(new CustomEvent('fp:tab', { detail: { room: 'about', tab: 'about' } }));
      else leave(a.href);
      return;
    }
    if (main && a.dataset.room) {   // 메인: 페이지를 다시 열지 않고 그 방으로 걸어감
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('fp:tab', { detail: { room: a.dataset.room, tab: a.dataset.tab } }));
    }
  }, true);

  // 배경 보고 글자색 고르기 (data-auto-theme): 탭바 바로 아래 지점들의 실제 배경색 밝기
  function bgLum(el) {
    for (; el && el !== document.documentElement; el = el.parentElement) {
      var c = getComputedStyle(el).backgroundColor, m = c.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > .5)) return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255;
    }
    var bm = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]);
    return (0.299 * bm[0] + 0.587 * bm[1] + 0.114 * bm[2]) / 255;
  }
  if (host.hasAttribute('data-auto-theme')) {
    var ticking = false;
    var check = function () {
      ticking = false;
      var y = 64, xs = [0.1, 0.5, 0.9], dark = 0;
      host.style.pointerEvents = 'none';
      xs.forEach(function (fx) {
        var els = document.elementsFromPoint(innerWidth * fx, y);
        var el = null; for (var i = 0; i < els.length; i++) if (!host.contains(els[i])) { el = els[i]; break; }
        if (el && bgLum(el) < .45) dark++;
      });
      host.style.pointerEvents = '';
      var theme = dark >= 2 ? 'light' : 'dark';
      if (host.dataset.theme !== theme) host.dataset.theme = theme;
    };
    var req = function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } };
    addEventListener('scroll', req, { passive: true }); addEventListener('wheel', req, { passive: true });
    addEventListener('resize', req); addEventListener('load', req);
    setInterval(req, 400);   // 스크롤 없이 바뀌는 화면(전환 연출 등)도 따라감
    req();
  }

  // 상세페이지 → 메인 나가기 전환: 메인에서 들어올 때(원이 클릭한 자리에서 커짐)와 똑같이,
  // 아이보리 원이 마우스 자리에서 커지며 화면을 덮고 → 메인으로 이동 → 메인은 첫 장면이 그려진 뒤 원을 방 문 쪽으로 오므림.
  // 섹션 스크립트에서도 쓸 수 있음: window.FPLeave(주소)
  var px = null, py = null, leaving = false, cover = null;
  addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; }, { passive: true });
  addEventListener('pointerdown', function (e) { px = e.clientX; py = e.clientY; }, { passive: true });
  function leave(href) {
    if (leaving || main) return;
    leaving = true;
    var url = new URL(href || (root + 'index.html?room=' + (cur ? cur.room : 'about')), location.href);
    if (/index\.html/.test(url.pathname)) url.searchParams.set('from', 'page');
    var pre = document.createElement('link'); pre.rel = 'prefetch'; pre.href = url.href; document.head.appendChild(pre);   // 원이 커지는 동안 메인을 미리 받아 둠
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.body.animate) { location.href = url.href; return; }
    var x = px == null ? innerWidth / 2 : px, y = py == null ? innerHeight / 2 : py;
    var r = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 2;
    var c = function (v) { return 'circle(' + v + 'px at ' + x + 'px ' + y + 'px)'; };
    cover = document.createElement('div');
    cover.setAttribute('aria-hidden', 'true');
    cover.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:#fbfaf6;pointer-events:auto;clip-path:' + c(4);
    document.body.appendChild(cover);
    var a = cover.animate([{ clipPath: c(4), offset: 0 }, { clipPath: c(4), offset: .1 }, { clipPath: c(r), offset: 1 }],
      { duration: 1000, easing: 'cubic-bezier(.5,0,.28,1)', fill: 'forwards' });
    a.onfinish = function () { location.href = url.href; };
  }
  addEventListener('pageshow', function (e) {   // 뒤로 가기로 다시 돌아온 경우 덮개 치움
    if (e.persisted && cover) { cover.remove(); cover = null; leaving = false; }
  });
  window.FPLeave = leave;

  window.FPTabbar = {
    el: host,
    setActive: function (id) {
      var t = byId(id); if (t === cur) return; cur = t;
      host.querySelectorAll('.fp-tab-nav a').forEach(function (a) { if (cur && a.dataset.tab === cur.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      prog = 0; paint();
    },
    setProgress: function (k) { prog = Math.max(0, Math.min(1, k || 0)); paint(); },
    onExit: function (fn) { exitHandlers.push(fn); }
  };
})();
