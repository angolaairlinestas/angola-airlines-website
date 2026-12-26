import {cityGuide,guideEvents,country} from './travel.js'
import {allianceCard,alliance,trackerPage,privacy,bugPage,maintenance,unavailable,missing,configure,banner,count,setupLaunch,slideshow,photos} from './launch.js'
import {timeline,memory,localDate} from './journey.js';
import{db,list,save,live,esc,invalidate}from'./data.js';
import{board,news,trip as seats}from'./extra.js';
import{md,stats,loyalty}from'./more.js';
import{showResults,manage,currencyPicker}from'./booking.js';
const $=s=>document.querySelector(s),main=$('main');
const D=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],CAB=['Economy','Premium economy','Business','First'];
const hm=m=>`${m/60|0}h ${String(m%60).padStart(2,'0')}m`,today=localDate;
let A,F,T,X,trip={};
const city=c=>esc(A[c]?.city||c),label=c=>`${A[c]?.city||c} (${c})`;
const code=v=>(v.match(/\(([A-Z]{3})\)/)?.[1]||v.trim().toUpperCase());
const head=(t,img='a350-sfo')=>`<header class="banner" style="background-image:url(assets/${img}.jpg)"><h1>${t}</h1></header>`;
const field=(n,l,a='')=>`<label>${l}<input name="${n}" ${a} required></label>`;
const symbols=[
'M2 14l8-3V4a2 2 0 0 1 4 0v7l8 3v2l-8-1v4l3 2v1l-5-1-5 1v-1l3-2v-4l-8 1Z',
'M3 7h18v14H3zM8 7V3h8v4M7 11v6m10-6v6',
'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'];
const tabs=()=>`<div class="tabs">${['book','manage','status'].map((p,i)=>`<a href="#/${p}" ${(i===0&&!['manage','status'].includes(location.hash.split('/')[1])||location.hash.split('/')[1]===p)?'aria-current="page"':''}><svg viewBox="0 0 24 24"><path d="${symbols[i]}"/></svg>${['Book a flight','Manage booking','Flight status'][i]}</a>`).join('')}</div>`;
const search=()=>`<div class="dock">${tabs()}<form id="search" class="box">
<fieldset><label><input type="radio" name="type" value="return" checked>Return</label><label><input type="radio" name="type" value="one">One way</label><label><input type="radio" name="type" value="multi">Multi-city</label>
<label>Passengers<input name="pax" type="number" min="1" max="9" value="1" required></label>
<select name="cabin" aria-label="Cabin">${CAB.map(c=>`<option>${c}</option>`).join('')}</select></fieldset>
<div class="inputs">${field('from','From','list="ap" placeholder="City or airport"')}<button type="button" id="swap" aria-label="Swap airports">⇄</button>${field('to','To','list="ap" placeholder="City or airport"')}
${field('out','Departure',`type="date" min="${today()}"`)}${field('back','Return',`type="date" min="${today()}"`)}
<button>Search flights <span>→</span></button></div>
<div id="multi" class="wide" hidden>${[2,3,4].map(i=>`<div class="leg"><input name="from${i}" list="ap" placeholder="Flight ${i} from" aria-label="Flight ${i} from"><input name="to${i}" list="ap" placeholder="To" aria-label="Flight ${i} to"><input name="out${i}" type="date" min="${today()}" aria-label="Flight ${i} date"></div>`).join('')}</div><p class="err" role="alert"></p></form></div>`;
const card=(c,from='')=>{
 const a=A[c],art=['LIS','DXB','CPT'].includes(c)?'assets/'+c+'.svg':'',src=a.image_url||art;
 return `<a class="dest" href="#/destination/${c}${typeof from==='string'&&Object.hasOwn(A,from)?'/'+esc(from):''}">${src?`<img src="${esc(src)}" alt="" loading="lazy">`:''}<b>${c}</b><h3>${esc(a.city)}</h3><p>${esc(country(a.country))} <span>↗</span></p></a>`};
const flight=(f,pick)=>`<li><div><b>${f.number}</b> ${esc(f.aircraft)}</div><div class="times"><strong>${f.dep}</strong> ${city(f.origin)} to <strong>${f.arr}${f.day_offset?` (${f.day_offset>0?'+':''}${f.day_offset})`:''}</strong> ${city(f.destination)}<br>${hm(f.duration_min)}, non-stop</div>${pick}</li>`;
const active=()=>{const off=new Set(X.routes.filter(r=>!r.active).map(r=>r.origin+r.destination));return F.filter(f=>!off.has(f.origin+f.destination)&&!off.has(f.destination+f.origin))};
const onDay=(o,d,date)=>{const i=(new Date(date+'T12:00').getDay()+6)%7;return active().filter(f=>f.origin===o&&f.destination===d&&f.days[i]==='1'&&f.status!=='Cancelled').sort((a,b)=>a.dep.localeCompare(b.dep))};
function saved(){
 const places=memory('places').filter(c=>typeof c==='string'&&A[c]?.city)
 const recent=memory('recent').filter(pair=>Array.isArray(pair)&&A[pair[0]]?.city&&A[pair[1]]?.city)
 return head('Saved places')+`<section><h2>Recent searches</h2><div class="quick">${recent.map(([a,b])=>`<a href="#/book/${esc(a)}/${esc(b)}">${city(a)} → ${city(b)}</a>`).join('')||'Your last five airport pairs will appear here.'}</div><button id="clear">Clear searches</button><h2>Saved destinations</h2><div class="grid">${places.map(card).join('')||'<a href="#/destinations">Find a city to save →</a>'}</div><p>Saved on this browser only.</p></section>`
}
const pages={
tracker:()=>head('Live flight tracker','a380')+trackerPage(),
alliance:()=>head('Echo United Alliance','a350-51anos')+alliance(),
privacy:()=>head('Privacy & TAS disclaimer')+privacy(),
bug:()=>head('Report a bug')+bugPage(X.c),
saved,
compare:()=>head('Cabins & baggage')+'<section id="compare"><p class="loading">Loading fares…</p></section>', 
loyalty:()=>head('Palanca Club','a380')+`<section><p>Our fictional frequent flyer club. Points have no cash value.</p></section><form class="box" data-fn="join_club">${field('p_name','Full name')}${field('p_email','Email','type="email"')}<button>Join</button><p class="err"></p></form><form class="box" data-fn="club_account">${field('p_number','Member number')}${field('p_email','Email','type="email"')}<button>View account</button><p class="err"></p></form><section id="member"></section>`,
news:id=>head('Newsroom','a350-sfo')+'<section id="news"></section>',
home:()=>{
 const top=[...new Set([...(X.c.v7_featured||'').toUpperCase().split(/[\s,]+/),'LIS','DXB','CPT','GRU','LHR','JNB'])].filter(c=>Object.hasOwn(A,c));
 const title=X.c.hero_title||'Angola, connected to the world';
 const defaultTitle=/^Angola, connected to the world\.?$/i.test(title);
 const images=photos(X.c);
 return `<div class="hero">
 <div class="sky">${images.map((url,i)=>`<img class="${i?'':'shown'}" src="${esc(url)}" alt="" ${i?'fetchpriority="low"':'fetchpriority="high"'}>`).join('')}</div>
 <div class="copy"><small>Angola Airlines</small>
 <h1>${defaultTitle?'Angola, connected<br>to the <em>world.</em>':esc(title)}</h1>
 <p>${esc(X.c.hero_text)}</p>
 <div class="slides">${images.map((s,i)=>`<button type="button" aria-label="Aircraft photo ${i+1}" data-photo="${esc(s)}" aria-pressed="${!i}"></button>`).join('')}<button type="button" id="rotate">Ⅱ Pause</button></div></div></div>
 ${search()}
 <section class="quick"><a href="#/manage">Online check-in ↗</a><a href="#/tracker">Live tracker ↗</a><a href="#/compare">Compare cabins ↗</a><a href="#/news">Latest news ↗</a></section>
 <section><small>Explore our network</small><div class="heading"><h2>Destination guides</h2><a href="#/destinations">View all destinations →</a></div>
 <div class="grid featured">${top.slice(0,3).map(card).join('')}</div></section>
 ${X.c.offer_text&&!X.c.offer_text.startsWith('No offers')?`<section class="offer"><h2>${esc(X.c.offer_title)}</h2><p>${esc(X.c.offer_text)}</p></section>`:''}
 <section class="split"><img src="assets/a350-51anos.jpg" alt="Independence anniversary livery"><div><small>Behind the livery</small><h2>51 years of independence</h2><p>See Angola’s colours on our black Airbus A350-1000.</p><a href="#/fleet">Explore the fleet →</a></div></section>
 <section id="stats"></section>${allianceCard}
 <section><small>Luanda · Local time</small><div class="heading"><h2>Departures</h2><a href="#/status">Check flight status →</a></div><label>Filter departures<input id="depart" type="search" placeholder="City, airline flight number or aircraft"></label><div id="board"></div></section>
 <section class="split gold"><div><small>Palanca Club</small><h2>Make every flight count.</h2><p>Collect points on eligible simulated journeys and track your membership tier.</p><a class="btn" href="#/loyalty">Visit Palanca Club →</a></div><img src="assets/a350-sfo.jpg" alt="Aircraft at the gate"></section>
 <section><div class="heading"><h2>Latest news</h2><a href="#/news">Newsroom →</a></div><div id="latest"></div></section>`},
book:()=>head('Book a flight')+search()+'<section id="results"></section>',
manage:()=>head('Manage & check in')+`<form id="manage" class="box">${field('ref','Booking reference','maxlength="8"')}${field('last','Last name')}${field('email','Contact email','type="email"')}<button>Find booking</button><p class="err" role="alert"></p></form><section id="booking"></section>`,
status:()=>head('Flight status')+`<form id="status" class="box"><label>Flight number<input name="num" placeholder="DT101"></label><label>From<input name="from" list="ap"></label><label>To<input name="to" list="ap"></label>${field('date','Date',`type="date" value="${today()}"`)}<button>Check status</button><p class="err" role="alert"></p></form><section><p>Scheduled information · <a href="#/tracker">See simulated flights on Echo →</a></p><ul id="results" class="list"></ul></section>`,
destinations:()=>head('Destination guides')+`<section><div class="heading"><h2>Where next?</h2><a href="#/saved">Saved places →</a></div><p>Explore ${Object.keys(A).length} airports. Pick a city for local time, ideas and flight options.</p><div class="box guideSearch"><label>Destination<input type="search" id="q" placeholder="City, country or code" aria-label="Search destinations"></label><label>Non-stop from<input type="search" list="ap" id="nonstop" placeholder="Any airport"></label></div><p id="guideCount" role="status" class="hint"></p><div id="grid" class="grid"></div><button id="more">Show more</button></section>`,
destination:c=>Object.hasOwn(A,c)?head(esc(A[c].city))+cityGuide(A[c],A,active()):missing(),
fleet:()=>head('Our fleet','b739')+`<section><p>Seats and range are indicative figures.</p><div class="grid">${T.map(plane).join('')}</div></section>`,
travel:()=>head('Travel information')+`<section>${[['baggage','Baggage'],['checkin','Check-in'],['online_checkin','Online check-in'],['cabins','Cabin classes'],['assistance','Special assistance'],['documents','Travel documents'],['faqs','FAQs'],['airports','Airport information']].map(([k,l])=>`<details><summary>${l}</summary><p>${md(siteCopy(k))}</p></details>`).join('')}</section>`,
about:()=>head('About us','a380')+`<section>${[['about','Angola Airlines'],['history','Our history'],['mission','Our mission'],['hubs','Our hubs']].filter(([k])=>X.c[k]).map(([k,l])=>`<h2>${l}</h2><p>${md(siteCopy(k))}</p>`).join('')}<p><a href="#/alliance">Meet Echo United Alliance →</a></p><h2>Our network</h2><p>${X.routes.length} routes and ${Object.keys(A).length} airports.</p><h2>Our fleet</h2><p>${T.reduce((s,t)=>s+t.fleet_count,0)} aircraft. <a href="#/fleet">View the fleet</a></p></section>`,
contact:()=>head('Contact us')+`<form id="contact" class="box">${field('name','Name','maxlength="80"')}${field('email','Email','type="email"')}<label>Message<textarea name="message" minlength="10" maxlength="2000" required></textarea></label><button>Send message</button><p class="err" role="alert"></p></form>`};
function plane(t){return`<article>${t.image_url?`<img src="${esc(t.image_url)}" alt="${esc(t.type)}" loading="lazy">`:''}<h3>${esc(t.type)}</h3><p>${t.seats} seats, ${t.range_km.toLocaleString()} km range<br>${t.fleet_count} in fleet, ${esc(t.status)}<br>Cabins: ${esc(t.cabin)}</p></article>`}
function results(){showResults($('#results'),trip,{flights:active(),routes:X.routes,content:X.c,city})}
const copyDefaults={
 checkin:['Check-in times have not been published yet.','Once your fictional booking is confirmed, go to [Manage booking](#/manage) to check in. Have your reference, surname and booking email ready.'],
 baggage:['Baggage allowances have not been published yet.','Your checked bag allowance depends on your fare. [Compare cabins and baggage](#/compare) for the current allowances.'],
 faqs:['Can I pay online? Not yet. No booking or payment provider is connected.','**Do I need to pay?** No. All fares and bookings are simulated.\n\n**Where is my ticket?** Save it after booking or go to [Manage booking](#/manage) with your reference, surname and email. No ticket email is sent.\n\n**Can I check in straight away?** Yes. Choose your seats before confirming check-in.'],
 cabins:['Cabin details vary by aircraft and are still being confirmed.','Cabin availability depends on the aircraft. [Explore fare options](#/compare) and check your seat layout in Manage booking.'],
 about:['Angola Airlines (TAAG, DTVS) is a virtual airline in The Airlien Simulator and a member of Echo United Alliances, Vilis division.','Angola Airlines is a virtual airline in The Airline Simulator and a member of Echo United Alliance.'],
 online_checkin:['Online check-in opens once a booking system is connected.','Open [Manage booking](#/manage) with your reference, surname and email. Pick a seat or use automatic allocation, confirm check-in and save your pass.']
}
const siteCopy=k=>copyDefaults[k]&&X.c[k]===copyDefaults[k][0]?copyDefaults[k][1]:X.c[k]
let lastView
function render(){
 const [,raw,a,b]=location.hash.split('/')
 const p=raw||'home',known=Object.hasOwn(pages,p)&&(!location.hash||location.hash.startsWith('#/'))
 const paused=maintenance(X.c,p)
 configure(X.c)
 closeMenu()
 main.innerHTML=paused?unavailable(X.c):known?pages[p](a):missing()
 scrollTo(0,0)
 document.title=(p==='home'&&!paused?'TAS virtual airline':main.querySelector('h1')?.textContent||'TAS virtual airline')+' | Angola Airlines'
 if(known&&!paused&&lastView!==location.hash)count(p)
 lastView=location.hash
 slideshow(X.c)
 if(paused){$('#retryPage').onclick=e=>{e.preventDefault();location.reload()};return}
 if(!known)return
 if(p==='destination'&&Object.hasOwn(A,a))guideEvents(A[a],active(),b)
 setupLaunch()
if($('#star'))$('#star').onclick=e=>{
 const old=memory('places'),was=old.includes(a)
 memory('places',was?old.filter(x=>x!==a):[a,...old])
 e.target.textContent=was?'♡ Save destination':'♥ Saved · Remove'
}
if($('#clear'))$('#clear').onclick=()=>{memory('recent',[]);render()}
if($('#compare')){
 const target=$('#compare')
 list('fares').then(fares=>{target.innerHTML=`<h2>Find your fare</h2><p>Checked bags per traveller. Cabin availability varies by aircraft.</p><div class="grid">${CAB.map(c=>`<article><h3>${c}</h3>${fares.filter(x=>x.cabin===c).map(x=>`<p><b>${esc(x.fare_type)}</b> · ${x.bags} bag${x.bags===1?'':'s'}<br>${x.refundable?'Cancel before travel':'Non-refundable'}</p>`).join('')}<a href="#/book">Search flights →</a></article>`).join('')}</div>`}).catch(()=>target.textContent='Fares unavailable.')
}
if($('#board'))board($('#board'),active(),city);
if($('#stats'))stats($('#stats'),{A,T,routes:X.routes});
if($('#latest'))news($('#latest'));
$('#menu').setAttribute('aria-expanded','false');
$('nav details').open=false;
document.querySelectorAll('nav a').forEach(x=>x.classList.toggle('active',x.hash.split('/')[1]===p));
if(['status','manage'].includes(p)){
 const form=$('#'+p),wrap=document.createElement('div');
 wrap.className='dock';form.before(wrap);wrap.innerHTML=tabs();wrap.append(form)
}
if($('#search')&&p==='book'&&!b&&trip.from){
 const f=$('#search');for(const [k,v] of Object.entries(trip))if(f.elements[k])f.elements[k].value=v;
 f.querySelector(':checked').dispatchEvent(new Event('change',{bubbles:true}))
}
if($('#swap'))$('#swap').onclick=()=>{const f=$('[name=from]'),t=$('[name=to]');[f.value,t.value]=[t.value,f.value]};
if(p==='loyalty')loyalty(main);
if(p==='news')news($('#news'),a);
if(p==='manage')manage($('#manage'),A,F);
if(p==='book'&&b&&Object.hasOwn(A,a)&&Object.hasOwn(A,b)){$('[name=from]').value=label(a);$('[name=to]').value=label(b)}
if(p==='destinations'){
 let limit=24
 const schedule=active().filter(f=>f.status!=='Cancelled')
 const norm=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 const cities=Object.values(A).map(x=>({...x,search:norm(`${x.city} ${x.code} ${country(x.country)} ${x.name||''}`)})).sort((x,y)=>x.city.localeCompare(y.city))
 function draw(){
  const q=norm($('#q').value),raw=$('#nonstop').value.trim(),origin=code(raw)
  const matches=raw?new Set(schedule.filter(f=>f.origin===origin).map(f=>f.destination)):null
  const l=cities.filter(x=>(!matches||matches.has(x.code))&&x.search.includes(q))
  $('#guideCount').textContent=raw&&!Object.hasOwn(A,origin)?'Choose a departure airport from the list or enter its three-letter code.':`${l.length} ${l.length===1?'airport':'airports'}${raw?' with non-stop service from '+origin:''}`
  $('#grid').innerHTML=l.slice(0,limit).map(x=>card(x.code,origin)).join('')||'<p>No matching destinations. Try another city or clear the departure airport.</p>'
  $('#more').hidden=limit>=l.length
 }
 $('#q').oninput=$('#nonstop').oninput=()=>{limit=24;draw()}
 $('#more').onclick=()=>{limit+=24;draw()}
 draw()
}}
main.addEventListener('change',e=>{if(e.target.name==='type'){const b=$('[name=back]');b.disabled=e.target.value==='one';b.parentNode.hidden=b.disabled;if(b.disabled===false&&e.target.value==='multi'){b.disabled=true;b.parentNode.hidden=true}$('#multi').hidden=e.target.value!=='multi'}});
main.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f)),msg=t=>f.querySelector('.err').textContent=t;msg('');
if(f.id==='search'){if(v.type==='multi'&&!v.from2)return msg('Add your second flight to search multiple cities.');const from=code(v.from),to=code(v.to);if(!Object.hasOwn(A,from)||!Object.hasOwn(A,to)||from===to)return msg('Choose two different airports from the list.');if(v.type==='return'&&v.back<v.out)return msg('Return date must be on or after departure.');trip={...v,from,to};if(v.type==='multi'){trip.more=[];for(const i of[2,3,4]){if(!v['from'+i])continue;const o=code(v['from'+i]),d=code(v['to'+i]),date=v['out'+i];if(!Object.hasOwn(A,o)||!Object.hasOwn(A,d)||o===d||!date||date<(trip.more.at(-1)?.[2]||v.out))return msg(`Check flight ${i}: airports and date order.`);trip.more.push([o,d,date])}}count('search');memory('recent',[[from,to],...memory('recent').filter(x=>x?.[0]!==from||x?.[1]!==to)].slice(0,5));if(!$('#results')){history.pushState(0,'','#/book');render()}results();$('#results').scrollIntoView()}
else if(f.id==='status'){const n=v.num.trim().toUpperCase(),o=v.from&&code(v.from),d=v.to&&code(v.to);if(!n&&!(o&&d))return msg('Enter a flight number, or both airports.');const i=(new Date(v.date+'T12:00').getDay()+6)%7,l=F.filter(x=>x.days[i]==='1'&&(!n||x.number===n)&&(!o||x.origin===o)&&(!d||x.destination===d));const el=$('#results')
el.innerHTML='<li>Checking departures…</li>'
const ops=db?await db.from('flight_ops').select('*').eq('date',v.date):{data:[]}
el.innerHTML=l.map(x=>{
 const op=ops.data?.find(row=>row.number===x.number)
 return `<li class="ticket"><div class="ticketTop">${esc(op?.status||x.status)} <span>Gate ${esc(op?.gate||'TBA')} · Estimated ${esc(op?.estimated||x.dep)}</span></div>${timeline([x],city)}</li>`
}).join('')||'<li>No flight matches on that date.</li>'}
else if(f.id==='contact'){if(!db)return msg('Your message was not sent: the database is not connected yet.');try{await save('messages',v);f.reset();msg('Message sent.')}catch{msg('Message not sent. Try again.')}}
});
async function load(){const[ap,fl,ty,co,routes]=await Promise.all(['airports','flights','aircraft_types','content','routes'].map(list));A=Object.fromEntries(ap.map(x=>[x.code,x]));F=fl;T=ty;X={routes,c:Object.fromEntries(co.map(x=>[x.key,x.value]))};$('#ap').innerHTML=ap.map(a=>`<option value="${esc(label(a.code))}">`).join('');render()}
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('nav').classList.toggle('open'));
function closeMenu(){$('nav').classList.remove('open');$('nav details').open=false;$('#menu').setAttribute('aria-expanded','false')}
document.querySelector('.skip')?.addEventListener('click',e=>{e.preventDefault();main.focus()})
document.addEventListener('click',e=>{if(!e.target.closest('nav details'))$('nav details').open=false;if(e.target.closest('nav a')||!e.target.closest('.top'))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
function refreshNews(){
 const target=$('#latest')||$('#news')
 if(!target||target.querySelector('input')?.value||target.matches(':focus-within'))return
 news(target,location.hash.split('/')[2])
}
async function settingsRefresh(){
 if(!db||document.hidden)return
 const {data,error}=await db.from('content').select('key,value')
 if(error||!data?.length)return
 const updated=Object.fromEntries(data.map(x=>[x.key,x.value]))
 const changed=Object.keys({...updated,...X.c}).some(k=>X.c[k]!==updated[k])
 const maintenanceChange=X.c.v7_maintenance!==updated.v7_maintenance
 X.c=updated
 configure(X.c)
 if(changed){
  invalidate('content')
  const busy=document.querySelector('main form:focus-within,main form.dirty,#booking:not(:empty),#pax form,#reportIssue,#results:not(:empty)')
  if(maintenanceChange||!busy&&(!location.hash||['home','travel','about','bug'].includes(location.hash.split('/')[1])))render()
 }
}
main.addEventListener('input',e=>e.target.closest('form')?.classList.add('dirty'))
let pending,refreshSettingsTimer
load().then(()=>currencyPicker($('#cur'),()=>trip.from&&$('#search')&&$('#results')?.children.length?results():null)).then(()=>{
 onhashchange=render
 if(!db)return
 live(t=>{
  if(t==='news')return refreshNews()
  if(t==='content'){clearTimeout(refreshSettingsTimer);refreshSettingsTimer=setTimeout(()=>settingsRefresh().catch(()=>{}),400);return}
  if(!['flights','routes','airports','aircraft_types','stats'].includes(t))return
  clearTimeout(pending)
  pending=setTimeout(async()=>{
    if(document.querySelector('main form,#booking:not(:empty),#pax form')){
      if(t==='flights'){
       F=await list('flights')
       if($('#board'))board($('#board'),active(),city)
      }
      if(t==='routes')X.routes=await list('routes')
      return
    }
    await load()
  },650)
 })
 setInterval(()=>{if(!document.hidden){banner(X.c);settingsRefresh().catch(()=>{});refreshNews()}},60000)
}).catch(e=>main.innerHTML=`<section><h2>The site could not load its data</h2><p>${esc(e.message)}. Refresh to try again.</p></section>`);
