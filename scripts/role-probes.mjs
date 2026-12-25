// Independent descriptions after the original 008 regression fixes.
import { matchPersonas } from '../server/match.mjs'
const cases = {
 retail:'在鞋店上班，帮顾客查过店里还有没有他们要的鞋码。',
 buyer:'去店里买鞋，试了好几双都没找到合脚的码。',
 delivery:'I’ve had to let customers know their packages were running late.',
 receiver:'I got a heads-up that my package would arrive later than expected.',
 pickup:'I work in retail and have helped customers when we couldn’t find their pickup orders.',
 shopper:'I got a message saying my order was ready, but the store couldn’t find it when I went to pick it up.',
 hiring:'I’m a recruiter and have helped reschedule interviews for people in different time zones.',
 applicant:'I had to move my job interview because of the time difference.',
}
for (const [key,q] of Object.entries(cases)){
 const params={region:['buyer','retail'].includes(key)?'cn':'us',q,limit:3,mode:'vector'}
 const d=process.argv.includes('--live')?await (await fetch('https://viewx.us/api/personas?'+new URLSearchParams(params),{redirect:'error',signal:AbortSignal.timeout(20000)})).json():matchPersonas(params)
 console.log([key,q,d.total,d.items.map(p=>p.fieldStudy?.topic||p.id).join(', ')||'无',d.items.filter(p=>p.fieldStudy?.topic===key).length].join(' | '))
 if(d.items.length!==3||d.items.some(p=>p.fieldStudy?.topic!==key))process.exitCode=1
}
