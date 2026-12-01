/* =========================================================
   조캐 가이드 (src/core/jocae-guide.js)
   메인(Room Atlas) 방에 도착할 때마다:
   ① 미니맵 체크포인트가 푱 → ② 조캐가 구조물 뒤에서 빼꼼 → ③ 걸어 나와 두 줄 자막(인사 + 방 설명)
   → 아래로 스크롤하면 ④ 조캐가 다음 방 쪽으로 먼저 뛰어가고 0.75초 뒤 실제로 방 이동

   - 조캐는 화면 위에 붙인 그림이 아니라 3D 공간 안(미터 좌표)에 세운 판입니다.
     장면과 같은 카메라·렌즈·깊이로 그리기 때문에 원근(멀면 작게)이 맞고,
     소파·책장·벽 뒤로 가면 실제로 가려집니다(벽을 뚫고 보이지 않음). 화면 크기·비율이 달라도 자리가 어긋나지 않습니다.
   - 그리는 곳: render.js 끝의 window.AtlasOverlay 호출 (장면을 다 그린 뒤 같은 깊이 버퍼 위에 덧그림)
   - 끄려면 index.html 의 jocae-guide 두 줄(CSS, JS)만 지우면 됨
   - 방별 동선은 아래 ROOMS (좌표 단위 m, [x, 높이, z] — scene.js 와 같은 좌표계)
   - 위치 맞출 때: 주소에 ?jcdebug 를 붙이면 JocaeGuide.freeze(초) 로 원하는 순간에 멈춰 볼 수 있음
   ========================================================= */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var DESC = {"about": "이케아의 브랜드/경영철학에 대한 소개입니다.", "ikea-ps": "이케아 시즌/컬렉션을 소개합니다.", "3d-room": "이케아 제품을 3D Room을 통해 실제로 둘러볼 수 있습니다.", "store-family": "이케아 매장 안내와 패밀리 멤버십에 대한 안내입니다.", "restaurant": "이케아에서 판매하는 요리를 소개합니다."};

  /* 방별 동선
     hide : 처음 숨어 있는 자리(구조물 뒤, 화면에 안 보임)
     peek : 빼꼼 내미는 자리(몸 일부만 보임)
     path : 걸어 나오는 길. 마지막 점이 서서 말하는 자리. 점의 높이(y)가 다르면 그 구간은 폴짝 뛰어 오름
     exit : 스크롤하면 뛰어가는 길(다음 방 출입구 쪽). 문을 지나 벽 뒤로 사라짐
     side : 자막을 조캐 오른쪽(1) / 왼쪽(-1)에 */
  var ROOMS = {
    'about': {
      l1: 'Hej! 우리 집에 온 걸 환영해요', pose: '11-welcome',
      hide: [6.95, 0, 10.5], peek: [7.5, 0, 10.75],                         // 소파 등받이 뒤 → 오른쪽 팔걸이 옆으로 빼꼼
      path: [[7.5, 0, 10.75], [7.8, 0, 11.45], [7.36, 0, 12.3], [6.45, 0, 12.7]],   // 팔걸이 옆을 돌아 소파 앞 러그로
      exit: [[6.45, 0, 12.7], [7.3, 0, 12.35], [8.3, 0, 11.4], [9.2, 0, 10.2], [9.7, 0, 8.6]],   // 오른쪽 통로로 (낮은 스툴 피해서)
      side: -1
    },
    'ikea-ps': {
      l1: '여기는 쇼룸이에요, 천천히 둘러봐요', pose: '09-present-right',
      hide: [6.22, 0, 2.72], peek: [6.86, 0, 2.06],                          // 의자 등받이 뒤 → 오른쪽 끝으로 빼꼼
      path: [[6.86, 0, 2.06], [7.85, 0, 2.2], [8.02, 0, 2.58], [7.42, .38, 2.76]],   // 의자 뒤로 지나 앞쪽으로 돌아 좌판 위에 폴짝
      exit: [[7.42, .38, 2.76], [8.15, 0, 2.5], [9.2, 0, 2.05], [10.3, 0, 1.8], [10.9, 0, 1.65]],   // 낮은 받침대를 피해 오른쪽으로
      side: 1
    },
    '3d-room': {
      l1: '여기는 제 침실이에요', pose: '13-point-up',
      hide: [16.85, 0, .8], peek: [16.85, .64, .9], lean: .1,                       // 침대 너머(먼 쪽) 뒤에 숨어 있다가 까치발로 빼꼼
      path: [[16.85, .64, .9], [16.75, .82, 1.5], [16.25, .82, 3.05]],        // 침대 위로 폴짝 올라와 이불 위를 걸어 앞으로
      exit: [[16.25, .82, 3.05], [17.78, .82, 3.0], [18.0, 0, 2.95], [18.6, 0, 2.9], [19.3, 0, 3.3], [19.8, 0, 4.2]],   // 침대에서 뛰어내려 미닫이문 틈(벽 아님)으로 나감
      side: 1
    },
    'store-family': {
      l1: '여기는 패밀리 라운지예요', pose: '01-marine',
      hide: [23.6, 0, 9.0], peek: [23.02, 0, 9.5],                          // 소파 등받이 뒤 → 왼쪽 팔걸이 옆으로 빼꼼
      path: [[23.02, 0, 9.5], [22.95, 0, 10.15], [23.3, 0, 10.6], [24.05, 0, 10.85]],   // 잡지꽂이 옆으로
      exit: [[24.05, 0, 10.85], [23.0, 0, 11.0], [22.1, 0, 11.3], [21.3, 0, 11.9]],
      side: 1
    },
    'restaurant': {
      l1: '배고프죠? 여기는 키친이에요', pose: '09-present-right',
      hide: [24.16, 0, 1.99], peek: [23.2, 0, 2.13],                          // 오른쪽 기둥 뒤 → 왼쪽으로 빼꼼
      path: [[23.2, 0, 2.13], [23.12, 0, 2.2], [23.12, 0, 3.3], [22.4, 0, 3.6], [21.3, 0, 3.8]],   // 식탁 끝과 기둥 사이로 빠져나와 제목 옆으로
      exit: [[21.3, 0, 3.8], [20.0, 0, 3.45], [19.0, 0, 3.05], [18.4, 0, 2.95], [17.85, 0, 2.95]],   // 오른쪽은 벽으로 막혀 있어 왼쪽 미닫이문 틈으로 나감(벽 뒤로 사라짐)
      side: 1
    }
  };
  var SIZE = .21;                    // 조캐 키(m). 가구 사이를 구경하는 아주 작은 조캐 (소파 좌판보다 낮음)
  var SC_EXIT = .75;                 // 스크롤 후 실제 방 이동까지 기다리는 시간(조캐가 먼저 뛰어감)
  var DASH = 1.5, RUN = 2.6;         // 빼꼼 뒤 뛰쳐나오는 속도·스크롤 후 뛰어가는 속도(m/s). 작은 조캐라 실제 거리로는 느리게
  var STRIDE = .3;                   // 걷기 그림 8장이 한 바퀴 도는 동안 나아가는 거리(m) → 발이 미끄러지지 않게
  // 그림: 푸터 조캐와 같은 원본 벡터 시안(assets/images/common/jocae). 걷기 8장 + 방별 말하는 포즈
  var SRC = './assets/images/common/jocae/';
  var WALKS = ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'walk-7', 'walk-8'];
  var TW = 512, TH = 512;            // 벡터를 512×512(가운데 468×512)로 그려 씀. 2의 거듭제곱 크기라 축소 단계(밉맵)를 만들어 작게 보여도 선이 깨지지 않음
  var LINE = 1.8;                    // 조캐가 화면에서 작게 보이므로 원본 선 굵기(8)를 이 배수로 굵게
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
  function L(a, b, t) { return a + (b - a) * t; }
  function V(a, b, t) { return [L(a[0], b[0], t), L(a[1], b[1], t), L(a[2], b[2], t)]; }
  function dist(a, b) { return Math.hypot(b[0] - a[0], b[2] - a[2]); }
  function pathLen(P) { var s = 0; for (var i = 1; i < P.length; i++) s += dist(P[i - 1], P[i]); return s; }
  // 길 P 위에서 거리 d만큼 간 점 + 그 구간 정보(높이가 바뀌는 구간이면 폴짝)
  function along(P, d) {
    for (var i = 1; i < P.length; i++) {
      var l = dist(P[i - 1], P[i]);
      if (d <= l || i === P.length - 1) {
        var q = l ? cl(d / l) : 1, p = V(P[i - 1], P[i], q);
        var dy = P[i][1] - P[i - 1][1];
        if (Math.abs(dy) > .05) p[1] += Math.sin(q * Math.PI) * (.28 + Math.max(0, dy) * .35);   // 폴짝: 포물선
        return { p: p, q: q, jump: Math.abs(dy) > .05, dir: [P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]] };
      }
      d -= l;
    }
    return { p: P[P.length - 1].slice(), q: 1, jump: false, dir: [0, 0] };
  }
  // 속도 v로 걷되 처음·끝은 부드럽게 가속·감속: 시간 t → 이동 거리
  function travel(t, len, v) {
    var acc = .28, T = len / v + acc;               // 가속·감속 구간만큼 조금 더 걸림
    if (t >= T) return len;
    var a = Math.min(acc, T / 2), vmax = len / (T - a);
    if (t < a) return .5 * vmax / a * t * t;
    if (t > T - a) { var r = T - t; return len - .5 * vmax / a * r * r; }
    return .5 * vmax * a + vmax * (t - a);
  }
  function walkTime(len, v) { return len / v + .28; }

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
  var FIG = null;   // 이번 프레임에 그릴 조캐: {p:[x,y,z], sprite, frame, flip, tilt, alpha, h}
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
    var W1 = SPR['walk-1'], mpp = FIG.h / (W1.bottom - W1.top), h = TH * mpp, w = TW * mpp;
    var footPx = /^walk/.test(FIG.sprite) ? W1.bottom : S.bottom;   // 걷기는 공통 발 높이(발 드는 동작 유지)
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
  var lastFlip = 1;
  function plan(C) {
    var walkLen = pathLen(C.path), exitLen = pathLen(C.exit);
    var tPeek = .55, tLook = 1.1, tWalk = walkTime(walkLen, DASH);
    var p = { start: .45, peekEnd: .45 + tPeek, lookEnd: .45 + tPeek + tLook, walkLen: walkLen, exitLen: exitLen };
    p.walkEnd = p.lookEnd + tWalk;
    return p;
  }
  function screenDir(p, d, c) {   // 이동 방향이 화면에서 왼쪽(-1)인지 오른쪽(1)인지
    var a = project(p, c), b = project([p[0] + d[0] * .05, p[1], p[2] + d[1] * .05], c);
    if (!a || !b) return 0;
    var dx = b[0] - a[0];
    return Math.abs(dx) < .02 ? 0 : (dx > 0 ? 1 : -1);
  }
  function tick(now, c) {
    var C = state.C, PL = state.plan, T = frozen != null ? frozen : (now - state.t0) / 1000;
    if (frozen == null && state.exitAt == null && T > PL.walkEnd + 6) { /* 서서 말하는 중: 가끔 숨쉬기만 */ }
    // ① 미니맵 체크포인트 푱
    var pin = document.querySelector('#minimap .checkpoint.active .pin'), q1 = seg(T, 0, .55);
    if (pin && q1 < 1 && T >= 0) {
      var pr = pin.getBoundingClientRect(), bo = Math.sin(Math.PI * Math.min(1, q1 * 1.4)) * (1 - q1 * .3);
      cp.style.left = (pr.left + pr.width / 2) + 'px'; cp.style.top = (pr.top + pr.height / 2) + 'px'; cp.style.opacity = 1;
      cp.style.setProperty('--s', 1 + bo * 1.4); cp.style.setProperty('--r', eo(q1) * 3.2); cp.style.setProperty('--ra', 1 - q1);
    } else cp.style.opacity = 0;

    var p, sprite = 'walk-1', frame = 0, flip = lastFlip, tilt = 0, alpha = 1, h = SIZE, moving = false, d = null, talk = false;
    var exitT = state.exitAt == null ? null : T - state.exitAt;
    if (T < PL.start) { FIG = null; sub.style.opacity = 0; return; }
    if (exitT != null) {
      // ④ 다음 방 쪽으로 뛰어감: 몸을 앞으로 숙이고 빠르게. 벽·문틀 뒤로 가면 깊이 버퍼가 가려 줌
      var from = state.exitFrom, E = [from.p].concat(C.exit.slice(1)), el = pathLen(E);
      var dd = travel(exitT, el, RUN), r = along(E, dd);
      p = r.p; d = r.dir; moving = true;
      frame = Math.floor(dd / (STRIDE * 1.25) * 8) % 8;
      var sd = screenDir(p, d, c); if (sd) flip = sd;
      tilt = -.12 * flip * cl(exitT / .15);
      p[1] += Math.abs(Math.sin(dd / (STRIDE * 1.25) * Math.PI * 2)) * .02;
      alpha = 1 - seg(exitT, SC_EXIT - .05, SC_EXIT + .15);
      if (exitT > SC_EXIT + .2) { FIG = null; sub.style.opacity = 0; finish(); return; }
    } else if (T < PL.peekEnd) {
      // ② 빼꼼: 몸은 구조물 뒤에 둔 채 상체를 옆으로 기울여 얼굴부터 내밂
      var a = eo(seg(T, PL.start, PL.peekEnd));
      p = V(C.hide, C.peek, a); d = [C.peek[0] - C.hide[0], C.peek[2] - C.hide[2]];
      var s0 = screenDir(p, d, c); if (s0) flip = s0;
      tilt = -(C.lean == null ? .5 : C.lean) * a * flip;
    } else if (T < PL.lookEnd) {
      // 얼굴만 내민 채 두리번(고개를 까딱 두 번) → 그다음 뛰쳐나옴
      var k = seg(T, PL.peekEnd, PL.lookEnd), ln = C.lean == null ? .5 : C.lean;
      p = C.peek.slice();
      tilt = -flip * (ln + .07 * Math.sin(k * Math.PI * 4) * (1 - k));
    } else if (T < PL.walkEnd) {
      // 이동 거리에 맞춰 걸음 그림을 넘김(발이 미끄러지지 않게)
      var wt = T - PL.lookEnd, wd = travel(wt, PL.walkLen, DASH), w = along(C.path, wd);
      p = w.p; d = w.dir; moving = true;
      frame = w.jump ? 3 : Math.floor(wd / STRIDE * 8) % 8;
      var s1 = screenDir(p, d, c); if (s1) flip = s1;
      if (!w.jump) p[1] += Math.abs(Math.sin(wd / STRIDE * Math.PI * 2)) * .006;
      // ③ 뛰쳐나옴: 기울였던 상체를 펴면서 앞으로 숙이고 달림 → 도착하면서 몸을 세움
      var lean0 = C.lean == null ? .5 : C.lean, straighten = eo(seg(wt, 0, .22)), arrive = seg(T, PL.walkEnd - .3, PL.walkEnd);
      tilt = (-lean0 * flip) * (1 - straighten) + (-.1 * flip) * straighten * (1 - arrive);
    } else {
      // 서서 인사 + 자막. 자막 쪽을 바라봄
      p = C.path[C.path.length - 1].slice();
      sprite = C.pose; talk = true;
      flip = C.side > 0 ? 1 : -1;               // 원본 포즈는 오른쪽을 봄 → 자막 쪽을 보게
      var ts = T - PL.walkEnd;
      var land = Math.sin(seg(ts, 0, .22) * Math.PI);     // 멈출 때 살짝 들썩
      h = SIZE * (1 + .035 * land);
      tilt = Math.sin(ts * 1.6) * .012;                     // 숨쉬듯 아주 조금
    }
    lastFlip = flip;
    if (sprite === 'walk-1') sprite = WALKS[frame];
    var level = 1;   // 선은 항상 또렷한 흰색
    FIG = { p: p, sprite: sprite, frame: frame, flip: flip, tilt: tilt, alpha: alpha, h: h, level: level };
    state.last = { p: p.slice(), flip: flip };

    // ③ 조캐 옆 두 줄 자막 (설명은 타자 치듯). 조캐 머리 옆에 붙어서 같이 움직임
    var head = project([p[0], p[1] + h * .93, p[2]], c), foot = project([p[0], p[1], p[2]], c);
    var showSub = talk || (exitT != null && exitT < .25);
    var kk = talk ? eo(seg(T - PL.walkEnd, .12, .4)) : (exitT != null ? 1 - seg(exitT, 0, .2) : 0);
    var tt = T - PL.walkEnd - .3, TX = DESC[state.id];
    sub.querySelector('b').textContent = C.l1;
    var n = exitT != null ? TX.length : Math.floor(TX.length * seg(tt, 0, 1.1));
    sub.querySelector('span').textContent = TX.slice(0, n);
    sub.querySelector('i').style.opacity = (n < TX.length || Math.floor(tt * 2.2) % 2) && exitT == null ? 1 : 0;
    if (head && foot && showSub) {
      var figW = (foot[1] - head[1]) * .6;
      var sw = sub.offsetWidth, gap = 16;
      var left = C.side > 0 ? head[0] + figW * .55 + gap : head[0] - figW * .55 - gap - sw;
      left = Math.max(12, Math.min(innerWidth - sw - 12, left));
      sub.style.left = left + 'px'; sub.style.top = (head[1] - 2) + 'px';
      sub.style.textAlign = C.side > 0 ? 'left' : 'right';
      sub.style.transform = 'translateX(' + ((1 - kk) * -8 * C.side) + 'px)';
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
    state = { id: id, C: C, t0: performance.now(), exitAt: null, plan: plan(C) };
    lastFlip = 1;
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
    if (pending) { if (e.type === 'wheel' || wantsNext(e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }   // 뛰어가는 동안 들어온 스크롤은 흘려보냄
    if (!state || state.done || !atRoom()) return;
    if (e.type === 'keydown' && e.repeat) return;
    if (!wantsNext(e)) { if ((e.type === 'wheel' && e.deltaY < 0) || e.key === 'ArrowUp' || e.key === 'ArrowLeft') stop(); return; }
    if (state.exitAt != null) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var T = (performance.now() - state.t0) / 1000;
    if (T < state.plan.start) { stop(); return; }     // 아직 안 나왔으면 바로 이동
    state.exitAt = T;
    var at = (state.last && state.last.p) || state.C.path[state.C.path.length - 1], end = state.C.path[state.C.path.length - 1];
    state.exitFrom = { p: [at[0], T >= state.plan.walkEnd ? end[1] : at[1], at[2]] };   // 걷던 중이면 그 자리에서 바로 출발
    try { cueDone = true; schedule(); } catch (er) {}   // 첫 화면 마우스 아이콘은 스크롤하는 순간 바로 사라지게
    pending = setTimeout(function () { pending = 0; if (typeof step === 'function') step(1); }, SC_EXIT * 1000);
  }

  // 지금 방 앞에 서 있는지(걷는 중·상세화면·인트로·스플래시가 아님)
  function atRoom() {
    try {
      return !off && innerWidth > 700 && !approach && !busy && !dialog.open && !waitingSplash && index < rooms.length && !caption.hidden &&
        !document.getElementById('intro') && !document.getElementById('fp-splash') &&
        !document.documentElement.classList.contains('splash-active');
    } catch (e) { return false; }
  }

  // 벡터 그림을 그리고 몸 안쪽(비어 있는 곳)을 칠해 둠 → 셰이더가 바탕색으로 바꿔 뒤의 선이 안 비치게
  function prep(img) {
    var c = document.createElement('canvas'); c.width = TW; c.height = TH;
    var x = c.getContext('2d'); x.drawImage(img, (TW - 468) / 2, 0, 468, 512);
    var d = x.getImageData(0, 0, TW, TH), a = d.data, n = TW * TH, i, k, R = 7;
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
    var names = WALKS.slice();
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
      // 동선이 벽·가구 면을 뚫는지 검사: 길을 2cm 간격으로 나눠 발목·허리·머리 높이에서 장면의 세로 면(faces)을 지나가는지 봄
      check: function (only) {
        var out = [], F = faces.map(function (f) {
          var P = f.points; if (P.length < 3) return null;
          var u = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], v = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
          var nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], L = Math.hypot(nx, ny, nz); if (!L) return null;
          nx /= L; ny /= L; nz /= L; if (Math.abs(ny) > .7) return null;
          var minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
          P.forEach(function (q) { minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minZ = Math.min(minZ, q[2]); maxZ = Math.max(maxZ, q[2]); });
          return { P: P, n: [nx, ny, nz], d: nx * P[0][0] + ny * P[0][1] + nz * P[0][2], minY: minY, maxY: maxY, minX: minX - .01, maxX: maxX + .01, minZ: minZ - .01, maxZ: maxZ + .01, id: f.objectId };
        }).filter(Boolean);
        function inside(F1, q) {
          var ax = Math.abs(F1.n[0]) > Math.abs(F1.n[2]) ? 2 : 0, P = F1.P, c = false;
          for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
            var yi = P[i][1], yj = P[j][1], xi = P[i][ax], xj = P[j][ax];
            if ((yi > q[1]) !== (yj > q[1]) && q[ax] < (xj - xi) * (q[1] - yi) / (yj - yi) + xi) c = !c;
          }
          return c;
        }
        Object.keys(ROOMS).forEach(function (id) {
          if (only && id !== only) return;
          var C = ROOMS[id], legs = { peek: [C.hide, C.peek], path: C.path, exit: C.exit };
          Object.keys(legs).forEach(function (nm) {
            var P = legs[nm], L = pathLen(P), prev = null, hit = {};
            for (var dd = 0; dd <= L + 1e-6; dd += .02) {
              var cur = along(P, Math.min(dd, L)).p;
              if (prev) [.03, SIZE * .5, SIZE * .95].forEach(function (hy) {
                var a = [prev[0], prev[1] + hy, prev[2]], b = [cur[0], cur[1] + hy, cur[2]];
                F.forEach(function (F1) {
                  if (Math.max(a[1], b[1]) < F1.minY || Math.min(a[1], b[1]) > F1.maxY) return;
                  if (Math.max(a[0], b[0]) < F1.minX || Math.min(a[0], b[0]) > F1.maxX || Math.max(a[2], b[2]) < F1.minZ || Math.min(a[2], b[2]) > F1.maxZ) return;
                  var da = F1.n[0] * a[0] + F1.n[1] * a[1] + F1.n[2] * a[2] - F1.d, db = F1.n[0] * b[0] + F1.n[1] * b[1] + F1.n[2] * b[2] - F1.d;
                  if (da * db > 0 || da === db) return;
                  var t = da / (da - db), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
                  if (inside(F1, q)) { var key = F1.id + '@' + q[0].toFixed(1) + ',' + q[2].toFixed(1); if (!hit[key]) { hit[key] = 1; out.push(id + ' ' + nm + ' obj' + F1.id + ' h' + hy.toFixed(2) + ' (' + q[0].toFixed(2) + ',' + q[1].toFixed(2) + ',' + q[2].toFixed(2) + ')'); } }
                });
              });
              prev = cur;
            }
          });
        });
        return out;
      },
      freeze: function (t) { frozen = t; if (typeof schedule === 'function') schedule(); },
      plan: function () { return state && state.plan; },
      exit: function (t) { var e = state.C.path[state.C.path.length - 1]; state.exitAt = t; state.exitFrom = { p: e.slice() }; },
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
