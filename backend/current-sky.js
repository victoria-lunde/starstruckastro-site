/* Single account-scoped, timestamped transit snapshot shared by all reading views. */
(()=>{
 const profile=window.StarstruckBirthProfile,space=document.getElementById('transit-reading');
 if(!profile||!space)return;
 const make=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n};
 const card=make('article',undefined,'card current-sky'),title=make('h2','Your sky today'),copy=make('p','Create your birth chart to see current transits.','subtle'),output=make('div'),button=make('button','Refresh current sky','outline');
 output.setAttribute('aria-live','polite');button.type='button';button.disabled=true;
 card.append(title,copy,button,output);space.append(card);
 let request,seq=0,key=null,lastAttempt=0,snapshot=null,state='empty';
 const base=document.querySelector('meta[name="chart-api-base"]')?.content?.replace(/\/$/,'');
 const aspectMeaning={conjunction:'a shared focus to notice',sextile:'a supportive possibility to explore',square:'a tension to reflect on',trine:'a pattern that may feel familiar',opposition:'two perspectives to balance'};
 const validAspect=a=>a&&typeof a.transiting==='string'&&typeof a.natal==='string'&&a.aspect in aspectMeaning&&Number.isFinite(a.orb)&&a.orb>=0&&a.orb<=3;
 const formatTime=value=>new Date(value).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
 function publish(){window.dispatchEvent(new CustomEvent('starstruck:sky-updated'))}
 function draw(){
  button.disabled=!profile.get()||state==='loading';output.replaceChildren();
  if(state==='empty')copy.textContent='Create your birth chart to see current transits.';
  else if(state==='loading')copy.textContent='Calculating current planetary positions for your chart…';
  else if(state==='unavailable')copy.textContent='Current transit service is unavailable. Your saved natal reflection is still available.';
  else if(state==='ready'&&snapshot){
   copy.textContent='Current snapshot · '+formatTime(snapshot.as_of)+' · '+snapshot.zodiac;
   output.append(make('p','Major planetary contacts within 3°. These are astrological interpretations, not guaranteed outcomes.','subtle'));
   for(const a of snapshot.aspects.slice(0,12)){
    const line=make('div',undefined,'element');
    line.append(make('b',a.transiting+' '+a.aspect+' natal '+a.natal),make('p',a.orb.toFixed(2)+'° orb'+(a.phase?' · '+a.phase:'')+' · '+(a.natal_sign?'Natal '+a.natal+' in '+a.natal_sign+' · ':'')+aspectMeaning[a.aspect]+'.'));
    if(Number.isFinite(a.transit_degree)&&Number.isFinite(a.natal_degree))line.append(make('p',a.transiting+' '+a.transit_degree.toFixed(2)+'° '+a.transit_sign+' · natal '+a.natal+' '+a.natal_degree.toFixed(2)+'° '+a.natal_sign+(a.transit_house?' · transit in house '+a.transit_house:''),'transit-degree'));
    output.append(line);
   }
   if(!snapshot.aspects.length)output.append(make('p','No major planet-to-planet natal aspects are within this snapshot’s 3° orb.'));
   for(const warning of snapshot.warnings||[])output.append(make('p',warning,'notice'));
   const planets=make('details');planets.append(make('summary','Current planetary positions'));
   for(const [name,p] of Object.entries(snapshot.positions))if(Number.isFinite(p.degree))planets.append(make('p',name+' · '+p.sign+' '+p.degree.toFixed(2)+'°'+(p.retrograde?' Rx':'')+(p.house?' · house '+p.house:'')));
   output.append(planets);
  }
  publish();
 }
 const currentKey=()=>{const p=profile.get();return p?profile.getAccountId()+':'+p.savedAt:null};
 async function refresh(){
  const p=profile.get(),accountKey=currentKey();if(!p||!accountKey||!base||state==='loading')return;
  const id=++seq;request?.abort();request=new AbortController();const c=request;
  const timer=setTimeout(()=>c.abort(),18000);lastAttempt=Date.now();snapshot=null;state='loading';draw();
  try{
   // Birth details are necessary for the astronomical calculation; names, account IDs and preferences never leave the browser in this request.
   const r=await fetch(base+'/api/transits',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p.birthInput),signal:c.signal,cache:'no-store'});
   if(!r.ok)throw Error('Current transit service is unavailable.');
   const sky=await r.json();if(id!==seq||currentKey()!==accountKey)return;
   if(!Array.isArray(sky.aspects)||!Number.isFinite(Date.parse(sky.as_of))||!sky.positions?.Sun||sky.zodiac!==p.chart.zodiac)throw Error('Incomplete current sky.');
   snapshot={...sky,aspects:sky.aspects.filter(validAspect).filter(a=>!p.chart.unknown_time||a.natal!=='Moon').sort((a,b)=>a.orb-b.orb)};
   state='ready';draw();
  }catch(e){if(id===seq&&currentKey()===accountKey){snapshot=null;state='unavailable';draw()}}
  finally{clearTimeout(timer)}
 }
 function sync(){
  const next=currentKey();
  if(next===key)return;
  key=next;seq++;request?.abort();snapshot=null;lastAttempt=0;state='empty';draw();
  if(next)refresh();
 }
 function refreshIfStale(){
  if(document.visibilityState!=='visible'||!currentKey()||state==='loading')return;
  const interval=state==='unavailable'?5*60*1000:30*60*1000;
  if(Date.now()-lastAttempt>interval)refresh();
 }
 window.StarstruckCurrentSky=Object.freeze({get:()=>({state,snapshot:snapshot?JSON.parse(JSON.stringify(snapshot)):null}),refresh});
 button.onclick=refresh;addEventListener('starstruck:profile-updated',sync);
 document.addEventListener('visibilitychange',refreshIfStale);setInterval(refreshIfStale,60000);sync();
})();
