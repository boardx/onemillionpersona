const exercises = {
  logistics: {
    ids:['US-0243','US-0299'],
    question:'For our pilot evaluation of delivery alerts, what should we verify before replacing manual dispatch updates?'
  },
  retail: {
    ids:['US-0048','US-0159'],
    question:'For our pilot evaluation of store pickups, how can we tell whether faster searches hide wrong substitutions?'
  },
  hiring: {
    ids:['US-0078','US-0140'],
    question:'For our pilot evaluation of interview scheduling, which time and availability errors would make us pause?'
  }
}
export function pilotPair(hash) {
  const key = /^#pilot\/(logistics|retail|hiring)$/.exec(hash)?.[1]
  return key ? exercises[key] : null
}
