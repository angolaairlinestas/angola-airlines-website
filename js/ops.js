import {db,list,esc,invalidate} from './data.js'
import {upload} from './editor.js'
import {photos,validPhoto,defaults} from './launch.js'
import {localDate} from './journey.js'

export const tools={settings:'Website settings',homepage:'Homepage',alerts:'Service alerts',bulk:'Bulk flight updates',analytics:'Analytics',issues:'Bug reports'}
export const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'device time'
export const asLocal=value=>{
 if(!value)return ''
 const d=new Date(value)
 return isNaN(d)?'':new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
export function asUTC(value){
 if(!value)return null
 const iso=new Date(value).toISOString()
 if(asLocal(iso)!==value)throw Error('Choose a valid local time. Check for a clock change.')
 return iso
}
export function storyState(item){
 return item.published?(item.publish_at&&Date.parse(item.publish_at)>Date.now()?'Scheduled':'Published'):'Draft'
}
function check(result){
 if(result.error)throw Error(result.error.message||'Unable to access the database.')
 return result.data
}
const empty=label=>`<p class="hint">${esc(label)}</p>`
const card=(label,n)=>`<li><span>${esc(label)}</span><b>${n.toLocaleString('en-GB')}</b></li>`
const choices=(opts,v)=>opts.map(x=>`<option value="${esc(x)}" ${v===x?'selected':''}>${esc(x)}</option>`).join('')
const checkBox=(key,label,test)=>`<label class="switch"><input type="checkbox" name="${key}" ${test?'checked':''}>${label}</label>`
const heroLibrary=[...defaults,'assets/a350-51anos.jpg','assets/a350-sfo.jpg','assets/a321neo.jpg','assets/b789.jpg','assets/dash8.jpg']
const filePreview=url=>url.startsWith('assets/')?'../'+url:url
function imageField(url,index){
 const key='v7_image'+(index+1)
 return `<article class="imageField">
 <img src="${esc(filePreview(url))}" alt="Slide ${index+1} preview">
 <label>Slide ${index+1}<select data-library="${key}"><option value="">Choose a site photo</option>${heroLibrary.map(path=>`<option value="${path}">${path.slice(7,-4)}</option>`).join('')}</select></label>
 <label>Image URL or asset path<input name="${key}" value="${esc(url)}" required></label>
 <label>Upload to Photos<input type="file" accept="image/jpeg,image/png,image/webp" data-upload="${key}"></label>
 <button type="button" data-reset="${key}" class="quiet">Restore default</button>
 </article>`
}
export function settingsMarkup(tab,c){
 const input=(key,label,limit=120,fallback='',props='')=>`<label>${label}<input name="${key}" value="${esc(c[key]??fallback)}" maxlength="${limit}" ${props}></label>`
 const area=(key,label,n=320)=>`<label>${label}<textarea name="${key}" maxlength="${n}">${esc(c[key]||'')}</textarea></label>`
 if(tab==='settings')return `<article><h2>Public access</h2>
 ${checkBox('v7_maintenance','Show maintenance page',c.v7_maintenance==='on')}
 ${area('v7_maintenance_text','Message for visitors')}
 <p class="hint">This changes the public website. Admin access, privacy and reporting stay available. It does not block the database API.</p></article>
 <article><h2>Visitor tools</h2>${checkBox('v7_reports','Accept bug reports',c.v7_reports!=='off')}${checkBox('v7_metrics','Count page views and actions',c.v7_metrics!=='off')}
 <p class="hint">Only daily totals are stored. Switching this off keeps previous counts.</p></article>`
 if(tab==='alerts')return `<article><h2>Announcement banner</h2>
 ${checkBox('v7_banner_enabled','Show on public pages',c.v7_banner_enabled==='on')}
 ${area('v7_banner','Message',280)}
 <label>Priority<select name="v7_banner_style"><option value="info">Travel update</option><option value="urgent" ${c.v7_banner_style==='urgent'?'selected':''}>Urgent</option></select></label>
 <label>Hide automatically · ${esc(zone)} (optional)<input type="datetime-local" name="v7_until" value="${asLocal(c.v7_until)}"></label>
 <p class="hint">Leave the end time empty to keep the banner up until you turn it off.</p>
 <div id="alertPreview"></div></article>`
 return `<article><h2>Opening section</h2>${input('hero_title','Heading',95,'Angola, connected to the world','required')}${area('hero_text','Introduction',200)}
 ${input('v7_featured','Featured airport codes, separated by commas',32,'LIS, DXB, CPT','required')}
 ${checkBox('v7_autoplay','Rotate photos automatically',c.v7_autoplay!=='off')}</article>
 <p>Choose an existing photo, enter an HTTPS address or upload a landscape photo. Uploads go to your public photos bucket immediately. Save to display them.</p>
 <div class="grid">${photos(c).map(imageField).join('')}</div>
 <article><h2>Offer</h2>${input('offer_title','Offer heading')}${area('offer_text','Offer details · Clear to hide this section')}</article>`
}
async function settings(tab,root,notify){
 invalidate('content')
 const c=Object.fromEntries((await list('content')).map(r=>[r.key,r.value]))
 root.innerHTML=`<form class="settingForm">${settingsMarkup(tab,c)}
 <div class="tools"><button type="submit">Save changes</button><a href="../" rel="noopener" target="_blank">View website ↗</a></div><p class="err" role="alert"></p></form>`
 const form=root.querySelector('form'),f=form.elements,button=form.querySelector('button[type=submit]'),msg=form.querySelector('.err')
 const snapshot=()=>Object.fromEntries([...f].filter(x=>x.name).map(x=>[x.name,x.type==='checkbox'?(x.checked?'on':'off'):x.value.trim()]))
 let old=snapshot(),pending=0
 if(tab==='alerts'){
  const preview=form.querySelector('#alertPreview')
  const show=()=>{
   preview.className=f.v7_banner_style.value
   preview.textContent=(preview.className==='urgent'?'Important update · ':'Travel update · ')+(f.v7_banner.value||'Your message')
  }
  form.oninput=show;show()
 }
 root.querySelectorAll('.imageField').forEach((block,i)=>{
  const input=block.querySelector('input[name]'),select=block.querySelector('select'),file=block.querySelector('[type=file]'),img=block.querySelector('img')
  const update=url=>{input.value=url;select.value='';if(validPhoto(url))img.src=filePreview(url);else img.removeAttribute('src')}
  select.onchange=()=>{if(select.value)update(select.value)}
  block.querySelector('button').onclick=()=>update(defaults[i])
  input.onchange=()=>update(input.value.trim())
  file.onchange=async()=>{
   const photo=file.files[0]
   if(!photo)return
   if(!db||!['image/jpeg','image/png','image/webp'].includes(photo.type)){msg.textContent='Choose a JPG, PNG or WebP with Supabase connected.';file.value='';return}
   msg.textContent='';button.disabled=true;pending++
   const controls=block.querySelectorAll('select,input,button')
   controls.forEach(el=>el.disabled=true)
   try{update(await upload(photo));notify('Uploaded. Save to show it on the homepage.')}
   catch(e){msg.textContent=e.message}
   finally{controls.forEach(el=>el.disabled=false);file.value='';button.disabled=--pending>0}
  }
 })
 form.onsubmit=async e=>{
  e.preventDefault()
  if(button.disabled)return
  if(!db)return msg.textContent='Connect Supabase to save changes.'
  button.disabled=true;msg.textContent=''
  try{
   const data=snapshot()
   if(tab==='homepage'){
    const codes=data.v7_featured.toUpperCase().split(/[\s,]+/),ap=await list('airports')
    if(new Set(codes).size!==3||codes.length!==3||codes.some(k=>!ap.some(x=>x.code===k)))throw Error('Enter three different airport codes from Destinations.')
    if(!data.hero_title||[1,2,3].some(n=>!validPhoto(data['v7_image'+n])))throw Error('Add a heading and three valid image addresses.')
    data.v7_featured=codes.join(', ')
    f.v7_featured.value=data.v7_featured
   }
   if(data.v7_banner_enabled==='on'&&(!data.v7_banner||data.v7_until&&Date.parse(asUTC(data.v7_until))<=Date.now()))throw Error('Enter a message and use a future end time, or clear the time.')
   const changes=Object.keys(data).filter(k=>data[k]!==old[k]).map(key=>({key,value:key==='v7_until'?(asUTC(data[key])||''):data[key]}))
   if(!changes.length)return notify('No changes to save')
   if(changes.some(x=>x.key==='v7_maintenance'&&x.value==='on')&&!confirm('Show the maintenance page to visitors? This can interrupt active bookings.'))return
   const result=check(await db.from('content').upsert(changes,{onConflict:'key'}).select('key'))
   if(result.length!==changes.length)throw Error('Some settings were not saved. Refresh and check your access.')
   invalidate('content');old=data;notify('Website updated')
  }catch(e){msg.textContent=e.message}
  finally{button.disabled=false}
 }
}
const statuses=['Scheduled','Delayed','Cancelled','Departed','Arrived']
export function bulkMatches(flights,query,status,day){
 const parts=query.trim().toUpperCase().split(/[\s,]+/).filter(Boolean)
 const i=day?(new Date(day+'T12:00Z').getUTCDay()+6)%7:-1
 return flights.filter(f=>(i<0||f.days[i]==='1')&&(!status||f.status===status)&&(!parts.length||parts.some(p=>[f.number,f.origin,f.destination,f.aircraft].some(x=>x?.toUpperCase().includes(p)))))
}
async function bulk(root,notify){
 invalidate('flights')
 const flights=await list('flights')
 root.innerHTML=`<article><div class="tools"><label>Flight, airport or aircraft<input type="search" id="bFind" placeholder="NBJ, LIS or DT101"></label><label>Current schedule status<select id="bFilter"><option value="">Any status</option>${choices(statuses)}</select></label>
 <label>Scope<select id="bScope"><option value="daily">One date · Board only</option><option value="all">All dates · Schedule</option></select></label><label id="dayWrap">Flight date<input id="bDate" type="date" value="${localDate()}"></label></div>
 <p class="hint" id="scopeHelp"></p>
 <div class="tools"><button type="button" class="quiet" id="bPage">Select visible</button><button type="button" class="quiet" id="bClear">Clear selection</button><b id="bCount"></b></div>
 <div id="bResults"></div><div class="tools"><button class="quiet" id="bBack">Previous</button><span id="bRange"></span><button class="quiet" id="bNext">Next</button></div>
 <div class="tools"><label>New status<select id="bStatus">${choices(statuses)}</select></label><button id="bApply">Review changes</button></div>
 <p id="bReview"></p><p role="alert" class="err"></p></article>`
 const $=s=>root.querySelector(s),sel=new Set(),apply=$('#bApply'),review=$('#bReview'),msg=$('.err')
 let index=0,shown=[],busy=false,ready=false
 const daily=()=>$('#bScope').value==='daily'
 const day=()=>daily()?$('#bDate').value:''
 const status=()=>$('#bStatus').value
 function sync(){
  ready=false;review.textContent='';msg.textContent=''
  $('#bCount').textContent=sel.size+' selected · 100 at a time'
  apply.disabled=!sel.size||busy||daily()&&!day()
  apply.textContent='Review changes'
 }
 function choose(id,on){if(!on)sel.delete(id);else if(sel.size<100)sel.add(id)}
 function draw(reset=false){
  if(reset){sel.clear();index=0}
  const hits=bulkMatches(flights,$('#bFind').value,$('#bFilter').value,day())
  shown=hits.slice(index,index+25)
  $('#dayWrap').hidden=!daily()
  $('#scopeHelp').textContent=daily()?'Updates the departure board and flight status for this date. Bookings and the regular schedule stay unchanged. The list shows regular schedule status.':'Updates the regular schedule for every date. Cancelled flights leave booking search. Existing bookings stay in place. Date-specific board overrides still take priority.'
  $('#bResults').innerHTML=shown.map(f=>`<label class="bulkLine"><input type="checkbox" ${sel.has(f.number)?'checked':''} value="${esc(f.number)}"><b>${esc(f.number)}</b><span>${esc(f.origin)} → ${esc(f.destination)}</span><span>${esc(f.dep)} · ${esc(f.aircraft)}</span><span>${esc(f.status)}</span></label>`).join('')||empty('No matching flights')
  $('#bRange').textContent=hits.length?`${index+1}–${index+shown.length} of ${hits.length}`:'0 flights'
  $('#bBack').disabled=index===0
  $('#bNext').disabled=index+25>=hits.length
  sync()
 }
 $('#bResults').onchange=e=>{const b=e.target;choose(b.value,b.checked);b.checked=sel.has(b.value);sync()}
 for(const key of ['#bFind','#bFilter','#bDate','#bScope'])$(key).oninput=()=>draw(true)
 $('#bStatus').onchange=sync
 $('#bPage').onclick=()=>{shown.forEach(f=>choose(f.number,true));draw()}
 $('#bClear').onclick=()=>draw(true)
 $('#bNext').onclick=()=>{index+=25;draw()}
 $('#bBack').onclick=()=>{index-=25;draw()}
 apply.onclick=async()=>{
  if(busy||!sel.size||daily()&&!day())return
  const numbers=[...sel],scope=day(),state=status()
  if(!ready){
   review.textContent=`Set ${numbers.length} flights to ${state} · ${scope?'Board for '+scope:'Regular schedule for all dates'} · ${numbers.join(', ')}`
   ready=true;apply.textContent='Confirm update';return
  }
  if(!db)return msg.textContent='Connect Supabase before applying changes.'
  busy=true;apply.disabled=true
  root.querySelector('article').inert=true
  try{
   const changed=check(scope?await db.from('flight_ops').upsert(numbers.map(number=>({number,date:scope,status:state})),{onConflict:'number,date'}).select('number'):await db.from('flights').update({status:state}).in('number',numbers).select('number'))
   invalidate(scope?'flight_ops':'flights')
   if(!scope)for(const f of flights)if(changed.some(row=>row.number===f.number))f.status=state
   draw(true);notify(`Updated ${changed.length} of ${numbers.length} flights`)
  }catch(e){sync();msg.textContent=e.message}
  finally{busy=false;root.querySelector('article').inert=false;apply.disabled=!sel.size}
 }
 draw()
}
const metrics=['search','confirmation','tracker_open']
const friendly={home:'Home',book:'Booking',manage:'Manage booking',status:'Flight status',destination:'City guides',compare:'Cabins',saved:'Saved places',travel:'Travel information',loyalty:'Palanca Club',tracker:'Flight tracker',bug:'Report a bug'}
export function statsMarkup(rows,days){
 const pages=rows.filter(x=>!metrics.includes(x.event))
 const sum=(items,k,v)=>items.reduce((total,r)=>total+(!k||r[k]===v?Number(r.hits):0),0)
 const values=days.map(day=>sum(pages,'day',day)),max=Math.max(...values,1)
 const top=[...new Set(pages.map(r=>r.event))].map(name=>[friendly[name]||name[0].toUpperCase()+name.slice(1),sum(pages,'event',name)]).sort((x,y)=>y[1]-x[1])
 return `<ul class="list">${card('Page views',sum(pages))}${metrics.map((k,i)=>card(['Flight searches','Booking confirmations','Tracker opens'][i],sum(rows,'event',k))).join('')}</ul>
 <article><h2>Page views by day</h2><div class="barChart">${days.map((d,i)=>`<div title="${d} · ${values[i]} views"><span style="height:${values[i]/max*100}%"></span></div>`).join('')}</div>
 <div class="heading"><span>${days[0]}</span><span>${days.at(-1)}</span></div>
 <details><summary>Daily totals</summary><ul class="list">${days.map((d,i)=>card(d,values[i])).join('')}</ul></details></article>
 <h2>Popular pages</h2><ul class="list">${top.map(([name,n])=>card(name,n)).join('')||'<li>No page views counted yet.</li>'}</ul>`
}
async function analytics(root){
 root.innerHTML=`<div class="tools"><label>Period<select><option value="7">7 days</option><option value="30">30 days</option></select></label><button>Refresh</button></div>
 <p class="hint">Daily totals in UTC. These are approximate counts and include repeat visits. No personal details or search terms are stored in the counters. Use Overview for saved booking totals.</p><div id="metrics"></div>`
 const range=root.querySelector('select'),out=root.querySelector('#metrics')
 let run=0
 async function draw(){
  const id=++run,now=Date.now()
  const days=Array.from({length:+range.value},(_,i)=>new Date(now-(range.value-1-i)*86400000).toISOString().slice(0,10))
  out.innerHTML=empty('Loading totals…')
  try{
   const rows=db?check(await db.from('v7_metrics').select('day,event,hits').gte('day',days[0]).lte('day',days.at(-1))):[]
   if(id===run)out.innerHTML=statsMarkup(rows,days)
  }catch(e){out.textContent=e.message+' Check that 008_launch.sql has been applied.'}
 }
 range.onchange=root.querySelector('button').onclick=draw
 await draw()
}
const states=['Open','Reviewing','Resolved']
async function issues(root,notify){
 root.innerHTML=`<div class="tools"><label>Report status<select><option value="">All reports</option>${choices(states)}</select></label><button id="reloadReports">Refresh</button></div>
 <p role="alert" class="err"></p><div id="reports"></div><div class="tools"><button id="earlier">Previous</button><span id="range"></span><button id="later">Next</button></div>`
 const $=s=>root.querySelector(s),filter=$('select'),out=$('#reports'),msg=$('.err')
 let start=0,version=0
 async function draw(){
  const v=++version
  msg.textContent='';out.innerHTML=empty('Loading inbox…');$('#earlier').disabled=$('#later').disabled=true
  try{
   let result={data:[],count:0}
   if(db){
    let query=db.from('v7_issues').select('*',{count:'exact'}).order('created_at',{ascending:false}).order('id')
    if(filter.value)query=query.eq('state',filter.value)
    result=await query.range(start,start+19)
   }
   if(v!==version)return
   const rows=check(result)
   if(!rows.length&&start>0){start=Math.max(0,start-20);return draw()}
   $('#range').textContent=rows.length?`${start+1}–${start+rows.length} of ${result.count}`:'0 reports'
   $('#earlier').disabled=!start;$('#later').disabled=start+rows.length>=result.count
   out.innerHTML=rows.map(x=>`<article><small>${esc(x.area)} · ${esc(new Date(x.created_at).toLocaleString('en-GB'))}</small><p>${esc(x.description)}</p><div class="tools"><label>Status<select>${choices(states,x.state)}</select></label><button data-action="save">Update</button><button data-action="delete" class="quiet">Delete report</button></div></article>`).join('')||empty('No reports in this view.')
   out.querySelectorAll('article').forEach((el,i)=>el.onclick=async e=>{
    const action=e.target.dataset.action
    if(!action||action==='delete'&&!confirm('Permanently delete this bug report?'))return
    el.inert=true
    try{
     const q=db.from('v7_issues')
     const updated=check(await (action==='delete'?q.delete():q.update({state:el.querySelector('select').value})).eq('id',rows[i].id).eq('state',rows[i].state).select('id'))
     if(!updated.length)throw Error('This report changed or you do not have permission. Refresh the inbox.')
     notify(action==='delete'?'Report deleted':'Report updated');await draw()
    }catch(e){msg.textContent=e.message}
    finally{el.inert=false}
   })
  }catch(e){out.textContent=e.message+' Check that 008_launch.sql has been applied.'}
 }
 filter.onchange=$('#reloadReports').onclick=()=>{start=0;draw()}
 $('#earlier').onclick=()=>{start-=20;draw()}
 $('#later').onclick=()=>{start+=20;draw()}
 await draw()
}
export async function panel(tab,main,notify){
 main.innerHTML=`<h1>${esc(tools[tab])}</h1><div id="ops">Loading…</div>`
 const root=main.querySelector('#ops')
 try{
  if(tab==='bulk')await bulk(root,notify)
  else if(tab==='analytics')await analytics(root)
  else if(tab==='issues')await issues(root,notify)
  else await settings(tab,root,notify)
 }catch(e){root.textContent=e.message}
}
