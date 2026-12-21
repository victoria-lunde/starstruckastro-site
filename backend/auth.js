/* Passwordless registration and sign-in. No chart data in browser-local storage. */
(()=>{
 const $=s=>document.querySelector(s), screen=$('#auth-screen'), app=$('.app'), emailForm=$('#auth-email-form'), codeForm=$('#auth-code-form');
 const status=$('#auth-status'), retry=$('#auth-retry'), signout=$('#auth-signout'), switchAccount=$('#auth-switch'), accountEmail=$('#account-email');
 const config=window.STARSTRUCK_AUTH, profile=window.StarstruckBirthProfile;
 let client=null, pendingEmail='', busy=false, generation=0, opening=false, currentId=null, lastSend=0;
 function message(value,error=false){status.textContent=value;status.classList.toggle('chart-error',error)}
 function lock(value){busy=value;screen.querySelectorAll('button,input').forEach(n=>n.disabled=value)}
 function signinScreen(text='Enter your email to create an account or sign in.',error=false){
  generation++;opening=false;currentId=null;profile.disconnect();app.hidden=true;screen.hidden=false;
  emailForm.hidden=false;codeForm.hidden=true;retry.hidden=true;switchAccount.hidden=true;lock(false);message(text,error);
 }
 function unavailable(text){
  generation++;opening=false;currentId=null;profile.disconnect();app.hidden=true;screen.hidden=false;
  emailForm.hidden=true;codeForm.hidden=true;retry.hidden=false;switchAccount.hidden=!client;lock(false);message(text,true);
 }
 function clearForm(){pendingEmail='';lastSend=0;emailForm.reset();codeForm.reset()}
 async function restore(freshLogin=false){
  if(opening)return;
  opening=true;const version=++generation;
  app.hidden=true;screen.hidden=false;emailForm.hidden=true;codeForm.hidden=true;retry.hidden=true;switchAccount.hidden=true;
  lock(true);message('Opening your personal space…');
  try{
   const {data:sessionData,error:sessionError}=await client.auth.getSession();
   if(version!==generation)return;
   if(sessionError)throw Error('Your sign-in session could not be checked. Please retry.');
   if(!sessionData.session){signinScreen();return}
   const {data,error}=await client.auth.getUser();
   if(version!==generation)return;
   if(error||!data.user)throw Error('Your sign-in could not be verified. Please retry or switch accounts.');
   if(currentId!==data.user.id||!profile.isReady())await profile.connect(client,data.user);
   if(version!==generation)return;
   currentId=data.user.id;accountEmail.textContent=data.user.email||'Signed in';clearForm();
   lock(false);screen.hidden=true;app.hidden=false;
   if(freshLogin||!location.hash)location.hash='home';
   if(typeof show==='function')show(location.hash.slice(1)||'home');
  }catch(e){if(version===generation)unavailable(e.message||'Your account could not be opened. Please retry.')}
  finally{if(version===generation)opening=false}
 }
 async function sendCode(email){
  if(busy)return;
  if(lastSend&&Date.now()-lastSend<60000){message('Wait one minute before requesting another code.',true);return}
  lock(true);message('Sending your sign-in code…');
  try{
   const {error}=await client.auth.signInWithOtp({email,options:{shouldCreateUser:true}});
   if(error)throw Error('We could not send a code. Check your email address or try again in a minute.');
   pendingEmail=email;lastSend=Date.now();emailForm.hidden=true;codeForm.hidden=false;
   $('#auth-code-destination').textContent=email;message('Check your inbox and spam folder for your one-time code.');
   $('#auth-code').value='';lock(false);$('#auth-code').focus();
  }catch(e){message(e.message,true);lock(false)}
 }
 emailForm.onsubmit=e=>{e.preventDefault();if(emailForm.reportValidity())sendCode($('#auth-email').value.trim())};
 codeForm.onsubmit=async e=>{
  e.preventDefault();if(busy||!codeForm.reportValidity())return;
  const token=$('#auth-code').value.trim();
  lock(true);message('Verifying your code…');
  try{
   const {error}=await client.auth.verifyOtp({email:pendingEmail,token,type:'email'});
   if(error)throw Error('That code was invalid or expired. Check the code or request a new one.');
   await restore(true);
  }catch(e){message(e.message,true);lock(false)}
 };
 $('#auth-resend').onclick=()=>sendCode(pendingEmail);
 $('#auth-edit-email').onclick=()=>{codeForm.reset();codeForm.hidden=true;emailForm.hidden=false;message('Enter the email address you want to use.');$('#auth-email').focus()};
 async function logout(){
  if(!client)return;
  generation++;opening=false;currentId=null;profile.disconnect();app.hidden=true;screen.hidden=false;emailForm.hidden=true;codeForm.hidden=true;lock(true);message('Signing out…');
  try{const {error}=await client.auth.signOut({scope:'local'});if(error)throw Error();clearForm();signinScreen('Signed out. Your saved chart stays in your account.')}
  catch{unavailable('Sign-out could not be confirmed. Retry switching accounts.')}
 }
 signout.onclick=logout;switchAccount.onclick=logout;
 retry.onclick=()=>client?restore():location.reload();
 async function init(){
  try{
   if(!config?.url?.startsWith('https://')||!config?.publishableKey?.startsWith('sb_publishable_'))throw Error();
   const sdk=document.createElement('script');sdk.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1';sdk.crossOrigin='anonymous';
   await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error()),15000);sdk.onload=()=>{clearTimeout(timeout);resolve()};sdk.onerror=()=>{clearTimeout(timeout);reject(Error())};document.head.append(sdk)});
   client=window.supabase.createClient(config.url,config.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
   client.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'){clearForm();signinScreen('Signed out. Enter your email to continue.')}
    else if(event==='SIGNED_IN'&&session?.user?.id!==currentId&&!opening&&!busy)setTimeout(()=>restore(),0);
   });
   await restore();
  }catch{unavailable('Secure sign-in is temporarily unavailable. Check your connection and retry.')}
 }
 init();
})();
