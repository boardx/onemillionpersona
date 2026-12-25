// Fixed list of probes. Public tests use synthetic queries, QA starts and no submissions.
// Run sequential suites in small groups, keeping Cloudflare's write limits intact.
import {spawn} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const [round,scope]=process.argv.slice(2)
assert.ok(/^\d{3}$/.test(round) && +round>0 && +round<=100)
assert.ok(['live','local'].includes(scope))
const live=scope==='live'
const output='tmp/'+round+'-'+scope
mkdirSync(output,{recursive:true})
const jobs = [
  ['library-probes','role-probes','fresh-probes','fresh-probes --holdout','exclusions-smoke','library-smoke','vector-smoke'],
  ['preview-test','retail-test','roles-test','library-test','query-editor-test','probes-test'],
  ['dual-test','expert-test','field-test']
]
if (+round >= 12) jobs[2].push('screeners-test')
if (+round >= 13) jobs[2].push('scenarios-test','scenario-links')
if (+round >= 14) jobs[1].push('decisions-test')
if (+round >= 15) jobs[2].push('role-scope-test')
if (+round >= 16) jobs[1].push('expert-search-test')
if (+round >= 17) jobs[2].push('expert-follow-test','expert-search-test --cases')
if (+round >= 18) jobs[1].push('quick-scan-test')
if (+round >= 19) jobs[0].push('labs-test','lab-search-test')
if (live) {
  jobs[0].push('production-test','domain-test')
  jobs[2].push('check-site')
} else {
  jobs[0].push('limits-test','workspace-test')
}
const completed=[]
function run(cmd){
 const [name,...flags]=cmd.split(' ')
 const filename=cmd.replaceAll(' ','_')
 if(live && name==='vector-smoke')flags.push('https://viewx.us')
 else if(live && !['check-site','production-test','domain-test'].includes(name))flags.push('--live')
 const proc=spawn(process.execPath,['scripts/'+name+'.mjs',...flags],{env:{...process.env,BASE:'http://127.0.0.1:8787'},stdio:['ignore','pipe','pipe']})
 let log=''
 proc.stdout.on('data',s=>log+=s)
 proc.stderr.on('data',s=>log+=s)
 return new Promise((resolve,reject)=>{
   proc.on('error',reject)
   proc.on('close',code=>{
     const path=output+'/'+filename+'.txt'
     writeFileSync(path,log)
     if(code!==0){console.error(cmd,log.slice(-900));return reject(Error('Failed '+path))}
     try{
       if(live && name.endsWith('-probes'))assert.equal(log,readFileSync('tmp/'+round+'-local/'+filename+'.txt','utf8'),cmd+' search drift')
       console.log('OK',scope,cmd)
       completed.push(cmd)
       resolve()
     }catch(err){reject(err)}
   })
 })
}
const results=await Promise.allSettled(jobs.map(async group=>{for(const cmd of group)await run(cmd)}))
const errors=results.filter(r=>r.status==='rejected')
if(errors.length)throw new AggregateError(errors.map(r=>r.reason),'One or more release checks failed')
writeFileSync(output+'/verified.json',JSON.stringify({round,scope,at:new Date().toISOString(),completed:completed.sort()},null,2)+'\n')
console.log('Verified',completed.length,'checks for',round,scope)
