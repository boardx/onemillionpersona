import {readdirSync, readFileSync, existsSync} from 'node:fs'
import assert from 'node:assert/strict'

function checkText(record, fields, label) {
  for (const key of fields) {
    assert.ok(typeof record?.[key] === 'string' && record[key].trim().length > 6, label + '.' + key)
  }
}

function checkMarket(record, region, label) {
  checkText(record, ['buyer', 'personaChange', 'uxChange', 'acquisition', 'validation'], label)
  assert.ok(Array.isArray(record.competitors) && record.competitors.length >= 2, label + '.competitors')
  const hosts = new Set()
  for (const [i, entry] of [record.market, ...record.competitors].entries()) {
    const key = label + (i === 0 ? '.market' : '.competitors[' + (i - 1) + ']')
    assert.ok(typeof entry?.url === 'string' && URL.canParse(entry.url), key + '.url')
    const url = new URL(entry.url)
    assert.equal(url.protocol, 'https:', key + '.url')
    assert.ok(typeof entry.observed === 'string' && entry.observed.trim().length >= 10, key + '.observed')
    if (i > 0) hosts.add(url.hostname.replace(/^www\./, '').replace(/\.$/, ''))
  }
  assert.ok(hosts.size >= 2, label + ' requires two distinct competitor hosts')
  const limit = region === 'CN' ? 4000 : 2000
  assert.ok(Array.isArray(record.personaIds) && record.personaIds.length > 0, label + '.personaIds')
  for (const id of record.personaIds) {
    assert.ok(typeof id === 'string' && id.startsWith(region + '-') && /^\d{4}$/.test(id.slice(3))
      && Number(id.slice(3)) >= 1 && Number(id.slice(3)) <= limit, label + '.personaIds ' + id)
  }
}

function checkResearch(markets, region, round) {
  const expected = 'docs/growth/' + round + '-' + region + '-research.md'
  assert.equal(markets?.[region]?.research, expected, round + ' markets.' + region + '.research')
  const report = readFileSync(expected, 'utf8').trim()
  const prose = report.replace(/^#.*$/gm, '').replace(/https?:\/\/[^\s)]+/g, '').trim()
  assert.ok(prose.length >= 10 && /https:\/\/[^\s/)]+\.[^\s/)]+/i.test(report),
    expected + ' needs findings and public source links')
  return report
}

const path='docs/growth/rounds'
const files=readdirSync(path).filter(p=>/^\d{3}\.json$/.test(p)).sort()
assert.ok(files.length<=100)
const versions=new Set()
let first=null,last=null
for(const [idx,file] of files.entries()){
  const n=idx+1
  assert.equal(file,String(n).padStart(3,'0')+'.json','Round numbers must be consecutive')
  const r=JSON.parse(readFileSync(path+'/'+file,'utf8'))
  assert.equal(r.round,n)
  checkText(r, ['date', 'decision', 'hypothesis', 'next'], file)
  checkMarket(r, 'CN', file)
  // Starting with 004, both markets share one deployment and one metrics snapshot.
  if (n >= 4) {
    checkMarket(r.markets?.us, 'US', file + '.markets.us')
    const round = file.slice(0, 3)
    const cn = checkResearch(r.markets, 'cn', round)
    const us = checkResearch(r.markets, 'us', round)
    assert.notEqual(cn, us, file + ' requires independent CN and US research')
  }
  if(n>=11){
    // A release and the commercial decisions it tests count as a single round.
    // A price decision can retain the current price. It is not approval to change billing.
    checkText(r.business,['model','product','operations','gtm','pricing','measure'],file+'.business')
    assert.ok(existsSync('docs/growth/'+file.slice(0,3)+'-verification.md'),file+' verification')
    for(const key of ['previewed','drafted','probed','estimated']){
      assert.ok(Number.isSafeInteger(r.metrics[key])&&r.metrics[key]>=0,key)
    }
  }
  assert.ok(r.files.length>=2&&r.files.every(f=>/^(server|public)\//.test(f)&&!f.includes('..')&&existsSync(f)))
  assert.ok(r.files.some(f=>f.startsWith('public/'))&&r.files.some(f=>f.startsWith('server/')))
  assert.ok(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(r.version)&&!versions.has(r.version),
    file + ' requires a distinct verified deployment')
  versions.add(r.version)
  const m=r.metrics
  for(const field of ['opened','activated','pricing','checkout','buyers','uxCount','orders','grossUsd']){
    assert.ok(Number.isSafeInteger(m[field])&&m[field]>=0,field)
  }
  assert.ok(m.uxCount===0?m.uxAverage===null:typeof m.uxAverage==='number'&&m.uxAverage>=1&&m.uxAverage<=10)
  if(m.orders>0&&m.grossUsd>0&&first===null)first=n
  last=m
}
console.log(JSON.stringify({completed:files.length,remaining:100-files.length,next:files.length===100?null:files.length+1,
  firstObservedLiveRound:first,latest:last,uxTargetSupported:!!(last?.uxCount>=30&&last?.uxAverage>=9)},null,2))
