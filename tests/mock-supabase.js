/* Browser-test-only SDK fixture: no live emails, user records, or chart writes. */
window.supabase={createClient(){
 const id=email=>'qa:'+email;
 const session=()=>JSON.parse(localStorage.getItem('qa-session')||'null');
 const user=()=>session()?.user;
 const records=()=>JSON.parse(localStorage.getItem('qa-profiles')||'{}');
 const save=all=>localStorage.setItem('qa-profiles',JSON.stringify(all));
 let listener=()=>{},pending='';
 return {
  auth:{
   getSession:async()=>({data:{session:session()},error:null}),
   getUser:async()=>({data:{user:user()},error:null}),
   onAuthStateChange:fn=>{listener=fn;return {data:{subscription:{unsubscribe(){}}}}},
   signInWithOtp:async({email})=>{pending=email;return {error:null}},
   verifyOtp:async({email,token})=>{
    if(email!==pending||token!=='123456')return {error:{message:'Invalid code'}};
    const value={user:{id:id(email),email}};localStorage.setItem('qa-session',JSON.stringify(value));listener('SIGNED_IN',value);return {error:null,data:value};
   },
   signOut:async()=>{localStorage.removeItem('qa-session');listener('SIGNED_OUT',null);return {error:null}}
  },
  from(name){
   if(name!=='birth_profiles')throw Error('Wrong table');
   return {
    select(){return {eq(column,key){return {maybeSingle:async()=>key===user()?.id?{data:records()[key]||null,error:null}:{data:null,error:{message:'Unauthorized'}}}}}},
    upsert:async(row)=>{if(row.user_id!==user()?.id)return {error:{message:'Unauthorized'}};const all=records();all[row.user_id]=row;save(all);return {error:null}},
    delete(){return {eq:async(column,key)=>{if(key!==user()?.id)return {error:{message:'Unauthorized'}};const all=records();delete all[key];save(all);return {error:null}}}}
   }
  }
 }
}};
