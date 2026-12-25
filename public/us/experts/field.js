export const roundNote = 'Field questions are free. Each new rule-based simulation uses 1 round. Each workspace gets 8 free rounds a month. An optional US$19 pack adds 20 extra rounds without automatic renewal.'

export function fieldChoices(panel, preferred) {
  const options = panel.filter(p => p.expertFollow?.when && p.expertFollow.question)
  return { options, active: options.find(p => p.id === preferred) ?? options[0] }
}

export function fieldRows({ expertFollow }) {
  if (!expertFollow?.when || !expertFollow.question) return []
  return [
    ['when', 'If you see this conflict', expertFollow.when],
    ['question', 'Check with your team', expertFollow.question],
  ]
}

export function fieldNote(person) {
  return [
    'Field question | Fictional example',
    ...fieldRows(person).map(([, label, text]) => label + '\n' + text),
    'Check the same event in your own records or with someone who was there. Leave out private details.',
    'What happened ____   What would change the decision ____',
    roundNote,
  ]
}
