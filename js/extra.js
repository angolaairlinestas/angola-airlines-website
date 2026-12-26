import{db,list,esc}from'./data.js';
const $=(s,e=document)=>e.querySelector(s),lad=()=>new Date(Date.now()+36e5).toISOString(),mins=t=>+t.slice(0,2)*60+ +t.slice(3);
export async function board(el,flights,city){
 const draw=async()=>{if(!el.isConnected)return clearInterval(timer);
  let ops=[];if(db){const r=await db.from('flight_ops').select('*').eq('date',lad().slice(0,10));ops=r.data||[]}
  const now=mins(lad().slice(11,16)),day=(new Date(lad().slice(0,10)+'T12:00Z').getUTCDay()+6)%7;
  el.innerHTML=['NBJ','LAD'].map(a=>`<h3>Departures from ${a}</h3><div class="scroll"><table><tr><th>Time<th>Flight<th>To<th>Aircraft<th>Estimated<th>Gate<th>Status</tr>${flights.filter(f=>f.origin===a&&f.days[day]==='1'&&mins(f.dep)>now-30).sort((x,y)=>x.dep.localeCompare(y.dep)).slice(0,8).map(f=>{const o=ops.find(x=>x.number===f.number)||{},left=mins(o.estimated||f.dep)-now,s=o.status||(left<0?'Departed':left<15?'Final call':left<40?'Boarding':left<180?'Check-in':'Scheduled');return`<tr><td>${f.dep}<td>${f.number}<td>${city(f.destination)}<td>${esc(f.aircraft)}<td>${esc(o.estimated||f.dep)}<td>${esc(o.gate||'TBA')}<td>${esc(s)}</tr>`}).join('')||'<tr><td colspan="7">No more departures today.</tr>'}</table></div>`).join('')+'<p>Simulated board, Luanda time.</p>'};
 const timer=setInterval(draw,60000);draw()}
export async function news(el,id){
 let all=[];try{all=(await list('news')).filter(n=>n.published).sort((a,b)=>b.date.localeCompare(a.date))}catch{}
 if(!el.isConnected)return;const img=n=>n.image_url?`<img src="${esc(n.image_url)}" alt="${esc(n.image_alt||n.title)}">`:'';
 if(el.id==='latest'){if(!all.length){el.parentElement.hidden=true;return}all=all.slice(0,3)}const n=all.find(x=>x.slug===id);
 el.innerHTML=id?(n?`<h2>${esc(n.title)}</h2><p><b>${esc(n.subtitle)}</b><br>${esc(n.category)}, ${n.date}, ${esc(n.author)}</p>${img(n)}<p class="body">${esc(n.body)}</p>`:'<p>Article not found.</p>')
 :`<div class="grid">${all.map(n=>`<a class="dest" href="#/news/${esc(n.slug)}">${img(n)}<h3>${esc(n.title)}</h3><p>${esc(n.category)}, ${n.date}</p></a>`).join('')||'<p>No articles published yet.</p>'}</div>`}
export async function trip(el,args){
 const{data:t,error}=await db.rpc('trip_details',args);
 if(error||!t)return el.innerHTML=`<p class="err">${esc(error?.message||'Seats and check-in are unavailable.')}</p>`;
 const run=async(fn,extra)=>{const r=await db.rpc(fn,{...args,...extra});if(r.error)return $('.err',el).textContent=r.error.message;trip(el,args)};
 el.innerHTML='<h2>Seats and check-in</h2><p class="err" role="alert"></p>'+t.segments.map((s,i)=>`<h3>${esc(s.number)} ${esc(s.origin)} to ${esc(s.destination)}, ${s.date}</h3><ul class="list">${t.passengers.map(p=>{const a=p.seats.find(x=>x.seg===i);return`<li>${esc(p.name)}<span>${a?`Seat ${a.seat}${a.token?', checked in':''}`:'No seat yet'}</span>${a?.token?'':`<button data-seat="${i}.${p.id}">Choose seat</button>`}</li>`}).join('')}</ul><button data-check="${i}">Check in all passengers</button> <button data-pass="${i}">Boarding passes</button>`).join('')+'<div id="seatView"></div>';
 el.onclick=async e=>{const d=e.target.dataset;
  if(d.check)run('check_in',{p_seg:+d.check});
  if(d.pick)run('choose_seat',{p_seg:+d.seg,p_passenger:+d.pax,p_seat:d.pick});
  if(d.seat){const[i,pax]=d.seat.split('.'),s=t.segments[+i],{data:m,error}=await db.rpc('seat_map',{p_number:s.number,p_date:s.date});if(error)return $('.err',el).textContent=error.message;
   let row=0;$('#seatView',el).innerHTML=`<div class="plane"><p>Front of aircraft</p>${m.cabins.map(c=>`<h4>${c.cabin}</h4>`+Array.from({length:c.rows},()=>{const r=++row,exit=c.exit===r,fee=c.cabin!=='Economy'?0:exit?m.fees.exit:r===c.first?m.fees.front:r<c.first+4?m.fees.preferred:0;return`<div class="row${exit?' exit':''}"><i>${r}</i>${c.letters.split(' ').map(g=>[...g].map(l=>`<button data-pick="${r}${l}" data-seg="${i}" data-pax="${pax}" title="${r}${l}${fee?`, £${fee}`:', free'}${exit?', emergency exit':''}" ${m.taken.includes(r+l)||c.cabin!==t.cabin?'disabled':''}>${l}</button>`).join('')).join('<i></i>')}<small>${fee?'£'+fee:''}</small></div>`}).join('')).join('')}<p>Rear of aircraft. Orange rows are emergency exits with extra legroom.</p></div>`;$('#seatView',el).scrollIntoView({behavior:"auto"})}
  if(d.pass){const s=t.segments[+d.pass],list=t.passengers.flatMap(p=>p.seats.filter(x=>x.seg===+d.pass&&x.token).map(a=>({p,a})));if(!list.length)return $('.err',el).textContent='Check in first to get boarding passes.';
   const b=mins(s.dep)+1400;$('#seatView',el).innerHTML=list.map(({p,a})=>`<div class="pass"><img src="assets/logo.png" alt="Angola Airlines"><dl>${Object.entries({Passenger:p.name,Booking:t.ref,Ticket:'DT-'+String(a.id).padStart(8,'0'),Flight:s.number,From:s.origin,To:s.destination,Date:s.date,Departs:s.dep,Arrives:s.arr,Boarding:`${String((b/60|0)%24).padStart(2,'0')}:${String(b%60).padStart(2,'0')}`,Seat:a.seat,Cabin:t.cabin,Group:t.cabin==='Business'?1:3,Gate:s.gate||'TBA'}).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="qr" data-t="${a.token}"></div></div>`).join('')+'<button onclick="print()">Print or save as PDF</button>';
   el.querySelectorAll('.qr').forEach(q=>window.QRCode?new QRCode(q,{text:q.dataset.t,width:110,height:110}):q.textContent=q.dataset.t)}}}
