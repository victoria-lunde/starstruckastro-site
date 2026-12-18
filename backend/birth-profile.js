/* Shared, versioned device-local birth profile. No cloud account or Human Design calculation. */
(()=>{
 const key='ss-birth-profile-v1', legacy=['ss-calculated-chart','ss-birth-input','ss-profile'];
 const pages=['dashboard','insights','movement','human-design'];
 let profile=null;
 const read=()=>{try{
  const value=JSON.parse(localStorage.getItem(key)||'null');
  return value?.chart?.bodies?.Sun&&value?.birthInput&&value?.place?.label?value:null;
 }catch{return null}};
 const copy=v=>JSON.parse(JSON.stringify(v));
 function sync(){
  const chart=profile?.chart;
  const selects=document.querySelectorAll('#strategy-placements select');
  const houses=[1,2,4,5,6,7,8,9,10,11,12];
  if(chart){
   houses.forEach((house,i)=>{if(selects[i])selects[i].value=chart.cusps?.[house-1]?.sign||''});
   ['Mars','Venus','Jupiter','Saturn'].forEach((name,i)=>{if(selects[11+i])selects[11+i].value=chart.bodies?.[name]?.sign||''});
  }
  selects.forEach(s=>{s.disabled=!!chart;if(chart)s.dispatchEvent(new Event('change'))});
  const details=document.querySelector('#strategy-placements')?.closest('details');
  if(details)details.hidden=!!chart;
  for(const id of pages){
   const page=document.getElementById(id);if(!page)continue;
   let status=page.querySelector('[data-birth-profile-status]');
   if(!status){status=document.createElement('p');status.dataset.birthProfileStatus='';status.className='notice';page.prepend(status)}
   status.textContent=id==='human-design'
    ? (chart?'Your birth details are ready. Human Design needs a separate calculation engine.':'Create your birth chart to save your birth details for future Human Design support.')
    : (chart?'Personalized using your saved natal chart'+(chart.unknown_time?' · time unknown; no houses or Rising.':'.'):'Create your birth chart to personalize this space. Until then, guidance is general.');
  }
  window.dispatchEvent(new CustomEvent('starstruck:profile-updated',{detail:window.StarstruckBirthProfile.get()}));
 }
 function clear(){
  profile=null;
  try{[key,...legacy,'ss-strategy'].forEach(k=>localStorage.removeItem(k))}catch{}
  document.getElementById('strategy-clear')?.click();
  const selects=document.querySelectorAll('#strategy-placements select');
  selects.forEach(s=>{s.disabled=false;s.value=''});
  try{localStorage.removeItem('ss-strategy')}catch{}
  sync();
 }
 window.StarstruckBirthProfile=Object.freeze({
  get:()=>copy(profile),
  getHumanDesignInput:()=>profile?copy(profile.birthInput):null,
  save(value){
   profile=copy(value);let stored=true;
   try{localStorage.setItem(key,JSON.stringify(profile));legacy.forEach(k=>localStorage.removeItem(k))}catch{stored=false}
   sync();return stored;
  },
  clear
 });
 addEventListener('storage',e=>{if(e.key===key||e.key===null){profile=read();sync()}});
 profile=read();sync();
})();
