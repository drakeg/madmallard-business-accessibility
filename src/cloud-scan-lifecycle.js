import {all,one,execute} from './cloud-db.js';

// Vercel can stop a function mid-scan. There is no in-memory busy flag across
// invocations, so recover a stale job using the durable lease, not process state.
export const SCAN_LEASE_MS=150_000;

export async function recoverInterruptedScans(db,now=Date.now()){
 const lease=await one(db,'SELECT audit_id,expires FROM scan_lease WHERE id=1');
 if(lease&&Number(lease.expires)<=now)await execute(db,'DELETE FROM scan_lease WHERE id=1 AND audit_id=? AND expires<=?',[lease.audit_id,now]);
 const running=await all(db,"SELECT body FROM audits WHERE json_extract(body,'$.state')='running'");
 let recovered=0;
 for(const row of running){
  const audit=JSON.parse(row.body);
  // A legitimately active scan should never be marked failed.
  if(lease&&lease.audit_id===audit.id&&Number(lease.expires)>now)continue;
  // This conditional update avoids overwriting a scan that just completed.
  const replacement={...audit,state:'failed',stage:'Interrupted',error:'The scan was interrupted or exceeded the hosting time limit. Start a new audit to retry.',finishedAt:new Date(now).toISOString()};
  // Recheck the lease in the same SQL statement that changes the audit. Another
  // invocation may have claimed this job after our earlier lease read.
  const result=await execute(db,
   "UPDATE audits SET body=? WHERE id=? AND json_extract(body,'$.state')='running' AND NOT EXISTS (SELECT 1 FROM scan_lease WHERE id=1 AND audit_id=? AND expires>?)",
   [JSON.stringify(replacement),audit.id,audit.id,now]);
  recovered+=Number(result.rowsAffected)>0?1:0;
 }
 return recovered;
}

export async function setScanProgress(db,id,stage){
 const row=await one(db,'SELECT body FROM audits WHERE id=?',[id]);if(!row)return false;
 const current=JSON.parse(row.body);if(current.state!=='running')return false;
 // Only the job holding a still-valid lease can advance scan progress.
 const result=await execute(db,
  "UPDATE audits SET body=? WHERE id=? AND json_extract(body,'$.state')='running' AND EXISTS (SELECT 1 FROM scan_lease WHERE id=1 AND audit_id=? AND expires>?)",
  [JSON.stringify({...current,stage}),id,id,Date.now()]);
 return Number(result.rowsAffected)>0;
}

// A timed-out job may still finish after its lease expires or a new scan starts.
// Terminal state changes must be conditional on *both* an active lease owned
// by this audit and the audit still running. This is one atomic SQL statement
// so a late result cannot resurrect a recovered/failed or deleted report.
export async function finishScan(db,audit,{now=Date.now()}={}){
 if(!['complete','failed'].includes(audit?.state))throw new Error('Invalid terminal scan state');
 const result=await execute(db,
  "UPDATE audits SET body=? WHERE id=? AND json_extract(body,'$.state')='running' AND EXISTS (SELECT 1 FROM scan_lease WHERE id=1 AND audit_id=? AND expires>?)",
  [JSON.stringify({...audit,finishedAt:new Date(now).toISOString()}),audit.id,audit.id,now]);
 return Number(result.rowsAffected)===1;
}
