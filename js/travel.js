import {guides} from './guides.js'
import {esc} from './data.js'
import {memory,duration} from './journey.js'

// Short suggested itineraries for our hubs. Saved airport descriptions take priority.
const itineraries={
 NBJ:'A day by Luanda Bay starts above the harbour at São Miguel. From the old city, follow the Marginal past the waterfront gardens. Finish on Ilha de Luanda as the light changes over the Atlantic.',
 LAD:'Make Luanda’s waterfront your starting point. Look for the contrast between the old façades around the lower city and the towers across the bay, then head towards the island for dinner.',
 LIS:'Start in Alfama while the streets are quiet. Follow the lanes down to the river, then head west to Belém for custard tarts, tiled façades and an evening walk by the Tagus.',
 CPT:'Build your day around the mountain. If the summit is clear, start with the view over Table Bay. Spend the afternoon among Bo-Kaap’s painted houses before heading to the waterfront.',
 DXB:'Spend the morning between the courtyards and galleries of Al Fahidi. Cross the creek by wooden abra to Deira, then follow the scent of cardamom through the spice souk.',
 LHR:'For a west London afternoon, start beside the Round Pond in Kensington Gardens. Walk south past the Royal Albert Hall, then choose one of the museums along Exhibition Road.',
 GRU:'Follow Avenida Paulista between galleries and bookshops. Break for a coffee, then explore the street art around Vila Madalena and finish with a pastel.',
 DFW:'Split your visit between the two cities. Explore the art museums of Dallas, then switch to Fort Worth for the Stockyards and an evening of live music.',
 HND:'Start at the gates of Sensō-ji and follow the river through Asakusa. Head towards the bay for the evening, when the city lights reflect off the water around Odaiba.',
 ICN:'For a day in Seoul, begin at Gyeongbokgung Palace and wander the craft shops of Insadong. Finish beside the Cheonggyecheon stream as the office lights come on.',
 SFO:'Begin on the waterfront and ride a cable car uphill. Spend the afternoon following the paths of the Presidio for changing views of the Golden Gate Bridge.',
 SIN:'Start among the shophouses of Kampong Glam. Pick a hawker centre for lunch and save the waterfront walk around Marina Bay for the cooler evening hours.'
}
const countryNames=new Intl.DisplayNames(['en'],{type:'region'})
export function country(cc){
 try{return countryNames.of(cc)||cc}catch{return cc||''}
}
function localParts(ms,tz){
 const dt=new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 const p=Object.fromEntries(dt.formatToParts(ms).map(x=>[x.type,x.value]))
 return Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute)
}
// Preserve the airport-local wall time for the actual day of travel, not today's UTC offset.
export function departure(segment,airports={}){
 const tz=guides[segment.origin]?.[0]
 const wall=Date.parse(segment.date+'T'+String(segment.dep).slice(0,5)+':00Z')
 const fallback=airports[segment.origin]?.utc_offset
 if(!Number.isFinite(wall))return null
 if(tz)try{
  const offsets=[-1,1].map(n=>{const t=wall+n*86400000;return localParts(t,tz)-t})
  const times=[...new Set(offsets)].map(offset=>wall-offset).filter(t=>localParts(t,tz)===wall)
  if(times.length===1)return {ms:times[0],label:tz.replaceAll('_',' ')}
  return null // Ambiguous or missing hour at a clock change
 }catch{}
 return fallback==null?null:{ms:wall-Number(fallback)*3600000,label:'Estimated from airport UTC offset'}
}
export function countdown(segment,airports,status,now=Date.now()){
 if(status==='Cancelled')return 'Cancelled'
 const target=departure(segment,airports)
 if(!target)return 'Local departure time only'
 return remaining(target.ms-now)
}
export function remaining(delta){
 const seconds=Math.ceil(delta/1000)
 if(seconds<=0)return 'Scheduled departure has passed'
 const n=seconds
 return [Math.floor(n/86400)+'d',String(Math.floor(n/3600)%24).padStart(2,'0')+'h',String(Math.floor(n/60)%60).padStart(2,'0')+'m',String(n%60).padStart(2,'0')+'s'].join(' ')
}
let clockId
export function startCountdown(root,data,airports,flights=[],board=[]){
 clearInterval(clockId)
 if(data.status==='Cancelled'||!root)return
 const notes=data.segments.map(s=>{
  const item=board.find(o=>o.number===s.number&&o.date===s.date)
  return {status:item?.status||flights.find(f=>f.number===s.number)?.status,estimated:item?.estimated}
 })
 root.innerHTML=data.segments.map((s,i)=>`<div><div><small>${esc(s.number)} · ${esc(s.origin)} → ${esc(s.destination)}</small><p>${esc(s.date)} at ${esc(s.dep)} · ${esc(departure(s,airports)?.label||s.origin)}</p>${notes[i].estimated||notes[i].status==='Delayed'?`<p>${esc(notes[i].status||'Updated')}${notes[i].estimated?' · Estimated departure '+esc(notes[i].estimated):''}</p>`:''}</div><output data-clock="${i}" aria-live="off"></output></div>`).join('')
 const targets=data.segments.map((s,i)=>['Cancelled','Departed','Arrived'].includes(notes[i].status)?notes[i].status:departure(s,airports))
 function tick(){
  if(!root.isConnected){clearInterval(clockId);return}
  root.querySelectorAll('output').forEach((out,i)=>{
   const t=targets[i]
   out.textContent=typeof t==='string'?'Flight '+t.toLowerCase():t?remaining(t.ms-Date.now()):'Local departure time only'
  })
  if(!targets.some(t=>t?.ms>Date.now()))clearInterval(clockId)
 }
 tick()
 if(root.isConnected&&targets.some(t=>t?.ms>Date.now()))clockId=setInterval(tick,1000)
}
function localClock(a){
 const tz=guides[a.code]?.[0]
 const opts={weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}
 if(tz)try{return new Intl.DateTimeFormat('en-GB',{...opts,timeZone:tz}).format(new Date())}catch{}
 return a.utc_offset==null?'Unavailable':new Intl.DateTimeFormat('en-GB',{...opts,timeZone:'UTC'}).format(Date.now()+a.utc_offset*3600000)+' (est.)'
}
export function cityGuide(a,airports,flights){
 const c=a.code
 const [zone,first,second,name]=guides[c]||[]
 const serving=flights.filter(f=>f.destination===c&&f.status!=='Cancelled')
 const codes=[...new Set(serving.map(f=>f.origin))].sort((x,y)=>(airports[x]?.city||x).localeCompare(airports[y]?.city||y))
 const art=a.image_url||(['LIS','DXB','CPT'].includes(c)?'assets/'+c+'.svg':'')
 return `<section class="guide">
 <a href="#/destinations">← All guides</a>
 <div class="guideHero">${art?`<img alt="" src="${esc(art)}">`:`<div class="monogram" aria-hidden="true">${esc(c)}</div>`}
 <div><small>${esc(country(a.country))} · ${esc(c)}</small><h2>${esc(a.name||name||a.city+' airport')}</h2>
 <div class="cityTime"><span>Local time</span><b id="localTime">${esc(localClock(a))}</b></div>
 <div class="cityTime"><span>Direct origins</span><b>${codes.length}</b></div>
 <button id="star">${memory('places').includes(c)?'♥ Saved · Remove':'♡ Save destination'}</button></div></div>
 ${a.description||itineraries[c]?`<p>${esc(a.description||itineraries[c])}</p>`:''}
 ${first?`<h2>Two ideas for ${esc(a.city)}</h2><div class="ideas"><article><small>01</small><h3>${esc(first)}</h3></article><article><small>02</small><h3>${esc(second)}</h3></article></div>`:''}
 <p class="hint">Fictional TAS guide · These ideas are for the simulator. Airport codes, activities and schedules may differ from real life.</p>
 <h2>Fly to ${esc(a.city)}</h2>
 ${codes.length?`<label>Choose your departure airport<select id="guideFrom">${codes.map(o=>`<option value="${esc(o)}">${esc(airports[o]?.city||o)} (${esc(o)})</option>`).join('')}</select></label><div id="guideFlights"></div>`:'<p>No direct services listed. <a href="#/book">Check connections →</a></p>'}</section>`
}
let localId
export function guideEvents(a,flights,preferred){
 const time=document.querySelector('#localTime')
 clearInterval(localId)
 localId=setInterval(()=>{if(!time?.isConnected)return clearInterval(localId);time.textContent=localClock(a)},15000)
 const select=document.querySelector('#guideFrom')
 if(!select)return
 for(const code of [preferred,'NBJ']){
  if(code&&[...select.options].some(o=>o.value===code)){select.value=code;break}
 }
 select.onchange=()=>{
  const origin=select.value
  const direct=flights.filter(f=>f.destination===a.code&&f.origin===origin&&f.status!=='Cancelled').sort((x,y)=>x.dep.localeCompare(y.dep))
  const count=direct.reduce((n,x)=>n+[...x.days].filter(d=>d==='1').length,0)
  document.querySelector('#guideFlights').innerHTML=`<div class="tools"><span>${count} weekly departures · Local times</span><a class="btn" href="#/book/${esc(origin)}/${esc(a.code)}">Search flights →</a></div><ul class="list">${direct.map(f=>`<li><b>${esc(f.number)}</b><span>${esc(f.dep)} → ${esc(f.arr)} · ${duration(f.duration_min)}</span><span>${esc(f.aircraft)}</span><span>${f.days==='1111111'?'Daily':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].filter((_,i)=>f.days[i]==='1').join(' ')}</span></li>`).join('')}</ul>`
 }
 select.onchange()
}
