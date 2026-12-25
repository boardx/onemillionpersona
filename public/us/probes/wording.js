export const examples={
  pickup:'Would a faster pickup alert make your next visit easier?',
  delay:'How frustrating was the delivery delay? Did you call support?',
  hiring:'Was it easy to reschedule your interview across time zones?',
}
const rephrases=[
  [/\b(?:pick[ -]?up|collect(?:ed|ing)?|in-store)\b/i,'Walk me through the last time you went to collect an order.'],
  [/\b(?:package|shipment|parcel|shipping|delivery|courier|tracking)\b/i,'What happened the last time you checked on a delivery?'],
  [/\b(?:interview|applicant|candidate|hiring|recruiter)\b/i,'How was the time for your last job interview decided?'],
  [/\b(?:price|buy|pay|paid|subscription|purchase|trial|cost)\b/i,'Walk me through your last decision about whether to spend money on this.'],
]
export function inspectQuestion(input){
  const s=input.trim().replace(/[’‘]/g,"'")
  const flags=[]
  if(!s)return {flags,alternative:''}
  if(!/[a-z]/i.test(s))return {flags,alternative:''}
  if(/\b(?:obviously|surely|frustrating|frustrated|annoying|confusing|simple|easy|easier|better|faster|terrible|love|hate|wonderful|excellent|amazing|helpful|great|disappointing|difficult|convenient|wouldn't you agree|don't you think)\b/i.test(s))
    flags.push(['Suggested judgment','Start with what happened. Let the participant choose the words for how it felt.'])
  if(/\b(?:(?:would|will|could) (?:you|an?|the|this|that|it)|if (?:you|we) (?:had|offered|built|added|changed)|in the future)\b/i.test(s)&&!/\b(?:would|could) you (?:please |mind )?(?:walk|describe|tell|show|recall|share|explain)\b/i.test(s))
    flags.push(['Prediction','Ask about a recent decision before asking what someone might do.'])
  if(/(?:^|[.?!]\s+)(?:do|did|does|was|were|is|are|can|could|have|has|would|will|should)\b/i.test(s)&&!/\b(?:can|could|would) you (?:please |mind )?(?:walk|describe|tell|show|recall|share|explain)\b/i.test(s))
    flags.push(['Yes or no opening','A short answer can confirm a fact. If you want the story, ask for the sequence of events.'])
  if((s.match(/\?+/g)||[]).length>1 || /\b(?:and|or)\s+(?:why|when|how|where|what|which|did you|do you|was it)\b/i.test(s))
    flags.push(['Multiple questions','Ask one thing, wait for an answer, then choose the next question.'])
  const alternative=flags.length ? (rephrases.find(([pattern])=>pattern.test(s))?.[1]||'Think of the last time this came up. What happened first?') : 'What did you do next?'
  return {flags,alternative}
}
