// 공통 헤더 (예전 섹션 탭바) — 왼쪽 IKEA 로고 · 가운데 메뉴(About · IKEA Collection · 3D Room · Location & Family · Restaurant) · 오른쪽 나가기
// 색: BLUE = 남색 글자, WHITE = 흰 글자. 하단선 없이 헤더 역할만 (지금 섹션은 굵은 글씨로만 표시).
// 나가기 버튼은 상세페이지에서만 오른쪽에 생김. 로고를 누르면 메인 첫 방(About)으로.
//
// 사용법 (상세페이지)
//   <header class="fp-tabbar" data-fp-tabbar data-active="about"></header>
//   <script src="../../../src/core/tabbar.js"></script>   ← header 바로 다음 (페이지 스크립트보다 먼저)
//   <link rel="stylesheet" href="../../../src/styles/tabbar.css">
//   - data-active : about | collection | rooms | stores | food
//   - 색: data-theme="light" = 흰 글자(남색 배경 위), 없으면 남색 글자. data-auto-theme 을 주면 아래 배경을 보고 알아서 바꿈
//   - 메인(index.html)은 data-mode="main": 나가기 버튼 없이, 메뉴를 누르면 그 방 상세페이지로 바로 들어감 ('fp:tab' 이벤트, 로고는 About 방으로 걸어감)
//
// window.FPTabbar.setActive(id) · setProgress(0~1, 지금 섹션 안에서의 진행) · onExit(fn: true 를 돌려주면 기본 나가기 막음)
(function () {
  var host = document.querySelector('[data-fp-tabbar]');
  if (!host) return;
  var script = document.currentScript || document.querySelector('script[src*="core/tabbar.js"]');
  var root = new URL('../../', script ? script.src : location.href).href;   // 저장소 루트
  var TABS = [
    { id: 'about', label: 'About', page: 'src/sections/about/about-ikea.html', room: 'about', x: 16.705 },
    { id: 'collection', label: 'IKEA Collection', page: 'src/sections/collection/collection.html', room: 'ikea-ps', x: 33.447 },
    { id: 'rooms', label: '3D Room', page: 'src/sections/rooms/room46.html', room: '3d-room', x: 50.073 },
    { id: 'stores', label: 'Location & Family', page: 'src/sections/stores/store-family.html', room: 'store-family', x: 66.78 },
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
  // 헤더 로고: IKEA 워드마크(assets/images/common/header-logo.svg 와 같은 모양). 글자색을 따라감 → 어두운 배경에선 흰색, 밝은 배경에선 남색
  var LOGO = '<svg viewBox="0 0 1768 331" role="img" aria-label="IKEA"><path fill="currentColor" d="M791.015 303.719C797.851 313.417 805.32 322.525 814.056 330.705H579.177C579.177 321.597 570.189 303.087 560.188 288.539C550.229 273.992 496.426 194.173 496.426 194.173V303.719C496.426 312.785 496.426 321.597 501.11 330.705H305.477C310.161 321.597 310.161 312.785 310.161 303.719V43.3886C310.161 34.2808 310.161 25.4682 305.477 16.4026H501.11C496.426 25.4682 496.426 34.2808 496.426 43.3886V157.151C496.426 157.151 558.964 77.6693 573.27 59.1586C584.157 45.2017 597.534 25.4682 597.534 16.4026H801.565C787.555 25.4682 772.026 41.8707 759.282 57.0503C748.099 70.4168 684.632 145.978 684.632 145.978C684.632 145.978 778.566 285.799 791.015 303.719ZM852.583 43.3886V303.677C852.583 312.742 852.583 321.555 847.899 330.663H1225.54V243.338C1216.21 247.85 1207.18 247.85 1197.85 247.85H1038.89V206.612H1191.61V140.496H1038.89V98.9207H1197.85C1207.18 98.9207 1216.21 98.9207 1225.54 103.179V16.1075H847.899C852.583 25.5104 852.583 34.2808 852.583 43.3886ZM1748.72 303.719C1751.84 313.712 1757.11 322.82 1763.99 330.705H1559.33C1560.26 321.597 1556.84 312.785 1553.08 303.719C1553.08 303.719 1549.96 296.424 1545.61 285.799L1543.76 281.245H1425.85L1424 286.094C1424 286.094 1420.58 294.906 1417.46 304.014C1414.33 313.08 1410.91 321.892 1412.18 331H1250.77C1257.31 323.115 1262.29 314.007 1265.37 304.014L1362.13 43.7259C1365.55 34.6182 1368.97 25.8056 1367.74 16.74H1640.52C1638.03 25.8056 1643.01 34.6182 1646.43 43.7259C1654.44 63.4173 1741.88 286.094 1748.72 303.719ZM1517.93 214.792L1489.32 142.014C1486.83 135.352 1484.64 128.352 1483.07 121.353C1481.85 128.352 1479.95 135.31 1477.46 142.014C1476.53 145.05 1464.38 176.885 1450.41 214.792H1517.93ZM212.766 16.4026H0C4.68406 25.4682 4.68406 34.2808 4.68406 43.3886V303.677C4.68406 312.742 4.68406 321.555 0 330.663H212.766C208.082 321.555 208.082 312.742 208.082 303.677V43.3886C208.082 34.2808 208.082 25.4682 212.766 16.4026ZM1683.39 41.2803C1682.46 19.1434 1700.19 0.632698 1722.93 0.000213535H1725.72C1748.72 -0.294946 1767.7 17.2881 1768 39.7624V41.2803C1768.59 64.0076 1750.28 83.1508 1726.65 83.7411C1703.31 84.3314 1683.73 66.4532 1683.1 43.3886C1683.39 42.7983 1683.39 41.8707 1683.39 41.2803ZM1691.79 41.2803C1691.79 59.4537 1707.07 74.3382 1725.72 74.3382C1744.37 74.3382 1759.6 59.4537 1759.6 41.2803C1759.6 23.0648 1744.37 8.22251 1725.72 8.22251C1707.66 7.63219 1692.42 21.2938 1691.79 38.8769V41.2803ZM1717.32 65.8629H1709.85V16.1075H1728.8C1737.83 16.4026 1744.66 23.36 1744.66 32.1726C1744.66 38.2444 1741.25 43.7259 1735.63 46.7619L1746.52 65.8629H1738.12L1728.16 48.2798H1717.28V65.8629H1717.32ZM1717.32 41.2803H1727.57C1732.55 41.5755 1736.9 37.9493 1736.9 33.1002C1736.9 28.2512 1733.48 23.9924 1728.5 23.9924H1717.32V41.2803Z"/></svg>';
  var html = '<a class="fp-head-logo" href="' + root + 'index.html?room=about" aria-label="IKEA 메인으로">' + LOGO + '</a>';
  // 태블릿·모바일(1024px 이하): 메뉴는 햄버거 버튼 안에 숨김 → 누르면 화면 전체 메뉴
  html += '<button type="button" class="fp-menu-btn" aria-expanded="false" aria-controls="fp-tab-nav" aria-label="메뉴 열기"><i></i><i></i><i></i></button>';
  html += '<nav class="fp-tab-nav" id="fp-tab-nav" aria-label="섹션">';
  TABS.forEach(function (t) {
    var href = main ? root + 'index.html?room=' + t.room : root + t.page;
    html += '<a href="' + href + '" data-tab="' + t.id + '" data-room="' + t.room + '" style="--x:' + t.x + '%"' + (cur === t ? ' aria-current="page"' : '') + '>' + t.label.replace('&', '&amp;') + '</a>';
  });
  html += '</nav>';
  // 호환용(화면에 안 보임): About·Restaurant 페이지 코드가 예전 진행선(.progress)을 찾아 움직이므로 요소만 남겨 둠
  html += '<i class="progress fp-tab-progress" aria-hidden="true" hidden></i>';
  if (!main) html += '<a class="exit fp-tab-exit" href="' + root + 'index.html?room=' + (cur ? cur.room : 'about') + '" aria-label="쇼룸으로 나가기" title="쇼룸으로 나가기">' + ICON + '<span>나가기</span></a>';
  host.innerHTML = html;
  host.classList.add('fp-tabbar');
  if (main) host.classList.add('fp-tabbar--main');

  var prog = 0;   // setProgress 로 받는 값 (하단선을 없애서 지금은 표시하지 않음, 페이지 호환용으로 API 유지)

  var exitHandlers = [];
  var menuBtn = host.querySelector('.fp-menu-btn');
  function setMenu(open) {
    host.classList.toggle('is-menu-open', open);
    document.documentElement.classList.toggle('fp-menu-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  menuBtn.addEventListener('click', function () { setMenu(!host.classList.contains('is-menu-open')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && host.classList.contains('is-menu-open')) setMenu(false); });
  matchMedia('(min-width: 1025px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  host.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (a && host.classList.contains('is-menu-open')) setMenu(false);   // 메뉴에서 고르면 닫고 이동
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
    if (main && a.dataset.room) {   // 메인: 그 방 상세페이지로 바로 (원 전환은 메인이 처리, 클릭 위치를 같이 넘김)
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('fp:tab', { detail: { room: a.dataset.room, tab: a.dataset.tab, event: e, open: true } }));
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
    // 누르자마자 바로 커짐 (예전: 0.1초 멈춘 뒤 1초에 걸쳐 커짐). 메인의 들어갈 때·돌아올 때 원과 같은 빠르기
    var a = cover.animate([{ clipPath: c(4) }, { clipPath: c(r) }],
      { duration: 550, easing: 'cubic-bezier(.35,0,.2,1)', fill: 'forwards' });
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
      prog = 0;
    },
    setProgress: function (k) { prog = Math.max(0, Math.min(1, k || 0)); },
    onExit: function (fn) { exitHandlers.push(fn); }
  };
})();
