// Location & Family 상세페이지 실행기.
// 메인(Room Atlas)의 store-family 방에서 이 페이지(store-family.html)로 들어옵니다.
// 섹션 코드(stores.js)는 예전 창문 뼈대와 같은 규약(BaseSection, update 진행도, this.ctx)으로 그대로 돌아갑니다.
// 렌더러·스크롤은 공통 모듈(Stage, ScrollController)을 그대로 씁니다.
import { Stage } from '../../core/stage.js';
import { ScrollController } from '../../core/scroll.js';
import { StoresSection } from './stores.js?v=20261203';

const root = document.querySelector('.sf-page');
const noop = () => {};
const resolved = () => Promise.resolve();
const exitHref = root.querySelector('.fp-tab-exit').href;
const exit = () => { location.href = exitHref; };

const scroll = new ScrollController();
const stage = new Stage(root.querySelector('.sf-page-stage'));
const ctx = {
  stage,
  scroll,
  flow: { state: { name: 'section' }, goTo: noop, exitSection: exit, on: noop },
  hud: { hint: noop, edge: noop },
  minimap: { show: noop, hide: noop, setActive: noop, setLayout: noop, markVisited: noop, pointAt: noop, routeMarkup: () => '', on: noop },
  character: { show: noop, hide: noop, place: noop, moveTo: resolved, wave: resolved, say: resolved },
  hub: { on: noop },
};

const section = new StoresSection(ctx);
await section._mount(root.querySelector('.sf-page-layer'));
stage.resize();
section._resize(innerWidth, innerHeight);
scroll.setScrub(section.getScrollLength(), 0);
stage.setActive(section);
section._enter();
window.storeFamily = { section, scroll }; // 콘솔 확인용: storeFamily.scroll.scrollTo(0.56)

// 메인 푸터 링크: 주소 끝이 #store / #family-service 면 해당 메뉴 위치에서 시작 (stores.js 의 GO 값과 같음)
const HASH_GO = { '#store': 0.18, '#family-service': 0.72 };
if (location.hash in HASH_GO) scroll.scrollTo(HASH_GO[location.hash], { immediate: true });

addEventListener('resize', () => {
  stage.resize();
  section._resize(innerWidth, innerHeight);
  scroll.setLength(section.getScrollLength());
});

let last = performance.now();
const loop = (now) => {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  scroll.update(dt);
  section._tick(scroll.progress, dt, now / 1000);
  stage.render();
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

// 나가기: 맨 끝에서 더 내리면 메인의 Location & Family 방으로.
// 들어올 때 원이 커지던 것의 반대로 메인이 아이보리 원을 오므림 (원 색은 다크/라이트 모드와 무관)
let leaving = false;
function leaveToRoom() {
  if (leaving) return;
  leaving = true;
  scroll.lock('stores-exit');
  // 공통 탭바가 있으면 메인에서 들어올 때처럼 원이 마우스 자리에서 커지며 나감 (메인은 원을 오므리며 방을 보여 줌)
  if (window.FPLeave) { window.FPLeave(exitHref); return; }
  const url = new URL(exitHref);
  url.searchParams.set('from', 'page');
  location.href = url.href;
}
// 나가는 두 길 모두 같은 전환: ① 공통 탭바의 나가기 아이콘 ② 맨 끝에서 더 내리기
root.querySelector('.fp-tab-exit').addEventListener('click', (e) => { e.preventDefault(); leaveToRoom(); });
scroll.on('overscroll', ({ dir, ratio, fresh }) => {
  if (section.cityOn || dir <= 0) return;
  if (fresh || ratio >= 1) leaveToRoom();   // 맨 끝에서 새로 한 번 내리면 바로 (도착할 때의 관성은 scroll.js 가 무시)
});
addEventListener('pageshow', (e) => { if (e.persisted) { leaving = false; scroll.unlock('stores-exit'); } }); // 뒤로 가기로 돌아온 경우
