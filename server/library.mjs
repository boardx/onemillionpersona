import { cnTopics as cnOriginal, cnCases as cnBase } from './library-cn.mjs'
import { usTopics as usOriginal, usCases as usBase } from './library-us.mjs'
import { cnCustomerTopics, cnCustomerCases } from './library-customers-cn.mjs'
import { usCustomerTopics, usCustomerCases } from './library-customers-us.mjs'

import {cnStarting} from './starting-cn.mjs'
import {usStarting} from './starting-us.mjs'
const firstDecision=t=>({...t,starting:cnStarting[t.ids[0]]??usStarting[t.ids[0]]})
export const cnTopics=[...cnOriginal,...cnCustomerTopics].map(firstDecision)
export const usTopics=[...usOriginal,...usCustomerTopics].map(firstDecision)
export const cnCases={...cnBase,...cnCustomerCases}
export const usCases={...usBase,...usCustomerCases}
