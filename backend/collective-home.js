/* HOME contains a collective local-noon sky, independent of the private natal profile.
 * Location is requested only by a member's button press and kept in session memory.
 */
(()=>{
 const $=s=>document.querySelector(s),profile=window.StarstruckBirthProfile,home=$('#home');
 if(!profile||!home)return;
 const base=document.querySelector('meta[name="chart-api-base"]')?.content?.replace(/\/$/,'');
 const make=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n};
 const put=(id,value)=>{$('#'+id).textContent=value};
 const deviceZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 const dateKey=zone=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const validZone=zone=>{try{new Intl.DateTimeFormat('en',{timeZone:zone});return Boolean(zone)}catch{return false}};
 const dateText=zone=>new Intl.DateTimeFormat(undefined,{timeZone:zone,weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date());
 const planetIdeas={Sun:'identity and intention',Moon:'feelings and rhythms',Mercury:'communication and choices',Venus:'values and connection',Mars:'action and initiative',Jupiter:'growth and perspective',Saturn:'structure and responsibility',Uranus:'change and independence',Neptune:'imagination and uncertainty',Pluto:'transformation and power'};
 const angleIdeas={conjunction:'Notice where the two themes meet, and choose an intentional response.',trine:'Look for a constructive way to work with familiar strengths.',sextile:'Explore a small opportunity through deliberate action.',square:'Balance competing needs and allow room for a thoughtful next step.',opposition:'Consider both sides and avoid treating tension as certainty.'};
 let account=null,city=null,zone=deviceZone(),sequence=0,lookupSeq=0,locationSeq=0,request=null,lookup=null,timer=null,lastDay=null,loading=false;
 const result=$('#home-city-results'),cityInput=$('#home-city-search'),zoneInput=$('#home-timezone');
 const options=$('#home-timezones');
 try{for(const name of Intl.supportedValuesOf('timeZone')){const opt=make('option');opt.value=name;options.append(opt)}}catch{}
 function context(){
  put('home-local-date',dateText(zone).toUpperCase());
  put('home-local-zone','Your collective daily astrology · '+zone);
  put('home-reference-status',city?'Current reference city: '+city.label+' · '+zone:'No current city selected. Using '+zone+' for a noon reference without houses.');
  put('collective-reference',(city?city.label:'Time-zone only; no houses')+' · 12:00 PM local · '+zone+' · Tropical');
  zoneInput.value=zone;
 }
 function clearOutput(){
  $('#collective-wheel').replaceChildren();$('#collective-placements').replaceChildren();$('#collective-aspects').replaceChildren();
  put('collective-title','Look up. Then look within.');
  put('collective-message','A moment to reflect on what matters today. A calculated cosmic message appears when the daily sky is available.');
  put('collective-message-context','General reflection · no calculated transit guidance yet.');
 }
 function showPersonal(){
  const p=profile.get();
  put('home-personal-title',p?'Your birth chart is ready.':'Make it yours.');
  put('home-personal-text',p?'Explore your saved chart or open MY SPACE to see personal transit reflections.':'Create your private birth chart once to personalize your readings.');
 }
 function renderSky(data){
  const strongest=data.aspects[0],sun=data.bodies.Sun,moon=data.bodies.Moon;
  if(strongest){
   put('collective-title',strongest.a+' '+strongest.aspect+' '+strongest.b+'.');
   put('collective-message','Today’s local-noon sky connects '+planetIdeas[strongest.a]+' with '+planetIdeas[strongest.b]+'. '+angleIdeas[strongest.aspect]);
   put('collective-message-context',strongest.orb.toFixed(2)+'° orb · collective sky-to-sky contact at the noon reference.');
  }else{
   put('collective-title','A moment in the sky.');
   put('collective-message','The Sun is in '+sun.sign+' and the Moon is in '+moon.sign+' at the noon reference. Use these symbolic placements as a prompt to reflect on intention and emotional needs.');
   put('collective-message-context','No major planetary contacts within the 3° selection rule at this reference time.');
  }
  put('collective-reference',(city?city.label:'No reference city')+' · '+data.local_date+' · 12:00 PM local · '+data.timezone+' · '+(data.house_system||'No houses'));
  put('collective-chart-status',(data.house_system?'Tropical · Whole Sign':'Tropical · planetary positions only')+' · '+data.reference_utc+' UTC reference');
  const chart=$('#collective-wheel');chart.replaceChildren(window.StarstruckChartView.wheel(data));
  const table=make('table',undefined,'placement-table'),head=make('thead'),row=make('tr');
  for(const t of ['Planet','Position',data.house_system?'House':'Motion'])row.append(make('th',t));head.append(row);table.append(head);
  const body=make('tbody');
  for(const [name,p] of Object.entries(data.bodies)){
   const tr=make('tr');tr.append(make('td',name),make('td',p.sign+' '+p.degree.toFixed(2)+'°'+(p.retrograde?' Rx':'')),make('td',data.house_system?(p.house||'—'):(p.retrograde?'Rx':'Direct')));body.append(tr);
  }
  table.append(body);$('#collective-placements').append(table);
  if(data.angles?.rising)$('#collective-placements').append(make('p','Rising: '+data.angles.rising.sign+' '+data.angles.rising.degree.toFixed(2)+'°','subtle'));
  for(const warning of data.warnings||[])$('#collective-placements').append(make('p',warning,'subtle'));
  if(data.aspects.length)for(const a of data.aspects.slice(0,8)){
   const item=make('article',undefined,'element collective-aspect');item.append(make('h3',a.a+' '+a.aspect+' '+a.b),make('p',a.orb.toFixed(2)+'° orb · '+(angleIdeas[a.aspect]||'Symbolic planetary contact.')));$('#collective-aspects').append(item);
  }
  else $('#collective-aspects').append(make('p','No selected major planetary aspect is within 3° at local noon.','subtle'));
 }
 async function loadSky(){
  if(!account||!profile.isReady()||!base)return;
  const id=++sequence,user=account;request?.abort();request=new AbortController();const c=request;loading=true;
  $('#collective-refresh').disabled=true;clearOutput();context();put('collective-chart-status','Calculating the sky for your local-noon reference…');
  const payload={timezone:zone};if(city){payload.latitude=city.latitude;payload.longitude=city.longitude}
  lastDay=dateKey(zone);
  const deadline=setTimeout(()=>c.abort(),18000);
  try{
   const response=await fetch(base+'/api/collective',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',signal:c.signal});
   if(!response.ok)throw Error('Daily sky service unavailable.');
   const data=await response.json();if(id!==sequence||user!==account)return;
   if(data.zodiac!=='tropical'||data.timezone!==zone||!data.bodies?.Sun||!data.bodies?.Moon||!Array.isArray(data.aspects)||!Array.isArray(data.cusps)||!data.reference_utc)throw Error('Incomplete sky calculation.');
   renderSky(data);
  }catch{if(id===sequence&&user===account){clearOutput();put('collective-chart-status','Current sky calculation is unavailable. Retry when the astrology service reconnects. No planetary positions are guessed.')}}
  finally{clearTimeout(deadline);if(id===sequence&&user===account){loading=false;$('#collective-refresh').disabled=false}}
 }
 function choose(place,feedback){
  if(!account||!place?.label||!validZone(place.timezone)||!Number.isFinite(place.latitude)||!Number.isFinite(place.longitude))return;
  locationSeq++;lookupSeq++;lookup?.abort();result.replaceChildren();cityInput.setAttribute('aria-expanded','false');
  city=place;zone=place.timezone;cityInput.value=place.label;put('home-location-feedback',feedback||'Current reference city selected.');$('#home-use-location').disabled=false;context();loadSky();
 }
 function clearCity(useZone,feedback){
  locationSeq++;lookupSeq++;lookup?.abort();city=null;cityInput.value='';result.replaceChildren();cityInput.setAttribute('aria-expanded','false');
  zone=validZone(useZone)?useZone:deviceZone();$('#home-use-location').disabled=false;put('home-location-feedback',feedback||'Current city cleared. No location is retained by Starstruck.');context();loadSky();
 }
 cityInput.addEventListener('input',()=>{
  clearTimeout(timer);lookup?.abort();const id=++lookupSeq,q=cityInput.value.trim();
  result.replaceChildren();cityInput.setAttribute('aria-expanded','false');
  if(!account||q.length<3)return;
  timer=setTimeout(async()=>{
   lookup=new AbortController();const c=lookup;const deadline=setTimeout(()=>c.abort(),9000);
   put('home-location-feedback','Searching for current cities…');
   try{
    const r=await fetch(base+'/api/locations?q='+encodeURIComponent(q),{signal:c.signal,cache:'no-store'}),data=await r.json();if(id!==lookupSeq)return;
    if(!r.ok)throw Error();
    for(const place of data.results||[]){const b=make('button',place.label,'outline city-option');b.type='button';b.onclick=()=>choose(place);result.append(b)}
    cityInput.setAttribute('aria-expanded',String(!!result.children.length));
    put('home-location-feedback',result.children.length?'Select your current city.':'No matching city. Try another search or use time-zone only.');
   }catch{if(id===lookupSeq)put('home-location-feedback','City lookup unavailable. Enter a time zone instead.')}
   finally{clearTimeout(deadline)}
  },300);
 });
 $('#home-use-location').onclick=()=>{
  if(!account)return;
  if(!navigator.geolocation){put('home-location-feedback','Location services unavailable. Select a city or time zone manually.');$('#home-location-options').open=true;return}
  const id=++locationSeq,user=account;$('#home-use-location').disabled=true;put('home-location-feedback','Waiting for your location permission…');
  const fail=text=>{if(id!==locationSeq||user!==account)return;$('#home-use-location').disabled=false;put('home-location-feedback',text);$('#home-location-options').open=true};
  navigator.geolocation.getCurrentPosition(async pos=>{
   if(id!==locationSeq||user!==account)return;
   try{
    const lat=Math.round(pos.coords.latitude*100)/100,lon=Math.round(pos.coords.longitude*100)/100;
    const response=await fetch(base+'/api/location-context',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({latitude:lat,longitude:lon}),cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error();
    const data=await response.json();if(id!==locationSeq||user!==account)return;
    if(!data.label||!validZone(data.timezone))throw Error();choose(data,'Approximate current location selected for this session. Use CLEAR CURRENT LOCATION or browser permission settings to withdraw.');
   }catch{fail('Could not identify your current city. Select your city or time zone manually.')}
  },()=>fail('Location denied or unavailable. Select a city or time zone manually.'),{enableHighAccuracy:false,maximumAge:0,timeout:10000});
 };
 $('#home-zone-only').onclick=()=>{const selected=zoneInput.value.trim();if(!validZone(selected)){put('home-location-feedback','Enter a valid time zone, for example America/Chicago.');return}clearCity(selected,'Using time-zone only. Houses are omitted.')};
 $('#home-clear-location').onclick=()=>clearCity(deviceZone());
 $('#collective-refresh').onclick=loadSky;
 function sync(){
  showPersonal();
  const next=profile.isReady()?profile.getAccountId():null;
  if(next===account)return;
  account=next;sequence++;locationSeq++;lookupSeq++;request?.abort();lookup?.abort();clearTimeout(timer);
  city=null;zone=deviceZone();lastDay=null;loading=false;cityInput.value='';result.replaceChildren();cityInput.setAttribute('aria-expanded','false');
  $('#home-use-location').disabled=false;$('#home-location-options').open=false;put('home-location-feedback','');clearOutput();context();
  if(account)loadSky();
 }
 addEventListener('starstruck:profile-updated',sync);
 addEventListener('hashchange',()=>{if(location.hash==='#home'&&account&&!loading&&dateKey(zone)!==lastDay)loadSky()});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&account&&!loading&&dateKey(zone)!==lastDay)loadSky()});
 setInterval(()=>{if(account&&document.visibilityState==='visible'&&!loading&&dateKey(zone)!==lastDay)loadSky()},60000);
 context();showPersonal();sync();
})();
