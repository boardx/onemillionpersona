import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
const probes=JSON.parse(readFileSync('docs/growth/evidence/010/unseen.json','utf8'))
const live=process.argv.includes('--live')
const origin=live?'https://viewx.us':'http://127.0.0.1:8787'
const prefix='artifacts/growth/010-'+(live?'live-':'')
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const errors=[]
try{
 for(const [region,path,topic,endpoint] of [['cn','/','buyer','personas'],['us','/us/library/','hiring','library']]){
  const page=await browser.newPage({viewport:{width:320,height:720},serviceWorkers:'block'})
  let starts=0
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const r=route.request()
    if(new URL(r.url()).origin===origin&&r.method()==='GET')return route.continue()
    if(region==='cn'&&!starts&&r.method()==='POST'&&r.url()===origin+'/api/start'&&r.postDataJSON().source==='qa'){
      starts++
      return route.continue()
    }
    errors.push('unexpected request '+r.method()+' '+new URL(r.url()).pathname)
    return route.abort()
  })
  await page.goto(origin+path+'?src=qa')
  await page.locator(region==='cn'?'.persona':'#profiles article').first().waitFor()
  const input=page.locator('input[type=search]')
  const editor=page.locator('.long-query textarea')
  const q=probes.find(t=>t.topic===topic).q
  assert.equal(await input.getAttribute('maxlength'),'480')
  await input.fill(q)
  await page.locator('.long-query button:first-child').click()
  assert.equal(await editor.inputValue(),q)
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:width===320?720:875})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.screenshot({path:prefix+region+'-editor-'+width+'.png'})
  }
  await editor.fill('modified')
  await editor.press('Escape')
  assert.equal(await input.inputValue(),q)
  await input.evaluate(node=>{
    node.select()
    const clipboardData=new DataTransfer()
    clipboardData.setData('text/plain','x'.repeat(485))
    node.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))
  })
  assert.equal((await editor.inputValue()).length,485)
  const apply=page.locator('.apply-query')
  assert.ok(await apply.isDisabled())
  await editor.fill(q)
  const [res]=await Promise.all([page.waitForResponse(response=>{
    const url=new URL(response.url())
    return url.pathname==='/api/'+endpoint&&url.searchParams.get('q')===q
  }),apply.click()])
  assert.equal(res.status(),200)
  const {items}=await res.json()
  assert.equal(items.length,3)
  assert.ok(items.every(p=>p.fieldStudy?.topic===topic))
  assert.equal(await input.inputValue(),q)
  assert.equal(starts,region==='cn'?1:0)
  console.log(region,topic,'editing, cancel, oversized paste, complete query and roles verified.')
  await page.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
