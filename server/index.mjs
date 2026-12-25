import { caseList } from './scenarios.mjs'
import { cnTopics } from './library.mjs'
import { usTopics } from './library.mjs'
import { matchPersonas } from './match.mjs'
import { personas, regions, tags, searchPersonas } from './personas.mjs'
import { initPacks } from './packs.mjs'
import { packWebhook } from './pack-webhook.mjs'
import { sourceOf, validGrowthInput } from './growth.mjs'
import { previousHost, redirectPage } from './domain.mjs'
export { Workspace } from './workspace.mjs'
export { Catalog, Ledger } from './platform.mjs'

const byId = new Map(personas.map(p => [p.id, p]))
const info = {regions,tags,cnTopics,countries:new Set(personas.map(p=>p.country)).size,
  cities:Object.fromEntries(regions.map(r=>[r.id,[...new Set(personas.filter(p=>p.region===r.id).map(p=>p.city))]]))}
const encoder = new TextEncoder()
const hex = bytes => [...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('')
const hash = async text => hex(await crypto.subtle.digest('SHA-256',encoder.encode(text)))
const keyPattern = /^([gw])\.([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\.([a-f0-9]{64})$/
const catalog = env => env.CATALOG.getByName('presets-v1')
const ledger = env => env.LEDGER.getByName('wanxiang')
const fail = (status,error) => ({status,error})
function json(data,cookie) {
  const headers = {'cache-control':'private, no-store','x-content-type-options':'nosniff'}
  if(cookie) headers['set-cookie'] = cookie
  return Response.json(data, {status:data?.error ? data.status : 200,headers})
}
async function readBody(req,max) {
  let size=0, parts=[]
  if (!req.body) return new Uint8Array()
  for await(const part of req.body) {
    size += part.byteLength
    if (size > max) return null
    parts.push(part)
  }
  const result = new Uint8Array(size)
  let offset=0
  for(const part of parts) {result.set(part,offset); offset+=part.byteLength}
  return result
}
async function api(req,env,ctx) {
  const url = new URL(req.url), path = url.pathname, post = req.method === 'POST'
  const secure = url.protocol === 'https:'
  const cookieName = secure ? '__Host-wx' : 'wx'
  const cookie = key => `${cookieName}=${key}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${key ? 31536000 : 0}${secure?'; Secure':''}`
  const token = req.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1)
  const previousSite = url.hostname === previousHost
  if (post && previousSite && ['/api/pack/start','/api/billing/checkout','/api/billing/portal'].includes(path))
    return json(fail(409,'请在 viewx.us 恢复原工作区，再前往结账。'))
  if (req.method!=='GET' && !post) return json(fail(405,'不支持此请求。'))
  if (path === '/api/pack/webhook') {
    if (!post) return json(fail(405,'不支持此请求。'))
    const raw = await readBody(req,1024*1024)
    if (!raw) return json(fail(413,'请求过大。'))
    return json(await packWebhook(env,raw,req.headers.get('stripe-signature')))
  }
  if (path === '/api/billing/webhook' && post) {
    const raw = await readBody(req,1024*1024)
    if (!raw) return json(fail(413,'请求过大。'))
    return json(await ledger(env).handle('webhook',null,null,raw,req.headers.get('stripe-signature')))
  }
  if (path === '/api/owner' && !post) {
    if (!env.OWNER_TOKEN || env.OWNER_TOKEN.length<32 ||
        !crypto.subtle.timingSafeEqual(await crypto.subtle.digest('SHA-256',encoder.encode('Bearer '+env.OWNER_TOKEN)),
          await crypto.subtle.digest('SHA-256',encoder.encode(req.headers.get('authorization')||'')))) {
      return json(fail(403,'仅限运营者访问。'))
    }
    return json({payments:await ledger(env).metrics(),operations:await catalog(env).snapshot()})
  }
  let body={}
  if(post) {
    if((req.headers.has('origin') && req.headers.get('origin')!==url.origin) ||
      req.headers.get('x-persona-app')!=='1' || !req.headers.get('content-type')?.startsWith('application/json'))
      return json(fail(403,'请从本站发起操作。'))
    if(!(await env.WRITES.limit({key:req.headers.get('cf-connecting-ip')||'local'})).success)
      return json(fail(429,'请求频繁，请稍后再试。'))
    const bytes = await readBody(req, 32768)
    if(!bytes) return json(fail(413,'请求过大。'))
    try {
      body = JSON.parse(new TextDecoder().decode(bytes))
      if(!body || typeof body!=='object' || Array.isArray(body)) throw Error()
    } catch {return json(fail(400,'请检查请求内容。'))}
  }
  if(path==='/api/scenarios') {
    if(post)return json(fail(405,'GET only.'))
    const items=caseList(url.searchParams.get('case'))
    return items?json({items}):json(fail(400,'Unknown example.'))
  }
  if(!post && path==='/api/library') {
    const { region='us', q='', similar='' } = Object.fromEntries(url.searchParams)
    if (!['cn','us'].includes(region) || url.search.length>5400 || q.length>480) return json(fail(400,'Invalid search.'))
    const seed=byId.get(similar)
    if(similar && (!seed?.fieldStudy || seed.region!==region)) return json(fail(400,'Unknown example.'))
    const {items,total}=matchPersonas({region,q,similar,fieldOnly:'1',limit:40})
    return json({items,total,topics:region==='us'?usTopics:cnTopics})
  }
  if(!post && path==='/api/personas') {
    if (url.search.length>5400) return json(fail(400,'搜索内容过长。'))
    if(url.searchParams.has('ids')) return json({items:url.searchParams.get('ids').split(',').slice(0,100).map(id=>byId.get(id)).filter(Boolean)})
    const options=Object.fromEntries(url.searchParams)
    if(options.mode==='vector'||options.similar) {
      if((options.q||'').length>480) return json(fail(400,'请用 480 字以内描述人群。'))
      return json(matchPersonas(options))
    }
    return json(searchPersonas(options))
  }
  if(post && path==='/api/logout') return json({ok:true},cookie(''))
  const restore = post && path==='/api/restore'
  const input = restore ? body.key : token
  const match = typeof input==='string' && keyPattern.exec(input)
  const id = match ? match[2] : crypto.randomUUID()
  const space = env.SPACES.getByName(id)
  const isNew = !token && !restore && post && path==='/api/start'
  let setCookie
  if(isNew || (post && path==='/api/backup')) {
    if(!isNew && (!match || !(await space.hasAccess(await hash(input))))) return json(fail(401,'请重新打开工作区。'))
    const key = `${isNew?'g':'w'}.${id}.${hex(crypto.getRandomValues(new Uint8Array(32)))}`
    const result = await space.saveAccess(await hash(key), isNew ? undefined : await hash(input),
      isNew ? sourceOf(body.source) : undefined)
    if(result?.error) return json(result)
    if(!isNew) return json({key},cookie(key))
    setCookie = cookie(key)
  } else {
    if (!match || !(await space.hasAccess(await hash(input))))
      return json(fail(401,restore?'恢复密钥无效或已更新。':'工作区凭据已失效，请用密钥恢复或开始新工作区。'))
    if (restore) return json({ok:true},cookie(input))
  }
  const backedUp = match?.[1]==='w'
  if (post && path==='/api/start') {
    if(isNew) ctx.waitUntil(catalog(env).count('workspace_created'))
    const [state,billing,ops] = await Promise.all([space.state(),ledger(env).status(id),catalog(env).info()])
    if(state.error) return json(state)
    const packs=initPacks(env)
    return json({...info,...state,billing,ops,backedUp,previousSite,packMode:packs.mode,model:!!(env.AI || (env.RESEARCH_MODEL && env.RESEARCH_MODEL_URL))},setCookie)
  }
  if(post && path==='/api/growth') {
    if (!validGrowthInput(body)) return json(fail(400,'请检查统计事件或体验评分。'))
    return json(await space.growth(body))
  }
  if(post && (path==='/api/pack/start'||path==='/api/pack/refresh')){
    if(!backedUp) return json(fail(400,'请先保存工作区恢复密钥。'))
    if(!initPacks(env).enabled) return json(fail(503,'研究包尚未开放购买。'))
    return json(path.endsWith('/start') ? await space.startPack(id) : await space.refreshPack(id))
  }
  if (post && path==='/api/favorite') return json(await space.toggle(body.id))
  if (post && path==='/api/studies') {
    const {plan} = await ledger(env).status(id)
    const {question,context,ids,id:studyId} = body
    const result=await space.run({question,context,ids,id:studyId,plan,localOnly:body.localOnly===true})
    if(result.id) ctx.waitUntil(catalog(env).count(studyId?'follow_up':'study_created'))
    return json(result)
  }
  const study = /^\/api\/studies\/([0-9a-f-]+)(\/remove)?$/.exec(path)
  if(study) {
    const studyId=study[1]
    if(!post) return json((await space.study(studyId))||fail(404,'找不到此研究。'))
    if(study[2]) {
      const deleted = await space.remove(studyId)
      if(deleted.removed) await catalog(env).remove(id,studyId)
      return json(deleted)
    }
    const result = await space.update(studyId,{rating:body.rating,notes:body.notes})
    if(result.template && body.rating) await catalog(env).vote(id,studyId,result.template,result.rating,result.created)
    return json(result)
  }
  if(post && ['/api/billing/checkout','/api/billing/portal'].includes(path)) {
    if(!backedUp) return json(fail(400,'请先保存工作区恢复密钥。'))
    return json(await ledger(env).handle(path.split('/').pop(),id,body.plan,null,null))
  }
  return json(fail(404,'找不到此操作。'))
}

export default {
  async fetch(req,env,ctx) {
    const url = new URL(req.url)
    if(!url.pathname.startsWith('/api/')) {
      const redirect=redirectPage(req,url)
      if(redirect) return redirect
      const asset=await env.ASSETS.fetch(req)
      if(url.hostname!==previousHost) return asset
      const response=new Response(asset.body,asset)
      response.headers.set('cache-control','private, no-store')
      response.headers.set('x-robots-tag','noindex')
      return response
    }
    try { return await api(req,env,ctx) }
    catch (err) {
      console.error(JSON.stringify({event:'api-failure',name:err.name}))
      return json(fail(500,'服务暂时不可用，请稍后再试。'))
    }
  },
  async scheduled(event,env) { await catalog(env).daily() },
}
