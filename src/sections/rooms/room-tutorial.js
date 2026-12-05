/* 3D 룸 조작 안내 (16평·46평 공용)
   - 로딩 화면(#load)이 사라지면 화면 가운데에 안내 2개를 잠깐 띄움: 드래그로 둘러보기 / 바닥을 눌러 이동
   - 4초 뒤, 또는 처음 누르거나 휠·키를 쓰는 순간 바로 사라짐
   - 한 번 본 사람에게는 다시 띄우지 않음(이 브라우저에 기억). 주소 끝에 ?tut 를 붙이면 다시 볼 수 있음
   - 화면을 막지 않음(누름이 그대로 방에 전달됨). 그래픽·조작 코드는 건드리지 않음 */
(function () {
  var KEY = 'ikea-room-tutorial-seen', SHOW_MS = 4000, FADE_MS = 450;
  var force = /[?&]tut\b/.test(location.search);
  try { if (!force && localStorage.getItem(KEY)) return; } catch (e) {}

  var CSS =
    '.rtut{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;gap:20px;pointer-events:none;opacity:0;transition:opacity ' + FADE_MS + 'ms ease;font-family:Pretendard,sans-serif}' +
    '.rtut.on{opacity:1}' +
    '.rtut-c{display:flex;flex-direction:column;align-items:center;gap:12px;width:188px;padding:22px 16px 18px;box-sizing:border-box;border-radius:18px;background:rgba(20,20,20,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:#fff}' +
    '.rtut-c p{margin:0;font-size:16px;font-weight:600;letter-spacing:-.01em;white-space:nowrap}' +
    '.rtut svg{display:block;width:120px;height:78px;overflow:visible}' +
    /* 드래그: 손가락이 좌우로 끌림 + 양옆 화살표 */
    '.rtut-hand{animation:rtutDrag 2s ease-in-out infinite}' +
    '@keyframes rtutDrag{0%,100%{transform:translateX(-22px)}50%{transform:translateX(22px)}}' +
    '.rtut-arw{opacity:.75}' +
    /* 바닥 이동: 손가락이 톡 누르면 바닥 동그라미가 퍼짐 */
    '.rtut-tap{animation:rtutTap 1.6s ease-in-out infinite}' +
    '@keyframes rtutTap{0%,100%{transform:translateY(-8px)}35%,45%{transform:translateY(0)}}' +
    '.rtut-ring{transform-origin:60px 60px;animation:rtutRing 1.6s ease-out infinite}' +
    '@keyframes rtutRing{0%,35%{transform:scale(.55);opacity:0}45%{opacity:1}100%{transform:scale(1.25);opacity:0}}' +
    '@media (max-width:520px){.rtut{gap:12px}.rtut-c{width:150px;padding:18px 10px 14px}.rtut-c p{font-size:14px}.rtut svg{width:100px;height:66px}}' +
    '@media (prefers-reduced-motion:reduce){.rtut-hand,.rtut-tap,.rtut-ring{animation:none}}';

  /* 손가락 아이콘(위를 가리키는 손) — 끝점이 (0,0) */
  var HAND = '<path d="M0 0c-2.6 0-4.6 2-4.6 4.6v15.6l-2.7-2.6c-1.9-1.8-4.9-1.7-6.6.3-1.5 1.8-1.4 4.4.2 6.1l9.5 10.2c2.4 2.6 5.8 4.1 9.4 4.1h5.4c6.8 0 12.3-5.5 12.3-12.3V15.4c0-2.4-2-4.4-4.4-4.4s-4.4 2-4.4 4.4v-1c0-2.4-2-4.4-4.4-4.4S1.3 12 1.3 14.4V4.6C4.6 2 2.6 0 0 0z" transform="translate(2.6 0)" fill="#fff" stroke="rgba(0,0,0,.35)" stroke-width="1.2" stroke-linejoin="round"/>';

  var MARKUP =
    '<div class="rtut-c"><svg viewBox="0 0 120 78" aria-hidden="true">' +
      '<path class="rtut-arw" d="M14 30l-8 8 8 8M106 30l8 8-8 8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g class="rtut-hand"><g transform="translate(60 26) scale(.85) translate(-2.6 0)">' + HAND + '</g></g>' +
    '</svg><p>드래그해서 둘러보기</p></div>' +
    '<div class="rtut-c"><svg viewBox="0 0 120 78" aria-hidden="true">' +
      '<g transform="translate(0 0) scale(1 .42)" style="transform-origin:60px 60px"><circle cx="60" cy="60" r="30" fill="rgba(255,255,255,.15)" stroke="#fff" stroke-width="5"/><circle class="rtut-ring" cx="60" cy="60" r="30" fill="none" stroke="#fff" stroke-width="4"/></g>' +
      '<g class="rtut-tap"><g transform="translate(60 58) scale(.78) translate(-2.6 0)">' + HAND + '</g></g>' +
    '</svg><p>바닥을 눌러 이동</p></div>';

  var el = null, timer = 0, gone = false;
  function hide() {
    if (gone || !el) return; gone = true; clearTimeout(timer);
    removeEventListener('pointerdown', hide, true); removeEventListener('wheel', hide, { capture: true }); removeEventListener('keydown', onKey, true);
    el.classList.remove('on'); setTimeout(function () { if (el) el.remove(); }, FADE_MS + 50);
  }
  function onKey(e) { if (!/^(Shift|Control|Alt|Meta)$/.test(e.key)) hide(); }
  function show() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.className = 'rtut'; el.setAttribute('role', 'note'); el.setAttribute('aria-label', '조작 안내: 드래그해서 둘러보기, 바닥을 눌러 이동');
    el.innerHTML = MARKUP;
    el.style.setProperty('display', 'flex', 'important');   /* 16평은 구경 전용 화면에서 body 바로 아래 요소를 숨기는 규칙이 있어, 안내만 예외로 보이게 함 */
    document.body.appendChild(el);
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
    addEventListener('pointerdown', hide, true); addEventListener('wheel', hide, { capture: true, passive: true }); addEventListener('keydown', onKey, true);
    timer = setTimeout(hide, FADE_MS + SHOW_MS);
  }
  /* 로딩 화면이 완전히 사라진 뒤에 띄움 */
  var w = setInterval(function () { if (document.getElementById('load')) return; clearInterval(w); setTimeout(show, 250); }, 200);
})();
