import{db,list,save,live,esc}from'./data.js';
import{board,news,trip as seats}from'./extra.js';
import{md,stats,map,loyalty}from'./more.js';
import{showResults,manage,currencyPicker}from'./booking.js';
const $=s=>document.querySelector(s),main=$('main'),names=new Intl.DisplayNames(['en'],{type:'region'});
const D=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],CAB=['Economy','Premium economy','Business','First'];
const hm=m=>`${m/60|0}h ${String(m%60).padStart(2,'0')}m`,today=()=>new Date().toLocaleDateString('en-CA');
let A,F,T,X,trip={};
const city=c=>esc(A[c]?.city||c),label=c=>`${A[c]?.city||c} (${c})`;
const code=v=>(v.match(/\(([A-Z]{3})\)/)?.[1]||v.trim().toUpperCase());
const head=(t,img='a350-sfo')=>`<header class="banner" style="background-image:url(assets/${img}.jpg)"><h1>${t}</h1></header>`;
const field=(n,l,a='')=>`<label>${l}<input name="${n}" ${a} required></label>`;
const search=()=>`<form id="search" class="box">
<fieldset><label><input type="radio" name="type" value="return" checked> Return</label><label><input type="radio" name="type" value="one"> One way</label><label><input type="radio" name="type" value="multi"> Multi-city</label></fieldset>
${field('from','From','list="ap" placeholder="City or code"')}${field('to','To','list="ap" placeholder="City or code"')}
${field('out','Departure',`type="date" min="${today()}"`)}${field('back','Return',`type="date" min="${today()}"`)}
${field('pax','Passengers','type="number" min="1" max="9" value="1"')}<label>Cabin<select name="cabin">${['Economy','Premium economy','Business','First'].map(c=>`<option>${c}</option>`).join('')}</select></label>
<div id="multi" class="wide" hidden>${[2,3,4].map(i=>`<div class="leg"><input name="from${i}" list="ap" placeholder="Flight ${i} from" aria-label="Flight ${i} from"><input name="to${i}" list="ap" placeholder="to" aria-label="Flight ${i} to"><input name="out${i}" type="date" min="${today()}" aria-label="Flight ${i} date"></div>`).join('')}</div><button>Search flights</button><p class="err" role="alert"></p></form>`;
const card=c=>{const a=A[c],f=F.filter(x=>x.destination===c);return`<a class="dest" href="#/destination/${c}">${a.image_url?`<img src="${esc(a.image_url)}" alt="${esc(a.city)}" loading="lazy">`:`<b>${c}</b>`}<h3>${esc(a.city)}</h3><p>${names.of(a.country)}, ${f.length} weekly flight numbers</p></a>`};
const flight=(f,pick)=>`<li><div><b>${f.number}</b> ${esc(f.aircraft)}</div><div class="times"><strong>${f.dep}</strong> ${city(f.origin)} to <strong>${f.arr}${f.day_offset?` (${f.day_offset>0?'+':''}${f.day_offset})`:''}</strong> ${city(f.destination)}<br>${hm(f.duration_min)}, non-stop</div>${pick}</li>`;
const active=()=>{const off=new Set(X.routes.filter(r=>!r.active).map(r=>r.origin+r.destination));return F.filter(f=>!off.has(f.origin+f.destination)&&!off.has(f.destination+f.origin))};
const onDay=(o,d,date)=>{const i=(new Date(date+'T12:00').getDay()+6)%7;return active().filter(f=>f.origin===o&&f.destination===d&&f.days[i]==='1'&&f.status!=='Cancelled').sort((a,b)=>a.dep.localeCompare(b.dep))};
const pages={
map:()=>head('Route map')+`<section><div class="box"><input id="find" list="ap2" placeholder="City or code" aria-label="Find destination"><select id="kind" aria-label="Route type"><option value="">All routes</option><option value="dom">Domestic</option><option value="int">International</option></select></div><div id="map"></div><div id="info"></div></section>`,
loyalty:()=>head('Palanca Club','a380')+`<section><p>Our fictional frequent flyer club. Points have no cash value.</p></section><form class="box" data-fn="join_club">${field('p_name','Full name')}${field('p_email','Email','type="email"')}<button>Join</button><p class="err"></p></form><form class="box" data-fn="club_account">${field('p_number','Member number')}${field('p_email','Email','type="email"')}<button>View account</button><p class="err"></p></form><section id="member"></section>`,
news:id=>head('Newsroom','a350-sfo')+'<section id="news"></section>',
home:()=>{const top=['LIS','JNB','GRU','LHR','DXB','CPT'].filter(c=>A[c]);return`<section class="hero" style="background-image:url(${esc(X.c.hero_image)})"><h1>${esc(X.c.hero_title)}</h1><p>${esc(X.c.hero_text)}</p></section>${search()}
<section id="stats"></section>
<section class="board"><h2>Departures</h2><div id="board"></div></section>
<section><h2>Popular destinations</h2><div class="grid">${top.map(card).join('')}</div><a class="btn" href="#/destinations">See all destinations</a></section>
<section class="split"><img src="assets/a350-51anos.jpg" alt="A350 in the 51 years of independence livery"><div><h2>51 years of independence</h2><p>Our black A350-1000 carries Angola's colours around the network.</p></div></section>
<section class="split red"><div><h2>${esc(X.c.offer_title)}</h2><p>${esc(X.c.offer_text)}</p></div></section>
<section><h2>Our fleet</h2><div class="grid">${T.filter(t=>t.image_url).slice(0,3).map(plane).join('')}</div><a class="btn" href="#/fleet">See the whole fleet</a></section>
<section><h2>Plan your journey</h2><p><a href="#/travel">Baggage, check-in and documents</a></p><p><a href="#/about">About Angola Airlines and our hubs</a></p></section>`},
book:()=>head('Book a flight')+search()+'<section id="results"></section>',
manage:()=>head('Manage booking')+`<form id="manage" class="box">${field('ref','Booking reference','maxlength="8"')}${field('last','Last name')}${field('email','Contact email','type="email"')}<button>Find booking</button><p class="err" role="alert"></p></form><section id="booking"></section>`,
status:()=>head('Flight status')+`<form id="status" class="box"><label>Flight number<input name="num" placeholder="DT101"></label><label>From<input name="from" list="ap"></label><label>To<input name="to" list="ap"></label>${field('date','Date',`type="date" value="${today()}"`)}<button>Check status</button><p class="err" role="alert"></p></form><section><p>Scheduled information, not live tracking.</p><ul id="results" class="list"></ul></section>`,
destinations:()=>head('Destinations')+`<section><div class="box"><input id="q" placeholder="Search city, country or code" aria-label="Search destinations"></div><div id="grid" class="grid"></div><button id="more">Show more</button></section>`,
destination:c=>{const a=A[c];if(!a)return head('Destination not found');const f=F.filter(x=>x.destination===c);return head(esc(a.city))+`<section><p>${names.of(a.country)}. ${esc(a.name||'Airport name not yet added')}, IATA ${c}.</p><p>${esc(a.description)}</p><h2>Routes to ${esc(a.city)}</h2><ul class="list">${[...new Set(f.map(x=>x.origin))].map(o=>{const x=f.find(y=>y.origin===o);return`<li><b>${city(o)} (${o})</b><span>${hm(x.duration_min)}</span><a class="btn" href="#/book/${o}/${c}">Search flights</a></li>`}).join('')}</ul></section>`},
fleet:()=>head('Our fleet','b739')+`<section><p>Seats and range are indicative figures.</p><div class="grid">${T.map(plane).join('')}</div></section>`,
travel:()=>head('Travel information')+`<section>${[['baggage','Baggage'],['checkin','Check-in'],['online_checkin','Online check-in'],['cabins','Cabin classes'],['assistance','Special assistance'],['documents','Travel documents'],['faqs','FAQs'],['airports','Airport information']].map(([k,l])=>`<details><summary>${l}</summary><p>${md(X.c[k])}</p></details>`).join('')}</section>`,
about:()=>head('About us','a380')+`<section>${[['about','Angola Airlines'],['history','Our history'],['mission','Our mission'],['hubs','Our hubs']].filter(([k])=>X.c[k]).map(([k,l])=>`<h2>${l}</h2><p>${md(X.c[k])}</p>`).join('')}<h2>Our network</h2><p>${X.routes.length} routes and ${Object.keys(A).length} airports.</p><h2>Our fleet</h2><p>${T.reduce((s,t)=>s+t.fleet_count,0)} aircraft. <a href="#/fleet">View the fleet</a></p></section>`,
contact:()=>head('Contact us')+`<form id="contact" class="box">${field('name','Name','maxlength="80"')}${field('email','Email','type="email"')}<label>Message<textarea name="message" minlength="10" maxlength="2000" required></textarea></label><button>Send message</button><p class="err" role="alert"></p></form>`};
function plane(t){return`<article>${t.image_url?`<img src="${esc(t.image_url)}" alt="${esc(t.type)}" loading="lazy">`:''}<h3>${esc(t.type)}</h3><p>${t.seats} seats, ${t.range_km.toLocaleString()} km range<br>${t.fleet_count} in fleet, ${esc(t.status)}<br>Cabins: ${esc(t.cabin)}</p></article>`}
function results(){showResults($('#results'),trip,{flights:active(),routes:X.routes,content:X.c,city})}
function render(){const[,p='home',a,b]=location.hash.split('/');main.innerHTML=(pages[p]||pages.home)(a);$('nav').classList.remove('open');scrollTo(0,0);
if($('#board'))board($('#board'),active(),city);
if($('#stats'))stats($('#stats'),{A,T,routes:X.routes});
if(p==='map')map($('#map'),{A,routes:X.routes,flights:active()});
if(p==='loyalty')loyalty(main);
if(p==='news')news($('#news'),a);
if(p==='manage')manage($('#manage'));
if(p==='book'&&b){$('[name=from]').value=label(a);$('[name=to]').value=label(b)}
if(p==='destinations'){let n=24;const draw=()=>{const q=$('#q').value.toLowerCase(),l=Object.values(A).filter(x=>`${x.city} ${x.code} ${names.of(x.country)}`.toLowerCase().includes(q)).sort((x,y)=>x.city.localeCompare(y.city));$('#grid').innerHTML=l.slice(0,n).map(x=>card(x.code)).join('')||'<p>No destinations match.</p>';$('#more').hidden=n>=l.length};$('#q').oninput=()=>{n=24;draw()};$('#more').onclick=()=>{n+=24;draw()};draw()}}
main.addEventListener('change',e=>{if(e.target.name==='type'){const b=$('[name=back]');b.disabled=e.target.value==='one';b.parentNode.hidden=b.disabled;if(b.disabled===false&&e.target.value==='multi'){b.disabled=true;b.parentNode.hidden=true}$('#multi').hidden=e.target.value!=='multi'}});
main.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f)),msg=t=>f.querySelector('.err').textContent=t;msg('');
if(f.id==='search'){const from=code(v.from),to=code(v.to);if(!A[from]||!A[to]||from===to)return msg('Choose two different airports from the list.');if(v.type==='return'&&v.back<v.out)return msg('Return date must be on or after departure.');trip={...v,from,to};if(v.type==='multi'){trip.more=[];for(const i of[2,3,4]){if(!v['from'+i])continue;const o=code(v['from'+i]),d=code(v['to'+i]),date=v['out'+i];if(!A[o]||!A[d]||o===d||!date||date<(trip.more.at(-1)?.[2]||v.out))return msg(`Check flight ${i}: airports and date order.`);trip.more.push([o,d,date])}}if(!$('#results')){history.pushState(0,'','#/book');render()}results();$('#results').scrollIntoView()}
else if(f.id==='status'){const n=v.num.trim().toUpperCase(),o=v.from&&code(v.from),d=v.to&&code(v.to);if(!n&&!(o&&d))return msg('Enter a flight number, or both airports.');const i=(new Date(v.date+'T12:00').getDay()+6)%7,l=F.filter(x=>x.days[i]==='1'&&(!n||x.number===n)&&(!o||x.origin===o)&&(!d||x.destination===d));$('#results').innerHTML=l.map(x=>flight(x,`<b>${esc(x.status)}</b>`)).join('')||'<li>No flight matches on that date.</li>'}
else if(f.id==='contact'){if(!db)return msg('Your message was not sent: the database is not connected yet.');try{await save('messages',v);f.reset();msg('Message sent.')}catch{msg('Message not sent. Try again.')}}
});
async function load(){const[ap,fl,ty,co,routes]=await Promise.all(['airports','flights','aircraft_types','content','routes'].map(list));A=Object.fromEntries(ap.map(x=>[x.code,x]));F=fl;T=ty;X={routes,c:Object.fromEntries(co.map(x=>[x.key,x.value]))};$('#ap').innerHTML=ap.map(a=>`<option value="${esc(label(a.code))}">`).join('');render()}
$('#menu').onclick=()=>$('nav').classList.toggle('open');
load().then(()=>currencyPicker($('#cur'),()=>trip.from&&$('#results')?results():render())).then(()=>{onhashchange=render;live(load)}).catch(e=>main.innerHTML=`<section><h2>The site could not load its data</h2><p>${esc(e.message)}. Refresh to try again.</p></section>`);
