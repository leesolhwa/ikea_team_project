// Location & Family — 피그마 시안(예전 이름 S&F_store, S&F_family 프레임)
//
// 스크롤 흐름 (구간 값은 아래 T 에서 한 번에 조정)
//  1. 타이틀      STORE WORLDWIDE → 글자가 벌어지며 선 지구본(원 + 세로 타원)
//  2. 지구본      noart 레퍼런스 지구본(경위선 + 회색 대륙), 매장이 있는 나라마다 남색 점, 제자리 자전 (지구본 클릭 = 바로 한반도로)
//  3. 전환        한반도를 정면으로 돌린 뒤 그대로 확대 (지도 전체를 코드로 그려서 확대해도 깨지지 않음)
//                 대륙 면·경위선은 사라지고 한반도 해안선·도 경계선만 남아 라인 지도가 됨
//  4. 한반도 지도  해안선·도 경계선 라인 + 매장 점 (서울 하나 → 전체). 점에 마우스 = 시안 매장 카드
//     점 클릭 = 그 매장 동네 3D 지도 (오픈스트리트맵 건물·길·하천, 반경 2.2km). 닫기·Esc = 다시 한반도 지도
//  5. FAMILY      시안 FAMILY 화면, 오른쪽 단어 목록이 위로 흐름 (santalarch 방식)
import * as THREE from 'three';
import { BaseSection } from '../../core/BaseSection.js';
import { ease, seg, lerp, clamp } from '../../core/tween.js';
import { STORES, FAMILY } from './data.js';

// ▼ 교체 포인트
const FILES = {
  world: new URL('./data/world.json', import.meta.url).href, // 세계 나라 경계 (Natural Earth 1:50m, 한국·북한 제외, 0.05도 단위 차분 부호화)
  korea: new URL('./data/korea.json', import.meta.url).href, // 한반도 해안선(남해 섬 정리) + 도 경계선 (0.001도 단위 차분 부호화)
  // FAMILY 혜택마다 사진 (FAMILY 목록 순서와 같게: PRICE, HEJ POINT, FOOD, PRESENT, 2 WEEK SERVICE, EVENT, STYLING)
  family: ['price', 'hej', 'food', 'present', 'service', 'event', 'styling'].map((f) => new URL(`../../../assets/images/stores/family/${f}.webp`, import.meta.url).href), // 어느 페이지에서 열어도 맞는 경로
  // 매장 동네 3D 지도 데이터 (매장마다 한 파일, 누를 때만 불러옴)
  // © OpenStreetMap contributors (ODbL). 매장 중심 기준 m 단위 차분 부호화. 다시 받는 방법은 README 참고
  city: (id) => new URL(`./data/city/${id}.json`, import.meta.url).href,
};

/** 매장 동네 3D 지도 모양 (시안 확정값) */
const CITY = {
  fov: 24, dist: 6000, pitch: 60, yaw: 10,          // 카메라: 거리(m) · 내려다보는 각도 · 방향
  sway: [5, 2.5],                                   // 커서를 따라 살짝 도는 정도(도): 좌우 · 위아래
  dive: 1.4,                                        // 지도 → 동네 확대 전환 시간(초)
  shift: 0.15,                                      // 매장 점을 화면 가운데에서 오른쪽으로 (화면 폭 비율)
  fadeIn: 1300, fadeOut: 2150,                      // 이 반경(m)부터 바탕으로 서서히 사라짐
  building: '#f8f6f2', road: '#efece6', water: '#f0ede8', park: '#f8f6f2',
  hemi: 2.7, sun: 0.2,                              // 그림자 약하게 (대비 낮춤)
  road_w: { m: 22, p: 16, t: 11, r: 6, s: 3.5, x: 4 }, // 길 폭(m): 고속도로·큰길·중간길·골목·진입로·철도
};

/** 스크롤 구간 (pin 0~1) */
const T = {
  // 지구본 단계는 서로 겹쳐 이어진다: 커지면서 벌써 한반도 쪽으로 돌기 시작하고, 다 돌아갈 즈음 확대가 시작됨
  // (차례로 하나씩 하면 멈춤 → 돎 → 뚝 멈춤 → 확대로 끊겨 보임)
  // 제목이 벌어지는 동안 지구본이 커지고, 커지는 동안 한반도로 돌고, 도는 동안 확대가 시작됨 (모두 겹쳐서 동시에 진행)
  wire: [0.01, 0.12], grow: [0.04, 0.24], spin: [0.16, 0.24], turn: [0.07, 0.36], reveal: [0.24, 0.46],
  first: [0.44, 0.47], dim: [0.47, 0.51], map: [0.49, 0.64],   // map = 평면 지도에서 매장 점을 고를 수 있는 구간
  family: [0.64, 0.72], list: [0.72, 0.99],
};
const GO = { location: 0.18, info: 0.56, family: 0.72 }; // 메뉴로 이동할 위치
// 제목 ↔ 한반도 지도 자동 이동: 제목에서 한 번 내리면 지구본을 거쳐 지도까지, 지도에서 한 번 올리면 제목까지 저절로 간다
// top = 이 위치 이하에서 내리면 시작, map = 도착 위치(지구본 클릭과 같은 자리), dur = 걸리는 시간(초)
const AUTO = { top: 0.02, map: 0.53, dur: 2.8 };
// 화면 안의 움직임(글자·지구본 크기·회전·확대·지도 점)이 진행도마다 얼마나 일어나는지 미리 재 둔 표.
// 단계마다 따로 천천히 시작·멈추므로 진행도를 일정하게 밀면 중간중간 멈춘 듯 보인다 →
// 움직임이 적은 곳은 빨리, 많은 곳은 천천히 지나가게 해서 전체 움직임이 한 번에 쭉 이어지게 한다
let autoMap = null;
function autoFlowToPin(u) {
  if (!autoMap) {
    const look = (p) => [
      kf(p, storeKeys(250)), kf(p, WORLD_KEYS), kf(p, SIZE_KEYS),   // STORE · WORLDWIDE · 글자 크기
      at(p, T.wire), ease.inOut(at(p, T.grow)), ease.inOut(at(p, T.turn)), ease.inOut(at(p, T.reveal)),
      0.04 * at(p, T.first), 0.04 * at(p, T.dim),   // 지도·점이 나타나는 건 서서히 밝아지는 것뿐이라 비중을 낮춤 (끝에 멈춘 듯 오래 걸리지 않게)
    ];
    const N = 400, rows = [], cum = [0];
    for (let i = 0; i <= N; i++) rows.push(look((AUTO.map * i) / N));
    const span = rows[0].map((_, k) => Math.max(1e-6, Math.max(...rows.map((r) => r[k])) - Math.min(...rows.map((r) => r[k]))) / (k >= 7 ? 0.04 : 1)); // 7·8번 = 지도·점 밝아짐
    for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + 0.03 + rows[i].reduce((s, v, k) => s + Math.abs(v - rows[i - 1][k]) / span[k], 0) * N / 8);
    autoMap = cum.map((c) => c / cum[N]);
  }
  const N = autoMap.length - 1;
  let i = 0; while (i < N - 1 && autoMap[i + 1] < u) i++;
  return (AUTO.map * (i + clamp((u - autoMap[i]) / Math.max(1e-9, autoMap[i + 1] - autoMap[i])))) / N;
}
/** 한 번에 쭉: 바로 출발해서 길게 미끄러지며 스르르 멈춤 (cubic-bezier .3, .1, .2, 1) */
function flow(x) {
  const B = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (B(0.3, 0.2, m) < x) lo = m; else hi = m; }
  return B(0.1, 1, (lo + hi) / 2);
}

// 한반도 지도 이미지 (지구본 정면과 같은 정사영, 3000 × 1400 시안 px, 2배 해상도)
// 중심 (127.8°E, 36.5°N) = (1500, 700), 중심에서 경도 1도 = 150px
const MAP = { w: 3000, h: 1400, cx: 1500, cy: 700, lat0: 36.5, lon0: 127.8, r: 10691.4 };
function mapXY(lat, lon) {
  const p = THREE.MathUtils.degToRad(lat), l = THREE.MathUtils.degToRad(lon - MAP.lon0), p0 = THREE.MathUtils.degToRad(MAP.lat0);
  return [
    MAP.cx + MAP.r * Math.cos(p) * Math.sin(l),
    MAP.cy - MAP.r * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)),
  ];
}

const R = 2;      // 지구본 반지름
const FOV = 30;
const KOREA = { lat: 36.5, lon: 127.8 };
const EUROPE = { lat: 44, lon: 16 };   // 시안 3번 화면에서 정면에 보이는 곳
const DEFAULT = 'pangyo';              // 시안 5번 화면: 처음 보이는 매장 카드
const C = { ivory: '#fcfaf6', line: '#e6e3dd', grat: '#bdb6ab', navy: '#000c44', yellow: '#ffc800', ocean: '#f9f7f2', land: '#dddcd8', edge: '#bebbb5', krEdge: '#b2aea7' };
// 제목 글자 위치(시안 px). 머무는 구간 없이 한 방향으로 계속 흘러가 지구본과 동시에 움직임
// STORE 는 왼쪽 끝 기준 한 곡선으로: 처음엔 오른쪽 끝이 920(가운데 선 왼쪽)에 오게 → 벌어지며 490 → 319 → 115
const storeKeys = (w) => [[T.wire[0], 920 - w], [T.wire[1], 490], [T.grow[1], 319], [T.reveal[1], 115]];
const WORLD_KEYS = [[T.wire[0], 1000], [T.wire[1], 1100], [T.grow[1], 1462], [T.reveal[1], 1522]];
const SIZE_KEYS = [[T.grow[0], 1], [T.grow[1], 0.5]];
/** 구간 값: keys = [[pin, 값], ...] 사이를 부드럽게 잇습니다.
 *  같은 방향으로 이어지는 중간 점에서는 멈추지 않고 그대로 지나감(STORE·WORLDWIDE 가 중간에 멈칫하지 않게). 처음·끝·방향이 바뀌는 점·머무는 구간에서만 멈춤 */
function kf(p, keys) {
  const n = keys.length;
  if (p <= keys[0][0]) return keys[0][1];
  if (p >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (p > keys[i][0]) i++;
  const slope = (j) => (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]);
  const tan = (j) => { // 그 점을 지나는 속도 (단조 3차 보간)
    if (j === 0 || j === n - 1) return 0;
    const a = slope(j - 1), b = slope(j);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const [t0, v0] = keys[i - 1], [t1, v1] = keys[i], h = t1 - t0, s = (p - t0) / h;
  return (2 * s ** 3 - 3 * s ** 2 + 1) * v0 + (s ** 3 - 2 * s ** 2 + s) * h * tan(i - 1) + (-2 * s ** 3 + 3 * s ** 2) * v1 + (s ** 3 - s ** 2) * h * tan(i);
}
const at = (p, [a, b]) => seg(p, a, b);
function latLonToVec3(lat, lon, r) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}
/** 해당 지점이 정면(+Z)에 오게 하는 회전값 */
function yawFor(lat, lon) {
  const v = latLonToVec3(lat, lon, 1);
  return -Math.atan2(v.x, v.z);
}
/** 여러 도형을 한 덩어리로 (그리는 횟수를 줄여 가볍게). 위치·법선만 씀 */
function mergeAll(geos) {
  // 모양이 꼬인 건물 외곽선은 좌표가 NaN 이 될 수 있어 빼고 합침
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g)).filter((g) => !g.attributes.position.array.some(Number.isNaN));
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
const byId = (id) => STORES.find((s) => s.id === id);
const shortName = (s) => s.name.replace(/^이케아 (팝업 )?/, '');

export class StoresSection extends BaseSection {
  static meta = {
    id: 'stores',
    title: 'Location & Family',
    subtitle: '매장 찾기 · IKEA Family',
    owner: '팀원 D',
    color: '#d8d2c2',
    windowImage: 'assets/images/stores/window.svg',
  };
  static css = new URL('./stores.css', import.meta.url).href;
  static use3D = true;
  static pinned = 14;

  template() {
    const pins = STORES.map((s) => {
      const [x, y] = mapXY(s.lat, s.lon);
      return `<button type="button" class="sf-pin${s.type === 'popup' ? ' is-popup' : ''}" data-id="${s.id}" aria-label="${s.name} 매장 정보 보기"
        style="left:${((x / MAP.w) * 100).toFixed(3)}%;top:${((y / MAP.h) * 100).toFixed(3)}%"><i></i></button>`;
    }).join('');
    const list = FAMILY.map((w) => `<li>${w}</li>`).join('');
    return /* html */ `
      <div class="sf-reveal">
        <figure class="sf-map" aria-label="이케아 국내 매장 지도">
          <svg class="sf-krsvg" viewBox="0 0 ${MAP.w} ${MAP.h}" aria-hidden="true"></svg>
          <div class="sf-dots">${pins}</div>
        </figure>
      </div>

      <section class="sf-family" aria-label="IKEA Family 혜택">
        <p class="sf-offers">Store offers<br />IKEA Family</p>
        <figure class="sf-photo">${FILES.family.map((src, i) => `<img src="${src}" alt="${FAMILY[i]} 혜택 사진" class="${i ? '' : 'is-on'}" />`).join('')}</figure>
        <h3 class="sf-special">Special</h3>
        <ul class="sf-list">${list}</ul>
      </section>

      <div class="sf-scroll-cue" aria-hidden="true"><span>SCROLL</span><i></i></div>

      <div class="sf-layer sf-titles" aria-hidden="true">
        <p class="sf-word sf-w1">Store</p>
        <p class="sf-word sf-w2"><span class="cur">Worldwide</span><span class="alt">Korea</span></p>
      </div>

      <div class="sf-layer sf-grid" aria-hidden="true">
        <i class="sf-h top"></i><i class="sf-h mid"></i>
        <i class="sf-vl v1"></i><i class="sf-vl v2"></i><i class="sf-vl v3"></i>
      </div>

      <nav class="sf-layer sf-nav" aria-label="Location & Family 진행">
        <span class="sf-navbg"></span>
        <span class="sf-bar"></span>
        <button type="button" data-go="${GO.location}" style="left:calc(560 * var(--u))">Store location</button>
        <button type="button" data-go="${GO.info}" style="left:calc(959 * var(--u))">Store information</button>
        <button type="button" data-go="${GO.family}" style="left:calc(1360 * var(--u))">IKEA Family service</button>
      </nav>

      <div class="sf-city" aria-hidden="true"></div>
      <button type="button" class="sf-close">지도로 돌아가기 <i></i></button>
      <p class="sf-osm">지도 데이터 © OpenStreetMap contributors</p>

      <article class="sf-card" aria-live="polite">
        <div><h3></h3><p></p></div>
        <button type="button" class="sf-go">매장 주변 둘러보기 <i aria-hidden="true">→</i></button>
        <a class="sf-more" target="_blank" rel="noopener">View more <i aria-hidden="true">↗</i></a>
      </article>
    `;
  }

  init() {
    this.dom = {
      scrollCue: this.$('.sf-scroll-cue'),
      w1: this.$('.sf-w1'), w2: this.$('.sf-w2'), cur: this.$('.sf-w2 .cur'), alt: this.$('.sf-w2 .alt'),
      v1: this.$('.sf-vl.v1'), v2: this.$('.sf-vl.v2'), v3: this.$('.sf-vl.v3'), mid: this.$('.sf-h.mid'),
      bar: this.$('.sf-bar'), nav: this.$('.sf-nav'), grid: this.$('.sf-grid'), navBtns: this.$$('.sf-nav button'),
      reveal: this.$('.sf-reveal'), map: this.$('.sf-map'), krsvg: this.$('.sf-krsvg'), dots: this.$('.sf-dots'),  pins: this.$$('.sf-pin'),
      card: this.$('.sf-card'), cardName: this.$('.sf-card h3'), cardAddr: this.$('.sf-card p'), more: this.$('.sf-more'), go: this.$('.sf-go'),
      city: this.$('.sf-city'), close: this.$('.sf-close'), osm: this.$('.sf-osm'),
      family: this.$('.sf-family'), photo: this.$('.sf-photo'), photos: this.$$('.sf-photo img'), special: this.$('.sf-special'), words: this.$$('.sf-list li'), list: this.$('.sf-list'),
    };

    this.camera.fov = FOV;
    this.camera.updateProjectionMatrix();
    this.scene.background = null; // 캔버스를 투명하게: 뒤에 깐 격자선이 비쳐 보이게 (배경색은 화면 바탕이 담당)
    this.hemi = new THREE.HemisphereLight('#ffffff', '#cfc9bd', 1.35);
    this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fffaf0', 1.9);
    sun.position.set(-0.55, 1, 0.35);
    this.scene.add(sun);
    this.cityK = 0; // 0 = 한반도 지도, 1 = 매장 동네 3D
    this.cityOn = false;
    this.far0 = this.camera.far;
    this.buildGlobe();

    this.spin = yawFor(EUROPE.lat, EUROPE.lon);
    this.from = null;
    this.pickStore(byId(DEFAULT) || STORES[0]);

    // 평면 지도 핀: 마우스 = 카드, 클릭 = 매장 정보 패널로
    this.dom.pins.forEach((b) => {
      const store = byId(b.dataset.id);
      const show = () => { if (this.cityOn) return; clearTimeout(this.hideT); this.pickStore(store); this.hovering = true; }; // 동네 지도 중엔 숨은 점에 반응 안 함
      const hide = () => this.hideCard();
      b.addEventListener('pointerenter', () => { show(); this.prepareCity(store).catch(() => {}); }); // 올려 둘 때 동네 지도 미리 만들어 둠
      b.addEventListener('focus', show);
      b.addEventListener('pointerleave', hide);
      b.addEventListener('blur', hide);
      b.addEventListener('click', (e) => { e.stopPropagation(); show(); this.openCity(store); }); // 클릭 = 그 매장 동네 3D 지도
    });
    // 카드 위로 마우스를 옮겨도 유지 (VIEW MORE 를 누를 수 있게)
    this.dom.card.addEventListener('pointerenter', () => clearTimeout(this.hideT));
    this.dom.card.addEventListener('pointerleave', () => this.hideCard());
    // 지구본이 자전 중일 때 클릭 → 바로 한반도로
    this.el.addEventListener('click', (e) => {
      if (this.pin > T.grow[0] && this.pin < T.turn[0] && this.ctx.stage.pick(e, this.camera, [this.globeHit])) this.ctx.scroll.scrollTo(T.dim[1] + 0.02);
    });
    this.dom.navBtns.forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.closeCity(); this.ctx.scroll.scrollTo(+b.dataset.go); }));
    // 동네 지도: 커서 위치를 기억해 두고 매 프레임 카메라가 천천히 따라감
    this.mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    this.el.addEventListener('pointermove', (e) => {
      this.mouse.x = (e.clientX / this.vw) * 2 - 1;
      this.mouse.y = (e.clientY / this.vh) * 2 - 1;
    });
    this.dom.close.addEventListener('click', (e) => { e.stopPropagation(); this.closeCity(); });
    // 클릭 유도 버튼: 지금 카드에 보이는 매장(기본 광명점)의 동네 지도로. 휴대폰은 마우스를 올려 볼 수 없어서 점을 누를 수 있다는 걸 알려 주는 역할도 함
    this.dom.go.addEventListener('click', (e) => { e.stopPropagation(); const st = this.selected || byId('gwangmyeong'); this.prepareCity(st).catch(() => {}); this.openCity(st); });
    this.onKey = (e) => { if (e.key === 'Escape' && this.cityOn) { e.preventDefault(); e.stopPropagation(); this.closeCity(); } }; // Esc: 창을 닫지 않고 지도로만 돌아감
    // 격자선은 항상 콘텐츠 뒤 배경: 3D 캔버스보다도 아래층으로 옮김 (같은 .sec-stores 변수·스타일을 쓰도록 감싸서)
    this.under = document.createElement('div');
    this.under.className = 'sec-stores sf-under';
    this.under.setAttribute('aria-hidden', 'true');
    this.under.append(this.dom.grid);
    const cv = this.ctx.stage?.canvas;
    if (cv?.parentNode) cv.parentNode.insertBefore(this.under, cv); else this.el.prepend(this.under);
    this.under.hidden = true;
    this.resize(window.innerWidth, window.innerHeight);
    document.fonts?.ready.then(() => this.fitFamily());
  }

  enter() {
    this.under.hidden = false;
    this.fitFamily(); // 숨겨져 있을 때는 폭을 못 재므로 보일 때 다시 맞춤
    window.addEventListener('keydown', this.onKey, true);
  }

  /* ---------------- 매장 동네 3D 지도 ---------------- */
  loadCity(id) {
    this.cityData ??= new Map();
    if (!this.cityData.has(id)) {
      this.cityData.set(id, fetch(FILES.city(id)).then((r) => r.json()).catch((err) => { this.cityData.delete(id); throw err; }));
    }
    return this.cityData.get(id);
  }

  async openCity(store) {
    if (this.cityOn && this.cityStore === store) return;
    // 확대 시작점: 지금 화면에서 누른 매장 점 자리 (지도는 이 점을 붙잡고 확대됨)
    if (this.cityK === 0) {
      const pin = this.dom.pins.find((b) => b.dataset.id === store.id).getBoundingClientRect();
      const map = this.dom.map.getBoundingClientRect();
      this.dive = { p0: [pin.left + pin.width / 2, pin.top + pin.height / 2], map: [map.left, map.top] };
    }
    this.cityOn = true;
    this.cityStore = store;
    this.ctx.scroll.lock('stores-city'); // 3D 지도를 보는 동안 스크롤로 다른 장면으로 넘어가지 않게
    this.pickStore(store);
    if (this.cityId === store.id) return;
    try {
      const group = await this.prepareCity(store);
      if (this.cityStore !== store) return; // 불러오는 사이 다른 매장을 눌렀으면 버림
      this.useCity(group, store);
    } catch (err) {
      console.warn('[stores] 동네 지도를 불러오지 못했습니다:', err);
      this.closeCity();
    }
  }

  /** 동네 3D 지도를 만들어 보관해 둠 (한 번 만든 매장은 다시 만들지 않음 → 누를 때 멈칫하지 않음) */
  prepareCity(store) {
    this.cities ??= new Map();       // 매장 id → 만들어지는 중이거나 다 만든 지도 (같은 매장을 두 번 만들지 않음)
    this.cityGroups ??= new Set();   // 다 만든 지도 (정리할 때 씀)
    if (!this.cities.has(store.id)) {
      const gen = this.cityGen || 0;
      const job = (async () => {
        const group = await this.buildCity(await this.loadCity(store.id), store);
        if (gen !== (this.cityGen || 0)) { group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); throw new Error('stale'); } // 만드는 사이 페이지를 떠났으면 버림
        group.visible = false;
        this.scene.add(group);
        this.cityGroups.add(group);
        return group;
      })();
      job.catch(() => this.cities.get(store.id) === job && this.cities.delete(store.id));
      this.cities.set(store.id, job);
    }
    return this.cities.get(store.id);
  }

  /** 보관해 둔 동네 지도 중 하나를 지금 보여 줄 지도로 */
  useCity(group, store) {
    if (this.city && this.city !== group) this.city.visible = false;
    const u = group.userData;
    this.city = group; this.cityId = store.id;
    this.cityMats = u.mats; this.cityBuildings = u.buildings; this.cityMarks = [new THREE.Vector3(0, 0, 0)];
    this.dom.city.innerHTML = `<span class="sf-cpin${store.type === 'popup' ? ' is-popup' : ''}"></span>`;
    this.cityEls = [...this.dom.city.children];
  }

  /** 지도를 보고 있는 동안 쉬는 틈에 매장 동네 지도를 하나씩 미리 만들어 둠 */
  prebuildCities() {
    if (this.prebuilding) return;
    this.prebuilding = true;
    const queue = [...STORES];
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    const next = () => {
      const store = queue.shift();
      if (!store || !this.prebuilding) { this.prebuilding = false; return; }
      this.prepareCity(store).catch(() => {}).finally(() => idle(next, { timeout: 1500 }));
    };
    idle(next, { timeout: 1500 });
  }

  closeCity() {
    if (!this.cityOn) return;
    this.cityOn = false;
    this.hovering = false;
    this.ctx.scroll.unlock('stores-city');
  }

  disposeCity() {
    this.prebuilding = false;
    this.cityGen = (this.cityGen || 0) + 1; // 만드는 중인 지도는 다 만들어지면 버려짐
    for (const group of this.cityGroups || []) {
      this.scene.remove(group);
      group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    }
    this.cityGroups?.clear();
    this.cities?.clear();
    this.city = null;
    this.cityId = null;
  }

  /** 동네 지도 만들기. 한 번에 다 만들면 큰 동네(대구 등)는 0.2초 가까이 화면이 멈추므로, 조금씩 나눠 만들며 화면을 계속 그리게 함 */
  async buildCity(data, store) {
    let t0 = performance.now();
    const breathe = async () => { if (performance.now() - t0 > 6) { await new Promise((r) => requestAnimationFrame(() => r())); t0 = performance.now(); } };
    const group = new THREE.Group();
    const mats = [];
    let buildings = new THREE.Group(); // 건물이 하나도 없는 동네 대비
    // 반경이 멀어질수록 투명해지는 재질 (가장자리가 바탕으로 녹아듦, 뒤 격자선이 비침)
    const fadeMat = (mat) => {
      mat.transparent = true;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uFade = { value: new THREE.Vector3(CITY.fadeIn, CITY.fadeOut, 0) };
        mat.userData.sh = sh;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vCityXZ;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCityXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vCityXZ;\nuniform vec3 uFade;')
          .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(uFade.x, uFade.y, length(vCityXZ));');
      };
      mats.push(mat);
      return mat;
    };
    // 차분 부호화 풀기: "머리:x,y dx,dy ..." 를 ; 로 이어 붙인 문자열
    const decode = (str, head) => (str ? str.split(';') : []).filter(Boolean).map((t) => {
      const m = t.match(head);
      let x = 0, y = 0;
      const pts = m[2].split(' ').map((q, i) => {
        const [dx, dy] = q.split(',').map(Number);
        x = i ? x + dx : dx; y = i ? y + dy : dy;
        return [x, y];
      });
      return [m[1], pts];
    });

    // 바닥: 공원 → 하천 → 길 순서로 얇게 (건물보다 먼저 그려서 항상 건물 아래)
    const flat = async (str, color, order) => {
      const geos = [];
      for (const [, pts] of decode(str, /^()(.*)$/)) {
        await breathe();
        if (pts.length < 3) continue;
        const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y))));
        g.rotateX(-Math.PI / 2);
        geos.push(g);
      }
      if (!geos.length) return;
      const mesh = new THREE.Mesh(mergeAll(geos), fadeMat(new THREE.MeshBasicMaterial({ color, depthWrite: false, side: THREE.DoubleSide })));
      mesh.renderOrder = order;
      group.add(mesh);
    };
    await flat(data.g, CITY.park, 1);
    await flat(data.w, CITY.water, 2);
    const pos = [];
    for (const [c, pts] of decode(data.r, /^([a-z]?)(.*)$/)) {
      await breathe();
      const w = (CITY.road_w[c] || 5) / 2;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        const L = Math.hypot(bx - ax, by - ay) || 1, nx = (-(by - ay) / L) * w, ny = ((bx - ax) / L) * w;
        pos.push(ax + nx, 0, ay + ny, ax - nx, 0, ay - ny, bx - nx, 0, by - ny, ax + nx, 0, ay + ny, bx - nx, 0, by - ny, bx + nx, 0, by + ny);
      }
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const road = new THREE.Mesh(g, fadeMat(new THREE.MeshBasicMaterial({ color: CITY.road, depthWrite: false, side: THREE.DoubleSide })));
      road.renderOrder = 3;
      group.add(road);
    }

    // 건물: 높이를 모르면 면적·종류로 짐작 (a = 아파트, h = 주택)
    const geos = [];
    for (const [head, pts] of decode(data.b, /^(\*?\d*[ah]?):(.*)$/)) {
      await breathe();
      if (pts.length < 3) continue;
      const shape = pts.map(([x, y]) => new THREE.Vector2(x, -y));
      let h = parseInt(head.replace('*', ''), 10) || 0;
      if (!h) {
        const A = Math.abs(THREE.ShapeUtils.area(shape));
        h = head.endsWith('a') ? 55 : head.endsWith('h') ? 7 : A > 5000 ? 24 : A > 1500 ? 16 : A > 300 ? 11 : 7;
      }
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(shape), { depth: h, bevelEnabled: false, curveSegments: 1 });
      g.rotateX(-Math.PI / 2);
      g.deleteAttribute('uv');
      geos.push(g);
    }
    if (geos.length) {
      const b = new THREE.Mesh(mergeAll(geos), fadeMat(new THREE.MeshLambertMaterial({ color: CITY.building })));
      b.renderOrder = 4;
      group.add(b);
      buildings = b; // 전환 때 바닥에서 솟아오름 (높이만 키움)
    }
    // 재질·건물은 지도마다 보관 (보여 줄 때 useCity 가 꺼내 씀). 화면 표시는 매장 점만 — useCity 에서
    group.userData = { mats, buildings };
    return group;
  }

  /* ---------------- 지구본 ---------------- */
  buildGlobe() {
    this.tilt = new THREE.Group();
    this.globe = new THREE.Group();
    this.tilt.add(this.globe);
    this.scene.add(this.tilt);

    // 뒤쪽 선·핀을 가리는 투명 구 (깊이만 씀) — 클릭 판정에도 사용
    this.globeHit = new THREE.Mesh(new THREE.SphereGeometry(R * 0.998, 64, 48), new THREE.MeshBasicMaterial({ colorWrite: false }));
    this.globeHit.renderOrder = -1;
    this.globe.add(this.globeHit);

    // 카메라를 보는 평면 요소: 테두리 원 · 시안 2번 세로 타원
    this.face = new THREE.Group();
    this.scene.add(this.face);
    const circle = [];
    for (let i = 0; i <= 128; i++) { const a = (i / 128) * Math.PI * 2; circle.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0)); }
    const circleGeo = new THREE.BufferGeometry().setFromPoints(circle);
    this.rimMat = new THREE.LineBasicMaterial({ color: C.line, transparent: true, opacity: 0, depthTest: false });
    this.ovalMat = new THREE.LineBasicMaterial({ color: C.line, transparent: true, opacity: 0, depthTest: false });
    const rim = new THREE.Line(circleGeo, this.rimMat);
    const oval = new THREE.Line(circleGeo, this.ovalMat);
    oval.scale.x = 0.5;
    rim.renderOrder = oval.renderOrder = 3;
    this.face.add(rim, oval);
    // 둥근 위도선 (30도 간격, 살짝 내려다본 모양, 앞쪽 절반만) — 다음 장면 지구본의 경위선과 이어지게
    const lat = [], tl = THREE.MathUtils.degToRad(20);
    for (let d = -60; d <= 60; d += 30) {
      const p = THREE.MathUtils.degToRad(d);
      let prev = null;
      for (let i = 0; i <= 180; i++) {
        const t = (i / 180) * Math.PI * 2;
        const x = R * Math.cos(p) * Math.cos(t), y = R * Math.sin(p), z = R * Math.cos(p) * Math.sin(t);
        const cur = new THREE.Vector3(x, y * Math.cos(tl) - z * Math.sin(tl), y * Math.sin(tl) + z * Math.cos(tl));
        if (prev && prev.z >= 0 && cur.z >= 0) lat.push(prev.x, prev.y, 0, cur.x, cur.y, 0);
        prev = cur;
      }
    }
    const latGeo = new THREE.BufferGeometry();
    latGeo.setAttribute('position', new THREE.Float32BufferAttribute(lat, 3));
    const latLines = new THREE.LineSegments(latGeo, this.ovalMat); // 세로 타원과 같이 나타나고 같이 사라짐
    latLines.renderOrder = 3;
    this.face.add(latLines);

    // 대륙: noart 레퍼런스처럼 바다 + 회색 대륙 + 나라 경계선. 이미지 대신 지도 좌표로 직접 그림
    this.oceanMat = new THREE.MeshBasicMaterial({ color: C.ocean, transparent: true, opacity: 0 });
    this.globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.999, 128, 96), this.oceanMat));
    this.landMat = new THREE.MeshBasicMaterial({ color: C.land, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.krLandMat = this.landMat.clone();
    this.edgeMat = new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0 });
    this.krEdgeMat = new THREE.LineBasicMaterial({ color: C.krEdge, transparent: true, opacity: 0 });
    this.buildMap();
    const grat = [];
    for (let lon = -180; lon < 180; lon += 15) {
      for (let lat = -88; lat < 88; lat += 2) grat.push(latLonToVec3(lat, lon, R * 1.001), latLonToVec3(lat + 2, lon, R * 1.001));
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      for (let lon = -180; lon < 180; lon += 2) grat.push(latLonToVec3(lat, lon, R * 1.001), latLonToVec3(lat, lon + 2, R * 1.001));
    }
    this.gratMat = new THREE.LineBasicMaterial({ color: C.grat, transparent: true, opacity: 0 });
    this.globe.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(grat), this.gratMat));

  }

  /** 세계·한반도 지도를 지도 좌표로 그림 (면 = 경위도 평면에서 삼각형으로 나눈 뒤 잘게 쪼개 구에 붙임, 선 = 0.5도 간격으로 구 위를 따라감) */
  async buildMap() {
    let world, korea;
    try {
      [world, korea] = await Promise.all([fetch(FILES.world).then((r) => r.json()), fetch(FILES.korea).then((r) => r.json())]);
    } catch (err) { console.warn('[stores] 지도 데이터를 불러오지 못했습니다', err); return; }
    const decode = (d, unit) => { // 차분 부호화된 [x, y, dx, dy, ...] → [[경도, 위도], ...]
      const out = [];
      let x = 0, y = 0;
      for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; out.push([x / unit, y / unit]); }
      return out;
    };
    const fill = [], lines = [], krFill = [], krLines = [];
    const add = (a, b) => { for (let i = 0; i < b.length; i++) a.push(b[i]); };
    const fillRings = (rings, out) => {
      const v2 = (r) => r.map(([x, y]) => new THREE.Vector2(x, y));
      const outer = v2(rings[0]), holes = rings.slice(1).map(v2);
      if (outer.length < 3) return;
      let all = outer;
      for (const h of holes) all = all.concat(h);
      const put = (a, b, c, depth) => { // 2.5도보다 긴 변은 반으로 쪼개서 구의 곡면을 따라가게
        const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), m = Math.max(ab, bc, ca);
        if (m > 2.5 && depth < 7) {
          if (m === ab) { const h = a.clone().lerp(b, 0.5); put(a, h, c, depth + 1); put(h, b, c, depth + 1); }
          else if (m === bc) { const h = b.clone().lerp(c, 0.5); put(a, b, h, depth + 1); put(a, h, c, depth + 1); }
          else { const h = c.clone().lerp(a, 0.5); put(a, b, h, depth + 1); put(h, b, c, depth + 1); }
          return;
        }
        for (const p of [a, b, c]) { const v = latLonToVec3(p.y, p.x, R * 1.0004); out.push(v.x, v.y, v.z); }
      };
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outer, holes)) put(all[i], all[j], all[k], 0);
    };
    const strokeRing = (ring, out, r) => {
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
        if (Math.abs(x1 - x2) > 90) continue; // 날짜변경선
        const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 0.5));
        for (let k = 0; k < n; k++) {
          const a = latLonToVec3(lerp(y1, y2, k / n), lerp(x1, x2, k / n), r), b = latLonToVec3(lerp(y1, y2, (k + 1) / n), lerp(x1, x2, (k + 1) / n), r);
          out.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    };
    for (const poly of world) {
      const rings = poly.map((d) => { const r = decode(d, 20); r.push(r[0]); return r; });
      fillRings(rings, fill);
      for (const r of rings) strokeRing(r, lines, R * 1.0008);
    }
    for (const d of korea.coast) {
      const r = decode(d, 1000); r.push(r[0]);
      fillRings([r], krFill);
      strokeRing(r, krLines, R * 1.0009);
    }
    for (const d of korea.inner) strokeRing(decode(d, 1000), krLines, R * 1.0009);
    // 같은 한반도 선을 평면 지도(SVG)에도 그려 둠: 매장을 누를 때 이 그림이 매장 점 쪽으로 확대되며 사라짐
    const svgPath = (r, close) => r.map(([lon, lat], i) => { const [x, y] = mapXY(lat, lon); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('') + (close ? 'Z' : '');
    this.dom.krsvg.innerHTML = `<path d="${[...korea.coast.map((d) => svgPath(decode(d, 1000), true)), ...korea.inner.map((d) => svgPath(decode(d, 1000), false))].join('')}"/>`;
    const mesh = (pos, mat, order, isLine) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const o = isLine ? new THREE.LineSegments(g, mat) : new THREE.Mesh(g, mat);
      o.renderOrder = order;
      this.globe.add(o);
    };
    mesh(fill, this.landMat, 1); mesh(krFill, this.krLandMat, 1);
    mesh(lines, this.edgeMat, 2, true); mesh(krLines, this.krEdgeMat, 3, true);
  }

  /* ---------------- 매장 카드 ---------------- */
  pickStore(s) {
    if (!s || this.selected === s) return;
    this.selected = s;
    const d = this.dom;
    d.cardName.textContent = s.name;
    d.cardAddr.textContent = s.addr;
    d.more.href = s.url; // 동네 지도에서만 보이는 VIEW MORE → 이케아 공식 매장 페이지
    d.more.setAttribute('aria-label', `${s.name} 이케아 매장 페이지 새 창으로 보기`);
    d.pins.forEach((b) => b.classList.toggle('is-sel', b.dataset.id === s.id));
  }

  hideCard() {
    clearTimeout(this.hideT);
    this.hideT = setTimeout(() => { this.hovering = false; }, 220);
  }

  leave() {
    if (this.auto) { this.auto = null; this.ctx.scroll.unlock('stores-auto'); }
    this.under.hidden = true;
    window.removeEventListener('keydown', this.onKey, true);
    this.closeCity();
    this.cityK = 0;
    this.disposeCity();
    this.el.style.cursor = '';
    clearTimeout(this.hideT);
    this.hovering = false;
  }

  resize(w, h) {
    // 휴대폰(760px 이하): 지구본·지도·제목을 화면 정가운데에 세로로 쌓음 (PC 는 시안대로 가로 배치)
    this.mob = w <= 760;
    // 지구본 = 시안 800px: 화면 높이의 74% 이면서 가로의 42% 를 넘지 않게 (정사각형 화면에서도 글자와 안 겹침)
    // 휴대폰은 양옆에 STORE·WORLDWIDE 자리를 남기도록 가로의 52% 로
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    this.D0 = Math.max((2 * R) / (0.741 * 2 * t), (2 * R) / ((this.mob ? 0.52 : 0.417) * 2 * t * (w / h)));
    this.vw = w; this.vh = h;
    const nav = (96 / 1080) * h;
    // 남한 본토(서울 위 ~ 부산·광주 아래, 위도 약 3.25도)가 메뉴 아래 높이를 채우게: 수도권 점 사이가 넉넉해 누르기 쉬움 (제주는 아래로 벗어남, 매장 없음)
    const k = Math.min((h - nav) / 640, w / 900);
    // 휴대폰: 지도는 가로 가운데, 세로는 아래 매장 카드(약 190px)를 뺀 공간의 가운데 → 카드가 남쪽 매장 점을 가리지 않음
    const cx = this.mob ? w / 2 : (936 / 1920) * w, cy = this.mob ? nav + (h - nav - 190) / 2 : nav + (h - nav) / 2;
    Object.assign(this.dom.map.style, {
      width: `${MAP.w * k}px`, left: `${cx - MAP.cx * k}px`, top: `${cy - MAP.cy * k}px`,
      transformOrigin: `${(MAP.cx / MAP.w) * 100}% ${(MAP.cy / MAP.h) * 100}%`,
    });
    this.mapOrigin = this.dom.map.style.transformOrigin;
    // 매장 점마다 마우스가 닿는 영역을 이웃 점과 겹치기 직전까지 넓힘 (최대 지름 120px)
    const xy = this.dom.pins.map((b) => { const st = byId(b.dataset.id); const [x, y] = mapXY(st.lat, st.lon); return [x * k, y * k]; });
    this.dom.pins.forEach((b, i) => {
      let near = Infinity;
      xy.forEach((p, j) => { if (j !== i) near = Math.min(near, Math.hypot(p[0] - xy[i][0], p[1] - xy[i][1])); });
      b.style.setProperty('--hit', `${Math.max(24, Math.min(120, near - 2)).toFixed(0)}px`);
    });
    this.mapAt = { k, cx, cy };
    this.storeW = this.dom.w1.offsetWidth / (w / 1920); // STORE 글자 폭(시안 px)
    this.fitFamily();
  }

  /**
   * 혜택 글씨 크기: 가장 긴 단어(2 WEEK SERVICE)가 화면 오른쪽 끝(여백 56px)에 딱 맞게.
   * 폰트가 늦게 받아지면 폭이 달라지므로 폰트 로드 뒤에 한 번 더 맞춤 (init 참고)
   */
  fitFamily() {
    const d = this.dom, list = d.list;
    if (!list || !d.words.length) return;
    const fpx = parseFloat(getComputedStyle(d.words[0]).fontSize);   // 지금 글자 크기(px)
    const f = fpx / (this.fam || 96);                                // 시안 1px = 화면 몇 px
    const widest = Math.max(...d.words.map((w) => {
      const o = w.style.fontWeight; w.style.fontWeight = 500;         // 줄에 와서 진해졌을 때 기준
      const wd = w.getBoundingClientRect().width; w.style.fontWeight = o; return wd;
    }));
    const left = list.getBoundingClientRect().left;
    const avail = window.innerWidth - left - 56 * (window.innerWidth / 1920);
    if (!(widest > 0 && avail > 0)) return;
    this.fam = Math.max(48, Math.min(128, (fpx * avail) / widest / f));
    this.el.style.setProperty('--fam', this.fam.toFixed(2));
  }

  /* ---------------- 매 프레임 ---------------- */
  /** 제목 ↔ 지도 자동 이동 (AUTO). 이동하는 동안은 스크롤 입력을 잠가 지도를 지나치지 않게 한다 */
  autoPlay(pin, dt) {
    const prev = this.prevPin ?? pin;
    this.prevPin = pin;
    const a = this.auto;
    if (a) {
      a.t = Math.min(1, a.t + dt / AUTO.dur);
      const down = a.to > a.from, u = down ? flow(a.t) : 1 - flow(a.t);   // 올라갈 때도 같은 흐름을 거꾸로
      const gap = (a.from - (down ? 0 : AUTO.map)) * (1 - ease.out(Math.min(1, a.t * 4))); // 시작 자리와 실제 위치의 작은 차이는 처음에 메움
      this.ctx.scroll.scrollTo(autoFlowToPin(u) + gap, { immediate: true });
      if (a.t >= 1) { this.auto = null; this.prevPin = a.to; this.ctx.scroll.unlock('stores-auto'); }
      return;
    }
    const start = (to) => {
      this.auto = { from: pin, to, t: 0 };
      // 올라갈 때: 지구본 회전도 스크롤을 따라 거꾸로 풀리게 (시간으로 끝까지 돌려 두는 값을 비움 → 내려올 때와 똑같은 흐름을 거꾸로)
      if (to < pin) this.turnT = 0;
      this.ctx.scroll.lock('stores-auto'); this.ctx.scroll.scrollTo(pin, { immediate: true });
    };
    if (prev <= AUTO.top && pin > prev + 1e-4 && pin < AUTO.map) start(AUTO.map);                                   // 제목에서 내림
    else if (pin < prev - 1e-4 && prev >= AUTO.map - 0.005 && prev <= AUTO.map + 0.03 && pin > AUTO.top) start(0); // 지도에서 올림
  }

  update({ pin, dt, time }) {
    if (!this.cityOn) this.autoPlay(pin, dt);
    this.pin = pin;
    const d = this.dom;
    const px = (v) => `calc(${v} * var(--u))`;
    this.ctx.minimap?.hide(); // 이 섹션에서는 미니맵을 숨김

    // ---- 구간 진행도 ----
    const wire = at(pin, T.wire);
    const grow = ease.inOut(at(pin, T.grow));
    const turn = ease.inOut(at(pin, T.turn));
    const reveal = ease.inOut(at(pin, T.reveal));
    const fam = ease.inOut(at(pin, T.family));

    // ---- 격자선 · 타이틀 (시안 좌표) ----
    d.v2.style.transform = `translateX(${px(960)})`; // 양옆 세로선(v1·v3)은 아래 지구본 계산 뒤에 지구본 가장자리에 맞춰 둠

    const sz = kf(pin, SIZE_KEYS);
    const x1 = kf(pin, storeKeys(this.storeW || 250));
    const x2 = kf(pin, WORLD_KEYS);
    // 첫 화면에서 Store의 오른쪽 끝과 Worldwide의 왼쪽 끝을 중앙선에서 같은 거리로 맞춘다.
    // STORE 도 WORLDWIDE 처럼 위치 곡선 하나로만 움직임 (두 움직임을 더하면 타이밍이 어긋나 덜컥거림)
    d.w1.style.transform = `translate(${px(x1)}, -50%) scale(${sz})`;
    d.scrollCue.style.opacity = 1 - Math.min(1, pin / T.wire[0]);
    d.w2.style.transform = `translate(${px(x2)}, -50%) scale(${sz})`;
    const swap = ease.inOut(seg(pin, T.reveal[0], T.reveal[1] - 0.02));
    d.cur.style.opacity = 1 - swap;
    d.alt.style.opacity = swap;
    d.w1.style.opacity = d.w2.style.opacity = 1 - fam;

    // ---- 상단 진행 바 (시안: 559 → 960 → 1541) ----
    let bar = lerp(559, 960, ease.inOut(seg(pin, T.reveal[0], T.reveal[1])));
    bar = lerp(bar, 1541, fam);
    d.bar.style.width = px(bar);
    const step = pin < T.reveal[0] + 0.04 ? 0 : pin < T.family[0] + 0.03 ? 1 : 2;
    d.navBtns.forEach((b, i) => b.classList.toggle('is-on', i === step));
    d.nav.classList.toggle('is-family', fam > 0.5);
    d.grid.classList.toggle('is-family', fam > 0.5);

    // ---- 지구본 ----
    const globeOn = fam < 1; // 확대가 끝나도 한반도 선은 3D 그대로 남아 지도가 됨
    this.tilt.visible = globeOn;
    this.face.visible = reveal < 1;
    this.camera.near = 0.01;
    // 지구본 회전: 보이는 동안 늘 동쪽(한반도 쪽)으로 천천히 돌고, 한반도 구간에 들어오면 정면까지 이어서 돌아감.
    // 돌아가는 정도 = max(시간, 스크롤): 스크롤을 멈춰도 2.5초에 걸쳐 저절로 끝까지 돌고, 빨리 스크롤하면 그만큼 빨리 돎 → 멈칫·뚝뚝 없음
    this.turnT = clamp((this.turnT || 0) + (pin > T.turn[0] ? 1 : -1) * (dt / 2.5));
    if (this.auto && this.auto.to < this.auto.from) this.turnT = 0; // 자동으로 올라가는 중: 회전은 스크롤만 따름
    const turnR = Math.max(turn, ease.inOut(this.turnT));
    const korea = yawFor(KOREA.lat, KOREA.lon);
    if (turnR <= 0) this.from = null;
    else if (this.from === null) this.from = this.spin; // 한반도로 돌기 시작한 각도
    const goal = this.from === null ? null : korea + Math.PI * 2 * Math.floor((this.from - korea) / (Math.PI * 2)); // 지금보다 동쪽의 한반도 각도
    if (pin > T.grow[0] && reveal <= 0) {
      this.spin -= dt * 0.1 * (1 - turnR); // 저절로 도는 속도: 한반도에 가까워질수록 줄어 정면에서 멈춤
      if (goal !== null) this.spin = Math.max(this.spin, goal);
    }
    const yaw = goal === null ? this.spin : lerp(this.spin, goal, turnR);
    this.globe.rotation.y = yaw;
    this.tilt.rotation.x = lerp(THREE.MathUtils.degToRad(EUROPE.lat), THREE.MathUtils.degToRad(KOREA.lat), turnR);
    const s = lerp(0.27, 1, grow);
    this.tilt.scale.setScalar(s);

    // 한반도를 돌리며 살짝 다가간 뒤(turn), 한반도로 확대(reveal).
    // 확대 끝 = 지구본 위 한반도가 평면 지도와 같은 크기·같은 자리 (지도는 지구본 정면과 같은 정사영)
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const { k: mk, cx: mx, cy: my } = this.mapAt;
    const unitPx = (MAP.r / R) * mk;                       // 확대 끝에서 지구본 1 단위 = 화면 px
    // 확대는 도는 중에 시작하므로, 그 순간의 거리에서 이어서 다가감 (끊김·튐 없이)
    const gapA = lerp(this.D0, this.D0 * 0.86, turn) - R, gapB = this.vh / 2 / (t * unitPx); // 카메라 ~ 한반도 표면 거리
    const camD = R + gapA * Math.pow(gapB / gapA, reveal); // 일정한 속도로 확대
    const startY = -(574 / 1080 - 0.5) * 2 * this.D0 * t;
    const endPx = this.vh / 2 / (gapB * t);
    this.tilt.position.set(
      lerp(0, (mx - this.vw / 2) / endPx, reveal),
      lerp(lerp(startY, startY * 0.4, turn), -(my - this.vh / 2) / endPx, reveal),
      0,
    );
    this.face.position.copy(this.tilt.position);
    this.face.scale.setScalar(s / Math.sqrt(Math.max(0.05, 1 - ((R * s) / camD) ** 2))); // 원근 보정

    // 양옆 세로선: 늘 지구본의 화면 속 가장자리에 붙어 다님 (선이 따로 움직이면 지구본과 어긋나 앞뒤로 흔들려 보임)
    // 선 지구본이 그려지며(wire) 가운데에서 벌어지고, 확대(reveal) 중엔 확대 직전 자리에 머물다가 FAMILY 에서 시안 자리(250·960)로
    const edgeD = gapA + R;                                                  // 확대를 뺀 카메라 거리
    const edgePx = (Math.tan(Math.asin(Math.min(0.99, (R * s) / edgeD))) / t) * (this.vh / 2);
    const half = (edgePx / (this.vw / 1920)) * ease.inOut(wire);             // 시안 px
    d.v1.style.transform = `translateX(${px(lerp(960 - half, 250, fam))})`;
    d.v3.style.transform = `translateX(${px(lerp(960 + half, 960, fam))})`;
    // 휴대폰 제목: PC 처럼 STORE(왼쪽)·WORLDWIDE(오른쪽)가 가운데 선에서 문처럼 열림.
    // 화면이 좁아서 두 단어가 한 줄에 들어가게 글자를 맞춰 줄이고, 지구본이 커지면 지구본 양옆 남은 폭에 맞춰 더 작아짐.
    // 한반도로 확대되면 지도·매장 카드와 겹치지 않게 사라짐
    if (this.mob) {
      const c = this.vw / 2, open = edgePx * ease.inOut(wire);           // 가운데 선 ~ 지구본 가장자리(문이 열린 폭)
      const g = Math.max(10, open + 8);                                   // 단어 안쪽 끝 ~ 가운데 선
      // 오른쪽 단어는 처음부터 KOREA: STORE 와 글자 수가 같아 가운데 선 기준 좌우가 대칭 (WORLDWIDE 는 길어서 오른쪽으로 치우쳐 보였음)
      d.cur.style.opacity = '0'; d.alt.style.opacity = '1';
      const w1 = d.w1.offsetWidth, w2 = d.alt.offsetWidth || d.w2.offsetWidth;
      const fit = Math.min(1, (c - 10 - 40) / Math.max(w1, w2));          // 첫 화면: 단어 끝이 화면 양쪽에서 40px 안쪽에 오게 (두 단어 같은 크기)
      const side = c - g - 14;                                            // 단어가 쓸 수 있는 폭(화면 끝 여백 14px)
      const s1 = Math.max(0.36, Math.min(fit * sz, side / w1)), s2 = Math.max(0.36, Math.min(fit * sz, side / w2));
      d.w1.style.transformOrigin = '100% 50%'; d.w2.style.transformOrigin = '0 50%';   // 안쪽 끝을 기준으로 줄어듦
      d.w1.style.transform = `translate(${(c - g - w1).toFixed(1)}px, -50%) scale(${s1.toFixed(3)})`;
      d.w2.style.transform = `translate(${(c + g).toFixed(1)}px, -50%) scale(${s2.toFixed(3)})`;
      d.w1.style.opacity = d.w2.style.opacity = ((1 - fam) * (1 - reveal)).toFixed(3);
      const e = open * (1 - fam);
      d.v2.style.transform = `translateX(${c.toFixed(1)}px)`;
      d.v1.style.transform = `translateX(${(c - e).toFixed(1)}px)`;
      this.el.style.setProperty('--sf-line', `${(c - e).toFixed(1)}px`);   // 왼쪽 세로선 자리: 상세 지도 카드·돌아가기가 이 선에 붙음 (PC 처럼)
      d.v3.style.transform = `translateX(${(c + e).toFixed(1)}px)`;
    }

    const globeFade = 1 - ease.inOut(seg(reveal, 0.55, 0.95)); // 확대 끝: 바다·대륙 면·경위선은 사라지고 한반도 선만
    this.oceanMat.opacity = this.landMat.opacity = this.krLandMat.opacity = grow * globeFade;
    this.edgeMat.opacity = this.gratMat.opacity = grow * globeFade;
    this.krEdgeMat.opacity = grow * (1 - fam); // FAMILY 가 올라오면 한반도 선도 사라짐
    this.rimMat.opacity = wire * (1 - reveal);
    this.ovalMat.opacity = wire * (1 - grow);

    this.camera.position.set(0, 0, camD);
    this.camera.lookAt(0, 0, 0);

    this.face.quaternion.copy(this.camera.quaternion);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // ---- 한반도 지도: 확대되는 지구본 위 한반도 자리에 맞춰 붙어서 함께 커짐 ----
    if (reveal > 0 && reveal < 1) {
      this.globe.updateMatrixWorld(true);
      const kp = latLonToVec3(KOREA.lat, KOREA.lon, R).applyMatrix4(this.globe.matrixWorld).project(this.camera);
      const kx = (kp.x * 0.5 + 0.5) * this.vw, ky = (-kp.y * 0.5 + 0.5) * this.vh;
      const nowPx = this.vh / 2 / ((camD - R * s) * t);
      d.map.style.transform = `translate(${(kx - mx).toFixed(1)}px, ${(ky - my).toFixed(1)}px) scale(${(nowPx / endPx).toFixed(4)})`;
    } else {
      d.map.style.transform = '';
    }
    d.reveal.style.opacity = '1'; // 매장 점만 담는 층
    d.reveal.style.visibility = reveal > 0 && fam < 1 ? 'visible' : 'hidden';
    d.reveal.style.opacity = (1 - fam).toFixed(3);

    // ---- 평면 지도 (시안 4·5번) ----
    d.map.classList.toggle('is-on', pin > T.first[0] + 0.01 && pin < T.family[0] + 0.01);
    // 한반도 지도가 펼쳐지면 매장 점이 스크롤과 상관없이 한 번에 톡 나타남 (되돌아가면 다시 사라짐)
    const popOn = pin > T.first[0] && pin < T.family[0] + 0.01;
    this.popK = clamp((this.popK || 0) + (popOn ? 1 : -1) * (dt / 0.45));
    const pk = this.popK, back = 1 + 2.2 * (pk - 1) ** 3 + 1.2 * (pk - 1) ** 2; // 살짝 커졌다 제자리 (ease-out-back)
    d.dots.style.setProperty('--pop', (pk > 0 ? back : 0).toFixed(3));
    // 매장 카드: 지도가 펼쳐져 있는 동안 늘 보임. 아무 점도 가리키지 않으면 광명점 정보(기본), 다른 점을 가리키면 그 매장
    const mapLive = pin > T.first[0] + 0.01 && pin < T.family[0] + 0.01;
    if (mapLive && !this.auto && !this.cities?.size) this.prebuildCities(); // 지도에 도착하면 쉬는 틈에 동네 지도들을 미리 만들어 둠
    if (mapLive && !this.hovering && !this.cityOn && this.selected?.id !== 'gwangmyeong') this.pickStore(byId('gwangmyeong'));
    d.card.classList.toggle('is-on', mapLive);
    d.card.classList.toggle('is-map', mapLive && !this.cityOn); // 지도에서만 '매장 주변 둘러보기' 버튼
    d.pins.forEach((b) => b.classList.toggle('is-sel', mapLive && b.dataset.id === this.selected?.id));

    // ---- IKEA FAMILY ----
    d.family.style.transform = `translateY(${(1 - fam) * 100}%)`;
    d.family.classList.toggle('is-on', fam > 0.95);
    const famIn = ease.out(seg(pin, T.family[0] + 0.02, T.family[1]));
    d.photo.style.clipPath = `inset(0 ${(1 - famIn) * 100}% 0 0)`;
    d.special.style.transform = `translateX(${px((1 - famIn) * -240)})`;
    // 오른쪽 목록이 한 줄로 곧게 위로 올라감(예전 반원 이동은 없앰).
    // SPECIAL 줄에 온 단어만 진해지고, 위·아래 단어는 옅어지며 사라짐
    const ROW = (this.fam || 96) * 1.22 + 6; // 한 줄 간격(시안 px) = 글자 줄높이 + 간격 6
    const SHOW = 2.6; // 줄 위·아래로 보이는 줄 수
    const k = ease.inOut(at(pin, T.list)) * (FAMILY.length - 1);
    // SPECIAL 줄에 온 혜택의 사진으로 바뀜
    const cur = Math.round(k);
    d.photos.forEach((im, i) => im.classList.toggle('is-on', i === cur));
    d.words.forEach((w, i) => {
      const rel = i - k;
      const intro = ease.out(seg(pin, T.family[0] + 0.02 + i * 0.006, T.family[1] + i * 0.006));
      const x = (1 - intro) * (120 + i * 30); // 처음 들어올 때만 오른쪽에서 곧게 밀려 들어옴
      w.style.transform = `translate(${px(x)}, calc(${-k * ROW} * var(--f)))`;
      const b = clamp((0.6 - Math.abs(rel)) / 0.25);              // 줄에 온 단어만 진하게
      const on = b * b * (3 - 2 * b);
      const fade = clamp((SHOW + 0.4 - Math.abs(rel)) / 0.6);      // 줄에서 멀어지면 서서히 사라짐
      w.style.opacity = (fade * (0.35 + 0.65 * on)).toFixed(3);
      w.style.fontWeight = Math.round(200 + 300 * on);
    });

    this.updateCity(dt, fam);
  }

  /**
   * 한반도 지도 ↔ 매장 동네 3D 지도 전환 (두 장이 겹쳐 빨려 들어감, 닫을 때는 거꾸로)
   *  - 한반도 지도(SVG 선)는 누른 매장 점을 붙잡고 8배까지 커지며 흐려짐
   *  - 그 사이 동네 3D 가 3배 먼 곳에서 다가오며 비스듬히 기울어지고, 건물은 바닥에서 솟아오름
   *  - 매장 점은 처음 자리 → 상세지도 자리(가운데보다 오른쪽)로 옮겨 가고, 카메라는 늘 그 점을 봄
   */
  updateCity(dt, fam) {
    const d = this.dom;
    const want = this.cityOn && this.city ? 1 : 0;
    this.cityK = clamp(this.cityK + Math.sign(want - this.cityK) * (dt / CITY.dive));
    const t = this.cityK;
    const sm = (a, b) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
    const on = t > 0 && !!this.city && !!this.dive;

    d.reveal.style.pointerEvents = d.map.style.pointerEvents = t > 0 ? 'none' : '';
    d.close.classList.toggle('is-on', !!this.cityOn); // undefined 면 toggle 이 매 프레임 뒤집히므로 꼭 true/false 로
    d.krsvg.style.opacity = on ? '1' : '0';
    d.pins.forEach((b) => {
      const away = on && b.dataset.id === this.cityStore?.id;
      b.style.visibility = away ? 'hidden' : '';
      b.classList.toggle('no-ping', away); // 다시 보일 때 물결이 중간이 아니라 처음부터 퍼지게
    });
    if (this.city) this.city.visible = on;
    // 조명: 3D 동네일 때만 그림자 약하게
    this.hemi.intensity = on ? CITY.hemi : 1.35;
    this.hemi.groundColor.set(on ? '#e6e3dd' : '#cfc9bd');
    this.sun.intensity = on ? CITY.sun : 1.9;

    const cam = this.camera;
    if (!on) {
      d.map.style.transformOrigin = this.mapOrigin;
      d.dots.style.opacity = '';
      d.city.style.opacity = d.osm.style.opacity = '0';
      if (cam.fov !== FOV) { cam.fov = FOV; cam.far = this.far0; cam.clearViewOffset(); cam.updateProjectionMatrix(); }
      return;
    }

    // 지구본·3D 한반도 선은 끄고, 같은 자리의 SVG 한반도 선이 대신 확대됨
    this.tilt.visible = false; this.face.visible = false;
    d.w1.style.opacity = d.w2.style.opacity = (1 - fam) * (1 - sm(0, 0.25));
    d.card.classList.toggle('is-on', this.cityOn || t > 0.5); // 매장 정보 카드는 계속 보임
    d.card.classList.toggle('is-city', this.cityOn && t > 0.5); // 동네 지도에서는 VIEW MORE 까지
    const { p0, map } = this.dive;
    // 매장 점 자리: PC 는 가운데에서 오른쪽으로(CITY.shift, 왼쪽은 카드 자리).
    // 휴대폰은 매장 점이 화면 정가운데 (카드는 PC 처럼 왼쪽 세로선에 붙어 그 아래)
    const shift = this.mob ? 0 : CITY.shift;
    const p1 = this.mob ? [this.vw / 2, this.vh / 2] : [this.vw * (0.5 + shift), this.vh / 2];
    const mv = sm(0, 0.45);
    const P = [lerp(p0[0], p1[0], mv), lerp(p0[1], p1[1], mv)];
    const s = Math.pow(8, sm(0, 0.6));
    d.map.style.transformOrigin = '0 0';
    d.map.style.transform = `translate(${(P[0] - map[0] - s * (p0[0] - map[0])).toFixed(1)}px, ${(P[1] - map[1] - s * (p0[1] - map[1])).toFixed(1)}px) scale(${s.toFixed(4)})`;
    d.reveal.style.opacity = ((1 - fam) * (1 - sm(0.2, 0.55))).toFixed(3);
    d.dots.style.opacity = (1 - sm(0, 0.3)).toFixed(3); // 다른 매장 점은 먼저 사라짐

    // 동네 3D
    const inn = sm(0.15, 0.5);
    for (const m of this.cityMats) m.opacity = inn;
    this.cityBuildings.scale.y = Math.max(0.001, sm(0.45, 1));
    d.city.style.opacity = '1';
    d.osm.style.opacity = inn.toFixed(3);
    if (this.far0 === undefined) this.far0 = cam.far;
    cam.fov = CITY.fov; cam.near = 10; cam.far = 60000;
    const b = sm(0.15, 1);
    const D = CITY.dist * Math.pow(3, 1 - b);
    const m = this.mouse, follow = 1 - Math.exp(-dt * 2.5); // 커서를 부드럽게 따라감 (다 들어온 뒤에만)
    m.sx += (m.x - m.sx) * follow; m.sy += (m.y - m.sy) * follow;
    const sway = sm(0.8, 1);
    const p = THREE.MathUtils.degToRad(lerp(25, CITY.pitch, b) + m.sy * CITY.sway[1] * sway);
    const a = THREE.MathUtils.degToRad(CITY.yaw * b - m.sx * CITY.sway[0] * sway);
    cam.position.set(D * Math.sin(p) * Math.sin(a), D * Math.cos(p), D * Math.sin(p) * Math.cos(a));
    cam.lookAt(0, 0, 0);
    cam.setViewOffset(this.vw, this.vh, -(P[0] - this.vw / 2), -(P[1] - this.vh / 2), this.vw, this.vh);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // 역 이름 · 매장 점을 3D 위치에 맞춰 붙임 (화면 가운데 근처만)
    const v = new THREE.Vector3();
    const st = sm(0.85, 1).toFixed(3);
    this.cityMarks.forEach((mk, i) => {
      v.copy(mk).project(cam);
      const el = this.cityEls[i];
      const isPin = i === this.cityMarks.length - 1;
      const cx = v.x - shift * 2;
      const off = !isPin && (cx * cx + (v.y * 1.4) ** 2 > 0.55 || v.z > 1);
      el.style.visibility = off ? 'hidden' : '';
      el.style.opacity = isPin ? '1' : st;
      // 지도 점 크기(10px + 둘레 7px)에서 상세지도 점 크기(14px)로. 처음·끝 모양이 지도 점과 똑같아야 바뀌는 순간 깜빡이지 않음
      const k = isPin ? lerp(10 / 14, 1, sm(0.5, 1)) : 1;
      if (isPin) { el.style.setProperty('--k', k.toFixed(4)); el.style.setProperty('--o', sm(0.5, 1).toFixed(3)); }
      el.style.transform = `translate(${((v.x * 0.5 + 0.5) * this.vw).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * this.vh).toFixed(1)}px) scale(${k})`;
    });
  }
}
