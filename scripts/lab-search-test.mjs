import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const queries=JSON.parse(readFileSync('docs/growth/evidence/019/queries.json','utf8'))
const live=process.argv.includes('--live')
const origin=live?'https://viewx.us':'http://127.0.0.1:8787'
const prefix='artifacts/growth/019-'+(live?'live-':'')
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
    const host=region==='cn'?'/cn/change/':'/us/drop/'
    const labs=page.locator('[data-lab]')
    await page.waitForFunction(id=>document.querySelector('[data-lab]')?.dataset.lab===id,items[0].id)
    assert.equal(await labs.count(),3)
    for(const [i,p] of items.entries()){
      const node=labs.nth(i)
      assert.ok((await node.innerText()).includes(p.match.lab.clue))
      const link=new URL(await node.locator('a').first().getAttribute('href'),origin)
      assert.equal(link.pathname,host)
      assert.equal(link.searchParams.get('id'),p.id)
      assert.equal(link.searchParams.get('src'),'qa')
      assert.equal(await node.locator('[data-role-field], .pick, [data-id]').count(),0)
    }
    if(first){
      await labs.first().scrollIntoViewIfNeeded()
      await page.screenshot({path:prefix+region+'-lab-search-390.png',animations:'disabled'})
      first=false
    }
  }
  await page.locator('[data-lab] a').first().click()
  await page.locator('#question').waitFor()
  assert.equal(starts,region==='cn'?1:0)
  assert.deepEqual(errors,[])
  console.log(region,'4 searches with 12 links, no submissions')
  await page.close()
 }
}finally{await browser.close()}
