import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { registerHooks } from 'node:module'
import { sourceOf, validGrowthInput, catalogGrowth, workspaceGrowth } from '../server/growth.mjs'

// Exercise the real Worker, Workspace and Catalog in process. Only stub the runtime
// base class and Stripe pack adapter. No credentials or network are needed.
const hooks = registerHooks({
  resolve(specifier,context,next) {
    if(specifier === 'cloudflare:workers') return {
      url:'data:text/javascript,export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}',shortCircuit:true,
    }
    if(specifier === './packs.mjs') return {
      url:'data:text/javascript,export const initPacks=env=>env.fixtures',shortCircuit:true,
    }
    return next(specifier,context)
  },
})
const {default:worker,Workspace,Catalog} = await import('../server/index.mjs')
hooks.deregister()

function storage(t) {
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  return {
    sql:{exec(sql,...args){
      if(!args.length && /^\s*CREATE/i.test(sql)) return db.exec(sql)
      const statement=db.prepare(sql)
      if(statement.columns().length) return {toArray:()=>statement.all(...args)}
      return {rowsWritten:statement.run(...args).changes}
    }},
    transactionSync:fn=>fn(),
    setAlarm:async()=>{},
  }
}
function setup(t,mode='off') {
  const spaces=new Map()
  const calls=[]
  const pending=[]
  const ctx=id=>({
    id:{equals:other=>other===id},
    storage:storage(t), blockConcurrencyWhile:fn=>pending.push(fn()), waitUntil:p=>pending.push(p),
  })
  const fixtures={mode,enabled:mode!=='off',
    create:async()=>({url:'https://checkout.stripe.com/offline',id:'fake_'+crypto.randomUUID()}),
    check:async()=>({status:'paid'}),
  }
  const env={
    fixtures,WRITES:{limit:async()=>({success:true})},
    LEDGER:{getByName:()=>({status:()=>({plan:'free'})})},
    SPACES:{idFromName:id=>id,getByName(id){
      if(!spaces.has(id)) spaces.set(id,new Workspace(ctx(id),env))
      return spaces.get(id)
    }},
  }
  const catalog=new Catalog(ctx('catalog'),env)
  const add=catalog.growth.bind(catalog)
  catalog.growth=(...args)=>{calls.push(args);return add(...args)}
  env.CATALOG={getByName:()=>catalog}
  let cookie=''
  async function post(path,body={}) {
    const request=new Request('https://local.invalid/api/'+path,{
      method:'POST', headers:{'Content-Type':'application/json','X-Persona-App':'1',cookie},body:JSON.stringify(body),
    })
    const response=await worker.fetch(request,env,{waitUntil:p=>pending.push(p)})
    if(response.headers.get('set-cookie')) cookie=response.headers.get('set-cookie').split(';')[0]
    await Promise.all(pending.splice(0))
    return response.json()
  }
  return {post,stats:()=>catalog.snapshot().growth,catalog,calls,fixtures,env}
}

test('source allowlist and strict client events exclude arbitrary data',()=>{
  assert.equal(sourceOf(undefined),'direct')
  for (const v of ['https://some-source.invalid','__proto__','QA',null,[],{},false]) assert.equal(sourceOf(v),'other')
  for (const v of [0,-1,1.5,11,'10',true,null,{},Infinity]) assert.equal(validGrowthInput({event:'score',score:v}),false)
  for (const event of ['opened','activated','buyers','checkout','__proto__']) assert.equal(validGrowthInput({event}),false)
  assert.equal(validGrowthInput({event:'pricing',id:'x'}),false)
  assert.equal(validGrowthInput({event:'score',score:8,source:'qa'}),false)
})

test('annual fulfillment cohorts match lifetime sales and keep test packs separate', t=>{
  const ctx={storage:storage(t)}
  const catalog=new Catalog(ctx,{})
  for(const [receipt,day,mode] of [
    ['a','2026-12-31','live'],['b','2027-01-01','live'],
    ['c','2027-12-30','test'],['d','2027-12-31','live'],
  ])ctx.storage.sql.exec('INSERT INTO pack_sales VALUES (?,?,?)',receipt,day,mode)
  catalog.recordSale('b','live')
  const {packs,packsByYear}=catalog.snapshot()
  assert.equal(packs.find(r=>r.mode==='live').grossUsd,57)
  assert.deepEqual(packsByYear.map(r=>[r.year,r.mode,r.orders,r.grossUsd]),[
    ['2026','live',1,19],['2027','live',2,38],['2027','test',1,19],
  ])
})

test('first source survives refresh, backup and restore; one activation and one UX vote',async t=>{
  const {post,stats,calls}=setup(t)
  assert.equal((await post('growth',{event:'pricing'})).status,401)
  assert.equal((await post('start',{source:'cn-price'})).uxScored,false)
  await post('start',{source:'qa'})
  assert.equal((await post('growth',{event:'buyers'})).status,400)
  assert.equal((await post('growth',{event:'score',score:1})).status,409)
  assert.equal((await post('growth',{event:'pricing'})).recorded,true)
  assert.equal((await post('growth',{event:'pricing'})).recorded,false)
  await post('studies',{ids:[],question:'失败请求'})
  assert.equal(stats().total.activated,0)
  const question={ids:['CN-0001'],question:'仅限本工作区的文字',localOnly:true}
  const result=await post('studies',question)
  assert.ok(result.id)
  await post('studies',question)
  await post('studies',{id:result.id,question:'追问',localOnly:true})
  const scores = await Promise.all([1,10].map(score=>post('growth',{event:'score',score})))
  assert.equal(scores.filter(row=>row.recorded).length,1)
  const {key}=await post('backup')
  await post('logout')
  await post('restore',{key})
  assert.equal((await post('start',{source:'example'})).uxScored,true)
  assert.equal((await post('growth',{event:'score',score:9})).recorded,false)
  assert.deepEqual(stats().bySource['cn-price'],stats().total)
  assert.equal(stats().qa.opened,0)
  assert.equal(stats().total.uxCount,1)
  assert.deepEqual(calls.map(c=>c.slice(0,2)),['opened','pricing','activated','score'].map(stage=>['cn-price',stage]))
  assert.ok([1,10].includes(stats().total.uxAverage))
  assert.equal(calls.every(c=>c.length===3 && typeof c[2]==='number'),true)
})

test('only hosted checkout responses and live first payments advance the funnel; repeat orders still counted',async t=>{
  for(const mode of ['test','live']) {
    const {post,stats,catalog,fixtures}=setup(t,mode)
    await post('start')
    assert.equal((await post('pack/start')).status,400)
    await post('backup')
    const create=fixtures.create
    fixtures.create=async()=>{throw Error('offline')}
    await post('pack/start')
    assert.equal(stats().total.checkout,0)
    fixtures.create=create
    for(let order=1;order<=2;order++){
      assert.ok((await post('pack/start')).url)
      assert.equal(stats().total.buyers,mode==='live' && order===2?1:0)
      assert.equal((await post('pack/refresh')).balance,order*20)
    }
    assert.equal(stats().total.checkout,1)
    assert.equal(stats().total.buyers,mode==='live'?1:0)
    assert.equal(catalog.snapshot().packs.find(p=>p.mode===mode).orders,2)
  }
})

test('QA is isolated; averages are weighted by workspaces, AI budget remains independent',t=>{
  const {catalog,stats,env}=setup(t)
  env.AI={}
  for(let i=0;i<22;i++){
    catalog.growth('qa','opened',0)
    assert.equal(catalog.reserveAI(),i<20)
  }
  catalog.growth('qa','score',2)
  catalog.growth('search','score',10)
  catalog.growth('search','score',9)
  catalog.growth('share','score',1)
  catalog.growth('wrong-source','opened')
  catalog.growth('search','score',0)
  catalog.growth('share','score',12)
  assert.equal(stats().qa.opened,22)
  assert.equal(stats().qa.uxAverage,2)
  assert.equal(stats().total.opened,0)
  assert.equal(stats().total.uxAverage,6.67)
  assert.equal(stats().bySource.search.uxAverage,9.5)
  assert.equal(stats().bySource.example.uxAverage,null)
})

test('legacy workspace uses other, interrupted aggregate write never repeats a claimed stage',async t=>{
  const s=storage(t)
  s.sql.exec('CREATE TABLE reports(id INTEGER); INSERT INTO reports VALUES (1)')
  const global=catalogGrowth(storage(t).sql)
  const sent=[]
  const env={CATALOG:{getByName:()=>({growth(...args){
    sent.push(args)
    global.add(...args)
    throw Error('acknowledgement lost')
  }})}}
  const ctx={storage:s,waitUntil:()=>{}}
  const old=workspaceGrowth(ctx,env)
  assert.equal(old.submit({event:'score',score:8}).recorded,true)
  const restart=workspaceGrowth(ctx,env)
  assert.equal(restart.submit({event:'score',score:2}).recorded,false)
  assert.deepEqual(sent,[['other','score',8]])
  assert.equal(global.snapshot().bySource.other.uxAverage,8)
  assert.equal(global.snapshot().total.opened,0)
})

test('discovery counters accept fixed stages only, once per workspace, before report or purchase',async t=>{
  for (const source of ['techtools','muming','qa','cn-library','qwenai','findaitools']){
    const {post,stats,calls}=setup(t)
    await post('start',{source})
    for (const event of ['previewed','drafted','probed','estimated','screened']) {
      assert.equal((await post('growth',{event,q:'private search'})).status,400)
      assert.equal((await post('growth',{event,ids:['CN-0009']})).status,400)
      assert.equal((await post('growth',{event})).recorded,true)
      assert.equal((await post('growth',{event})).recorded,false)
      assert.equal(stats().total[event],source==='qa'?0:1)
      assert.equal(stats().qa[event],source==='qa'?1:0)
    }
    assert.equal(stats().total.activated,0)
    assert.equal(stats().total.checkout,0)
    assert.equal((await post('growth',{event:'score',score:10})).status,409)
    assert.deepEqual(calls.map(c=>c[1]),['opened','previewed','drafted','probed','estimated','screened'])
  }
})
test('preexisting growth totals remain available when discovery counters start',t=>{
  const sql=storage(t).sql
  const before=catalogGrowth(sql)
  before.add('direct','opened')
  const upgraded=catalogGrowth(sql)
  assert.equal(upgraded.snapshot().total.previewed,0)
  upgraded.add('search','drafted')
  assert.equal(upgraded.snapshot().total.opened,1)
  assert.equal(upgraded.snapshot().bySource.search.drafted,1)
  assert.equal(upgraded.snapshot().total.drafted,1)
  upgraded.add('qa','screened')
  upgraded.add('search','screened')
  assert.equal(upgraded.snapshot().total.screened,1)
  upgraded.add('search','estimated')
  upgraded.add('search','probed')
  upgraded.add('direct','estimated')
  assert.equal(upgraded.snapshot().total.estimated,2)
  assert.equal(upgraded.snapshot().bySource.search.drafted,1)
  assert.equal(upgraded.snapshot().bySource.search.probed,1)
})
