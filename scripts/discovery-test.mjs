// Local only. No production origin, remote bindings or payment endpoints.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {retailInterview} from '../public/panels.js'
import {cnCases} from '../server/library.mjs'
const base='http://127.0.0.1:8787'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const page=await browser.newPage({serviceWorkers:'block'})
page.setDefaultTimeout(12000)
const events=[],writes=[],errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('response',res=>{if(res.status()>=400)errors.push(res.status()+' '+res.url())})
await page.route('**/*',route=>{
  const req=route.request()
  const url=new URL(req.url())
  if(url.origin===base){
    if(req.method()==='GET')return route.continue()
    if(req.method()==='POST'&&['/api/start','/api/growth','/api/studies'].includes(url.pathname)){
      writes.push(url.pathname)
      if(url.pathname==='/api/growth')events.push(req.postDataJSON())
      return route.continue()
    }
  }
  errors.push('Unexpected request '+url.origin+url.pathname)
  return route.abort()
})
try{
  const wait=action=>page.waitForResponse(r=>r.url()===base+'/api/'+action&&r.request().method()==='POST')
  const [start,preview]=await Promise.all([wait('start'),wait('growth'),page.goto(base+'/?src=cn-library#demo/buyer')])
  assert.equal((await start.json()).used,0)
  assert.equal(preview.status(),200)
  const [opened]=await Promise.all([wait('growth'),page.locator('details.screener summary').click()])
  assert.equal(opened.status(),200)
  await page.locator('details.screener summary').click()
  await page.locator('[data-lens=alternative]').click()
  const [draft]=await Promise.all([wait('growth'),page.locator('[data-action=preview-draft]').click()])
  assert.equal(draft.status(),200)
  assert.deepEqual(events,[{event:'previewed'},{event:'screened'},{event:'drafted'}])
  assert.deepEqual(writes,['/api/start','/api/growth','/api/growth','/api/growth'])
  assert.equal(await page.inputValue('#research textarea[name=question]'),retailInterview)
  const [result]=await Promise.all([wait('studies'),page.locator('#research [type=submit]').click()])
  const report=await result.json()
  assert.ok(result.ok())
  for(const id of ['CN-0009','CN-0036']) assert.ok(JSON.stringify(report).includes(cnCases[id].answer))
  await page.waitForURL(/#report\//)
  const [again]=await Promise.all([wait('start'),page.reload()])
  const state=await again.json()
  assert.equal(state.used,1)
  assert.equal(state.studies.length,1)
  assert.deepEqual(errors,[])
  console.log('Local preview and draft send only stage names. One explicit submission created one matching two-person report and used one round.')
}finally{await browser.close()}
