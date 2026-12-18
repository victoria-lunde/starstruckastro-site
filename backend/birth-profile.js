/* Account-scoped cloud birth profile. No anonymous or cross-user chart cache. */
(()=>{
 const pages=['dashboard','insights','movement','human-design','transits'];
 let profile=null,client=null,account=null,ready=false,revision=0,writing=false;
 const levels=['beginner','intermediate','advanced'],topics=['Money','Love','Self','Career','Relationships','Family','Wellness'];
 const preferences=p=>({level:levels.includes(p?.preferences?.level)?p.preferences.level:'beginner',topic:topics.includes(p?.preferences?.topic)?p.preferences.topic:'Self'});
 const copy=v=>JSON.parse(JSON.stringify(v));
 const valid=p=>Boolean(p?.chart?.bodies?.Sun&&p?.birthInput&&p?.place?.label);
 function sync(){
  const chart=profile?.chart;
  const selects=document.querySelectorAll('#strategy-placements select');
  const houses=[1,2,4,5,6,7,8,9,10,11,12];
  if(chart){
   houses.forEach((house,i)=>{if(selects[i])selects[i].value=chart.cusps?.[house-1]?.sign||''});
   ['Mars','Venus','Jupiter','Saturn'].forEach((name,i)=>{if(selects[11+i])selects[11+i].value=chart.bodies?.[name]?.sign||''});
  }
  selects.forEach(s=>{s.disabled=!!chart;if(chart)s.dispatchEvent(new Event('change'));else s.value=''});
  const details=document.querySelector('#strategy-placements')?.closest('details');
  if(details)details.hidden=!!chart;
  for(const id of pages){
   const page=document.getElementById(id);if(!page)continue;
   let status=page.querySelector('[data-birth-profile-status]');
   if(!status){status=document.createElement('p');status.dataset.birthProfileStatus='';status.className='notice';page.prepend(status)}
   status.hidden=id==='dashboard';
   status.textContent=id==='human-design'?'Human Design will be added in a later release.'
    :(chart?'Your saved birth chart is active'+(chart.unknown_time?' · time unknown; no houses or Rising.':'.'):'Create your birth chart once to personalize your account.');
  }
  window.dispatchEvent(new CustomEvent('starstruck:profile-updated',{detail:window.StarstruckBirthProfile.get()}));
 }
 function disconnect(){
  revision++;client=null;account=null;ready=false;profile=null;writing=false;
  document.getElementById('strategy-clear')?.click();
  document.getElementById('reflection') && (document.getElementById('reflection').value='');
  sync();
 }
 async function connect(supabase,user){
  disconnect();
  const version=revision;
  client=supabase;account=user;
  const {data,error}=await client.from('birth_profiles').select('profile').eq('user_id',user.id).maybeSingle();
  if(version!==revision)throw Error('Account changed.');
  if(error){disconnect();throw Error('Your saved chart could not be loaded. Please retry.')}
  if(data?.profile&&!valid(data.profile)){disconnect();throw Error('Your saved chart has an incompatible format. Contact support before replacing it.')}
  profile=data?.profile?copy(data.profile):null;ready=true;sync();return copy(profile);
 }
 async function persist(value,preferenceOnly=false){
  if(!client||!account||!ready||!valid(value))throw Error('Sign in and calculate a valid chart first.');
  if(writing)throw Error('Another account update is in progress. Please retry.');
  const v=revision,userId=account.id;writing=true;
  try{
   const next=copy(value);
   const {error}=await client.from('birth_profiles').upsert({user_id:userId,profile:next,updated_at:new Date().toISOString()},{onConflict:'user_id'});
   if(v!==revision)throw Error('Account changed. The previous account was not displayed.');
   if(error)throw Error(preferenceOnly?'Your preferences could not be saved. Please retry.':'Your chart was calculated, but could not be saved to your account. Please retry.');
   profile=next;
   if(preferenceOnly)window.dispatchEvent(new CustomEvent('starstruck:preferences-updated',{detail:preferences(profile)}));
   else sync();
   return true;
  }finally{if(v===revision)writing=false}
 }
 async function save(value){
  return persist({...value,preferences:preferences(profile)});
 }
 async function updatePreferences(value){
  if(!profile||!levels.includes(value?.level)||!topics.includes(value?.topic))throw Error('Select a valid reading level and focus after saving your chart.');
  return persist({...profile,preferences:{level:value.level,topic:value.topic}},true);
 }
 async function remove(){
  if(!client||!account||!ready)throw Error('Sign in to delete your chart.');
  if(writing)throw Error('Another update is in progress. Please retry.');
  const v=revision;writing=true;
  try{
   const {error}=await client.from('birth_profiles').delete().eq('user_id',account.id);
   if(v!==revision)throw Error('Account changed.');
   if(error)throw Error('Your chart could not be deleted. Please retry.');
   profile=null;document.getElementById('strategy-clear')?.click();sync();
  }finally{if(v===revision)writing=false}
 }
 window.StarstruckBirthProfile=Object.freeze({
  get:()=>copy(profile),getHumanDesignInput:()=>profile?copy(profile.birthInput):null,
  getAccountId:()=>account?.id||null,isReady:()=>ready,
  getPreferences:()=>preferences(profile),connect,disconnect,save,remove,updatePreferences
 });
 sync();
})();
