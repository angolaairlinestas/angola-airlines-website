import {startCountdown} from './travel.js'
import {count} from './launch.js'
import {controls,wire,sheets} from './tickets.js'
import {timeline,dateLabel} from './journey.js';
import{db,list,esc}from'./data.js';
import{trip}from'./extra.js';
const CABINS=['Economy','Business'],FARES=['Basic','Standard','Flex'];
const mins=t=>+t.slice(0,2)*60+ +t.slice(3),addDays=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const runs=(f,d)=>f.days[(new Date(d+'T12:00Z').getUTCDay()+6)%7]==='1'&&f.status!=='Cancelled';
const hm=m=>`${m/60|0}h ${String(m%60).padStart(2,'0')}m`;
let rates=[{code:'GBP',rate:1}],cur='GBP';
export const money=v=>{const r=rates.find(x=>x.code===cur)||rates[0];return new Intl.NumberFormat('en-GB',{style:'currency',currency:r.code}).format(v*r.rate)};
export async function currencyPicker(el,redraw){try{rates=await list('currencies')}catch{}el.innerHTML=rates.map(r=>`<option>${r.code}</option>`).join('');el.onchange=()=>{cur=el.value;redraw()}}
export function itineraries(flights,o,d,date,min,max){
 const out=[],leg=(f,day)=>({...f,date:day}),first=flights.filter(f=>f.origin===o&&runs(f,date));
 for(const f of first)if(f.destination===d)out.push({legs:[leg(f,date)],total:f.duration_min});
 if(out.length)return out.sort((a,b)=>a.legs[0].dep.localeCompare(b.legs[0].dep));
 const onward={};for(const g of flights)if(g.destination===d)(onward[g.origin]??=[]).push(g);
 for(const f of first)for(const g of onward[f.destination]||[]){
  const arrDay=addDays(date,f.day_offset);
  for(const n of[0,1]){const day=addDays(arrDay,n),wait=n*1440+mins(g.dep)-mins(f.arr);
   if(wait>=min&&wait<=max&&runs(g,day))out.push({legs:[leg(f,date),leg(g,day)],wait,total:f.duration_min+wait+g.duration_min})}}
 return out.sort((a,b)=>a.total-b.total).slice(0,8)}
export async function showResults(el,trip,{flights,routes,content,city}){
 el.innerHTML='<p class="loading">Searching flights</p>';
 const[fares,layouts,seasons,extras]=await Promise.all(['fares','seat_layouts','seasons','extras'].map(t=>list(t).catch(()=>[])));
 const season=f=>+(seasons.find(s=>f.date>=s.from_date&&f.date<=s.to_date&&(!s.route_id||[f.origin+'-'+f.destination,f.destination+'-'+f.origin].includes(s.route_id)))?.multiplier||1);
 const has=it=>it.legs.every(f=>layouts.find(l=>l.type===f.aircraft)?.cabins.some(c=>c.cabin===trip.cabin)??true);
 const km=f=>routes.find(r=>(r.origin===f.origin&&r.destination===f.destination)||(r.origin===f.destination&&r.destination===f.origin))?.distance_km||0;
 const price=(it,type)=>{const x=fares.find(r=>r.cabin===trip.cabin&&r.fare_type===type);if(!x||!has(it))return null;const base=it.legs.reduce((s,f)=>s+Math.round((+x.base_gbp+x.per_km_gbp*km(f))*season(f)*100)/100,0),tax=x.tax_gbp*it.legs.length;return{base:base*trip.pax,tax:tax*trip.pax,total:(base+tax)*trip.pax,x}};
 const legs=[[trip.from,trip.to,trip.out]];if(trip.type==='return')legs.push([trip.to,trip.from,trip.back]);if(trip.type==='multi')legs.push(...trip.more);
 const found=legs.map(([o,d,date])=>itineraries(flights,o,d,date,+content.connect_min||75,+content.connect_max||480)),pick=[];
 const progress=step=>'<ol class="steps">'+['Choose flights','Passenger details','Confirmation'].map((label,i)=>`<li ${step===i?'aria-current="step"':''}>${i+1}. ${label}</li>`).join('')+'</ol>';
 const choices=found.map(arr=>arr.filter(it=>has(it)&&FARES.some(t=>price(it,t))))
 const cost=it=>price(it,'Basic')?.total??Infinity
 const dayCost=date=>Math.min(...itineraries(flights,trip.from,trip.to,date,+content.connect_min||75,+content.connect_max||480).filter(has).map(cost))
 const days=Array.from({length:7},(_,k)=>addDays(trip.out,k))
 const week=trip.type==='multi'?'':`<div class="weekTitle">Outbound fares · ${trip.pax} traveller${+trip.pax===1?'':'s'} · ${esc(trip.cabin)}</div><div class="week">${days.map(d=>{
  const invalid=trip.type==='return'&&d>trip.back,c=invalid?Infinity:dayCost(d)
  return `<button type="button" data-day="${d}" ${d===trip.out?'aria-pressed="true"':''} ${!isFinite(c)||invalid?'disabled':''}>${dateLabel(d)}<b>${invalid?'After return':isFinite(c)?money(c):'No flight'}</b></button>`
 }).join('')}</div>`
 const card=(it,i,j)=>`<li class="ticket" data-duration="${it.total}" data-price="${cost(it)}" data-time="${mins(it.legs[0].dep)}">
 <div class="ticketTop"><img src="assets/emblem.png" alt="">Angola Airlines <span>${it.legs.length===1?'Non-stop':'1 stop'} · ${hm(it.total)}</span></div>
 ${timeline(it.legs,city,it.wait)}
 <div class="fares">${FARES.map(t=>{
 const p=price(it,t)
 return p?`<button type="button" aria-pressed="false" data-pick="${i}.${j}.${t}"><b>${t}</b><strong>${money(p.total)}</strong><span>${p.x.bags? p.x.bags+' checked bag'+(p.x.bags>1?'s':''):'No checked bag'}</span><span>${p.x.refundable?'Cancel before travel':'Non-refundable'}</span></button>`:''
 }).join('')}</div></li>`
 el.innerHTML=progress(0)+week+`<div class="tools"><span>Local times · Fares include taxes · Choose the same fare for each journey</span><label>Sort by<select id="order"><option value="time">Departure</option><option value="duration">Fastest</option><option value="price">Lowest fare</option></select></label></div>`+legs.map(([o,d,date],i)=>`<div class="legTitle"><small>${i+1} / ${legs.length} · ${dateLabel(date)}</small><h2>${city(o)} → ${city(d)}</h2></div><ul class="list options">${choices[i].map((it,j)=>card(it,i,j)).join('')||'<li>No matching flights in this cabin. Try another date or cabin.</li>'}</ul>`).join('')+'<div id="pax" aria-live="polite"></div>'
 el.querySelector('#order').onchange=e=>{
  for(const list of el.querySelectorAll('.options')){
   const k=e.target.value
   list.append(...[...list.children].sort((a,b)=>+a.dataset[k]- +b.dataset[k]))
  }
 }
 el.onclick=e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  if(b.dataset.day){
   const form=document.getElementById('search')
   form.elements.out.value=b.dataset.day
   form.requestSubmit()
   return
  }
  if(!b.dataset.pick)return
  const [i,j,t]=b.dataset.pick.split('.')
  pick[i]={it:choices[i][j],t}
  b.closest('ul').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))
  if(pick.filter(Boolean).length<legs.length){
   el.querySelectorAll('.options')[legs.findIndex((_,k)=>!pick[k])].previousElementSibling.scrollIntoView()
   return
  }
  const t0=pick[0].t;if(pick.some(p=>p.t!==t0)){
   el.querySelector('#pax').innerHTML='<p class="err">Choose the same fare type for every flight.</p>'
   el.querySelector('#pax').scrollIntoView()
   return
  }
  const p=price({legs:pick.flatMap(x=>x.it.legs)},t0),box=el.querySelector('#pax'),n=+trip.pax;
  el.querySelector(".steps").outerHTML=progress(1);box.innerHTML=`<form class="box"><div class="wide"><h2>Passenger details</h2><p>Use fictional details only. No payment or email will be sent.</p>${pick.map(x=>timeline(x.it.legs,city,x.it.wait)).join('')}</div>${Array.from({length:n},(_,k)=>`<label>Passenger ${k+1} first name<input name="f${k}" required maxlength="40"></label><label>Last name<input name="l${k}" required maxlength="40"></label>`).join('')}<label>Contact email<input name="email" type="email" required></label><fieldset class="wide extras">${extras.filter(x=>x.active).map(x=>`<label><input type="checkbox" name="x" value="${x.code}"> ${esc(x.name)}, ${x.price_gbp>0?money(x.price_gbp*n)+" for all passengers":"free request"}</label>`).join("")}</fieldset><label>Meal preference<select name="meal"><option>Standard</option><option>Vegetarian</option><option>Halal</option><option>Kosher</option></select></label><label>Special assistance request<input name="help" maxlength="200"></label><p class="wide" id="sum"></p><p class="wide">${trip.cabin} ${t0}: ${p.x.bags} checked bag(s), ${p.x.refundable?'cancellable before travel':'non-refundable'}.<br>Fare ${money(p.base)}, taxes and airport charges ${money(p.tax)}, <b>total ${money(p.total)}</b>. Simulated booking: no payment is taken.</p><button>Confirm booking</button><p class="err" role="alert"></p></form>`;
  box.scrollIntoView({behavior:"auto"});
  box.querySelector('form').onchange=ev=>{const add=[...ev.currentTarget.querySelectorAll('[name=x]:checked')].reduce((s,c)=>s+extras.find(x=>x.code===c.value).price_gbp*n,0);box.querySelector('#sum').textContent=`Extras ${money(add)}. Total with extras ${money(p.total+add)}.`};
  box.querySelector('form').onsubmit=async ev=>{ev.preventDefault();ev.stopPropagation();const f=ev.target,d=Object.fromEntries(new FormData(f)),msg=f.querySelector('.err'),btn=f.querySelector('button');
   if(!db)return msg.textContent='Not saved: add your Supabase URL and anon key in js/config.js to take bookings.';
   el.querySelectorAll("[data-pick],[data-day]:enabled").forEach(b=>{b.disabled=true;b.dataset.busy=1});btn.disabled=true;const{data,error}=await db.rpc('create_booking',{p_legs:pick.map(x=>x.it.legs.map(l=>({number:l.number,date:l.date}))),p_pax:Array.from({length:n},(_,k)=>({first:d['f'+k],last:d['l'+k]})),p_email:d.email,p_cabin:trip.cabin,p_fare:t0});
   if(error){el.querySelectorAll('[data-busy]').forEach(b=>b.disabled=false);btn.disabled=false;return msg.textContent=error.message}
   const codes=new FormData(f).getAll('x'),x=await db.rpc('add_extras',{p_ref:data.ref,p_last:d.l0,p_email:d.email,p_codes:codes,p_note:`Meal: ${d.meal}. ${d.help}`});if(x.data)data.total_gbp=x.data;
   el.querySelector(".steps").outerHTML=progress(2);
   el.querySelectorAll("button[data-pick]").forEach(b=>b.disabled=true);
   el.querySelectorAll('button[data-day]').forEach(b=>b.disabled=true)
   count('confirmation')
   const receipt=`<span class="bookedTick" aria-hidden="true">✓</span><h2>Booking confirmed</h2><small>Booking reference</small><h2>${esc(data.ref)}</h2>${pick.map(x=>`<p>${dateLabel(x.it.legs[0].date)}</p>`+timeline(x.it.legs,city,x.it.wait)).join('')}<p>${esc(trip.cabin)} · ${t0} · ${n} traveller${n===1?'':'s'} · <b>${money(data.total_gbp)}</b></p>`
   box.innerHTML=`<div class="receipt">${receipt}${x.error?'<p class="err">Extras and requests were not recorded.</p>':''}<p>Save this reference. No email is sent.</p>${controls} <a class="btn" href="#/manage">Seats & check-in →</a></div>`
   wire(box,data.ref,'ticket',()=>sheets({ref:data.ref,cabin:trip.cabin,fare:t0,status:'Confirmed',total:money(data.total_gbp),passengers:Array.from({length:n},(_,i)=>d['f'+i]+' '+d['l'+i]),segments:pick.flatMap(x=>x.it.legs)}))
   box.scrollIntoView()
  }
 }
}
export function manage(form,airports={},flights=[]){
 let attempt=0;
 form.onsubmit=async e=>{e.preventDefault();e.stopPropagation();const v=Object.fromEntries(new FormData(form)),msg=form.querySelector('.err'),out=document.querySelector('#booking');
  if(!db)return msg.textContent='Connect Supabase to retrieve bookings.';
  const request=++attempt;out.innerHTML='';msg.textContent='Finding your booking…';
  const args={p_ref:v.ref,p_last:v.last,p_email:v.email},{data,error}=await db.rpc('get_booking',args);
  if(request!==attempt||!out.isConnected)return
  if(error||!data){out.innerHTML='';return msg.textContent=error?.message||'No booking matches those details.'}
  const summary=`<small><span id="bookingState">${esc(data.status)}</span> · Booking reference</small><h2>${esc(data.ref)}</h2>${timeline(data.segments)}<p>${data.passengers.map(esc).join(', ')}</p><p>${esc(data.cabin)} · ${esc(data.fare_type)} · <span id="currentTotal">${money(data.total_gbp)}</span></p>`
  msg.textContent='';out.innerHTML=`<div class="receipt">${summary}${controls} ${data.can_cancel?'<button id="cancel">Cancel booking</button>':''}</div>`
  if(data.status!=='Cancelled'){
   out.insertAdjacentHTML('afterbegin','<aside class="timers"><small>Time to scheduled departure</small><div id="departureCountdown"></div></aside>')
   const clock=out.querySelector('#departureCountdown')
   startCountdown(clock,data,airports,flights)
   // A dated override changes the board display only. Booking and check-in rules stay on the server.
   ;(async()=>{
    const {data:rows,error}=await db.from('flight_ops').select('number,date,status,estimated')
     .in('number',data.segments.map(s=>s.number)).in('date',data.segments.map(s=>s.date))
    if(!error&&rows?.length&&clock.isConnected&&request===attempt)startCountdown(clock,data,airports,flights,rows)
   })().catch(()=>{})
  }
  wire(out,data.ref,'ticket',()=>sheets({ref:data.ref,cabin:data.cabin,fare:data.fare_type,passengers:data.passengers,segments:data.segments,status:out.querySelector('#bookingState').textContent,total:out.querySelector('#currentTotal').textContent}))
  out.scrollIntoView()
  const c=out.querySelector('#cancel');out.insertAdjacentHTML('beforeend','<div id="seats"></div>');if(data.status!=='Cancelled')trip(out.querySelector('#seats'),args);if(c)c.onclick=async()=>{if(!c.dataset.sure){c.dataset.sure=1;return c.textContent='Confirm cancellation'}const r=await db.rpc('cancel_booking',args);if(r.error)return msg.textContent=r.error.message;form.requestSubmit()}}}
