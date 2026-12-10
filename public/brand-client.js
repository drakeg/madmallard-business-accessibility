// Shared appearance for login, dashboard and customer accounts. No credential
// or identity data is requested by this public, installation-wide endpoint.
export async function loadBrand(){
 const response=await fetch('/api/branding',{cache:'no-store',credentials:'same-origin'});
 if(!response.ok)throw new Error('Brand settings unavailable');
 return (await response.json()).branding;
}
export function applyBrand(branding){
 if(!branding)return;
 document.documentElement.style.setProperty('--color-primary',branding.primaryColor);
 document.documentElement.style.setProperty('--color-accent',branding.accentColor);
 document.documentElement.style.setProperty('--green',branding.primaryColor);
 for(const node of document.querySelectorAll('[data-brand-business]'))node.textContent=branding.businessName;
 for(const node of document.querySelectorAll('[data-brand-product]'))node.textContent=branding.productName;
 for(const logo of document.querySelectorAll('[data-brand-logo]')){
  if(branding.logoDataUrl){logo.src=branding.logoDataUrl;logo.alt=branding.businessName+' logo';logo.hidden=false;}
  else {logo.removeAttribute('src');logo.hidden=true;}
 }
 for(const container of document.querySelectorAll('[data-brand-support-container]'))container.hidden=!branding.supportEmail;
 for(const el of document.querySelectorAll('[data-brand-support]')){
  if(branding.supportEmail){el.href='mailto:'+branding.supportEmail;el.textContent=branding.supportEmail;el.hidden=false;}
  else el.hidden=true;
 }
 document.title=(location.pathname==='/login'?'Sign in':location.pathname==='/profile'?'Account':'Dashboard')+' · '+branding.productName;
 const favicon=document.getElementById('brand-favicon')||document.createElement('link');favicon.rel='icon';favicon.id='brand-favicon';
 if(branding.logoDataUrl){favicon.href=branding.logoDataUrl;document.head.append(favicon);}
 else favicon.remove();
 window.dispatchEvent(new CustomEvent('branding-loaded',{detail:branding}));
}
try{applyBrand(await loadBrand());}catch{/* First-load/default appearance works even if storage is unconfigured. */}

window.addEventListener('branding-updated',event=>applyBrand(event.detail));
