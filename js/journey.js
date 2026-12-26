import {esc} from './data.js'
export const dateLabel=d=>new Date(d+'T12:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})
export const duration=n=>Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'m'
export const localDate=()=>new Date().toLocaleDateString('sv-SE')
export function timeline(legs,city=x=>esc(x),wait){
 return legs.map((s,i)=>`${i&&wait!=null?`<div class="transfer">Change in ${city(s.origin)} · ${duration(wait)} layover</div>`:''}
 <div class="segment">
 <div><strong>${esc(s.dep)}</strong><b>${esc(s.origin)}</b><span>${city(s.origin)}</span></div>
 <div class="track"><span>${s.duration_min?duration(s.duration_min):dateLabel(s.date)}</span><i aria-hidden="true">✈</i><span>${esc(s.number)}${s.aircraft?' · '+esc(s.aircraft):''}</span></div>
 <div><strong>${esc(s.arr)}${s.day_offset?`<sup>${s.day_offset>0?'+':''}${+s.day_offset}d</sup>`:''}</strong><b>${esc(s.destination)}</b><span>${city(s.destination)}</span></div></div>`).join('')
}
export function printTrip(html){
 const area=document.createElement('div')
 area.id='printTrip'
 area.innerHTML=`<img width="205" src="assets/logo.png" alt="Angola Airlines"><p>TAS · Fictional itinerary · Not valid for travel</p>${html}`
 document.body.append(area)
 document.body.classList.add('printing')
 const cleanup=()=>{area.remove();document.body.classList.remove('printing')}
 window.addEventListener('afterprint',cleanup,{once:true})
 window.print()
}
export function memory(key,next){
 try{
  if(next)localStorage.setItem('aa-'+key,JSON.stringify(next))
  const entries=JSON.parse(localStorage.getItem('aa-'+key)||'[]')
  return Array.isArray(entries)?entries:[]
 }catch{return []}
}
