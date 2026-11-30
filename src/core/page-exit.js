// 상세페이지 공통 나가기 (일반 스크롤 페이지용)
// 사용법: 상세페이지 <head> 에 한 줄 → <script defer src="../../../src/core/page-exit.js"></script>
//  ① 나가기 아이콘(a.exit, 주소가 index.html?room=…)을 누르면
//  ② 맨 아래까지 내린 뒤 한 번 더 내리면 (새로 시작한 휠 한 번 또는 터치로 한 번 밀기. 도착할 때의 관성은 무시)
//  → 메인의 그 방으로 돌아가고, 메인이 아이보리 원을 점으로 오므리며 방을 보여 줌 (들어갈 때 원이 커지던 것의 반대)
// 스크롤이 없는 페이지(3D 화면 등)는 ② 없이 ①만 동작합니다.
(function () {
  const link = document.querySelector('a.exit[href*="index.html?room="]') || document.querySelector('a[href*="index.html?room="]');
  if (!link) return;
  let leaving = false;
  const go = () => {
    if (leaving) return;
    leaving = true;
    const url = new URL(link.getAttribute('href'), location.href);
    if (window.FPLeave) { window.FPLeave(url.href); return; }   // 공통 탭바가 있으면: 원이 마우스 자리에서 커지며 나감
    url.searchParams.set('from', 'page');
    location.href = url.href;
  };
  link.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    go();
  });

  const doc = document.scrollingElement || document.documentElement;
  const scrollable = () => doc.scrollHeight - innerHeight > 40;
  const atBottom = () => scrollable() && Math.ceil(doc.scrollTop + innerHeight) >= doc.scrollHeight - 2;
  // 맨 아래 도착 직후 관성 무시(ms), 새 스크롤로 보는 입력 간격(ms), 터치로 한 번 밀었다고 보는 양(px)
  const SETTLE = 350, GAP = 160, TOUCH_NEED = 50;
  let arrived = 0, lastWheel = 0, acc = 0, prevDy = 0;
  const push = (dy, fresh, touch) => {
    if (dy <= 0 || !atBottom() || !arrived) { acc = 0; return; }
    if (performance.now() - arrived < SETTLE) return;   // 맨 아래에 막 닿았을 때의 관성은 무시
    if (fresh) { go(); return; }                       // 새로 시작한 휠 한 번 = 나가기 (관성은 fresh 가 아니라 무시)
    if (touch) { acc += dy; if (acc >= TOUCH_NEED) go(); }   // 터치는 한 번 미는 양으로
  };
  addEventListener('wheel', (e) => {
    const now = performance.now(), dy = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
    // 나가기로 세는 스크롤: 잠깐 멈췄다 새로 시작했거나, 휠 한 칸처럼 세기가 줄지 않는 입력(연속으로 굴려도 OK).
    // 점점 약해지는 트랙패드 관성은 세지 않음
    const intent = now - lastWheel > GAP || (dy >= 40 && dy >= prevDy * .98);
    lastWheel = now; prevDy = dy;
    push(dy, intent && arrived && now - arrived >= SETTLE, false);
  }, { passive: true });
  // 맨 아래에 닿은 시각: 실제 스크롤 위치로 판단 (부드러운 스크롤이 바닥에 도착한 순간)
  const track = () => { if (atBottom()) { if (!arrived) arrived = performance.now(); } else { arrived = 0; acc = 0; } };
  addEventListener('scroll', track, { passive: true }); track();
  let touchY = null;
  addEventListener('touchstart', (e) => { touchY = e.touches.length === 1 ? e.touches[0].clientY : null; acc = 0; }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (touchY === null) return;
    const y = e.touches[0].clientY;
    push((touchY - y) * 2, false, true);
    touchY = y;
  }, { passive: true });
  addEventListener('pageshow', (e) => { if (e.persisted) { leaving = false; acc = 0; arrived = 0; lastWheel = 0; prevDy = 0; } });
})();
