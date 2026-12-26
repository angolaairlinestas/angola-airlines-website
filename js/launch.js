import {db,esc} from './data.js'
const tracker='https://live.echoalliances.com/#/airline/598'
const external='target="_blank" rel="noopener noreferrer"'
const echo=(path,label)=>`<a href="https://echoalliances.com/${path}" ${external}>${label} ↗</a>`
export const areas=['Booking','Check-in','Ticket','Flight status','Destinations','Tracker','News','Other']
export const defaults=['assets/a380.jpg','assets/hero-a350.jpg','assets/b739.jpg']
export function validPhoto(url){
 return /^assets\/[\w-]+\.(jpg|jpeg|png|webp)$/i.test(url)||/^https:\/\/[^\s"<>]+$/i.test(url)
}
export function photos(c){
 const first=c.v7_image1||((c.hero_image!==defaults[1])&&c.hero_image)
 return [first,c.v7_image2,c.v7_image3].map((u,i)=>validPhoto(u)?u:defaults[i])
}
export const allianceCard=`<section class="echoStrip"><div><small>Our alliance</small><h2>Echo United Alliance</h2><p>Explore the airlines that share our virtual skies or follow Angola Airlines in flight.</p></div><div><a class="btn" href="#/alliance">Meet the alliance →</a><a href="#/tracker">Track our flights →</a></div></section>`
export const alliance=()=>`<section class="prose"><small>Angola Airlines · Member airline</small>
<h2>One simulator, many airlines</h2>
<p>Angola Airlines is part of Echo United Alliance in The Airline Simulator. Echo groups virtual airlines into divisions and brings their schedules together in one directory. Its website uses the name Echo United Alliances.</p>
<div class="grid allianceTiles">
<article><small>01 / Divisions</small><h3>Find an airline</h3><p>Start with a division to see the carriers in it and the size of their combined network. Aegis is one example.</p>${echo('d/aegis/','See Aegis')}</article>
<article><small>02 / Profiles</small><h3>Look inside a hub</h3><p>Airline profiles list the busiest routes by weekly departures, aircraft types and timetables. Compare the routes an airline owns with the flights it actually schedules.</p>${echo('d/aegis/play/','Explore PLAY’s profile')}</article>
<article><small>03 / Airports</small><h3>Follow a route</h3><p>Echo’s airport pages show local time zones, carriers with hubs there and the destinations served. Start with Tehran’s Mehrabad Airport.</p>${echo('airports/THR/','Explore THR')}</article></div>
<div class="tools"><a href="#/tracker" class="btn">Track Angola Airlines →</a>${echo('','Visit Echo United Alliances')}</div>
<p class="hint">Sources are linked to Echo’s own directory. All operations are simulated. Bookings here cover Angola Airlines flights only.</p></section>`
export const trackerPage=()=>`<section class="prose"><div class="trackInfo"><div><small>Echo live · Airline 598</small><h2>Angola Airlines in the air</h2><p>Follow our simulated flights in The Airline Simulator. Echo supplies the positions and flight details.</p></div><div class="tools"><button id="loadEcho">Load tracker here</button><a href="${tracker}" ${external} data-echo>Open on Echo ↗</a></div></div>
<div id="echoFrame"></div><p class="hint">Opening the tracker connects to Echo’s website. If the panel stays blank or Echo blocks the connection, choose “Open on Echo”. For scheduled flights, visit <a href="#/status">Flight status</a>.</p></section>`
export const privacy=()=>`<section class="prose"><small>The Airline Simulator</small><h2>Use fictional details only</h2>
<p>This is an independent fan project for The Airline Simulator (TAS). It has no connection to the real TAAG Angola Airlines. Schedules, destinations and other details may contain errors. A simulated ticket cannot be used for travel. We take no payments.</p>
<h3>Information you enter</h3><p>Our Supabase project stores booking references, fictional names and email addresses, flights, seats, extras, check-in and club records. It also stores contact messages and bug reports for the site administrators. These records stay there until removed. Never submit passwords, real identity documents, payment details or sensitive information. Keep your reference and QR code private.</p>
<h3>On this device</h3><p>Your colour preference, saved destination codes and last five airport pairs stay in this browser. Remove favourites in their guides or clear searches in <a href="#/saved">Saved places</a>. Clearing site data removes these settings. Supabase also stores an administrator session after sign-in.</p>
<h3>Site activity</h3><p>When enabled, we add up page views, searches, booking confirmations and tracker opens by day. These counts contain no names, booking references, search terms or visitor IDs. Hosting and service providers may process technical request information such as IP addresses.</p>
<h3>Other services</h3><p>GitHub Pages hosts the website. Supabase provides the database, sign-in and public image storage. jsDelivr and cdnjs deliver scripts. Some news and destination photos load from third parties. Opening the tracker or following an alliance link connects to Echo and its own services.</p>
<h3>Questions or removal requests</h3><p>Use <a href="#/contact">Contact us</a> to ask the site administrators about a record or its removal. For technical issues use <a href="#/bug">Report a bug</a>.</p></section>`
export const bugPage=c=>`<section class="prose"><small>Website support</small><h2>What went wrong?</h2>
${c.v7_reports==='off'?'<p>Bug reports are paused. <a href="#/contact">Contact us →</a></p>':`<form id="reportIssue" class="box">
<p class="wide">Use fictional examples. Leave out your name, email, booking reference, passwords and QR codes. <a href="#/privacy">Privacy information</a></p>
<label class="wide">Where did it happen?<select name="area">${areas.map(x=>`<option>${x}</option>`).join('')}</select></label>
<label class="wide">What did you do and what happened instead?<textarea name="description" required minlength="12" maxlength="1600" rows="6" placeholder="Example — On my phone, I chose a seat and tapped Confirm. The button stayed grey."></textarea></label>
<label hidden>Leave blank<input name="company" tabindex="-1" autocomplete="off"></label>
<button>Send bug report</button><p role="alert" class="err"></p></form>`}</section>`
export const unavailable=c=>`<section class="prose"><small>Service update</small><h1>We’ll be back soon</h1><p>${esc(c.v7_maintenance_text||'Angola Airlines is undergoing scheduled maintenance. Please check back shortly.')}</p><a href="" class="btn" id="retryPage">Try again</a> <a href="#/privacy">Privacy</a></section>`
export const missing=()=>`<section class="prose"><small>404 · Page unavailable</small><h1>We couldn’t find that page</h1><p>Check the address or return to our homepage.</p><a class="btn" href="#/home">Back home →</a></section>`
export const maintenance=(c,page)=>c.v7_maintenance==='on'&&!['privacy','bug'].includes(page)
export const bannerActive=(c,now=Date.now())=>c.v7_banner_enabled==='on'&&!!c.v7_banner?.trim()&&(!c.v7_until||Date.parse(c.v7_until)>now)
export function banner(c){
 const bar=document.getElementById('serviceNotice')
 if(!bar)return
 bar.hidden=!bannerActive(c)
 bar.className=c.v7_banner_style==='urgent'?'urgent':'info'
 bar.textContent=bar.hidden?'':(bar.className==='urgent'?'Important update · ':'Travel update · ')+c.v7_banner
}
let settings={}
export function configure(c){settings=c;banner(c)}
export async function count(event){
 if(!db||settings.v7_metrics==='off'||globalThis.navigator?.globalPrivacyControl)return
 try{await db.rpc('v7_count',{p_event:event})}catch{}
}
export function setupLaunch(){
 const button=document.getElementById('loadEcho')
 if(button){
  const panel=document.getElementById('echoFrame')
  document.querySelector('[data-echo]').onclick=()=>count('tracker_open')
  button.onclick=()=>{
   if(panel.firstChild){panel.replaceChildren();button.textContent='Load tracker here';return}
   panel.innerHTML=`<iframe title="Echo live tracker for Angola Airlines" src="${tracker}" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer" allowfullscreen></iframe>`
   button.textContent='Close tracker'
   count('tracker_open')
  }
 }
 const form=document.getElementById('reportIssue')
 if(form)form.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation()
  const status=form.querySelector('.err'),btn=form.querySelector('button')
  const {area,description,company}=Object.fromEntries(new FormData(form))
  if(company||btn.disabled)return
  if(description.trim().length<12)return status.textContent='Please add a little more detail.'
  if(!db)return status.textContent='Reports are unavailable while the database is offline.'
  btn.disabled=true;status.textContent='Sending…'
  try{
   const {error}=await db.rpc('v7_report',{p_area:area,p_description:description.trim()})
   if(error)throw error
   form.innerHTML='<div class="wide" role="status"><h3>Report received</h3><p>Thanks for helping us improve the site. The team can review your report in the admin inbox.</p><a href="#/home">Return home →</a></div>'
  }catch{btn.disabled=false;status.textContent='We couldn’t send your report. Try again later or use Contact us.'}
 }
}
let rotation
export function slideshow(c){
 clearInterval(rotation)
 const buttons=[...document.querySelectorAll('[data-photo]')],toggle=document.getElementById('rotate')
 if(!buttons.length||!toggle)return
 let current=0,play=c.v7_autoplay!=='off'&&!matchMedia('(prefers-reduced-motion:reduce)').matches
 const layers=document.querySelectorAll('.sky img')
 function pick(i){
  current=i
  layers.forEach((img,j)=>img.classList.toggle('shown',i===j))
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 }
 layers.forEach((img,i)=>{
  const fallback=()=>{img.onerror=null;img.src=defaults[i]}
  img.onerror=fallback
  if(img.complete&&!img.naturalWidth)fallback()
 })
 function sync(){
  clearInterval(rotation)
  toggle.textContent=play?'Ⅱ Pause':'▷ Play'
  if(play)rotation=setInterval(()=>{if(!document.hidden&&toggle.isConnected)pick((current+1)%buttons.length)},7800)
 }
 toggle.onclick=()=>{play=!play;sync()}
 buttons.forEach((b,i)=>b.onclick=()=>{play=false;pick(i);sync()})
 sync()
}
