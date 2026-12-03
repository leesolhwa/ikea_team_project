const stage=document.querySelector('#stage'), overlay=document.querySelector('#overlay'), frames=[...stage.children];const find=(el,name)=>el.querySelector('[data-name="'+name+'"]');let current=0,detail=false,pos=0,gate=false,last=0,lock=0,raf=0;const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;const width=()=>current===2?8413:7084;const fixed=[];for(const name of ['틀','line','nav','top_right']){let source=name==='line'?find(find(frames[0],'bot_bar'),'line'):find(frames[0],name);if(!source)continue;let shared=source.cloneNode(true);if(name==='틀'){shared=document.createElement('div');for(const grid of frames[0].querySelectorAll('[data-name="틀"]'))shared.append(grid.cloneNode(true))}overlay.append(shared);fixed.push(shared);for(const f of frames){if(name==='line'){find(find(f,'bot_bar')||document.createElement('div'),'line')?.remove()}else if(name!=='top_right'){f.querySelectorAll('[data-name="'+name+'"]').forEach(x=>x.remove())}}}const gridLayer=document.createElement("div");
gridLayer.id="grid-layer";
gridLayer.setAttribute("aria-hidden","true");
stage.before(gridLayer);
gridLayer.append(fixed[0]);
const badge=find(overlay,'top_right');function move(){const sx=innerWidth/1920,sy=innerHeight/(detail?1080:990);
  // Keep glyphs uniformly scaled inside the responsive design canvas.
  const fontScale = Math.min(sx, sy);
  const cardWidthScale = innerWidth < 1440 ? Math.max(760, innerWidth) / 1440 : Math.max(1, sx);
  const photoScale = detail ? fontScale : Math.min(cardWidthScale, sy);
  if (!detail) {
    const captionProgress = Math.max(0, Math.min(1, (innerWidth - 801) / (1200 - 801)));
    const captionRatio = innerWidth <= 760 ? 1 : (16 + 4 * captionProgress) / 20;
    const captionScale = `${captionRatio / sx} ${captionRatio / sy}`;
    stage.style.setProperty("--caption-scale", captionScale);
    overlay.style.setProperty("--caption-scale", captionScale);
    const barScale = Math.max(23.75 / 48, Math.min(1, innerWidth / 960));
    // Offset both centers by the change in the card and bar half-heights.
    const referenceCardScale = Math.min(960 / 1440, sy);
    const cardHalfHeight = (538.38 - 2.02) / 2;
    const barHalfHeight = 71.924 / 2;
    const barOffset = innerWidth >= 960 ? 0 : (
      cardHalfHeight * (photoScale - referenceCardScale) +
      barHalfHeight * (barScale - 1)
    ) / sy;
    stage.style.setProperty("--bar-offset", barOffset + "px");
    overlay.style.setProperty("--bar-offset", barOffset + "px");
    stage.style.setProperty("--bar-scale-x", barScale / sx);
    stage.style.setProperty("--bar-scale-y", barScale / sy);
    overlay.style.setProperty("--bar-scale-y", barScale / sy);
    const row = find(frames[current], "name");
    const active = row.children[current];
    const center = active.offsetLeft + active.offsetWidth / 2;
    row.style.left = `calc(50% - ${center}px)`;
    row.style.transformOrigin = `${center}px center`;
  }
  stage.style.setProperty("--photo-scale-x", photoScale / sx);
  stage.style.setProperty("--photo-scale-y", photoScale / sy);
  stage.style.setProperty("--detail-width", width() + "px");
  document.documentElement.style.setProperty("--text-scale-x", fontScale / sx);
  document.documentElement.style.setProperty("--text-scale-y", fontScale / sy);
  // 나가기 아이콘: 화면이 작아도(모바일) 실제 크기 24px 이상, 찌그러지지 않게 따로 맞춤
  const exitScale = Math.max(fontScale, 24 / 28);
  document.documentElement.style.setProperty("--exit-scale-x", exitScale / sx);
  document.documentElement.style.setProperty("--exit-scale-y", exitScale / sy);
  stage.style.width=(detail?width():1920)+'px';stage.style.height=overlay.style.height=(detail?1080:990)+'px';stage.style.transform='scale('+sx+','+sy+') translateX('+(-pos)+'px)';overlay.style.transform='scale('+sx+','+sy+')';gridLayer.style.transform=overlay.style.transform;
  const nav = find(overlay, "nav");
  const parentScaleY = innerHeight / 990;
  const navFontScale = Math.min(sx, parentScaleY);
  nav.style.transformOrigin = "top left";
  nav.style.transform = "scaleY(" + parentScaleY / sy + ")";
  nav.style.setProperty("--text-scale-x", navFontScale / sx);
  nav.style.setProperty("--text-scale-y", navFontScale / parentScaleY);
  if (detail) updateYellowLines();
  let covered=detail?Math.max(0,pos+1920-(width()-617)):0;document.body.classList.toggle('ending',covered>0);overlay.style.setProperty('--covered',covered+'px');badge.style.visibility=detail?'hidden':'visible'}const entrySpeed = 0.6;
function enterEffect(el, keyframes, duration, easing) {
  if (!el || reduced || detail) return;
  el.animate(keyframes, {duration: duration / entrySpeed, easing, fill: "none"});
}
function animate(el, from) {
  enterEffect(el, [{transform: from}, {transform: "none"}], 650, "cubic-bezier(.2,.8,.2,1)");
}
let transitioning = false;
function transitionSnapshot() {
  const snapshot = document.createElement('div');
  snapshot.className = 'photo-transition-snapshot';
  snapshot.setAttribute('aria-hidden', 'true');
  snapshot.inert = true;
  const style = getComputedStyle(document.documentElement);
  for (const axis of ['x', 'y']) {
    const key = '--text-scale-' + axis;
    snapshot.style.setProperty(key, style.getPropertyValue(key));
  }
  for (const layer of [gridLayer, stage, overlay]) {
    const copy = layer.cloneNode(true);
    if (layer === overlay) copy.style.clipPath = getComputedStyle(layer).clipPath;
    snapshot.append(copy);
  }
  return snapshot;
}
async function transitionDetail(n, opening) {
  if (reduced) { displayFrame(n, opening, true); return; }
  transitioning = true;
  stopOpeningCards();
  const viewport = document.getElementById('viewport');
  const snapshot = transitionSnapshot();
  if (opening) snapshot.querySelectorAll('.photo-mask').forEach(mask => mask.style.visibility = 'hidden');
  else {
    snapshot.style.zIndex = '5';
    displayFrame(n, false, true);
  }
  const masks = [...frames[current].querySelectorAll('.photo-mask')];
  const collapsedClips = {
    left: 'polygon(576px 151.55px, 576px 75.20px, 576px 453.84px, 576px 530.19px)',
    right: 'polygon(576px 75.20px, 576px 151.55px, 576px 530.19px, 576px 453.84px)',
    center: 'polygon(576px 2.02px, 576px 2.02px, 576px 538.38px, 576px 538.38px)'
  };
  const line = document.createElement('div');
  line.className = 'photo-transition-line';
  const secondLine = line.cloneNode();
  const effects = [];
  function play(element, keys, duration) {
    const effect = element.animate(keys, {duration, easing: 'cubic-bezier(.65,0,.35,1)',
      direction: opening ? 'normal' : 'reverse', fill: 'both'});
    effects.push(effect);
    return effect;
  }
  function foldCards() {
    return Promise.all(masks.map(mask => play(mask, [
      {clipPath: getComputedStyle(mask).clipPath},
      {clipPath: collapsedClips[mask.dataset.card], translate: '0px 0px'}
    ], 750).finished));
  }
  function stretchLine() {
    return play(line, [{height: '55vh'}, {height: '100vh'}], 600).finished;
  }
  async function splitLines() {
    line.classList.add('is-split');
    secondLine.classList.add('is-split');
    viewport.append(secondLine);
    const panels = opening ? [stage, overlay] : [snapshot];
    const sliding = panels.map(panel => {
      const extra = panel === stage ? panel.offsetWidth - 1920 : 0;
      const clips = panel === stage
        ? [`inset(0 ${extra + 960}px 0 960px)`, `inset(0 ${extra}px 0 0)`]
        : ['inset(0 50% 0 50%)', 'inset(0)'];
      return play(panel, clips.map(clipPath => ({clipPath})), 1100);
    });
    for (const [edge, target] of [[line, '0%'], [secondLine, '100%']]) {
      sliding.push(play(edge, [{left: '50%'}, {left: target}], 1100));
    }
    await Promise.all(sliding.map(effect => effect.finished));
    secondLine.remove();
    line.classList.remove('is-split');
  }
  detailScrollHint.style.visibility = 'hidden';
  viewport.append(line);
  try {
    if (opening) {
      await foldCards();
      line.style.opacity = '1';
      await stretchLine();
      viewport.append(snapshot);
      displayFrame(n, true, true);
      stage.style.zIndex = '3';
      overlay.style.zIndex = '4';
      await splitLines();
    } else {
      viewport.append(snapshot);
      masks.forEach(mask => mask.style.visibility = 'hidden');
      line.style.opacity = '1';
      await splitLines();
      snapshot.remove();
      await stretchLine();
      line.style.opacity = '0';
      masks.forEach(mask => mask.style.visibility = '');
      await foldCards();
    }
  } finally {
    for (const effect of effects) effect.cancel();
    masks.forEach(mask => mask.style.visibility = '');
    snapshot.remove();
    line.remove();
    secondLine.remove();
    stage.style.zIndex = overlay.style.zIndex = '';
    detailScrollHint.style.visibility = '';
    transitioning = false;
  }
}
function show(n, d) {
  if (transitioning) return;
  if (detail && d && n === current) return;
  const changingMode = detail !== d;
  if (changingMode) hidePhotoCursor();
  if (changingMode) { void transitionDetail(n, d); return; }
  displayFrame(n, d, changingMode);
}let scrollTarget = 0, previousTick = 0, wheelDistance = 0;
const detailScrollHint = document.getElementById('detail-scroll-hint');
const introCurves = {
  xbox_contents: 'M 1050 1230 C 1260 940, 1530 650, 1860 700 C 1990 710, 2100 777, 2183 831',
  Konstrunda_contents: 'M 1160 1220 C 1260 970, 1550 840, 1740 800 C 1850 780, 1950 778, 2022 756',
  Alptall_contents: 'M 1240 -100 C 1280 140, 1540 300, 1710 352 C 1800 380, 1870 397, 1923 385'
};
for (const frame of frames.slice(5)) {
  const contents = frame.querySelector('.v117');
  const curve = introCurves[contents?.dataset.name];
  if (curve) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 2300 1080');
    svg.setAttribute('class', 'detail-intro-curve');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', curve);
    svg.append(path);
    contents.prepend(svg);
  }
  const line = contents?.querySelector('[data-name="front"] [data-name="가로선"]');
  if (line) contents.prepend(line);
}
const yellowLines = frames.slice(5).map(frame => {
  const paths = [...frame.querySelectorAll('.detail-intro-curve path, .detail-yellow-line path')];
  return paths.map(path => {
    const length = path.getTotalLength();
    path.setAttribute('pathLength', '1');
    path.style.strokeDasharray = '1';
    path.style.strokeDashoffset = '1';
    return { path, length };
  });
});
function updateYellowLines() {
  const paths = yellowLines[current];
  if (!paths?.length) return;
  const total = paths.reduce((sum, item) => sum + item.length, 0);
  const progress = Math.max(0, Math.min(1, pos / (width() - 1920 - 617)));
  let drawn = progress * total;
  for (const item of paths) {
    const portion = Math.max(0, Math.min(1, drawn / item.length));
    item.path.style.strokeDashoffset = String(1 - portion);
    drawn -= item.length;
  }
}
// Each source row places the active title third. Align all rows in PS → Christmas order.
const collections = frames.slice(0, 5);
collections.forEach((frame, index) => {
  const row = find(frame, "name");
  const titles = [...row.children];
  const first = (2 - index + titles.length) % titles.length;
  row.append(...titles.slice(0, first));
});
function displayFrame(n,d,opening=false){stopOpeningCards();scrollTarget = 0; previousTick = 0; wheelDistance = 0;const previousFrame = detail ? null : frames[current];cancelAnimationFrame(raf);current=n;detail=d;pos=0;gate=false;detailScrollHint.classList.toggle('is-visible', d);frames.forEach((f,i)=>f.hidden=i!==current+(d?5:0));let f=frames[current+(d?5:0)];const titleRow = !d && find(f, "name");
  if (titleRow) {
    const midpoint = item => item.offsetLeft + item.offsetWidth / 2;
    const selected = midpoint(titleRow.children[current]);
    titleRow.style.translate = "none";
    titleRow.getAnimations().forEach(animation => animation.cancel());
    if (previousFrame && previousFrame !== f && !reduced) {
      const previous = frames.indexOf(previousFrame);
      const origin = midpoint(titleRow.children[previous]);
      titleRow.animate([
        { transform: "translateX(" + (selected - origin) + "px)" },
        { transform: "translateX(0)" }
      ], { duration: 450 / entrySpeed, easing: "cubic-bezier(.22,.75,.25,1)" });
    }
  }badge.innerHTML=find(frames[current],'top_right').innerHTML;for(const el of fixed.slice(0,2))el.style.visibility=d?'hidden':'';for(const el of [...badge.querySelectorAll('p'),...f.querySelectorAll('[data-name=top_left] p,[data-name=bot-right] p')]){if(!el.firstElementChild){let span=document.createElement('span');span.textContent=el.textContent.trim();el.replaceChildren(span)}el.classList.add('cliprow');if(!opening) animate(el.firstElementChild,el.closest('[data-name=bot-right]')?'translateY(-100%)':'translateY(100%)')}for(const name of ['left','right','center']){let child=find(f,name);if(child&&!child.closest('.photo-plane')){let mask=document.createElement('div'),plane=document.createElement('div');mask.className='photo-mask';plane.className='photo-plane';child.before(mask);mask.append(plane);plane.append(child)}
      if (!child) continue;
      const plane = child.closest(".photo-plane");
      const mask = plane.parentElement;
      mask.dataset.card = name;
      mask.querySelector(".previous-photo")?.remove();
      plane.getAnimations().forEach(animation => animation.cancel());
      const previous = previousFrame && find(previousFrame, name)?.closest(".photo-plane");
      if (previous && previous !== plane && !reduced) {
        const behind = previous.cloneNode(true);
        behind.classList.add("previous-photo");
        behind.inert = true;
        behind.setAttribute("aria-hidden", "true");
        plane.before(behind);
        const angle = name === "left" ? -15 : name === "right" ? 15 : 0;
        const localX = name === "left" ? 296 : name === "right" ? -296 : 0;
        const localY = name === "center" ? -538 : 0;
        const radians = angle * Math.PI / 180;
        const dx = localX * Math.cos(radians) - localY * Math.sin(radians);
        const dy = localX * Math.sin(radians) + localY * Math.cos(radians);
        const entry = plane.animate([
          { transform: "translate(" + dx + "px," + dy + "px)" },
          { transform: "translate(0,0)" }
        ], { duration: 650 / entrySpeed, easing: "cubic-bezier(.2,.8,.2,1)" });
        entry.onfinish = entry.oncancel = () => behind.remove();
      }}let thumb=find(f,'thumbnail');if(thumb)thumb.style.zIndex=2;animate(find(f,'title'),'translateX(-420px)');move()}for(const f of frames){for(const n of ['top_right']){let el=find(f,n);if(el)el.hidden=true;if(el)el.style.display='none'}let center=find(f,'center');if(center){let target=center.lastElementChild;target.setAttribute('role','button');target.tabIndex=0;target.setAttribute('aria-label','컬렉션 자세히 보기');target.onclick=()=>show(current,true)}let go=find(f,'go');if(go){go.setAttribute('role','button');go.tabIndex=0;go.onclick=()=>window.open('https://www.ikea.com/kr/ko/','_blank','noopener')}}function easeScroll(time) {
  const elapsed = previousTick ? Math.min(time - previousTick, 64) : 16;
  previousTick = time;
  pos += (scrollTarget - pos) * (1 - Math.exp(-elapsed / 95));
  if (Math.abs(scrollTarget - pos) < 0.5) {
    pos = scrollTarget;
    previousTick = 0;
    gate = pos === width() - 617 - 1920;
  }
  move();
  if (previousTick) raf = requestAnimationFrame(easeScroll);
}
function step(delta, fresh) {
  if (!delta || transitioning) return;
  if (!detail) {
    if (fresh || Math.sign(delta) !== Math.sign(wheelDistance)) wheelDistance = 0;
    wheelDistance += delta;
    if (Math.abs(wheelDistance) >= 30 && performance.now() >= lock) {
      const next = current + Math.sign(delta);
      if (next < 0 || next >= collections.length) {
        wheelDistance = 0;
        return;
      }
      show(next, false);
      lock = performance.now() + 450 / entrySpeed;
    }
    return;
  }
  if (delta > 0) detailScrollHint.classList.remove('is-visible');
  const end = width() - 1920;
  const stop = end - 617;
  if (pos === end && delta > 0 && fresh) {
    exitToMain();
    return;
  }
  if (gate && delta > 0 && !fresh) return;
  if (gate && fresh && delta > 0) scrollTarget = end;
  else {
    const limit = scrollTarget > stop ? end : stop;
    scrollTarget = Math.max(0, Math.min(limit, scrollTarget + delta));
  }
  gate = false;
  if (reduced) {
    pos = scrollTarget;
    gate = pos === stop;
    move();
  } else if (!previousTick) {
    previousTick = performance.now();
    raf = requestAnimationFrame(easeScroll);
  }
}
window.addEventListener("wheel", event => {
  if (event.ctrlKey) return;
  event.preventDefault();
  const now = performance.now();
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerWidth : 1;
  step(delta * units * 1920 / innerWidth, !last || now - last > 130);
  last = now;
}, { passive: false });let x;onpointerdown=e=>x=e.clientX;onpointerup=e=>{if(Math.abs(x-e.clientX)>32)step((x-e.clientX)*1920/innerWidth,true)};onkeydown=e=>{if(e.key==='Escape')show(current,false);if(e.key==='Enter' && !e.target.closest('a[href]')){if(document.activeElement.matches('[role=button]'))document.activeElement.click();else show(current,true)}if(['ArrowLeft','ArrowRight'].includes(e.key))step(e.key==='ArrowRight'?420:-420,true)};overlay.onclick=e=>{let p=e.target.closest('p');if(p){let n=['alptall','xbox','ps','christmas','konstrunda'].findIndex(k=>p.textContent.toLowerCase().includes(k));show(n<0?3:n,false)}else show(current,false)};stage.addEventListener('click',e=>{if(!detail&&e.target.closest('[data-name=name]')){let label=e.target.textContent.toLowerCase(),n=['ps','xbox','konstrunda','alptall','christmas'].findIndex(k=>label.includes(k));if(n>=0)show(n,n===current)}});// Apply the uniform image scale to the crop box, keeping its focal crop intact.
for (const frame of frames.slice(5)) {
  for (const image of frame.querySelectorAll('img[src$=".webp"]')) {
    image.closest("[data-node-id]").classList.add("detail-image-slot");
  }
}
const openingEffects = new Set();
function stopOpeningCards() {
  for (const effect of openingEffects) effect.cancel();
  openingEffects.clear();
}
function playOpeningCards() {
  if (reduced) return;
  const openingDelay = 500;
  const sideCardStart = openingDelay + 900;
  const timing = { duration: 1000, delay: sideCardStart, easing: "cubic-bezier(.22,.75,.25,1)", fill: "backwards" };
  function reveal(element, keys, cleanup) {
    const effect = element.animate(keys, timing);
    openingEffects.add(effect);
    effect.onfinish = effect.oncancel = () => {
      openingEffects.delete(effect);
      if (cleanup) cleanup();
    };
  }
  for (const group of [find(frames[0], "top_left"), badge]) {
    const clip = document.createElement("div");
    clip.className = "opening-caption-clip";
    const copy = document.createElement("div");
    copy.className = "opening-caption-copy";
    copy.append(...group.children);
    clip.append(copy);
    group.append(clip);
    reveal(copy, [{ transform: "translateY(54px)" }, { transform: "translateY(0)" }], () => {
      if (clip.parentNode === group) clip.replaceWith(...copy.children);
    });
  }
  const rules = find(overlay, "line").querySelector("img");
  const risingRule = document.createElement("i");
  risingRule.className = "opening-rising-rule";
  rules.parentNode.append(risingRule);
  rules.style.clipPath = "inset(50% 0 0)";
  reveal(risingRule, [{ transform: "translateY(71.924px)" }, { transform: "translateY(0)" }], () => {
    rules.style.clipPath = "";
    risingRule.remove();
  });
  const titles = find(frames[0], "name");
  const band = document.createElement("div");
  band.className = "opening-name-band";
  titles.before(band);
  band.append(titles);
  reveal(band, [
    { clipPath: "inset(911px 0 0)" },
    { clipPath: "inset(839px 0 0)" }
  ], () => band.replaceWith(titles));
  const masks = frames[0].querySelectorAll(".photo-mask");
  for (const mask of masks) {
    const card = mask.dataset.card;
    const center = card === "center";
    const keyframes = center
      ? [
          { clipPath: "polygon(50% 0,50% 0,50% 100%,50% 100%)" },
          { clipPath: getComputedStyle(mask).clipPath }
        ]
      : [
          { transform: "translateX(" + (card === "left" ? 274 : -274) + "px)", opacity: 0 },
          { opacity: 1, offset: 0.12 },
          { transform: "translateX(0)", opacity: 1 }
        ];
    const effect = mask.animate(keyframes, {
      duration: center ? 900 : 820,
      delay: center ? openingDelay : sideCardStart,
      easing: "cubic-bezier(.22,.75,.25,1)",
      fill: "backwards"
    });
    openingEffects.add(effect);
    effect.onfinish = () => openingEffects.delete(effect);
  }
}
onresize = move;
// 메인 푸터 링크: 주소 끝의 #컬렉션 이름으로 들어오면 그 컬렉션부터 (순서: PS 2026, YXSTABY, KONSTRUNDA, ALPTALL, CHRISTMAS)
const HASH_FRAME = { '#ps-2026': 0, '#yxstaby': 1, '#konstrunda': 2, '#alptall': 3, '#christmas': 4 };
displayFrame(HASH_FRAME[location.hash] ?? 0, false, true);
async function startOpening() {
  await document.fonts.ready;
  move();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  playOpeningCards();
  document.documentElement.classList.remove('opening-pending');
}
void startOpening();

// 나가기 아이콘: 상세 전시에서는 컬렉션 목록으로, 목록에서는 메인으로 돌아갑니다.
const exitIcons = '[data-name="iconamoon:exit-thin"]';
for (const icon of document.querySelectorAll(exitIcons)) {
  icon.setAttribute("role", "button");
  icon.tabIndex = 0;
  icon.setAttribute("aria-label", "나가기");
  icon.style.cursor = "pointer";
}
function exitToMain() {
  // 공통 탭바가 있으면 메인에서 들어올 때처럼 원이 마우스 자리에서 커지며 나감
  if (window.FPLeave) return window.FPLeave("../../../index.html?room=ikea-ps");
  location.href = "../../../index.html?room=ikea-ps&from=page";
}
addEventListener("click", e => {
  if (!e.target.closest(exitIcons + ", .fp-tab-exit")) return;   // 공통 섹션 탭바의 나가기도 같은 규칙
  e.preventDefault();
  e.stopPropagation();
  if (transitioning) return;
  if (detail) show(current, false);
  else exitToMain();
}, true);
const photoCursor = document.getElementById("photo-cursor");
// 원이 공통 커서의 6px 점 크기에서 시작하도록 비율 계산 (화면 크기에 따라 원 크기가 바뀜)
function measurePhotoCursor() {
  const size = photoCursor.offsetWidth;
  if (size) photoCursor.style.setProperty("--dot", (6 / size).toFixed(4));
}
measurePhotoCursor();
addEventListener("resize", measurePhotoCursor);
function hidePhotoCursor() {
  photoCursor.classList.remove("is-visible");
  document.body.classList.remove("photo-hover");
}
function updatePhotoCursor(event) {
  if (event.pointerType !== "mouse" || transitioning || detail || !event.target.closest(".photo-mask")) {
    hidePhotoCursor();
    return;
  }
  photoCursor.style.left = event.clientX + "px";
  photoCursor.style.top = event.clientY + "px";
  photoCursor.classList.add("is-visible");
  document.body.classList.add("photo-hover");
}
document.addEventListener("pointermove", updatePhotoCursor);
document.addEventListener("pointerout", event => { if (!event.relatedTarget) hidePhotoCursor(); });
window.addEventListener("blur", hidePhotoCursor);
stage.addEventListener("click", event => {
  if (!detail && event.target.closest(".photo-mask")) show(current, true);
  hidePhotoCursor();
});

// ===== 상세 화면 가구 움직임: 그려지는 노란 선 끝이 가구에 닿으면 '툭' 맞은 듯 살짝 돌아간다 =====
// 노란 선 코드(updateYellowLines)는 건드리지 않고, 같은 진행도 계산으로 선 끝 위치만 따라간다.
const FURNITURE = {
  reach: 36,   // 선이 가구와 이 거리 안으로 지나가면 맞는 것으로 본다
  turn: 4,     // 최종으로 돌아가 있는 각도(도)
};
const furnitureHits = frames.slice(5).map(() => null);
let furnitureDrawn = 0;
// 선 위 점들과 가구마다 선 끝이 닿는 길이를 계산한다 (상세 화면이 보일 때 한 번)
function measureFurniture(index) {
  const frame = frames[index + 5], paths = yellowLines[index];
  if (!paths?.length) return [];
  const art = frame.getBoundingClientRect();
  const kx = art.width / frame.offsetWidth, ky = art.height / frame.offsetHeight;
  if (!kx || !ky) return null;
  const samples = [];
  let offset = 0;
  for (const { path, length } of paths) {
    const m = path.getScreenCTM();
    if (!m) return null;
    for (let l = 0; l <= length; l += 6) {
      // pathLength=1이 걸려 있어도 getPointAtLength는 실제 길이를 쓴다
      const p = path.getPointAtLength(l).matrixTransform(m);
      samples.push({ at: offset + l, x: (p.x - art.left) / kx, y: (p.y - art.top) / ky });
    }
    offset += length;
  }
  const hits = [];
  for (const el of frame.querySelectorAll(".detail-image-slot")) {
    if (el.matches('[data-name="thumbnail"]')) continue;
    const r = el.getBoundingClientRect();
    const padX = r.width * .14 / kx, padY = r.height * .1 / ky;
    const left = (r.left - art.left) / kx + padX, right = (r.right - art.left) / kx - padX;
    const top = (r.top - art.top) / ky + padY, bottom = (r.bottom - art.top) / ky - padY;
    let best = null;
    for (const s of samples) {
      const dx = Math.max(left - s.x, 0, s.x - right), dy = Math.max(top - s.y, 0, s.y - bottom);
      const d = Math.hypot(dx, dy);
      if (!best || d < best.d - .5) best = { d, at: s.at, y: s.y };
      if (d === 0) break;
    }
    // 선이 가구 아래쪽을 지나면 반시계, 위쪽을 지나면 시계 방향으로 돈다
    if (best && best.d <= FURNITURE.reach) hits.push({ el, at: best.at, dir: best.y > (top + bottom) / 2 ? -1 : 1 });
  }
  return hits;
}
// 관성: 목표 각도를 넘어갔다가 몇 번 출렁이며 자리를 잡는다 (되돌아오지 않음)
function nudgeFurniture(hit, on) {
  const el = hit.el, angle = FURNITURE.turn * hit.dir;
  const from = on ? 0 : angle, to = on ? angle : 0, swing = to - from;
  el.getAnimations().forEach(a => a.cancel());
  el.style.transform = to ? `rotate(${to}deg)` : "";
  if (reduced) return;
  const at = k => ({ transform: `rotate(${from + swing * k}deg)` });
  el.animate([
    { ...at(0), easing: "cubic-bezier(.15,.7,.35,1)" },
    { ...at(1.85), offset: .2, easing: "cubic-bezier(.45,0,.55,1)" },
    { ...at(.7), offset: .43, easing: "cubic-bezier(.45,0,.55,1)" },
    { ...at(1.18), offset: .63, easing: "cubic-bezier(.45,0,.55,1)" },
    { ...at(.95), offset: .82, easing: "cubic-bezier(.45,0,.55,1)" },
    at(1)
  ], { duration: on ? 1700 : 1200 });
}
function resetFurniture(index) {
  for (const hit of furnitureHits[index] || []) { hit.el.getAnimations().forEach(a => a.cancel()); hit.el.style.transform = ""; }
  furnitureHits[index] = null;
}
function tickFurniture() {
  furnitureHits.forEach((hits, i) => { if (hits && (!detail || i !== current)) resetFurniture(i); });
  const frame = frames[current + 5];
  if (detail && frame && !frame.hidden && !transitioning) {
    if (!furnitureHits[current]) {
      furnitureHits[current] = measureFurniture(current);
      furnitureDrawn = 0;
    }
    const paths = yellowLines[current];
    if (furnitureHits[current] && paths?.length) {
      // updateYellowLines와 같은 계산: 지금 선이 그려진 길이
      const total = paths.reduce((sum, item) => sum + item.length, 0);
      const drawn = Math.max(0, Math.min(1, pos / (width() - 1920 - 617))) * total;
      const prev = furnitureDrawn;
      for (const hit of furnitureHits[current]) {
        if (prev < hit.at && drawn >= hit.at) nudgeFurniture(hit, true);
        else if (prev >= hit.at && drawn < hit.at) nudgeFurniture(hit, false);
      }
      furnitureDrawn = drawn;
    }
  }
  requestAnimationFrame(tickFurniture);
}
requestAnimationFrame(tickFurniture);
// 창 크기가 바뀌면 위치를 다시 재고, 이미 맞은 가구는 돌아간 상태 그대로 둔다
addEventListener("resize", () => {
  if (!detail || !furnitureHits[current]) return;
  const kept = furnitureDrawn;
  resetFurniture(current);
  furnitureHits[current] = measureFurniture(current);
  for (const hit of furnitureHits[current] || []) if (hit.at <= kept) hit.el.style.transform = `rotate(${FURNITURE.turn * hit.dir}deg)`;
  furnitureDrawn = kept;
});
