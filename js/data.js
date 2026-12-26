const C=window.CONFIG,R=document.body.dataset.root||'';
export const db=C.SUPABASE_URL&&window.supabase?window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null;
export const KEYS={airports:'code',routes:'id',aircraft_types:'type',aircraft:'registration',flights:'number',content:'key',messages:'id',news:'slug',extras:'code',seasons:'id',stats:'id',members:'number',admin_log:'id',flight_ops:'id',seat_layouts:'type',fares:'id',currencies:'code',bookings:'ref',booking_passengers:'id'};
const cache={};
export const invalidate=t=>{delete cache[t]};
const fall=t=>!document.body.classList.contains('admin')&&['airports','routes','aircraft_types','flights','content','fares','currencies','seat_layouts','seasons','extras','stats'].includes(t);
export async function list(t){
  if(cache[t])return cache[t];
  if(!db){const r=await fetch(`${R}data/${t}.json`);if(!r.ok)throw Error('Could not load '+t);return cache[t]=await r.json()}
  let all=[];try{
  for(let i=0;;i+=1000){const{data,error}=await db.from(t).select('*').order(KEYS[t]).range(i,i+999);if(error)throw error;all.push(...data);if(data.length<1000)break}
  if(!all.length&&fall(t))throw 0}catch(e){if(!fall(t))throw e;all=await(await fetch(`${R}data/${t}.json`)).json()}
  return cache[t]=all;
}
export async function save(t,row,oldKey){
  if(db){const q=oldKey==null?db.from(t).insert(row):db.from(t).update(row).eq(KEYS[t],oldKey).select();const{data,error}=await q;if(error)throw error;if(oldKey!=null&&!data.length)throw Error('Not saved: no permission or row missing');delete cache[t];return}
  const a=await list(t),k=KEYS[t];
  if(a.some(x=>String(x[k])===String(row[k])&&String(x[k])!==String(oldKey)))throw Error(`${row[k]} already exists`);
  if(oldKey==null)a.unshift(row);else Object.assign(a.find(x=>String(x[k])===String(oldKey)),row);
}
export async function remove(t,key){
  if(db){const{data,error}=await db.from(t).delete().eq(KEYS[t],key).select();if(error)throw error;if(!data.length)throw Error('Not deleted: no permission');delete cache[t];return}
  const a=await list(t);a.splice(a.findIndex(x=>String(x[KEYS[t]])===String(key)),1);
}
export const live=fn=>db&&db.channel('all').on('postgres_changes',{event:'*',schema:'public'},p=>{delete cache[p.table];fn(p.table)}).subscribe();
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
