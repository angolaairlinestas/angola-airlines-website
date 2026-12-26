import {controls,wire} from './tickets.js'
import {article} from './editor.js';
import{db,list,esc,invalidate}from'./data.js';
const $=(s,e=document)=>e.querySelector(s),lad=()=>new Date(Date.now()+36e5).toISOString(),mins=t=>+t.slice(0,2)*60+ +t.slice(3);
const boardTimers=new WeakMap()
export async function board(el,flights,city){
 clearInterval(boardTimers.get(el))
 const field=document.getElementById('depart')
 const filter=()=>el.querySelectorAll('tr:has(td)').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(field.value.trim().toLowerCase()))
 if(field)field.oninput=filter
 const draw=async()=>{if(!el.isConnected)return clearInterval(timer);
  let ops=[];if(db){const r=await db.from('flight_ops').select('*').eq('date',lad().slice(0,10));ops=r.data||[]}
  const now=mins(lad().slice(11,16)),day=(new Date(lad().slice(0,10)+'T12:00Z').getUTCDay()+6)%7;
  el.innerHTML=['NBJ','LAD'].map(a=>`<h3>Departures from ${a}</h3><div class="scroll"><table><tr><th>Time<th>Flight<th>To<th>Aircraft<th>Estimated<th>Gate<th>Status</tr>${flights.filter(f=>f.origin===a&&f.days[day]==='1'&&mins(f.dep)>now-30).sort((x,y)=>x.dep.localeCompare(y.dep)).slice(0,8).map(f=>{const o=ops.find(x=>x.number===f.number)||{},left=mins(o.estimated||f.dep)-now,s=o.status||(f.status!=='Scheduled'&&f.status)||(left<0?'Departed':left<15?'Final call':left<40?'Boarding':left<180?'Check-in':'Scheduled');return`<tr><td>${f.dep}<td>${f.number}<td>${city(f.destination)}<td>${esc(f.aircraft)}<td>${esc(o.estimated||f.dep)}<td>${esc(o.gate||'TBA')}<td>${esc(s)}</tr>`}).join('')||'<tr><td colspan="7">No more departures today.</tr>'}</table></div>`).join('')+'<p>Simulated board, Luanda time.</p>';if(field)filter()};
 const timer=setInterval(draw,60000);boardTimers.set(el,timer);draw()}
export const isReleased=(n,now=Date.now())=>n.published===true&&(!n.publish_at||Date.parse(n.publish_at)<=now)
export async function news(el,id){
 if(db)invalidate('news')
 let all=[];try{all=(await list('news')).filter(n=>isReleased(n)).sort((a,b)=>String(b.date).localeCompare(String(a.date)))}catch{if(el.innerHTML)return}
 if(!el.isConnected)return;const img=n=>n.image_url?`<img src="${esc(n.image_url)}" alt="${esc(n.image_alt||n.title)}">`:'';
 if(el.id==='latest'){el.parentElement.hidden=false;if(!all.length){el.parentElement.hidden=true;return}all=all.slice(0,3)}const n=all.find(x=>x.slug===id);
 if(id){el.innerHTML='<a href="#/news">← All stories</a>'+(n?article(n):'<p>Article not found.</p>');return}
 const grid=items=>`<div class="grid">${items.map(n=>`<a class="dest" href="#/news/${esc(n.slug)}">${img(n)}<h3>${esc(n.title)}</h3><p>${esc(n.category)}, ${n.date}</p></a>`).join('')||'<p>No matching news yet.</p>'}</div>`
 if(el.id==='latest'){el.innerHTML=grid(all);return}
 el.innerHTML='<input type="search" placeholder="Search by headline, category or author" aria-label="Search news"><div></div>'
 const input=$('input',el)
 input.oninput=()=>$('div',el).innerHTML=grid(all.filter(n=>[n.title,n.category,n.author].join(' ').toLowerCase().includes(input.value.toLowerCase())))
 input.oninput()
}
import {timeline,dateLabel} from './journey.js'
export function layout(m,cabin,current){
 let row=0
 if(!m.cabins.some(c=>c.cabin===cabin))return ''
 const blocks=m.cabins.map((c,index)=>{
  // Supabase choose_seat/check_in both number rows consecutively across cabin blocks.
  const first=row+1
  row+=Number(c.rows)
  const locked=c.cabin!==cabin
  const groups=c.letters.trim().split(/\s+/)
  return `<div class="zone ${locked?'locked':''}"><div class="zoneTitle">${esc(c.cabin)}${index>0&&m.cabins[index-1].cabin===c.cabin?' · Rear section':''} · ${groups.map(g=>g.length).join('–')} ${locked?' · Other cabin':''}</div>${Array.from({length:c.rows},(_,i)=>{
   const r=first+i,exit=c.exit===r
   const fee=Number(c.cabin!=='Economy'?0:exit?m.fees.exit:i===0?m.fees.front:i<4?m.fees.preferred:0)
   return `${exit?'<small>Exit row · Extra legroom</small>':''}<div class="seatRow"><b>${r}</b>${groups.map(g=>`<div>${[...g].filter(l=>/^[A-K]$/.test(l)).map(l=>{
    const seat=r+l,taken=m.taken.includes(seat),own=seat===current
    return `<button type="button" ${own?'class="own"':''} data-seatcode="${seat}" data-fee="${fee}" title="${seat} · ${locked?esc(c.cabin):taken?'Taken':fee?'£'+fee:'Free'}" aria-label="${seat}, ${own?'your seat':locked?'other cabin':taken?'taken':fee?'£'+fee:'free'}${exit?', exit row':''}" aria-pressed="false" ${taken||locked||own?'disabled':''}>${l}</button>`
   }).join('')}</div>`).join('')}<b>${r}</b></div>`
  }).join('')}</div>`
 }).join('')
 return `<div class="fuselage"><small>↑ Front · Row 1</small>${blocks}<small>Rear</small></div>`
}
export async function trip(el,args,focus=-1){
 const {data:t,error}=await db.rpc('trip_details',args)
 if(error||!t)return el.innerHTML=`<p class="err">${esc(error?.message||'Trip unavailable.')}</p>`
 const seat=(p,i)=>p.seats.find(x=>x.seg===i)
 const done=i=>t.passengers.every(p=>seat(p,i)?.token)
 el.innerHTML=`<h2>Seats & check-in</h2><p>Choose a seat or let us assign one at check-in. Seat choices become final when you check in.</p>${t.segments.map((s,i)=>`<div class="receipt" id="leg${i}">
 <small>Flight ${i+1} · ${dateLabel(s.date)} · ${esc(t.cabin)}</small>${timeline([s])}
 <ol class="steps"><li ${!done(i)?'aria-current="step"':''}>1. Seats</li><li>2. Check-in</li><li ${done(i)?'aria-current="step"':''}>3. Passes</li></ol>
 ${t.passengers.map(p=>`<div class="traveller"><b>${esc(p.name)}</b><span>${seat(p,i)?'Seat '+esc(seat(p,i).seat):'Auto-assign'}</span>${seat(p,i)?.token?'✓ Checked in':`<button data-person="${p.id}">${seat(p,i)?'Change':'Choose'} seat</button>`}</div>`).join('')}
 <div class="panel"></div>
 ${done(i)?'<button data-pass>View boarding passes</button>':'<button data-start>Check in everyone</button>'}
 <p role="alert" class="err"></p></div>`).join('')}`
 t.segments.forEach((s,i)=>{
  const root=$('#leg'+i,el),panel=$('.panel',root),err=$('.err',root)
  const action=async(fn,params)=>{
   const r=await db.rpc(fn,{...args,p_seg:i,...params})
   if(r.error)throw Error(r.error.message)
   await trip(el,args,i)
   const updated=await db.rpc('get_booking',args)
   if(updated.data){
    const {money}=await import('./booking.js')
    const total=document.querySelector('#currentTotal')
    if(total)total.textContent=money(updated.data.total_gbp)
    const state=document.querySelector('#bookingState')
    if(state)state.textContent=updated.data.status
   }
  }
  root.onclick=async e=>{
   const b=e.target.closest('button')
   if(!b||b.disabled||root.getAttribute('aria-busy')==='true')return
   const d=b.dataset
   err.textContent=''
   root.setAttribute('aria-busy','true')
   try{
    if('person' in d){
     $('[data-start]',root).hidden=false
     $('.steps li:nth-child(2)',root).removeAttribute('aria-current')
     $('.steps li',root).setAttribute('aria-current','step')
     const p=t.passengers.find(x=>x.id===+d.person)
     const {data:m,error}=await db.rpc('seat_map',{p_number:s.number,p_date:s.date})
     if(error||!m)throw Error(error?.message||'No seats configured for this aircraft.')
     const flight=(await list('flights').catch(()=>[])).find(f=>f.number===s.number)
     const content=layout(m,t.cabin,seat(p,i)?.seat)
     const count=m.cabins.reduce((n,c)=>n+c.rows*c.letters.replaceAll(' ','').length,0)
     if(!content)throw Error('No layout for this cabin.')
     $('[data-start]',root).hidden=true
     panel.innerHTML=`<div class="seatHeader"><h3>${esc(p.name)}</h3><p>${esc(flight?.aircraft||s.number)} · ${count} seats · ${esc(t.cabin)}</p><button type="button" data-jump>Jump to my cabin ↓</button><div class="legend"><span>Available</span><span>Paid</span><span>Taken</span><span>Selected</span></div></div><div class="seatScroll">${content}</div>
     <div class="decision"><span aria-live="polite">Select a seat to see the price in GBP.</span><button data-confirm="${p.id}" disabled>Confirm seat</button><button data-close>Close</button></div>`
     panel.scrollIntoView()
    }else if('jump' in d){
     const scroller=$('.seatScroll',panel),zone=$('.zone:not(.locked)',panel)
     scroller.scrollTop+=zone.getBoundingClientRect().top-scroller.getBoundingClientRect().top-4
    }else if('seatcode' in d){
     panel.querySelectorAll('[data-seatcode]').forEach(x=>x.setAttribute('aria-pressed',x===b))
     const confirm=$('[data-confirm]',panel),old=seat(t.passengers.find(x=>x.id===+confirm.dataset.confirm),i)
     const delta=+d.fee-Number(old?.charge||0)
     $('.decision span',panel).textContent=`Seat ${d.seatcode} · ${+d.fee?'£'+d.fee:'Free'}${old?' · Change '+(delta<0?'−':'+')+'£'+Math.abs(delta):''}`
     confirm.disabled=false
    }else if('confirm' in d){
     await action('choose_seat',{p_seat:$('[aria-pressed=true]',panel).dataset.seatcode,p_passenger:+d.confirm})
    }else if('start' in d){
     panel.innerHTML=`<div class="decision"><b>Confirm everyone on ${esc(s.number)}? Seats will be locked.</b><button data-final>Confirm check-in</button><button data-close>Back</button></div>`
     b.hidden=true
     $('.steps li',root).removeAttribute('aria-current')
     $('.steps li:nth-child(2)',root).setAttribute('aria-current','step')
    }else if('close' in d){
     panel.innerHTML=''
     $('[data-start]',root).hidden=false
     $('.steps li:nth-child(2)',root).removeAttribute('aria-current')
     $('.steps li',root).setAttribute('aria-current','step')
    }else if('final' in d)await action('check_in',{})
    else if('pass' in d){
     const time=mins(s.dep)+1400
     panel.innerHTML=t.passengers.map(p=>{
      const a=seat(p,i)
      return `<div class="pass"><img src="assets/logo.png" alt="Angola Airlines"><small>TAS · Fictional boarding pass</small>${timeline([s])}<dl>${Object.entries({Passenger:p.name,Reference:t.ref,Ticket:'DT-'+String(a.id).padStart(8,'0'),Date:s.date,Seat:a.seat,Gate:s.gate||'TBA',Cabin:t.cabin,Group:t.cabin==='Business'?1:3,Boarding:String(Math.floor(time/60)%24).padStart(2,'0')+':'+String(time%60).padStart(2,'0')}).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="qr" data-t="${esc(a.token)}"></div></div>`
     }).join('')+controls
     panel.querySelectorAll('.qr').forEach(q=>window.QRCode?new QRCode(q,{text:q.dataset.t,width:108,height:108}):q.textContent=q.dataset.t)
     wire(panel,t.ref,'passes-'+s.number,()=>t.passengers.map((p,k)=>{
      const a=seat(p,i),qr=panel.querySelectorAll('.qr')[k]
      return {ref:t.ref,segment:s,cabin:t.cabin,passengers:[p.name],pass:{
       seat:a.seat,group:t.cabin==='Business'?1:3,ticket:'DT-'+String(a.id).padStart(8,'0'),
       boarding:String(Math.floor(time/60)%24).padStart(2,'0')+':'+String(time%60).padStart(2,'0'),
       qr:qr.querySelector('canvas')||qr.querySelector('img')}}
     }))
     panel.scrollIntoView()
    }
   }catch(x){err.textContent=x.message;err.scrollIntoView({block:'nearest'})}
   finally{root.removeAttribute('aria-busy')}
  }
  if(focus===i){root.scrollIntoView();if(done(i))$('[data-pass]',root).click()}
 })
}
