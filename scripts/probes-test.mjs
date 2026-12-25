// Production allows a QA workspace start plus the existing QA billing-page event.
// No study or checkout request is made in this test.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {cnProbes} from '../server/probes-cn.mjs'
import {usProbes} from '../server/probes-us.mjs'
const flags=new Set(process.argv.slice(2))
const live=flags.has('--live')
const base=live?'https://viewx.us':'http://127.0.0.1:8787'
const prefix='artifacts/growth/011-'+(live?'live-':'')
await mkdir('artifacts/growth',{recursive:true})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
const errors=[]
async function visit(path,check){
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
 page.setDefaultTimeout(22000)
 page.on('pageerror',e=>errors.push(e.message))
 let starts=0
 await page.route('**/*',async route=>{
   const req=route.request()
   const url=new URL(req.url())
   if(url.origin===base&&req.method()==='GET')return route.continue()
   if(url.origin===base&&req.method()==='POST'&&path.startsWith('/?')){
     if(!starts&&url.pathname==='/api/start'&&req.postDataJSON().source==='qa'){
       starts++
       return route.continue()
     }
     if(starts===1&&url.pathname==='/api/growth'&&req.postDataJSON().event==='pricing'&&path.endsWith('#billing'))return route.continue()
   }
   errors.push(req.method()+' '+url.pathname)
   return route.abort()
 })
 const response=await page.goto(base+path)
 assert.ok(response?.ok())
 await check(page)
 assert.equal(starts,path.startsWith('/?')?1:0)
 await page.close()
 console.log(path,'passed')
}
async function snap(page,name,anchor){
 for(const [width,height] of [[320,720],[390,844],[1280,904]]){
   await page.setViewportSize({width,height})
   await page.evaluate(async selector=>{
    await document.fonts.ready
    if(selector)document.querySelector(selector).scrollIntoView({block:'start',behavior:'instant'})
    else document.querySelector('dialog[open] .modal-content').scrollTop=0
   },anchor)
   assert.ok(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],.modal-content,#estimate,#preview-content')].every(e=>e.scrollWidth<=e.clientWidth+1)),name+width+' overflow')
   await page.screenshot({path:prefix+name+'-'+width+'.png',animations:'disabled'})
 }
}
async function txt(page,selector){
 const [file]=await Promise.all([page.waitForEvent('download'),page.locator(selector).click()])
 return readFile(await file.path(),'utf8')
}
async function cn(page){
 const panel=page.locator('dialog[open] #preview-content')
 await panel.waitFor()
 const ids=['CN-0009','CN-0036']
 const first=panel.locator('[data-probe]').first()
 await first.waitFor()
 for(const id of ids){
   const sample=cnProbes[id]
   const card=panel.locator('[data-preview-id="'+id+'"]')
   assert.ok((await card.innerText()).includes(sample.question))
   assert.ok(!(await card.innerText()).includes(sample.reply))
   await card.locator('summary').click()
   assert.ok((await card.innerText()).includes(sample.reply))
   assert.ok((await card.innerText()).includes(sample.verify))
 }
 await snap(page,'cn-probe')
 const guide=await txt(page,'dialog [data-action=field-download]')
 for(const id of ids){
   const {question,verify,reply}=cnProbes[id]
   assert.ok(guide.includes(question)&&guide.includes(verify)&&!guide.includes(reply)&&!guide.includes(id))
 }
 await panel.locator('[data-lens=check]').click()
 assert.equal(await panel.locator('[data-probe]').count(),0)
 await panel.locator('[data-lens=probe]').click()
 assert.equal(await panel.locator('details[open]').count(),0)
 await page.locator('[data-action=preview-draft]').click()
 assert.equal(await page.locator('#research #group [data-action=remove-person]').count(),2)
}
async function us(page){
 const box=page.locator('#preview-content')
 await box.waitFor()
 assert.equal(await box.locator('[data-lens=probe]').getAttribute('aria-pressed'),'true')
 const ids=['US-0048','US-0034']
 for(const id of ids){
   const card=box.locator('[data-preview-id="'+id+'"]')
   const p=usProbes[id]
   assert.ok((await card.innerText()).includes(p.question)&&!(await card.innerText()).includes(p.reply))
   await card.locator('summary').click()
   assert.ok((await card.innerText()).includes(p.reply)&&(await card.innerText()).includes(p.verify))
 }
 await snap(page,'us-probe','#preview-content')
 const guide=await txt(page,'#download')
 for(const id of ids){
   const {question,verify,reply}=usProbes[id]
   assert.ok(guide.includes(question)&&guide.includes(verify)&&!guide.includes(reply)&&!guide.includes(id))
 }
 await box.locator('[data-lens=moment]').click()
 assert.equal(await box.locator('[data-probe]').count(),0)
 await box.locator('[data-lens=probe]').click()
 await page.locator('#topics [data-topic=hiring]').click()
 await box.locator('[data-lens=moment][aria-pressed=true]').waitFor()
 assert.equal(await box.locator('details[open]').count(),0)
}
async function pricing(page){
 const count=page.locator('#plan-count')
 const summary=page.locator('#estimate-result')
 await count.waitFor()
 const expect=async(value,cost,left)=>{
   await count.fill(String(value))
   assert.equal(await summary.locator('strong').innerText(),'US$'+cost)
   assert.ok((await summary.innerText()).includes(left+' 轮已购'))
 }
 await expect(4,0,0)
 await expect(15,38,18)
 await expect(5,19,18)
 await snap(page,'pricing','#estimate')
 await count.fill('0')
 assert.equal(await count.getAttribute('aria-invalid'),'true')
 await count.fill('1')
 await page.locator('#plan-extra').selectOption('0')
 assert.equal(await summary.locator('strong').innerText(),'US$0')
}
async function wording(page){
 assert.equal(await page.locator('#flags li').count(),3)
 await snap(page,'us-checker','header')
 for(const key of ['delay','hiring','pickup']){
   await page.locator('[data-example='+key+']').click()
   assert.ok(await page.locator('#flags li').count()>=2)
   await page.locator('#use').click()
   assert.equal(await page.locator('#flags li').count(),0)
 }
 await page.locator('#clear').click()
 assert.equal(await page.inputValue('#question'),'')
 assert.equal(await page.locator('#revision').isVisible(),false)
}
async function quiz(page){
 for(const [i,correct] of [1,0,2].entries()){
   const choices=page.locator('#options button')
   await choices.nth((correct+1)%3).click()
   assert.match(await page.innerText('#reason'),/再试一次/)
   await choices.nth(correct).click()
   assert.match(await page.innerText('#reason'),/问得好/)
   assert.equal(await page.getAttribute('#demo','href'),'/?src=qa#probe/'+['buyer','family','student'][i])
   if(i===0)await snap(page,'cn-quiz','header')
   await page.locator('#next').click()
 }
 assert.ok((await page.innerText('#progress')).includes('0 / 3'))
}
try{
 await visit('/cn/probes/?src=qa',quiz)
 await visit('/?src=qa#probe/buyer',cn)
 await visit('/us/library/?demo=pickup&probe=1&src=qa',us)
 await visit('/?src=qa#billing',pricing)
 await visit('/us/probes/?src=qa',wording)
 assert.deepEqual(errors,[])
} finally {await browser.close()}
