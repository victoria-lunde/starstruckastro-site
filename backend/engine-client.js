/* Birth chart UI. Only a configured, reachable API may generate placements. */
(()=>{
 const form=document.getElementById('birth-form');
 if(!form)return;
 const $=s=>form.querySelector(s),city=$('[name=location]'),list=document.createElement('div');
 const profile=window.StarstruckBirthProfile;
 const raw=document.querySelector('meta[name="chart-api-base"]')?.content?.trim() || '';
 let base='';
 try{
  const url=new URL(raw);
  if(url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))base=url.origin;
 }catch{}
 const btn=$('button[type=submit]'),notice=$('.notice'),status=$('#saved-profile');
 const today=new Date();$('[name=date]').max=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 const points=$('#point-options');
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 
 const cityMessage=el('p','Choose the matching city and country.','subtle');cityMessage.setAttribute('role','status');
 city.autocomplete='off';city.setAttribute('aria-expanded','false');city.setAttribute('aria-controls','city-suggestions');
 list.id='city-suggestions';city.after(list,cityMessage);
 const foldLabel=el('label','If clocks repeated this birth time'),fold=el('select');foldLabel.hidden=true;
 for(const [value,label] of [['','Select occurrence'],['0','First occurrence'],['1','Second occurrence']]){const o=el('option',label);o.value=value;fold.append(o)}
 foldLabel.append(fold);cityMessage.after(foldLabel);
 const attribution=el('p','City lookup: Geoapify | © OpenStreetMap contributors','subtle');foldLabel.after(attribution);
 const result=el('section',undefined,'chart-result');result.setAttribute('aria-live','polite');form.after(result);
 let selected=null,lookupController,timer,seq=0,chartController,chartSeq=0,engineReady=false,restoring=false;
 const say=(text,error=false)=>{status.textContent=text;status.classList.toggle('chart-error',error);status.setAttribute('role',error?'alert':'status')};
 const setBusy=busy=>{btn.disabled=busy||!engineReady;btn.textContent=busy?'Calculating…':'Calculate my chart →';btn.setAttribute('aria-busy',String(busy))};
 const setEngine=(ready,text)=>{engineReady=ready;notice.textContent=text;setBusy(false)};
 const signs=['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'],symbols={Sun:'☉',Moon:'☽',Mercury:'☿',Venus:'♀',Mars:'♂',Jupiter:'♃',Saturn:'♄',Uranus:'♅',Neptune:'♆',Pluto:'♇'};
 const meanings={Sun:'Identity, vitality and creative expression.',Moon:'Emotional needs, habits and comfort.',Mercury:'Communication and learning.',Venus:'Affection, values and connection.',Mars:'Initiative, drive and action.',Jupiter:'Growth, learning and meaning.',Saturn:'Boundaries, responsibility and commitments.',Uranus:'Independence and experimentation.',Neptune:'Imagination and ideals.',Pluto:'Transformation and power.',Rising:'The zodiac degree rising at birth.',Midheaven:'The meridian angle associated with public life.',Chiron:'A symbolic lens on vulnerability and care.',Algol:'A fixed star; this placement does not predict harm.'};
 const signsMeaning={Aries:'initiative and independence',Taurus:'steadiness and tangible values',Gemini:'curiosity and communication',Cancer:'care and emotional security',Leo:'creativity and self-expression',Virgo:'discernment and practical improvements',Libra:'balance and partnership',Scorpio:'depth and transformation',Sagittarius:'exploration and meaning',Capricorn:'discipline and long-term goals',Aquarius:'innovation and community',Pisces:'imagination and sensitivity'};
 function renderWheel(chart){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 320 320');svg.setAttribute('role','img');svg.setAttribute('aria-label',chart.reference_kind==='daily_noon'?'Collective zodiac wheel'+(chart.cusps?.length===12?' with Whole Sign houses':', no houses'):chart.unknown_time?'Zodiac placement wheel, no birth houses':'Natal zodiac wheel with Whole Sign houses');
  function add(tag,attrs,text){const x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));if(text)x.textContent=text;svg.append(x);return x}
  const first=chart.cusps?.[0]?.longitude||0,hasHouses=chart.cusps?.length===12;
  const pt=(lon,r)=>{const a=(180-(lon-first))*Math.PI/180;return [160+r*Math.cos(a),160-r*Math.sin(a)]};
  for(const r of [145,120,96,61])add('circle',{cx:160,cy:160,r,fill:'none',stroke:'#a36bb6','stroke-opacity':.6});
  for(let i=0;i<12;i++){
   const lon=i*30, [x1,y1]=pt(lon,61),[x2,y2]=pt(lon,145),[x3,y3]=pt(lon+15,133);
   add('line',{x1,y1,x2,y2,stroke:'#ad7fbd','stroke-opacity':.5});
   add('text',{x:x3,y:y3+5,fill:'#f5a8e0','font-size':15,'text-anchor':'middle'},signs[i]);
   if(hasHouses){const [x,y]=pt(first+i*30+15,108);add('text',{x,y:y+3,fill:'#bca8d1','font-size':10,'text-anchor':'middle'},String(i+1))}
  }
  const visible=Object.entries(chart.bodies).filter(([n])=>n in symbols).sort((a,b)=>a[1].longitude-b[1].longitude);
  const occupied=[];
  for(const [name,value] of visible){
   const [x,y]=pt(value.longitude,95);
   const lane=occupied.filter(v=>Math.abs((v-value.longitude+540)%360-180)<15).length%3;occupied.push(value.longitude);
   const [tx,ty]=pt(value.longitude,87-lane*15);
   add('line',{x1:x,y1:y,x2:tx,y2:ty,stroke:'#f7a4e4','stroke-opacity':.7});
   add('circle',{cx:x,cy:y,r:2,fill:'#ffc0ee'});
   add('text',{x:tx,y:ty+4,fill:'#fff0fc','font-size':13,'text-anchor':'middle'},symbols[name]);
  }
  if(chart.angles?.rising){const [x,y]=pt(chart.angles.rising.longitude,145);add('circle',{cx:x,cy:y,r:4,fill:'#fba8e6'})}
  add('text',{x:160,y:153,fill:'#e7b3ee','font-size':12,'text-anchor':'middle'},chart.reference_kind==='daily_noon'?'LOCAL NOON':chart.unknown_time?'NOON REFERENCE':'WHOLE SIGN');
  add('text',{x:160,y:169,fill:'#bca8d1','font-size':9,'text-anchor':'middle'},!hasHouses?'NO HOUSES':chart.reference_kind==='daily_noon'?'WHOLE SIGN':'NATAL CHART');
  return svg;
 }
 window.StarstruckChartView=Object.freeze({wheel:renderWheel});
 function renderChart(chart){
  result.replaceChildren();result.className='card chart-result';
  result.append(el('h2','Your birth chart'));
  const toSpace=el('button','OPEN MY SPACE','primary');toSpace.type='button';toSpace.onclick=()=>{location.hash='dashboard'};result.append(toSpace);
  result.append(el('p',chart.engine+' · '+chart.zodiac+(chart.ayanamsha?' · '+chart.ayanamsha:'')+' · '+(chart.house_system||'Noon reference; no houses'),'subtle'));
  const top=el('div',undefined,'chart-overview'),wheel=el('div',undefined,'chart-wheel');wheel.append(renderWheel(chart));top.append(wheel);
  const big=el('div',undefined,'big-three');
  for(const [name,p] of [['Sun',chart.bodies.Sun],['Moon',chart.bodies.Moon],['Rising',chart.angles?.rising]]){
   const box=el('div',undefined,'element');box.append(el('b',name),el('h3',p?p.sign:'Unknown birth time'),el('p',p?(name==='Moon'&&chart.unknown_time?'Reference at local noon':p.degree.toFixed(2)+'°'):'No Rising assigned','subtle'));big.append(box);
  }
  top.append(big);result.append(top,el('h3','Explore your placements'));
  const table=el('table',undefined,'placement-table'),head=el('thead'),hr=el('tr');
  ['Body / point','Zodiac degree','House'].forEach(t=>hr.append(el('th',t)));head.append(hr);table.append(head);
  const body=el('tbody'),detail=el('div',undefined,'chart-detail notice');detail.append(el('p','Select a placement for a personal reflection.'));detail.tabIndex=-1;
  const rows={...chart.bodies};if(chart.angles){rows.Rising=chart.angles.rising;rows.Midheaven=chart.angles.midheaven}
  for(const [name,p] of Object.entries(rows)){
   const row=el('tr'),cell=el('td'),b=el('button',name,'outline');b.type='button';
   b.onclick=()=>{detail.replaceChildren(el('h3',name+' in '+p.sign),el('p',(meanings[name]||'An optional astrological point.')+' Through the symbolic lens of '+p.sign+', reflect on '+signsMeaning[p.sign]+'.'),el('p',p.house?'House '+p.house+' · '+p.degree.toFixed(2)+'°':p.degree.toFixed(2)+'°'+(chart.unknown_time?' · houses unavailable':'')),el('p',p.retrograde?'Retrograde at birth.':'Astrology is for personal reflection, not guaranteed outcomes.','subtle'));detail.focus({preventScroll:true})};
   cell.append(b);row.append(cell,el('td',p.sign+' '+p.degree.toFixed(2)+'°'+(p.retrograde?' Rx':'')),el('td',p.house||'—'));body.append(row);
  }
  table.append(body);result.append(table,detail);
  if(chart.moon_day_range)result.append(el('p','Moon across birth day: '+chart.moon_day_range.map(x=>x.sign+' '+x.degree.toFixed(2)+'°').join(' → '),'notice'));
  for(const line of [...(chart.warnings||[]),...(chart.unavailable||[]).map(x=>x.name+': '+x.reason)])result.append(el('p',line,'notice'));
  if(chart.aspects?.length){const aspects=el('details');aspects.append(el('summary','Major natal aspects ('+chart.aspects.length+')'));for(const a of chart.aspects)aspects.append(el('p',a.a+' '+a.aspect+' '+a.b+' · orb '+a.orb.toFixed(2)+'°'));result.append(aspects)}
 }
 function invalidate(){
  if(restoring)return;
  chartSeq++;chartController?.abort();setBusy(false);
  if(profile.get())say('Editing birth details. Your existing saved chart remains active until a new chart is calculated and saved.');
  result.replaceChildren();result.className='chart-result';
 }
 function restore(){
  const p=profile.get();
  if(!p){restoring=true;selected=null;form.reset();$('#unknown').dispatchEvent(new Event('change'));foldLabel.hidden=true;fold.value='';cityMessage.textContent='Choose the matching city and country.';window.dispatchEvent(new Event('starstruck:points-restored'));restoring=false;result.replaceChildren();result.className='chart-result';say('');return;}
  restoring=true;
  selected=p.place;city.value=p.place.label;
  for(const [name,value] of Object.entries({name:p.nickname,date:p.birthInput.date,time:p.birthInput.time,tradition:'tropical'}))if(value!==null&&value!==undefined)$('[name="'+name+'"]').value=value;
  $('#unknown').checked=p.birthInput.unknown_time;$('#unknown').dispatchEvent(new Event('change'));
  foldLabel.hidden=p.birthInput.fold===undefined;fold.value=p.birthInput.fold===undefined?'':String(p.birthInput.fold);
  form.querySelectorAll('[name=points]').forEach(x=>x.checked=(p.birthInput.points||[]).includes(x.value));window.dispatchEvent(new Event('starstruck:points-restored'));
  $('[name=consent]').checked=true;cityMessage.textContent='Selected '+selected.label+' · '+selected.timezone;
  renderChart(p.chart);say(p.chart.zodiac==='sidereal'?'Your previously saved sidereal chart remains available. Calculate again to switch to the Tropical Whole Sign standard.':'Your saved chart is active in your account.');restoring=false;
 }
 async function check(){
  if(!base){setEngine(false,'Chart calculation is awaiting the verified production API. You can still explore general guidance; no positions are guessed.');return;}
  try{const r=await fetch(base+'/health',{signal:AbortSignal.timeout(8000)}),data=await r.json();
   if(!r.ok||!data.enabled||!data.locations_configured)throw Error();
   setEngine(true,'Chart calculations use the configured Swiss Ephemeris service. Your name is never sent to the calculation API.');
  }catch{setEngine(false,'Calculation service is temporarily unavailable. Your saved chart remains available after sign-in. Please retry.');}
 }
 const retry=el('button','Retry engine connection','outline');retry.type='button';retry.onclick=check;notice.after(retry);retry.hidden=!base;
 function closeList(){list.replaceChildren();city.setAttribute('aria-expanded','false')}
 city.addEventListener('input',()=>{
  selected=null;closeList();clearTimeout(timer);lookupController?.abort();const id=++seq,q=city.value.trim();
  if(q.length<3){cityMessage.textContent='Type at least three letters.';return}
  if(!engineReady){cityMessage.textContent='City lookup is unavailable until the chart service connects.';return}
  timer=setTimeout(async()=>{
   lookupController=new AbortController();cityMessage.textContent='Searching cities…';
   const activeLookup=lookupController;const timeout=setTimeout(()=>activeLookup.abort(),9000);
   try{
    const r=await fetch(base+'/api/locations?q='+encodeURIComponent(q),{signal:activeLookup.signal}),data=await r.json();
    if(id!==seq)return;if(!r.ok)throw Error(data.error||'Location search failed.');
    closeList();for(const place of data.results||[]){if(!place.label||!place.timezone||!Number.isFinite(place.latitude)||!Number.isFinite(place.longitude))continue;
     const b=el('button',place.label,'outline city-option');b.type='button';b.onclick=()=>{selected=place;city.value=place.label;closeList();cityMessage.textContent='Selected '+place.label+' · '+place.timezone};list.append(b);
    }
    city.setAttribute('aria-expanded',String(!!list.children.length));cityMessage.textContent=list.children.length?'Select the correct city.':'No matching city found. Try another spelling.';
   }catch(e){if(id===seq)cityMessage.textContent=e.name==='AbortError'?'City search timed out. Try again.':e.message}finally{clearTimeout(timeout)}
  },300);
 });
 city.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&list.firstElementChild){e.preventDefault();list.firstElementChild.focus()}if(e.key==='Escape')closeList()});
 list.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const dir=e.key==='ArrowDown'?'nextElementSibling':'previousElementSibling';(document.activeElement[dir]||city).focus()}if(e.key==='Escape'){closeList();city.focus()}});
 form.addEventListener('input',e=>{if(!e.target.closest('[data-point-filter]')&&e.target.name!=='consent')invalidate()});form.addEventListener('change',e=>{if(!e.target.closest('[data-point-filter]')&&e.target.name!=='consent')invalidate()});
 form.addEventListener('submit',async e=>{
  e.preventDefault();e.stopImmediatePropagation();
  if(!profile.isReady()){say('Sign in to save your chart to your account.',true);return}
  if(!engineReady){say('Chart engine unavailable. Try again after the service reconnects.',true);return}
  if(!form.reportValidity())return;
  if(!selected||selected.label!==city.value){cityMessage.textContent='Select a city suggestion before calculating.';city.focus();return}
  const f=new FormData(form),unknown=$('#unknown').checked;
  const payload={date:f.get('date'),time:unknown?null:f.get('time'),latitude:selected.latitude,longitude:selected.longitude,timezone:selected.timezone,tradition:'tropical',unknown_time:unknown,house_system:'W',points:f.getAll('points')};
  if(!unknown&&fold.value!=='')payload.fold=Number(fold.value);
  const id=++chartSeq;chartController=new AbortController();const c=chartController,timeout=setTimeout(()=>c.abort(),20000);
  setBusy(true);say('Calculating your chart…');
  try{
   const r=await fetch(base+'/api/chart',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:c.signal}),chart=await r.json();
   if(id!==chartSeq)return;if(!r.ok){if(chart.code==='ambiguous_local_time'){foldLabel.hidden=false;fold.focus()}throw Error(chart.error||'Chart calculation failed.')}
   if(!chart.bodies?.Sun||!chart.bodies?.Moon||!Array.isArray(chart.cusps))throw Error('Calculation response was incomplete. No chart was saved.');
   await profile.save({chart,birthInput:payload,place:selected,nickname:f.get('name')||'',savedAt:new Date().toISOString()});
   if(id!==chartSeq)return;
   renderChart(chart);say('Chart saved to your account. MY SPACE now uses your natal placements.');
  }catch(e){if(id===chartSeq)say(e.name==='AbortError'?'Calculation timed out. Try again.':e.message,true)}
  finally{clearTimeout(timeout);if(id===chartSeq)setBusy(false)}
 },true);
 $('#delete-data').addEventListener('click',async e=>{
  e.stopImmediatePropagation();
  if(!confirm('Permanently delete your saved birth chart and birth details from your Starstruck account?'))return;
  try{await profile.remove()}catch(e){say(e.message,true);return}
  selected=null;seq++;lookupController?.abort();clearTimeout(timer);closeList();
  restoring=true;form.reset();$('#unknown').dispatchEvent(new Event('change'));restoring=false;foldLabel.hidden=true;fold.value='';invalidate();say('Birth chart and related details deleted from your account.');cityMessage.textContent='Choose the matching city and country.';
 },true);
 addEventListener('starstruck:profile-updated',()=>{
  if(!profile.isReady()){chartSeq++;seq++;chartController?.abort();lookupController?.abort();clearTimeout(timer);closeList();setBusy(false)}
  restore();
 });
 restore();setBusy(false);check();
})();
