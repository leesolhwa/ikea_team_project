// 공통 커서: 원래 마우스 화살표는 그대로 두고, 화살표 끝에 원이 붙어 함께 움직임 (메인·모든 상세페이지 공통).
// 누를 수 있는 곳 위에서는 원 옆(또는 안)에 'Click' 글자가 나타남. 글꼴 Alexandria.
// 마우스(정밀 포인터)에서만 켜지고, 터치 화면에서는 아무것도 안 함.
// 사용법: <script src="./src/core/cursor.js" defer></script> + <link rel="stylesheet" href="./src/styles/cursor.css">
// 모양: 시안 1 (6px 점 + 오른쪽 Click, 팀 시안 defalt.svg / move.svg)
// 누를 수 있는 곳 판정: 링크·버튼·role=button/link(aria-disabled 아님)·[data-cursor] 요소.
//   글자를 바꾸려면 요소에 data-cursor="Enter" 처럼 적으면 됨. data-cursor="" 는 글자 없이 원만.
//   커서 표시를 끄고 싶은 영역은 class="fp-cursor-off".
(function () {
  if (window.__fpCursor || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  window.__fpCursor = true;
  var STYLE = '1';
  var OX = 0, OY = 0;   // 멈춰 있으면 화살표 끝이 원 중앙에 오고, 움직이면 원과 글자가 살짝 늦게 따라옴 (시안 move.svg / defalt.svg)
  var root = document.documentElement;
  var style = STYLE;
  var el = document.createElement('div');
  el.className = 'fp-cursor fp-cursor--' + style;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="fp-cursor-mark"></span><b class="fp-cursor-label">Click</b>';
  var label = el.querySelector('b');
  var SEL = 'a[href],button:not([disabled]),[role=button],[role=link]:not([aria-disabled=true]),summary,label[for],select,[data-cursor],#minimap .room-floor,#minimap .room-hit,#opening';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mx = -100, my = -100, px = -100, py = -100, shown = false, cur = null, last = 0, first = true;
  function target(node) {
    if (!node || node === document || !node.closest) return null;
    if (node.closest('.fp-cursor-off')) return null;
    return node.closest(SEL);
  }
  function update(node) {
    var t = target(node);
    if (t === cur) return;
    cur = t;
    var text = t ? (t.getAttribute('data-cursor') !== null ? t.getAttribute('data-cursor') : 'Click') : '';
    if (text && /^click$/i.test(text)) text = 'Click';
    if (text) label.textContent = text;
    el.classList.toggle('is-link', !!t);
    el.classList.toggle('is-quiet', !!t && !text);
  }
  function move(e) {
    mx = e.clientX; my = e.clientY;
    if (first) { px = mx; py = my; first = false; }
    if (!shown) { shown = true; el.classList.add('on'); }
    update(e.target);
  }
  function frame(now) {
    var dt = Math.min(now - (last || now), 64); last = now;
    var f = 1;   // 늦게 따라오지 않음: 화살표 끝이 언제나 원 중앙
    px += (mx - px) * f; py += (my - py) * f;
    el.style.transform = 'translate3d(' + (px + OX).toFixed(2) + 'px,' + (py + OY).toFixed(2) + 'px,0)';
    requestAnimationFrame(frame);
  }
  function start() {
    document.body.appendChild(el);
    root.classList.add('has-fp-cursor');
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', function () { el.classList.add('down'); }, { passive: true });
    addEventListener('pointerup', function () { el.classList.remove('down'); }, { passive: true });
    document.addEventListener('mouseleave', function () { el.classList.remove('on'); shown = false; });
    document.addEventListener('mouseenter', function () { if (!first) { shown = true; el.classList.add('on'); } });
    // 마우스가 멈춰 있어도 아래 요소가 바뀌면(장면이 움직이거나 인트로가 사라짐 등) 따라감
    setInterval(function () {
      if (!shown) return;
      update(document.elementFromPoint(mx, my));
    }, 120);
    requestAnimationFrame(frame);
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
