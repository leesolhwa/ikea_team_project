// 공통 커서: 3px 점이 마우스를 따라다니고, 누를 수 있는 곳 위에서는 원이 커지며 'CLICK' 글자가 나타남
// (레스토랑 상세페이지의 따라다니는 점을 참고). 마우스(정밀 포인터)에서만 켜지고, 터치 화면에서는 아무것도 안 함.
// 사용법: <script src="./src/core/cursor.js" defer></script> + <link rel="stylesheet" href="./src/styles/cursor.css">
// 누를 수 있는 곳 판정: 링크·버튼·role=button/link(aria-disabled 아님)·[data-cursor] 요소.
//   글자를 바꾸려면 요소에 data-cursor="ENTER" 처럼 적으면 됨. data-cursor="" 는 글자 없이 점만.
(function () {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var root = document.documentElement;
  var el = document.createElement('div');
  el.className = 'fp-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="fp-cursor-dot"></i><span class="fp-cursor-ring"><b>CLICK</b></span>';
  var label = el.querySelector('b');
  var SEL = 'a[href],button:not([disabled]),[role=button],[role=link]:not([aria-disabled=true]),summary,label[for],select,[data-cursor],#minimap .room-floor,#opening';
  var x = -100, y = -100, shown = false, cur = null;
  function target(node) {
    if (!node || node === document) return null;
    if (node.closest && node.closest('.fp-cursor-off')) return null;
    return node.closest ? node.closest(SEL) : null;
  }
  function update(node) {
    var t = target(node);
    if (t === cur) return;
    cur = t;
    var text = t ? (t.getAttribute('data-cursor') !== null ? t.getAttribute('data-cursor') : 'CLICK') : '';
    label.textContent = text;
    el.classList.toggle('is-link', !!t);
    el.classList.toggle('is-quiet', !!t && !text);
  }
  function move(e) {
    x = e.clientX; y = e.clientY;
    el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    if (!shown) { shown = true; el.classList.add('on'); }
    update(e.target);
  }
  function start() {
    document.body.appendChild(el);
    root.classList.add('has-fp-cursor');
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', function () { el.classList.add('down'); }, { passive: true });
    addEventListener('pointerup', function () { el.classList.remove('down'); }, { passive: true });
    // 화면 밖으로 나가면 숨김
    document.addEventListener('mouseleave', function () { el.classList.remove('on'); shown = false; });
    // 마우스가 멈춰 있어도 아래 요소가 바뀌면(장면이 움직여 문이 지나감 등) 따라감
    setInterval(function () {
      if (!shown) return;
      var n = document.elementFromPoint(x, y);
      if (n) update(n);
    }, 160);
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
