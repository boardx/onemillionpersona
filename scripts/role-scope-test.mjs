import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cnRoleStep} from '../server/rolestep-cn.mjs'
import {usRoleStep} from '../server/rolestep-us.mjs'
const steps={...cnRoleStep,...usRoleStep}
const queries=JSON.parse(readFileSync('docs/growth/evidence/015/queries.json','utf8'))
const live=process.argv.includes('--live')
const origin=live?'https://viewx.us':'http://127.0.0.1:8787'
const prefix='artifacts/growth/015-'+(live?'live-':'')
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 for(const [region,path,endpoint,container] of [['cn','/','personas','.persona'],['us','/us/library/','library','#profiles article']]){
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
  let starts=0
  page.setDefaultTimeout(24000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const r=route.request(),url=new URL(r.url())
    if(url.origin===origin&&r.method()==='GET')return route.continue()
    if(region==='cn'&&url.origin===origin&&!starts&&url.pathname==='/api/start'&&r.method()==='POST'&&r.postDataJSON().source==='qa'){
      starts++
      return route.continue()
    }
    errors.push(r.method()+' '+url.pathname)
    return route.abort()
  })
  await page.goto(origin+path+'?src=qa')
  const cards=page.locator(container)
  await cards.first().waitFor()
  let first=true
  for(const {q,topic} of queries.filter(c=>c.region===region)){
    const pending=page.waitForResponse(r=>{
      const url=new URL(r.url())
      return url.pathname==='/api/'+endpoint&&url.searchParams.get('q')===q
    })
    await page.locator('input[type=search]').fill(q)
    if(region==='us')await page.locator('#search').click()
    const {items}=await (await pending).json()
    assert.equal(items.length,3)
    await page.waitForFunction(({selector,expected})=>document.querySelector(selector)?.textContent===expected,{selector:container+' [data-role-field=did]',expected:steps[items[0].id].did})
    for(const [i,p] of items.entries()){
     assert.equal(p.fieldStudy.topic,topic)
     const step=steps[p.id]
     const card=cards.nth(i)
     const scope=card.locator('details.role-scope')
     assert.equal(await card.locator('[data-role-field=did]').innerText(),step.did)
     const summary=scope.locator('summary')
     if(i%2)await summary.press('Enter')
     else await summary.click()
     const hidden=scope.locator('[data-role-field=notKnown]')
     await hidden.waitFor()
     assert.equal(await hidden.innerText(),step.notKnown)
     if(first){
      for(const width of [320,390,1280]){
        await page.setViewportSize({width,height:width===320?780:920})
        await scope.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}))
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
        await page.screenshot({path:prefix+region+'-roles-'+width+'.png',animations:'disabled'})
      }
      first=false
     }
     await summary.press('Space')
     await hidden.waitFor({state:'hidden'})
    }
  }
  await page.goto(origin+'/'+region+'/probes/?src=qa')
  await page.locator('.handoff summary').click()
  assert.equal(await page.locator('.handoff dd').count(),2)
  assert.equal(await page.locator('#role-rehearsal').evaluate(n=>new URL(n.href).searchParams.get('src')),'qa')
  assert.equal(starts,region==='cn'?1:0)
  assert.deepEqual(errors,[])
  console.log(region,'4 searches, 12 role checks and public exercise passed')
  await page.close()
 }
}finally{await browser.close()}
