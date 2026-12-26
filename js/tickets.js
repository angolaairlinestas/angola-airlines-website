// Local print and PDF export. No upload, popup, external PDF service or print-to-save requirement.
export function drawTicket({ref,segment:s,cabin,fare,passengers,total,status,pass,page,pages}){
 const paper=document.createElement('canvas')
 paper.width=1680;paper.height=1080
 const ctx=paper.getContext('2d')
 ctx.scale(2,2)
 const ink='#191a25',red='#b31128',muted='#646575'
 function rect(x,y,w,h,colour){ctx.fillStyle=colour;ctx.fillRect(x,y,w,h)}
 function text(str,x,y,size=16,bold=true,color=ink,width=720){
  ctx.fillStyle=color
  ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif'
  ctx.fillText(String(str??''),x,y,width)
 }
 const field=(key,value,x,y,w=160)=>{
  text(key.toUpperCase(),x,y,12,true,muted,w)
  text(value||'—',x,y+27,20,true,ink,w)
 }
 rect(0,0,840,540,'white')
 rect(0,0,840,7,red)
 const logo=document.querySelector('img[src="assets/logo.png"]')
 if(logo?.complete&&logo.naturalWidth)ctx.drawImage(logo,36,29,226,37)
 else text('ANGOLA AIRLINES',36,57,24,true,red)
 text(pass?'BOARDING PASS':'E-TICKET',534,55,18,true,ink,210)
 text(page+'/'+pages,755,55,14,true,muted,62)
 rect(34,89,772,145,ink)
 text(s.origin,63,159,54,true,'white')
 text(s.destination,640,159,54,true,'white')
 text(s.dep,65,204,24,true,'white')
 text(s.arr+(s.day_offset?' ('+(s.day_offset>0?'+':'')+s.day_offset+'d)':''),643,204,24,true,'white',150)
 rect(230,158,374,1,'#a8a7af')
 rect(390,148,55,21,ink)
 ctx.beginPath()
 for(const [x,y] of [[398,156],[410,156],[401,139],[407,139],[422,156],[437,157],[441,159],[437,161],[422,162],[407,179],[401,179],[410,162],[398,162],[393,167],[390,167],[393,159],[390,151],[393,151]])ctx.lineTo(x,y)
 ctx.fillStyle='#ffd18e';ctx.fill()
 ctx.textAlign='center'
 text(s.number,417,127,18,true,'white')
 text(s.date,417,207,16,false,'white')
 ctx.textAlign='left'
 field('Booking ref',ref,40,268)
 field('Cabin',cabin,224,268,194)
 field(pass?'Seat':'Fare',pass?.seat||fare,446,268,160)
 field(pass?'Gate':'Booking total',pass?s.gate||'TBA':total,631,268,166)
 rect(38,318,763,1,'#d5d6da')
 text(pass?'PASSENGER':'TRAVELLERS',40,348,12,true,muted)
 passengers.forEach((name,i)=>text(name,40,377+26*i,18,true,ink,pass?530:745))
 if(pass){
  field('Boarding',pass.boarding,40,415)
  field('Group',pass.group,222,415)
  field('Ticket',pass.ticket,354,415,224)
  if(pass.qr&&pass.qr.width){
   ctx.imageSmoothingEnabled=false
   ctx.drawImage(pass.qr,649,338,126,126)
  }else text('QR unavailable',635,410,15,true,muted)
 }else{
  text(status,40,467,16,true,red,310)
  text(s.aircraft||'Times shown are local',420,467,15,false,muted,365)
 }
 rect(0,489,840,51,'#f0f0f3')
 text('THE AIRLINE SIMULATOR    /    FICTIONAL ONLY    /    NOT VALID FOR TRAVEL',40,521,13,true,muted)
 return paper
}
export function sheets(data){
 const group=data.pass?1:3,items=[]
 for(const segment of data.segments){
  for(let i=0;i<data.passengers.length;i+=group){
   items.push({...data,segment,passengers:data.passengers.slice(i,i+group)})
  }
 }
 return items
}
// Each sheet is a full-resolution JPEG on a landscape page. Offsets count bytes.
export function pdf(papers){
 if(!papers.length)throw Error('There are no tickets to save.')
 const parts=[],offsets=[0],enc=new TextEncoder()
 let size=0
 const put=value=>{const bytes=typeof value==='string'?enc.encode(value):value;parts.push(bytes);size+=bytes.length}
 const obj=(n,content)=>{offsets[n]=size;put(`${n} 0 obj\n${content}\nendobj\n`)}
 put('%PDF-1.4\n')
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
 obj(2,`<< /Type /Pages /Count ${papers.length} /Kids [${papers.map((_,i)=>(3+3*i)+' 0 R').join(' ')}] >>`)
 papers.forEach((paper,i)=>{
  const n=3+3*i
  const jpeg=Uint8Array.from(atob(paper.toDataURL('image/jpeg',.96).split(',')[1]),c=>c.charCodeAt(0))
  obj(n,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 700 450] /Resources << /XObject << /Ticket ${n+2} 0 R >> >> /Contents ${n+1} 0 R >>`)
  const stream='q 700 0 0 450 0 0 cm /Ticket Do Q\n'
  obj(n+1,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`)
  offsets[n+2]=size
  put(`${n+2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${paper.width} /Height ${paper.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`)
  put(jpeg);put('\nendstream\nendobj\n')
 })
 const start=size
 put(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`)
 for(const x of offsets.slice(1))put(String(x).padStart(10,'0')+' 00000 n \n')
 put(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)
 return new Blob(parts,{type:'application/pdf'})
}
export const controls=`<div class="ticketActions"><button type="button" data-output="download">Save PDF ↓</button><button type="button" data-output="print">Print</button><span role="status"></span></div>`
export function wire(container,ref,kind,getSheets){
 const actions=container.querySelector('.ticketActions')
 if(!actions)return
 const message=actions.querySelector('[role=status]')
 actions.onclick=e=>{
  const mode=e.target.dataset.output
  if(!mode)return
  e.stopPropagation()
  message.textContent=''
  try{
   const items=getSheets()
   if(!items.length)throw Error('No tickets available.')
   const pages=items.map((item,i)=>drawTicket({...item,page:i+1,pages:items.length}))
   if(mode==='download'){
    const url=URL.createObjectURL(pdf(pages)),link=document.createElement('a')
    link.download=`Angola-${kind}-${ref}.pdf`;link.href=url
    link.textContent='Open PDF';link.target='_blank';link.rel='noopener'
    message.append(link)
    link.click()
    link.removeAttribute('download')
    setTimeout(()=>{URL.revokeObjectURL(url);link.remove()},180000)
   }else{
    document.getElementById('ticketPrint')?.remove()
    const area=document.createElement('div')
    area.id='ticketPrint';area.append(...pages);document.body.append(area)
    window.addEventListener('afterprint',()=>area.remove(),{once:true})
    message.textContent='If no printer opens, use Save PDF.'
    window.print()
   }
  }catch(error){message.textContent='Export failed. '+error.message}
 }
}
