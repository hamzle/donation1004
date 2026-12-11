import { drawMaps as paintCourseMaps } from './map-canvas.js';
import { checkConditions, parseIntent } from './course-planner.js';
import { accessToken, currentUser, profile, signIn, signOut, signUp } from './auth-client.js';
import { icon } from './icons.js';
import { btn, chips, esc, field, fmt, header, id, metric, options, section, tag } from './ui.js';
import { renderGoogleMaps } from './google-maps.js?v=20261212-2';

'use strict';
const app=document.querySelector('#app');
const dialog=document.querySelector('#dialog');
const nav=[['home','홈','home'],['map','코스·지도','map'],['crew','크루','people'],['shorts','숏츠·릴스','video'],['donate','기부·스토어','heart'],['sos','SOS','aid']];
const modes={moto:'오토바이',bike:'자전거',running:'러닝',transit:'대중교통'};
const themes={market:'전통시장',festival:'지역축제',wellness:'웰니스',food:'로컬 미식'};
const times={weekend:'주말',evening:'저녁',both:'주말 저녁',today:'오늘'};
const langs={any:'조건 없음',foreign:'외국어',en:'영어',ja:'일본어',zh:'중국어'};
const fixture=[
 {id:'river',title:'한강 노을 & 망원시장',area:'망원 · 한강',km:8.4,min:50,cost:'시장 소비 선택',modes:['bike','running'],theme:['market','food','wellness'],stops:['망원한강공원','망원시장','월드컵공원'],market:'망원시장',route:[[13,66],[23,56],[40,55],[53,42],[67,39],[79,30]]},
 {id:'night',title:'남산 야경 & 남대문시장',area:'남산 · 회현',km:10.2,min:60,cost:'시장 소비 선택',modes:['moto','transit'],theme:['market','food'],stops:['남산공원','회현역','남대문시장'],market:'남대문시장',route:[[17,71],[31,65],[50,53],[58,44],[72,44],[81,33]]},
 {id:'marina',title:'여의도 마리나 & 한강 산책',area:'여의도 · 한강',km:5,min:45,cost:'체험 비용 별도 확인',modes:['yacht','fish'],theme:['wellness'],stops:['서울마리나','여의도한강공원','문화의 마당'],market:null,route:[[12,56],[28,60],[43,52],[60,49],[72,39],[85,35]]}
];
const examples=['주말 저녁 바이크로 갈 수 있는 지역축제와 전통시장, 외국어 가능 약국','자전거로 한강과 전통시장을 둘러보고 싶어요','러닝하고 웰니스 코스를 들르고 싶어요'];
const defaultCrews=[
 {id:'mangwon',name:'망원 나이트 롤',area:'마포구',sport:'자전거',cause:'지역 상권',description:'한강에서 저녁 라이딩을 하고 망원시장에 들르는 크루입니다.',members:24,km:128.4,settled:64000,goal:100000,events:[{id:'mangwon-ride',name:'토요일 한강 라이딩',date:'2026-12-19T17:00',place:'망원한강공원 입구'}]},
 {id:'seoul',name:'서울 로컬 라이더스',area:'중구',sport:'오토바이',cause:'지역 필수의료',description:'서울의 골목과 전통시장을 연결하는 주말 라이딩을 함께합니다.',members:18,km:215.1,settled:42000,goal:80000,events:[]},
 {id:'runners',name:'여의도 리버 러너스',area:'영등포구',sport:'러닝',cause:'환경 정화',description:'한강 러닝과 수변 플로깅에 함께 참여하는 모임입니다.',members:31,km:95.2,settled:32000,goal:60000,events:[]}
];
const storageKey='seoul-ride-local-care-v1';
const defaults={points:12400,records:[],donations:[],crews:defaultCrews,membership:{},attendance:[],coupons:[],visits:[]};
let data;
try{data={...defaults,...JSON.parse(localStorage.getItem(storageKey)||'{}')}}catch{data=structuredClone(defaults)}
let form={query:'',mode:'',time:'',theme:'',lang:''};
let plan=null,livePlan=null,routeId='river',run=0,demoRide=null,crewId=null,role='visitor',donationTab='challenge',toastTimer;
let crewFilters={area:'',sport:'',cause:''};
let account=null, accountProfile=null;
let shortsFeed=[{id:'han-river',title:'한강에서 만나는 저녁 라이딩',author:'망원 나이트 롤',course:'한강 노을 & 망원시장',src:'',poster:'assets/han-river.webp'}];
let pharmacies=[], pharmacyLoading=false;
const route=()=>fixture.find(r=>r.id===routeId)||fixture[0];
const currentCrew=()=>data.crews.find(c=>c.id===crewId);
function save(){try{localStorage.setItem(storageKey,JSON.stringify(data));return true}catch{notify('브라우저 저장 공간을 사용할 수 없어 현재 탭에만 표시합니다.');return false}}
function notify(text){clearTimeout(toastTimer);document.querySelector('#toast').textContent=text;toastTimer=setTimeout(()=>document.querySelector('#toast').textContent='',3200)}
function page(){const key=location.hash.slice(1).split('?')[0];return nav.some(([x])=>x===key)?key:'home'}
function go(key){if(page()===key){render();return}location.hash=key}
function selectCourse(item){run++;plan=null;routeId=item.id;go('map')}
function setForm(node){form=Object.fromEntries(new FormData(node));}
function home(){
 const item=fixture[0];
 return '<section class="hero"><div><span class="hero-tag">SEOUL RIDE & LOCAL CARE</span><h1>서울을 달리고,<br><span>동네를 잇다.</span></h1><p>라이딩 코스를 찾고, 지역과 나눔으로 연결하세요.</p></div><span class="hero-credit">한강 풍경 · 생성 이미지</span></section>'+
 '<div class="columns"><div class="stack">'+section('어디로 달려볼까요?',
 '<p class="sub">가고 싶은 곳과 원하는 조건을 알려주세요.</p><form id="search-form"><label class="field" for="query"><span class="sr-only">코스 요청</span><textarea maxlength="300" id="query" name="query" placeholder="예: 주말 저녁에 바이크로 갈 수 있는 전통시장과 가까운 약국을 찾아줘">'+esc(form.query)+'</textarea></label>'+
 '<div class="chiprow">'+chips(Object.fromEntries(Object.entries(modes)),form.mode,'mode')+'</div><input type="hidden" name="mode" value="'+esc(form.mode)+'"><div class="fields">'+field('방문 시간','time',{'':'선택 안 함',...times},form.time)+field('테마','theme',{'':'선택 안 함',...themes},form.theme)+field('의료 언어','lang',{'':'선택 안 함',...langs},form.lang)+'</div><button class="btn wide" type="submit">'+icon('spark')+' 코스 만들기</button></form><div class="examples"><button type="button" class="example" data-action="example" data-val="0">주말 야간 라이딩 예시</button><button type="button" class="example" data-action="example" data-val="1">한강 자전거 예시</button></div>',tag('프롬프트 기반','safe'))+
 section('이동 수단별 코스','<div class="features">'+[['moto','bike'],['bike','bike'],['running','bike'],['transit','map']].map(([mode,ic])=>'<button type="button" class="tile" data-action="activity" data-val="'+mode+'">'+icon(ic)+modes[mode]+'</button>').join('')+'</div>')+
 '</div><div class="stack">'+section('추천 코스',map(item)+'<p class="course-title">'+item.title+'</p><p class="sub">한강 자전거길과 골목 시장을 잇는 코스</p>'+stats(item)+btn('코스 자세히 보기','featured','secondary wide'),tag('한강 · 마포'))+
 section('함께 달리는 크루','<div class="row"><p class="sub" style="margin:0">지역 크루의 라이딩 일정과 공동 기부 목표를 확인하세요.</p>'+btn('크루 찾기','open-crews','secondary')+'</div>')+'</div></div>';
}
function stats(item){return '<div class="stats"><span>'+icon('map')+item.km+' km</span><span>'+icon('clock')+'약 '+item.min+'분</span><span>'+icon('pin')+'경유지 '+item.stops.length+'곳</span></div>'}
function map(item,large=false){
 const positions=[item.route[0],item.route[2],item.route.at(-1)];
 return '<div class="course-map '+(large?'large':'')+'" data-map="'+item.id+'"><canvas aria-hidden="true"></canvas>'+positions.map(([x,y],i)=>'<button type="button" class="map-marker" data-action="marker" data-val="'+item.id+':'+i+'" style="left:'+x+'%;top:'+y+'%" aria-label="'+esc(item.stops[i])+'">'+(i+1)+'</button>').join('')+'<button type="button" class="map-marker medical" data-action="marker" data-val="'+item.id+':3" style="left:69%;top:64%" aria-label="샘플 의료 지점">'+icon('aid')+'</button><span class="map-label">데모 지도 · 길 안내용 아님</span></div>';
}
function liveMap(item){
 return '<div class="google-map" data-google-map data-stops="'+esc(JSON.stringify(item.stops))+'" data-route="'+esc(JSON.stringify(item.coordinates||[]))+'" data-mode="'+esc(plan?.intent?.mode||'bike')+'" aria-label="'+esc(item.title)+' Google 지도"></div><p class="footnote">로그인 후 프롬프트와 공공데이터 좌표를 바탕으로 실제 도로 경로를 표시합니다. 도로 상황은 출발 전에 다시 확인하세요.</p>';
}
function drawMaps(){ paintCourseMaps(livePlan ? [...fixture, livePlan.course] : fixture); }
window.addEventListener('resize', drawMaps);
const steps=['요청 조건 분석','관광·축제 샘플 조회','운영·통행 조건 검사','의료·로컬 혜택 연결'];
function list(value){return Array.isArray(value)?value:[]}
function liveCourse(source){
 const transit=list(source.subway).slice(0,2).map(x=>x.stationNm).filter(Boolean);
 const event=list(source.events)[0];
 const stops=[source.poi,...transit,event?.place].filter(Boolean).filter((x,i,all)=>all.indexOf(x)===i);
 const coordinates=list(source.routePoints).map(x=>({lat:Number(x.lat||x.mapy),lng:Number(x.lng||x.mapx),name:x.name||x.title||source.poi})).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng));
 return {id:'live',title:source.poi+' 맞춤 라이딩',area:source.poi,km:Math.max(3,stops.length*2.4),min:Math.max(30,stops.length*18),cost:'공공데이터 기반 · 현장 비용 확인',modes:Object.keys(modes),theme:Object.keys(themes),stops:stops.length?stops:[source.poi],coordinates,market:null,route:[[13,66],[28,57],[44,51],[60,43],[76,36],[86,29]]};
}
function liveDetails(source){
 const weather=source.weather||{}, population=source.population||{}, air=source.air||{};
 const rows=[
  weather.temp!==undefined&&['날씨',`${weather.temp}℃ · 체감 ${weather.sensibleTemp??'-'}℃ · ${weather.precipitation||'강수 정보 없음'}`],
  population.congestLvl&&['혼잡도',`${population.congestLvl} · 약 ${population.ppltnMin??'-'}~${population.ppltnMax??'-'}명`],
  air.airIdx&&['대기질',`${air.airIdx} · PM10 ${air.pm10??'-'} / PM2.5 ${air.pm25??'-'}`],
 ].filter(Boolean);
 const event=list(source.events)[0];
 if(event)rows.push(['문화행사',`${event.title}${event.period?' · '+event.period:''}`]);
 return '<div class="list">'+rows.map(([name,value])=>'<div class="item"><strong>'+esc(name)+'</strong><small>'+esc(value)+'</small></div>').join('')+'</div>';
}
async function makePlan(node){
 setForm(node);
 if(!form.query.trim()){
  notify('AI에 전달할 요청 문장을 입력하세요.');node.querySelector('textarea').focus();return;
 }
 const token=await accessToken();
 if(!token){
  notify('공공데이터 코스 조회는 로그인 후 이용할 수 있습니다.');
  go('home');setTimeout(()=>authDialog('signin'),0);return;
 }
 const runToken=++run;
  plan={intent:parseIntent(form),step:0,warnings:[]};livePlan=null;
 go('map');
  for(let i=0;i<steps.length;i++){
  await new Promise(resolve=>setTimeout(resolve,170));
  if(runToken!==run)return;
  plan.step=i+1;
  if(i===1){
   try{
    const response=await fetch('/api/playmcp/plan',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+token},body:JSON.stringify({...form,prompt:form.query})});
    const source=await response.json();
    if(response.status===401){notify('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');go('home');setTimeout(()=>authDialog('signin'),0);return}
    if(!response.ok)throw new Error(source.error);
    livePlan={source,course:liveCourse(source)};routeId='live';
   }catch(error){plan.warnings.push(error.message||'PlayMCP 데이터를 불러오지 못했습니다.');}
  }
  if(i===2)plan.warnings.push(...checkConditions(plan.intent,livePlan?.course||route(),{themes,langs}));
  if(page()==='map')render();
 }
 if(page()==='map')notify(livePlan?'PlayMCP 실시간 데이터를 반영했습니다.':'PlayMCP 데이터를 불러오지 못했습니다.');
}
function result(){
 const item=livePlan?.course||route(), intent=plan?.intent;
 const filters=Object.entries(modes).map(([k,v])=>[k,v]);
 const active=intent?.mode||item.modes[0];
 const complete=!plan||plan.step===steps.length;
 const chipsRow='<div class="chiprow">'+chips(Object.fromEntries(filters),active,'course-mode')+'</div>';
 const stage=plan?section('코스 생성 과정','<ol class="steps" aria-label="코스 생성 진행률">'+steps.map((label,i)=>'<li class="'+(i<plan.step?'done':'')+'">'+(i<plan.step?icon('check'):'· ')+label+'</li>').join('')+'</ol>','<span class="tag" role="status">'+plan.step+' / '+steps.length+'</span>'):'';
 const qualifiers=intent?'<div class="chiprow">'+[modes[intent.mode],[intent.visitDate,intent.time?times[intent.time]:null,intent.exact].filter(Boolean).join(' '),...intent.themes.map(t=>themes[t]),intent.medical,langs[intent.lang]].filter(Boolean).map(x=>tag(x)).join('')+'</div>':'';
 if(!complete)return header('코스·지도','요청 조건에 맞는 서울 코스를 탐색합니다.')+qualifiers+'<div class="stack">'+stage+'</div>';
 const warnings=plan?.warnings||[];
 const local=livePlan?'<p class="sub">인근 따릉이 '+list(livePlan.source.bikes).length+'곳 · 주차장 '+list(livePlan.source.parking).length+'곳 · 지하철역 '+list(livePlan.source.subway).length+'곳을 PlayMCP에서 조회했습니다.</p>':item.market?'<div class="item"><strong>'+item.market+'</strong><small>전통시장 체크포인트 · 시연</small></div>'+btn(data.coupons.includes(item.id)?'데모 쿠폰 받음':'데모 쿠폰 받기','coupon','secondary',data.coupons.includes(item.id)?'disabled':''):'<p class="empty">이 코스의 전통시장 체크포인트는 준비 중입니다.</p>';
 return header('코스·지도','장소, 이동 조건과 주변 안전 정보를 함께 확인하세요.')+chipsRow+qualifiers+
 '<div class="columns"><div class="stack">'+section(item.title,map(item,true)+stats(item)+'<p class="sub">예상 경비 · '+item.cost+'</p><div class="list">'+item.stops.map((stop,i)=>'<div class="item"><strong>'+(i+1)+'. '+stop+'</strong><small>'+ (livePlan?'PlayMCP 조회 장소':'운영시간 확인 필요 · 출처 샘플 데이터') +'</small></div>').join('')+'</div><div class="buttons"><a class="btn secondary" href="https://map.kakao.com/link/search/'+encodeURIComponent(item.stops[0])+'" target="_blank" rel="noopener noreferrer">카카오맵에서 출발지 보기</a>'+btn('코스 링크 복사','share','secondary')+btn('샘플 주행 시작','ride')+'</div>',tag(livePlan?'PlayMCP 실시간 데이터':'데모 경로',livePlan?'safe':'demo'))+
 (livePlan?section('실시간 현황',liveDetails(livePlan.source),tag('기준 '+esc(livePlan.source.weather?.baseDateTime||livePlan.source.population?.baseDateTime||livePlan.source.queriedAt),'safe')):'')+
 section('실제 장소 · Google 지도',liveMap(item),tag('Places 검색','safe'))+
 section('로컬 혜택','<div class="stack">'+local+'</div>')+'</div><div class="stack">'+stage+
 section('조건 확인',warnings.length?'<div class="list">'+warnings.map(w=>'<div class="notice">'+esc(w)+'</div>').join('')+'</div>':'<div class="notice">운영시간과 통행 가능 여부는 방문 전에 확인하세요.</div>')+
 section('주변 안전 정보','<p class="sub">샘플 의료 지점의 운영시간·통역·진료 여부는 확인이 필요합니다.</p><div class="item"><strong>코스 주변 '+(intent?.medical==='약국'?'약국':'의료기관')+' · 샘플</strong><small>진료 가능 여부 확인 전</small></div><div class="buttons">'+btn('SOS 안내','safety','secondary')+'</div>')+'</div></div>';
}
function sos(){
 return header('SOS · 의료 안내','위급 상황에서는 긴급 신고를 우선하세요.')+
 '<section class="callout"><h2>응급 상황은 119에 신고하세요.</h2><p>의료 기관의 위치·운영시간·언어 지원은 출발 전에 확인하세요.</p>'+btn(icon('phone')+' 119 전화 연결','emergency','danger')+'</section>'+
 section('주변 약국','<p class="sub">공공데이터 약국 정보를 지도에 표시합니다.</p><div class="buttons">'+btn(pharmacyLoading?'약국 위치 불러오는 중…':'지도에 약국 열기','pharmacies','secondary',pharmacyLoading?'disabled':'')+'</div>'+(pharmacies.length?'<div class="google-map" data-pharmacy-map data-pharmacies="'+esc(JSON.stringify(pharmacies))+'" aria-label="주변 약국 지도"></div><div class="list">'+pharmacies.slice(0,5).map(p=>'<div class="item"><strong>'+esc(p.name)+'</strong><small>'+esc(p.address||'주소 정보 없음')+'</small></div>').join('')+'</div>':'')+'<p class="footnote">표시 위치와 영업 여부는 방문 전 전화로 확인하세요.</p>',tag('공공데이터','safe'));
}
function donation(){
 const earned=data.records.reduce((s,r)=>s+r.points,0), km=data.records.reduce((s,r)=>s+r.km,0);
 const pending=data.donations.reduce((s,r)=>s+r.won,0);
 const rankings=[...data.crews].sort((a,b)=>b.settled-a.settled).slice(0,5).map((c,i)=>'<div class="row rank"><strong>'+(i+1)+'. '+esc(c.name)+'</strong><span>'+fmt(c.settled)+'원</span></div>').join('');
 const ledger=[...data.donations].reverse().map(x=>'<div class="item"><div class="row"><strong>'+esc(x.campaign)+'</strong>'+tag('정산 대기','demo')+'</div><small>'+fmt(x.points)+'P · '+fmt(x.won)+'원 상당'+(x.crew?' · '+esc(data.crews.find(c=>c.id===x.crew)?.name||'이전 크루'):'')+'</small></div>').join('');
 const products=[['에어로 선글라스',39000,7],['리커버리 마사지볼',16000,5],['로컬 곡물 선물 상자',28000,10]];
 return header('기부·스토어','주행에서 쌓은 포인트와 기부 신청 내역을 확인하세요.')+
 '<div class="chiprow">'+chips({challenge:'기부·봉사 챌린지',store:'착한 소비 스토어'},donationTab,'donation-tab')+'</div>'+
 (donationTab==='store'?section('착한 소비 스토어','<p class="sub">상품과 기부율을 확인하는 스토어 화면입니다. 결제 연동은 후속 범위입니다.</p><div class="crew-grid">'+products.map(([name,price,rate])=>'<div class="item">'+tag(rate+'% 기부','demo')+'<h2>'+name+'</h2><p>'+fmt(price)+'원</p></div>').join('')+'</div>'):
 '<div class="columns"><div class="stack">'+section('나의 라이딩 마일리지','<div class="grid3">'+metric('보유 포인트',fmt(data.points)+'P')+metric('시연 주행',fmt(km)+'km')+metric('정산 대기',fmt(pending)+'원')+'</div><p class="footnote">이 화면에서 적립한 포인트 '+fmt(earned)+'P · 시연 1km = 10P</p><div class="buttons">'+btn('기부 전환','donate-open')+'</div>')+
 section('기부 신청 내역',ledger?'<div class="list">'+ledger+'</div>':'<p class="empty">기부 전환을 신청하면 여기에 표시됩니다.</p>')+'</div><div class="stack">'+section('크루 기부 랭킹',rankings||'<p class="empty">등록된 크루가 없습니다.</p>',tag('샘플 확정 실적','demo'))+'</div></div>');
}
function shorts(){
 const cards=shortsFeed.map(video=>'<article class="card short-card">'+(video.src?'<video controls preload="metadata" src="'+esc(video.src)+'"></video>':'<div class="short-cover" style="background-image:linear-gradient(0deg,#132e24f0,#132e2400),url(\''+esc(video.poster)+'\')">'+tag('콘텐츠 예시','demo')+'</div>')+'<h2>'+esc(video.title)+'</h2><small>'+esc(video.author)+' · '+esc(video.course)+'</small><div class="buttons">'+btn('영상 속 코스','featured','secondary')+'</div></article>').join('');
 return header('숏츠·릴스','라이딩 영상과 로컬 콘텐츠를 보고 직접 공유하세요.')+'<div class="row">'+tag('동영상 페이지','safe')+btn('동영상 업로드','short-upload')+'</div><div class="short-grid">'+cards+'</div>';
}
function crewStatus(c){return role==='admin'?'admin':(data.membership[c.id]||'none')}
function crewList(){
 const groups={area:['area','지역'],sport:['sport','운동'],cause:['cause','기부 목적']};
 const filters=Object.entries(groups).map(([k,[prop,label]])=>'<label class="field">'+label+'<select data-crew-filter="'+k+'">'+options({'':'전체',...Object.fromEntries([...new Set(data.crews.map(c=>c[prop]))].map(v=>[v,v]))},crewFilters[k])+'</select></label>').join('');
 const listed=data.crews.filter(c=>Object.keys(groups).every(k=>!crewFilters[k]||c[k]===crewFilters[k]));
 return header('라이딩 크루','지역에서 만나 함께 달리고, 공동 기부 목표를 만들어보세요.')+
 '<div class="row"><div class="chiprow" aria-label="시연 역할">'+chips({visitor:'참여자 보기',admin:'관리자 보기'},role,'role')+'</div>'+btn('크루 만들기','crew-create')+'</div><div class="fields">'+filters+'</div>'+
 '<div class="crew-grid">'+listed.map(c=>'<article class="card"><div class="row"><span class="crew-hue">'+icon('people')+'</span>'+tag(c.sport)+'</div><h2>'+esc(c.name)+'</h2><p class="sub">'+esc(c.area)+' · '+esc(c.cause)+'</p><p class="sub">'+esc(c.description)+'</p><div class="stats"><span>'+icon('people')+(c.members+(data.membership[c.id]==='member'?1:0))+'명</span><span>'+icon('bike')+fmt(crewKm(c))+' km</span></div><div class="buttons">'+btn('크루 자세히 보기','crew-open','secondary','data-val="'+esc(c.id)+'"')+'</div></article>').join('')+'</div>'+
 (listed.length?'':'<p class="empty">조건에 맞는 크루가 없습니다.</p>');
}
function crewKm(c){return c.km+data.records.filter(x=>x.crew===c.id).reduce((s,x)=>s+x.km,0)}
function crewDetail(c){
 const state=crewStatus(c), admin=state==='admin', member=state==='member'||admin;
 const events=c.events.map(e=>{
  const attending=data.attendance.includes(e.id);
  return '<div class="item"><strong>'+esc(e.name)+'</strong><small>'+esc(e.date.replace('T',' '))+' · '+esc(e.place)+'</small>'+
   (member?'<div class="buttons">'+btn(attending?'참여 취소':'참여 신청','attend','secondary','data-val="'+esc(e.id)+'"')+
   (attending?btn('단체 샘플 주행','crew-ride','secondary','data-val="'+esc(e.id)+'"'):'')+'</div>':'')+'</div>';
 }).join('');
 const pending=data.donations.filter(x=>x.crew===c.id).reduce((s,x)=>s+x.won,0);
 const checked=data.visits.includes(c.id);
 return '<div class="row" style="margin-bottom:12px">'+btn('크루 목록','crew-list','secondary')+'<div class="chiprow">'+chips({visitor:'참여자 보기',admin:'관리자 보기'},role,'role')+'</div></div>'+
 '<header class="crew-cover">'+tag(c.area+' · '+c.sport)+'<h1>'+esc(c.name)+'</h1><p>'+esc(c.description)+'</p><div class="buttons">'+
 (admin?btn('크루 수정','crew-edit')+btn('크루 삭제','crew-delete','danger'):state==='requested'?'<span class="badge demo">승인 대기</span>':member?'<span class="badge">가입 완료</span>':btn('가입 신청','crew-join'))+'</div></header>'+
 '<div class="columns"><div class="stack">'+section('크루 활동 현황','<div class="grid3">'+metric('누적 주행',fmt(crewKm(c))+'km')+metric('확정 샘플',fmt(c.settled)+'원')+metric('정산 대기',fmt(pending)+'원')+'</div><p class="footnote">단체 활동은 한 기록으로 개인과 크루 통계에 연결됩니다.</p>')+
 section('공동 기부 목표','<p class="sub">'+esc(c.cause)+' · '+fmt(c.settled)+'원 / '+fmt(c.goal)+'원</p><progress class="progress" aria-label="공동 기부 목표 달성률" max="'+c.goal+'" value="'+Math.min(c.goal,c.settled)+'"></progress>'+(admin?'<div class="buttons">'+btn('목표 변경','crew-goal','secondary')+'</div>':''))+
 section('지역 상권 방문','<p class="sub">시장 방문 인증을 시연합니다.</p>'+(member?btn(checked?'방문 확인됨':'샘플 방문 인증','crew-visit','secondary',checked?'disabled':''):'<p class="footnote">가입 승인 후 참여할 수 있습니다.</p>'))+
 '</div><div class="stack">'+section('라이딩 일정',(admin?btn('일정 추가','event-create','secondary'):'')+'<div class="list" style="margin-top:10px">'+(events||'<p class="empty">등록된 일정이 없습니다.</p>')+'</div>')+
 (admin?section('가입 신청 관리',data.membership[c.id]==='requested'?'<div class="item"><strong>시연 참여자</strong><div class="buttons">'+btn('승인','crew-approve')+btn('거절','crew-reject','secondary')+'</div></div>':'<p class="empty">대기 중인 신청이 없습니다.</p>'):'')+'</div></div>';
}
function render(){
 const view=page();
 document.querySelector('#nav').innerHTML=nav.map(([key,label,ic])=>'<button class="nav" type="button" data-go="'+key+'" '+(view===key?'aria-current="page"':'')+'>'+icon(ic)+'<span>'+label+'</span></button>').join('');
 document.querySelector('#crumb').textContent=view==='home'?'서울 라이드·로컬 케어':nav.find(([key])=>key===view)[1];
 document.querySelector('#points').innerHTML=icon('coins')+fmt(data.points)+' P';
 const accountBadge=document.querySelector('#account-badge');
 const loggedIn=Boolean(account&&accountProfile);
 document.querySelector('#auth').textContent=loggedIn?'로그아웃':'로그인';
 accountBadge.textContent=loggedIn?accountProfile.nickname+' · 로그인됨':'게스트 · 시연 모드';
 accountBadge.classList.toggle('signed-in',loggedIn);
 app.innerHTML=({home,map:result,crew:()=>currentCrew()?crewDetail(currentCrew()):crewList(),donate:donation,shorts,sos})[view]();
 drawMaps();
 renderGoogleMaps();
}
function modal(title,content){
 dialog.innerHTML='<div class="row"><h2 id="dialog-title">'+title+'</h2><button type="button" class="close" data-action="close" aria-label="닫기">'+icon('close')+'</button></div>'+content;
 if(!dialog.open)dialog.showModal();
}
function closeDialog(){if(dialog.open)dialog.close()}
function input(label,name,value='',attrs=''){
 return '<label class="field">'+label+'<input name="'+name+'" value="'+esc(value)+'" '+attrs+'></label>';
}
function dialogForm(action,content,label){
 return '<form data-form="'+action+'">'+content+'<button class="btn wide" type="submit">'+label+'</button></form>';
}
function authDialog(mode='signin'){
 const isSignUp=mode==='signup';
 modal(isSignUp?'회원가입':'로그인',dialogForm(isSignUp?'auth-signup':'auth-signin',
  (isSignUp?input('닉네임','nickname','','required minlength="2" maxlength="24" autocomplete="nickname"'):'')+
  input('이메일','email','','required type="email" autocomplete="email"')+
  input('비밀번호','password','','required type="password" minlength="8" autocomplete="'+(isSignUp?'new-password':'current-password')+'"')+
  '<p class="footnote">비밀번호는 8자 이상 입력하세요.</p>'+btn(isSignUp?'이미 계정이 있어요 · 로그인':'처음이신가요 · 회원가입',isSignUp?'auth-open-signin':'auth-open-signup','secondary wide'),
  isSignUp?'회원가입':'로그인'));
}
async function refreshAccount(){
 try{
  account=await currentUser();
  if(account){
   try{
    accountProfile=await profile();
    data.points=accountProfile.points;
   }catch(error){
    accountProfile={nickname:account.user_metadata?.nickname||account.email?.split('@')[0]||'라이더',points:0};
    data.points=0;
    console.warn('Supabase profile unavailable:',error.message);
   }
  }
 }catch(error){ account=null; accountProfile=null; console.warn('Supabase session unavailable:',error.message); }
 render();
}
function crewEditor(c){
 modal(c?'크루 수정':'크루 만들기',dialogForm(c?'crew-edit':'crew-create',
 input('크루 이름','name',c?.name,'required maxlength="35"')+input('지역','area',c?.area,'required maxlength="24"')+
 field('운동','sport',Object.fromEntries(Object.values(modes).map(x=>[x,x])),c?.sport||'자전거')+
 field('기부 목적','cause',{'지역 필수의료':'지역 필수의료','지역 상권':'지역 상권','환경 정화':'환경 정화'},c?.cause||'지역 필수의료')+
 input('모임 소개','description',c?.description,'required maxlength="100"')+
 input('공동 목표(원)','goal',c?.goal??100000,'required type="number" min="1" max="100000000" step="1"'),'저장'));
}
function rideModal(eventId){
 const c=eventId?currentCrew():null;
 if(eventId&&(!c||!['member','admin'].includes(crewStatus(c))||!c.events.some(e=>e.id===eventId)||!data.attendance.includes(eventId)))return;
 const item=c?fixture.find(r=>r.modes.some(m=>modes[m]===c.sport))||route():route();
 if(demoRide&&demoRide.crew===(c?.id||null)&&demoRide.eventId===(eventId||null)&&demoRide.course===item.id){rideProgress();return}
 modal(c?'단체 샘플 주행':'샘플 주행',
 '<p class="sub">'+esc(c?c.name:item.title)+' · '+fmt(item.km)+'km</p>'+
 '<p class="notice">시연 좌표를 사용합니다. 위치 권한을 요청하지 않으며 1km당 10P를 적립합니다.</p>'+
 btn('샘플 주행 시작','begin-ride','wide','data-val="'+esc(eventId||'')+'"'));
}
function rideProgress(){
 if(!demoRide)return;
 modal('샘플 주행 중','<p class="sub">샘플 경로를 주행하는 중입니다.</p><div class="row" style="margin-bottom:14px">'+metric('완주 거리',fmt(demoRide.km)+' km')+metric('예상 적립',fmt(demoRide.points)+' P')+'</div>'+btn('주행 종료 및 적립','finish-ride','wide'));
}
function storeChange(message){
 const saved=save();
 closeDialog();render();
 if(saved)notify(message);
}
function shareRoute(){
 const url=new URL(location.href);
 url.hash='map?course='+route().id;
 const fallback=()=>modal('코스 링크','<p class="sub">'+(url.protocol==='file:'?'이 주소는 현재 HTML 파일에서만 열립니다. 파일과 함께 전달할 코스 코드는 <strong>'+esc(url.hash)+'</strong>입니다.':'아래 주소를 복사하세요.')+'</p><label class="field">코스 주소<input readonly value="'+esc(url.href)+'"></label>');
 if(navigator.clipboard&&url.protocol!=='file:')navigator.clipboard.writeText(url.href).then(()=>notify('코스 링크를 복사했습니다.'),fallback);
 else fallback();
}
function callEmergency(){
 modal('119 전화 연결','<p class="sub">전화가 가능한 기기에서 긴급 신고를 연결합니다.</p><a class="btn danger wide" href="tel:119">'+icon('phone')+' 119 전화 걸기</a>');
}
function handleAction(action,value){
 const c=currentCrew();
 const canManage=c&&role==='admin';
 switch(action){
  case 'auth-open-signin':authDialog('signin');break;
  case 'auth-open-signup':authDialog('signup');break;
  case 'auth-signout':
   signOut().then(()=>{account=null;accountProfile=null;data.points=defaults.points;closeDialog();render();notify('로그아웃했습니다.');}).catch(error=>notify(error.message));
   break;
  case 'close':closeDialog();break;
  case 'example':
   setForm(document.querySelector('#search-form'));form.query=examples[Number(value)];render();document.querySelector('#query').focus();break;
  case 'mode':
   setForm(document.querySelector('#search-form'));form.mode=value;render();document.querySelector('[data-action="mode"][aria-pressed="true"]').focus();break;
  case 'featured':selectCourse(fixture[0]);break;
  case 'activity':
  case 'course-mode':{
   const selected=fixture.find(x=>x.modes.includes(value));
   if(selected){run++;routeId=selected.id;plan={intent:{mode:value,themes:[],lang:'any',medical:'주변 의료'},step:steps.length,warnings:checkConditions({mode:value,themes:[],lang:'any'},selected,{themes,langs})};go('map')}
   break;
  }
  case 'marker':{
   const [key,index]=value.split(':');const item=fixture.find(x=>x.id===key);
   modal(esc(item.stops[index]||'코스 주변 의료 지점'),'<p class="sub">샘플 데이터입니다. 출발 전 실제 위치와 운영시간을 확인하세요.</p>');
   break;
  }
  case 'coupon':
   if(route().market&&!data.coupons.includes(routeId)){data.coupons.push(routeId);storeChange('데모 쿠폰을 받았습니다.')}
   break;
  case 'share':shareRoute();break;
  case 'safety':go('sos');break;
  case 'route':go('map');break;
  case 'pharmacies':loadPharmacies();break;
  case 'short-upload':
   if(!account){notify('동영상 업로드는 로그인 후 이용할 수 있습니다.');authDialog('signin');return}
   modal('동영상 업로드',dialogForm('short-upload',input('제목','title','','required maxlength="60"')+'<label class="field">동영상 파일<input name="video" type="file" accept="video/*" required></label><p class="footnote">이 데모에서는 업로드한 영상이 현재 브라우저 탭에서만 재생됩니다.</p>','업로드하고 게시'));
   break;
  case 'emergency':callEmergency();break;
  case 'ride':rideModal();break;
  case 'crew-ride':rideModal(value);break;
  case 'begin-ride':{
   if(value&&(!c||!['member','admin'].includes(crewStatus(c))||!c.events.some(e=>e.id===value)||!data.attendance.includes(value)))return;
   if(value&&data.records.some(x=>x.eventId===value)){notify('이 일정의 샘플 주행은 이미 적립했습니다.');return}
   if(demoRide){rideProgress();notify('진행 중인 샘플 주행이 있습니다.');return}
   const item=value?(fixture.find(r=>r.modes.some(m=>modes[m]===c.sport))||route()):route();
   demoRide={id:id(),course:item.id,crew:value?c.id:null,eventId:value||null,km:item.km,points:Math.round(item.km*10)};
   rideProgress();break;
  }
  case 'finish-ride':{
   if(!demoRide)return;
   const finished=demoRide;demoRide=null;
   if(data.records.some(r=>r.id===finished.id||finished.eventId&&r.eventId===finished.eventId)){closeDialog();notify('이미 적립한 주행입니다.');return}
   data.records.push(finished);data.points+=finished.points;
   storeChange(fmt(finished.km)+'km 샘플 주행 완료 · '+finished.points+'P 적립');break;
  }
  case 'donation-tab':donationTab=value;render();document.querySelector('[data-action="donation-tab"][aria-pressed="true"]').focus();break;
  case 'store':donationTab='store';go('donate');break;
  case 'donate-open':{
   if(!data.points){notify('전환할 포인트가 없습니다.');return}
   const campaigns={'지역 필수의료':'지역 필수의료','지역 상권':'지역 상권','환경 정화':'환경 정화'};
   const joined=Object.fromEntries(data.crews.filter(x=>data.membership[x.id]==='member').map(x=>[x.id,x.name]));
   modal('기부 전환',dialogForm('donate','<p class="sub">보유 '+fmt(data.points)+'P · 1P당 10원 상당 · 시연 정산 대기</p>'+field('캠페인','campaign',campaigns,'지역 필수의료')+
    field('연결할 크루','crew',{'':'개인 기부',...joined},'')+input('전환 포인트','points',Math.min(100,data.points),'required type="number" min="1" max="'+data.points+'" step="1"'),'기부 전환 신청'));
   break;
  }
  case 'open-crews':crewId=null;go('crew');break;
  case 'crew-open':crewId=value;render();app.focus();break;
  case 'crew-list':crewId=null;render();app.focus();break;
  case 'role':role=value;render();document.querySelector('[data-action="role"][aria-pressed="true"]').focus();break;
  case 'crew-create':crewEditor();break;
  case 'crew-edit':if(canManage)crewEditor(c);break;
  case 'crew-delete':
   if(canManage)modal('크루 삭제','<p class="sub">'+esc(c.name)+'의 목록과 일정을 이 시연에서 삭제합니다. 기존 주행 및 기부 내역은 보존됩니다.</p>'+btn('크루 삭제 확인','crew-delete-confirm','danger wide'));
   break;
  case 'crew-delete-confirm':
   if(canManage){
    data.crews=data.crews.filter(x=>x.id!==c.id);delete data.membership[c.id];data.attendance=data.attendance.filter(e=>!c.events.some(x=>x.id===e));crewId=null;crewFilters={area:'',sport:'',cause:''};
    storeChange('크루를 삭제했습니다.');
   }
   break;
  case 'crew-join':
   if(c&&crewStatus(c)==='none'){data.membership[c.id]='requested';storeChange('가입 신청을 보냈습니다. 관리자 보기에서 승인할 수 있습니다.')}
   break;
  case 'crew-approve':
  case 'crew-reject':
   if(canManage&&data.membership[c.id]==='requested'){data.membership[c.id]=action==='crew-approve'?'member':'none';storeChange(action==='crew-approve'?'가입을 승인했습니다.':'가입을 거절했습니다.')}
   break;
  case 'crew-goal':
   if(canManage)modal('공동 기부 목표',dialogForm('goal',input('공동 목표(원)','goal',c.goal,'required type="number" min="1" max="100000000" step="1"'),'변경 저장'));
   break;
  case 'event-create':
   if(canManage)modal('라이딩 일정 추가',dialogForm('event',input('일정 이름','name','','required maxlength="40"')+input('일시','date','','type="datetime-local" required')+input('집결 장소','place','','required maxlength="60"'),'일정 저장'));
   break;
  case 'attend':
   if(c&&['admin','member'].includes(crewStatus(c))&&c.events.some(e=>e.id===value)){
    const active=data.attendance.includes(value);
    data.attendance=active?data.attendance.filter(x=>x!==value):[...data.attendance,value];
    storeChange(active?'일정 참여를 취소했습니다.':'일정 참여를 신청했습니다.');
   }
   break;
  case 'crew-visit':
   if(c&&['admin','member'].includes(crewStatus(c))&&!data.visits.includes(c.id)){data.visits.push(c.id);storeChange('샘플 시장 방문을 확인했습니다.')}
   break;
 }
}
async function loadPharmacies(){
 pharmacyLoading=true;render();
 try{
  const token=await accessToken();
  const response=await fetch('/api/pharmacies',{headers:token?{authorization:'Bearer '+token}:{}});
  const source=await response.json();
  if(!response.ok)throw new Error(source.error||'약국 정보를 불러오지 못했습니다.');
  pharmacies=list(source.pharmacies).filter(x=>Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lng)));
  if(!pharmacies.length)notify('표시할 좌표가 있는 약국 정보가 없습니다.');
 }catch(error){notify(error.message||'약국 정보를 불러오지 못했습니다.');}
 finally{pharmacyLoading=false;render();}
}
document.addEventListener('click',e=>{
 const target=e.target.closest('button');
 if(!target||target.disabled)return;
 if(target.dataset.go){
  if(page()==='home'&&target.dataset.go!=='home')setForm(document.querySelector('#search-form'));
  if(target.dataset.go==='crew')crewId=null;
  go(target.dataset.go);return;
 }
 if(target.id==='auth'){if(account)handleAction('auth-signout');else authDialog();return}
 if(page()==='home'&&['featured','activity','open-crews'].includes(target.dataset.action))setForm(document.querySelector('#search-form'));
 if(target.dataset.action)handleAction(target.dataset.action,target.dataset.val);
});
document.addEventListener('change',e=>{
 if(e.target.dataset.crewFilter){crewFilters[e.target.dataset.crewFilter]=e.target.value;const key=e.target.dataset.crewFilter;render();document.querySelector('[data-crew-filter="'+key+'"]').focus()}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();
 if(e.target.id==='search-form'){makePlan(e.target);return}
 const kind=e.target.dataset.form;
 if(!kind)return;
 const values=Object.fromEntries([...new FormData(e.target).entries()].map(([key,value])=>[key,value.trim()]));
 const c=currentCrew();
 switch(kind){
  case 'auth-signin':
  case 'auth-signup':{
   try{
    if(kind==='auth-signup'&&(!values.nickname||values.nickname.length<2||values.nickname.length>24)){notify('닉네임은 2~24자로 입력하세요.');return}
    const result=kind==='auth-signin'?await signIn(values.email,values.password):await signUp(values.email,values.password,values.nickname);
    if(kind==='auth-signup'&&!result.session){closeDialog();notify('인증 이메일을 보냈습니다. 이메일 인증 후 로그인하세요.');return}
    await refreshAccount();closeDialog();notify(kind==='auth-signin'?'로그인했습니다.':'회원가입과 로그인이 완료되었습니다.');
   }catch(error){notify(error.message||'인증 요청을 처리하지 못했습니다.');}
   break;
  }
  case 'short-upload':{
   const file=e.target.querySelector('input[name="video"]')?.files?.[0];
   if(!file||!file.type.startsWith('video/')){notify('재생 가능한 동영상 파일을 선택하세요.');return}
   shortsFeed=[{id:id(),title:values.title,author:accountProfile?.nickname||'라이더',course:route().title,src:URL.createObjectURL(file),poster:''},...shortsFeed];
   closeDialog();go('shorts');notify('동영상을 게시했습니다.');
   break;
  }
  case 'donate':{
   const points=Number(values.points);
   if(!Number.isInteger(points)||points<1||points>data.points){notify('전환할 수 있는 포인트를 입력하세요.');return}
   if(values.crew&&data.membership[values.crew]!=='member')return;
   data.points-=points;
   data.donations.push({id:id(),campaign:values.campaign,crew:values.crew||null,points,won:points*10});
   storeChange('기부 전환을 신청했습니다 · 정산 대기');
   break;
  }
  case 'crew-create':
  case 'crew-edit':{
   if(!values.name||!values.area||!values.description){notify('이름, 지역과 모임 소개를 입력하세요.');return}
   const fields={...values,goal:Number(values.goal)};
   if(kind==='crew-edit'){
    if(!c||role!=='admin')return;
    Object.assign(c,fields);
   }else{
    const fresh={...fields,id:id(),km:0,settled:0,members:1,events:[]};
    data.crews.push(fresh);crewId=fresh.id;role='admin';
   }
   storeChange('크루 정보를 저장했습니다.');break;
  }
  case 'goal':
   if(c&&role==='admin'){c.goal=Number(values.goal);storeChange('공동 목표를 변경했습니다.')}
   break;
  case 'event':
   if(c&&role==='admin'){
    if(!values.name||!values.place){notify('일정 이름과 집결 장소를 입력하세요.');return}
    c.events.push({...values,id:id()});storeChange('라이딩 일정을 추가했습니다.');
   }
   break;
 }
});
function syncHash(){
 const params=new URLSearchParams(location.hash.split('?')[1]||'');
 const selected=fixture.find(x=>x.id===params.get('course'));
 if(page()==='map'&&selected){run++;plan=null;routeId=selected.id}
 render();
}
window.addEventListener('hashchange',()=>{syncHash();window.scrollTo(0,0);app.focus({preventScroll:true})});
document.querySelector('#logo').innerHTML=icon('bike');
syncHash();
refreshAccount();
if(new URLSearchParams(location.search).get('verified')==='1'){
 history.replaceState({},'',location.pathname+location.hash);
 setTimeout(()=>authDialog('signin'),0);
}
