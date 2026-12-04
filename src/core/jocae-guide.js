/* =========================================================
   조캐 가이드 (src/core/jocae-guide.js)
   메인(Room Atlas) 방에 도착할 때마다 (기다림 없이 1초 안에 끝남):
   ① (체크포인트 효과 없음) ② 조캐가 그 방 자리에서 '뿅' 튀어오름 → ③ 옆에 두 줄 자막(인사 + 방 설명)
   → 아래로 스크롤하면 ④ 조캐가 뿅 하고 쏙 들어가고 0.25초 뒤 방 이동

   - 조캐는 화면 위에 붙인 그림이 아니라 3D 공간 안(미터 좌표)에 세운 판입니다.
     장면과 같은 카메라·렌즈·깊이로 그리기 때문에 원근(멀면 작게)이 맞고,
     앞에 가구가 있으면 실제로 가려집니다. 화면 크기·비율이 달라도 자리가 어긋나지 않습니다.
   - 그리는 곳: render.js 끝의 window.AtlasOverlay 호출 (장면을 다 그린 뒤 같은 깊이 버퍼 위에 덧그림)
   - 끄려면 index.html 의 jocae-guide 두 줄(CSS, JS)만 지우면 됨
   - 방별 자리는 아래 ROOMS (좌표 단위 m, [x, 높이, z] — scene.js 와 같은 좌표계)
   - 위치 맞출 때: 주소에 ?jcdebug 를 붙이면 JocaeGuide.freeze(초) 로 원하는 순간에 멈춰 볼 수 있음
   ========================================================= */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var DESC = {"about": "이케아의 브랜드/경영철학에 대한 소개입니다.", "ikea-ps": "이케아 시즌/컬렉션을 소개합니다.", "3d-room": "이케아 제품을 3D Room을 통해 실제로 둘러볼 수 있습니다.", "store-family": "이케아 매장 안내와 패밀리 멤버십에 대한 안내입니다.", "restaurant": "이케아에서 판매하는 요리를 소개합니다."};

  /* 방별 자리 (좌표 단위 m, [x, 높이, z] — scene.js 와 같은 좌표계)
     at   : 조캐가 '뿅' 하고 튀어오르는 자리 = 서서 말하는 자리. 높이(y)가 있으면 그 가구 위(의자 좌판·침대)
     pose : 말할 때 그림(assets/images/common/jocae/<pose>.svg)
     side : 자막을 조캐 오른쪽(1) / 왼쪽(-1)에
     face : (선택) 조캐가 보는 쪽. 없으면 자막 쪽을 봄. -1이면 왼쪽을 보며 가리킴
     atM  : (선택) 휴대폰(700px 이하) 전용 자리. 화면 가로 가운데에 오도록 잡은 곳(About·Collection)
     걸어 다니는 구간이 없어서 벽·가구를 지나갈 일이 없음. 자리만 가구와 겹치지 않게 잡으면 됨 */
  var ROOMS = {
    'about':        { l1: 'Hej! 우리 집에 온 걸 환영해요',      pose: '11-welcome',       at: [6.45, 0, 12.7],   side: -1, atM: [6.0, .54, 11.8] },   // PC: 소파 앞 러그 / 휴대폰: 소파 좌석 쿠션 위(러그 위에선 머리 위 자막이 소파 선과 겹쳐 안 보였음. 좌석 높이 .54는 Location 소파와 같음)
    'ikea-ps':      { l1: '여기는 쇼룸이에요, 천천히 둘러봐요', pose: '09-present-right', at: [7.53, .45, 2.71], side: 1, atM: [6.99, .45, 2.71] },   // 의자 좌판 앞 끝 위 (가운데에 서면 앞 모서리 선이 몸 앞을 지나가서 앞 끝에)
    '3d-room':      { l1: '여기는 제 침실이에요',               pose: '13-point-up',      at: [16.25, .82, 3.05], side: 1 },   // 침대 위
    'store-family': { l1: '여기는 패밀리 라운지예요',           pose: '01-marine',        at: [24.16, .54, 10.1], side: 1 },   // 소파 왼쪽 쿠션 위(예전엔 소파 앞에 서서 자막이 매거진 랙을 가렸음)
    'restaurant':   { l1: '배고프죠? 여기는 키친이에요',        pose: '09-present-right', at: [22.35, .77, 2.78], side: 1, face: -1 }   // 식탁 위 미트볼 쟁반 오른쪽. 음식 쪽(왼쪽)을 가리키고 자막은 오른쪽
  };
  var SIZE = .34;                    // 조캐 키(m)
  var POP = .28;                     // 뿅 튀어오르는 시간(초)
  var SC_EXIT = .25;                 // 스크롤 후 조캐가 뿅 사라지고 방을 옮기기까지(초). 사용자를 기다리게 하지 않게 짧게
  // 그림: 푸터 조캐와 같은 원본 벡터 시안(assets/images/common/jocae). 걷기 8장 + 방별 말하는 포즈
  var SRC = './assets/images/common/jocae/';
  var TW = 512, TH = 512;            // 벡터를 512×512(가운데 468×512)로 그려 씀. 2의 거듭제곱 크기라 축소 단계(밉맵)를 만들어 작게 보여도 선이 깨지지 않음
  var LINE = 1.25;                   // 원본 선 굵기(8)를 살짝만 굵게(작게 보여도 선이 끊기지 않을 정도)
  var SPR = {};                      // 이름 → {tex, top, bottom} (픽셀, 위·아래 끝)

  // ── 화면 요소(자막·체크포인트) ─────────────────────────────
  var root = document.createElement('div');
  root.id = 'jocae';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="jc-sub"><b></b><span></span><i></i></div><div class="jc-cp"></div>';
  var live = document.createElement('p');      // 화면 읽기 프로그램용 (자막 내용을 한 번에 읽어 줌)
  live.className = 'jc-sr'; live.setAttribute('aria-live', 'polite');
  var sub = root.querySelector('.jc-sub'), cp = root.querySelector('.jc-cp');

  function cl(x) { return Math.max(0, Math.min(1, x)); }
  function seg(t, a, b) { return cl((t - a) / (b - a)); }
  function eo(x) { return 1 - Math.pow(1 - x, 3); }
  function eio(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function eob(x) { var c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }   // 살짝 넘쳤다 돌아오는 곡선(뿅)

  // ── 카메라 투영 (render.js 셰이더와 같은 식) ─────────────────
  var V0 = null;   // 마지막으로 그린 카메라
  function view(p, c) {
    var cam = c.cam, x0 = p[0] - cam.x, y0 = p[1] - c.eyeY, z0 = p[2] - cam.z;
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var x = x0 * cy + z0 * sy, z = x0 * sy - z0 * cy, y = y0 * cp - z * sp;
    z = z * cp + y0 * sp;
    return [x, y, z];
  }
  function project(p, c) {        // → 화면 좌표(CSS px) [x, y, 카메라와의 깊이]
    c = c || V0; if (!c) return null;
    var v = view(p, c), r = c.cam.roll || 0, rc = Math.cos(r), rs = Math.sin(r);
    var qx = (v[0] * rc - v[1] * rs) * c.lens[0], qy = (v[0] * rs + v[1] * rc) * c.lens[1];
    var z = Math.max(.05, v[2]), nx = qx / z, ny = qy / z;
    if (c.barrel) { var ax = nx * c.lens[1] / c.lens[0], r2 = (ax * ax + ny * ny) * .5; nx *= 1 + c.barrel * r2; ny *= 1 + c.barrel * r2; }
    var W = world.clientWidth, H = world.clientHeight;
    return [(nx + 1) / 2 * W, (1 - ny) / 2 * H, v[2]];
  }

  // ── 3D 판(조캐 그림) 그리기 ─────────────────────────────────
  var G = null, world = null;
  function setupGL(gl) {
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; }
    var pr = gl.createProgram();
    // 꼭짓점 변환은 render.js 와 똑같이(시선·렌즈·배럴 왜곡). 깊이만 2cm 앞으로 당겨 바닥·러그에 발이 묻히지 않게
    gl.attachShader(pr, sh(gl.VERTEX_SHADER,
      'attribute vec3 pos;attribute vec2 uv;uniform vec3 eye;uniform vec4 rot;uniform vec2 lens;uniform vec2 roll;uniform float barrel;varying vec2 vUv;' +
      'void main(){vec3 p=pos-eye;float x=p.x*rot.x+p.z*rot.y;float z=p.x*rot.y-p.z*rot.x;float y=p.y*rot.z-z*rot.w;z=z*rot.z+p.y*rot.w;' +
      'vec2 q=vec2((x*roll.x-y*roll.y)*lens.x,(x*roll.y+y*roll.x)*lens.y);' +
      'if(barrel>0.&&z>.05){vec2 n=q/z;float r2=dot(n*vec2(lens.y/lens.x,1.),n*vec2(lens.y/lens.x,1.))*.5;q=n*(1.+barrel*r2)*z;}' +
      'vUv=uv;gl_Position=vec4(q,(z-.02)*1.002-0.08008,z);}'));
    // 몸(시안의 파란색·칠한 안쪽) = 장면 바탕색으로 꽉 채움(뒤 선이 안 비침), 선 = 흰색(밝은 화면은 장면 선 색). 번짐 없음
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER,
      'precision mediump float;uniform sampler2D tex;uniform vec3 paper;uniform vec3 ink;uniform float alpha;uniform float level;varying vec2 vUv;' +
      'void main(){vec4 c=texture2D(tex,vUv);if(c.a<.04)discard;float l=dot(c.rgb,vec3(.299,.587,.114));' +
      'gl_FragColor=vec4(mix(paper,ink,smoothstep(.45,.9,l)*level),c.a*alpha);}'));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
    var u = {};
    ['eye', 'rot', 'lens', 'roll', 'barrel', 'tex', 'paper', 'ink', 'alpha', 'level'].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    G = { pr: pr, u: u, tex: {}, pos: gl.getAttribLocation(pr, 'pos'), uv: gl.getAttribLocation(pr, 'uv'), buf: gl.createBuffer() };
  }
  var FIG = null;   // 이번 프레임에 그릴 조캐: {p:[x,y,z], sprite, flip, tilt, alpha, h, sx}
  var lastDraw = 0, off = false;   // WebGL 없이 그리는 컴퓨터면(장면이 overlay를 안 부름) 조캐를 끄고 원래 설명글을 보여 줌
  function overlay(gl, c) {
    V0 = c; lastDraw = performance.now();
    if (!state) return;
    tick(performance.now(), c);
    if (!FIG || FIG.alpha <= 0 || !SPR[FIG.sprite] || !SPR['walk-1']) return;
    if (!G) { try { setupGL(gl); } catch (e) { console.warn('[jocae-guide]', e); window.AtlasOverlay = null; return; } }
    var S = SPR[FIG.sprite], cam = c.cam;
    if (!G.tex[FIG.sprite]) {   // 처음 쓰는 그림이면 그때 GPU로 올림
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, S.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      G.tex[FIG.sprite] = t;
    }
    // 모든 그림을 같은 축척으로: 걷기 1번 그림의 머리~발 높이 = 조캐 키(FIG.h)
    var W1 = SPR['walk-1'], mpp = FIG.h / (W1.bottom - W1.top), h = TH * mpp, w = TW * (SIZE / (W1.bottom - W1.top)) * (FIG.sx || 1);   // 뿅 할 때 키(h)와 폭(sx)을 따로 늘이고 줄임
    var footPx = S.bottom;
    // 화면을 정면으로 보는 세로 판(카메라 오른쪽 방향 rx,rz). 기울기(tilt)는 발 기준으로 판 안에서 회전
    var rx = Math.cos(cam.yaw), rz = Math.sin(cam.yaw), ca = Math.cos(FIG.tilt), sa = Math.sin(FIG.tilt);
    var u0 = 0, u1 = 1;
    if (FIG.flip < 0) { u0 = 1; u1 = 0; }
    var base = -(TH - footPx) * mpp, P = FIG.p, data = [];
    [[-.5, 0, u0, 1], [.5, 0, u1, 1], [-.5, 1, u0, 0], [.5, 1, u1, 0]].forEach(function (k) {
      var a = k[0] * w, b = base + k[1] * h, sx = a * ca - b * sa, syy = a * sa + b * ca;
      data.push(P[0] + rx * sx, P[1] + syy, P[2] + rz * sx, k[2], k[3]);
    });
    gl.useProgram(G.pr);
    for (var i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(G.pos); gl.vertexAttribPointer(G.pos, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(G.uv); gl.vertexAttribPointer(G.uv, 2, gl.FLOAT, false, 20, 12);
    gl.uniform3f(G.u.eye, cam.x, c.eyeY, cam.z);
    gl.uniform4f(G.u.rot, Math.cos(cam.yaw), Math.sin(cam.yaw), Math.cos(cam.pitch), Math.sin(cam.pitch));
    gl.uniform2f(G.u.lens, c.lens[0], c.lens[1]); gl.uniform2f(G.u.roll, Math.cos(cam.roll || 0), Math.sin(cam.roll || 0));
    gl.uniform1f(G.u.barrel, c.barrel || 0);
    var dark = c.light < .5;
    gl.uniform3fv(G.u.paper, c.paper);
    if (dark) gl.uniform3f(G.u.ink, 1, 1, 1); else gl.uniform3fv(G.u.ink, c.ink);   // 어두울 땐 원본 시안 그대로 흰 선, 밝을 땐 장면 선 색
    gl.uniform1f(G.u.alpha, FIG.alpha);
    gl.uniform1f(G.u.level, FIG.level);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.tex[FIG.sprite]); gl.uniform1i(G.u.tex, 0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.disableVertexAttribArray(G.pos); gl.disableVertexAttribArray(G.uv);
  }

  // ── 움직임(시간 → 위치·그림) ───────────────────────────────
  var state = null;      // {id, C, t0, exitAt, plan}
  var frozen = null;     // 디버그: 멈춘 시간
  function tick(now, c) {
    var C = state.C, T = frozen != null ? frozen : (now - state.t0) / 1000;
    var AT = (innerWidth <= 700 && C.atM) || C.at;   // 휴대폰은 전용 자리가 있으면 그곳
    cp.style.opacity = 0;   // 미니맵 체크포인트 '푱' 효과는 뺌 — 조캐·자막과 겹쳐 어지러움. 미니맵은 원래 모습 그대로

    // ② 그 자리에서 뿅: 납작했다가 위로 쭉 늘며 솟고(넘쳤다 돌아옴), 마지막에 살짝 통 튐
    var p = AT.slice(), h = SIZE, sx = 1, alpha = 1, k = seg(T, .05, .05 + POP);
    if (k <= 0) { FIG = null; sub.style.opacity = 0; return; }
    var g = eob(k);
    h = SIZE * Math.max(.02, g); sx = 1 + .35 * (1 - k) * (1 - k) - .12 * Math.sin(k * Math.PI);
    var bounce = seg(T, .05 + POP, .05 + POP + .22);
    if (bounce > 0 && bounce < 1) p[1] += Math.sin(bounce * Math.PI) * SIZE * .12;
    var tilt = Math.sin(Math.max(0, T - .6) * 1.6) * .012;   // 서서 숨쉬듯 아주 조금
    var exitT = state.exitAt == null ? null : T - state.exitAt;
    if (exitT != null) {   // ④ 스크롤하면 살짝 뛰었다가 뿅 하고 쏙 들어감
      var e = seg(exitT, 0, SC_EXIT);
      p[1] += Math.sin(Math.min(1, e * 1.6) * Math.PI) * SIZE * .15;
      h *= 1 - eio(seg(e, .35, 1)); sx *= 1 + .3 * seg(e, .35, 1);
      if (exitT > SC_EXIT + .05) { FIG = null; sub.style.opacity = 0; finish(); return; }
    }
    var SIDE = C.side;
    FIG = { p: p, sprite: C.pose, flip: C.face || (SIDE > 0 ? 1 : -1), tilt: tilt, alpha: alpha, h: h, sx: sx, level: 1 };   // 원본 포즈는 오른쪽을 봄 → 자막 쪽을 보게

    // ③ 조캐 옆 두 줄 자막 (설명은 타자 치듯, 빠르게). 조캐 머리 옆에 붙음
    var head = project([AT[0], AT[1] + SIZE * .93, AT[2]], c), foot = project(AT, c);
    var t2 = T - (.05 + POP), kk = exitT != null ? 1 - seg(exitT, 0, .15) : eo(seg(t2, 0, .2)), TX = DESC[state.id];
    sub.querySelector('b').textContent = C.l1;
    var n = exitT != null ? TX.length : Math.floor(TX.length * seg(t2, .1, .7));
    sub.querySelector('span').textContent = TX.slice(0, n);
    sub.querySelector('i').style.opacity = (n < TX.length || Math.floor(t2 * 2.2) % 2) && exitT == null ? 1 : 0;
    if (head && foot && t2 > 0) {
      var figW = (foot[1] - head[1]) * .75, sw = sub.offsetWidth, gap = 26;   // 자막(뒤 그림자 포함)이 조캐 팔·몸을 덮지 않게 넉넉히 띄움
      if (innerWidth <= 700) {   // 휴대폰: 옆자리가 좁아 인사 한 줄만 조캐 머리 위 가운데에
        var ml = Math.max(12, Math.min(innerWidth - sw - 12, head[0] - sw / 2));
        sub.style.left = ml + 'px'; sub.style.top = (head[1] - sub.offsetHeight - 12) + 'px';
        sub.style.textAlign = 'center';
        sub.style.transform = 'translateY(' + ((1 - kk) * 6) + 'px)';
      } else {
      // PC: 오른쪽 자막이 미니맵에 닿으면 미니맵 앞에서 줄바꿈(자막은 조캐 옆 그대로)
      var mm = document.getElementById('minimap'), wrapW = 0;
      if (innerWidth > 700 && SIDE > 0 && mm) {
        var mr = mm.getBoundingClientRect(), x0 = head[0] + figW * .55 + gap, room = mr.left - 16 - x0;
        if (state.fullW == null) { sub.style.whiteSpace = 'nowrap'; sub.style.maxWidth = ''; var sp = sub.querySelector('span'), keep = sp.textContent; sp.textContent = TX; state.fullW = sub.offsetWidth; sp.textContent = keep; }
        if (x0 + state.fullW > mr.left - 16 && head[1] + 60 > mr.top) wrapW = Math.max(150, room);
      }
      sub.style.whiteSpace = wrapW ? 'normal' : ''; sub.style.maxWidth = wrapW ? wrapW + 'px' : ''; sub.style.wordBreak = wrapW ? 'keep-all' : '';
      sw = sub.offsetWidth;
      var left = SIDE > 0 ? head[0] + figW * .55 + gap : head[0] - figW * .55 - gap - sw;
      left = Math.max(12, Math.min(innerWidth - sw - 12, left));
      sub.style.left = left + 'px'; sub.style.top = (head[1] - 2) + 'px';
      sub.style.textAlign = SIDE > 0 ? 'left' : 'right';
      sub.style.transform = 'translateX(' + ((1 - kk) * -8 * SIDE) + 'px)';
      }
      sub.style.opacity = kk;
    } else sub.style.opacity = 0;
  }

  // ── 시작·끝 ────────────────────────────────────────────────
  var raf = 0;
  function loop() {
    raf = 0;
    if (!state) return;
    if (typeof schedule === 'function') schedule();   // 조캐가 움직이는 동안 장면을 계속 다시 그림
    if (performance.now() - state.t0 > 1200 && performance.now() - lastDraw > 1000) { off = true; document.documentElement.classList.remove('jocae-ready'); stop(); return; }
    raf = requestAnimationFrame(loop);
  }
  function play(id) {
    var C = ROOMS[id];
    if (!C) { stop(); return; }
    state = { id: id, C: C, t0: performance.now(), exitAt: null };
    root.classList.add('on'); document.documentElement.classList.add('jocae-on');
    live.textContent = C.l1 + '. ' + DESC[id];
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function stop() {
    state = null; FIG = null; sub.style.opacity = 0; cp.style.opacity = 0;
    root.classList.remove('on'); document.documentElement.classList.remove('jocae-on');
    if (raf) cancelAnimationFrame(raf); raf = 0;
    if (typeof schedule === 'function') schedule();
  }
  function finish() { state.done = true; FIG = null; }

  // 아래로 스크롤(→, ↓ 포함)하면 조캐가 먼저 뛰어가고, 잠시 뒤 방을 이동
  var pending = 0;
  function wantsNext(e) {
    if (e.type === 'wheel') return e.deltaY > 0 && !e.ctrlKey;
    return e.key === 'ArrowDown' || e.key === 'ArrowRight';
  }
  function intercept(e) {
    if (pending) { if (e.type === 'wheel' || wantsNext(e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }   // 사라지는 0.25초 동안 들어온 스크롤은 흘려보냄
    if (!state || state.done || !atRoom()) return;
    if (e.type === 'keydown' && e.repeat) return;
    if (!wantsNext(e)) return;   // 위로 스크롤: 여기서 지우지 않음. 이전 방으로 실제로 옮겨 갈 때 check() 가 숨김(첫 방 About 에선 갈 곳이 없어 조캐가 그대로 남음)
    if (state.exitAt != null) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var T = (performance.now() - state.t0) / 1000;
    if (T < .05 + POP) { stop(); try { cueDone = true; } catch (er) {} step(1); return; }   // 아직 다 안 나왔으면 기다리지 않고 바로 이동
    state.exitAt = T;
    try { cueDone = true; schedule(); } catch (er) {}   // 첫 화면 마우스 아이콘은 스크롤하는 순간 바로 사라지게
    var leaving = state.id;
    pending = setTimeout(function () {
      pending = 0; if (typeof step === 'function') step(1);
      // 방이 실제로 안 바뀌었으면(이동이 막힌 순간 등) 조캐를 다시 불러냄 → 조캐만 사라진 채 남지 않게
      setTimeout(function () { if (state && state.done && state.id === leaving && atRoom() && rooms[index].id === leaving) play(leaving); }, 700);
    }, SC_EXIT * 1000);
  }

  // 지금 방 앞에 서 있는지(걷는 중·상세화면·인트로·스플래시가 아님)
  function atRoom() {
    try {
      return !off && !approach && !busy && !dialog.open && !waitingSplash && index < rooms.length && !caption.hidden &&
        !document.getElementById('intro') && !document.getElementById('fp-splash') &&
        !document.documentElement.classList.contains('splash-active');
    } catch (e) { return false; }
  }

  // 벡터 그림을 그리고 몸 안쪽(비어 있는 곳)을 칠해 둠 → 셰이더가 바탕색으로 바꿔 뒤의 선이 안 비치게
  function prep(img) {
    var c = document.createElement('canvas'); c.width = TW; c.height = TH;
    var x = c.getContext('2d'); x.drawImage(img, (TW - 468) / 2, 0, 468, 512);
    var d = x.getImageData(0, 0, TW, TH), a = d.data, n = TW * TH, i, k, R = 14;   // R: 외곽선 틈을 막는 두께(px). 09-present-right 는 손 쪽 틈이 커서 넉넉히
    var line = new Uint8Array(n); for (k = 0; k < n; k++) line[k] = a[k * 4 + 3] >= 128 ? 1 : 0;
    // 거리 제한 BFS: from 집합에서 through 를 따라 R칸까지 퍼짐
    function grow(from, through, r) {
      var dist = new Int16Array(n).fill(-1), q = new Int32Array(n), h = 0, t = 0;
      for (k = 0; k < n; k++) if (from[k]) { dist[k] = 0; q[t++] = k; }
      while (h < t) {
        k = q[h++]; if (dist[k] >= r) continue; var xx = k % TW;
        [xx > 0 ? k - 1 : -1, xx < TW - 1 ? k + 1 : -1, k - TW, k + TW].forEach(function (j) {
          if (j >= 0 && j < n && dist[j] < 0 && through(j)) { dist[j] = dist[k] + 1; q[t++] = j; }
        });
      }
      var out = new Uint8Array(n); for (k = 0; k < n; k++) out[k] = dist[k] >= 0 ? 1 : 0; return out;
    }
    // ① 선을 R칸 두껍게 한 벽으로 바깥을 채움(팔·손 사이 작은 틈으로 안쪽까지 새지 않게)
    var wall = grow(line, function () { return true; }, R), ext = new Uint8Array(n), q2 = new Int32Array(n), qn = 0;
    function push(j) { if (!ext[j] && !wall[j]) { ext[j] = 1; q2[qn++] = j; } }
    for (i = 0; i < TW; i++) { push(i); push((TH - 1) * TW + i); }
    for (i = 0; i < TH; i++) { push(i * TW); push(i * TW + TW - 1); }
    while (qn) { k = q2[--qn]; var xx = k % TW; if (xx > 0) push(k - 1); if (xx < TW - 1) push(k + 1); if (k >= TW) push(k - TW); if (k < n - TW) push(k + TW); }
    // ② 두껍게 한 만큼 바깥을 실제 선까지 다시 넓힘 → 몸 색이 선 밖으로 번지지 않음
    ext = grow(ext, function (j) { return !line[j]; }, R + 1);
    var top = TH, bottom = 0;
    for (k = 0; k < n; k++) {
      var al = a[k * 4 + 3];
      if (!ext[k] && al < 255) { var f = al / 255; a[k * 4] = a[k * 4] * f; a[k * 4 + 1] = a[k * 4 + 1] * f + 88 * (1 - f); a[k * 4 + 2] = a[k * 4 + 2] * f + 163 * (1 - f); a[k * 4 + 3] = 255; }   // 안쪽: 몸을 꽉 채움(색은 셰이더에서 바탕색으로)
      if (al > 128) { var row = (k / TW) | 0; if (row < top) top = row; if (row > bottom) bottom = row; }
    }
    x.putImageData(d, 0, 0);
    return { canvas: c, top: top, bottom: bottom };
  }

  function init() {
    world = document.getElementById('world');
    if (!world || typeof rooms === 'undefined') return;
    document.body.appendChild(root); document.body.appendChild(live);
    var names = ['walk-1'];   // 걷기 1번은 크기 기준으로만 씀
    Object.keys(ROOMS).forEach(function (k) { if (names.indexOf(ROOMS[k].pose) < 0) names.push(ROOMS[k].pose); });
    names.forEach(function (k) {   // 선 굵기만 키워서 그림 (모양·색은 원본 그대로)
      fetch(SRC + k + '.svg').then(function (r) { return r.text(); }).then(function (t) {
        if (/stroke-width=/.test(t)) t = t.replace(/stroke-width="([\d.]+)"/g, function (m, v) { return 'stroke-width="' + (v * LINE) + '"'; });
        else t = t.replace(/fill="#FFFFFF"/gi, 'fill="#FFFFFF" stroke="#FFFFFF" stroke-width="' + (8 * (LINE - 1) / .897).toFixed(1) + '" stroke-linejoin="round"');   // 포즈 시안은 선이 면으로 그려져 있어 테두리를 덧그려 굵게
        var im = new Image(), url = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
        im.onload = function () { SPR[k] = prep(im); URL.revokeObjectURL(url); }; im.src = url;
      }).catch(function () {});
    });
    window.AtlasOverlay = overlay;
    document.documentElement.classList.add('jocae-ready');   // 설명글 대신 조캐 자막을 쓰는 상태 (제목 위치도 이에 맞춤)
    window.addEventListener('wheel', intercept, { capture: true, passive: false });
    window.addEventListener('keydown', intercept, true);
    var lastKey = '';
    function check() {
      var ok = atRoom(), key = ok ? rooms[index].id + ':' + index : '';
      if (ok && key !== lastKey) { if (!pending) play(rooms[index].id); }
      else if (!ok && state && state.exitAt == null && !pending) stop();   // 미니맵·탭으로 다른 방에 가면 바로 숨김
      if (!ok && state && state.done) stop();
      lastKey = key;
    }
    setInterval(check, 120);
    // 상세페이지로 들어갈 때(제목·방 문·푸터·상단 메뉴 클릭) 바로 숨김 → 원형 전환 위에 자막·조캐 잔상이 남지 않게
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#enter,#opening,#footerlinks a,.fp-tabbar a,.fp-tabbar button')) { clearTimeout(pending); pending = 0; stop(); } }, true);
    document.addEventListener('fp:tab', function () { clearTimeout(pending); pending = 0; stop(); }, true);
    addEventListener('pagehide', function () { stop(); });
    addEventListener('pageshow', function (e) { if (e.persisted) { lastKey = ''; stop(); setTimeout(check, 200); } });   // 뒤로 가기로 돌아오면 다시 처음부터
    document.addEventListener('intro:done', function () { setTimeout(check, 50); });
    check();
    if (/[?&]jcdebug\b/.test(location.search)) window.JocaeGuide = {
      ROOMS: ROOMS, project: project, play: play, _spr: function (k) { return SPR[k]; },
      freeze: function (t) { frozen = t; if (typeof schedule === 'function') schedule(); },
      exit: function (t) { state.exitAt = t; },
      floor: function (sx, sy, y) {   // 화면 점 → 바닥(높이 y) 위 좌표 (뉴턴 반복)
        y = y || 0; var c = V0, cam = c.cam, x = cam.x + Math.sin(cam.yaw) * 3, z = cam.z - Math.cos(cam.yaw) * 3;
        for (var i = 0; i < 30; i++) {
          var a = project([x, y, z]), bx = project([x + .01, y, z]), bz = project([x, y, z + .01]);
          var j11 = (bx[0] - a[0]) / .01, j12 = (bz[0] - a[0]) / .01, j21 = (bx[1] - a[1]) / .01, j22 = (bz[1] - a[1]) / .01, det = j11 * j22 - j12 * j21;
          var ex = sx - a[0], ey = sy - a[1]; x += (j22 * ex - j12 * ey) / det; z += (-j21 * ex + j11 * ey) / det;
        }
        return [+x.toFixed(2), y, +z.toFixed(2)];
      },
      mark: function (pts) {   // 좌표 확인용 점 찍기
        document.querySelectorAll('.jc-mark').forEach(function (m) { m.remove(); });
        pts.forEach(function (q, i) { var s = project(q); if (!s) return; var m = document.createElement('div'); m.className = 'jc-mark';
          m.style.cssText = 'position:fixed;z-index:99;left:' + (s[0] - 3) + 'px;top:' + (s[1] - 3) + 'px;width:6px;height:6px;background:#f0f;border-radius:50%;font:10px sans-serif;color:#f0f;white-space:nowrap';
          m.textContent = '  ' + (q[3] || i); document.body.appendChild(m); });
      }
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
