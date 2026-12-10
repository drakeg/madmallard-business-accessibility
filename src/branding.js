// One identity per installation. An agency can deploy multiple independent
// installations without the security/cost complexity of a shared multi-tenant DB.
export const DEFAULT_BRAND=Object.freeze({businessName:'Your agency',productName:'Accessibility & SEO Workbench',primaryColor:'#176647',accentColor:'#885818',supportEmail:'',logoDataUrl:''});
const bad=reason=>{throw Object.assign(new Error(reason),{status:400});};
function validColor(value){if(typeof value!=='string'||!/^#[0-9a-fA-F]{6}$/.test(value))bad('Colors must be six-digit hex values');return value.toLowerCase();}
function contrastWithWhite(hex){const nums=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);return 1/(0.2126*nums[0]+0.7152*nums[1]+0.0722*nums[2]+0.05)*1.05;}
export function validateBrand(input){
 if(!input||typeof input!=='object'||Array.isArray(input))bad('Invalid branding settings');
 const businessName=String(input.businessName??'').trim();
 const productName=String(input.productName??'').trim();
 if(businessName.length<2||businessName.length>80||productName.length<2||productName.length>80)bad('Names must be between 2 and 80 characters');
 const primaryColor=validColor(input.primaryColor),accentColor=validColor(input.accentColor);
 if(contrastWithWhite(primaryColor)<4.5||contrastWithWhite(accentColor)<4.5)bad('Brand colors must have at least 4.5:1 contrast with white');
 const supportEmail=String(input.supportEmail??'').trim();
 if(supportEmail.length>120||(supportEmail&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(supportEmail)))bad('Enter a valid support email address');
 const logoDataUrl=String(input.logoDataUrl??'');
 if(logoDataUrl){
  const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(logoDataUrl);
  if(!match||logoDataUrl.length>22000)bad('Logo must be a PNG, JPEG or WebP image smaller than 16 KB');
  const bytes=Buffer.from(match[2],'base64');
  if(bytes.length>16000||!bytes.length)bad('Logo image is too large');
  const valid=match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):match[1]==='jpeg'?bytes.subarray(0,3).equals(Buffer.from([255,216,255])):bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
  if(!valid)bad('Invalid logo image contents');
 }
 return {businessName,productName,primaryColor,accentColor,supportEmail,logoDataUrl};
}
export function readBrandRow(row){if(!row)return {...DEFAULT_BRAND};try{return validateBrand(JSON.parse(row.body));}catch{return {...DEFAULT_BRAND};}}
