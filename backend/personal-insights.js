/* Reading rules are symbolic; never invent astronomical positions or predict outcomes. */
(()=>{
 const profile=window.StarstruckBirthProfile,$=s=>document.querySelector(s);
 const daily=$('#dashboard'),insights=$('#insights');if(!daily||!insights||!profile)return;
 const topics={
  Money:{planets:['Venus','Jupiter','Saturn'],houses:[2,8],focus:'resources and priorities',action:'Review one real expense, obligation or savings goal. Identify the next affordable step.'},
  Love:{planets:['Venus','Moon','Mars'],houses:[5,7],focus:'affection, desire and reciprocity',action:'Name one need and communicate it kindly, without assuming how someone else feels.'},
  Self:{planets:['Sun','Mercury','Jupiter'],houses:[1,9,12],focus:'identity, choice and personal growth',action:'Write one intention and one small action within your control.'},
  Career:{planets:['Saturn','Sun','Jupiter','Mercury'],houses:[6,10,11],focus:'work, responsibility and long-term direction',action:'Choose one measurable career priority and check the facts before committing.'},
  Relationships:{planets:['Moon','Venus','Mercury'],houses:[7,11],focus:'connection, communication and boundaries',action:'Reach out to someone you value, or clarify one expectation.'},
  Family:{planets:['Moon','Venus','Sun'],houses:[4,5],focus:'home, care and belonging',action:'Choose one supportive conversation or practical task at home.'},
  Wellness:{planets:['Mars','Mercury','Saturn'],houses:[6,12],focus:'daily routines, rest and capacity',action:'Choose a comfortable routine or rest based on your actual energy, not the horoscope.'}
 };
 const signIdeas={Aries:'act with initiative, then pause before committing',Taurus:'build a steady rhythm around what you value',Gemini:'stay curious and compare realistic options',Cancer:'make room for care and your own boundaries',Leo:'make space for authentic creative expression',Virgo:'choose a practical refinement you can repeat',Libra:'balance your needs with other perspectives',Scorpio:'reflect on trust and the patterns beneath the surface',Sagittarius:'explore a wider perspective without overpromising',Capricorn:'choose a measurable step toward a longer-term goal',Aquarius:'experiment thoughtfully and seek supportive connections',Pisces:'allow feelings and imagination while staying grounded'};
 const planets={Sun:'identity and creative purpose',Moon:'emotional needs and comfort',Mercury:'thinking, information and conversation',Venus:'connection, pleasure and values',Mars:'drive, action and boundaries',Jupiter:'growth, perspective and exploration',Saturn:'responsibility, structure and limits',Uranus:'independence, change and experimentation',Neptune:'imagination, intuition and uncertainty',Pluto:'power, transformation and deep patterns'};
 const aspectIdeas={
  conjunction:'brings two symbolic themes together. Notice where they overlap rather than treating the contact as inherently good or bad',
  sextile:'suggests a supportive opening to explore through a deliberate action',
  square:'invites you to consider tension between the two themes and choose a constructive response',
  trine:'offers a lens on ease, familiarity and an opportunity to use what already works',
  opposition:'invites you to balance contrasting needs without choosing extremes'
 };
 const outer=new Set(['Jupiter','Saturn','Uranus','Neptune','Pluto']);
 const defaults={physical:'Pause, stretch, and notice whether your body is asking for rest.',spiritual:'A quiet ritual may help you reconnect with your own values.',mental:'Write down the facts before filling in the unknowns.',emotional:'Name the feeling before deciding what to do with it.'};
 const node=(tag,t,cls)=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
 const dateLabel=value=>new Date(value).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
 const timeLabel=value=>new Date(value).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
 const put=(id,value)=>{const el=$('#'+id);if(el)el.textContent=value};
 const placement=(chart,name)=>name==='Rising'?chart.angles?.rising:chart.bodies?.[name];
 const safeNatal=(chart,name)=>chart.unknown_time&&name==='Moon'?null:placement(chart,name);
 const signText=p=>p?.sign||'Unknown';
 const readingLevel=()=>profile.getPreferences().level;
 function label(a){return a.transiting+' '+a.aspect+' your natal '+a.natal}
 function evidence(a,level){
  let out=a.orb.toFixed(2)+'° orb';
  if(level!=='beginner'){
   out+=(a.natal_sign?' · natal '+a.natal+' in '+a.natal_sign:'')+(a.transit_house?' · transit in your '+a.transit_house+' house':'');
  }
  if(level==='advanced'){
   if(Number.isFinite(a.transit_degree)&&Number.isFinite(a.natal_degree))out+=' · '+a.transiting+' '+a.transit_degree.toFixed(2)+'° '+a.transit_sign+' / '+a.natal+' '+a.natal_degree.toFixed(2)+'° '+a.natal_sign;
   if(a.phase)out+=' · '+a.phase;
  }
  return out;
 }
 function explanation(a){
  return 'Astrologically, '+a.transiting+' represents '+(planets[a.transiting]||'a planetary theme')+' and your natal '+a.natal+' represents '+(planets[a.natal]||'a natal theme')+'. The '+a.aspect+' '+(aspectIdeas[a.aspect]||'offers a symbolic prompt')+'.';
 }
 function selectAspect(matches,config){
  return matches.map(a=>{
   const index=config.planets.indexOf(a.natal),houseMatch=config.houses.includes(a.natal_house)||config.houses.includes(a.transit_house);
   if(index<0&&!houseMatch)return null;
   return {a,score:(index>=0?10-index*2:0)+(houseMatch?4:0)+(3-a.orb)};
  }).filter(Boolean).sort((x,y)=>y.score-x.score||x.a.orb-y.a.orb)[0]?.a||null;
 }
 function draw(){
  const p=profile.get(),c=p?.chart,sky=window.StarstruckCurrentSky?.get()||{state:'empty',snapshot:null};
  if(!c)return;
  const current=$('#topics button.active')?.textContent||profile.getPreferences().topic,config=topics[current]||topics.Self;
  const names=config.planets.filter(n=>safeNatal(c,n)),[n,secondary]=names,a=safeNatal(c,n),b=safeNatal(c,secondary),level=readingLevel();
  const snapshot=sky.state==='ready'?sky.snapshot:null,match=snapshot?selectAspect(snapshot.aspects,config):null;
  put('dashboard-date',dateLabel(Date.now()).toUpperCase());
  put('dashboard-greeting',p.nickname?.trim()?'Welcome, '+p.nickname.trim()+'.':'Welcome to your space.');
  put('dashboard-profile-status','Your saved birth chart is active'+(c.unknown_time?' · birth time unknown; houses and Rising omitted.':'.'));
  put('dashboard-chart-link','◎ MY BIRTH CHART');put('hero-chart-link','VIEW MY FULL CHART');
  put('hero-natal-label',(c.zodiac==='sidereal'?'SIDEREAL · LAHIRI':'TROPICAL')+(c.house_system?' · WHOLE SIGN':' · NOON REFERENCE'));
  put('hero-natal-title','Your cosmic blueprint.');
  put('hero-natal-copy','Your personal placements, saved to your account.');
  $('#dashboard-big-three').hidden=false;
  put('dashboard-sun',signText(c.bodies.Sun));put('dashboard-moon',signText(c.bodies.Moon)+(c.unknown_time?'*':''));
  put('dashboard-rising',c.unknown_time?'Unknown':signText(c.angles?.rising));
  if(c.unknown_time)put('hero-natal-copy','*Moon shown at local noon; timing and houses are uncertain.');
  $('#reading-preferences').hidden=false;$('#daily-sky-summary').hidden=false;
  put('daily-sky-title',snapshot?.aspects[0]?label(snapshot.aspects[0]):'Your current sky');
  put('daily-sky-status',snapshot?'As of '+timeLabel(snapshot.as_of)+' · '+snapshot.aspects.length+' close contacts':sky.state==='loading'?'Calculating your current transits…':'Live transits unavailable. Your saved natal chart is still active.');
  put('sample-label',' / PERSONAL');
  put('brief-label',match?'TODAY · PERSONAL TRANSIT READING':'TODAY · NATAL REFLECTION');
  put('reading-title',match?label(match):a?n+' in '+a.sign+' · '+current:'Your natal focus · '+current);
  const natal=a?'Your '+n+' in '+a.sign+' relates symbolically to '+config.focus+'. It invites you to '+signIdeas[a.sign]+'.':'Consider your '+config.focus+' through a grounded reflection.';
  const house=level!=='beginner'&&a?.house?' This natal placement is in your '+a.house+' house.':'';
  put('reading-copy',match?explanation(match)+' '+natal+house:natal+house);
  put('reading-context-heading',match?'Why this reading is personal':'Your chart context');
  const back=b?'Your '+secondary+' in '+b.sign+' adds another lens: '+signIdeas[b.sign]+'. ':'';
  put('possibility',match?evidence(match,level)+'. '+back:snapshot?'No close current contact matched this focus within the selected 3° rule. '+back:'Current transit data is not available yet. '+back+(c.unknown_time?'Time-sensitive Moon and house interpretations are excluded.':''));
  put('prompt','What is one intentional way I can '+(a?signIdeas[a.sign]:'reflect on '+config.focus)+' while staying grounded in what is actually happening?');
  put('action',config.action);
  put('brief-disclaimer',match?'Based on your saved natal chart and the calculated sky at '+timeLabel(snapshot.as_of)+'. This is symbolic guidance, not a prediction.':'Based on your saved natal chart only; not a time-specific transit forecast.');
  function facet(id,name,prefix,fallback){
   const q=safeNatal(c,name);
   put(id,q?prefix+name+' in '+q.sign+': '+signIdeas[q.sign]+'. '+fallback:fallback);
  }
  facet('daily-physical','Mars','Your natal ', 'Choose movement or rest based on your real comfort and energy.');
  facet('daily-spiritual','Jupiter','Your natal ','Reflect on one value or belief you want to nurture.');
  facet('daily-mental','Mercury','Your natal ','Check facts and give yourself space to think.');
  facet('daily-emotional','Moon','Your natal ','Name your feelings without assuming the chart determines them.');
  drawMajor(snapshot,sky,level);
 }
 function drawMajor(sky,state,level){
  const list=$('#major-reading-list');list.replaceChildren();
  if(!sky){put('personal-insight-status',state.state==='loading'?'Your major current transits are being calculated…':'Live transit data is unavailable; no timed reading is fabricated.');return}
  const major=sky.aspects.filter(a=>outer.has(a.transiting));
  put('personal-insight-status','As of '+timeLabel(sky.as_of)+' · Jupiter through Pluto contacts within 3° of your natal planets.');
  if(!major.length){list.append(node('p','No major slow-planet contacts meet the current 3° rule.'));return}
  for(const a of major.slice(0,8)){
   const block=node('article','','element major-reading');
   block.append(node('h3',label(a)),node('p',evidence(a,level),'transit-degree'),node('p',explanation(a)),node('p','Reflection: consider a small, realistic choice that respects both themes.'));
   list.append(block);
  }
 }
 function reset(){
  put('dashboard-greeting','Welcome to your space.');put('dashboard-date','MY SPACE');
  put('dashboard-profile-status','Create your birth chart to personalize your daily readings.');
  put('dashboard-chart-link','◎ CREATE MY CHART');put('hero-chart-link','EXPLORE YOUR BIRTH CHART');
  put('hero-natal-label','YOUR PERSONAL BLUEPRINT');put('hero-natal-title','Your birth chart awaits.');put('hero-natal-copy','Calculate your chart once to reveal your personal placements.');
  $('#dashboard-big-three').hidden=true;['sun','moon','rising'].forEach(n=>put('dashboard-'+n,''));
  $('#reading-preferences').hidden=true;$('#reading-preferences').open=false;
  $('#reading-preferences-form').reset();$('#reading-preferences-form').querySelector('button').disabled=false;put('reading-preferences-status','');
  $('#daily-sky-summary').hidden=true;put('daily-sky-title','Current transits');put('daily-sky-status','');
  for(const [id,value] of Object.entries(defaults))put('daily-'+id,value);
  put('reading-context-heading','What to reflect on');
  put('brief-disclaimer','General guidance. Create your chart for personalized natal reflections.');put('sample-label',' / GENERAL');
  put('personal-insight-status','Save your chart to see current outer-planet contacts.');$('#major-reading-list').replaceChildren();
 }
 // Use the same focus navigation as the daily dashboard, with saved defaults on account/profile restore.
 const prior=render;render=function(){prior();draw()};
 const setPreferenceUI=()=>{const p=profile.getPreferences();$('#reading-level').value=p.level;$('#reading-focus').value=p.topic;return p};
 function sync(){
  if(!profile.get()){topic='Self';render();reset();return}
  const p=setPreferenceUI();topic=p.topic;render();
 }
 $('#reading-preferences-form').onsubmit=async e=>{
  e.preventDefault();const user=profile.getAccountId(),button=e.currentTarget.querySelector('button');
  button.disabled=true;put('reading-preferences-status','Saving…');
  try{
   await profile.updatePreferences({level:$('#reading-level').value,topic:$('#reading-focus').value});
   if(user===profile.getAccountId())put('reading-preferences-status','Saved to your account.');
  }catch(err){if(user===profile.getAccountId())put('reading-preferences-status',err.message||'Could not save preferences.')}
  finally{if(user===profile.getAccountId())button.disabled=false}
 };
 addEventListener('starstruck:profile-updated',sync);addEventListener('starstruck:preferences-updated',sync);addEventListener('starstruck:sky-updated',draw);sync();
})();
