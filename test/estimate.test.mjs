import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate} from '../public/estimate.js'
test('plans spend the remaining free allowance first and buy whole packs',()=>{
 for(const [count,extra,used,balance,cost,left] of [[5,1,0,0,19,18],[4,1,0,0,0,0],[5,1,0,2,0,0],[15,1,0,0,38,18],[3,0,0,7,0,7],[1,7,5,3,19,18],[7,3,8,8,19,0]]){
   const result=estimate(count,extra,used,balance)
   assert.equal(result.cost,cost)
   assert.equal(result.paidLeft,left)
   assert.equal(result.total+result.freeLeft+left,result.free+balance+result.packs*20)
 }
 for(const [a,b] of [[0,0],[1,-1],[1,8],[101,0],[1.5,0],[NaN,0]])assert.equal(estimate(a,b,0,0),null)
})
