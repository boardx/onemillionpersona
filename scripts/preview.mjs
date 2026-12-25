import { chromium } from 'playwright'
import {mkdir} from 'node:fs/promises'
await mkdir('artifacts',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1440,height:930}})
  page.on('pageerror',e=>console.error(e.message))
  page.on('console',x=>{if(x.type()==='error')console.error(x.text().slice(0,200))})
  await page.goto(process.env.BASE||'http://127.0.0.1:8787',{waitUntil:'networkidle'})
  for(const width of [1440,1280,390]) {
    await page.setViewportSize({width,height:width===1440?930:840})
    await page.screenshot({animations:'disabled',path:'artifacts/library-'+width+'.png'})
  }
}finally{await browser.close()}
