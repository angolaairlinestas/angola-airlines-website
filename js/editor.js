import {esc,db} from './data.js'
import {localDate} from './journey.js'
export const slugify=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
export function article(n){
 const content=(n.body||'').split('\n').map(line=>{
  const pic=line.match(/^!\[([^\]]*)\]\((https:\/\/[^\s)]+|blob:[^\s)]+)\)$/)
  if(pic)return `<img loading="lazy" src="${esc(pic[2])}" alt="${esc(pic[1])}">`
  const txt=esc(line).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
  return line.startsWith('## ')?`<h3>${txt.slice(3)}</h3>`:line?`<p>${txt}</p>`:''
 }).join('')
 return `<div class="story"><small>${esc(n.category)} · ${esc(n.date)}</small><h2>${esc(n.title)}</h2><p>${esc(n.subtitle)}</p>${n.author?`<p>By ${esc(n.author)}</p>`:''}${n.image_url?`<img src="${esc(n.image_url)}" alt="${esc(n.image_alt||n.title)}">`:''}${content}</div>`
}
export function editor(form,row,rows){
 const f=form.elements
 const title=f.namedItem('title'),slug=f.namedItem('slug')
 let auto=!row
 const generate=()=>{
  if(!auto)return
  const base=slugify(title.value)||(title.value.trim()?'news-'+localDate():'')
  let val=base,i=2
  while(rows.some(r=>r.slug===val))val=base+'-'+i++
  slug.value=val
 }
 title.required=true
 slug.pattern='[a-z0-9-]+'
 slug.title='Use lowercase letters, numbers or hyphens'
 slug.placeholder='Generated from title'
 title.oninput=generate
 slug.oninput=()=>auto=false
 slug.onblur=()=>{slug.value=slugify(slug.value);if(!slug.value){auto=true;generate()}}
 slug.onchange=slug.onblur
 const old=f.published.closest('label')
 old.outerHTML=`<label class="publish"><input type="checkbox" name="published" aria-label="Enable publishing" value="true" ${row?.published?'checked':''}><span></span></label>`
 f.body.rows=8
 f.body.placeholder='## Heading, **bold** and normal paragraphs'
 f.body.closest('label').insertAdjacentHTML('afterend',`<div class="wide tools"><button type="button" data-format="heading">Heading</button><button type="button" data-format="bold">Bold</button>${db?'<label>More article photos<input id="gallery" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>':''}<button type="button" id="preview">Preview</button></div><div hidden class="wide" id="draft"></div>`)
 form.querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>{
  const a=f.body,txt=a.value.slice(a.selectionStart,a.selectionEnd)||'Text'
  a.setRangeText(b.dataset.format==='bold'?'**'+txt+'**':'\n## '+txt+'\n',a.selectionStart,a.selectionEnd,'end')
  a.focus()
 })
 const view=form.querySelector('#draft'),preview=form.querySelector('#preview')
 const urls=[]
 const release=()=>urls.splice(0).forEach(u=>URL.revokeObjectURL(u))
 form.closest('dialog').addEventListener('close',release,{once:true})
 preview.onclick=()=>{
  release()
  view.hidden=!view.hidden
  preview.textContent=view.hidden?'Preview':'Hide preview'
  if(view.hidden)return
  const n=Object.fromEntries(new FormData(form))
  const url=file=>{const u=URL.createObjectURL(file);urls.push(u);return u}
  const cover=form.querySelector('#cover')?.files[0]
  if(cover)n.image_url=url(cover)
  for(const file of form.querySelector('#gallery')?.files||[])n.body+='\n![]('+url(file)+')'
  view.innerHTML=article(n)
  view.scrollIntoView({block:'nearest'})
 }
}
export async function upload(file){
 const path=crypto.randomUUID()+'-'+file.name.replace(/[^\w.-]/g,'_')
 const {error}=await db.storage.from('photos').upload(path,file)
 if(error)throw error
 return db.storage.from('photos').getPublicUrl(path).data.publicUrl
}
export function dateField(c,v){
 return `<label>${c.replaceAll('_',' ')}<input required type="date" name="${c}" value="${v||localDate()}"></label>`
}
