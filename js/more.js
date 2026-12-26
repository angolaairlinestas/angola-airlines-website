import{db,list,esc}from'./data.js';
const $=s=>document.querySelector(s);
export const md=t=>esc(t).replace(/^#{1,3} (.+)$/gm,'<h3>$1</h3>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<i>$1</i>').replace(/\[([^\]]+)\]\((https?:[^)\s]+|#[^)\s]+)\)/g,'<a href="$2">$1</a>').replace(/^- (.+)$/gm,'<li>$1</li>').replace(/(<li>.*<\/li>\n?)+/g,'<ul>$&</ul>').replace(/\n{2,}/g,'<br><br>');
export async function stats(el,{A,T,routes}){
 const on=routes.filter(r=>r.active),dest=[...new Set(on.flatMap(r=>[r.origin,r.destination]))],auto={routes:on.length,destinations:dest.length,countries:new Set(dest.map(c=>A[c]?.country)).size,fleet:T.reduce((s,t)=>s+t.fleet_count,0),types:T.length,domestic:dest.filter(c=>A[c]?.country==='AO').length,international:dest.filter(c=>A[c]?.country!=='AO').length};
 const l=(await list('stats')).filter(s=>s.visible).sort((a,b)=>a.sort-b.sort);
 el.innerHTML=l.map(s=>`<div><b data-n="${s.source==='manual'?+s.value:auto[s.source]||0}">0</b><span>${esc(s.icon)} ${esc(s.title)}</span><small>${esc(s.description)}</small></div>`).join('');
 new IntersectionObserver(([e],o)=>{if(!e.isIntersecting)return;o.disconnect();const still=matchMedia('(prefers-reduced-motion:reduce)').matches,t0=performance.now();
  const tick=now=>{const k=still?1:Math.min(1,(now-t0)/1600);el.querySelectorAll('b').forEach(b=>b.textContent=Math.round(b.dataset.n*(1-(1-k)**3)).toLocaleString());if(k<1)requestAnimationFrame(tick)};tick(t0)}).observe(el)}
export function loyalty(root){
 root.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();e.stopPropagation();const msg=f.querySelector('.err');if(!db)return msg.textContent='Connect Supabase to use the club.';
  const{data,error}=await db.rpc(f.dataset.fn,Object.fromEntries(new FormData(f)));if(error||!data)return msg.textContent=error?.message||'No member matches those details.';
  msg.textContent='';$('#member').innerHTML=`<h2>${esc(data.name)}, ${esc(data.tier)}</h2><p>Member number <b>${esc(data.number)}</b>. ${data.points.toLocaleString()} points.</p><ul class="list">${data.history.map(h=>`<li>${esc(h.ref)}<span>${h.points} points</span></li>`).join('')||'<li>Points appear after a checked-in booking has flown.</li>'}</ul>`})}
