import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {Miniflare,convertV4MiniflareOptions} from 'miniflare'

const {outputFiles}=await build({
  bundle:true,write:false,format:'esm',conditions:['workerd','worker'],
  external:['cloudflare:*','node:*'],
  stdin:{resolveDir:process.cwd(),contents:`
    export {Catalog} from './server/platform.mjs'
    export default {async fetch(request,env){
      const store=env.CATALOG.getByName('presets-v1')
      if(request.method==='POST')return Response.json(await store.reserveAI())
      return Response.json(await store.snapshot())
    }}
  `}
})
const mf=new Miniflare(convertV4MiniflareOptions({
  ip:'127.0.0.1',port:0,cf:false,modules:true,script:outputFiles[0].text,
  compatibilityDate:'2026-12-24',compatibilityFlags:['nodejs_compat'],bindings:{AI:'no-network-mock'},
  durableObjects:{CATALOG:{className:'Catalog',useSQLite:true}},
  outboundService:()=>{throw Error('Unexpected external request')}
}))
try{
  const url='https://local.invalid'
  const attempts=await Promise.all(Array.from({length:35},async()=> (await mf.dispatchFetch(url,{method:'POST'})).json()))
  assert.equal(attempts.filter(Boolean).length,20)
  const snap=await (await mf.dispatchFetch(url)).json()
  assert.equal(snap.counters.find(e=>e.event==='ai_reserved').count,20)
  console.log('35 simultaneous requests. Exactly 20 reserved. No real AI calls.')
}finally{await mf.dispose()}
