// Offline UI checks. Fulfill every request from a fixed local allowlist.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
try {
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.host!=='offline.test'||!/^\/(?:mark\.svg|us\/pilot\/(?:pilot\.css|pilot\.js|cases\.js|compare\.js)?)$/.test(url.pathname)){
      errors.push(url.pathname)
      return route.abort()
    }
    return route.fulfill({path:'public'+url.pathname+(url.pathname.endsWith('/')?'index.html':'')})
  })
  for(const width of [320,390,820,1280]){
    const source=width===390?'qa':'us-pilot'
    await page.setViewportSize({width,height:850})
    await page.goto('https://offline.test/us/pilot/?src='+source)
    for(const [option,anchor,status] of [['dispatch','logistics','Repeat on a small scale'],['pickup','retail','Pause and investigate'],['hiring','hiring','Check missing outcomes']]){
      await page.selectOption('#scenario',option)
      assert.equal(await page.textContent('#decision'),status)
      assert.ok((await page.getAttribute('#experts','href')).endsWith('/us/experts/?src='+source+'#pilot/'+anchor))
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      const [download]=await Promise.all([page.waitForEvent('download'),page.click('#download')])
      const contents=await readFile(await download.path(),'utf8')
      assert.ok(contents.includes(status))
      assert.equal(contents.match(/Fictional response/g)?.length,2)
    }
    await page.check('#stop')
    assert.equal(await page.textContent('#decision'),'Pause the pilot')
    await page.click('#clear')
    assert.ok(await page.isDisabled('#download'))
    await page.click('#example')
    await page.fill('#pilot-missing','0')
    assert.equal(await page.textContent('#decision'),'Repeat on a small scale')
    await page.fill('#pilot-issues','15')
    assert.ok(await page.isDisabled('#download'))
    assert.ok(await page.isVisible('#error'))
  }
  assert.deepEqual(errors,[])
  console.log('US pilot offline browser checks passed at 320, 390, 820 and 1280 px. 12 downloads, three back links, QA and invalid counts checked.')
} finally {await browser.close()}
