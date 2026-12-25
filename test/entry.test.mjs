import test from 'node:test'
import assert from 'node:assert/strict'
import {arrival,takeSeed,seedQuestion} from '../public/entry.js'

test('only a known acquisition code reaches the workspace',()=>{
  assert.equal(arrival({search:'?src=cn-price',hash:'#try/price'}),'cn-price')
  assert.equal(arrival({search:'?src=qa',hash:'#try/price'}),'qa')
  assert.equal(arrival({hash:'#try/price'}),'example')
  assert.equal(arrival({search:'?src=x@example.org'}),'direct')
  assert.equal(arrival({},'https://m.baidu.com/s?word=private'),'search')
  assert.equal(arrival({},'https://baidu.com.evil.example'),'other')
})
test('monthly pricing draft is validated locally, consumed once, never auto-submitted',()=>{
  function consume(data) {
    const store=new Map([['wx-pricing-seed',JSON.stringify(data)]])
    const seed=takeSeed({getItem:k=>store.get(k),removeItem:k=>store.delete(k)})
    assert.equal(store.size,0)
    return seed
  }
  const good={product:'读书工具',price:9.99}
  assert.deepEqual(consume(good),good)
  assert.match(seedQuestion(good),/9\.99 元的 读书工具/)
  for(const price of ['39',0,1000000,0.123,null])assert.equal(consume({...good,price}),null)
  for(const product of ['', 'x'.repeat(41),null])assert.equal(consume({...good,product}),null)
})
