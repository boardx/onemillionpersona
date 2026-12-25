// One-shot loopback setup for the site's restricted key. No key output, file or command-line argument.
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
const name='onemillionpersona'
const config='wrangler.production.json'
if(JSON.parse(readFileSync(config,'utf8')).name!==name)throw Error('Unexpected Worker name')
const mode=process.argv[2]
if(!['test','live'].includes(mode))throw Error('Specify test or live')
const ticket=randomBytes(20).toString('hex')
let origin, busy=false
const server=createServer(async(req,res)=>{
  res.setHeader('cache-control','no-store')
  res.setHeader('content-type','text/html; charset=utf-8')
  // Keep the Origin header on same-origin form POSTs. Never forward the ticket in Referer.
  res.setHeader('referrer-policy','strict-origin')
  res.setHeader('content-security-policy',"default-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'")
  if('http://'+req.headers.host!==origin || req.url!=='/stripe/'+ticket) {res.writeHead(404);res.end();return}
  if(req.method==='GET'){
    res.end(`<!doctype html><meta charset=utf-8><title>万象 Persona · Stripe 接入</title>
      <h2>万象 Persona · 配置 Stripe ${mode==='live'?'正式':'测试'}收款</h2>
      <p>仅输入拥有 Checkout Sessions 写入权限的项目专用受限密钥。不要输入完整账户密钥。</p>
      <p>仅将密钥写入 Cloudflare Worker onemillionpersona 的 STRIPE_PACK_KEY 加密配置。本地不保存。</p>
      <form method="post" autocomplete="off"><label>Stripe 受限密钥 <input type=password autocomplete="off" required name="key" pattern="rk_${mode}_[a-zA-Z0-9_]{20,}" maxlength=255 size=48></label>
      <button type="submit">保存到 Cloudflare 并启用结账</button></form>`)
    return
  }
  if(req.method!=='POST'||req.headers.origin!==origin||busy||!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')){
    res.writeHead(403);res.end();return
  }
  busy=true
  let body=''
  for await(const chunk of req){
    body+=chunk
    if(body.length>600){res.writeHead(413);res.end();busy=false;return}
  }
  const key=new URLSearchParams(body).get('key')
  if(!new RegExp('^rk_'+mode+'_[a-zA-Z0-9_]{20,240}$').test(key)){
    res.writeHead(400);res.end('该密钥类型不匹配。请返回检查。');busy=false;return
  }
  const cli=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','secret','bulk','--config',config,'--name',name],{
    stdio:['pipe','ignore','ignore'],env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_LOG:'error',WRANGLER_LOG_PATH:'/dev/null'},
    timeout:90000,
  })
  cli.stdin.on('error',()=>{})
  cli.stdin.end(JSON.stringify({STRIPE_PACK_KEY:key}))
  cli.on('close',code=>{
    if(code===0){
      res.end('<h2>Cloudflare 已保存受限密钥。</h2><p>请核对结账页面，勿提交真实付款。</p>')
      server.close()
      console.log('Cloudflare secret configured.')
    }else{
      res.writeHead(502);res.end('Cloudflare 未确认保存。请检查 Wrangler 登录。');busy=false
    }
  })
})
server.listen(0,'127.0.0.1',()=>{
  origin='http://127.0.0.1:'+server.address().port
  console.log(origin+'/stripe/'+ticket)
})
setTimeout(()=>server.close(),900000).unref()
