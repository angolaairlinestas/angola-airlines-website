// Runs before paint so a saved colour preference also applies during the intro.
(()=>{
 const media=matchMedia('(prefers-color-scheme: dark)')
 const modes=['system','dark','light']
 const labels={system:'System',dark:'Dark',light:'Light'}
 let mode='system',timer
 try{const saved=localStorage.getItem('aa-theme');if(modes.includes(saved))mode=saved}catch{}
 const apply=()=>{
  const dark=mode==='dark'||mode==='system'&&media.matches
  document.documentElement.dataset.theme=dark?'dark':'light'
  const b=document.getElementById('themeToggle')
  if(!b)return
  const title=labels[mode]+' theme. Switch to '+labels[modes[(modes.indexOf(mode)+1)%3]].toLowerCase()+' theme'
  b.title=title
  b.setAttribute('aria-label',title)
  b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${mode==='system'?'<circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18Z"/>':dark?'<path d="M21 14A9 9 0 0 1 10 3 9 9 0 1 0 21 14Z"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2"/>'}</svg>`
  b.onclick=()=>{
   mode=modes[(modes.indexOf(mode)+1)%3]
   try{localStorage.setItem('aa-theme',mode)}catch{}
   apply()
   const status=document.getElementById('themeStatus')
   if(status){status.textContent=labels[mode]+' theme';status.hidden=false;clearTimeout(timer);timer=setTimeout(()=>status.hidden=true,1700)}
  }
 }
 apply()
 document.addEventListener('DOMContentLoaded',apply)
 media.addEventListener?.('change',apply)
})()
