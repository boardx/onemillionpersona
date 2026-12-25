// Model the next studies in the current billing month, not future renewals.
export function estimate(studies,followups,used,credits) {
  if(![studies,followups,used,credits].every(Number.isSafeInteger)||studies<1||studies>100||followups<0||followups>7||used<0||credits<0)return null
  const total=studies*(1+followups)
  const free=Math.max(0,8-used)
  const missing=Math.max(0,total-free-credits)
  const packs=Math.ceil(missing/20)
  return {total,free,missing,packs,cost:packs*19,paidLeft:credits+packs*20-Math.max(0,total-free),freeLeft:Math.max(0,free-total)}
}
export function installEstimate(host,{used,credits}) {
  host.innerHTML=`<div class="budget-input">
    <h2>这个月还需要买几轮？</h2>
    <p>同一组人首问 1 次、追问 1 次，共用 2 轮。每组 1–4 位画像。</p>
    <div class="budget-row">
      <label>还要做几项研究<input id="plan-count" inputmode="numeric" value="5" type="number" min="1" max="100" required></label>
      <label>每项追问几次<select id="plan-extra">${Array.from({length:8},(_,n)=>`<option value="${n}" ${n===1?'selected':''}>${n? n+' 次':'只问首题'}</option>`).join('')}</select></label>
    </div>
    <small>每项最多 8 轮。5–12 人小组须有已购余额，请单独考虑。</small>
    </div><output id="estimate-result" for="plan-count plan-extra" aria-live="polite"></output>`
  const count=host.querySelector('#plan-count'),extra=host.querySelector('#plan-extra'),result=host.querySelector('output')
  function update(){
    const v=estimate(count.valueAsNumber,Number(extra.value),used,credits)
    count.setAttribute('aria-invalid',String(!v))
    if(!v){result.textContent='请填写 1 到 100 之间的整数。';return}
    result.innerHTML=`<span>计划 ${v.total} 轮 · 免费可用 ${v.free} 轮 · 已购 ${credits} 轮</span>
      <strong>US$${v.cost}</strong>
      <b>${v.packs?'还缺 '+v.missing+' 轮，需 '+v.packs+' 个整包':v.total<=v.free?'免费额度够用':'现有额度够用'}</b>
      <p>完成后剩余 ${v.freeLeft} 轮免费额度、${v.paidLeft} 轮已购额度。</p>
      ${v.packs?'<small>每包 20 轮，US$19，单次结账仅买一包。估算不会扣款或增加模型上限。</small>':'<a href="#library">回画像库开始研究 →</a>'}`
  }
  count.addEventListener('input',update)
  extra.addEventListener('change',update)
  update()
}
