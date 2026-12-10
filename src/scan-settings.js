// Installation-wide, administrator-controlled origin policy.
// A missing row retains legacy host-supplied origin restrictions for upgrades;
// once saved in the GUI, the database settings become authoritative.
export function validateScanSettings(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||!Array.isArray(input.allowedOrigins))throw Object.assign(new Error('Provide an array of allowed origins'),{status:400});
 if(input.allowedOrigins.length>50)throw Object.assign(new Error('Maximum 50 allowed origins'),{status:400});
 const origins=[];
 for(const candidate of input.allowedOrigins){
  if(typeof candidate!=='string'||candidate.length>220||candidate!==candidate.trim())throw Object.assign(new Error('Invalid allowed origin'),{status:400});
  let parsed;
  try{parsed=new URL(candidate);}catch{throw Object.assign(new Error('Invalid allowed origin URL'),{status:400});}
  if(!['http:','https:'].includes(parsed.protocol)||parsed.origin!==candidate||parsed.username||parsed.password||parsed.hash||parsed.search||parsed.pathname!=='/'||!parsed.hostname)throw Object.assign(new Error('Use exact HTTP(S) origins without paths or credentials'),{status:400});
  if(origins.includes(candidate))throw Object.assign(new Error('Duplicate allowed origin'),{status:400});
  origins.push(candidate);
 }
 return {allowedOrigins:origins};
}
export function readScanSettings(row,legacy=[]){
 if(!row)return {allowedOrigins:[...legacy]};
 try{return validateScanSettings(JSON.parse(row.body));}catch{return {allowedOrigins:[...legacy]};}
}
