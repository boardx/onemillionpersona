import test from 'node:test'
import assert from 'node:assert/strict'
import { arrival } from '../public/entry.js'
import { sourceOf } from '../server/growth.mjs'

test('library routes and approved directory origins retain only fixed names',()=>{
  for (const src of ['cn-library','us-library','qa']) {
    assert.equal(sourceOf(arrival({search:'?src='+src},'https://opendirs.com/zh')),src)
  }
  for(const domain of ['opendirs','pithmark']){
    assert.equal(sourceOf(arrival({},'https://www.'+domain+'.com/path?private=yes')),domain)
    assert.equal(sourceOf(arrival({},'https://'+domain+'.com.example.com')),'other')
  }
  assert.equal(sourceOf('cn-library?private=1'),'other')
})
