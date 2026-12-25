import { readFileSync } from 'node:fs'
const {OWNER_TOKEN}=JSON.parse(readFileSync('data/owner.json','utf8'))
const res=await fetch('https://viewx.us/api/owner',{headers:{authorization:'Bearer '+OWNER_TOKEN},redirect:'error',signal:AbortSignal.timeout(25000)})
if(!res.ok)throw Error('运营状态不可用，HTTP '+res.status)
const {payments,operations}=await res.json()
console.log(JSON.stringify({payments,...operations,logs:operations.logs.slice(0,3)},null,2))
