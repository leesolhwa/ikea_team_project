/* 3D 룸 조작 안내 (16평·46평 공용)
   - 로딩 화면(#load)이 사라지면 화면 가운데에 마우스 그림 + 한 줄 문구를 띄움 (폰·태블릿은 손가락 그림 + 드래그·탭 문구)
     1단계: 좌 클릭 후 드래그 해서 방향을 전환해보세요 → 실제로 드래그(또는 아래 좌우 버튼)하면 다음 단계
     2단계: 바닥을 클릭해서 이동해보세요 → 실제로 클릭하면 사라짐
   - 각 단계는 따라 하지 않아도 10초 뒤에 넘어감. 화면을 막지 않음(누름이 그대로 방에 전달됨)
   - 한 번 본 사람에게는 다시 띄우지 않음(이 브라우저에 기억). 주소 끝에 ?tut 를 붙이면 다시 볼 수 있음 */
(function () {
  var KEY = 'ikea-room-tutorial-seen', STEP_MS = 10000, FADE_MS = 350;
  var force = /[?&]tut\b/.test(location.search);
  try { if (!force && localStorage.getItem(KEY)) return; } catch (e) {}

  var CSS =
    '.rtut{position:fixed;left:0;right:0;top:50%;transform:translateY(-50%);z-index:90;flex-direction:column;align-items:center;gap:14px;pointer-events:none;opacity:0;transition:opacity ' + FADE_MS + 'ms ease;font-family:Pretendard,sans-serif;color:#fff;text-align:center}' +
    '.rtut.on{opacity:1}' +
    '.rtut svg{display:block;width:44px;height:66px;overflow:visible;filter:drop-shadow(0 1px 4px rgba(0,0,0,.45))}' +
    '.rtut p{margin:0;padding:0 16px;font-family:Pretendard,sans-serif;font-size:16px;font-weight:500;letter-spacing:-.025em;text-shadow:0 1px 6px rgba(0,0,0,.5)}' +
    '.rtut-sway{animation:rtutSway 1.8s ease-in-out infinite}' +
    '@keyframes rtutSway{0%,100%{transform:translateX(-7px)}50%{transform:translateX(7px)}}' +
    '.rtut-btn{animation:rtutClick 1.2s ease-in-out infinite}' +
    '@keyframes rtutClick{0%,100%{opacity:1}50%{opacity:.25}}' +
    '@media (max-width:520px){.rtut svg{width:36px;height:54px}}' +
    '@media (prefers-reduced-motion:reduce){.rtut-sway,.rtut-btn{animation:none}}';

  /* 마우스 그림: 왼쪽 버튼 채움. arc=true 면 위에 좌우 직선 화살표 */
  function mouse(arc, cls) {
    var L = ' vector-effect="non-scaling-stroke"';      // 선 굵기는 화면 크기와 상관없이 항상 2픽셀
    return '<svg viewBox="0 0 44 66" aria-hidden="true"><g class="' + cls + '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      (arc ? '<path' + L + ' d="M8 9H36M13 4L8 9l5 5M31 4l5 5-5 5"/>' : '') +      // 좌우 직선 화살표
      '<rect' + L + ' x="9" y="20" width="26" height="42" rx="13"/><path' + L + ' d="M22 20v14M9 34h26"/>' +
      '<path class="rtut-btn" d="M22 21.2A11.8 11.8 0 0 0 10.2 33V34H22Z" fill="#fff" stroke="none"/>' +
    '</g></svg>';
  }
  /* 손가락 그림(폰·태블릿 같은 터치 화면용): arc=true 면 위에 좌우 직선 화살표, tap=true 면 손가락 끝에 누르는 동그라미 */
  function finger(arc, tap, cls) {
    var L = ' vector-effect="non-scaling-stroke"';
    return '<svg viewBox="0 0 44 66" aria-hidden="true"><g class="' + cls + '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      (arc ? '<path' + L + ' d="M8 9H36M13 4L8 9l5 5M31 4l5 5-5 5"/>' : '') +
      (tap ? '<circle class="rtut-btn"' + L + ' cx="20" cy="20" r="6"/>' : '') +
      '<path' + L + ' d="M17 38V21a3 3 0 0 1 6 0v12v-3a3 3 0 0 1 6 0v4v-2a3 3 0 0 1 6 0v9c0 9-5 14-12 14h-2c-5 0-8-3-10-7l-4-8a3 3 0 0 1 5-3l4 5"/>' +
    '</g></svg>';
  }
  var TOUCH = window.matchMedia && matchMedia('(pointer: coarse)').matches;      // 손가락으로 쓰는 화면이면 터치용 안내
  var STEPS = TOUCH ? [
    finger(true, false, 'rtut-sway') + '<p>화면을 드래그해서 방향을 전환해보세요</p>',
    finger(false, true, '') + '<p>바닥을 탭해서 이동해보세요</p>'
  ] : [
    mouse(true, 'rtut-sway') + '<p>좌 클릭 후 드래그 해서 방향을 전환해보세요</p>',
    mouse(false, '') + '<p>바닥을 클릭해서 이동해보세요</p>'
  ];

  var el = null, step = -1, timer = 0, down = null, moved = false;
  function setStep(n) {
    clearTimeout(timer); step = n;
    if (n >= STEPS.length) { end(); return; }
    el.classList.remove('on');
    setTimeout(function () {
      if (step !== n) return;
      el.innerHTML = STEPS[n]; el.setAttribute('aria-label', '조작 안내: ' + el.textContent);
      requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
    }, n === 0 ? 0 : FADE_MS);
    timer = setTimeout(function () { setStep(n + 1); }, STEP_MS);
  }
  function end() {
    removeEventListener('pointerdown', onDown, true); removeEventListener('pointermove', onMove, true); removeEventListener('pointerup', onUp, true);
    el.classList.remove('on'); var e = el; setTimeout(function () { e.remove(); }, FADE_MS + 50);
  }
  function onDown(e) {
    down = [e.clientX, e.clientY]; moved = false;
    if (step === 0 && e.target && e.target.closest && e.target.closest('#rotL,#rotR')) setStep(1);   // 아래 좌우 버튼으로 돌려도 1단계 완료
  }
  function onMove(e) {
    if (!down || !(e.buttons & 1)) return;
    if (Math.abs(e.clientX - down[0]) + Math.abs(e.clientY - down[1]) > 12) { moved = true; if (step === 0) setStep(1); }
  }
  function onUp(e) {
    if (step === 1 && down && !moved && e.target && e.target.tagName === 'CANVAS') setStep(2);   // 화면(바닥)을 클릭하면 끝
    down = null;
  }
  function show() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.className = 'rtut'; el.setAttribute('role', 'note');
    el.style.setProperty('display', 'flex', 'important');   /* 16평은 구경 전용 화면에서 body 바로 아래 요소를 숨기는 규칙이 있어, 안내만 예외로 보이게 함 */
    document.body.appendChild(el);
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
    addEventListener('pointerdown', onDown, true); addEventListener('pointermove', onMove, true); addEventListener('pointerup', onUp, true);
    setStep(0);
  }
  /* 로딩 화면이 완전히 사라진 뒤에 띄움 */
  var w = setInterval(function () { if (document.getElementById('load')) return; clearInterval(w); setTimeout(show, 250); }, 200);
})();
