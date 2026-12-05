/* 3D 룸(16평·46평) 폰·태블릿 메모리 줄이기
   - 손가락으로 쓰는 화면(폰·태블릿)에서만 동작. 컴퓨터는 그대로.
   - 두 방은 그림(텍스처)만으로 그래픽 메모리를 46평 약 2.3GB, 16평 약 1.25GB 씀 → 폰 브라우저가 감당 못 해 페이지가 꺼졌다 다시 켜지며 로딩이 무한 반복됨
   - 액자 그림·조케(포스터·종이 조케)는 고화질 그대로 둠
   - 46평 모델(…_m.glb)·16평 구운 그림(bk2/m/)은 폰·태블릿용으로 미리 줄여 둔 파일을 받음(큰 그림을 열 때 메모리 순간 폭증 막기)
   - 그 밖에 GPU로 올라가기 직전에 크기를 줄임: 2048 이상 → 1024, 가구의 보조 그림(질감·명암용) → 256. 화면 선명도 배율은 최대 1.5
   - 방 페이지의 다른 모듈보다 먼저 실행되도록 import map 바로 다음에 넣음 */
import * as THREE from 'three';
const MOBILE = matchMedia('(pointer: coarse)').matches;
if (MOBILE) {
  const d = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate');
  const capOf = (tx, s) => { const aux = tx.userData && tx.userData.__aux; if (s >= 2048) return 1024; return aux && s > 256 ? 256 : 0; };      // 폰·태블릿용 모델·그림은 이미 줄여 둔 파일을 받으므로 여기선 2048 이상만 1024로(혹시 남은 큰 그림 대비)
  const KEEP = /(poster_jocae|jocae3d|art_\d|art_moon|pjatteryd)/;      // 액자 그림·조케는 폰에서도 원래 고화질 그대로
  const shrink = tx => { const im = tx.image; if (!im || tx.isDataTexture || tx.isCompressedTexture || tx.isVideoTexture || tx.userData.__shrunk) return;
    if ((im.src && KEEP.test(im.src)) || (im.dataset && im.dataset.keep)) return; const w = im.width || 0, h = im.height || 0, s = Math.max(w, h); if (!s) return;
    const cap = capOf(tx, s); if (!cap || s <= cap) return; const k = cap / s, c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    try { const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); tx.image = c; tx.userData.__shrunk = 1; if (im.close) try { im.close(); } catch (e) {} } catch (e) { return; }
    if (!tx.flipY && window.createImageBitmap) { const prev = tx.onUpdate; tx.onUpdate = function (t) {      // GPU에 올린 뒤 임시 그림판(canvas)을 그림 파일 형태(ImageBitmap)로 바꾸고 비움 — 아이폰은 그림판 메모리 한도(약 384MB)가 따로 있어서
      if (prev) prev.call(this, t); this.onUpdate = prev || null; const self = this; createImageBitmap(c).then(bm => { if (self.image === c) self.image = bm; else bm.close(); c.width = c.height = 0; }).catch(() => {}); }; } };
  if (d && d.set) Object.defineProperty(THREE.Texture.prototype, 'needsUpdate', { configurable: true, get: d.get, set(v) { if (v === true) shrink(this); d.set.call(this, v); } });
  for (const k of ['aoMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap']) {      // 보조 그림 표시: 재질에 붙을 때 표시해 두고 아직 안 올라갔으면 다시 줄임
    for (const M of [THREE.MeshStandardMaterial, THREE.MeshPhysicalMaterial]) { const P = M.prototype; let own = Symbol(k);
      Object.defineProperty(P, k, { configurable: true, get() { return this[own] === undefined ? null : this[own]; }, set(t) { this[own] = t; if (t && t.isTexture) { t.userData.__aux = 1; if (t.image && !t.userData.__shrunk && t.version > 0) { shrink(t); t.version++; } } } }); } }
  const sp = THREE.WebGLRenderer.prototype.setPixelRatio; THREE.WebGLRenderer.prototype.setPixelRatio = function (v) { return sp.call(this, Math.min(v, 1.5)); };
  window.__mobileTex = 1;
}
