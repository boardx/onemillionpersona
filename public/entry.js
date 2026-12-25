// Attribution uses a fixed vocabulary only. Never forward referrer URLs or campaign strings.
export function arrival({search='',hash=''},referrer=''){
  const src = new URLSearchParams(search).get('src')
  if(['qa','cn-price','cn-speech','cn-notes','us-notes','cn-experts','us-experts','cn-screen','us-pilot','cn-library','us-library','techtools','example','share','search'].includes(src))return src
  if(hash.startsWith('#try/'))return 'example'
  if(!referrer)return 'direct'
  try{
    const host=new URL(referrer).hostname
    const directories={'techtools.cz':'techtools','qwenai.site':'qwenai','findaitools.app':'findaitools','opendirs.com':'opendirs','pithmark.com':'pithmark','launch.ignlab.net':'us-ignlab','toools.design':'us-toools','freeinstead.app':'us-freeinstead','ai.duososo.com':'duososo','aiziyou.ai':'aiziyou','n.mumingfang.com':'muming','navxd.com':'navxd','aicangku.com':'aicangku'}
    const origin=host.replace(/^www\./,'')
    if(Object.hasOwn(directories,origin))return directories[origin]
    if(/(^|\.)(baidu\.com|bing\.com|sogou\.com|so\.com|google\.com|google\.com\.hk)$/.test(host))return 'search'
  }catch{}
  return 'other'
}

export function takeSeed(storage){
  const raw=storage.getItem('wx-pricing-seed')
  storage.removeItem('wx-pricing-seed')
  if(!raw||raw.length>400)return null
  try {
    const {product,price}=JSON.parse(raw)
    if(typeof product!=='string'||!product.trim()||[...product].length>40||/[\x00-\x1f]/.test(product))return null
    if(typeof price!=='number'||!Number.isFinite(price)||price<0.01||price>999999.99||Math.abs(price*100-Math.round(price*100))>1e-7)return null
    return {product:product.trim(),price}
  }catch{return null}
}

export function seedQuestion(seed){
  return '每月 '+seed.price+' 元的 '+seed.product+'，你会在什么场景下付费？目前用什么替代，谁来付款？'
}
