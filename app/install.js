/* The web app is installable when served over HTTPS. This is not a native store package. */
if('serviceWorker' in navigator&&location.pathname.startsWith('/app/')){
 addEventListener('load',()=>navigator.serviceWorker.register('/app/sw.js',{scope:'/app/'}).catch(()=>{}));
}
