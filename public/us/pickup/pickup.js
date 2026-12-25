const byId = id => document.getElementById(id)
const issue = byId('issue')
const roles = byId('roles')
const guide = byId('guide')
const rows = [...guide.querySelectorAll('li')].map(li => ({
  heading: li.querySelector('h3').textContent,
  question: li.querySelector('.question'),
  check: li.querySelector('.check'),
}))

if (new URLSearchParams(location.search).get('src') === 'qa') {
  for (const link of document.links) {
    const url = new URL(link.href)
    if (url.origin !== location.origin) continue
    url.searchParams.set('src', 'qa')
    link.href = url.pathname + url.search + url.hash
  }
}

// The initial shopper guide also works as a printable, script-free worksheet.
const initial = rows.map(row => [row.question.textContent, row.check.textContent])
const opening = {
  shopper: initial.slice(0, 2),
  staff: [
    ['How did this order get marked ready, and what had you checked by then?',
      'Trace the last physical check and the alert. Mark any steps the associate did not see.'],
    ['How did you learn the shopper had arrived, and where did you look first?',
      'Sketch the handoff from check-in to the person who started the search.'],
  ],
}
const endings = {
  missing: {
    shopper: initial.slice(2),
    staff: [
      ['What did you find at the assigned shelf, and where did the search go next?',
        'Sketch the search path. Mark repeat checks, skipped areas and the last confirmed location.'],
      ['When did you stop looking, and what did you tell the shopper before they left?',
        'Note who took over and how anyone confirmed the bag was available for a return trip.'],
    ],
  },
  partial: {
    shopper: [
      ['How did you figure out which items were missing and which were still coming?',
        'Use a blank list to separate what was promised, handed over and still pending.'],
      ['What happened to the remaining items after you left the counter?',
        'Distinguish a promised refund or later pickup from one the shopper actually received.'],
    ],
    staff: [
      ['How did you match the bags at the counter to the items listed for pickup?',
        'Count separate storage locations and note when anyone checked for a second bag.'],
      ['How did you close out the items handed over and handle the rest?',
        'Compare the status of collected and missing items on a mock order, one line at a time.'],
    ],
  },
  variant: {
    shopper: [
      ['What did you compare to decide whether the item matched what you ordered?',
        'Ask them to sketch the difference in size, model or fit without showing a receipt.'],
      ['What options did you have, and how did you decide what to take home?',
        'Check whether the item actually worked later, even if it looked right at pickup.'],
    ],
    staff: [
      ['How did you check the exact item against the pickup request?',
        'Use a sample label to see which details distinguish two versions of the same product.'],
      ['What happened between identifying the mismatch and the shopper leaving?',
        'Mark the time spent finding an alternative separately from time spent getting approval.'],
    ],
  },
  expired: {
    shopper: [
      ['When did you learn the hold had ended? How did that compare with the deadline you expected?',
        'Place the expected cutoff, arrival and first contact on the same timeline.'],
      ['What did you try next, and what effect did that have on your plans?',
        'Check whether a new hold or order actually let them collect the item on another visit.'],
    ],
    staff: [
      ['What did the pickup record show when the shopper arrived, and where was the item?',
        'Compare the hold cutoff, check-in and return to stock using relative times only.'],
      ['What could you still do once the hold ended, and what was the final outcome?',
        'Separate permission to extend a hold from physical availability of the item.'],
    ],
  },
}

const selectedRole = () => roles.querySelector('input:checked')
function updateGuide() {
  const role = selectedRole()
  byId('guide-title').textContent = issue.selectedOptions[0].textContent + ' · ' + role.parentElement.textContent
  const prompts = [...opening[role.value], ...endings[issue.value][role.value]]
  rows.forEach(({ question, check }, i) => {
    question.textContent = prompts[i][0]
    check.textContent = prompts[i][1]
  })
}

function downloadGuide() {
  const lines = [
    'STORE PICKUP INTERVIEW GUIDE',
    byId('guide-title').textContent, '',
    'Prompts for a real interview. This guide contains no participant responses.',
    byId('opening').textContent, '',
  ]
  rows.forEach(({ heading, question, check }, i) => {
    lines.push((i + 1) + '. ' + heading, question.textContent, check.textContent, '',
      'Observed or recalled __________________________________________',
      'Still uncertain _______________________________________________', '')
  })
  lines.push(byId('wrap-up').textContent, '', 'Wanxiang Persona · https://viewx.us/us/pickup/')
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'pickup-' + issue.value + '-' + selectedRole().value + '.txt'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

issue.addEventListener('change', updateGuide)
roles.addEventListener('change', updateGuide)
byId('download').addEventListener('click', downloadGuide)
byId('print').addEventListener('click', () => window.print())
for (const id of ['issue', 'roles', 'download', 'print']) byId(id).disabled = false
updateGuide()
window.addEventListener('pageshow', updateGuide)
