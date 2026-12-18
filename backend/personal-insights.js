/* Natal-based daily reflection, explicitly separate from a current transit snapshot. */
(()=>{
 const profile=window.StarstruckBirthProfile;
 const $=s=>document.querySelector(s), node=(tag,t,cls)=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
 const daily=document.getElementById('dashboard'),insights=document.getElementById('insights');
 if(!daily||!insights||!profile)return;
 const topics={Money:['Venus','Jupiter','Saturn',2],Love:['Venus','Moon','Mars',7],Self:['Sun','Moon','Mercury',1],Career:['Saturn','Sun','Jupiter',10],Relationships:['Moon','Venus','Mercury',7],Family:['Moon','Venus','Sun',4],Wellness:['Mars','Moon','Saturn',6]};
 const meanings={Aries:'act with initiative, then pause before committing',Taurus:'build a steady rhythm around what you value',Gemini:'stay curious and compare a few realistic options',Cancer:'make room for care, security and your own boundaries',Leo:'make space for honest self-expression',Virgo:'choose a practical refinement you can repeat',Libra:'balance your needs with other perspectives',Scorpio:'reflect on trust and the deeper pattern beneath the surface',Sagittarius:'look for a new perspective without overpromising',Capricorn:'choose a measurable step that supports your longer-term goal',Aquarius:'experiment thoughtfully and seek supportive connections',Pisces:'allow imagination and feelings without losing grounding'};
 const horizons={Day:'one meaningful action today',Week:'a small plan you can revisit this week',Month:'a repeatable habit you can evaluate over the month',Year:'a long-term intention you can review regularly'};
 function draw(){
  const p=profile.get(),current=$('#topics button.active')?.textContent||'Money',period=$('.period button.active')?.textContent||'Day',c=p?.chart;
  if(!c)return;
  const [planet,secondary,,house]=topics[current]||topics.Self,a=c.bodies[planet],b=c.bodies[secondary];
  if(!a)return;
  $('#brief-label').textContent=period.toUpperCase()+' · NATAL REFLECTION';
  $('#reading-title').textContent=planet+' in '+a.sign+' · '+current;
  $('#reading-copy').textContent='Through an astrological lens, your '+planet+' in '+a.sign+' invites you to '+meanings[a.sign]+'. '+(a.house?'Its placement in your '+a.house+' house adds another area for reflection.':'With no reliable birth time, house-based themes are omitted and Moon-based themes use the noon reference.');
  $('#possibility').textContent=(b?'Your '+secondary+' in '+b.sign+' offers a second lens: '+meanings[b.sign]+'. ':'')+(c.cusps?.[house-1]?'Your '+house+' house begins in '+c.cusps[house-1].sign+'. ':'')+'Use this as a symbolic prompt for '+horizons[period]+', not a prediction.';
  $('#prompt').textContent='How can I '+meanings[a.sign]+' while staying grounded in what is actually happening in my life?';
  $('#action').textContent='Choose '+horizons[period]+'. Write it down and assess how it feels in practice.';
  $('#brief-disclaimer').textContent='Based on your saved natal placements. This is not a transit forecast or a guarantee.';
  $('#sample-label').textContent=' / PERSONAL';
  const chartStatus=$('#personal-insight-status');
  if(chartStatus)chartStatus.textContent='Your natal reading is ready in MY SPACE. Switch between daily, weekly, monthly and yearly reflection horizons. They are not forecast windows.';
 }
 const originalRender=window.render;
 // The existing app uses a global function, not a framework store.
 if(typeof render==='function'){
  const prior=render;render=function(){prior();draw()};
 }
 function sync(){
  if(!profile.get()){
   if(typeof render==='function')render();
   $('#brief-disclaimer').textContent='General guidance. Create your chart for personalized natal reflections.';
   $('#sample-label').textContent=' / GENERAL';
   $('#personal-insight-status').textContent='Create a chart to unlock your natal-based reflections.';
  }else draw();
 }
 addEventListener('starstruck:profile-updated',sync);sync();
})();
