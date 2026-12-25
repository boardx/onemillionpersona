import assert from 'node:assert/strict'
import test from 'node:test'
import {personas,searchPersonas} from '../server/personas.mjs'
import {fields,vectorOf} from '../server/features.mjs'
import {matchPersonas} from '../server/match.mjs'

const experts=personas.filter(p=>p.expert)
const ids=rows=>rows.map(p=>p.id).sort()
const query=(q,options={})=>matchPersonas({region:'cn',limit:100,q,...options})

test('expert directory intersects country, industry, specialty and existing profile filters',()=>{
  assert.ok(experts.length>0)
  assert.equal(searchPersonas({expert:''}).total,10000)
  assert.equal(searchPersonas({expert:'all'}).total,experts.length)
  assert.equal(searchPersonas({expert:'unknown'}).total,0)
  assert.equal(searchPersonas({industry:'unknown'}).total,0)
  for(const region of ['cn','us','eu','asia','other']){
    const group=experts.filter(p=>p.region===region)
    assert.deepEqual(ids(searchPersonas({expert:'all',region,limit:100}).items),ids(group))
    for(const p of group){
      const opts={region,expert:p.expert.track,industry:p.expert.industry,city:p.city,age:p.age,tag:p.tags[0],gender:p.gender}
      assert.deepEqual(query(p.name,opts).items.map(row=>row.id),[p.id])
      assert.deepEqual(searchPersonas({...opts,q:p.expert.title}).items,[p])
      assert.equal(query(p.id,{...opts,expert:p.expert.track==='innovation'?'management':'innovation'}).total,0)
      assert.ok(vectorOf(p).has('行业专家'))
      assert.ok(fields(p).includes(p.expert.method))
    }
  }
  assert.equal(query('林知夏',{expert:'all'}).total,0)
})

test('management and innovation requests select only the declared expertise in Chinese and English',()=>{
  for(const [q,track] of [
    ['管理专家','management'],['创新的专家','innovation'],['团队管理专家','management'],
    ['Management Experts','management'],['innovation expert','innovation'],
    ['管理和创新专家','all'],['管理与创新','all'],['management and innovation','all'],['管理，创新的专家','all'],['各行各业的专家','all'],['industry experts','all']
  ]){
    for(const region of ['cn','us']){
      const result=query(q,{region})
      const expected=experts.filter(p=>p.region===region&&(track==='all'||p.expert.track===track))
      assert.equal(result.kind,'vector')
      assert.deepEqual(ids(result.items),ids(expected),q)
      assert.equal(result.scope.expert,track)
      for(const p of result.items){
        assert.ok(p.match.score>0&&p.match.score<=1)
        assert.equal(p.match.evidence,p.expert.experience)
        assert.ok(p.match.reasons.includes(p.expert.track==='management'?'管理专家':'创新专家'))
      }
    }
  }
})

test('cross-industry expert intent works alongside structured filtering, exclusions and pagination',()=>{
  for(const [q,industry,track] of [
    ['制造业管理专家','制造业','management'],
    ['零售创新专家','零售与电商','innovation'],
    ['物流行业的管理专家','物流与供应链','management'],
    ['软件产品创新专家','软件与互联网','innovation'],
    ['retail innovation experts','零售与电商','innovation'],
    ['human resources management expert','人力资源','management'],
  ]){
    const result=query(q)
    assert.ok(result.total>0,q)
    assert.ok(result.items.every(p=>p.expert.track===track&&p.expert.industry===industry))
    assert.deepEqual(result.scope,{industry,expert:track})
    assert.equal(query(q,{industry:'教育'}).total,0)
    assert.equal(query(q,{expert:track==='management'?'innovation':'management'}).total,0)
  }
  const management=query('管理专家')
  assert.deepEqual(ids(query('行业专家 排除创新专家').items),ids(management.items))
  const paged=[...query('管理专家',{limit:4}).items,...query('管理专家',{limit:4,page:2}).items]
  assert.deepEqual(paged,management.items.slice(0,8))
  const seed=management.items[0]
  const nearby=query('',{similar:seed.id,expert:'management'})
  assert.ok(nearby.items.length>0)
  assert.ok(nearby.items.every(p=>p.id!==seed.id&&p.expert.track==='management'))
})

test('regular management activities do not confer expertise, unknown specialties do not produce unqualified profiles',()=>{
  for(const q of ['健康管理','订单管理']){
    const result=query(q)
    assert.ok(result.items.some(p=>!p.expert))
    assert.ok(!result.scope.expert)
  }
  assert.equal(query('量子物理专家').total,0)
  assert.equal(query('astrophysics expert').total,0)
  assert.equal(query('管理专家',{expert:'innovation'}).total,0)
})

test('named methods are grounded in their own cases and do not qualify all managers or designers',()=>{
  for (const [zh,en,cnId,usId] of [
    ['组织变革','organizational change','CN-0061','US-0061'],
    ['跨部门目标','cross-team goals','CN-0033','US-0169'],
    ['定价策略','pricing strategy','CN-0092','US-0026'],
    ['设计思维','design thinking','CN-0162','US-0159'],
  ]){
    for(const [q,region,id] of [[zh,'cn',cnId],[en,'us',usId]]){
      const result=query(q,{region})
      assert.deepEqual(ids(result.items),[id])
      assert.ok(result.topics.includes(result.items[0].expert.title))
    }
  }
  assert.equal(query('组织管理专家').items[0].id,'CN-0061')
  assert.equal(query('产品创新专家').items[0].id,'CN-0162')
  assert.equal(query('商业模式创新专家').items[0].id,'CN-0092')
  const innovation=query('创新管理专家')
  assert.ok(innovation.total>0 && innovation.items.every(p=>p.expert.track==='innovation'))
  assert.equal(query('管理与创新专家').total,query('行业专家').total)
  assert.equal(query('设计思维',{expert:'management'}).total,0)
  assert.ok(query('供应链',{expert:'all'}).items.every(p=>p.expert.industry==='物流与供应链'))
})
