const $=id=>document.getElementById(id);let csrf=null;let me=null;let needsSetup=false;let currentBrand=null;let pendingLogo=null;
function message(text,type='info'){
 const el=$('account-message');el.textContent=text;el.dataset.state=type;el.setAttribute('role',type==='error'?'alert':'status');
}
const errorText=error=>error?.name==='TimeoutError'?'The server took too long to respond. Please retry.':error?.message||'Unexpected error. Please retry.';

async function api(path,options={}){
 let r;
 try{r=await fetch(path,{signal:AbortSignal.timeout(20000),credentials:'same-origin',...options,headers:{'Content-Type':'application/json',...(csrf?{'X-CSRF-Token':csrf}:{}),...options.headers}});}
 catch(error){throw new Error(error?.name==='TimeoutError'?'The request timed out. Check the Vercel function logs and try again.':'Could not contact the server. Check your connection and the Vercel deployment.');}
 const type=r.headers.get('content-type')||'';
 if(!type.includes('application/json'))throw new Error(`The server returned a non-JSON response (HTTP ${r.status}). Verify the deployment and Vercel access.`);
 const value=await r.json().catch(()=>{throw new Error(`The server returned an unreadable response (HTTP ${r.status}).`);});
 if(!r.ok)throw new Error(value.error||`Request failed (HTTP ${r.status})`);
 return value;
}

async function customers(){const data=await api('/api/customers');$('customers-list').replaceChildren();for(const user of data.customers){const p=document.createElement('p');p.textContent=`${user.name} · ${user.username} · ${user.role}`;$('customers-list').append(p);}}
async function compressedLogo(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Use a PNG, JPEG or WebP logo');
 if(file.size>3*1024*1024)throw new Error('Logo source must be smaller than 3 MB');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight)throw new Error('Invalid image');
  const canvas=document.createElement('canvas');const scale=Math.min(1,320/image.naturalWidth,120/image.naturalHeight);
  canvas.width=Math.max(1,Math.floor(image.naturalWidth*scale));canvas.height=Math.max(1,Math.floor(image.naturalHeight*scale));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.85,.65,.45,.3]){
   const data=canvas.toDataURL('image/webp',quality);
   if(data.startsWith('data:image/webp;base64,')&&data.length<22000)return data;
  }
  throw new Error('Logo is too detailed. Choose a smaller or simpler image (16 KB maximum).');
 }finally{URL.revokeObjectURL(url);}
}
async function loadBrandEditor(){
 currentBrand=(await api('/api/branding')).branding;
 $('branding-panel').hidden=false;
 $('brand-business').value=currentBrand.businessName;
 $('brand-product').value=currentBrand.productName;
 $('brand-primary').value=currentBrand.primaryColor;
 $('brand-accent').value=currentBrand.accentColor;
 $('brand-email').value=currentBrand.supportEmail;
 $('brand-logo-remove').checked=false;
 pendingLogo=null;
 const preview=$('brand-logo-preview');preview.hidden=!currentBrand.logoDataUrl;if(currentBrand.logoDataUrl)preview.src=currentBrand.logoDataUrl;
}
$('brand-logo-upload').onchange=async()=>{
 try{
  const file=$('brand-logo-upload').files[0];if(!file)return;
  pendingLogo=await compressedLogo(file);$('brand-logo-preview').src=pendingLogo;$('brand-logo-preview').hidden=false;$('brand-logo-remove').checked=false;
  message('Logo prepared. Save branding to publish it.');
 }catch(error){pendingLogo=null;$('brand-logo-upload').value='';message(error.message,'error');}
};
$('branding-form').onsubmit=async event=>{
 event.preventDefault();const submit=$('branding-form').querySelector('[type=submit]');submit.disabled=true;
 try{
  const branding={businessName:$('brand-business').value,productName:$('brand-product').value,primaryColor:$('brand-primary').value,accentColor:$('brand-accent').value,supportEmail:$('brand-email').value,logoDataUrl:$('brand-logo-remove').checked?'':pendingLogo??currentBrand.logoDataUrl};
  const saved=await api('/api/branding',{method:'PUT',body:JSON.stringify(branding)});
  currentBrand=saved.branding;pendingLogo=null;$('brand-logo-upload').value='';$('brand-logo-remove').checked=false;
  $('brand-logo-preview').hidden=!currentBrand.logoDataUrl;
  if(currentBrand.logoDataUrl)$('brand-logo-preview').src=currentBrand.logoDataUrl;
  window.dispatchEvent(new CustomEvent('branding-updated',{detail:currentBrand}));
  message('Branding saved for the dashboard, login pages and future report downloads.','success');
 }catch(error){message(error.message,'error');}
 finally{submit.disabled=false;}
};
async function loadScanSettingsEditor(){
 const settings=(await api('/api/scan-settings')).settings;
 $('scan-origin-list').value=settings.allowedOrigins.join('\n');
 $('scan-policy-panel').hidden=false;
}
$('scan-policy-form').onsubmit=async event=>{
 event.preventDefault();const submit=$('scan-policy-form').querySelector('[type=submit]');submit.disabled=true;
 try{
  const allowedOrigins=$('scan-origin-list').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const result=await api('/api/scan-settings',{method:'PUT',body:JSON.stringify({allowedOrigins})});
  $('scan-origin-list').value=result.settings.allowedOrigins.join('\n');
  message('Scan origin policy saved. New scans use these settings immediately.','success');
 }catch(error){message(error.message,'error');}
 finally{submit.disabled=false;}
};
async function profile(){
 const result=await api('/api/me');me=result.user;csrf=result.csrf;
 $('login-panel').hidden=true;$('profile-panel').hidden=false;$('page-title').textContent='Profile & settings';
 $('account-identity').textContent=`${me.username} · ${me.role}`;
 $('profile-name').value=me.name;
 $('token-state').textContent=me.hasToken?'An API token is configured.':'No API token configured; website sign-in works without one.';
 if(me.role!=='admin')return null;
 // Optional admin panels must not hide an authenticated profile when one service fails.
 const sections=[
  {name:'Customer accounts',load:async()=>{$('customers-panel').hidden=false;await customers();}},
  {name:'Branding',load:loadBrandEditor},
  {name:'Allowed scan websites',load:loadScanSettingsEditor}
 ];
 const results=await Promise.allSettled(sections.map(section=>section.load()));
 const failed=results.flatMap((result,i)=>result.status==='rejected'?[sections[i].name]:[]);
 return failed.length?`Profile loaded, but ${failed.join(', ')} could not be loaded. Refresh this page to retry those settings.`:null;
}
$('login-form').onsubmit=async e=>{
 e.preventDefault();const button=$('submit-login');button.disabled=true;
 const original=button.textContent;button.textContent=needsSetup?'Creating account…':'Signing in…';
 message(needsSetup?'Creating administrator account and saving it to the database…':'Checking your username and password…');
 try{
  const result=await api(needsSetup?'/api/auth/setup':'/api/auth/login',{method:'POST',body:JSON.stringify({username:$('username').value,password:$('password').value,name:$('setup-name').value})});
  csrf=result.csrf;
  message(needsSetup?'Administrator account created successfully. Opening dashboard…':'Signed in successfully. Opening dashboard…','success');
  // Keep the confirmation visible long enough for a person to know the operation succeeded.
  await new Promise(resolve=>setTimeout(resolve,900));location.assign('/');
 }catch(error){message(errorText(error),'error');}
 finally{button.disabled=false;button.textContent=original;}
};
$('profile-form').onsubmit=async e=>{e.preventDefault();try{await api('/api/profile',{method:'PATCH',body:JSON.stringify({name:$('profile-name').value})});message('Profile saved.');}catch(error){message(error.message);}};
async function token(generate){try{if(generate&&!confirm('Generate a new token? The previous token will stop working immediately.'))return;const result=await api('/api/profile/token',{method:'POST',body:JSON.stringify({password:$('token-password').value,generate,token:$('profile-token').value})});$('profile-token').value=result.token;$('token-password').value='';$('token-state').textContent='An API token is configured.';message('Token saved to your account. Your previous token is now invalid. Website sign-in uses your account automatically.');}catch(error){message(error.message);}}
$('token-form').onsubmit=e=>{e.preventDefault();token(false);};$('generate-token').onclick=()=>token(true);$('show-token').onchange=()=>{$('profile-token').type=$('show-token').checked?'text':'password';};$('copy-token').onclick=async()=>{try{if(!$('profile-token').value)throw new Error('Generate or enter a token first');await navigator.clipboard.writeText($('profile-token').value);message('Token copied.');}catch(error){message(error.message);}};
$('password-form').onsubmit=async e=>{e.preventDefault();try{await api('/api/profile/password',{method:'POST',body:JSON.stringify({currentPassword:$('current-password').value,password:$('new-password').value})});location.assign('/login');}catch(error){message(error.message);}};
$('account-logout').onclick=async()=>{try{await api('/api/auth/logout',{method:'POST'});location.assign('/login');}catch(error){message(error.message);}};
$('customer-form').onsubmit=async e=>{e.preventDefault();try{await api('/api/customers',{method:'POST',body:JSON.stringify({name:$('customer-name').value,username:$('customer-username').value,password:$('customer-password').value})});$('customer-form').reset();await customers();message('Customer created. Assign scans from the workbench.');}catch(error){message(error.message);}};
(async()=>{
 for(const name of ['localStorage','sessionStorage'])try{window[name].removeItem('madmallard.accessibility.operator');}catch{}
 if(location.pathname==='/profile'){
  message('Loading your profile…');
  try{const warning=await profile();message(warning||'Profile loaded.',warning?'error':'success');}
  catch(error){message('Could not load your profile: '+errorText(error),'error');$('login-panel').hidden=false;$('profile-panel').hidden=true;}
  return;
 }
 message('Connecting to the server and checking account setup…');
 try{
  const status=await api('/api/auth/status');needsSetup=status.needsSetup;
  if(needsSetup){
   $('setup-fields').hidden=false;
   $('page-title').textContent='Create administrator account';
   $('submit-login').textContent='Create administrator';
   $('password').minLength=12;$('password').maxLength=128;$('password').autocomplete='new-password';
   message('Create the first administrator. Registration will close automatically after this account is saved.','success');
  }else{
   message('Database connected. Enter your username and password to sign in.','success');
   try{await api('/api/me');message('Already signed in. Opening dashboard…','success');location.assign('/');}catch{}
  }
 }catch(error){message('Cannot check account setup: '+errorText(error),'error');$('submit-login').disabled=true;}
})();
