const $=s=>document.getElementById(s);
var calm=false; // 진행자 키(M)로 이동 효과 끄기
var waitingSplash=false; // 스플래시가 끝나길 기다리는 동안 섹션 제목을 숨김
var exitPushes=0,FOOTER_PUSHES=3,footerSnap=0; // 출구에 도착한 뒤 푸터가 뜨기까지 더 내려야 하는 횟수, 중간에 멈추면 내려가게 하는 타이머
const rooms=[
  {id:'about',name:'About',ko:'거실',page:'./src/sections/about/about-ikea.html',text:'왼쪽 거실에서 탐색을 시작합니다. 소파와 낮은 테이블 너머로 안쪽 전시 공간이 이어집니다.',items:['소파와 플로어 램프가 놓인 휴식 공간','창가를 따라 이어지는 작은 좌석들']},
  {id:'ikea-ps',name:'IKEA Collection',ko:'컬렉션 전시실',page:'./src/sections/collection/collection.html',text:'거실 뒤편의 전시실입니다. 선반 앞에는 휜 합판으로 좌석과 등받이를 연결한 의자가 놓여 있습니다.',items:['벽면을 따라 놓인 오픈 선반','낮은 전시대 위의 의자와 조명']},
  {id:'3d-room',name:'3D Room',ko:'침실',page:'./src/sections/rooms/room46.html',text:'중앙 통로에서 안쪽으로 들어온 침실입니다. 반쯤 열린 미닫이문 사이로 침대와 협탁이 보입니다.',items:['낮은 침대와 패브릭 침구','침대 옆 협탁과 조명']},
  {id:'store-family',name:'Location & Family',ko:'패밀리 라운지',page:'./src/sections/stores/store-family.html',text:'도면 오른쪽 앞에 자리한 라운지입니다. 좌석 옆 랙에는 이케아 매장을 그린 매거진이 꽂혀 있고, 옆 출입구를 지나면 다이닝으로 이어지는 복도에 닿습니다.',items:['매장 안내와 IKEA Family를 담은 매거진','라운지 좌석 옆의 독서등']},
  {id:'restaurant',name:'Restaurant',ko:'키친 & 다이닝',page:'./src/sections/food/restaurant.html',text:'오른쪽 뒤편의 식탁과 주방입니다. 의자 사이와 조리대 앞을 오가며 식탁 위 펜던트와 벽면 수납장을 다른 각도로 볼 수 있습니다.',items:['여섯 자리가 있는 긴 식탁','벽면 조리대와 상부 수납장']}
];
// 방 제목 아래 한 줄 설명
const ROOM_DESC={'about':'이케아의 브랜드/경영철학에 대한 소개입니다.','ikea-ps':'이케아 시즌/컬렉션을 소개합니다.','3d-room':'이케아 제품을 3D Room을 통해 실제로 둘러볼 수 있습니다.','store-family':'이케아 매장 안내와 패밀리 멤버십에 대한 안내입니다.','restaurant':'이케아에서 판매하는 요리를 소개합니다.'};
const world=$('world'),scene=document.querySelector('.scene'),caption=document.querySelector('.caption');
const dialog=$('detail'),render=makeRenderer(world),doors=$('doors'),opening=$('opening');
const guides=$('guides'),pick=makePicker();
let pointer=null,revealLevel=0,lastEye=null;const heading=[0,-1];
function clearPointer(){pointer=null;guides.hidden=true;schedule();}
document.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'){if(pointer)clearPointer();return;}
  pointer={x:e.clientX,y:e.clientY};schedule();
},{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)clearPointer();});
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')clearPointer();},{passive:true});
window.addEventListener('blur',clearPointer);
function paintScene(cam){
  let selected=0,show=false;
  if(pointer){
    const rect=world.getBoundingClientRect(),x=pointer.x-rect.left,y=pointer.y-rect.top;
    const target=document.elementFromPoint(pointer.x,pointer.y);
    show=x>=0&&x<rect.width&&y>=0&&y<rect.height&&target&&
      (target===world||target===opening||target===dialog||target===scene);
    if(show){
      if(detailIndex<0&&!approach&&!busy)selected=pick(cam,x,y,rect.width,rect.height);
      guides.style.setProperty('--x',x+'px');guides.style.setProperty('--y',y+'px');
    }
  }
  if(selected!==heroIds[index])selected=0;
  guides.hidden=true; // 커서 십자 격자선 끔
  scene.toggleAttribute('data-object-hover',selected>0);

  // 걷는 동안만 리빌 라인(벽 골조·출입구 트러스)을 올립니다.
  const revealTarget=approach&&!reduced.matches&&!calm?1:0; // '동작 줄이기' 설정이나 진행자 키(M)면 이동 효과 끔
  revealLevel+=(revealTarget-revealLevel)*.14;
  if(Math.abs(revealTarget-revealLevel)>.01)schedule();else revealLevel=revealTarget;
  // 진행 방향(걸어가는 쪽)으로 리빌 선을 더 멀리, 더 진하게 보여 줍니다.
  if(lastEye){const dx=cam.x-lastEye.x,dz=cam.z-lastEye.z,n=Math.hypot(dx,dz);
    if(n>.002){heading[0]+=(dx/n-heading[0])*.25;heading[1]+=(dz/n-heading[1])*.25;const m=Math.hypot(...heading)||1;heading[0]/=m;heading[1]/=m;}}
  lastEye={x:cam.x,z:cam.z};
  if(MODE===5){const vg=document.getElementById('vig');if(vg)vg.style.opacity=(revealLevel*.7).toFixed(3);}
  render(cam,lightLevel(performance.now()),selected,revealLevel,heading,neonLevel(performance.now()),neon2Level(performance.now()));
}
// 네온 HEJ!: About에 처음 도착하면 깜빡깜빡하며 불이 들어오고, 그 뒤엔 켜진 채로 가끔 한 번씩 살짝 깜빡임
let neonOnAt=0,neonNextBlink=0;
const NEON_ON=[[0,0],[.06,1],[.12,.05],[.32,.85],[.38,.1],[.46,.95],[.52,.25],[.62,1],[.78,.7],[.9,1]];   // [초, 밝기] 켜질 때 깜빡임
const NEON_BLINK=[[0,1],[.05,.15],[.1,.9],[.16,.3],[.24,1]];   // 가끔 하는 짧은 깜빡임
function neonCurve(K,t){if(t>=K.at(-1)[0])return K.at(-1)[1];for(let i=1;i<K.length;i++)if(t<K[i][0])return K[i-1][1];return 0}
function neonLevel(now){
  if(!NEON_ID)return 0;
  if(!neonOnAt){
    if(index!==0)return 0;   // About이 아닐 땐 기다리기만 (다시 그리기 요청 안 함)
    const covered=approach||waitingSplash||!window.__atlasReady||document.documentElement.matches('.intro-active,.splash-active');
    if(covered){clearTimeout(neonLevel.wait);neonLevel.wait=setTimeout(schedule,250);return 0}   // 인트로·스플래시가 덮고 있으면 잠시 뒤 다시 확인
    neonOnAt=now+450;neonNextBlink=neonOnAt+6000+Math.random()*5000;schedule();return 0}
  if(reduced.matches)return 1;
  const t=(now-neonOnAt)/1000;
  if(t<1){schedule();return t<0?0:neonCurve(NEON_ON,t)}
  if(now>=neonNextBlink){const b=(now-neonNextBlink)/1000;if(b<.24){schedule();return neonCurve(NEON_BLINK,b)}neonNextBlink=now+6000+Math.random()*6000}
  clearTimeout(neonLevel.timer);neonLevel.timer=setTimeout(schedule,Math.max(16,neonNextBlink-now));
  return 1;
}
// 출구 네온 HEJ DÅ!: 출구 문을 나서 도착할 때마다 깜빡깜빡하며 켜지고, 켜진 뒤엔 About보다 자주(3~6초마다) 짧게 깜빡임
let neon2OnAt=0,neon2NextBlink=0;
function neon2Level(now){
  if(!NEON2_ID)return 0;
  if(index!==rooms.length||approach){neon2OnAt=0;return 0}   // 출구가 아니면 꺼 둠 → 다시 오면 또 켜지는 연출
  if(!neon2OnAt){neon2OnAt=now+350;neon2NextBlink=neon2OnAt+3000+Math.random()*3000;schedule();return 0}
  if(reduced.matches)return 1;
  const t=(now-neon2OnAt)/1000;
  if(t<1){schedule();return t<0?0:neonCurve(NEON_ON,t)}
  if(now>=neon2NextBlink){const b=(now-neon2NextBlink)/1000;if(b<.24){schedule();return neonCurve(NEON_BLINK,b)}neon2NextBlink=now+3000+Math.random()*3000}
  clearTimeout(neon2Level.timer);neon2Level.timer=setTimeout(schedule,Math.max(16,neon2NextBlink-now));
  return 1;
}
function project(x,y,z,c){
  const dx=x-c.x,dz=z-c.z,depth=dx*Math.sin(c.yaw)-dz*Math.cos(c.yaw),up=y-EYE;
  const dist=depth*Math.cos(c.pitch)+up*Math.sin(c.pitch);
  if(dist<.12)return null;
  const w=world.clientWidth,h=world.clientHeight,k=h*(w/h<1?1.05:1.25)*LENSV[0]/2;
  return [(w/2+(dx*Math.cos(c.yaw)+dz*Math.sin(c.yaw))*k/dist),(h/2-(up*Math.cos(c.pitch)-depth*Math.sin(c.pitch))*k/dist)];
}
// 화면에 실제로 그려진 것과 똑같이(시차·화각·배럴 왜곡 포함) 3D 좌표 → 화면 좌표. 조캐 가이드 등 화면 위 요소를 장면에 붙일 때 씀
window.AtlasView={cam:null,
  project(x,y,z,c=this.cam){
    if(!c)return null;
    const w=world.clientWidth,h=world.clientHeight,cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.pitch),sp=Math.sin(c.pitch);
    const vx=x-c.x,vy=y-(c.y||EYE),vz=z-c.z;
    const side=vx*cy+vz*sy,fwd=vx*sy*cp+vy*sp-vz*cy*cp,up=-vx*sy*sp+vy*cp+vz*cy*sp;
    if(fwd<.12)return null;
    const k=h*(w/h<1?1.05:1.25)*(1-(c.wide||0))*LENSV[0]/2;
    let nx=side/fwd*k/(w/2),ny=up/fwd*k/(h/2);
    if(LENSV[1]){const sc=1+LENSV[1]*((nx*w/h)**2+ny**2)*.5;nx*=sc;ny*=sc;}
    return [w/2+nx*w/2,h/2-ny*h/2,fwd,k];
  }};
function showDoor(i,c){
  doors.style.visibility='hidden';if(i>=rooms.length||detailIndex>=0)return;
  const d=doorways[i],outside=(d.x-c.x)*d.nx+(d.z-c.z)*d.nz;
  if(Math.abs(outside)<.12||Math.abs(outside)>5.5||Math.abs((d.x-c.x)*d.nz-(d.z-c.z)*d.nx)>1.5)return;
  const points=[[-.5,0],[.5,0],[.5,2.82],[-.5,2.82]].map(([s,y])=>project(d.x-d.nz*s*d.width,y,d.z+d.nx*s*d.width,c));
  if(points.some(v=>!v))return;
  opening.setAttribute('points',points.map(v=>v.join(',')).join(' '));doors.style.visibility='visible';
}
const folios=[
  ['About','IKEA','Ingvar\nKamprad\nElmtaryd\nAgunnaryd'],
  ['IKEA','PS','컬렉션 전시실'],
  ['3D','room','침실'],
  ['Store','& Family','패밀리 라운지'],
  ['Restaurant','','키친 & 다이닝']
];
const aboutSpreads=[
  ['ONE BRAND\nMANY COMPANIES\nAND MANY, MANY PEOPLE','하나의 브랜드, 여러 회사, 그리고 수많은 사람들.'],
  ['TO CREATE A BETTER\nEVERYDAY LIFE\nFOR THE MANY PEOPLE','많은 사람들을 위한 더 나은 일상을 만듭니다.'],
  ['DEMOCRATIC\nDESIGN','형태, 기능, 품질, 지속가능성, 낮은 가격을 함께 생각합니다.'],
  ['SUSTAINABILITY','제품을 더 오래 사용할 수 있도록, 수명까지 고려해 설계합니다.'],
  ['FOR THE\nMANY PEOPLE','많은 사람이 집에서 좋은 디자인을 누릴 수 있도록 합니다.']
];
let prepared=-1,chapterTargets=[];
function preparePage(idx){
  if(prepared===idx)return;
  prepared=idx;
  const [lead,word,intro]=folios[idx],r=rooms[idx];
  $('dlead').textContent=lead;$('dword').textContent=word;$('dtext').textContent=intro;
  $('folio').toggleAttribute('data-long',idx>=3);
  $('folio').toggleAttribute('data-about',idx===0);
  const rows=idx===0?aboutSpreads:[[r.name.toUpperCase(),r.text],...r.items.map(item=>[item,r.ko])];
  const spreads=rows.map(([head,text])=>{
    const section=document.createElement('section'),h=document.createElement('h3'),p=document.createElement('p');
    section.className='spread';h.textContent=head;p.textContent=text;section.append(h,p);return section;
  });
  $('spreads').replaceChildren(...spreads);
  const nav=idx===0?[['Main',null],['Democratic Design',2],['Sustainability',3],['For Customer',4]]:[['Main',null],['공간',0],['가구',1]];
  chapterTargets=nav.map(([,n])=>n===null?null:spreads[n]);
  $('chapters').replaceChildren(...nav.map(([name],i)=>{
    const button=document.createElement('button');button.type='button';button.textContent=name;
    button.setAttribute('aria-current',i===0?'true':'false');
    button.onclick=()=>dialog.scrollTo({top:chapterTargets[i]?chapterTargets[i].offsetTop-document.querySelector('.folionav').offsetHeight:0,behavior:reduced.matches?'instant':'smooth'});
    return button;
  }));
}
dialog.addEventListener('scroll',()=>{
  const threshold=dialog.scrollTop+dialog.clientHeight*.4;
  let active=0;chapterTargets.forEach((node,i)=>{if(node&&node.offsetTop<=threshold)active=i;});
  [...$('chapters').children].forEach((b,i)=>b.setAttribute('aria-current',String(i===active)));
},{passive:true});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const initialRoom=new URLSearchParams(location.search).get('room');
let index=Math.max(0,rooms.findIndex(room=>room.id===initialRoom)),detailIndex=-1,dark=true,frame=0,busy=false;
const cameras=[
 {name:'About',x:4.25,z:15,yaw:.62},
 {name:'IKEA Collection',x:8.9,z:.40,yaw:-2.45},
 {name:'3D Room',x:16.45,z:5.12,yaw:-.36},
 {name:'Location & Family',x:22.65,z:11.55,yaw:1.40},
 {name:'Restaurant',x:20.35,z:5.55,yaw:.42}
];
cameras.forEach(cam=>cam.pitch=-.055);
// 미니맵 전용 도면: 스플래시 탑뷰 도면에서 벽만 딴 것 (바깥벽 굵게, 안쪽 벽 얇게).
// 바깥벽(MAP_OUTER)은 새 2층 탑뷰(splash_floor_plans 05)의 바깥선을 예전 바깥벽 상자 크기에 맞춘 것(입구·출구만 열림).
// 안쪽 벽(MAP_INNER)·방 영역(MAP_ROOMS)은 새 바깥벽에 닿도록 끝만 늘이거나 자름. 동선·핀·라벨은 그대로
// 3D 장면(scene.js)의 벽·카메라와는 따로이며, 스플래시의 S.mini 도 같은 좌표로 맞춰 둠. 좌표는 미니맵 viewBox(월드 x,z) 단위
const MAP_OUTER=[[[0.68,18.15],[0.68,14.11],[0.0,14.11],[0.0,-0.72],[1.92,-0.72],[1.92,2.07],[5.31,2.07],[5.31,-2.36],[6.16,-2.36],[6.16,-1.57],[12.01,-1.57],[12.01,-2.4],[12.52,-2.4],[12.52,-2.81],[12.17,-3.08],[12.17,-7.4],[16.97,-7.4],[16.97,-6.87],[18.89,-6.87],[18.89,-6.57],[25.25,-6.57],[25.25,-4.81],[29.45,-4.81],[29.45,5.6],[28.52,5.6],[28.52,16.88],[27.89,16.88]],[[26.79,16.88],[21.25,16.88],[21.25,18.15],[11.75,18.15]],[[10.75,18.15],[0.68,18.15]]];
const MAP_INNER=[[[13.67,-7.4],[13.67,2.67],[12.99,2.67],[12.99,4.43],[13.67,4.43],[13.67,6.23]],[[13.67,7.35],[13.67,8.29]],[[8.76,16.56],[10.38,16.56]],[[8.82,16.56],[8.82,18.15]],[[19.29,-6.57],[19.29,-2.64]],[[14.17,-7.4],[14.17,-0.97]],[[13.67,-0.97],[14.41,-0.97]],[[15.5,-0.97],[19.63,-0.97]],[[20.72,-6.57],[20.72,-0.11]],[[20.72,1.52],[20.72,14.51]],[[25.75,-4.81],[25.75,0.57]],[[25.75,1.6],[25.75,5.8]],[[20.72,5.8],[22.27,5.8]],[[23.02,5.8],[26.69,5.8]],[[27.77,5.8],[28.52,5.8]],[[13.67,8.29],[14.17,8.29]],[[15.35,8.29],[19.54,8.29]],[[13.58,8.29],[13.58,12.53]],[[13.08,14.51],[19.57,14.51]],[[20.32,14.51],[21.09,14.51]]];
const MAP_PINS=[[4.26,15.02],[8.88,1.17],[16.46,5.12],[22.65,11.55],[22.65,1.09]];
const MAP_LABELS=[[4.72,14.38,"start"],[7.27,4.05,"middle"],[17.21,3.45,"middle"],[24.39,10.18,"middle"],[22.65,-0.11,"middle"]];   // [x, y, 정렬] 방 안 빈 자리
const MAP_ROOMS=[[[0,7.52],[12.99,7.52],[12.99,18.15],[0.68,18.15],[0.68,14.11],[0,14.11]],[[0,-0.72],[1.92,-0.72],[1.92,2.07],[5.31,2.07],[5.31,-2.36],[6.16,-2.36],[6.16,-1.57],[12.01,-1.57],[12.01,-2.4],[12.52,-2.4],[12.52,-2.81],[12.17,-3.08],[12.17,-7.4],[13.67,-7.4],[13.67,2.67],[12.99,2.67],[12.99,7.52],[0,7.52]],[[13.67,-0.97],[20.72,-0.97],[20.72,8.29],[13.67,8.29]],[[20.72,5.8],[28.52,5.8],[28.52,16.88],[21.25,16.88],[21.25,18.15],[21.09,18.15],[21.09,14.51],[20.72,14.51]],[[20.72,-6.57],[25.25,-6.57],[25.25,-4.81],[25.75,-4.81],[25.75,5.8],[20.72,5.8]]];
const start=[11.25,19.52], end=[27.34,19.52];
const mapPoints=MAP_PINS;
const tour=[start,[11.25,15.88],[4.26,15.88],mapPoints[0],[4.26,8.33],[8.88,8.33],mapPoints[1],[12.61,1.17],[12.61,6.75],[16.46,6.75],mapPoints[2],[19.94,5.12],[19.94,15.66],[22.65,15.66],mapPoints[3],mapPoints[4],[27.21,1.09],[27.21,15.66],[27.34,15.66],end];
const svg=$('minimap');
const path=pts=>'M'+pts.map(p=>p.join(' ')).join(' L');

const MAP_LABEL={'about':'About','ikea-ps':'IKEA\nCollection','3d-room':'3D Room','store-family':'Location\n&amp; Family','restaurant':'Restaurant'};   // 미니맵 이름(섹션 이름 통일, \n = 줄바꿈)
const mapLabel=(t,x)=>{const L=t.split('\n');return L.map((s,k)=>'<tspan x="'+x+'" dy="'+(k?1.15:-(L.length-1)*.575)+'em">'+s+'</tspan>').join('');};
svg.innerHTML='<defs><radialGradient id="checkpoint-glow"><stop offset="0" stop-opacity=".60"/><stop offset="38%" stop-opacity=".46"/><stop offset="58%" stop-opacity=".21"/><stop offset="80%" stop-opacity=".07"/><stop offset="100%" stop-opacity="0"/></radialGradient></defs><path class="wall outer" d="'+MAP_OUTER.map(path).join(' ')+'"/><path class="wall inner" d="'+MAP_INNER.map(path).join(' ')+'"/><path class="route" d="'+path(tour)+'"/><path class="arrow" transform="translate('+end.join(' ')+')" d="M-.37 -.5 L0 0 L.37 -.5"><title>동선 끝</title></path>'+
'<circle class="start-symbol" cx="'+start[0]+'" cy="'+start[1]+'" r=".26"><title>동선 시작</title></circle>'+
MAP_PINS.map(([x,z],i)=>'<g class="checkpoint" data-i="'+i+'" transform="translate('+x+' '+z+')"><circle fill="transparent" r="1.5"/><circle class="halo" r="1.12"/><circle class="pin" r=".30"/><text class="num" style="text-anchor:'+MAP_LABELS[i][2]+'" x="'+(MAP_LABELS[i][0]-x).toFixed(2)+'" y="'+(MAP_LABELS[i][1]-z).toFixed(2)+'">'+mapLabel(MAP_LABEL[rooms[i].id]||rooms[i].name,(MAP_LABELS[i][0]-x).toFixed(2))+'</text></g>').join('');
const stops=[
  [6.58,15.04,5.70,.90,11.70],[8.88,4.40,7.15,1.3,2.85],
  [14.72,5.54,16.98,1.13,2.45],[24.12,13.57,23.53,1.05,11.25],
  [21.72,5.30,21.44,.87,2.72]
];
stops.forEach(([x,z,tx,ty,tz],i)=>Object.assign(cameras[i],{x,z,yaw:Math.atan2(tx-x,z-tz),pitch:Math.atan2(ty-EYE,Math.hypot(tx-x,tz-z))}));
cameras.push({x:29.85,z:5.55,yaw:Math.PI/2,pitch:-.04});

// The opening shot goes straight to About. Later walks follow the doorways.
const entrance={x:entryDoor.x,z:entryDoor.z+.95,yaw:-.32,pitch:-.07};
const stations=[entrance,...cameras];
const corridors=[
  [[7.15,16.75],[6.4,15.95]], // 입구→About: 날개벽을 뚫고 지나가지 않게 문 가운데로
  [[8.78,12.85],[8.96,9.25],[8.96,5.10]],
  [[13.12,4.86]],
  [[15.48,6.56],[16.32,6.76],[19.40,6.76],[20.42,11.36],[21.43,11.60]],
  [[21.48,11.62],[20.40,11.36],[19.90,7.15]],
  [[25.6,5.55],[26.9,5.55]]
];
const arc=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
function blend(a,b,k){
  return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,
    yaw:a.yaw+arc(a.yaw,b.yaw)*k,pitch:a.pitch+(b.pitch-a.pitch)*k};
}
const anchors=[0],trail=[stations[0]],lengths=[0];
for(let leg=0;leg<corridors.length;leg++){
  let views=[stations[leg],...corridors[leg].map(([x,z])=>({x,z,yaw:0,pitch:0})),stations[leg+1]];
  for(let pass=0;pass<2;pass++){
    const rounded=[views[0]];
    for(let i=1;i<views.length;i++){
      const a=views[i-1],b=views[i],cut=Math.min(.25,.40/Math.max(.001,dist(a,b)));
      rounded.push(blend(a,b,cut),blend(a,b,1-cut));
    }
    rounded.push(views.at(-1));views=rounded;
  }
  for(const view of views.slice(1)){
    lengths.push(lengths.at(-1)+dist(trail.at(-1),view));trail.push(view);
  }
  anchors.push(lengths.at(-1));
}
let approach=null, travel=anchors[index+1],holdUntil=0,mapTween=null,walkingIn=false;   // walkingIn: 입구→About 첫 진입 걷기 중
const eye={...cameras[index]};
function samplePath(d){
  let i=1;while(i<lengths.length-1&&lengths[i]<d)i++;
  const view=blend(trail[i-1],trail[i],Math.max(0,Math.min(1,(d-lengths[i-1])/(lengths[i]-lengths[i-1]))));
  // Round the walking corners independently of the gaze. One sustained look
  // along the passage avoids a head turn at every waypoint.
  let leg=0;while(leg<anchors.length-2&&d>anchors[leg+1])leg++;
  const phase=Math.max(0,Math.min(1,(d-anchors[leg])/(anchors[leg+1]-anchors[leg])));
  const start=stations[leg],end=stations[leg+1];
  const gaze=leg===rooms.length?smooth(Math.min(1,phase/.74)):smooth(phase);
  view.yaw=start.yaw+arc(start.yaw,end.yaw)*gaze;
  view.pitch=start.pitch+(end.pitch-start.pitch)*smooth(phase);
  return view;
}
function smooth(t){return t*t*(3-2*t);}
// 몰입 모드(시안5): 가는 방향을 미리 바라보고, 꺾일 때 살짝 기웁니다.
let walkRoll=0,prevYaw=null;
function immerse(v,a,t){
  const dir=a.to>a.from?1:-1;
  const ahead=samplePath(Math.max(0,Math.min(lengths.at(-1),travel+dir*1.9)));
  const dx=ahead.x-v.x,dz=ahead.z-v.z;
  if(Math.hypot(dx,dz)>.05){const w=smooth(Math.max(0,Math.min(1,t/.24,(1-t)/.34)));v.yaw+=arc(v.yaw,Math.atan2(dx,-dz))*w*.82;}
  const turn=prevYaw===null?0:arc(prevYaw,v.yaw);prevYaw=v.yaw;
  walkRoll+=(Math.max(-.055,Math.min(.055,-turn*7))-walkRoll)*.12;
  v.y=EYE;
  v.roll=walkRoll;
}
function snapTo(i){
  travel=anchors[i+1];approach=null;walkingIn=false;mapTween=null;Object.assign(eye,cameras[i]);eye.y=EYE;eye.roll=0;eye.wide=0;walkRoll=0;prevYaw=null;
}
function tourView(now){
  if(approach){
    const a=approach,t=Math.min(1,Math.max(0,(now-a.start)/a.duration));
    const ramp=.18;
    const u=t<ramp?t*t/(2*ramp*(1-ramp)):t>1-ramp?1-(1-t)*(1-t)/(2*ramp*(1-ramp)):(t-ramp/2)/(1-ramp);
    travel=a.from+(a.to-a.from)*u;
    if(t===1||reduced.matches){
      snapTo(index);holdUntil=now+380;
    }
    else{const v=samplePath(travel);
      if(WIDE&&HEJ_AT){const d=Math.hypot(v.x-HEJ_AT[0],v.z-HEJ_AT[1]),r=HEJ_AT[2];
        const prox=1-smooth(Math.max(0,Math.min(1,(d-r*.45)/(r*.55)))),ease=smooth(Math.max(0,Math.min(1,t/.25,(1-t)/.3)));
        v.wide=WIDE*prox*ease;}
      Object.assign(eye,v);schedule();}
  }
  return eye;
}
// 방에 서 있을 때 마우스를 따라 시점이 살짝 움직임(상세 지도처럼 방 가운데를 중심으로 살짝 돌아봄).
// 눈 위치를 좌우 최대 14cm·위아래 5cm 옮기고, 4.5m 앞 지점은 화면 가운데에 그대로 두도록 고개를 맞춤 → 가까운 가구가 먼 벽보다 더 움직여 입체감.
// 멀미 나지 않게: 약 0.45초에 걸쳐 천천히 따라오고 화면 굴림(roll)은 없음. 걷는 중·상세 화면·모션 줄이기·M키(진행자용)에서는 꺼짐. 마우스에서만.
const PARA={side:.14,up:.05,focus:4.5};const par={x:0,y:0},parT={x:0,y:0};let parLast=0;
addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;parT.x=e.clientX/innerWidth*2-1;parT.y=e.clientY/innerHeight*2-1;schedule();},{passive:true});
document.addEventListener('mouseleave',()=>{parT.x=0;parT.y=0;schedule();});
function withParallax(cam,now){
  const on=!approach&&!busy&&!dialog.open&&!reduced.matches&&!calm&&!waitingSplash&&index<rooms.length&&!document.documentElement.classList.contains('splash-active');
  const tx=on?parT.x:0,ty=on?parT.y:0,dt=Math.min(64,now-(parLast||now));parLast=now;
  const f=1-Math.exp(-dt/450);par.x+=(tx-par.x)*f;par.y+=(ty-par.y)*f;
  if(Math.abs(tx-par.x)>.002||Math.abs(ty-par.y)>.002)schedule();else{par.x=tx;par.y=ty;}
  if(!par.x&&!par.y)return cam;
  const d=par.x*PARA.side,F=PARA.focus,cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw);
  const dx=F*sy-d*cy,dz=-F*cy-d*sy;   // 옮긴 눈에서 본 초점 방향
  return Object.assign({},cam,{x:cam.x+d*cy,z:cam.z+d*sy,y:(cam.y||EYE)-par.y*PARA.up,yaw:Math.atan2(dx,-dz)});
}
function startWalk(direction,now){
  const to=anchors[index+1];
  const leg=direction>0?index:index+1;
  const length=anchors[leg+1]-anchors[leg];
  const standardWalkLength=8.876775; // Pacing reference for walks between rooms.
  const speed=3.15*Math.min(1.25,Math.max(1,length/standardWalkLength));
  const duration=Math.max(650,Math.abs(to-travel)/speed*1000+350);
  approach={from:travel,to,direction,start:now,duration};
  schedule();
}
function walkIn(){travel=0;Object.assign(eye,entrance);startWalk(1,performance.now());if(approach){approach.duration=window.__skipAll?300:Math.max(650,approach.duration/1.5);walkingIn=!window.__skipAll;}}   // 첫 진입은 1.5배 빠르게
// 첫 진입 걷기 중에 클릭하면 바로 About 도착(0.25초 안에 마무리)
addEventListener('pointerdown',()=>{if(walkingIn&&approach){walkingIn=false;approach={from:travel,to:approach.to,direction:1,start:performance.now(),duration:300};schedule();}},{capture:true});
function goTo(next,direction=0){
  const now=performance.now();cueDone=true;
  const enteringFooter=next===rooms.length;
  const leavingFooter=index===rooms.length;
  if(busy||dialog.open||next<0||next>=cameras.length||next===index)return;
  if(direction&&now<holdUntil&&!enteringFooter&&!leavingFooter)return;
  press=null;
  tourView(now);
  const fromMap=mapPosition(now);
  index=next;clearPointer();mapTween=null;
  if((leavingFooter&&!approach)||!direction||reduced.matches){
    snapTo(index);
    if(!reduced.matches)mapTween={from:fromMap,to:index+1,start:now};
  }else startWalk(direction,now);
  schedule();
}
reduced.addEventListener('change',schedule);

function activate(el,to,label){
  el.setAttribute('role','button');el.setAttribute('tabindex','0');el.setAttribute('aria-label',label);
  el.addEventListener('click',()=>goTo(to));
  el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();goTo(to)}});
}
const markers=[...svg.querySelectorAll('.checkpoint')];
// X/Z footprints use the same world units as the plan walls and camera stops.
const footprintsByRoom=MAP_ROOMS;   // 미니맵 방 영역 (새 도면 기준)
const floorLayer=document.createElementNS(svg.namespaceURI,'g');
svg.insertBefore(floorLayer,svg.querySelector('.wall'));
// Each wash extends to the built walls and tapers into the open aisle.
// The clickable footprint below still clips it to the selected room.
const floorWashes=MAP_ROOMS.map(r=>'M'+r.map(p=>p.join(' ')).join(' L')+' Z');
const defs=svg.querySelector('defs');
// 방 빛: 방 모양에서 시작해 벽 너머로 은은하게 번지며 사라짐 (사각형으로 끊기지 않게 크게 흐림)
defs.insertAdjacentHTML('beforeend','<filter id="floor-feather" filterUnits="userSpaceOnUse" x="-6" y="-14" width="44" height="42"><feGaussianBlur stdDeviation="1.25"/></filter>');
const floorRegions=footprintsByRoom.map((vertices,i)=>{
  defs.insertAdjacentHTML('beforeend',
    '<mask id="floor-wash-'+i+'" maskUnits="userSpaceOnUse" x="-6" y="-14" width="44" height="42">'+
      '<path d="'+floorWashes[i]+'" fill="white" filter="url(#floor-feather)"/></mask>');
  // 빛은 방보다 넓은 사각형에 그리고 흐린 마스크로 가장자리를 지움 → 모서리 없이 퍼짐
  const xs=vertices.map(p=>p[0]),zs=vertices.map(p=>p[1]),g=3.2;
  const region=document.createElementNS(svg.namespaceURI,'rect');
  region.setAttribute('x',Math.min(...xs)-g);region.setAttribute('y',Math.min(...zs)-g);
  region.setAttribute('width',Math.max(...xs)-Math.min(...xs)+g*2);region.setAttribute('height',Math.max(...zs)-Math.min(...zs)+g*2);
  region.setAttribute('mask','url(#floor-wash-'+i+')');
  region.setAttribute('class','room-floor');region.setAttribute('aria-hidden','true');region.style.pointerEvents='none';
  // 누르는 영역은 정확한 방 모양
  const hit=document.createElementNS(svg.namespaceURI,'polygon');
  hit.setAttribute('points',vertices.map(p=>p.join(',')).join(' '));
  hit.setAttribute('class','room-hit');hit.setAttribute('aria-hidden','true');
  hit.addEventListener('click',()=>goTo(i));
  floorLayer.append(region,hit);return region;
});
markers.forEach((el,i)=>activate(el,i,(i+1)+'번 '+rooms[i].name));
const exitLink=document.createElementNS(svg.namespaceURI,'g');
exitLink.innerHTML='<circle fill="transparent" cx="'+end[0]+'" cy="'+end[1]+'" r="1.55"/>';
svg.append(exitLink);activate(exitLink,rooms.length,'출구로 이동');
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
// 지금 보고 있는 방의 상세페이지를 뒤에서 미리 열어 둡니다(크롬·엣지). 입장하면 새로 불러오지 않고 바로 보여 줌.
// 3D Room은 파일이 커서(약 57MB) 미리 열지 않습니다. 방을 옮기면 이전 예약은 지우고 새 방으로 바꿉니다.
const PRERENDER_SKIP=new Set(['3d-room']);let prerenderFor=-2,prerenderTimer=0;
function prerenderRoom(){
  if(index===prerenderFor||!HTMLScriptElement.supports?.('speculationrules'))return;
  prerenderFor=index;clearTimeout(prerenderTimer);
  document.getElementById('atlas-prerender')?.remove();
  const room=rooms[index];if(!room?.page||PRERENDER_SKIP.has(room.id))return;
  prerenderTimer=setTimeout(()=>{   // 방에 잠깐 머물렀을 때만(지나가는 방은 건너뜀)
    if(index!==prerenderFor)return;
    const s=document.createElement('script');s.type='speculationrules';s.id='atlas-prerender';
    s.textContent=JSON.stringify({prerender:[{source:'list',urls:[new URL(room.page,location.href).href]}]});
    document.head.append(s);
  },400);
}
// 상단 탭바(main 모드)를 누르면 미니맵을 누른 것처럼 그 방으로
const mainCue=document.getElementById('maincue');let cueDone=false,cueSince=0;
// 스크롤 안내(마우스 아이콘): 첫 화면(About)은 첫 스크롤 전까지 바로 보이고, 다른 방은 도착 후 5초 동안 아무것도 안 하면(막혔을 때만) 다시 살짝 보임
const CUE_IDLE=5000;
function updateCue(){
  const now=performance.now(),still=!caption.hidden&&!approach&&index<rooms.length&&!dialog.open;
  if(!still){cueSince=0;mainCue.classList.remove('on');return}
  if(!cueSince)cueSince=now;
  mainCue.classList.toggle('on',(!cueDone&&index===0)||now-cueSince>CUE_IDLE);
}
setInterval(updateCue,400);
addEventListener('wheel',()=>{if(!caption.hidden)cueDone=true},{passive:true});
// 헤더 메뉴: 그 방 상세페이지로 바로 들어감(원 전환). 방 둘러보기는 미니맵이 맡음. 로고(open 없음)는 그 방으로 걸어감
document.addEventListener('fp:tab',e=>{const i=rooms.findIndex(r=>r.id===e.detail.room);if(i<0)return;if(dialog.open)return;if(e.detail.open&&e.detail.event&&rooms[i].page){enter(e.detail.event,i);return}if(i===index){schedule();return}goTo(i)});
const tourFooter=$('sitefooter');
function draw(){
  frame=0;if(dialog.open)return;
  const now=performance.now(),cam=withParallax(tourView(now),now);paintScene(cam);window.AtlasView.cam=cam;doors.style.visibility="hidden";
  if(!window.__atlasReady){window.__atlasReady=true;document.dispatchEvent(new Event('atlas:ready'))}   // 첫 장면이 그려짐 → 인트로가 기다리는 신호
  if(!approach)prerenderRoom();
  if(approach||busy){guides.hidden=true;scene.removeAttribute('data-object-hover')}
  caption.hidden=!!approach||waitingSplash||index===rooms.length;const atExit=index===rooms.length&&!approach;
  document.body.classList.toggle('at-exit',atExit);
  if(index!==rooms.length)exitPushes=0;
  const footerOn=atExit&&exitPushes>=FOOTER_PUSHES;
  // 한 번 내릴 때마다 1/3씩 올라옴. 다 열려야 링크를 누를 수 있고 조캐가 나옴
  const footerP=atExit?Math.min(exitPushes,FOOTER_PUSHES)/FOOTER_PUSHES:0;
  document.body.style.setProperty('--footer-p',footerP.toFixed(4));
  document.body.classList.toggle('footer-peek',footerP>0);
  document.body.classList.toggle('show-footer',footerOn);
  tourFooter.inert=!footerOn;
  window.FooterJocae?.setOpen(footerOn);
  updateTourMap(performance.now());
  const ready=canEnterRoom();
  scene.toggleAttribute('data-room-ready',ready);
  world.setAttribute('aria-disabled',String(!ready));
  world.setAttribute('aria-label',ready?rooms[index].name+' 상세페이지 열기':'공간 탐색');
  if(window.FPTabbar)FPTabbar.setActive(index<rooms.length?rooms[index].id:null);   // 상단 탭바: 지금 방
  updateCue();   // 스크롤 안내 (출구에서는 안내 없이 푸터만)
  if(!caption.hidden){const title=rooms[index].id==='ikea-ps'?'IKEA Collection':rooms[index].name;setTitle(title);$('enter').href=rooms[index].page||'#'+rooms[index].id;$('enter').setAttribute('aria-label',title+' 상세페이지');$('enter-desc').textContent=ROOM_DESC[rooms[index].id]||''}
}
// 방 제목: 두 단어 이상 긴 제목은 정해진 자리에서 두 줄로 (앞 단어가 먼저 읽히게, 화면 폭에 따라 아무 데서나 꺾이지 않게)
const TITLE_LINES={'IKEA Collection':['IKEA','Collection'],'Location & Family':['Location','& Family']};
function setTitle(title){
  const a=$('enter');if(a.dataset.title===title)return;a.dataset.title=title;
  const lines=TITLE_LINES[title]||[title],box=document.createElement('span');box.className='cap-lines';
  lines.forEach((t,i)=>{if(i)box.append(document.createElement('br'));box.append(t)});
  const arrow=document.createElement('span');arrow.className='cap-arrow';arrow.setAttribute('aria-hidden','true');arrow.innerHTML='<svg viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"><path d="M2.5 13.5 13 3M5 3h8v8"/></svg>';box.append(arrow);   // 화살표: 마지막 줄 오른쪽 위, 글꼴이 아닌 선으로 그림(글꼴 섞임 방지)
  a.replaceChildren(box);
}
let touchY=null;
world.addEventListener('touchstart',e=>{touchY=e.touches.length===1?e.touches[0].clientY:null},{passive:true});
world.addEventListener('touchend',e=>{
  if(touchY!==null&&Math.abs(touchY-e.changedTouches[0].clientY)>42){if(!caption.hidden)cueDone=true;step(Math.sign(touchY-e.changedTouches[0].clientY))}   // 밀어서 넘기면 첫 화면 안내도 사라짐
  touchY=null;
},{passive:true});
world.addEventListener('touchcancel',()=>{touchY=null});
const lightButton=$('theme');
let lightFade=null;
try{
  dark=localStorage.getItem('room-atlas-theme')!=='light';
  lightButton.classList.toggle('used',localStorage.getItem('room-atlas-cord-used')==='1');
}catch{}
function lightLevel(now){
  const end=dark?0:1;
  if(!lightFade||reduced.matches)return end;
  const t=Math.max(0,Math.min(1,(now-lightFade.start)/480));
  if(t===1){lightFade=null;return end}
  schedule();
  return lightFade.from+(end-lightFade.from)*smooth(t);
}
function theme(){
  document.documentElement.dataset.theme=dark?'dark':'light';
  $('themeLabel').textContent=dark?'불 켜기':'불 끄기';schedule();
}
lightButton.addEventListener('pointerenter',e=>{
  if(e.pointerType!=='touch')lightButton.classList.add('pointed');
});
lightButton.addEventListener('pointerleave',()=>lightButton.classList.remove('pointed'));
lightButton.addEventListener('blur',()=>lightButton.classList.remove('dismissed'));
lightButton.onclick=()=>{
  const now=performance.now();
  lightFade=reduced.matches?null:{from:lightLevel(now),start:now+100};
  dark=!dark;
  lightButton.classList.add('used','dismissed');
  lightButton.classList.remove('pointed');
  if(!reduced.matches){
    for(const part of lightButton.querySelector('.cord').children){
      const initial=getComputedStyle(part).transform;
      part.getAnimations().forEach(a=>a.cancel());
      const stem=part.classList.contains('thread');
      part.animate([{transform:initial},{transform:stem?'scaleY(1.2)':'translateY(6px)',offset:.32},
        {transform:stem?'scaleY(.979)':'translateY(-.63px)',offset:.76},{transform:'none'}],
        {duration:340,easing:'ease-in-out'});
    }
  }
  try{
    localStorage.setItem('room-atlas-theme',dark?'dark':'light');
    localStorage.setItem('room-atlas-cord-used','1');
  }catch{}
  theme();
};
// 출구에 도착해도 푸터는 바로 안 뜸: 출구에서 앞으로 3번(휠·화살표·스와이프) 더 내려야 나타남
function step(direction){
  if(index===rooms.length&&!approach&&!busy){
    clearTimeout(footerSnap);
    if(direction>0){
      if(exitPushes<FOOTER_PUSHES){
        exitPushes++;schedule();
        // 3번을 다 채우지 않고 멈추면 푸터가 다시 내려감
        if(exitPushes<FOOTER_PUSHES)footerSnap=setTimeout(()=>{if(exitPushes<FOOTER_PUSHES){exitPushes=0;schedule()}},900);
      }
      return;
    }
    if(exitPushes>0){exitPushes=0;schedule();return;}   // 푸터가 떠 있으면 먼저 푸터만 내림
  }
  const next=Math.max(0,Math.min(cameras.length-1,index+direction));
  if(approach?.direction===direction)return;
  goTo(next,direction);
}
let lastWheel=-Infinity;
window.addEventListener('wheel',e=>{
  if(dialog.open || e.ctrlKey || !e.deltaY)return;
  e.preventDefault();const now=performance.now();
  if(now-lastWheel>180)step(Math.sign(e.deltaY));
  lastWheel=now;
},{passive:false});
addEventListener('keydown',e=>{
  if(dialog.open||busy)return;
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if(!e.repeat)step(e.key==='ArrowRight'?1:-1)}
  if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(!e.repeat)step(e.key==='ArrowDown'?1:-1)}
});
// Browsers can still dispatch click after a drag ends on its starting element.
const entryLinks='#world, #enter, #footerlinks a';
let press=null;
document.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0){press=null;return}
  const link=e.target.closest(entryLinks);
  if((link===world||link===$('enter'))&&!canEnterRoom()){press=null;return}
  press=link?{id:e.pointerId,link,x:e.clientX,y:e.clientY,dragged:false}:null;
},true);
function trackPress(e){
  if(press?.id===e.pointerId && Math.hypot(e.clientX-press.x,e.clientY-press.y)>6)press.dragged=true;
}
document.addEventListener('pointermove',trackPress,true);
document.addEventListener('pointerup',trackPress,true);
document.addEventListener('pointercancel',e=>{if(press?.id===e.pointerId)press=null;},true);
document.addEventListener('dragstart',e=>{if(e.target.closest(entryLinks))e.preventDefault();});
document.addEventListener('click',e=>{
  const link=e.target.closest(entryLinks);
  if(link && e.detail>0 && (press?.link!==link || press.dragged)){
    e.preventDefault();e.stopImmediatePropagation();
  }
  press=null;
},true);
let activeMotion=null;
const wipe=$('wipe');
function syncDetail(){
  approach=null;
  if(activeMotion){
    activeMotion.onfinish=null;
    activeMotion.cancel();activeMotion=null;
  }
  busy=false;wipe.hidden=true;dialog.removeAttribute('data-preview');
  dialog.inert=false;
  const dest=rooms.findIndex(r=>location.hash==='#'+r.id);
  if(dest>=0&&rooms[dest].page){location.replace(rooms[dest].page);return}
  detailIndex=dest;
  if(dest<0){
    if(dialog.open)dialog.close();
    const saved=history.state?.atlasReturnRoom;
    if(Number.isInteger(saved)&&saved>=0&&saved<=rooms.length){
      index=saved;
      const state={...history.state};
      delete state.atlasReturnRoom;
      history.replaceState(state,'');
    }
  }else{
    const origin=history.state?.roomTour?.index;
    index=Number.isInteger(origin)&&origin>=0&&origin<=rooms.length?origin:dest;

    preparePage(dest);if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
  }
  snapTo(index);schedule();
}
function enter(e,dest,hash=''){
  e.preventDefault();
  if(approach||busy||dialog.open||dest>=rooms.length)return;
  const page=rooms[dest].page;
  const finish=()=>{
    // 별도 상세페이지(page)가 있는 방은 그 페이지로 이동합니다.
    if(page){
      history.replaceState({...history.state,atlasReturnRoom:index},'');
      location.href=page+hash;return;   // 푸터 세부 항목은 #위치를 붙여 그 부분으로 바로
    }
    history.pushState({roomTour:{index}},'','#'+rooms[dest].id);
    syncDetail();
  };
  if(reduced.matches){finish();return}
  busy=true;if(!page)preparePage(dest);schedule();
  const rect=e.currentTarget.getBoundingClientRect();
  const x=e.detail?e.clientX:rect.left+rect.width/2;
  const y=e.detail?e.clientY:rect.top+rect.height/2;
  const radius=Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+2;
  const circle=r=>'circle('+r+'px at '+x+'px '+y+'px)';
  wipe.hidden=false;
  // 누르자마자 바로 커짐 (예전: 0.1초 멈춘 뒤 1.1초에 걸쳐 커져서 느리게 느껴짐)
  activeMotion=wipe.animate([{clipPath:circle(4)},{clipPath:circle(radius)}],
    {duration:550,easing:'cubic-bezier(.35,0,.2,1)',fill:'both'});
  activeMotion.onfinish=()=>{
    // 별도 페이지가 있는 방은 예전 상세 화면을 띄우지 않고 원형 전환이 끝나면 바로 이동합니다.
    if(page){finish();return}
    // Removing the circular clip leaves the detail background beneath the page.
    activeMotion.cancel();
    dialog.inert=true;dialog.setAttribute('data-preview','');dialog.scrollTop=0;
    activeMotion=dialog.animate([{transform:'translateY(100%)'},{transform:'translateY(0%)'}],
      {duration:1150,easing:'cubic-bezier(.42,0,.2,1)',fill:'both'});
    activeMotion.onfinish=finish;
  };
}
$('enter').onclick=e=>enter(e,index);opening.onclick=e=>enter(e,index);
// 푸터 링크: 마크업(index.html)의 data-room 으로 방을 찾아 그 방 상세페이지로. data-hash 가 있으면 그 위치로 바로
for(const a of $('footerlinks').querySelectorAll('a[data-room]')){
  const i=rooms.findIndex(r=>r.id===a.dataset.room);if(i<0)continue;
  const page=rooms[i].page,hash=page?(a.dataset.hash||''):'';
  a.href=page?page+hash:'#'+rooms[i].id;
  a.onclick=e=>enter(e,i,hash);
}
function leave(){
  index=detailIndex;
  if(history.state?.roomTour)history.back();
  else{
    const url=new URL(location.href);
    url.hash='';
    url.searchParams.set('room',rooms[index].id);
    history.replaceState(null,'',url);syncDetail();
  }
}
$('back').onclick=leave;dialog.oncancel=e=>{e.preventDefault();leave()};
addEventListener('popstate',syncDetail);
// 상세페이지에서 뒤로 가기로 돌아왔을 때 전환 효과가 남아 있지 않도록 초기화합니다.
addEventListener('pageshow',e=>{if(e.persisted)syncDetail()});
addEventListener('hashchange',syncDetail);
const routeLine=svg.querySelector('.route');
const exitArrow=svg.querySelector('.arrow');
const mapStops=[0];
let routeDistance=0;
for(let i=1;i<tour.length;i++){
  const a=tour[i-1],b=tour[i];
  routeDistance+=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(mapPoints.includes(b)||b===end)mapStops.push(routeDistance);
}
function mapPosition(now){
  if(mapTween){
    const t=Math.min(1,(now-mapTween.start)/600);
    if(t<1&&!reduced.matches){
      schedule();return mapTween.from+(mapTween.to-mapTween.from)*smooth(t);
    }
    mapTween=null;
  }
  let leg=0;
  while(leg<anchors.length-2&&travel>anchors[leg+1])leg++;
  return leg+(travel-anchors[leg])/(anchors[leg+1]-anchors[leg]);
}
const floorLights=floorRegions.map((region,i)=>{
  defs.insertAdjacentHTML('beforeend','<radialGradient id="room-light-'+i+'" gradientUnits="userSpaceOnUse">'+
    '<stop stop-color="var(--map-accent)" stop-opacity=".9"/><stop offset=".46" stop-color="var(--map-accent)" stop-opacity=".58"/>'+
    '<stop offset="1" stop-color="var(--map-accent)" stop-opacity=".18"/></radialGradient>');
  region.style.fill='url(#room-light-'+i+')';
  return document.getElementById('room-light-'+i);
});
const beacon=document.createElementNS(svg.namespaceURI,'g');
beacon.setAttribute('pointer-events','none');
beacon.innerHTML='<circle r="1.15" fill="url(#checkpoint-glow)"/><circle r=".23" fill="var(--map-accent)"/>';
svg.append(beacon);
let lastMapPosition=-10;
function updateTourMap(now){
  const pos=mapPosition(now);
  if(pos===lastMapPosition)return;
  lastMapPosition=pos;
  const leg=Math.min(mapStops.length-2,Math.max(0,Math.floor(pos)));
  const k=pos-leg;
  const visibleLength=mapStops[leg]+(mapStops[leg+1]-mapStops[leg])*k;
  routeLine.setAttribute('stroke-dasharray',visibleLength+' '+routeDistance);
  exitArrow.style.opacity=pos>=mapStops.length-1?'1':'0';
  const p=routeLine.getPointAtLength(visibleLength);
  const moving=pos!==Math.round(pos);
  beacon.style.display=moving?'':'none';
  beacon.setAttribute('transform','translate('+p.x+' '+p.y+')');
  floorRegions.forEach((region,i)=>{
    const weight=smooth(Math.max(0,1-Math.abs(pos-i-1)));
    const light=floorLights[i],active=weight>=.5;
    light.setAttribute('cx',p.x);light.setAttribute('cy',p.y);
    light.setAttribute('r',3.6+8*weight);
    region.style.fillOpacity='calc(var(--floor-opacity) * '+weight+')';
    const marker=markers[i];
    marker.classList.toggle('active',active);
    marker.setAttribute('aria-pressed',String(i===index));
    marker.querySelector('.pin').setAttribute('r',.35+.1*weight);
    const halo=marker.querySelector('.halo');
    halo.style.visibility='visible';halo.style.opacity=weight;
  });
}

function canEnterRoom(){
  return index<rooms.length&&!approach&&!busy&&!dialog.open;
}
world.addEventListener('click',e=>{
  if(e.detail&&canEnterRoom())enter(e,index);
});
world.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.repeat&&canEnterRoom())enter(e,index);
});
new ResizeObserver(schedule).observe(world);theme();syncDetail();if(index===0&&initialRoom!=='about'&&!dialog.open&&!reduced.matches){
  // 스플래시가 재생 중이면 입구에 서 있다가, 스플래시가 미니맵으로 접히며 끝나는 순간 걸어 들어갑니다.
  if(document.getElementById('fp-splash')){
    travel=0;Object.assign(eye,entrance);waitingSplash=true;schedule();
    let go=()=>{if(!waitingSplash)return;waitingSplash=false;walkIn();};
    addEventListener('splash:reveal',go,{once:true});addEventListener('splash:done',go,{once:true});
  }
  else walkIn();
}
// 상세페이지에서 나와 돌아왔을 때: 들어갈 때 원이 커지던 것의 반대로, 아이보리 원이 방 문 쪽으로 오므라들며 방이 보입니다.
// (index.html 이 상세페이지에서 돌아온 것을 알아채면 동작. 원 색은 테마와 상관없이 --paper)
(function returnWipe(){
  const on=document.documentElement.classList.contains('atlas-returning');
  if(!on)return;
  try{const url=new URL(location.href);url.searchParams.delete('from');history.replaceState(history.state,'',url)}catch{}
  const done=()=>{document.documentElement.classList.remove('atlas-returning');wipe.hidden=true};
  if(reduced.matches||dialog.open){done();return}
  // 첫 장면이 실제로 그려진 뒤에 오므리기 시작 (불러오는 중에 시작하면 프레임이 끊겨 덜컹거림)
  const whenReady=fn=>{if(window.__atlasReady)fn();else document.addEventListener('atlas:ready',()=>fn(),{once:true})};
  // 첫 장면이 그려진 다음 프레임에 바로 시작 (예전: 0.12초 + 두 프레임을 더 기다림)
  whenReady(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const r=opening.getBoundingClientRect();
    const x=r.width?r.left+r.width/2:innerWidth/2,y=r.height?r.top+r.height/2:innerHeight/2;
    const radius=Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+2;
    const circle=v=>'circle('+v+'px at '+x+'px '+y+'px)';
    wipe.hidden=false;document.documentElement.classList.remove('atlas-returning');
    const motion=wipe.animate([{clipPath:circle(radius),offset:0},{clipPath:circle(0),offset:1}],
      {duration:550,easing:'cubic-bezier(.35,0,.2,1)',fill:'both'});   // 들어갈 때 원이 커지던 것과 같은 빠르기·곡선을 거꾸로
    motion.onfinish=()=>{motion.cancel();wipe.hidden=true};
  })));
})();

// 사용성 테스트용 숨은 키: M을 누르면 이동 중 벽 줄눈·밀도 효과를 끄고 켭니다(어지럽다는 참가자용).
addEventListener('keydown',e=>{if((e.key==='m'||e.key==='M')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!(e.target instanceof HTMLInputElement)){calm=!calm;schedule();}});

// 모바일: '미니맵 열기' 버튼으로 미니맵 펼치기/접기 (방을 고르면 자동으로 접힘)
(()=>{const b=document.getElementById('mm-toggle');if(!b)return;
  const set=o=>{document.body.classList.toggle('mm-open',o);b.setAttribute('aria-expanded',o?'true':'false');b.setAttribute('aria-label',o?'미니맵 닫기':'미니맵 열기');};
  b.addEventListener('click',()=>set(!document.body.classList.contains('mm-open')));
  document.getElementById('minimap')?.addEventListener('click',()=>{if(matchMedia('(max-width:760px)').matches)setTimeout(()=>set(false),50);});
})();
