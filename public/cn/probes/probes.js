const scenes=[
 {key:'buyer',name:'门店缺码',role:'到店选鞋的顾客',fit:'先分清谁亲自试了鞋，谁帮顾客查过货。',quote:'我问了大半码，后来还是换了一款。',choices:[
 ['是不是因为调货太慢，你才不想等了？','把“调货慢”当成原因，可能让对方顺着你的判断说下去。'],
 ['从问尺码到换款，中间发生了什么？','先复原过程，给对方机会提到试穿、调货时间或别的因素。'],
 ['如果能当天到货，你会直接下单吗？','这是对未来的预测。可以等对方讲完上一次实际选择，再验证时效问题。']],best:1},
 {key:'family',name:'接送孩子',role:'需要临时换班的家长',fit:'先分清谁提出换人接送，谁临时接手。',quote:'我在家庭群里说了，后来又打了个电话。',choices:[
 ['当时你怎么确定谁会去接孩子？','询问确认的依据，可以分清消息送达、对方已读和明确答应。'],
 ['是不是家人总不看消息，让你很焦虑？','预设了家人的习惯和受访者的情绪，两个判断都还没有证据。'],
 ['群消息和共享日历，哪个更让你放心？','限定了工具范围。对方也可能靠当面交接或固定分工。']],best:0},
 {key:'student',name:'学生预算',role:'准备小组展示的学生',fit:'先分清谁亲自处理过文件，谁只收到定稿。',quote:'那个模板要会员，我后来交的是另一版。',choices:[
 ['学生优惠要是五折，你会开会员吗？','假设一种尚未发生的优惠，难以了解上次放弃模板的原因。'],
 ['你是担心太贵，还是怕自动扣款？','两个选项都指向付费顾虑，可能遗漏格式、版权或小组意见。'],
 ['你看到会员提示后，接下来做了什么？','先让对方描述实际行为，再询问替代办法和最终选择的依据。']],best:2}
]
const $=id=>document.getElementById(id)
const qa=new URLSearchParams(location.search).get('src')==='qa'
const picks=new Map()
let current=0
function button(host,label,fn){
 const b=document.createElement('button')
 b.type='button';b.textContent=label;b.onclick=fn;host.append(b)
 return b
}
function render(){
 const s=scenes[current]
 $('tabs').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)))
 $('scenario').textContent=s.role+' · 合成情境'
 $('quote').textContent='“'+s.quote+'”'
 $('options').replaceChildren()
 s.choices.forEach(([question],i)=>button($('options'),String.fromCharCode(65+i)+'　'+question,()=>{picks.set(current,i);show()}))
 const workspace='/?src='+(qa?'qa':'cn-library')
 $('demo').href=workspace+'#probe/'+s.key
 $('fit').textContent=s.fit
 $('screen').href=workspace+'#screen/'+s.key
 show()
}
function show(){
 const scene=scenes[current],i=picks.get(current),done=picks.size===3
 $('progress').textContent='已练习 '+picks.size+' / 3'
 $('reason').hidden=i===undefined
 if(i!==undefined)$('reason').textContent=(i===scene.best?'问得好。':'再试一次。')+scene.choices[i][1]
 $('reason').classList.toggle('ok',i===scene.best)
 $('options').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 $('next').textContent=done?'重新练习':'下一题 →'
}
scenes.forEach((s,i)=>button($('tabs'),s.name,()=>{current=i;render()}))
$('next').onclick=()=>{
 if(picks.size===3){picks.clear();current=0}
 else do {current=(current+1)%scenes.length}while(picks.has(current))
 render()
 $('options').firstChild.focus()
}
render()

if(new URLSearchParams(location.search).get('src')==='qa'){
 const link=document.getElementById('role-rehearsal')
 const url=new URL(link.href)
 url.searchParams.set('src','qa')
 link.href=url.pathname+url.search+url.hash
}
