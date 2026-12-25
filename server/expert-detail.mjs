// Second-stage, bilingual case comparison. Keep actor/industry constraints
// upstream. The terms here come only from authored expert cases, never bios,
// the query history or the person's unrelated day job.
const common = new Set(('also after before from have could like they would know them were their what when where which then that this more than about your next should still team every other time some there work first each only last someone manager ask with test pilot store order product into over help does person another find case expert innovation management find need customer people want lead just make take been made manufacturing education factory logistic supply chain software internet commerce hospitality human resource construction engineer warehouse college part trial table server user tried project interview architecture design extra retail student restaurant build fill full sale').split(' '))
const ignoreZh=/[的一这哪怎他她个着了会要可以是如我在有给和把跟做能来下让时用谁想过请到对上也出看再该才给最或你先没那后被并与从为不多当就得需]/
function lexemes(s){
  const out=new Set()
  for(const [word] of s.toLowerCase().matchAll(/[a-z]{4,}|[\p{Script=Han}]{2,}/gu)){
    if(/^[a-z]/.test(word)){
      const noun=word.replace(/(?<!s)s$/,'')
      if(!common.has(noun)&&!common.has(word))out.add(noun)
    }else for(let i=1;i<word.length;i++){
      const unit=word.slice(i-1,i+1)
      if(!ignoreZh.test(unit) && !/^(?:车间|生产|负责|老师|调度|招聘|管线|研发|团队|公司|项目|学校|软件|教育|电商|制造|物流|餐饮|创新|管理|顾客|用户|专家|试点)$/.test(unit))out.add(unit)
    }
  }
  return out
}
export function indexCases(people){
  const counts=new Map(),docs=new Map()
  for(const {id,expert:e,expertCheck,expertFollow} of people){
    if(!e)continue
    const values=[e.title,e.experience,e.method,e.probe,e.limit,...Object.values(e.en||{}),
      ...Object.values(expertCheck||{}),...Object.values(expertFollow||{})]
    const words=lexemes(values.join(' '))
    docs.set(id,words)
    for(const w of words)counts.set(w,1+(counts.get(w)??0))
  }
  const idf=w=>Math.log((docs.size+1)/(1+counts.get(w)))
  const norm=words=>Math.hypot(...[...words].map(idf))||1
  const norms=new Map([...docs].map(([id,words])=>[id,norm(words)]))
  return text=>{
    const terms=[...lexemes(text)].filter(w=>counts.has(w)).sort((a,b)=>counts.get(a)-counts.get(b))
    const scale=norm(terms)
    return id=>{
      const words=terms.filter(w=>docs.get(id)?.has(w))
      const cosine=words.reduce((s,w)=>s+idf(w)**2,0)/(scale*(norms.get(id)||1))
      return {cosine,words:words.filter(w=>counts.get(w)<=4).slice(0,3)}
    }
  }
}
