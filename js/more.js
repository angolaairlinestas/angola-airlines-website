import{db,list,esc}from'./data.js';
const $=s=>document.querySelector(s);
export const md=t=>esc(t).replace(/^#{1,3} (.+)$/gm,'<h3>$1</h3>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<i>$1</i>').replace(/\[([^\]]+)\]\((https?:[^)\s]+|#[^)\s]+)\)/g,'<a href="$2">$1</a>').replace(/^- (.+)$/gm,'<li>$1</li>').replace(/(<li>.*<\/li>\n?)+/g,'<ul>$&</ul>').replace(/\n{2,}/g,'<br><br>');
export async function stats(el,{A,T,routes}){
 const on=routes.filter(r=>r.active),dest=[...new Set(on.flatMap(r=>[r.origin,r.destination]))],auto={routes:on.length,destinations:dest.length,countries:new Set(dest.map(c=>A[c]?.country)).size,fleet:T.reduce((s,t)=>s+t.fleet_count,0),types:T.length,domestic:dest.filter(c=>A[c]?.country==='AO').length,international:dest.filter(c=>A[c]?.country!=='AO').length};
 const l=(await list('stats')).filter(s=>s.visible).sort((a,b)=>a.sort-b.sort);
 el.innerHTML=l.map(s=>`<div><b data-n="${s.source==='manual'?+s.value:auto[s.source]||0}">0</b><span>${esc(s.icon)} ${esc(s.title)}</span><small>${esc(s.description)}</small></div>`).join('');
 new IntersectionObserver(([e],o)=>{if(!e.isIntersecting)return;o.disconnect();const still=matchMedia('(prefers-reduced-motion:reduce)').matches,t0=performance.now();
  const tick=now=>{const k=still?1:Math.min(1,(now-t0)/1600);el.querySelectorAll('b').forEach(b=>b.textContent=Math.round(b.dataset.n*(1-(1-k)**3)).toLocaleString());if(k<1)requestAnimationFrame(tick)};tick(t0)}).observe(el)}
let coords;
export async function map(box,{A,routes,flights}){
 const info=$('#info');if(!window.L)return info.textContent='The map library did not load. Check your connection and refresh.';
 try{coords??=Object.fromEntries(Object.values(await(await fetch('https://cdn.jsdelivr.net/gh/mwgg/Airports@master/airports.json')).json()).filter(a=>A[a.iata]).map(a=>[a.iata,a]))}catch{return info.textContent='Airport coordinates could not be loaded.'}
 if(!box.isConnected)return;
 const m=L.map(box,{worldCopyJump:true}).setView([0,15],2);L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap, © CARTO'}).addTo(m);
 const lines=L.layerGroup().addTo(m);let timer,sel;
 const pos=c=>{const a=A[c],x=coords[c];return a.lat?[+a.lat,+a.lon]:x&&[x.lat,x.lon]};
 const curve=(a,b)=>{let d=b[1]-a[1];if(Math.abs(d)>180)d-=360*Math.sign(d);const mid=[(a[0]+b[0])/2+d*.15,a[1]+d/2-(b[0]-a[0])*.15];return Array.from({length:41},(_,i)=>{const t=i/40;return[0,1].map(k=>(1-t)**2*a[k]+2*(1-t)*t*mid[k]+t*t*(k?a[1]+d:b[0]))})};
 const show=c=>{sel=c;lines.clearLayers();clearInterval(timer);const kind=$('#kind').value;
  const out=routes.filter(r=>r.active&&(r.origin===c||r.destination===c)).map(r=>r.origin===c?r.destination:r.origin).filter(d=>pos(d)&&(!kind||(A[d].country===A[c].country)===(kind==='dom')));
  const paths=out.map(d=>{const p=curve(pos(c),pos(d));L.polyline(p,{color:'#9e0b14',weight:1.5,className:'fly'}).addTo(lines);return p});
  const planes=paths.slice(0,8).map(p=>L.marker(p[0],{icon:L.divIcon({className:'jet',html:'✈'})}).addTo(lines));let i=0;timer=setInterval(()=>{if(!box.isConnected)return clearInterval(timer);i=(i+1)%41;planes.forEach((x,n)=>x.setLatLng(paths[n][i]))},180);
  info.innerHTML=`<h2>${esc(A[c].city)} (${c})</h2><p>${esc(A[c].name||coords[c]?.name||'')}, ${new Intl.DisplayNames(['en'],{type:'region'}).of(A[c].country)}</p><ul class="list">${out.map(d=>{const f=flights.filter(x=>x.origin===c&&x.destination===d);return`<li><a href="#/book/${c}/${d}">${esc(A[d].city)} (${d})</a><span>${f.slice(0,4).map(x=>x.number).join(', ')} ${esc(f[0]?.aircraft||'')}</span></li>`}).join('')||'<li>No routes match this filter.</li>'}</ul>`};
 const used=new Set(routes.filter(r=>r.active).flatMap(r=>[r.origin,r.destination]));
 for(const c of used)if(pos(c))L.circleMarker(pos(c),{radius:c==='NBJ'||c==='LAD'?9:4,color:'#9e0b14',fillOpacity:.8}).bindTooltip(`${A[c].city} (${c})`).on('click',()=>show(c)).addTo(m);
 $('#find').onchange=e=>{const q=e.target.value.toLowerCase(),c=[...used].find(c=>c.toLowerCase()===q||A[c].city.toLowerCase()===q);if(c&&pos(c)){m.flyTo(pos(c),4);show(c)}};
 $('#kind').onchange=()=>sel&&show(sel);show('NBJ')}
export function loyalty(root){
 root.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();e.stopPropagation();const msg=f.querySelector('.err');if(!db)return msg.textContent='Connect Supabase to use the club.';
  const{data,error}=await db.rpc(f.dataset.fn,Object.fromEntries(new FormData(f)));if(error||!data)return msg.textContent=error?.message||'No member matches those details.';
  msg.textContent='';$('#member').innerHTML=`<h2>${esc(data.name)}, ${esc(data.tier)}</h2><p>Member number <b>${esc(data.number)}</b>. ${data.points.toLocaleString()} points.</p><ul class="list">${data.history.map(h=>`<li>${esc(h.ref)}<span>${h.points} points</span></li>`).join('')||'<li>Points appear after a checked-in booking has flown.</li>'}</ul>`})}
