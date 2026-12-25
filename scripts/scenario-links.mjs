import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const live=process.argv.includes('--live')
const origin=live?'https://viewx.us':'http://127.0.0.1:8787'
const prefix='artifacts/growth/013-'+(live?'live-':'')
const cases=JSON.parse(readFileSync('docs/growth/evidence/013/queries.json','utf8'))
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 for(const [region,path,endpoint,topic,tool] of [['cn','/','personas','buyer','/cn/fit/'],['us','/us/library/','library','applicant','/us/video/']]){
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
  let starts=0
  page.setDefaultTimeout(23000)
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
  await page.locator(region==='cn'?'.persona':'#profiles article').first().waitFor()
  const input=page.locator('input[type=search]')
  const {q}=cases.find(c=>c.topic===topic)
  const pending=page.waitForResponse(r=>{
    const url=new URL(r.url())
    return url.pathname==='/api/'+endpoint&&url.searchParams.get('q')===q
  })
  await input.fill(q)
  if(region==='us')await page.locator('#search').click()
  const result=await (await pending).json()
  const links=page.locator(region==='cn'?'.persona a.scenario-link':'#profiles article a.scenario-link')
  await links.nth(2).waitFor()
  assert.equal(await links.count(),3)
  for(const [index,p] of result.items.entries()){
   const link=new URL(await links.nth(index).evaluate(n=>n.href))
   assert.equal(link.origin,origin)
   assert.equal(link.pathname,tool)
   assert.equal(link.searchParams.get('id'),p.id)
   assert.equal(link.searchParams.get('src'),'qa')
   const text=await links.nth(index).evaluate(a=>a.closest('article').innerText)
   assert.ok(text.includes(p.match.example.task))
  }
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:width===320?780:920})
   await links.first().evaluate(a=>a.closest('article').scrollIntoView({block:'center',behavior:'instant'}))
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await page.screenshot({path:prefix+region+'-results-'+width+'.png',animations:'disabled'})
  }
  const id=result.items[0].id
  await links.first().click()
  await page.locator('[data-id="'+id+'"][aria-pressed=true]').waitFor()
  assert.equal(starts,region==='cn'?1:0)
  assert.deepEqual(errors,[])
  console.log(region,id,'selected from search')
  await page.close()
 }
}finally{await browser.close()}
