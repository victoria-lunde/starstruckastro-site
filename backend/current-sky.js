/* Date-specific snapshot: real current transit positions and orb, or no result. */
(()=>{
 const profile=window.StarstruckBirthProfile;
 const space=document.getElementById('dashboard');if(!profile||!space)return;
 const get=s=>document.querySelector(s), make=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n};
 const card=make('article',undefined,'card current-sky'),title=make('h2','Your sky today'),copy=make('p','Create your birth chart to see current transits.','subtle'),output=make('div'),button=make('button','Refresh current sky','outline');
 output.setAttribute('aria-live','polite');button.type='button';button.disabled=true;
 card.append(title,copy,button,output);space.querySelector('.strategy-lab')?.before(card);
 let request,seq=0,loadedFor=null;
 const base=document.querySelector('meta[name="chart-api-base"]')?.content?.replace(/\/$/,'');
 const aspectMeaning={conjunction:'a shared focus to notice',sextile:'a supportive possibility to explore',square:'a tension to reflect on',trine:'a pattern that may feel familiar',opposition:'two perspectives to balance'};
 async function refresh(){
  const p=profile.get();if(!p||!base)return;
  // A new snapshot is an explicit refresh, never persisted with personal data in caches.
  const id=++seq;request?.abort();request=new AbortController();const c=request;
  const timer=setTimeout(()=>c.abort(),15000);button.disabled=true;copy.textContent='Checking current planetary positions…';output.replaceChildren();
  try{
   const r=await fetch(base+'/api/transits',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p.birthInput),signal:c.signal});
   if(!r.ok)throw Error('Current transit service is temporarily unavailable.');
   const sky=await r.json();if(id!==seq||!profile.get())return;
   if(!Array.isArray(sky.aspects)||!sky.as_of||!sky.positions?.Sun)throw Error('The current sky response was incomplete.');
   copy.textContent='Current snapshot · '+new Date(sky.as_of).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})+' · '+sky.zodiac;
   output.append(make('p','A symbolic interpretation of current transit-to-natal aspects within 3°. This is not a forecast of events.','subtle'));
   for(const a of sky.aspects.slice(0,5)){
    const line=make('div',undefined,'element');line.append(make('b',a.transiting+' '+a.aspect+' natal '+a.natal),make('p',a.orb.toFixed(2)+'° orb · Natal '+a.natal+' in '+a.natal_sign+' · '+(aspectMeaning[a.aspect]||'a theme for reflection')+'.'));output.append(line);
   }
   if(!sky.aspects.length)output.append(make('p','No major planet-to-planet natal aspects are within this snapshot’s 3° orb.'));
   for(const warning of sky.warnings||[])output.append(make('p',warning,'notice'));
   loadedFor=p.savedAt;
  }catch(e){if(id===seq)copy.textContent=e.name==='AbortError'?'Current sky request timed out. Retry when ready.':'Current transit service is unavailable. Your natal reflection remains available.'}
  finally{clearTimeout(timer);if(id===seq)button.disabled=!profile.get()}
 }
 function sync(){
  const p=profile.get();seq++;request?.abort();button.disabled=!p;
  if(!p){loadedFor=null;output.replaceChildren();copy.textContent='Create your birth chart to see current transits.';return}
  if(loadedFor!==p.savedAt){output.replaceChildren();copy.textContent='See current planetary positions and their strongest aspects to your natal chart.';loadedFor=null;}
 }
 button.onclick=refresh;addEventListener('starstruck:profile-updated',sync);sync();
})();
