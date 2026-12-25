// Only a private summary. Exclude QA traffic, ignore subscriptions and unrelated merchants.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {OWNER_TOKEN}=JSON.parse(readFileSync('data/owner.json','utf8'))
assert.ok(OWNER_TOKEN?.length>=32)
const response=await fetch('https://viewx.us/api/owner',{
  headers:{authorization:'Bearer '+OWNER_TOKEN},redirect:'error',signal:AbortSignal.timeout(25000)})
if(!response.ok)throw Error('运营读取失败 HTTP '+response.status)
const {operations:o}=await response.json()
assert.ok(o.audit.ok&&o.audit.total===10000&&o.growth?.total&&Array.isArray(o.packs))
const {orders,grossUsd}=o.packs.find(row=>row.mode==='live')??{orders:0,grossUsd:0}
const liveHistory=o.packsByYear?.filter(r=>r.mode==='live')
if(liveHistory){
  assert.equal(liveHistory.reduce((n,r)=>n+r.orders,0),orders)
  assert.equal(liveHistory.reduce((n,r)=>n+r.grossUsd,0),grossUsd)
}
// Before Jan 1 or without reporting support the annual result is unknown.
// These are booked gross sales only. Eligibility, refunds, and costs need review.
const year2027=liveHistory && new Date().getUTCFullYear()>=2027
  ? liveHistory.find(r=>r.year==='2027')??{orders:0,grossUsd:0} : null
console.log(JSON.stringify({time:new Date().toISOString(),metrics:{...o.growth.total,orders,grossUsd},
  liveHistory,year2027,bySource:o.growth.bySource,qa:o.growth.qa,profiles:o.audit.total},null,2))
