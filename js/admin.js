import {tools,panel,asLocal,asUTC,zone,storyState} from './ops.js'
import {editor,dateField,upload} from './editor.js';
import{db,list,save,remove,esc,KEYS}from'./data.js';
const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog');
const local=['localhost','127.0.0.1'].includes(location.hostname);
const COLS={flights:'number origin destination aircraft dep arr day_offset duration_min days status',routes:'id origin destination distance_km active',aircraft_types:'type fleet_count seats range_km cabin status image_url',aircraft:'registration type status',airports:'code city country name description image_url',content:'key value',messages:'id name email message',news:'slug title subtitle category author date body image_url image_alt published publish_at',flight_ops:'id number date status gate estimated',seat_layouts:'type cabins',extras:'code name price_gbp active',seasons:'id from_date to_date multiplier route_id',stats:'id title source value description icon sort visible',members:'number name email',admin_log:'id at user_id action tbl row_key',bookings:'ref status email cabin fare_type total_gbp',booking_passengers:'id booking_ref first_name last_name',fares:'id cabin fare_type base_gbp per_km_gbp tax_gbp bags refundable',currencies:'code rate'};
const TITLE={flights:'Flights',routes:'Routes',aircraft_types:'Fleet types',aircraft:'Registrations',airports:'Destinations',content:'Website content',messages:'Messages',news:'Newsroom',flight_ops:'Departure board',seat_layouts:'Seat maps',extras:'Extras',seasons:'Seasonal pricing',stats:'Statistics',members:'Club members',admin_log:'Activity log',bookings:'Bookings',booking_passengers:'Passengers',fares:'Fares',currencies:'Currencies'};
const NUM=['day_offset','duration_min','distance_km','fleet_count','seats','range_km','total_gbp','base_gbp','per_km_gbp','tax_gbp','bags','rate','price_gbp','multiplier','value_n','sort'];
let revision=0,tab='overview',page=0,q='',rows=[];
async function show(){
 const renderId=++revision

 $('nav').innerHTML=['overview',...Object.keys(tools),...Object.keys(COLS)].map(t=>`<button data-tab="${t}" ${t===tab?'aria-current="page"':''}>${TITLE[t]||tools[t]||'Overview'}</button>`).join('')+(db?'<button id="out">Sign out</button>':'');
 if(Object.hasOwn(tools,tab))return panel(tab,main,notify)
 main.innerHTML='<p class="loading">Loading…</p>'
 if(tab==='overview'){const[f,a,t,r]=await Promise.all(['flights','airports','aircraft_types','routes'].map(list));const recent=db?[...f].sort((x,y)=>String(y.updated_at).localeCompare(x.updated_at)).slice(0,8):[];
  const summary=`<h1>Overview</h1><div class="tools"><button data-tab="analytics">Website analytics</button><button data-tab="issues">Bug inbox</button><button data-tab="alerts">Post an alert</button><a href="../" target="_blank" rel="noopener">View website ↗</a></div><ul class="list">${[['Flight numbers',f.length],['Destinations',a.length],['Aircraft',t.reduce((s,x)=>s+x.fleet_count,0)],['Active routes',r.filter(x=>x.active).length],['Delayed flights',f.filter(x=>x.status==='Delayed').length],['Cancelled flights',f.filter(x=>x.status==='Cancelled').length]].map(([l,n])=>`<li><span>${l}</span><b>${n}</b></li>`).join('')}</ul>${db?await(async()=>{const[b,s]=await Promise.all([list('bookings'),db.from('seat_assignments').select('id',{count:'exact',head:true}).not('token','is',null)]);return`<ul class="list">${['Confirmed','Pending','Cancelled','Checked in'].map(k=>`<li><span>${k} bookings</span><b>${b.filter(x=>x.status===k).length}</b></li>`).join('')}<li><span>Checked-in passenger flights</span><b>${s.count||0}</b></li></ul>`})().catch(()=>''):''}<h2>Recently updated flights</h2><ul class="list">${recent.map(x=>`<li><b>${x.number}</b><span>${esc(x.status)}, ${new Date(x.updated_at).toLocaleString()}</span></li>`).join('')||'<li>Change history starts once Supabase is connected.</li>'}</ul>`;if(renderId===revision)main.innerHTML=summary;return}
 const records=await list(tab);if(renderId!==revision)return
 rows=records;const cols=COLS[tab].split(' '),m=rows.filter(r=>cols.some(c=>String(r[c]??'').toLowerCase().includes(q)));page=Math.min(page,Math.max(0,Math.ceil(m.length/25)-1));
 main.innerHTML=`<h1>${TITLE[tab]}</h1><input id="q" placeholder="Search, then press Enter" value="${esc(q)}" aria-label="Search"> ${tab==='admin_log'?'':'<button id="add">Add</button>'}<div class="scroll"><table><tr>${cols.map(c=>`<th>${c.replaceAll('_',' ')}</th>`).join('')}<th></th></tr>${m.slice(page*25,page*25+25).map(r=>`<tr>${cols.map(c=>`<td>${esc(c==='published'?storyState(r):c==='publish_at'&&r[c]?new Date(r[c]).toLocaleString('en-GB'):String(r[c]??'').slice(0,60))}</td>`).join('')}${tab==='admin_log'?'':`<td><button data-edit="${rows.indexOf(r)}">Edit</button> <button data-del="${rows.indexOf(r)}">Delete</button></td>`}</tr>`).join('')}</table></div><p><button id="prev">Previous</button> ${m.length} rows, page ${page+1} <button id="next">Next</button></p>`;
}
function edit(row){const old=row?row[KEYS[tab]]:null,cols=COLS[tab].split(' ').filter(c=>!(['messages','fares','booking_passengers','flight_ops','seasons','stats'].includes(tab)&&c==='id'));
 dlg.innerHTML=`<form>${cols.map(c=>{const v=esc((typeof row?.[c]==='object'&&row[c]?JSON.stringify(row[c]):row?.[c])??(c==='active'?true:c==='status'?(tab==='flights'?'Scheduled':'Active'):c==='days'?'1111111':''));if(c==='status'&&tab==='flights')return`<label>status<select name="status">${['Scheduled','Delayed','Cancelled','Departed','Arrived'].map(s=>`<option ${s===v?'selected':''}>${s}</option>`).join('')}</select></label>`;
 if(c==='publish_at')return `<label class="wide schedule">Publish at · ${esc(zone)} (optional)<input name="publish_at" type="datetime-local" value="${asLocal(row?.publish_at)}"><span>Enable publishing to go live at this time. Leave the time empty for immediate publication. Drafts stay private.</span></label>`
 if(['date','from_date','to_date'].includes(c))return dateField(c,v);const rule=c==='days'?'pattern="[01]{7}" title="7 digits, Monday first, 1 = operates" required':c==='dep'||c==='arr'?'type="time" required':NUM.includes(c)?'type="number" step="any" required':c==='code'&&tab!=='extras'||c==='origin'||c==='destination'?'pattern="[A-Z]{3}" required':c===KEYS[tab]?'required':'';
 return['value','description','message','body','cabins'].includes(c)?`<label>${c}<textarea name="${c}">${v}</textarea></label>`:`<label>${c.replaceAll('_',' ')}<input name="${c}" value="${v}" ${rule}></label>`+(c==='image_url'&&db?'<label>Upload photo<input id="cover" type="file" accept="image/*"></label>':'')}).join('')}<button>Save</button> <button type="button" id="cancel">Cancel</button><p class="err"></p></form>`;
 if(tab==='news')editor(dlg.querySelector('form'),row,rows)
 dlg.showModal();$('#cancel').onclick=()=>dlg.close();
 dlg.querySelector('form').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries([...new FormData(e.target)]);NUM.forEach(c=>c in v&&(v[c]=+v[c]));if('refundable'in v)v.refundable=v.refundable==='true';if('visible'in v)v.visible=v.visible==='true';if(tab==='seasons'&&!v.route_id)v.route_id=null;if(tab==='stats')v.value=+v.value||0;if(tab==='news')v.published=v.published==='true';if('active'in v)v.active=v.active==='true';
  const form=e.target,btn=form.querySelector('button:not([type])')
  btn.disabled=true;btn.textContent='Saving…'
  try{
   if(tab==='news'){
    v.publish_at=asLocal(row?.publish_at)===v.publish_at?(row?.publish_at||null):asUTC(v.publish_at)
   }
   if('cabins'in v)v.cabins=JSON.parse(v.cabins)
   const cover=form.querySelector('#cover')
   if(cover?.files[0]){
    v.image_url=await upload(cover.files[0]);form.elements.image_url.value=v.image_url;cover.value=''
   }
   const photos=form.querySelector('#gallery')
   for(const file of photos?.files||[]){
    v.body+='\n!['+file.name.replace(/[^a-z0-9 .-]/gi,'')+']('+await upload(file)+')'
    form.elements.body.value=v.body
   }
   if(photos)photos.value=''
   await save(tab,v,old);dlg.close();notify(tab==='news'?(storyState(v)==='Scheduled'?'Article scheduled':v.published?'Article published':'Draft saved'):'Changes saved');await show()
  }catch(x){dlg.querySelector('.err').textContent=x.message}
  finally{btn.disabled=false;btn.textContent='Save'}
 }}
document.addEventListener('click',async e=>{const b=e.target,d=b.dataset;try{
 if(d.tab){tab=d.tab;page=0;q='';await show()}else if(b.id==='add')edit();else if(d.edit)edit(rows[d.edit]);
 else if(d.del&&!b.dataset.sure){b.dataset.sure=1;b.textContent='Confirm delete'}else if(d.del){await remove(tab,rows[d.del][KEYS[tab]]);notify("Record deleted");await show()}
 else if(b.id==='prev'){page=Math.max(0,page-1);show()}else if(b.id==='next'){page++;show()}else if(b.id==='out'){await db.auth.signOut();location.reload()}}catch(x){alert(x.message)}});
main.addEventListener('change',e=>{if(e.target.id==='q'){q=e.target.value.toLowerCase();page=0;show()}});
async function start(){
 if(!db){if(!local){main.innerHTML='<h1>Admin unavailable</h1><p>Connect Supabase to enable administrator sign-in.</p>';return}$('#mode').textContent='Local preview: changes are not saved and disappear on reload.';return show()}
 const{data}=await db.auth.getSession();
 if(data.session){const{data:ok}=await db.rpc('is_admin');if(ok)return show();await db.auth.signOut()}
 main.innerHTML='<form class="box"><h2>Admin sign in</h2><label>Email<input name="email" type="email" required></label><label>Password<input name="password" type="password" required></label><button>Sign in</button><p class="err"></p></form>';
 main.querySelector('form').onsubmit=async e=>{e.preventDefault();const{error}=await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)));if(error)return main.querySelector('.err').textContent=error.message;const{data:ok}=await db.rpc('is_admin');if(ok)show();else{await db.auth.signOut();main.querySelector('.err').textContent='This account is not an administrator.'}}}
start().catch(x=>main.textContent=x.message);
function notify(message){
 document.getElementById('toast')?.remove();
 const toast=document.createElement('div');
 toast.id='toast';toast.setAttribute('role','status');toast.textContent=message;
 document.body.append(toast);setTimeout(()=>toast.remove(),3000);
}
